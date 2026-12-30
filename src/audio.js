import {ease} from './show.js'

// A quiet water bed underneath the original instrumental recording.
export class LakeAudio{
  constructor(){
    this.music=new Audio(import.meta.env.BASE_URL+'lake.mp3')
    this.music.preload='auto'
    this.muted=false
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
    this.surf=this.layer('lowpass',390,0)
    this.surf.src.start()
  }
  layer(type,hz,pan){
    const c=this.ctx,src=c.createBufferSource(),amp=c.createGain(),f=c.createBiquadFilter()
    src.buffer=this.noise;src.loop=true;f.frequency.value=hz;f.type=type;f.Q.value=.7
    src.connect(f).connect(amp)
    amp.gain.value=0
    if(c.createStereoPanner){
      const p=c.createStereoPanner();p.pan.value=pan; amp.connect(p).connect(this.output)
    }else amp.connect(this.output)
    return {src,amp:amp.gain,f:f.frequency}
  }
  // No launch or explosion transients. Keep the recorded score continuous
  // underneath a low, slow water bed until the wish intermission.
  unlock(){try{this.init();this.ctx?.resume().catch(()=>{})}catch{this.music.muted=this.muted}}
  start(t=0){
    this.unlock()
    this.music.currentTime=t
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
    const gain=.86*(1-ease(61.2,64.98,show.t)+ease(65,67.4,show.t))
    this.score.gain.setTargetAtTime(gain,c,.06)
    if(!gate&&!this.music.paused&&this.music.readyState>=2&&Math.abs(this.music.currentTime-show.t)>.7)this.music.currentTime=show.t
  }
}
