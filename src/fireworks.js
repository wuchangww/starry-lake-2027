import * as T from 'three'
import {clamp, ease, random, flight} from './show.js'
import {traceThreads} from './threads.js'
import {Brush} from './brush.js'
import {eyePosition} from './sky.js'

import {projectMarks} from './flow.js'

const TAU=2*Math.PI
const gold=[1,.64,.21],cream=[1,.9,.59],blue=[.3,.88,1]
const hues=[gold,[1,.58,.46],blue,[.81,.94,1],[.69,.65,1]]
const rnd=random(2027)
const H=34, Z=-22
const mix=(a,b,u)=>a+(b-a)*u
const sym=()=>rnd()-.5

// Sample hand-traced numerals on curves instead of fading a bitmap caption in.
const strokes={
  2:'M 7 29 C 11 -6 59 -4 56 25 C 55 45 13 64 5 82 Q 29 79 58 82',
  0:'M 30 5 C 0 6 -5 81 27 82 C 61 84 68 4 30 5',
  6:'M 53 10 C 24 -12 -7 50 12 73 C 26 92 54 81 54 58 C 55 35 27 30 9 52',
  7:'M 5 13 Q 33 10 58 9 Q 29 53 22 83'
}
function targets(year,count){
  const paths=[...year].map(d=>{
    const p=document.createElementNS('http://www.w3.org/2000/svg','path')
    p.setAttribute('d',strokes[d]);return p
  })
  const lengths=paths.map(p=>p.getTotalLength())
  const list=[]
  for(let i=0;i<count;i++){
    const k=i%4,u=rnd(),p=paths[k].getPointAtLength(u*lengths[k]),spread=rnd()<.095?12:3.6
    list.push({x:(p.x-31+70*(k-1.5)+(sym()+sym())*spread)/276,y:(45-p.y+(sym()+sym())*spread)/276,u,k})
  }
  return list
}
// A seed of light rises towards one specific brush mark. Its wake samples
// earlier points of the same ascent and can never travel back down.
export function pathAt(s,u){
  const v=1-(1-clamp(u))**1.44
  const bend=s.curve*Math.sin(v*Math.PI)*(1.08-.62*v)
  return {x:s.x+s.offset*(1-v)+bend,y:.16+(s.y-.16)*v,z:s.z+.7*(1-v)}
}
export class Lights{
  constructor(scene,landscape,small,marks){
    this.landscape=landscape;this.marks=marks
    this.small=small
    this.brush=new Brush(scene,small)
    this.count=small?5000:10300
    this.max=small?12000:20000
    this.xyz=new Float32Array(this.max*3)
    this.ink=new Float32Array(this.max*4)
    this.g=new T.BufferGeometry()
    for(const [n,buf,k] of [['position',this.xyz,3],['tint',this.ink,4]]){
      this.g.setAttribute(n,new T.BufferAttribute(buf,k).setUsage(T.DynamicDrawUsage))
    }
    this.pixels={value:1}
    const mat=new T.ShaderMaterial({
      uniforms:{pixels:this.pixels},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      vertexShader:`uniform float pixels;attribute vec4 tint;varying vec3 color;
      void main(){
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=p;
        gl_PointSize=clamp(tint.a*pixels*28./p.w,1.,140.);
        color=tint.rgb;
      }`,
      fragmentShader:`varying vec3 color;
      void main(){
        vec2 d=(gl_PointCoord-.5)*2.; float r=dot(d,d);
        if(r>1.)discard;
        float f=exp(-10.*r)*.59+exp(-3.7*r)*.17+exp(-40.*r)*.53-.004;
        gl_FragColor=vec4(color*f,1.);
      }`
    })
    const cloud=new T.Points(this.g,mat);cloud.frustumCulled=false;cloud.renderOrder=5;scene.add(cloud)

    this.newYear=targets('2027',this.count)
    this.oldYear=targets('2026',this.count)
    this.orbits=Array.from({length:this.count},(_,i)=>{
      let a=i*2.399963,b=rnd(),rr=.3+.7*rnd(),y=2*b-1,w=Math.sqrt(1-y*y)
      return [rr*w*Math.sin(a),rr*y,rr*w*Math.cos(a),rnd(),rnd(),rnd()]
    })
    this.motes=Array.from({length:small?115:220},()=>[sym()*15,rnd()*3,5-rnd()*15,rnd()])
    this.reset()
  }
  reset(){this.shells=[];this.pushes=[];this.flash=0;this.boomed=false;this.lifted=false}
  resize(w,h,height){

    this.aspect=w/h
    this.unit=H*Math.min(.98,w/h)
    this.paint=projectMarks(this.marks,w/h)
    this.sources=this.paint.filter(m=>m.delay<5.2&&m.strength>.43&&Math.abs(m.x)<.55*w/h)
    // Sort by longitude so that light travels in coherent streams, with
    // the crescent above the right shore feeding the final digit.
    const moon=projectMarks(Array.from({length:74},(_,i)=>{
      const a=-1.31+i/73*3.3
      return {x:1047+42*Math.cos(a),y:266+42*Math.sin(a),moon:true}
    }),w/h)
    this.origins=this.sources.concat(moon).filter(m=>Math.abs(m.x)<.57*w/h&&m.y<.65).sort((a,b)=>a.x-b.x)
    this.pixels.value=Math.max(.65,height/850)
  }
  add(x,y,z,r,c,k=1){
    if(this.n>=this.max||k<=0||y<-.05)return
    let l=this.n*3,m=this.n*4
    this.xyz[l]=x;this.xyz[l+1]=y;this.xyz[l+2]=z
    this.ink[m]=c[0]*k;this.ink[m+1]=c[1]*k;this.ink[m+2]=c[2]*k;this.ink[m+3]=r
    this.n++
  }
  shoot(now,{x,y,size,palette,point,t}){
    if(this.shells.length>=16)this.shells.shift()
    const origin=point||new T.Vector3(x*this.unit,(.61-y)*H,Z)
    const duration=point?.78:flight({t,y})
    const side=Math.sign(origin.x)||1
    const shell={now,x:origin.x,y:origin.y,z:origin.z,scale:size*5,
      c:hues[palette],duration,offset:-origin.x*.24,
      curve:side*Math.min(origin.y*.13,1.52)*Math.cos((t??now)*1.4)}
    shell.threads=traceThreads(this.landscape,shell,this.aspect,this.small)
    this.shells.push(shell)
    return duration
  }

