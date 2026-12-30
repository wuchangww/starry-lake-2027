import {test} from 'node:test'
import assert from 'node:assert/strict'
import {appendPoint,heartPath} from '../src/gesture.js'

const heart=[[0,-.45],[-.46,-1],[-1,-.69],[-.83,.1],[0,1],[.83,.1],[1,-.69],[.46,-1],[0,-.45]]
function project(shape,a=0,r=84){
  const c=Math.cos(a),s=Math.sin(a)
  return shape.map(([x,y])=>({x:195+r*(x*c-y*s),y:305+r*(x*s+y*c)}))
}
test('sparse touch strokes work in both directions with a slight tilt',()=>{
  for(const angle of [0,.17,-.24]){
    const points=project(heart,angle)
    assert.ok(heartPath(points))
    assert.ok(heartPath(points.reverse()))
    const path=[points[0]]
    for(const p of points)appendPoint(path,p.x,p.y)
    assert.ok(heartPath(path))
  }
})
test('ordinary strokes do not launch a heart',()=>{
  assert.ok(!heartPath(project(heart,0,16)))
  assert.ok(!heartPath(project(heart.slice(0,7))))
  assert.ok(!heartPath(project([[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]])))
  assert.ok(!heartPath(project(heart,Math.PI)))
})
test('a long drawing has bounded cost and keeps both ends',()=>{
  const path=[{x:0,y:0}]
  for(let i=1;i<=4000;i++)appendPoint(path,i*5,25)
  assert.ok(path.length<=720)
  assert.deepEqual(path[0],{x:0,y:0})
  assert.deepEqual(path.at(-1),{x:20000,y:25})
})
