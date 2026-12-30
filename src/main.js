import * as T from 'three'
import {Show, cues, clamp, ease, GATE} from './show.js'
import {HOLD_SECONDS, appendPoint, bounds, heartPath} from './gesture.js'
import {world} from './world.js'
import {eyeYaw} from './sky.js'
import {Lights} from './fireworks.js'
import {LakeAudio} from './audio.js'
import {Quality} from './quality.js'

const $=id=>document.getElementById(id)
const canvas=$('lake'), prompt=$('prompt'), hint=$('hint'), bar=$('bar'), replay=$('replay')
const sound=new LakeAudio(),show=new Show(),score=cues()
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const mobile=matchMedia('(pointer: coarse)').matches||innerWidth<720
let renderer,lake,lights,now=0,index=0,prior=0
const scene=new T.Scene()
const camera=new T.PerspectiveCamera(62,1,.065,325)
camera.rotation.order='YXZ'
const ray=new T.Raycaster(),skyPlane=new T.Plane(new T.Vector3(0,0,1),22),surface=new T.Plane(new T.Vector3(0,1,0),0)
const pointers=new Map()
let gesture=null, yaw=0, pitch=0, zoom=1, lastInput=-100, touchedAt=-100, lastRipple=-10
const quality=new Quality(mobile)
let pausedByPage=false, lastBrightness=1,lastFlash=0
function resize(){
  const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight
  camera.aspect=w/h;camera.updateProjectionMatrix()
  const settings=quality.settings(w,h,devicePixelRatio)
  renderer.setDrawingBufferSize(w,h,settings.ratio)
  lake.resize(canvas.width,canvas.height,settings)
  lights.resize(w,h,canvas.height)
  if(show.paused){
    placeCamera(0)
    lights.update(now,0,show,camera)
    lake.draw(now,lastBrightness,lastFlash,show.t)
  }
}
function placeCamera(dt){
  const t=show.t, lock=!gesture&&now-lastInput>3.4&&show.mode!=='free'
  if(lock){
    const f=Math.exp(-dt*(t>51?2.1:.67))
    yaw*=f;pitch*=f;zoom=1+(zoom-1)*f
  }
  const lift=ease(65,71,t)*(1-ease(77,84,t))
  const drift=reduced?0:.006*Math.sin(now*.21)
  const orbit=clamp(yaw,-.28,.28)
  camera.position.set(-orbit*3.35,2.55+(reduced?0:.013*Math.sin(now*.42)),6.45+.45*lift)
  const follow=1-.78*lift
  camera.rotation.set(.058+pitch*follow+(reduced?.135:.168)*lift,
    orbit*.42*follow+drift*(1-lift)+eyeYaw(camera.aspect)*lift,0,'YXZ')
  camera.zoom=(1+(zoom-1)*follow)*(1-.102*lift)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
function position(x,y,plane=skyPlane){
  ray.setFromCamera(new T.Vector2(x/innerWidth*2-1,1-y/innerHeight*2),camera)
  return ray.ray.intersectPlane(plane,new T.Vector3())
}
function isCat(x,y){
  const p=lake.pier.cat.localToWorld(new T.Vector3(0,.46,0)).project(camera)
  const dx=x-(1+p.x)*.5*innerWidth,dy=y-(1-p.y)*.5*innerHeight
  return Math.hypot(dx,dy*.64)<Math.max(29,.049*innerHeight*zoom)
}
function ripple(x,y){
  const p=position(x,y,surface)
  if(p&&p.z>-59&&p.z<3.5){
    lake.ripple(p,now)
    if(now-lastRipple>.3)sound.splash()
    lastRipple=now
    return true
  }
  return false
}
function clearGesture(){
  show.cancel();pointers.clear();gesture=null
}
function start(){
  clearGesture();show.start();lights.reset();index=0
  lastInput=-100;touchedAt=-100;bar.hidden=false;replay.hidden=true;pausedByPage=false
  $('pause').classList.remove('paused');$('pause').ariaLabel='暂停'
  sound.start()
}
function pause(){
  if(show.mode==='idle')return
  clearGesture()
  show.paused=!show.paused
  $('pause').classList.toggle('paused',show.paused)
  $('pause').ariaLabel=show.paused?'继续':'暂停'
  if(show.paused)sound.pause()
  else{
    sound.unlock()
    if(show.mode==='show'||show.mode==='finale')sound.start(show.t)
    prior=performance.now()
  }
  ui()
}
function ui(){
  let text=''
  if(show.paused)text='轻触继续'
  else if(show.mode==='idle')text='轻触湖面，开启新年'
  else if(show.mode==='wish')text='长按许愿'
  else if(show.mode==='holding')text=show.charge>.28?'松手绽放':'长按许愿'
  else if(show.mode==='show'&&show.t>4&&show.t<8&&touchedAt<0)text='轻触天空，放一朵花火'
  else if(show.mode==='free'&&now-freeAt<6&&touchedAt<freeAt&&gesture?.kind!=='draw')text='长按画心，轻触放花火'
  prompt.style.opacity=text?'1':'0'
  if(text&&text!==hint.textContent)hint.textContent=text
  prompt.style.top=show.mode==='idle'?'60.5%':show.mode==='wish'||show.mode==='holding'?'42%':'58%'
  replay.hidden=show.mode!=='free'
}
function fire(x,y,power=0,heart=false){
  // Keep both lobes on screen, even when drawing on water or zoomed in.
  const inset=Math.min(innerWidth,innerHeight)*.273
  const point=heart?position(clamp(x,inset,innerWidth-inset),clamp(y,inset,innerHeight-inset)):position(x,y)
  if(!point)return
  point.y=Math.max(point.y,heart?Math.min(9,lights.unit*.3/camera.zoom+1.8):3.5)
  lights.shoot(now,{point,size:heart?.17/camera.zoom:.1+.1*power,palette:heart?1:Math.floor(Math.random()*5),
    kind:heart?'heart':power>.68?'willow':'peony'})
}
function releaseWish(){
  if(show.release()){
    sound.start(show.t);lastInput=-100
    lake.ripple(new T.Vector3(0,0,-22),now)
  }
}
function dist(){
  let [a,b]=pointers.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
}
function held(g){return (performance.now()-g.pressedAt)/1000}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0)return
  const x=e.clientX,y=e.clientY
  if(show.paused){pause();return}
  if(show.mode==='idle'){start();ripple(x,y);return}
  sound.unlock();canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x,y})
  if(show.mode==='wish'){show.hold();gesture={kind:'wish',id:e.pointerId};return}
  if(show.mode==='holding')return
  if(pointers.size>=2){
    gesture={kind:'pinch',base:zoom,distance:dist()};return
  }
  const pos=position(x,y)
  const number=show.mode==='free'&&pos&&Math.abs(pos.y-10.36)<lights.unit*.16&&Math.abs(pos.x)<lights.unit*.45
  gesture={x,y,pressedAt:performance.now(),ori:yaw,tilt:pitch,path:[{x,y}],number,kind:isCat(x,y)?'cat':'tap'}
  if(gesture.kind==='cat')lake.pier.pet(now)
})
canvas.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId)||!gesture)return
  const x=e.clientX,y=e.clientY,g=gesture
  pointers.set(e.pointerId,{x,y})
  if(g.kind==='wish'||g.kind==='cat')return
  if(g.kind==='pinch'){
    if(pointers.size>=2)zoom=clamp(g.base*dist()/g.distance,.85,1.48)
    lastInput=now;return
  }
  const dx=x-g.x,dy=y-g.y
  if(g.kind==='tap'&&Math.hypot(dx,dy)>9){
    g.kind=held(g)>=HOLD_SECONDS?'draw':g.number?'number':'pan'
  }
  if(g.kind==='pan'){
    lastInput=now
    yaw=clamp(g.ori+dx/innerWidth*.56,-.28,.28)
    pitch=clamp(g.tilt+dy/innerHeight*.54,-.136,.134)
  }
  if(g.kind==='number')lights.push(position(x,y),now)
  if(g.kind==='draw'){
    appendPoint(g.path,x,y)
    if(now-lastRipple>.14)ripple(x,y)
  }
})
canvas.addEventListener('pointerup',e=>{
  const g=gesture,x=e.clientX,y=e.clientY
  if(!pointers.delete(e.pointerId)||!g)return
  if(g.kind==='wish'){if(g.id===e.pointerId){releaseWish();clearGesture()}return}
  if(g.kind==='pinch'){if(pointers.size===0)clearGesture();return}
  if(g.kind==='tap'||g.kind==='draw'){
    if(g.kind==='draw'){
      appendPoint(g.path,x,y)
      const heart=heartPath(g.path),center=bounds(g.path)
      lights.afterglow={path:g.path,at:now,heart,center}
      if(heart)fire(center.x,center.y,1,true)
    }else if(g.number&&held(g)<HOLD_SECONDS)lights.push(position(x,y),now)
    else if(!ripple(x,y))fire(x,y,clamp(held(g)/1.5))
    touchedAt=now
  }
  clearGesture()
})
canvas.addEventListener('pointercancel',clearGesture)
canvas.addEventListener('contextmenu',e=>e.preventDefault())
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  if(!show.paused&&show.mode!=='idle'){zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.85,1.48);lastInput=now}
},{passive:false})
document.addEventListener('keydown',e=>{
  if(!lake||e.repeat||e.target.tagName==='BUTTON')return
  if(e.key==='Escape'){pause();return}
  if(e.code!=='Space'&&e.code!=='Enter')return
  e.preventDefault()
  if(show.paused)pause()
  else if(show.mode==='idle')start()
  else if(show.mode==='wish')show.hold()
  else fire(innerWidth*.5,innerHeight*.25)
})
document.addEventListener('keyup',e=>{
  if(['Space','Enter'].includes(e.code)&&show.mode==='holding')releaseWish()
})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearGesture();if(show.mode!=='idle'&&!show.paused){pause();pausedByPage=true}}
  else{prior=performance.now();if(pausedByPage){pausedByPage=false;if(show.paused)pause()}}
})
window.addEventListener('blur',clearGesture)
$('sound').onclick=()=>{
  const mute=sound.toggle()
  $('sound').ariaLabel=mute?'开启声音':'关闭声音'
  $('sound').classList.toggle('muted',mute)
}
$('pause').onclick=pause;replay.onclick=start
let freeAt=0
function frame(stamp){
  const dt=clamp((stamp-prior)/1000,0,.25)
  prior=stamp
  if(show.paused||document.hidden)return
  if(quality.sample(dt))resize()
  now+=dt
  const prev=show.mode
  show.step(dt)
  if(show.mode==='free'&&prev!=='free')freeAt=now
  if(show.mode==='wish'&&prev==='show'){clearGesture();lights.afterglow=null}
  if(show.mode==='show'){
    while(index<score.length&&score[index].t<=show.t)lights.shoot(now,score[index++])
  }
  const pen=gesture?.kind==='tap'||gesture?.kind==='draw'?gesture:null
  sound.sync(show,now)
  placeCamera(dt)
  const night=1-.72*ease(0,5,show.t)+.14*ease(52,59,show.t)-.36*ease(61,65,show.t)+.41*ease(79,89,show.t)
    +.38*ease(65,70.5,show.t)*(1-ease(72,81,show.t))
  const flash=lights.update(now,dt,show,camera,pen,pen?held(pen):0)
  lastBrightness=night
  lastFlash=flash*(reduced?.4:1)
  lake.draw(now,lastBrightness,lastFlash,show.t)
  ui()
}
async function init(){
  canvas.style.pointerEvents='none'
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  canvas.addEventListener('webglcontextrestored',()=>{quality.reset();resize()})
  lake=await world(renderer,scene,camera,reduced)
  lights=new Lights(scene,sound,mobile,lake.marks)
  resize();window.addEventListener('resize',resize)
  if(location.hash==='#wish'){
    show.start();show.step(GATE);bar.hidden=false
  }
  canvas.style.pointerEvents='auto'
  prior=performance.now()
  renderer.setAnimationLoop(frame)
  if(import.meta.env.DEV){
    window.preview={show,lights,camera,renderer,quality,
      paint(){frame(prior);frame(prior);frame(prior)},
      recent(t){for(const cue of score)if(cue.t<=t&&t-cue.t<5.6)lights.shoot(now+cue.t-t,cue)},
      seek(t){
      lights.reset();index=score.findIndex(q=>q.t>=t);if(index<0)index=score.length
      show.t=t;show.mode=t>=90?'free':t>65?'finale':t===65?'wish':'show'
      if(show.mode==='free')freeAt=now
      if(!sound.music.paused)sound.music.currentTime=t
    }}
  }
}
init().catch(err=>{console.error(err);prompt.hidden=true;$('fallback').hidden=false})
