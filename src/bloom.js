import {clamp,ease} from './show.js'

const honey=[1,.51,.095],ivory=[1,.89,.52],aqua=[.09,.72,1]

export function petals(f,s,t){
  const fan=s.kind==='fan',willow=s.kind==='willow',ring=s.kind==='ring'
  const brush=f.brush
  for(const [dx,dy,dz,life,shade] of s.rays){
    const age=t-.085*shade
    const length=(willow?3.95:fan?2.22:2.78)*life
    if(age<=0||age>length)continue
    const c=shade>.87?ivory:shade<.26?(s.c[2]>.9?aqua:honey):s.c
    const strong=shade>.62
    const light=(1-ease(length*.39,length,age))*ease(0,.13,age)
    const tail=Math.min(age,willow?2.28:fan?1.54:ring?.55:1.45)
    const n=willow?18:fan?12:10
    const curl=fan?0:ring?.18:(willow?.095:.29)*(.45+life)*Math.sign(s.x||1)
    brush.start(100*shade)
    for(let j=0;j<=n;j++){
      const u=j/n,a=age-u*tail
      const spread=1-Math.exp(-a*(fan?2.18:willow?1.76:2.6))
      const r=s.radius*spread,th=spread*curl,co=Math.cos(th),si=Math.sin(th)
      const y=s.y+(dy*co+dx*si)*r-a*a*(fan?1.91:willow?.83:.45)
      const x=s.x+(dx*co-dy*si)*r+.09*a*a,z=s.z+dz*r
      if(y<0){brush.start(100*shade);continue}
      const gain=light*(1-u)*clamp(spread*2)
      const w=(strong?.24:.125)*(1-.68*u)*(.74+.39*Math.sin(u*5+shade))
      brush.point(x,y,z,w,c,gain*(strong?.94:.6)*(1-ease(1.7,2.95,age)),a*27)
      if(!j){
        f.add(x,y,z,strong?24:12,c,light*.56)
        if(shade>.968)f.glint(x,y,z,ivory,.36*light)
        f.add(x,y,z,strong?6:4.5,shade>.53?ivory:c,light*1.51)
      }
      const [jx,jy,,k,h]=f.orbits[j+Math.floor(shade*1234)]
      const drift=.052+u*.4
      f.add(x+jx*drift,y+jy*drift,z,2+h*3,c,gain*(.69+.62*Math.sin(k*60+t*9)))
    }
  }
}
