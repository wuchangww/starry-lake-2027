import * as T from 'three'
import {cues,random,clamp,flight} from './show.js'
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
        this.parts.push({layer,x,y,u:x/w,v:1-y/h,tx:Math.sin(angle)/len,ty:-Math.cos(angle)/len})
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
          pixels[idx+2]=255*clamp(.5+(x-m.x)*m.tx+(y-m.y)*m.ty)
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
    this.now={value:0}
    this.strikes=new Float32Array(256*256*2)
    this.arrivals=new T.DataTexture(this.strikes,256,256,T.RGFormat,T.FloatType)
    this.reset(aspect)
  }
  reset(aspect){
    this.strikes.fill(0);this.arrivals.needsUpdate=true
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
    // The last volleys sweep remaining flecks from both shores into the middle.
    // Pick an individual shell for every mark, never fade an entire layer in.
    const reach=clamp(aspect*.27,.104,.25)
    this.reach=reach
    for(let i=0;i<this.parts.length;i++){
      const m=this.parts[i]
      m.az=m.layer===0?(m.u-.5)*span:m.layer===1?(m.u-.5)*1.46:(m.u-.5)*2.8
      m.alt=m.layer===0?(m.v-.095)/1.19:m.layer===1?(m.v*32-4.97)/70:-m.v*.7
      const phase=rand()
      let born=1000,closest=Infinity,last=0,ground=1000
      for(const e of events){
        const dx=(m.az-e.x)/(reach*(e.t<3?.63:1))
        const dy=m.layer===0?(m.alt-e.y)/.174:m.layer===1?(m.alt-(e.low?.022:e.y*.34))/.124:(m.v-(e.low?.18:.47))/.49
        const r=dx*dx+dy*dy
        if(e.t>33){
          const cost=r*.25+rand()*2.2+Math.abs(e.t-(34+phase*17))*.15
          if(cost<closest){closest=cost;last=e.t}
        }
        if(r>3.8)continue
        const density=m.layer===0?.185:m.layer===1?.137:.111
        // First lay thin pigment, then work over the same stroke with the
        // next local bloom. The second pass is never earlier than the first.
        const die=rand(),weight=Math.exp(-r*1.08)
        if(ground===1000&&die<density*3.1*weight){
          ground=e.t+.06+Math.sqrt(r)*.32+rand()**1.35*1.54
          continue
        }
        if(die<density*weight){
          born=e.t+.04+Math.sqrt(r)*.34+rand()**1.4*1.75
          break
        }
      }
      if(born===1000)born=last+.1+rand()*2.74
      const id=i+1
      this.times[id]=this.layers[2*id]=born
      this.layers[2*id+1]=Math.min(ground,born)
    }
    this.initial=this.layers.slice()
    this.table.needsUpdate=true
  }
  illuminate(shell,arrival){
    const az=Math.atan2(shell.x,6.45-shell.z)
    const alt=Math.atan2(shell.y-2.55,Math.hypot(shell.x,6.45-shell.z))
    const rand=random(Math.round(1234+az*10000+alt*5000))
    const width=this.reach*(.54+.23*shell.scale)
    for(let i=0;i<this.parts.length;i++){
      const m=this.parts[i]
      if(m.layer===2||Math.abs(m.az-az)>width*1.5)continue
      const r=((m.az-az)/width)**2+((m.alt-alt)/.084)**2
      if(r>2.25)continue
      const pick=rand()
      if(pick>.86-.29*r)continue
      const index=2*(i+1)
      this.strikes[index]=arrival+rand()*.46+.22*Math.sqrt(r)
      this.strikes[index+1]=(shell.c[0]>shell.c[2]?1:-1)*(.4+rand()*.6)*Math.exp(-r*1.24)
    }
    this.arrivals.needsUpdate=true
  }
  touch(point,t){
    if(t>=53)return
    const x=Math.atan2(point.x,6.45-point.z),y=Math.atan2(point.y-2.55,Math.hypot(point.x,6.45-point.z))
    const rng=random(Math.round(9317*t+321*x))
    for(let i=0;i<this.parts.length;i++){
      if(this.times[i+1]<=t)continue
      const m=this.parts[i],dx=(m.az-x)/this.reach
      if(Math.abs(dx)>1.7)continue
      const dy=m.layer===0?(m.alt-y)/.16:m.layer===1?(m.alt-.065)/.15:(m.v-.32)/.54
      const r=dx*dx+dy*dy
      if(r>=2.6)continue
      const id=i+1,pass=rng(),strength=Math.exp(-r*1.2)
      const time=t+Math.sqrt(r)*.46+rng()*1.25
      if(pass<.58*strength)this.layers[2*id+1]=Math.min(this.layers[2*id+1],time)
      if(pass<.25*strength)this.times[id]=this.layers[2*id]=Math.min(this.times[id],time)
    }
    this.table.needsUpdate=true
  }
  uniforms(map){
    return {paintClock:this.clock,paintTimes:{value:this.table},paintIDs:{value:map},arrivals:{value:this.arrivals},realTime:this.now}
  }
}

