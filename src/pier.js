import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {random,clamp} from './show.js'

const V=(...p)=>new T.Vector3(...p)
const woodRand=random(251)
function woodenBoard(){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=128
  const c=canvas.getContext('2d')
  c.fillStyle='#674639';c.fillRect(0,0,768,128)
  const color=['#241a23','#282336','#cf7a3e','#a26347','#3d3143','#4c3a40','#dc925a','#9e6745']
  for(let i=0;i<2700;i++){
    const x=woodRand()*890-140,y=woodRand()*135,w=2+woodRand()**2*205
    c.lineWidth=.3+woodRand()**4*10;c.globalAlpha=.22+woodRand()*.68
    c.strokeStyle=color[Math.floor(woodRand()*color.length)]
    c.beginPath();c.moveTo(x,y)
    c.bezierCurveTo(x+w*.45,y+woodRand()*7-3,x+w*.6,y-3,x+w,y+woodRand()*5-2);c.stroke()
  }
  for(let i=0;i<260;i++){
    const u=woodRand()*790-25,v=woodRand()*129,len=8+woodRand()**1.6*83
    c.beginPath();c.moveTo(u,v)
    c.quadraticCurveTo(u+len*.42,v-woodRand()*9,u+len,v+woodRand()*6-3)
    c.quadraticCurveTo(u+len*.55,v+woodRand()*7,u,v)
    c.globalAlpha=.19+woodRand()*.53;c.fillStyle=color[i%8];c.fill()
  }
  const m=new T.CanvasTexture(canvas);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4
  return new T.MeshStandardMaterial({map:m,bumpMap:m,bumpScale:.021,roughness:.71})
}
function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=128
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [p,a] of [[0,1],[.1,.72],[.22,.39],[.48,.105],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}
function attach(parent,obj,x=0,y=0,z=0){
  obj.position.set(x,y,z);parent.add(obj);return obj
}
const group=(p,...x)=>attach(p,new T.Group(),...x)
const shape=(p,g,m,...xyz)=>attach(p,new T.Mesh(g,m),...xyz)
const paint=c=>new T.MeshStandardMaterial({color:c,roughness:.8})
const lit=c=>new T.MeshBasicMaterial({color:c})
const cylinder=(p,m,a,b,h,...pos)=>shape(p,new T.CylinderGeometry(a,b,h,18),m,...pos)
function oval(p,m,w,h,d,...pos){
  const obj=shape(p,new T.SphereGeometry(1,24,18),m,...pos)
  obj.scale.set(w,h,d);return obj
}
function pipe(p,m,r,pts){
  return shape(p,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>V(...v))),24,r,6,false),m)
}
function shadow(p,map,w,d,...pos){
  const obj=shape(p,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,transparent:true,opacity:.96,color:0x03010c,depthWrite:false}),...pos)
  obj.rotation.x=-Math.PI/2
}
function catModel(parent,glow){
  const cat=group(parent,.53,.41,.22)
  const fur=new T.ShaderMaterial({
    uniforms:{bright:{value:0}},
    vertexShader:`varying vec3 norm,eye;varying vec3 local;
      void main(){local=position;norm=normalMatrix*normal;vec4 pos=modelViewMatrix*vec4(position,1.);eye=-pos.xyz;gl_Position=projectionMatrix*pos;}`,
    fragmentShader:`varying vec3 norm,eye,local;uniform float bright;
      void main(){
        vec3 n=normalize(norm);
        float rim=pow(1.-max(0.,dot(n,normalize(eye))),3.);
        float hair=.5+.5*sin(local.x*219.+local.y*31.+sin(local.y*17.)*2.);
        float key=.2+.8*max(0.,dot(n,normalize(vec3(-1.,.42,.05))));
        vec3 c=vec3(.003,.003,.009)+vec3(.012,.013,.032)*(.4+hair*.5)*max(0.,n.y);
        c+=vec3(1.,.44,.075)*(.18+key+bright)*(rim*(.65+hair*.5)+.036*key);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  const back=group(cat)
  const profile=[[.001,0],[.12,.01],[.186,.035],[.21,.105],[.209,.195],[.184,.29],[.148,.39],[.138,.52],[.111,.58],[.001,.64]]
  const line=new T.SplineCurve(profile.map(p=>new T.Vector2(...p)))
  const body=shape(back,new T.LatheGeometry(line.getPoints(40),36),fur)
  body.scale.z=.83
  for(const sign of [-1,1])oval(cat,fur,.09,.135,.174,.137*sign,.145,-.009)
  const head=group(back,0,.665,-.034)
  oval(head,fur,.181,.158,.159)
  for(const side of [-1,1]){
    const ear=shape(head,new T.ConeGeometry(.091,.212,12),fur,side*.125,.116,0)
    ear.rotation.z=-side*.27;ear.scale.z=.68
    for(let i=0;i<3;i++)pipe(head,paint(0x94735a),.0017,[[side*.107,-.042,-.08],[side*.17,-.038+i*.012,-.091],[side*(.255+i*.008),-.07+i*.036,-.08]])
  }
  const tail=group(cat,.114,.075,.079)
  pipe(tail,fur,.038,[[0,0,0],[.15,-.027,.09],[.29,.01,.13],[.332,.178,.128],[.38,.265,.09],[.451,.246,.079]])
  oval(tail,fur,.04,.04,.04,.451,.246,.079)
  const whiskers=[],hairs=[]
  for(let j=0;j<1600;j++){
    const t=woodRand(),p=line.getPoint(.09+t*.78),theta=woodRand()*Math.PI
    const x=p.x*Math.cos(theta),z=p.x*Math.sin(theta)*.83
    const l=woodRand()*.032+.01,spread=Math.sign(x)*l*.56
    const a=Math.pow(Math.abs(Math.cos(theta)),7)*(.07+woodRand()*.43)*(x<0?1:.45)
    whiskers.push(x,p.y,z,x+spread,p.y-l,z+.008)
    hairs.push(.009,.005,.009,a+.009,.36*a+.008,.046*a+.019)
  }
  const coat=new T.BufferGeometry()
  coat.setAttribute('position',new T.Float32BufferAttribute(whiskers,3))
  coat.setAttribute('color',new T.Float32BufferAttribute(hairs,3))
  back.add(new T.LineSegments(coat,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.52})))
  shadow(cat,glow,1.21,1.07,0,.009,0)
  const mote=attach(cat,new T.Sprite(new T.SpriteMaterial({map:glow,color:0xffbe56,blending:T.AdditiveBlending,depthWrite:false})))
  let touched=-10
  return {cat,pet(t){touched=t},animate(t,f){
    const age=t-touched,alert=clamp(1-age/3.5)
    fur.uniforms.bright.value=f
    const stretch=Math.pow(Math.max(0,Math.sin(t*.24)),26)
    back.scale.y=1+.013*Math.sin(t*2.8)+stretch*.12+alert*.08
    head.rotation.y=.14*Math.sin(t*.74)+alert*.85*Math.sin(4*age)
    head.rotation.z=.05*Math.cos(t*.81)+alert*.15
    head.rotation.x=.06*Math.sin(t*.6)+f*.145
    tail.rotation.y=.33*Math.sin(t*1.68)+.4*alert*Math.sin(t*6)
    tail.rotation.x=Math.sin(t*1.35)*.12
    mote.position.set(.43*Math.sin(4*age),.86+.16*Math.sin(6*age),-.17)
    mote.scale.setScalar(alert*.26);mote.visible=alert>0
  }}
}

function reeds(jetty,rnd){
  const layers=[]
  for(const side of [-1,1]){
    const patch=group(jetty,side*1.67,0,.2)
    const triangles=[],colors=[]
    for(let i=0;i<210;i++){
      const x=side*rnd()*9,z=rnd()*3.8-.54,h=.38+rnd()**1.4*(1.68+.35*Math.sin(x*3))
      const bend=(rnd()-.63)*side*1.52
      const color=new T.Color([0x516252,0xb38c38,0x49607c,0x3c4657,0xd79945][i%5])
      const w=.005+.019*rnd()
      let prev
      for(let n=0;n<9;n++){
        const t=n/8,dx=x+bend*t*t,y=h*(1.7*t-.7*t*t),width=w*(1.1-t*t)
        const next=[[dx-width,y,z],[dx+width,y,z+.006]]
        if(prev){
          for(const point of [prev[0],prev[1],next[0],next[0],prev[1],next[1]]){
            triangles.push(...point)
            colors.push(...color.clone().multiplyScalar(.12+t*t*.98).toArray())
          }
        }
        prev=next
      }
      if(i%6===0){
        const g=new T.SphereGeometry(1,5,5)
        g.scale(.025,.16,.028);g.rotateZ(-bend*.8);g.translate(x+bend,h,z)
        layers.push({patch,g})
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(triangles,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.computeVertexNormals()
    shape(patch,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    shape(patch,mergeGeometries(layers.filter(a=>a.patch===patch).map(a=>a.g)),paint(0xe0a356))
  }
  const patches=[...new Set(layers.map(o=>o.patch))]
  return t=>patches.forEach((p,i)=>{p.rotation.z=.035*Math.sin(1.48*t+i)+.016*Math.sin(t*2.7)})
}

export function foreground(scene){
  const jetty=group(scene),rnd=random(4343),glow=glowTexture()
  const brass=paint(0x914720),iron=paint(0x391e1d),warm=lit(0xffdf8a),timber=woodenBoard()
  for(let i=0;i<13;i++){
    const plank=shape(jetty,new RoundedBoxGeometry(2.74+rnd()*.07,.128,.354,2,.019),timber,0,.34,i*.37)
    const uv=plank.geometry.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setX(j,uv.getX(j)*.65+(i*.219)%.34)
    plank.rotation.y=(rnd()-.5)*.007
  }
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const z=i*1.71+.12
    cylinder(jetty,timber,.104,.135,.97,side*1.335,.26,z)
    cylinder(jetty,iron,.108,.11,.05,side*1.335,.65,z)
    cylinder(jetty,brass,.103,.106,.018,side*1.335,.75,z)
  }
  const lamp=group(jetty,-.78,.424,1.22)
  shadow(lamp,glow,.82,.7,0,.008,0)
  cylinder(lamp,iron,.123,.144,.063,0,.037,0)
  cylinder(lamp,brass,.076,.119,.065,0,.095,0)
  oval(lamp,warm,.092,.142,.092,0,.238,0)
  cylinder(lamp,brass,.063,.138,.074,0,.39,0)
  cylinder(lamp,iron,.054,.067,.071,0,.45,0)
  cylinder(lamp,brass,.074,.075,.014,0,.49,0)
  for(const s of [-1,1]){
    pipe(lamp,iron,.014,[[s*.088,.065,0],[s*.137,.16,0],[s*.114,.325,0],[s*.061,.417,0]])
    pipe(lamp,iron,.005,[[s*.095,.12,.045],[0,.225,.097],[-s*.092,.35,.04]])
  }
  pipe(lamp,iron,.007,[[-.126,.28,0],[-.114,.527,0],[0,.607,0],[.114,.527,0],[.126,.28,0]])
  function halo(parent,x,y,z,size){
    const s=attach(parent,new T.Sprite(new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false,color:0xff9d38})),x,y,z)
    s.scale.setScalar(size);return s
  }
  const flame=halo(lamp,0,.23,.13,1.64)
  const light=attach(jetty,new T.PointLight(0xff9340,2.6,3.7,1.8),-.765,.8,1.22)
  const boat=group(scene,-2.6,.105,-9)
  boat.rotation.y=-.23
  oval(boat,iron,1.02,.137,.28)
  for(const sign of [-1,1]){
    pipe(boat,brass,.025,[[-1.1,.23,sign*.1],[-.76,.117,sign*.236],[0,.12,sign*.25],[.71,.117,sign*.236],[1.1,.26,sign*.1]])
    for(const side of [-1,1])cylinder(boat,iron,.025,.025,.44,sign*.43,.333,side*.15)
    cylinder(boat,warm,.055,.049,.178,sign*.32,.33,.014)
    halo(boat,sign*.32,.33,.175,.83)
  }
  let roof=shape(boat,new T.CylinderGeometry(.32,.32,1.21,18,1,true,0,Math.PI),new T.MeshStandardMaterial({color:0x754335,side:T.DoubleSide}),0,.428,0)
  roof.rotation.z=Math.PI/2
  const kitty=catModel(jetty,glow)
  const grass=reeds(jetty,rnd)
  return {jetty,cat:kitty.cat,pet:kitty.pet,update(t,f){
    lamp.rotation.z=.023*Math.sin(t*2.1)
    flame.material.opacity=.68+Math.sin(t*6)*.045
    light.intensity=2.2+.11*Math.sin(8*t)+.13*Math.sin(4.1*t)
    boat.rotation.z=.035*Math.sin(t*1.27)
    boat.position.y=.094+.045*Math.sin(t*1.76)
    boat.position.x=-2.58+Math.sin(t*.12)*.42
    kitty.animate(t,f);grass(t)
  }}
}
