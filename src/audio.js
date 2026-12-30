import {ease,GATE,random} from './show.js'

// The silent wish is the cut between the opening and the original coda.
const playhead=t=>t<GATE?t:65+t-GATE

// A quiet water bed underneath the original instrumental recording.
export class LakeAudio{
  constructor(){
    this.music=new Audio(import.meta.env.BASE_URL+'lake.mp3')
    this.music.preload='auto'
    this.muted=false
    this.shots=new Set()
  }
  init(){
    if(this.ctx)return
    const AC=window.AudioContext||window.webkitAudioContext
    if(!AC)return
    const c=this.ctx=new AC()
    this.output=c.createGain()
    const limiter=c.createDynamicsCompressor()
    this.output.connect(limiter).connect(c.destination)
    this.score=c.createGain()
    c.createMediaElementSource(this.music).connect(this.score).connect(this.output)
    this.noise=c.createBuffer(1,c.sampleRate*4,c.sampleRate)
    const data=this.noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    // A little diffuse return from the far bank, only on the fire sounds.
    const ir=c.createBuffer(2,Math.ceil(c.sampleRate*1.26),c.sampleRate)
    for(let channel=0;channel<2;channel++){
      const samples=ir.getChannelData(channel)
      for(let i=0;i<samples.length;i++){
        const t=i/c.sampleRate
        samples[i]=(Math.random()*2-1)*ease(.05,.14,t)*Math.exp(-4.7*t)
      }
    }
    const reverb=c.createConvolver(),send=c.createGain()
    reverb.buffer=ir;send.gain.value=.52
    this.returnBus=send
    send.connect(reverb).connect(this.output)
    this.surf=this.layer('lowpass',390,0)
    this.surf.src.start()
  }
  layer(type,hz,pan,echo=false){
    const c=this.ctx,src=c.createBufferSource(),amp=c.createGain(),f=c.createBiquadFilter()
    src.buffer=this.noise;src.loop=true;f.frequency.value=hz;f.type=type;f.Q.value=.7
    src.connect(f).connect(amp)
    if(echo)amp.connect(this.returnBus)
    amp.gain.value=0
    if(c.createStereoPanner){
      const p=c.createStereoPanner();p.pan.value=pan; amp.connect(p).connect(this.output)
    }else amp.connect(this.output)
    return {src,amp:amp.gain,f:f.frequency}
  }
  // Broad filtered air, a soft distant report and tiny, unevenly spaced
  // embers. Every envelope is locked to that particular flight's arrival.
  launch(duration,x,finale=false){
    const c=this.ctx
    if(!c||!this.noise||this.muted)return
    const start=c.currentTime,hit=start+duration
    if(start-this.lastShot<.16||this.shots.size>=4)return
    this.lastShot=start
    const rand=random(Math.round(7541*duration+831*x+213*start))
    const pan=Math.max(-.72,Math.min(.72,x*1.55))
    const scale=(finale?.91:.43+.19*rand())/Math.sqrt(1+this.shots.size)
    const shot=new Set()
    this.shots.add(shot)
    const voice=(type,from,to,time,length,position,envelope)=>{
      const {src,amp,f}=this.layer(type,from,position,true)
      shot.add(src)
      src.onended=()=>{shot.delete(src);if(!shot.size)this.shots.delete(shot)}
      f.setValueAtTime(from,time)
      f.exponentialRampToValueAtTime(to,time+length)
      amp.setValueAtTime(0,time)
      for(const [dt,level] of envelope)amp.linearRampToValueAtTime(level*scale,time+dt)
      amp.linearRampToValueAtTime(0,time+length)
      src.start(time,rand()*3.8);src.stop(time+length+.01)
    }
    voice('lowpass',390,92,start,.36,pan,[[.018,.33],[.06,.18],[.16,.062]])
    voice('bandpass',460+rand()*160,1640+rand()*590,start,duration+.08,pan,
      [[.12,.053],[duration*.45,.034],[duration*.84,.011]])
    const tail=finale?1.85:.96
    voice('lowpass',finale?205:224+rand()*75,78,hit,tail,pan,
      [[.009,.48],[.052,.41],[.12,.24],[tail*.53,.085]])
    voice('bandpass',1320+rand()*320,420,hit,.42,pan,[[.007,.069],[.065,.037],[.21,.013]])
    const crackles=[]
    for(let i=0;i<(finale?24:13);i++){
      const t=.043+i*(.027+rand()*.021)*(finale?1.8:1)
      crackles.push([t,(.016+rand()*.039)*(1-t/(tail*1.16))])
    }
    let last=0
    const env=[]
    for(const [t,gain] of crackles.sort((a,b)=>a[0]-b[0])){
      if(t<last+.003)continue
      env.push([t,0],[t+.002,gain],[t+.014,gain*.23],[t+.029,0])
      last=t+.029
    }
    voice('bandpass',3520,1830,hit,tail,pan,env)
  }
  clear(){
    for(const shot of this.shots)for(const src of shot)src.stop()
    this.shots.clear();this.lastShot=-1
  }
  unlock(){try{this.init();this.ctx?.resume().catch(()=>{})}catch{this.music.muted=this.muted}}
  start(t=0){
    this.unlock()
    this.music.currentTime=playhead(t)
    this.music.play().catch(()=>{})
  }
  toggle(){
    this.muted=!this.muted
    this.music.muted=this.muted
    if(this.output)this.output.gain.setTargetAtTime(this.muted?0:1,this.ctx.currentTime,.03)
    return this.muted
  }
  pause(){this.music.pause();this.ctx?.suspend().catch(()=>{})}
  sync(show,t){
    if(!this.ctx)return
    const c=this.ctx.currentTime
    const gate=['wish','holding'].includes(show.mode)
    if(gate&&!this.music.paused)this.music.pause()
    this.surf.amp.setTargetAtTime(.018+.006*Math.sin(t*.68),c,.5)
    const gain=.86*(1-ease(27.2,30.98,show.t)+ease(31,33.4,show.t))
    this.score.gain.setTargetAtTime(gain,c,.06)
    if(!gate&&!this.music.paused&&this.music.readyState>=2&&Math.abs(this.music.currentTime-playhead(show.t))>.7)this.music.currentTime=playhead(show.t)
  }
}
