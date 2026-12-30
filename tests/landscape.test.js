import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Landscape} from '../src/landscape.js'

const data=readFileSync(new URL('../public/landscape.bin',import.meta.url))
const canvas=new Landscape(data.buffer.slice(data.byteOffset,data.byteOffset+data.length))
test('first rising light adds separated dabs to all three layers on the left only',()=>{
  const count=[0,0,0]
  canvas.parts.forEach((m,i)=>{
    if(canvas.layers[2*i+3]>=1.82)return
    count[m.layer]++
    assert.ok(m.az<0)
  })
  assert.ok(count.every(n=>n>10))
})
test('paint accumulates through the last volley and finishes before the year appears',()=>{
  for(const aspect of [.4,.46,1,2.15]){
    canvas.reset(aspect)
    const tally=Array(56).fill(0)
    canvas.parts.forEach((m,i)=>{
      const [finish,base]=canvas.layers.subarray(2*i+2,2*i+4)
      assert.ok(base>=.2&&base<=finish&&finish+.84<54.5)
      tally[Math.floor(finish)]++
    })
    assert.ok(Math.max(...tally)<canvas.parts.length*.12)
    assert.ok(tally[51]>0)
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
