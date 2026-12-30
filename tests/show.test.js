import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Show,cues,GATE,END} from '../src/show.js'


test('intro does not autoplay and wish intermission is unbounded',()=>{
  const s=new Show()
  s.step(25);assert.equal(s.t,0)
  s.start();s.step(100);s.step(80)
  assert.deepEqual([s.mode,s.t],['wish',GATE])
  s.hold();s.step(.12);assert.equal(s.release(),false)
  s.hold();s.step(1.2);s.cancel()
  assert.equal(s.mode,'wish');assert.equal(s.charge,0)
  s.hold();s.step(3);assert.equal(s.charge,1)
  assert.ok(s.release());assert.equal(s.mode,'finale')
  s.step(END-GATE);assert.equal(s.mode,'free');assert.equal(s.t,90)
  s.start();assert.equal(s.t,0);assert.equal(s.mode,'show')
})
test('no time elapses during pause',()=>{
  const s=new Show();s.start();s.step(18);s.paused=true;s.step(20);assert.equal(s.t,18)
  s.paused=false;s.step(4);assert.equal(s.t,22)
})
test('show cues are sorted and leave room for the year sequence',()=>{
  const seq=cues()
  assert.ok(seq.length>=55)
  for(let i=1;i<seq.length;i++)assert.ok(seq[i].t>=seq[i-1].t&&seq[i].t<51)
  assert.deepEqual(new Set(seq.map(s=>s.kind)),new Set(['fan','peony','willow','ring','heart']))
})
