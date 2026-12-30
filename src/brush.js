import * as T from 'three'

// Dynamic triangle strips. Each stroke shares one draw call with the other
// shells, including in the lake reflection. Width is measured in world units.
export class Brush{
  constructor(scene,small){
    const capacity=small?22000:32000
    const g=this.geometry=new T.BufferGeometry()
    const data=this.data=new T.InterleavedBuffer(new Float32Array(capacity*16),8)
    data.setUsage(T.DynamicDrawUsage)
    this.index=new T.BufferAttribute(new Uint16Array(capacity*6),1).setUsage(T.DynamicDrawUsage)
    g.setIndex(this.index)
    for(const [name,size,offset] of [['position',3,0],['pigment',3,3],['mark',2,6]]){
      g.setAttribute(name,new T.InterleavedBufferAttribute(data,size,offset))
    }
    const material=new T.ShaderMaterial({
      transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false,
      vertexShader:`attribute vec3 pigment;attribute vec2 mark;
      varying vec3 ink;varying vec2 uvBrush;
      void main(){
        uvBrush=mark;ink=pigment;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader:`varying vec3 ink;varying vec2 uvBrush;
      void main(){
        float x=uvBrush.x,y=uvBrush.y;
        float bristle=sin(y*2.4+x*19.)*.031+sin(y*1.31-x*23.)*.041;
        float edge=abs(x+bristle);
        float hot=1.-smoothstep(.015,.22,edge);
        float fibres=.69+.31*sin(x*55.+sin(y*3.)*1.7);
        float body=(1.-smoothstep(.08,.42,edge))*fibres;
        float aura=max(0.,1.-abs(x));
        gl_FragColor=vec4(ink*(aura*aura*.26+body*.57+hot*.74)+ink*ink*.20*hot,1.);
      }`
    })
    material.forceSinglePass=true
    const mesh=new T.Mesh(g,material)
    mesh.frustumCulled=false;mesh.renderOrder=3;scene.add(mesh)
    this.reset()
  }
  reset(){this.used=0;this.indices=0}
  start(seed){this.first=true;this.seed=seed}
  point(x,y,z,width,c,light,u){
    const v=this.used,buf=this.data.array
    if(v+16>buf.length||y<0){this.first=true;return}
    let nx=0,ny=0
    if(!this.first){
      const dx=x-this.x,dy=y-this.y
      const inv=1/Math.max(.0001,Math.sqrt(dx*dx+dy*dy))
      nx=-dy*inv;ny=dx*inv
      const prev=v-16,w=this.width
      buf[prev]=this.x-w*nx;buf[prev+1]=this.y-w*ny
      buf[prev+8]=this.x+w*nx;buf[prev+9]=this.y+w*ny
      const at=this.indices,idx=this.index.array,k=v/8
      idx[at]=k-2;idx[at+1]=k-1;idx[at+2]=k
      idx[at+3]=k;idx[at+4]=k-1;idx[at+5]=k+1
      this.indices+=6
    }
    this.x=x;this.y=y;this.width=width;this.first=false
    for(let i=0;i<=8;i+=8){
      const j=v+i,sign=i===0?-1:1
      buf[j]=x+nx*width*sign;buf[j+1]=y+ny*width*sign;buf[j+2]=z
      buf[j+3]=light*c[0];buf[j+4]=light*c[1];buf[j+5]=light*c[2]
      buf[j+6]=sign;buf[j+7]=u+this.seed
    }
    this.used+=16
  }
  upload(){
    this.geometry.setDrawRange(0,this.indices)
    if(!this.indices)return
    this.data.clearUpdateRanges();this.data.addUpdateRange(0,this.used);this.data.needsUpdate=true
    this.index.clearUpdateRanges();this.index.addUpdateRange(0,this.indices);this.index.needsUpdate=true
  }
}
