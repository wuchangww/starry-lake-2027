import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Show,cues,GATE,END} from '../src/show.js'
import {heartPath} from '../src/gesture.js'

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
test('heart accepts a closed twin-lobed path, rejects a line or circle',()=>{
  const seq=Array.from({length:70},(_,i)=>Math.PI*2*i/69)
  assert.ok(heartPath(seq.map(a=>({x:160*Math.sin(a)**3,y:-10*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))}))))
  assert.ok(!heartPath(seq.map(a=>({x:a*200,y:a*200}))))
  assert.ok(!heartPath(seq.map(a=>({x:150*Math.cos(a),y:150*Math.sin(a)}))))
})
