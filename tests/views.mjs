import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdir} from 'node:fs/promises'
const root='test-results'
await mkdir(root,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:5193}})
await server.listen()
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:408,height:820},deviceScaleFactor:1,isMobile:true,hasTouch:true})
page.on('pageerror',e=>console.log('exception',e))
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.type(),m.text().slice(0,1000))})
await page.goto(server.resolvedUrls.local[0])
await page.waitForFunction(()=>window.preview||!document.getElementById('fallback').hidden)
await page.evaluate(()=>document.fonts.ready)
const snap=async name=>{await page.waitForTimeout(600);await page.screenshot({path:root+'/'+name+'.png',timeout:15000});console.log(name,await page.evaluate(()=>[window.preview?.show.t,window.preview?.renderer.info.render.calls]))}
await snap('idle')
if(!process.argv.includes('--quick')){
await page.touchscreen.tap(178,515)
await snap('opener')
for(const t of [6,16,22,25,31,38,42,50,56]){
  await page.evaluate(t=>window.preview.seek(t),t);if(t===6||t===16)await page.waitForTimeout(1370);await snap('time'+t)
}
}
await page.setViewportSize({width:1280,height:720})
await page.evaluate(()=>{window.preview.show.reset();window.preview.lights.reset()})
await snap('wide')
}finally{await browser.close();await server.close()}
