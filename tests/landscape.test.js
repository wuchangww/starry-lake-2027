import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Landscape} from '../src/landscape.js'

import {cues,PAINT_END} from '../src/show.js'
import {traceThreads} from '../src/threads.js'

const data=readFileSync(new URL('../public/landscape.bin',import.meta.url))
const canvas=new Landscape(data.buffer.slice(data.byteOffset,data.byteOffset+data.length))
test('first rising light adds separated dabs to all three layers on the left only',()=>{
  const count=[0,0,0]
  canvas.parts.forEach((m,i)=>{
    if(canvas.times[i+1]>=1.82)return
    count[m.layer]++
    assert.ok(m.az<0)
  })
  assert.ok(count.every(n=>n>10))
})
test('manual paint takes the place of a later launch at the same destination',()=>{
  canvas.reset(.46)
  const cue=cues()[4]
  assert.ok(canvas.needsLight(cue))
  canvas.touch({x:cue.x*.46*34,y:(.61-cue.y)*34,z:-22},1.5)
  assert.equal(canvas.needsLight(cue),false)
  assert.ok(canvas.needsLight(cues()[3]))
  canvas.reset(.46)
  assert.ok(canvas.needsLight(cue))
})
test('each dab has one directional pass that finishes before the year appears',()=>{
  for(const aspect of [.4,.46,1,2.15]){
    canvas.reset(aspect)
    const tally=Array(PAINT_END).fill(0)
    canvas.parts.forEach((m,i)=>{
      const [start,direction]=canvas.layers.subarray(2*i+2,2*i+4)
      assert.equal(Math.abs(direction),1)
      assert.ok(start>=1&&start+2.1<PAINT_END)
      if(m.layer===0&&Math.abs(m.az)<.25)tally[Math.floor(start)]++
    })
    assert.ok(Math.max(...tally)<tally.reduce((x,y)=>x+y)*.25)
    assert.ok(tally[16]>0)
  }
})
test('each arrival traces two-sided threads with continuous turns in the painted field',()=>{
  const aspect=.46
  canvas.reset(aspect)
  for(const c of cues()){
    const shell={x:c.x*34*aspect,y:(.61-c.y)*34,z:-22}
    const threads=traceThreads(canvas,shell,aspect,true)
    assert.ok(threads.length>=60)
    let curved=0
    for(const {points,delay,duration} of threads){
      assert.ok(delay+duration*1.24<2.75)
      const angle=i=>Math.atan2(points[i+1][1]-points[i][1],points[i+1][0]-points[i][0])
      for(let i=1;i<points.length-1;i++){
        assert.ok(Math.cos(angle(i)-angle(i-1))>0)
      }
      if(Math.cos(angle(0)-angle(points.length-2))<.97)curved++
    }
    if(c.y<.2)assert.ok(curved>5)
    assert.ok(threads.some(p=>p.points.at(-1)[0]<p.points[0][0]))
    assert.ok(threads.some(p=>p.points.at(-1)[0]>p.points[0][0]))
  }
})
test('extra taps advance only local paint and replay restores the initial timing',()=>{
  canvas.reset(.46)
  const init=canvas.layers.slice()
  canvas.touch({x:-6,y:5,z:-22},3)
  let advanced=0
  canvas.parts.forEach((m,i)=>{
    const offset=i*2+2
    assert.ok(canvas.layers[offset]<=init[offset])
    if(canvas.layers[offset]!==init[offset]){
      assert.ok(m.az<0)
      advanced++
    }
  })
  assert.ok(advanced>15)
  canvas.reset(.46)
  assert.deepEqual(canvas.layers,init)
})
