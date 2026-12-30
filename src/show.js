export const GATE=65, END=90
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export function ease(a,b,t){const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
export function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export class Show {
  constructor(){this.reset()}
  reset(){this.t=0;this.mode='idle';this.paused=false;this.charge=0}
  start(){this.reset();this.mode='show'}
  hold(){if(this.mode==='wish'&&!this.paused)this.mode='holding'}
  release(){
    if(this.mode!=='holding')return false
    const ready=this.charge>=.28
    this.mode=ready?'finale':'wish';this.charge=0
    return ready
  }
  cancel(){if(this.mode==='holding'){this.mode='wish';this.charge=0}}
  step(dt){
    if(this.paused)return
    if(this.mode==='show'){
      this.t=Math.min(GATE,this.t+dt)
      if(this.t>=GATE)this.mode='wish'
    }else if(this.mode==='holding')this.charge=clamp(this.charge+dt/1.7)
    else if(this.mode==='finale'){
      this.t=Math.min(END,this.t+dt)
      if(this.t>=END)this.mode='free'
    }
  }
}
export function flight({kind,t}){
  return kind==='fan'?0:1.17+.15*Math.sin(t*4.17)
}
export function cues(){
  const list=[], add=(t,x,y,size,palette,kind='peony')=>list.push({t,x,y,size,palette,kind})
  // Normalised composition coordinates. The simulation itself runs in world space.
  add(.2,-.285,.52,.154,0,'fan')
  add(1.82,.295,.52,.16,0,'fan')
  for(let j=-2;j<=2;j++)add(3.52+j*.21,j*.146,.52,.164,0,'fan')
  for(let i=0;i<7;i++)add(5.5+i*1.24,(i%2?1:-1)*(.2-i*.019),.34-i*.016,.1+i*.015,i%3+1)
  for(let i=0;i<3;i++){
    for(const sign of [-1,1]){
      add(15+i*3.9,sign*.24,.38,.145,3,'willow')
      add(15.5+i*3.9,sign*.15,.26,.155,i%2?2:1)
    }
    add(16.4+i*3.9,0,.19,.169,4,'ring')
  }
  for(let i=0;i<5;i++)add(28+i*.49,(i-2)*.13,.49,.215,0,'fan')
  add(30,0,.29,.24,1,'heart')
  for(let i=0;i<14;i++)add(34+i*.72,Math.sin(i*1.13)*.28,.26+Math.sin(i*2.22)*.083,.13+i*.003,i%5,i%4===2?'ring':'peony')
  for(let i=0;i<3;i++){
    for(let j=-2;j<=2;j++)add(44+i*2.6+Math.abs(j)*.18,j*.15,.22+Math.abs(j)*.08,.18-Math.abs(j)*.017,i===2?0:(i+j+5)%5,'willow')
  }
  return list.sort((a,b)=>a.t-b.t)
}
