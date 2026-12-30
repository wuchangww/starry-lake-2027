// The path lives in CSS pixels: touch sampling frequency and display density vary widely.
export const HOLD_SECONDS=.34
export function bounds(points){
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
  for(const p of points){
    l=Math.min(l,p.x);r=Math.max(r,p.x);t=Math.min(t,p.y);b=Math.max(b,p.y)
  }
  return {x:(l+r)/2,y:(t+b)/2,w:r-l,h:b-t}
}
export function appendPoint(path,x,y){
  const last=path.at(-1)
  const distance=Math.hypot(x-last.x,y-last.y)
  if(distance<1.7)return
  const steps=Math.min(48,Math.ceil(distance/4))
  for(let i=1;i<=steps;i++){
    path.push({x:last.x+(x-last.x)*i/steps,y:last.y+(y-last.y)*i/steps})
  }
  // Bound the work even for a long scribble, keeping its beginning and endpoint.
  if(path.length>720)path.splice(0,path.length,...path.filter((_,i)=>i%2===0||i===path.length-1))
}
export function heartPath(points){
  if(points.length<7)return false
  const {x,y,w,h}=bounds(points)
  if(Math.min(w,h)<42||w/h>2||h/w>1.85)return false
  const start=points[0],end=points.at(-1)
  if(Math.hypot((start.x-end.x)/w,(start.y-end.y)/h)>.33)return false
  // Fill skipped segments and test the shape at modest rotations. A heart must
  // have a concave top between two lobes, and narrow to a single lower tip.
  const path=[]
  let perimeter=0
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    const len=Math.hypot((b.x-a.x)/w,(b.y-a.y)/h)
    perimeter+=len
    const steps=Math.ceil(len*30)
    for(let j=0;j<steps;j++)path.push({x:(a.x-x+(b.x-a.x)*j/steps)/w,y:(a.y-y+(b.y-a.y)*j/steps)/h})
  }
  if(perimeter<2.55||perimeter>4.65)return false
  return [0,.16,-.16,.32,-.32].some(angle=>{
    const s=Math.sin(angle),c=Math.cos(angle)
    const rotated=path.map(({x,y})=>({x:x*c+y*s,y:y*c-x*s}))
    const b=bounds(rotated)
    let left=1,right=1,notch=1,tip=1,lower=0,area=0
    for(let i=0;i<rotated.length;i++){
      const p=rotated[i],q=rotated[(i+1)%rotated.length]
      const u=(p.x-b.x)/b.w,v=(p.y-b.y)/b.h+.5
      if(u<-.125)left=Math.min(left,v)
      else if(u>.125)right=Math.min(right,v)
      if(Math.abs(u)<.045)notch=Math.min(notch,v)
      if(v>.96)tip=Math.min(tip,Math.abs(u))
      if(v>.8)lower=Math.max(lower,Math.abs(u))
      area+=p.x*q.y-p.y*q.x
    }
    const ratio=Math.abs(area)/(2*b.w*b.h)
    return Math.max(left,right)<.175&&notch-Math.max(left,right)>.065&&notch<.55&&tip<.16&&lower<.31&&ratio>.31&&ratio<.8
  })
}