  push(point,now){
    if(!point)return
    const last=this.pushes.at(-1)
    if(last&&now-last.now<.055&&point.distanceToSquared(last.point)<.64)return
    this.pushes.push({point,now})
    if(this.pushes.length>6)this.pushes.shift()
  }
  glint(x,y,z,c,scale=1){
    this.add(x,y,z,45*scale,c,.42)
    this.add(x,y,z,13*scale,cream,1.8)
    for(let i=1;i<10;i++)for(const s of [-1,1]){
      this.add(x+s*i*.083*scale,y,z,3*scale,c,(1-i/10)*.73)
      this.add(x,y+s*i*.06*scale,z,2.5*scale,c,(1-i/10)*.6)
    }
  }
  drawThreads(shell,t,camera){
    const depth=camera.position.z-Z
    for(const {points,delay,duration,seed} of shell.threads){
      const u=(t-delay)/duration
      if(u<0||u>1.24)continue
      const color=seed>.72?cream:shell.c
      const intensity=(.57+.78*seed)*(.82+.18*Math.sin(31*t+71*seed))
      for(let j=0;j<8;j++){
        const p=u-j*.022
        if(p<=0||p>=1)continue
        const v=(points.length-1)*(1-(1-p)**1.34)
        const i=Math.floor(v),f=v-i
        const a=points[i],b=points[i+1]
        const x=camera.position.x+depth*mix(a[0],b[0],f)
        const y=camera.position.y+depth*mix(a[1],b[1],f)
        const k=intensity*ease(0,.11,p)*(1-ease(.43,1,p))*(1-j/8)**1.8
        this.add(x,y,Z,j===0?5.1+seed*2:3.45,color,k)
        if(!j&&seed>.52)this.add(x,y,Z,12,color,k*.11)
      }
    }
  }
  risingLights(now,camera){
    this.shells=this.shells.filter(s=>now<s.now+s.duration+2.75)
    for(const s of this.shells){
      const age=now-s.now,t=age-s.duration
      if(age<0)continue
      if(t>0)this.drawThreads(s,t,camera)
      if(t>.62)continue
      const power=ease(0,.11,age)*(1-ease(0,.53,t))
      const tip=pathAt(s,age/s.duration)
      const tail=Math.min(.72,s.duration*.79)
      if(t<tail){
        this.brush.start(s.now*7)
        for(let i=0;i<=38;i++){
          const u=i/38,when=age-u*tail
          if(when<0)break
          if(when>s.duration)continue
          const {x,y,z}=pathAt(s,when/s.duration)
          const amount=(1-u)**1.5*power
          this.brush.point(x,y,z,(.038+.16*amount)*s.scale,s.c,amount,when*19)
          for(let n=0;n<3;n++){
            const [dx,dy,dz,l,h]=this.orbits[i*3+n]
            const spread=(.05+.54*u)*s.scale
            this.add(x+dx*spread,y+dy*spread,z+dz*spread,2.5+4*h,l>.68?cream:s.c,amount*(.57+l))
          }
        }
      }
      if(power>.01)this.glint(tip.x,tip.y,tip.z,s.c,(.48+.39*s.scale)*power)
      this.add(tip.x,tip.y,tip.z,49*s.scale,s.c,.44*power)
    }
  }
  paintGlints(age,camera){
    const depth=camera.position.z-Z
    for(const m of this.paint){
      const a=age-m.delay
      const approach=age+.67*m.delay+.62*m.seed
      const energy=ease(-.94,0,approach)*(1-ease(0,1.25,approach))*.7+
        ease(-.14,.19,a)*(1-ease(.23,1.24,a))
      if(energy<.01)continue
      const x=camera.position.x+m.x*depth,y=camera.position.y+m.y*depth
      const k=m.strength*energy
      this.add(x,y,Z,Math.min(44,16+m.length*.71),blue,.27*k)
      if(m.seed>.58){
        const pulse=Math.max(0,Math.cos(a*5.4+m.seed*41))**4
        this.add(x,y,Z,6,cream,pulse*k)
      }
    }
  }
  gather(t,now,camera){
    const width=this.unit*.79
    for(let i=0;i<this.count;i++){
      const p=this.oldYear[i],[dx,dy,dz,j,l,h]=this.orbits[i]
      const origin=this.origins[Math.floor((p.k+l)*.25*this.origins.length)]
      const start=20.35+.95*j+.53*origin.x+.35*p.u
      const leave=ease(start,start+.78,t)
      if(!leave)continue
      const q=ease(start+.15,start+2.92+.38*h,t)
      const collect=ease(26.53+1.29*p.u+.23*l,29.68+1.1*p.u+.12*l,t)
      const z=Z+dz*(.62+3*(1-q))
      const arc=Math.sin(q*Math.PI)
      const sign=p.k<2?1:-1
      let x=mix(camera.position.x+origin.x*(camera.position.z-z)+dx*.19,p.x*width,q)
      let y=mix(camera.position.y+origin.y*(camera.position.z-z)+dy*.24,10.36+p.y*width,q)
      x+=arc*(sign*(1.4+l)+dx*.45)+.037*Math.sin(now+j*32)
      y+=arc*(.6+1.13*l+dy*.46)+.04*Math.cos(now+h*39)
      // Four gently bending streams, each following the order of the pen
      // through one numeral, arrive at the same point on the water.
      const edge=Math.sin(collect*Math.PI)
      const centre=(p.k-1.5)*width*.254
      const lane=centre*(1-collect)+sign*edge*(p.k===1||p.k===2?1.69:2.58)+edge*1.16*Math.sin(collect*5.6)
      const narrow=ease(0,.32,collect)
      const tx=mix(x,lane,narrow)+edge*(dx*.31+.19*Math.cos(collect*8))
      const ty=mix(y,10.36,narrow)*(1-collect)+.33*collect+edge*(.5+.28*dy)
      const c=collect>.17+.33*j?gold:origin.moon||p.k===3?cream:blue
      const fade=(1-ease(.71,.998,collect))*(.54+.38*Math.sin(j*68+now*(1.4+l)))
      const light=fade*leave*(.24+.76*q)*(1-.54*narrow)
      this.add(tx,ty,z,3+3*h,c,light)
      if(h>.91)this.add(tx,ty,z,16,c,.35*light)
    }
    const seed=ease(29.25,30.93,t)
    if(seed>0){
      this.glint(0,.33,Z,cream,seed)
      for(let i=0;i<710;i++){
        const [,dy,dz,j,l,a]=this.orbits[i]
        const r=(.3+1.33*l)*(.8+.2*Math.sin(now*1.6+j*9))*seed
        this.add(Math.sin(now*2+a*TAU)*r,.33+Math.abs(dy)*r,Z+dz,2.6+a*2.4,gold,.6*seed)
      }
    }
  }
  years(t,now,mode,charge,camera){
    if(t<31){this.gather(t,now,camera);return}
    const {x:cx,y:cyEye}=eyePosition(camera,Z)
    const unit=this.unit,N=this.count
    const width=unit*.79,cy=10.36
    const k=ease(43,49,t)
    const gate=mode==='wish'||mode==='holding'
    if(gate||t>=31&&t<37){
      const u=gate?0:(t-31)/6
      const rise=gate?0:1-(1-u)**1.7
      if(!gate)this.lifted=true
      const x=cx*rise,y=mix(.33,cyEye,rise)
      for(let i=0;i<710;i++){
        const [dx,dy,dz,j,l,a]=this.orbits[i]
        const q=gate?1-charge*.95:0
        const r=q*(.3+1.33*l)*(.8+.2*Math.sin(now*1.6+j*9))
        const tail=gate?0:Math.min(y-.16,6.4)*j*j*(1-ease(.82,1,u))
        const th=now*2+a*TAU
        this.add(x+Math.sin(th)*r+dx*tail*.12-cx*tail/cyEye,y+Math.abs(dy)*r-tail,
          Z+dz*(1+tail),2.6+a*2.4,gold,(.6+.28*charge-.08*tail)*(1-ease(.91,1,u)))
      }
      if(!gate)this.paintGlints(t-37,camera)
      this.glint(x,y,Z,cream,1+charge+1.75*ease(.82,1,u))
      return
    }
    this.boomed=true
    const age=t-37
    if(age<8)this.paintGlints(age,camera)
    if(age<.64)this.glint(cx,cyEye,Z,cream,2.75*(1-ease(0,.64,age)))
    for(let i=0;i<N;i++){
      const [dx,dy,dz,j,l,h]=this.orbits[i]
      const p=this.newYear[i]
      const q=ease(.0,.78,k-.19*(p.k===3?p.u:j))
      let x=0,y=0,z=Z+dz*(.65+6*(1-q)),ready=1
      if(q<1){
        const mark=this.sources[Math.floor(l*this.sources.length)]
        const elapsed=age-mark.delay
        ready=ease(.17,1.16,elapsed)*(.055+.32*ease(3.4,5.9,age)+.625*q)
        if(ready===0)continue
        const depth=camera.position.z-z
        const loose=ease(4.1,8,age)
        const spread=.44+loose*3.2
        x=camera.position.x+mark.x*depth+dx*spread
        y=camera.position.y+mark.y*depth+dy*spread-loose*(3.6+2.2*h)
      }
      x=mix(x,p.x*width,q)+.041*Math.sin(now+l*34)
      y=mix(y,cy+p.y*width,q)+.048*Math.cos(now*.8+j*31)
      x+=Math.sin(q*Math.PI)*Math.cos(l*6.28)*1.42
      y+=Math.sin(q*Math.PI)*Math.sin(l*6.28)*1.42
      for(const v of this.pushes){
        const vx=x-v.point.x,vy=y-v.point.y,a=now-v.now
        const kick=ease(0,.14,a)*(1-ease(.18,1.55,a))*Math.exp(-.24*(vx*vx+vy*vy))
        x+=(vx+dx)*kick*2;y+=(vy+dy)*kick*2;z+=dz*kick*4
      }
      const c=age<2+3*j?blue:h>.8?cream:gold
      const intensity=.59+.39*Math.sin(j*88+now*(1.3+2*l))
      this.add(x,y,z,h>.94?15:3.2+2.85*h,c,intensity*ready*(h>.94?.36:1.09))
      if(h>.968)this.add(x,y,z,35,c,.066*q)
    }
  }
  update(now,dt,show,camera){
    this.brush.reset()
    this.m=0;this.n=0;this.flash*=Math.exp(-dt*3.1)
    this.pushes=this.pushes.filter(p=>now-p.now<1.55)
    if(show.t>=20.35)this.years(show.t,now,show.mode,show.charge,camera)
    this.risingLights(now,camera)
    this.brush.upload()
    for(const [x,y,z,r] of this.motes){
      const a=.5+.5*Math.sin(now*1.75+15*r)
      this.add(x+Math.sin(now*.34+r*44)*.38,y+.66+.38*Math.sin(now*.39+r*20),z,.64+r*.82,gold,a*.92)
    }

    this.g.setDrawRange(0,this.n)
    for(const buf of Object.values(this.g.attributes)){
      buf.clearUpdateRanges();buf.addUpdateRange(0,this.n*buf.itemSize);buf.needsUpdate=true
    }
    const skyLight=ease(34,37.8,show.t)*(1-ease(40.8,47,show.t))
    return this.flash+.24*skyLight+.19*ease(46,50,show.t)
  }
}
