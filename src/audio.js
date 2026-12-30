import {ease} from './show.js'

// A continuous water bed and distance-dependent noise envelopes. The score is a separate recording.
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
    this.surf=this.layer('lowpass',560,0)
    this.wind=this.layer('bandpass',980,0)
    this.surf.src.start();this.wind.src.start()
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
  noiseAt(delay,length,hz,end,volume,pan,type='lowpass',attack=.009){
    if(!this.ctx||this.muted)return
    const {amp,src,f}=this.layer(type,hz,pan)
    const s=this.ctx.currentTime+delay
    f.setValueAtTime(hz,s);f.exponentialRampToValueAtTime(end,s+length)
    amp.setValueAtTime(0,s);amp.linearRampToValueAtTime(volume,s+attack)
    amp.exponentialRampToValueAtTime(.00005,s+length)
    src.start(s,Math.random()*2);src.stop(s+length+.01)
  }
  launch(k){
    this.noiseAt(0,1.6*k,520,3400,.11*k,0,'bandpass',.26*k)
  }
  splash(){this.noiseAt(0,.75,2600,470,.12,0,'bandpass',.08)}
  unfurl(){
    this.noiseAt(0,3.8,185,55,.36,0,'lowpass',.36)
    this.noiseAt(.08,4.9,520,2400,.092,-.62,'bandpass',1.05)
    this.noiseAt(.22,5.4,650,2900,.085,.62,'bandpass',1.36)
  }
  boom(k,x){
    this.noiseAt(.09,1.9*k+1,360,52,1.44*k,x)
    this.noiseAt(.07,.42,3700,330,.22*k,x)
    this.noiseAt(.28,2.1*k+1,225,55,.52*k,-x)
    for(let i=0;i<Math.floor(17*k);i++)this.noiseAt(.31+Math.random()*1.8,.12,4800,850,.051*k,x,'bandpass')
  }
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
    this.surf.amp.setTargetAtTime(.056+.028*Math.sin(t*1.28),c,.25)
    this.wind.amp.setTargetAtTime(.009+.006*Math.sin(t*.38),c,.5)
    const gain=1-.99*ease(63.3,65,show.t)+.99*ease(65,66.5,show.t)
    this.score.gain.setTargetAtTime(gain,c,.05)
    if(!gate&&!this.music.paused&&this.music.readyState>=2&&Math.abs(this.music.currentTime-show.t)>.7)this.music.currentTime=show.t
  }
}
