import * as T from 'three'
import {clamp, ease, random} from './show.js'
import {HOLD_SECONDS} from './gesture.js'
import {Brush} from './brush.js'
import {eyePosition} from './sky.js'
import {petals} from './bloom.js'
import {projectMarks} from './flow.js'

const TAU=2*Math.PI
const gold=[1,.64,.21],cream=[1,.9,.59],blue=[.3,.88,1]
const hues=[gold,[1,.33,.53],blue,[.84,.87,1],[.74,.46,1]]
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
function throwShape(type,i,count){
  const a=TAU*i/count,r=.76+.24*rnd(),u=sym()*2
  if(type==='heart')return [Math.sin(a)**3,(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)+2)/17,sym()*.15]
  if(type==='ring')return [Math.sin(a),Math.cos(a),.24*Math.sin(a)]
  if(type==='fan'){
    const b=Math.round(u*5)*.17+sym()*.045
    return [Math.sin(b)*r,Math.cos(b)*r,sym()*.29]
  }
  const v=i*2.3999632,lat=(i+.5)*2/count-1
  const circle=Math.sqrt(1-lat*lat)*r
  return [Math.cos(v)*circle,lat*r,Math.sin(v)*circle]
}
export class Lights{
  constructor(scene,sound,small,marks){
    this.marks=marks
    this.sound=sound;this.small=small
    this.brush=new Brush(scene,small)
    this.count=small?5000:10300
    this.max=small?36500:72000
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
    // Connected brush filaments keep fast-moving trails intact on high-DPI screens.
    this.lineGeo=new T.BufferGeometry()
    this.segments=new Float32Array(3*2*24000)
    this.tones=new Float32Array(this.segments.length)
    this.lineGeo.setAttribute('position',new T.BufferAttribute(this.segments,3).setUsage(T.DynamicDrawUsage))
    this.lineGeo.setAttribute('color',new T.BufferAttribute(this.tones,3).setUsage(T.DynamicDrawUsage))
    const lines=new T.LineSegments(this.lineGeo,new T.LineBasicMaterial({
      transparent:true,blending:T.AdditiveBlending,vertexColors:true,depthWrite:false,opacity:.57
    }))
    lines.frustumCulled=false;lines.renderOrder=4;scene.add(lines)
    this.newYear=targets('2027',this.count)
    this.oldYear=targets('2026',this.count)
    this.orbits=Array.from({length:this.count},(_,i)=>{
      let a=i*2.399963,b=rnd(),rr=.3+.7*rnd(),y=2*b-1,w=Math.sqrt(1-y*y)
      return [rr*w*Math.sin(a),rr*y,rr*w*Math.cos(a),rnd(),rnd(),rnd()]
    })
    this.motes=Array.from({length:small?115:220},()=>[sym()*15,rnd()*3,5-rnd()*15,rnd()])
    this.reset()
  }
  reset(){this.shells=[];this.afterglow=null;this.penDim=0;this.pushes=[];this.flash=0;this.boomed=false;this.lifted=false}
  resize(w,h,height){
    this.w=w;this.h=h;this.dpr=height/h
    this.unit=H*Math.min(.98,w/h)
    this.paint=projectMarks(this.marks,w/h)
    this.sources=this.paint.filter(m=>m.delay<5.2&&m.strength>.43&&Math.abs(m.x)<.55*w/h)
    this.pixels.value=Math.max(.65,height/850)
  }
  add(x,y,z,r,c,k=1){
    if(this.n>=this.max||k<=0||y<-.05)return
    let l=this.n*3,m=this.n*4
    this.xyz[l]=x;this.xyz[l+1]=y;this.xyz[l+2]=z
    this.ink[m]=c[0]*k;this.ink[m+1]=c[1]*k;this.ink[m+2]=c[2]*k;this.ink[m+3]=r
    this.n++
  }
  connect(c,f){
    let off=this.m*6
    if(off>=this.segments.length||this.n<2||f<.003)return
    for(let j=0;j<6;j++){
      this.segments[off+j]=this.xyz[(this.n-2)*3+j]
      this.tones[off+j]=c[j%3]*f
    }
    this.m++
  }
  shoot(now,{x,y,size,palette,kind='peony',point}){
    if(this.shells.length>=(this.small?11:14))this.shells.shift()
    const c=hues[palette],count=kind==='heart'?(this.small?148:212):this.small?82:145
    const origin=point||new T.Vector3(x*this.unit,kind==='fan'?.78:(.61-y)*H,Z)
    const duration=kind==='fan'?0:point?.46:1.03+rnd()*.39
    const rays=Array.from({length:count},(_,i)=>[...throwShape(kind,i,count),.67+rnd()*.48,rnd()])
    const scale=kind==='fan'?1.42:kind==='peony'?1.17:1
    this.shells.push({now,x:origin.x,y:origin.y,z:origin.z,radius:scale*size*Math.min(H,this.unit*1.45),kind,c,rays,duration,hit:false})
    if(duration)this.sound.launch(.38)
  }
  handwriting(camera,pen,held,now){
    const tail=this.afterglow
    if(tail&&now-tail.at>.85)this.afterglow=null
    if(!camera||(!this.afterglow&&(!pen||held<.1)))return
    // Project onto a camera-facing plane, keeping the ink under the fingertip.
    const depth=1.1,scale=depth*Math.tan(camera.fov*Math.PI/360)/camera.zoom
    const size=depth*this.dpr/(28*this.pixels.value),p=new T.Vector3()
    const dot=(x,y,r,c,k)=>{
      p.set((2*x/this.w-1)*scale*camera.aspect,(1-2*y/this.h)*scale,-depth)
      p.applyQuaternion(camera.quaternion).add(camera.position)
      this.add(p.x,p.y,p.z,r*size,c,k)
    }
    const stroke=(path,age,center)=>{
      const fade=1-ease(.02,center?.5:.85,age)
      if(fade<=0)return
      const collapse=center?ease(0,.48,age):0
      for(let i=0;i<path.length;i++){
        const pos=path[i],j=this.orbits[i]
        const x=center?mix(pos.x,center.x,collapse):pos.x+j[0]*age*45
        const y=center?mix(pos.y,center.y,collapse):pos.y+j[1]*age*45+age*age*35
        dot(x,y,12,gold,.83*fade)
        if(i)this.connect(cream,fade*.9)
      }
      for(let i=0;i<path.length;i+=2){
        const {x,y}=path[i],j=this.orbits[i],phase=now*6+18*j[4]
        const r=8+12*j[3]+age*32
        dot(x+j[0]*r,y+j[1]*r+age*age*23,4+7*j[5],i%6?gold:cream,(.92+.69*Math.sin(phase))*fade)
      }
    }
    if(this.afterglow)stroke(tail.path,now-tail.at,tail.heart?tail.center:null)
    if(!pen||held<.1)return
    const {x,y}=pen.path.at(-1),drawing=pen.kind==='draw'
    if(drawing)stroke(pen.path,0,null)
    const strength=ease(.1,HOLD_SECONDS,held)
    const radius=drawing?12:24+10*strength+3*Math.sin(held*5)
    for(let i=0;i<48;i++){
      const a=now*3+i*TAU/48,r=radius*(1+.09*Math.sin(3*a+now))
      dot(x+Math.cos(a)*r,y+Math.sin(a)*r,i%8?5:13,gold,strength*(i%8?.65:1.4))
    }
    dot(x,y,48,gold,.64*strength)
    dot(x,y,14,cream,2*strength)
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
  bursts(now){
    this.shells=this.shells.filter(s=>now-s.now<s.duration+4.5)
    for(const s of this.shells){
      const t=now-s.now-s.duration
      if(t<0){
        for(let n=0;n<52;n++){
          const u=clamp(1+(t-n*.006)/s.duration)
          this.add(s.x+.45*(1-u)+sym()*.03,u*(1.64-.64*u)*s.y,s.z,6-n*.07,gold,1-n/52)
        }
        continue
      }
      const fan=s.kind==='fan'
      if(!s.hit){
        s.hit=true;this.flash=Math.max(this.flash,fan?.09:.23)
        this.sound.boom(fan?.19:.55,clamp(s.x/12,-1,1))
      }
      if(t<.69)this.add(s.x,s.y,s.z,118,s.c,(1-t/.69)*.57)
      if(!fan&&t<1.45){
        const glow=1-ease(.24,1.45,t)
        for(let i=0;i<36;i++){
          const [dx,dy,dz,j]=this.orbits[i]
          const r=s.radius*(1-Math.exp(-t*2))*.47
          this.add(s.x+dx*r,s.y+dy*r-.56*t*t,s.z+dz*r,3+5*j,cream,glow)
        }
      }
      if(s.kind==='heart'){
        const fade=1-ease(1.45,3.15,t)
        for(const [dx,dy,dz,life,shade] of s.rays){
          const glow=fade*(.81+.26*Math.sin(shade*51+t*7))
          const radius=s.radius*(1-Math.exp(-t*3.7))
          const fall=t*t*(.28+.45*life*ease(1.2,2.5,t))
          const x=s.x+dx*radius,y=s.y+dy*radius-fall,z=s.z+dz*radius
          this.add(x,y,z,21,s.c,.36*glow)
          this.add(x,y,z,6,s.c,1.78*glow)
          // Trailing sparks peel off the outer contour as it expands.
          if(shade>.48&&t<2.4){
            for(let j=1;j<=10;j++){
              const age=Math.max(0,t-.048*j)
              const r=s.radius*(1-Math.exp(-age*3.7))*(1-j*.013*life)
              const k=glow*(1-j/11)*(1-ease(.8,2.4,t))
              this.add(s.x+dx*r,s.y+dy*r-fall-j*j*.006*shade,z,4.8,s.c,k*.68)
              this.connect(s.c,k*.39)
            }
          }
          if(t>.16){
            const r=radius*(.73+.065*Math.sin((t-.16)*4))
            this.add(s.x+dx*r,s.y+dy*r-fall,z,5.5,gold,glow*ease(.16,.52,t))
          }
          if(shade<.52){
            const r=radius*(.42+life*.69)
            this.add(s.x+dx*r,s.y+dy*r-fall-t*t*shade,z,4,cream,glow*(.9+.9*Math.sin(t*9+life*23)))
          }
        }
        continue
      }
      petals(this,s,t)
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
  years(t,now,mode,charge,camera){
    const {x:cx,y:cyEye}=eyePosition(camera,Z)
    const unit=this.unit,old=t<65,N=this.count
    const width=unit*.79,cy=10.36
    let brightness=1-.95*this.penDim
    if(mode==='free'){
      for(const s of this.shells)if(s.kind==='heart'){
        const a=now-s.now
        brightness=Math.min(brightness,1-.93*ease(.1,.62,a)*(1-ease(2,3.55,a)))
      }
    }
    const k=old?ease(53,56.5,t):ease(77,83,t)
    const fade=old?1-ease(60,63,t):1
    const gate=mode==='wish'||mode==='holding'
    if(gate||t>=65&&t<71){
      const u=gate?0:(t-65)/6
      const rise=gate?0:1-(1-u)**1.7
      if(!gate&&!this.lifted){this.sound.launch(1.45);this.lifted=true}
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
      if(!gate)this.paintGlints(t-71,camera)
      this.glint(x,y,Z,cream,1+charge+1.75*ease(.82,1,u))
      return
    }
    if(!old&&!this.boomed){
      this.boomed=true;this.sound.unfurl()
    }
    const age=t-71
    if(!old&&age<8)this.paintGlints(age,camera)
    if(!old&&age<.64)this.glint(cx,cyEye,Z,cream,2.75*(1-ease(0,.64,age)))
    for(let i=0;i<N;i++){
      const [dx,dy,dz,j,l,h]=this.orbits[i]
      const p=old?this.oldYear[i]:this.newYear[i]
      const d=old?1-ease(60.6+j,62.7+j,t):brightness
      if(d<=0)continue
      const q=ease(.0,.78,k-.19*(p.k===3?p.u:j))
      const drift=old?(1-d)*5:0
      let x=dx*unit*.62,y=10.8+dy*9,z=Z+dz*(.65+6*(1-q))
      let ready=old?ease(52,54,t):1
      if(!old&&q<1){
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
      x=mix(x,p.x*width,q)+.041*Math.sin(now+l*34)+dx*drift
      y=mix(y,cy+p.y*width,q)+.048*Math.cos(now*.8+j*31)-drift
      x+=Math.sin(q*Math.PI)*Math.cos(l*6.28)*1.42
      y+=Math.sin(q*Math.PI)*Math.sin(l*6.28)*1.42
      for(const v of this.pushes){
        const vx=x-v.point.x,vy=y-v.point.y,a=now-v.now
        const kick=ease(0,.14,a)*(1-ease(.18,1.55,a))*Math.exp(-.24*(vx*vx+vy*vy))
        x+=(vx+dx)*kick*2;y+=(vy+dy)*kick*2;z+=dz*kick*4
      }
      const c=(old?p.k!==3:age<2+3*j)?blue:h>.8?cream:gold
      const intensity=(.59+.39*Math.sin(j*88+now*(1.3+2*l)))*d
      this.add(x,y,z,h>.94?15:3.2+2.85*h,c,intensity*ready*(h>.94?.36:1.09))
      if(h>.968)this.add(x,y,z,35,c,.066*q*d)
    }
    if(old&&t>61){
      let q=ease(61.7,65,t)
      this.glint(width*.37*(1-q),mix(cy,.35,q*q),Z,cream,1.3-fade*.4)
    }
  }
  update(now,dt,show,camera,pen,held){
    this.brush.reset()
    this.m=0;this.n=0;this.flash*=Math.exp(-dt*3.1)
    const drawing=pen?.kind==='draw'||this.afterglow&&now-this.afterglow.at<.46
    this.penDim=clamp(this.penDim+dt*(drawing?4:-2))
    this.handwriting(camera,pen,held,now)
    this.pushes=this.pushes.filter(p=>now-p.now<1.55)
    if(show.t>=52)this.years(show.t,now,show.mode,show.charge,camera)
    this.bursts(now)
    this.brush.upload()
    const shooting=now%17
    if(shooting>7&&shooting<8.6&&(show.t<52||show.mode==='free')){
      for(let i=0;i<82;i++){
        const u=(shooting-7-i*.006)/1.08
        if(u>=0&&u<=1)this.add((.45-u)*this.unit,16.3-u*9,-24,3.5-i*.033,cream,Math.sin(Math.PI*u)*(1-i/82))
      }
    }
    for(const [x,y,z,r] of this.motes){
      const a=.5+.5*Math.sin(now*1.75+15*r)
      this.add(x+Math.sin(now*.34+r*44)*.38,y+.66+.38*Math.sin(now*.39+r*20),z,.64+r*.82,gold,a*.92)
    }
    this.lineGeo.setDrawRange(0,this.m*2)
    for(const buf of Object.values(this.lineGeo.attributes)){
      buf.clearUpdateRanges()
      if(this.m){buf.addUpdateRange(0,this.m*6);buf.needsUpdate=true}
    }
    this.g.setDrawRange(0,this.n)
    for(const buf of Object.values(this.g.attributes)){
      buf.clearUpdateRanges();buf.addUpdateRange(0,this.n*buf.itemSize);buf.needsUpdate=true
    }
    const skyLight=ease(68,71.8,show.t)*(1-ease(74.8,81,show.t))
    return this.flash+.24*skyLight+.19*ease(80,84,show.t)
  }
}
