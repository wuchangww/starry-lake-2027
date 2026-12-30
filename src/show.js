export const PAINT_END=20, GATE=PAINT_END+11, END=GATE+25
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
export function flight({y,t}){
  return .7+(.58-y)*1.05+.085*Math.sin(t*4.17)
}
// From the two shores up the sky, with one launch per destination.
export function cues(){
  return [
    [.2,-.285,.428,0],
    [2.25,.338,.435,0],
    [4.12,.01,.366,3],
    [6.1,-.342,.276,2],
    [8.35,.32,.242,0],
    [10.2,.145,.091,3],
    [12.42,-.29,.083,0],
    [14.55,-.112,.165,2]
  ].map(([t,x,y,palette])=>({t,x,y,size:.179,palette}))
}
