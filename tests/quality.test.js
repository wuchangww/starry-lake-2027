import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Quality} from '../src/quality.js'

test('slow frames lower reflection cost first, then recover without undersampling phones',()=>{
  const q=new Quality(true)
  const settings=()=>q.settings(390,844,1.5)
  const run=(fps,seconds)=>{for(let i=0;i<fps*seconds;i++)q.sample(1/fps)}
  run(15,3)
  assert.equal(q.level,1)
  assert.equal(settings().ratio,1.5)
  assert.ok(settings().reflection<850)
  run(15,18)
  assert.equal(q.level,3)
  assert.equal(settings().ratio,1.15)
  run(60,24)
  assert.equal(q.level,0)
  assert.equal(settings().ratio,1.5)
})
test('bursts, interruptions and a 30 Hz cap do not degrade quality',()=>{
  const q=new Quality(false)
  for(let i=0;i<80;i++){q.sample(.25);q.sample(.08);for(let j=0;j<15;j++)q.sample(1/30)}
  assert.equal(q.level,0)
  const ratio=q.settings(3840,2160,2).ratio
  assert.ok(3840*2160*ratio*ratio<2700001)
  assert.equal(q.settings(800,600,1).ratio,1)
})
