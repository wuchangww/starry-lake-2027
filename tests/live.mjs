import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {preview} from 'vite'
const server=process.env.SITE_URL?null:await preview({base:'./',preview:{host:'127.0.0.1',port:4193}})
const url=process.env.SITE_URL||server.resolvedUrls.local[0]
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1.5})
  await mkdir('test-results',{recursive:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  page.on('response',r=>console.log(r.status(),new URL(r.url()).pathname))
  const response=await page.goto(url,{timeout:90000,waitUntil:'domcontentloaded'})
  assert.ok(response.ok())
  await page.locator('#hint').getByText('轻触湖面').or(page.getByText('轻触湖面，开启新年',{exact:true})).first().waitFor({timeout:90000})
  await page.evaluate(()=>document.fonts.ready)
  const dimensions=()=>page.locator('#lake').evaluate(c=>[c.width,c.height])
  console.log('Opening buffer',await dimensions())
  await page.screenshot({path:'test-results/start.png'})
  await page.touchscreen.tap(190,517)
  await page.locator('#pause').waitFor({timeout:3500})
  await page.waitForTimeout(1170)
  await page.screenshot({path:'test-results/fan.png'})
  if(process.env.FULL){
    await page.waitForTimeout(15200)
    await page.screenshot({path:'test-results/halfpaint.png'})
    await page.waitForTimeout(36000)
    await page.screenshot({path:'test-results/painted.png'})
    await page.getByText('长按许愿',{exact:true}).waitFor({timeout:110000})
    await page.waitForTimeout(1200)
    await page.mouse.move(195,484)
    await page.mouse.down()
    await page.getByText('松手绽放',{exact:true}).waitFor({timeout:9000})
    await page.mouse.up()
    await page.waitForTimeout(7340)
    const peak=await dimensions()
    console.log('Finale buffer',peak)
    assert.ok(peak[0]>=448&&peak[1]>=970)
    await page.screenshot({path:'test-results/bloom.png'})
    await page.locator('#replay').waitFor({timeout:45000})
    await page.waitForTimeout(4800)
    await page.screenshot({path:'test-results/end.png'})
    await page.locator('#replay').tap()
    await page.locator('#replay').waitFor({state:'hidden',timeout:2000})
  }
  assert.deepEqual(errors,[])
  console.log('Production run passed')
}finally{await browser.close();await server?.close()}
