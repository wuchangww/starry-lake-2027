import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {preview} from 'vite'
const server=process.env.SITE_URL?null:await preview({base:'./',preview:{host:'127.0.0.1',port:4194}})
const url=process.env.SITE_URL||server.resolvedUrls.local[0]
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1.5})
  await mkdir('test-results',{recursive:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,190))})
  page.on('response',r=>console.log(r.status(),new URL(r.url()).pathname))
  await page.goto(url+'#wish',{timeout:90000,waitUntil:'domcontentloaded'})
  await page.getByText('长按许愿',{exact:true}).waitFor({timeout:22000})
  await page.mouse.move(190,481)
  await page.mouse.down()
  await page.getByText('松手绽放',{exact:true}).waitFor()
  await page.mouse.up()
  const start=Date.now()
  for(const [ms,name] of [[5500,'rise'],[6900,'eye'],[8050,'unfold'],[9380,'wake'],[17850,'year']]){
    await page.waitForTimeout(Math.max(0,ms-(Date.now()-start)))
    await page.screenshot({path:'test-results/wish-'+name+'.png'})
  }
  await page.locator('#replay').waitFor({timeout:25000})
  await page.locator('#replay').tap()
  await page.locator('#replay').waitFor({state:'hidden'})
  await page.waitForTimeout(5200)
  assert.equal(await page.locator('#hint').textContent(),'')
  assert.deepEqual(errors,[])
  console.log('Wish link, brush finale, full replay passed')
}finally{await browser.close();await server?.close()}
