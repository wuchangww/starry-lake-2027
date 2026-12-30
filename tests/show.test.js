import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Show,cues,GATE,END,flight} from '../src/show.js'
import {pathAt} from '../src/fireworks.js'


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
  s.step(END-GATE);assert.equal(s.mode,'free');assert.equal(s.t,END)
  s.start();assert.equal(s.t,0);assert.equal(s.mode,'show')
})
test('no time elapses during pause',()=>{
  const s=new Show();s.start();s.step(18);s.paused=true;s.step(20);assert.equal(s.t,18)
  s.paused=false;s.step(4);assert.equal(s.t,22)
})
test('show cues are sorted and leave room for the year sequence',()=>{
  const seq=cues()
  assert.equal(seq.length,8)
  for(let i=1;i<seq.length;i++)assert.ok(seq[i].t-seq[i-1].t>1.5&&seq.slice(0,i).every(q=>Math.hypot(q.x-seq[i].x,q.y-seq[i].y)>.13))
  assert.ok(seq.every(c=>flight(c)>0&&c.t+flight(c)+2.75<20))
})
test('each light rises to its paint target without overshoot or descent',()=>{
  for(const c of cues()){
    const s={x:c.x*16,y:(.61-c.y)*34,z:-22,offset:.45,curve:-1.2}
    let last=0
    for(let i=0;i<=120;i++){
      const {y}=pathAt(s,i/100)
      assert.ok(y>=last)
      last=y
    }
    assert.ok(Math.abs(last-s.y)<.001)
    assert.ok(Math.abs(pathAt(s,1).x-s.x)<.001)
  }
})