export const paintShader=`
uniform float paintClock;
uniform highp sampler2D paintTimes;
uniform sampler2D paintIDs;
uniform highp sampler2D arrivals;
uniform float realTime;
vec3 strikeAt(vec2 uv){
  vec3 p=texture2D(paintIDs,1.-abs(mod(uv,2.)-1.)).rgb;
  vec2 stamp=texelFetch(arrivals,ivec2(p.xy*255.+.5),0).rg;
  float t=realTime-stamp.x-.2*p.z;
  float shine=smoothstep(-.1,.26,t)*(1.-smoothstep(.33,1.66,t));
  vec3 pigment=stamp.y>0.?vec3(1.,.58,.16):vec3(.17,.64,1.);
  return pigment*abs(stamp.y)*shine;
}
vec3 litInk(vec2 uv){
  vec2 px=1./vec2(textureSize(paintIDs,0));
  vec2 a=px*vec2(1.2,.42),b=px*vec2(-.42,1.2);
  return .36*strikeAt(uv)+.16*(strikeAt(uv+a)+strikeAt(uv-a)+strikeAt(uv+b)+strikeAt(uv-b));
}
vec2 inkTime(int id,float along){
  vec2 stamp=texelFetch(paintTimes,ivec2(id%256,id/256),0).rg;
  vec2 a=paintClock-stamp-.32*along;
  vec2 lay=smoothstep(vec2(0.),vec2(.52),a);
  vec2 wet=lay*(1.-smoothstep(vec2(.52),vec2(1.48),a));
  return vec2(dot(lay,vec2(.59,.41)),dot(wet,vec2(.6,.4)));
}
vec2 inkTexel(ivec2 p){
  vec3 info=texelFetch(paintIDs,p,0).rgb;
  int id=int(info.x*255.+.5)+int(info.y*255.+.5)*256;
  return id==0?vec2(smoothstep(27.,52.,paintClock),0.):inkTime(id,info.z);
}
vec2 painted(vec2 uv){
  vec2 sz=vec2(textureSize(paintIDs,0));
  vec2 px=clamp((1.-abs(mod(uv,2.)-1.))*sz-.5,vec2(2.),sz-2.001);
  ivec2 p=ivec2(px);
  vec2 f=fract(px);
  vec2 edge=.25*(inkTexel(p+ivec2(2,0))+inkTexel(p-ivec2(2,0))
    +inkTexel(p+ivec2(0,2))+inkTexel(p-ivec2(0,2)));
  return .42*edge+.58*mix(mix(inkTexel(p),inkTexel(p+ivec2(1,0)),f.x),
    mix(inkTexel(p+ivec2(0,1)),inkTexel(p+ivec2(1,1)),f.x),f.y);
}
`
