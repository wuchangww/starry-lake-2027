import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {decodeStrokes,projectMarks} from '../src/flow.js'
import {eyePosition,skySpan,eyeU,eyeV} from '../src/sky.js'

const bytes=readFileSync(new URL('../public/strokes.bin',import.meta.url))
const {marks,texture}=decodeStrokes(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))

test('artwork contains distinct brush footprints with unlit gaps and varied timing',()=>{
  const {width,height,data}=texture.image
  assert.equal(width,1774)
  assert.equal(height,887)
  assert.ok(marks.length>1800)
  const starts=new Set()
  let lit=0
  for(let y=230;y<430;y++)for(let x=700;x<930;x++){
    const i=4*((height-1-y)*width+x)
    if(data[i+1]>0){lit++;starts.add(data[i])}
  }
  assert.ok(lit>3500&&lit<23000)
  assert.ok(starts.size>50)
})
test('eye and luminous dabs stay on the painted sky across viewport changes',()=>{
  for(const aspect of [320/870,390/844,1,16/9,2.4]){
    const position={x:.61,y:2.1,z:6.84}
    const e=eyePosition({aspect,position},-22)
    const x=e.x-position.x,y=e.y-position.y,d=position.z+22
    assert.ok(Math.abs(.5+Math.atan2(x,d)/skySpan(aspect)-eyeU)<1e-6)
    assert.ok(Math.abs(.095+1.19*Math.atan2(y,Math.hypot(x,d))-eyeV)<1e-6)
    const projected=projectMarks(marks,aspect)
    assert.ok(projected.every(p=>Number.isFinite(p.x+p.y)))
    assert.ok(projected.filter(p=>p.strength>.43&&Math.abs(p.x)<.55*aspect&&p.delay<5.2).length>100)
  }
})
