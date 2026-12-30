import * as T from 'three'
import {cues,random,clamp,flight,PAINT_END} from './show.js'
import {skySpan} from './sky.js'

// Static ID maps store the paint footprint and the distance along its axis.
// One small lookup table stores the time the brush first touches each mark.
export class Landscape {
  constructor(buffer,aspect=.46){
    const view=new DataView(buffer)
    let off=0
    this.parts=[]
    const decode=layer=>{
      const w=view.getUint16(off,true),h=view.getUint16(off+2,true)
      const count=view.getUint16(off+4,true),runs=view.getUint32(off+6,true)
      off+=10
      const base=this.parts.length
      for(let i=0;i<count;i++,off+=6){
        const x=view.getUint16(off,true),y=view.getUint16(off+2,true)
        const angle=(view.getUint8(off+4)/255-.5)*Math.PI
        const len=view.getUint8(off+5)
        this.parts.push({layer,x,y,u:x/w,v:1-y/h,dx:Math.sin(angle),dy:-Math.cos(angle),len})
      }
      const pixels=new Uint8Array(w*h*4)
      let p=0
      for(let i=0;i<runs;i++,off+=3){
        const end=p+view.getUint8(off),local=view.getUint16(off+1,true)
        if(!local){p=end;continue}
        const id=base+local,m=this.parts[id-1]
        for(;p<end;p++){
          const x=p%w,y=Math.floor(p/w),idx=((h-1-y)*w+x)*4
          pixels[idx]=id&255;pixels[idx+1]=id>>8
          const dx=x-m.x,dy=y-m.y
          pixels[idx+2]=255*clamp(.5+(dx*m.dx+dy*m.dy)/m.len)
          // Retain the transverse position too. Adjacent bristles in one
          // footprint start at different times, even within a single dab.
          pixels[idx+3]=clamp(128+9*(dy*m.dx-dx*m.dy),0,255)
        }
      }
      if(p!==w*h)throw Error('Incomplete brush geometry')
      const map=new T.DataTexture(pixels,w,h)
      map.needsUpdate=true
      return map
    }
    this.sky=decode(0)
    this.bank=decode(1)
    if(off!==buffer.byteLength)throw Error('Unexpected landscape data')
    this.lakeBase=this.parts.length+1
    // Water is procedural, with short overlapping horizontal dabs that stay
    // attached to the lake in angular coordinates while the mirror ripples.
    for(let y=0;y<140;y++)for(let x=0;x<160;x++){
      this.parts.push({layer:2,u:(x+.5)/160,v:(y+.5)/140})
    }
    if(this.parts.length>=65536)throw Error('Too many brush IDs')
    this.times=new Float32Array(256*256)
    this.layers=new Float32Array(256*256*2)
    this.table=new T.DataTexture(this.layers,256,256,T.RGFormat,T.FloatType)
    this.clock={value:0}
    this.reset(aspect)
  }
  reset(aspect){
    this.touched=false
    if(aspect===this.aspect){
      this.layers.set(this.initial)
      for(let i=1;i<=this.parts.length;i++)this.times[i]=this.layers[2*i]
      this.table.needsUpdate=true
      return
    }
    this.aspect=aspect
    const width=Math.min(aspect,.98)*34,span=skySpan(aspect)
    const rand=random(1629)
    const events=cues().map(c=>{
      const x=c.x*width
      return {t:c.t+flight(c),x:Math.atan(x/28.45),low:c.y>.4,
        y:Math.atan2((.61-c.y)*34-2.55,Math.hypot(28.45,x))}
    })
    this.times.fill(1000)
    this.times[0]=-5;this.layers[0]=this.layers[1]=-5
    this.reach=clamp(aspect*.31,.114,.34)
    const reach=this.reach
    for(let i=0;i<this.parts.length;i++){
      const m=this.parts[i]
      m.az=(m.u-.5)*[span,1.46,2.8][m.layer]
      m.alt=m.layer===0?(m.v-.095)/1.19:m.layer===1?(m.v*32-4.97)/70:-m.v*.7
      // A mark has one owner. Bias neighbours along the original tangent,
      // with feathered joins between adjacent currents, including reflections.
      let best=Infinity,sign=1,arrival=0,sum=0,weight=0
      const a=m.az,b=m.alt
      const bend=.15*Math.sin(37*a+19*b)+.08*Math.cos(62*b-21*a)
      for(const e of events){
        if(m.layer!==0&&!e.low&&e.t>6)continue
        const x=(a-e.x)/reach
        const y=m.layer===0?(b-e.y)/.163:m.layer===1?(b-(e.low?.031:.086))/.16:(-b-(e.low?.19:.32))/.52
        const along=m.layer===2?x:x*m.dx-y*m.dy
        const across=m.layer===2?y:x*m.dy+y*m.dx
        const r=Math.hypot(along*.87,across*1.12)
        const cost=r+.62*bend*(x-y)+.14*rand()
        const w=Math.exp(-cost*(m.layer===1?3.25:4.6))
        const time=e.t+Math.min(2,r*(.76+.37*rand()))+(m.layer===2?.22:0)
        sum+=w*time;weight+=w
        if(cost>=best)continue
        best=cost
        sign=along<0?-1:1
        arrival=time
      }
      const id=i+1
      // Interpolate the arrival at seams, never apply a second coat.
      const born=Math.min(PAINT_END-2.12,.06*arrival+.94*sum/weight+rand()**1.5*.68)
      this.times[id]=this.layers[2*id]=born
      this.layers[2*id+1]=sign
    }
    this.initial=this.layers.slice()
    this.table.needsUpdate=true
  }
  needsLight(cue){
    if(!this.touched)return true
    // A fingertip can reach a destination before the scheduled launch.
    // Look at the actual arrival times there, including earlier touches.
    const x=cue.x*Math.min(this.aspect,.98)*34
    const az=Math.atan(x/28.45),alt=Math.atan2((.61-cue.y)*34-2.55,Math.hypot(28.45,x))
    const hit=cue.t+flight(cue)
    let count=0,lit=0
    for(let i=0;i<this.parts.length;i++){
      const m=this.parts[i]
      if(m.layer!==0)break
      if((m.az-az)**2+(m.alt-alt)**2>.035**2)continue
      count++
      if(this.times[i+1]<hit-.42)lit++
    }
    return !count||lit/count<.63
  }
  touch(point,t){
    if(t>=PAINT_END)return
    this.touched=true
    const x=Math.atan2(point.x,6.45-point.z),y=Math.atan2(point.y-2.55,Math.hypot(point.x,6.45-point.z))
    const rng=random(Math.round(9317*t+321*x))
    for(let i=0;i<this.parts.length;i++){
      if(this.times[i+1]<=t)continue
      const m=this.parts[i],dx=(m.az-x)/(.78*this.reach)
      if(Math.abs(dx)>1.7)continue
      const dy=m.layer===0?(m.alt-y)/.16:m.layer===1?(m.alt-.065)/.15:(m.v-.32)/.54
      const r=dx*dx+dy*dy
      if(r>=2.6)continue
      const id=i+1
      if(rng()>.94*Math.exp(-r*1.73))continue
      const time=t+Math.sqrt(r)*.65+rng()*.46
      if(time>=this.times[id])continue
      this.times[id]=this.layers[2*id]=time
      this.layers[2*id+1]=(m.layer===2?dx:dx*m.dx-dy*m.dy)<0?-1:1
    }
    this.table.needsUpdate=true
  }
  uniforms(map){
    return {paintClock:this.clock,paintTimes:{value:this.table},paintIDs:{value:map}}
  }
}

