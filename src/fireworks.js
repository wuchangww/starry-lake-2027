import * as T from 'three'
import {clamp, ease, random} from './show.js'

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
  constructor(scene,sound,small){
    this.sound=sound;this.small=small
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
  reset(){this.shells=[];this.trails=[];this.pushes=[];this.flash=0;this.boomed=false;this.lifted=false}
  resize(w,h,height){
    this.unit=H*Math.min(.98,w/h)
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
    const c=hues[palette],count=this.small?82:145
    const origin=point||new T.Vector3(x*this.unit,kind==='fan'?.44:(.61-y)*H,Z)
    const duration=kind==='fan'?0:point?.46:1.03+rnd()*.39
    const rays=Array.from({length:count},(_,i)=>[...throwShape(kind,i,count),.67+rnd()*.48,rnd()])
    this.shells.push({now,x:origin.x,y:origin.y,z:origin.z,radius:size*Math.min(H,this.unit*1.45),kind,c,rays,duration,hit:false})
    if(duration)this.sound.launch(.38)
  }
  trace(point,now,color=gold){
    if(this.trails.length>160)this.trails.shift()
    this.trails.push({point,now,color})
  }
  push(point,now){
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
      const willow=s.kind==='willow',fan=s.kind==='fan'
      if(!s.hit){
        s.hit=true;this.flash=Math.max(this.flash,fan?.09:.23)
        this.sound.boom(fan?.19:.55,clamp(s.x/12,-1,1))
      }
      if(t<.36)this.add(s.x,s.y,s.z,118,s.c,(1-t/.36)*.65)
      const count=willow||fan?31:s.kind==='peony'?14:6
      for(const [dx,dy,dz,life,shade] of s.rays){
        const length=(willow?3.8:fan?2.09:2.8)*life
        if(t>length)continue
        const c=shade>.85?cream:s.c
        const light=(1-ease(length*.36,length,t))*(.75+.25*Math.sin(shade*125+t*14))
        for(let j=0;j<count;j++){
          const q=j/count
          const age=t-q*Math.min(t,willow?1.12:.49)
          const r=s.radius*(1-Math.exp(-age*(fan?2:2.55)))
          const y=s.y+dy*r-age*age*(fan?1.81:willow?.91:.45)
          const x=s.x+dx*r+.09*age*age,z=s.z+dz*r
          if(y<0)break
          if(j===0){
            this.add(x,y,z,17,c,.57*light)
            this.add(x,y,z,4.6,c,1.65*light)
          }else {
            this.add(x,y,z,5.2-q*2.2,c,(1-q)*light*(willow?.75:.46))
            if(j%2&&shade>.38)this.connect(c,light*(1-q)*.4)
          }
        }
      }
    }
  }
  years(t,now,mode,charge){
    const unit=this.unit,old=t<65,N=this.count
    const width=unit*.79,cy=10.36
    const k=old?ease(53,56.5,t):ease(77,83,t)
    const fade=old?1-ease(60,63,t):1
    const gate=mode==='wish'||mode==='holding'
    if(gate||t>=65&&t<71){
      const u=gate?0:(t-65)/6
      const rise=gate?0:1-(1-u)**1.7
      if(!gate&&!this.lifted){this.sound.launch(1.45);this.lifted=true}
      const y=.33+rise*11.6
      for(let i=0;i<620;i++){
        const [dx,dy,dz,j,l,a]=this.orbits[i]
        const q=gate?1-charge*.95:0
        const r=q*(.3+1.33*l)*(.8+.2*Math.sin(now*1.6+j*9))
        const tail=gate?0:Math.min(y-.16,5.5)*j*j
        this.add(Math.sin(now*2+a*TAU)*r+dx*tail*.06,y+Math.abs(dy)*r-tail,Z+dz*(1+tail),2.6+a*2.4,gold,.6+.28*charge-.08*tail)
      }
      this.glint(0,y,Z,cream,1+charge)
      return
    }
    if(!old&&!this.boomed){
      this.boomed=true;this.flash=1.85;this.sound.boom(1.65,0)
    }
    const age=t-71
    const R=Math.min(13.65,unit*.575)
    if(!old&&age<8.2){
      const strength=1-ease(4.3,8.2,age)
      const rays=this.small?390:690
      if(age<1.35)this.add(0,11.93,Z,138,cream,(1-age/1.35)*.86)
      for(let i=0;i<rays;i++){
        const [,,z,j,l,h]=this.orbits[i]
        const th=i*2.4,core=i%6===0
        const radius=R*(core?.34:.72+.33*j)
        const dx=Math.sin(th)*radius,dy=Math.cos(th)*radius
        const light=strength*(.93+.38*Math.sin(now*5+j*18))
        const steps=core?11:48
        let visible=false
        for(let n=0;n<steps;n++){
          const u=n/steps,a=Math.max(0,age-u*Math.min(age,4.6))
          const scale=1-Math.exp(-a*1.39)
          const x=dx*scale+.084*a*a*l
          const y=11.93+dy*scale-a*a*(.31+h*.16)
          const c=core?blue:h>.74?cream:gold
          if(y<0){visible=false;continue}
          this.add(x,y,Z+z*6*scale, (n===0?11:6-u*3),c,light*(1-u)*(n===0?1.36:.83))
          if(visible&&!core&&j>.28)this.connect(c,light*(1-u)*.62)
          visible=true
          if(n===0)this.add(x,y,Z+z*6*scale,26,c,light*.19)
        }
      }
    }
    for(let i=0;i<N;i++){
      const [dx,dy,dz,j,l,h]=this.orbits[i]
      const p=old?this.oldYear[i]:this.newYear[i]
      const d=old?1-ease(60.6+j,62.7+j,t):1
      if(d<=0)continue
      const q=ease(.0,.78,k-.19*(p.k===3?p.u:j))
      const radius=old?unit*.62:R*(1-Math.exp(-age*1.11))
      const drift=old?(1-d)*5:0
      let x=mix(dx*radius,p.x*width,q)+.041*Math.sin(now+l*34)+dx*drift
      let y=mix(old?10.8+dy*9:11.93+dy*radius-Math.min(8,age*age*.12),cy+p.y*width,q)+.048*Math.cos(now*.8+j*31)-drift
      let z=Z+dz*(.65+6*(1-q))
      x+=Math.sin(q*Math.PI)*Math.cos(l*6.28)*1.42
      y+=Math.sin(q*Math.PI)*Math.sin(l*6.28)*1.42
      for(const v of this.pushes){
        const vx=x-v.point.x,vy=y-v.point.y,a=now-v.now
        const kick=Math.sin(Math.PI*a/2)*Math.exp(-.24*(vx*vx+vy*vy))
        x+=(vx+dx)*kick*2;y+=(vy+dy)*kick*2;z+=dz*kick*4
      }
      const c=old&&p.k!==3?blue:h>.8?cream:gold
      const intensity=(.59+.39*Math.sin(j*88+now*(1.3+2*l)))*d
      const ready=old?ease(52,54,t):ease(.05,.78,age)
      this.add(x,y,z,h>.94?15:3.2+2.85*h,c,intensity*ready*(h>.94?.36:1.09))
      if(h>.968)this.add(x,y,z,35,c,.066*q*d)
      if(!old&&i<330&&age<8){
        const a=clamp((age-1)/6)
        this.add(dx*11,12+dy*10-a*a*9,Z+a*28*(.95+l*.11),2.2,gold,.55*ease(0,.3,a)*(1-ease(.75,1,a)))
      }
    }
    if(old&&t>61){
      let q=ease(61.7,65,t)
      this.glint(width*.37*(1-q),mix(cy,.35,q*q),Z,cream,1.3-fade*.4)
    }
  }
  update(now,dt,show){
    this.m=0;this.n=0;this.flash*=Math.exp(-dt*3.1)
    this.pushes=this.pushes.filter(p=>now-p.now<2)
    if(show.t>=52)this.years(show.t,now,show.mode,show.charge)
    this.bursts(now)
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
    this.trails=this.trails.filter(o=>now-o.now<1.58)
    for(const {point,now:t,color} of this.trails){
      const age=now-t
      for(let n=0;n<9;n++){
        const [x,y,z]=this.orbits[n]
        this.add(point.x+x*age,point.y+y*age-age*age*.44,point.z+z*age,4.8-age*2,color,1-age/1.58)
      }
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
    return this.flash+(show.t>=71?1.17*(1-ease(73,79,show.t))+.19*ease(80,84,show.t):0)
  }
}
