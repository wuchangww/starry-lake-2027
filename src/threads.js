import {clamp,random} from './show.js'
import {skySpan} from './sky.js'

// Follow the same pixel labels used for the pigment. The measured axis has
// no preferred sign. Orient it continuously against the previous step.
export function traceThreads(landscape,shell,aspect,small){
  const {width:w,height:h,data}=landscape.sky.image
  const span=skySpan(aspect)
  const d=6.45-shell.z
  const az=Math.atan2(shell.x,d),alt=Math.atan2(shell.y-2.55,Math.hypot(shell.x,d))
  const px=w*(.5+az/span),v=.095+1.19*alt
  const py=h*(1-(v>.76?.76+.238*Math.tanh((v-.76)/.265):v))
  const rng=random(Math.round(721*px+83*py))
  const paths=[]
  function sample(x,y){
    const i=4*((h-1-clamp(Math.floor(y),0,h-1))*w+clamp(Math.floor(x),0,w-1))
    return landscape.parts[(data[i]+256*data[i+1])-1]
  }
  const origin=sample(px,py)
  if(!origin)return paths
  for(let i=0;i<(small?76:118);i++){
    const side=i%2?1:-1
    const offset=(rng()-.5)*Math.pow(rng(),.68)*91
    const lead=(rng()-.5)*12
    let x=px-origin.dy*offset+lead*origin.dx
    let y=py+origin.dx*offset+lead*origin.dy
    let dx=origin.dx*side,dy=origin.dy*side
    const steps=Math.floor(12+rng()**1.35*34)
    const points=[]
    for(let j=0;j<=steps;j++){
      if(x<=0||x>=w||y<=0||y>=h)break
      const m=sample(x,y)
      if(!m)break
      const turn=(m.dx*dx+m.dy*dy<0?-1:1)*.65
      dx=.35*dx+turn*m.dx;dy=.35*dy+turn*m.dy
      const norm=1/Math.hypot(dx,dy)
      dx*=norm;dy*=norm
      const u=1-y/h
      const a=span*(x/w-.5),b=((u>.76?.76+.265*Math.atanh(Math.min(.99,(u-.76)/.238)):u)-.095)/1.19
      // Store slopes so the sparks stay pinned to the dome during a pan.
      points.push([Math.tan(a),Math.tan(b)/Math.cos(a)])
      x+=3.6*dx;y+=3.6*dy
    }
    if(points.length>4)paths.push({points,delay:Math.abs(offset)*.012+rng()*.29,
      duration:steps*(.023+rng()*.012),seed:rng()})
  }
  return paths
}