export const paintShader=`
uniform float paintClock;
uniform highp sampler2D paintTimes;
uniform sampler2D paintIDs;
vec2 inkTime(int id,float along,float across){
  vec2 stamp=texelFetch(paintTimes,ivec2(id%256,id/256),0).rg;
  float s=.5+(along-.5)*stamp.y;
  // Split a measured paint footprint into hairlines. The leading edge
  // glides along each fibre; the softer pigment settles in behind it.
  float grain=.5+.5*sin(across*2.46+float(id)*.71+.57*sin(s*4.));
  float t=paintClock-stamp.x-.38*s-.41*grain-.016*abs(across);
  float lay=smoothstep(-.07,1.04,t);
  float wet=smoothstep(-.035,.105,t)*(1.-smoothstep(.12,.62,t));
  return vec2(lay,wet*(.09+.91*pow(1.-grain,3.)));
}
vec2 inkTexel(ivec2 p){
  vec4 info=texelFetch(paintIDs,p,0);
  int id=int(info.x*255.+.5)+int(info.y*255.+.5)*256;
  return id==0?vec2(smoothstep(3.,18.,paintClock),0.):inkTime(id,info.z,(info.w*255.-128.)/9.);
}
vec2 painted(vec2 uv){
  vec2 sz=vec2(textureSize(paintIDs,0));
  vec2 px=clamp((1.-abs(mod(uv,2.)-1.))*sz-.5,vec2(2.),sz-2.001);
  ivec2 p=ivec2(px);
  vec2 f=fract(px);
  vec2 ink=mix(mix(inkTexel(p),inkTexel(p+ivec2(1,0)),f.x),
    mix(inkTexel(p+ivec2(0,1)),inkTexel(p+ivec2(1,1)),f.x),f.y);
  vec4 rim=vec4(inkTexel(p+ivec2(2,1)).x,inkTexel(p-ivec2(2,1)).x,
    inkTexel(p+ivec2(1,-2)).x,inkTexel(p-ivec2(1,-2)).x);
  ink.x=.43*ink.x+.1425*dot(rim,vec4(1.));
  return ink;
}
`
