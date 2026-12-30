import * as T from 'three'
import {skySpan} from './sky.js'

// Follow the two paint ridges from the eye to the left and right edges of sky.webp.
// Points are given in the original 1774 x 887 image, with y increasing downwards.
const traces=[
  [[813,321],[809,316],[801,321],[803,340],[824,355],[854,354],[892,333],
   [916,292],[916,236],[888,185],[829,147],[748,135],[657,154],[561,210],
   [472,301],[400,358],[327,367],[198,342],[83,286],[4,220]],
  [[813,321],[817,327],[827,324],[830,309],[813,287],[773,278],[725,292],
   [686,338],[685,386],[712,432],[774,471],[863,488],[960,470],[1066,425],
   [1189,358],[1322,302],[1447,284],[1537,317],[1559,368],[1524,395]]
]
const arms=traces.map(points=>new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0))))
const steps=512
const tracks=arms.map(curve=>curve.getSpacedPoints(steps))

// Use the arms only to sequence the detected brush marks. No light is ever
// painted onto the corridors between them. Each mark gets its own clock.
export function decodeStrokes(buffer){
  const view=new DataView(buffer)
  const w=view.getUint16(0,true),h=view.getUint16(2,true),count=view.getUint32(4,true)
  const data=new Uint8Array(w*h*4),marks=[]
  let offset=8
  for(let i=0;i<count;i++){
    const x=view.getUint16(offset,true),y=view.getUint16(offset+2,true)
    const tx=view.getInt8(offset+4)/127,ty=view.getInt8(offset+5)/127
    const length=view.getUint8(offset+6),luma=view.getUint8(offset+7)
    const runs=view.getUint16(offset+8,true)
    offset+=10
    let nearest=Infinity,arm=0,j=0
    for(let k=0;k<2;k++){
      const track=tracks[k]
      for(let s=0;s<=steps;s++){
        const p=track[s],d=(x-p.x)**2+(y-p.y)**2
        if(d<nearest){nearest=d;arm=k;j=s}
      }
    }
    const u=j/steps,dist=Math.sqrt(nearest),track=tracks[arm]
    const radius=Math.min(108,19+u*275)
    if(dist>radius||y<72){offset+=runs*4;continue}
    const a=track[Math.max(0,j-1)],b=track[Math.min(steps,j+1)]
    const dir=(b.x-a.x)*tx+(b.y-a.y)*ty
    const alignment=Math.abs(dir)/Math.hypot(b.x-a.x,b.y-a.y)
    const seed=((i*743+length*631)%997)/997
    const strength=(.28+.72*alignment)*(.45+.55*Math.min(1,luma/118))*(1-(dist/radius)**2)
    const delay=u*(arm?6.25:5.7)+dist*.007+(seed-.5)*Math.min(.84,u*4)
    const travel=Math.min(.37,.09+length*.004)
    marks.push({x,y,tx,ty,length,strength,delay,seed})
    for(let k=0;k<runs;k++){
      const run=view.getUint32(offset,true);offset+=4
      const row=(run>>11)&1023,start=run&2047,n=run>>>21
      for(let col=start;col<start+n;col++){
        const along=((col-x)*tx+(row-y)*ty)*Math.sign(dir)/length
        const idx=((h-1-row)*w+col)*4
        data[idx]=Math.min(255,Math.round(31*(delay+travel*(along+.5))))
        data[idx+1]=Math.round(255*strength)
        data[idx+2]=Math.round(255*seed)
        data[idx+3]=Math.round(255*Math.min(1,luma/210))
      }
    }
  }
  const texture=new T.DataTexture(data,w,h,T.RGBAFormat)
  texture.magFilter=texture.minFilter=T.NearestFilter
  texture.needsUpdate=true
  return {texture,marks}
}

// Invert the sky projection for the motes that lift off the paint.
export function projectMarks(marks,aspect){
  const span=skySpan(aspect)
  return marks.map(m=>{
    const az=(m.x/1774-.5)*span,v=1-m.y/887
    const alt=((v<=.76?v:.76+.265*Math.atanh((v-.76)/.238))-.095)/1.19
    return {...m,x:Math.tan(az),y:Math.tan(alt)/Math.cos(az)}
  })
}
