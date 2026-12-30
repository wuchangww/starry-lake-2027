// Sample consecutive windows, ignoring isolated frame stalls and background gaps.
// First save reflection work, then lower the main buffer only on sustained overload.
export class Quality {
  constructor(mobile) {
    this.mobile=mobile
    this.level=0
    this.reset()
  }
  reset(){
    this.elapsed=0
    this.frames=0
    this.slow=0
    this.fast=0
  }
  sample(dt){
    if(dt<=0||dt>.22)return false
    this.elapsed+=dt
    this.frames++
    if(this.elapsed<1.25)return false
    const fps=this.frames/this.elapsed
    this.elapsed=0;this.frames=0
    this.slow=fps<23?this.slow+1:0
    this.fast=fps>39?this.fast+1:0
    const old=this.level
    if(this.slow>=2)this.level=Math.min(3,this.level+1)
    if(this.fast>=5)this.level=Math.max(0,this.level-1)
    if(old===this.level)return false
    this.reset()
    return true
  }
  settings(w,h,device){
    const ceiling=Math.min(device,this.mobile?1.75:1.5,Math.sqrt(2700000/(w*h)))
    const floor=Math.min(ceiling,this.mobile?1.15:1)
    const ratio=Math.max(floor,ceiling*[1,1,.84,.7][this.level])
    return {ratio,reflection:[850,640,550,440][this.level],
      interval:[this.mobile?2:1,2,3,3][this.level]}
  }
}
