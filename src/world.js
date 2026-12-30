import * as T from 'three'
import {random} from './show.js'
import {foreground} from './pier.js'
import {skySpan} from './sky.js'
import {decodeStrokes} from './flow.js'
import {Landscape,paintShader} from './landscape.js'

const v3=(x,y,z)=>new T.Vector3(x,y,z)
const mesh=(g,m)=>new T.Mesh(g,m)

export async function world(renderer,scene,camera,reduced){
  const load=new T.TextureLoader()
  const [sky,bank,paintData,landscape]=await Promise.all([
    ...['sky','bank'].map(async n=>{
      const t=await load.loadAsync(import.meta.env.BASE_URL+n+'.webp')
      t.colorSpace=T.SRGBColorSpace
      t.wrapS=T.MirroredRepeatWrapping
      return t
    }),
    fetch(import.meta.env.BASE_URL+'strokes.bin').then(r=>r.arrayBuffer()).then(decodeStrokes),
    fetch(import.meta.env.BASE_URL+'landscape.bin').then(r=>r.arrayBuffer()).then(b=>new Landscape(b,innerWidth/innerHeight))
  ])
  const rnd=random(5881)
  const time={value:0}, night={value:1}, fire={value:0}, span={value:1.75}
  const dome=mesh(new T.SphereGeometry(215,64,40),new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, uniforms:{sky:{value:sky},night,span,...landscape.uniforms(landscape.sky),
      age:{value:-71},energy:{value:reduced?.53:1},flow:{value:paintData.texture}},
    vertexShader:`varying vec3 dir;
    void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 dir;uniform float night,span,age,energy;uniform sampler2D sky;
    uniform sampler2D flow;
    ${paintShader}
    vec3 dab(vec4 m){
      if(m.g<.007)return vec3(0.);
      float at=m.r*(255./31.);
      float phase=age-at;
      float tail=.52+1.18*m.b;
      float strike=smoothstep(-.18,.05,phase)*(1.-smoothstep(.06,tail,phase));
      float amber=smoothstep(.08,.51,phase)*(1.-smoothstep(.53,tail+1.4,phase));
      float before=age+.67*at+.62*m.b;
      float inhale=smoothstep(-1.4,0.,before)*(1.-smoothstep(.05,1.36,before));
      float weight=m.g*(.55+.45*m.b);
      vec3 cyan=mix(vec3(.038,.34,1.),vec3(.32,.86,1.),m.a);
      vec3 warm=mix(vec3(1.,.49,.1),vec3(1.,.88,.46),m.a);
      return weight*(cyan*(strike*1.57+inhale*1.15)+warm*amber*(.16+.42*m.a));
    }
    vec3 paintLight(vec2 uv){
      // Evaluate neighbours before filtering. Interpolating timestamps would
      // make unrelated brush marks flash in the spaces between them.
      vec2 xy=uv*vec2(textureSize(flow,0))-.5;
      ivec2 q=ivec2(floor(xy));vec2 f=fract(xy);
      vec3 a=mix(dab(texelFetch(flow,q,0)),dab(texelFetch(flow,q+ivec2(1,0),0)),f.x);
      vec3 b=mix(dab(texelFetch(flow,q+ivec2(0,1),0)),dab(texelFetch(flow,q+ivec2(1,1),0)),f.x);
      return mix(a,b,f.y);
    }
    void main(){
      vec3 n=normalize(dir);
      vec2 uv=vec2(.5+atan(n.x,-n.z)/span,.095+asin(n.y)*1.19);
      vec2 sampleUV=uv;
      if(uv.y>.76)sampleUV.y=.76+.238*tanh((uv.y-.76)/.265);
      vec3 paint=texture2D(sky,sampleUV).rgb;
      vec3 col=paint;
      vec3 base=vec3(.004,.009,.034);
      col=mix(base,col*vec3(.79,.86,.96),night);
      col+=vec3(.061,.047,.09)*exp(-max(0.,n.y)*13.);
      if(paintClock>=90.)
        col+=litInk(sampleUV)*(.21+sqrt(paint)*.79);
      if(age> -5.7 && age<10. && sampleUV.y>.32 && sampleUV.y<.975){
        float envelope=smoothstep(-5.7,-3.3,age)*(1.-smoothstep(7.7,10.,age));
        vec3 relief=.19+sqrt(paint)*vec3(.96,1.22,1.49);
        vec3 light=paintLight(sampleUV)*energy*envelope*relief;
        col+=light/(1.+light*.99);
      }
      col*=1.-.58*smoothstep(.91,1.13,uv.y);
      if(paintClock<55.){
        vec2 ink=painted(sampleUV);
        vec3 under=base*.67+col*vec3(.074,.095,.152);
        col=mix(under,col,ink.x)+ink.y*(paint*.36+vec3(.012,.032,.061));
        col+=litInk(sampleUV)*(.145+.59*sqrt(paint));
      }
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }))
  dome.renderOrder=-5
  scene.add(dome)
  // A curved, relief-mapped shoreline. Objects on the water move in front of this ridge.
  const geo=new T.PlaneGeometry(1,1,420,18)
  const a=geo.attributes.position
  for(let i=0;i<a.count;i++){
    let x=a.getX(i)*2.7,y=a.getY(i)+.5,u=x*1.46
    geo.attributes.uv.setX(i,x+.5)
    let r=69+5*Math.cos(x*14)+Math.sin(x*40)+y*4
    a.setXYZ(i,r*Math.sin(u),y*32-2.42,6.45-r*Math.cos(u))
  }
  geo.computeVertexNormals()
  const shore=mesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{bank:{value:bank},fire,...landscape.uniforms(landscape.bank)},
    vertexShader:`varying vec2 tex;
      void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 tex;uniform sampler2D bank;uniform float fire;
      ${paintShader}
      void main(){
        vec4 paint=texture2D(bank,tex);
        if(paint.a<.35)discard;
        vec3 col=paint.rgb*(vec3(.56,.68,.93)+vec3(.78,.46,.1)*fire);
        if(paintClock<55.){
          vec2 ink=painted(tex);
          vec3 under=vec3(.001,.002,.008)+min(col,vec3(.068))*.055;
          col=mix(under,col,ink.x)+ink.y*(col*.89+vec3(.011,.018,.033));
          col+=litInk(tex)*(.084+.65*sqrt(paint.rgb));
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }))
  scene.add(shore)
  // Layered stellar brush marks turn on different orbits, independent of the painted sky.
  const stars=[],inks=[]
  for(let i=0;i<680;i++){
    const phi=rnd()*1.55-.775,alt=.075+rnd()*.65,r=110+rnd()*25
    stars.push(r*Math.sin(phi),r*Math.tan(alt),-r*Math.cos(phi))
    inks.push(rnd(),rnd(),rnd())
  }
  const dust=new T.BufferGeometry()
  dust.setAttribute('position',new T.Float32BufferAttribute(stars,3))
  dust.setAttribute('ink',new T.Float32BufferAttribute(inks,3))
  const field=new T.Points(dust,new T.ShaderMaterial({
    uniforms:{time,night,paintClock:landscape.clock},blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 ink;uniform float time,night,paintClock;varying float light;
      void main(){
        light=night*(.48+.43*sin(ink.z*80.+time*(1.+ink.y*2.)))*smoothstep(ink.x*50.,ink.x*50.+2.,paintClock);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=2.+8.*pow(ink.x,8.);
      }`,
    fragmentShader:`varying float light;void main(){
      vec2 d=abs(gl_PointCoord-.5)*2.;float f=max(0.,1.-length(d));
      gl_FragColor=vec4(1.,.83,.5,light*f*f);
    }`
  }))
  scene.add(field)
  const wind=new T.Group()
  scene.add(wind)
  const strokes=[], colors=[]
  for(let i=0;i<340;i++){
    const r=1+rnd()*14,angle=r*.39+rnd()*1.6+(i%2)*Math.PI
    const k=rnd()**2*.4
    for(let j=0;j<2;j++){
      const th=angle+j*.062
      strokes.push(Math.cos(th)*r,Math.sin(th)*r,.1*r)
      colors.push(.45*k,.85*k,k)
    }
  }
  const ribbons=new T.BufferGeometry()
  ribbons.setAttribute('position',new T.Float32BufferAttribute(strokes,3))
  ribbons.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const windMat=new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  wind.add(new T.LineSegments(ribbons,windMat))
  wind.position.set(-6,44,-104)
  const windows=[]
  for(let i=0;i<720;i++){
    const u=rnd()*2.7-1.35
    const far=63+Math.cos(9*u)*1.75
    const y=.25+Math.pow(.5+.5*Math.cos(u*68),2)*rnd()*1.03
    windows.push(Math.sin(u)*far,y,6.45-Math.cos(u)*far)
  }
  const outline=new T.BufferGeometry()
  outline.setAttribute('position',new T.Float32BufferAttribute(windows,3))
  const pins=new T.Points(outline,new T.ShaderMaterial({
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    uniforms:landscape.uniforms(landscape.bank),
    vertexShader:`varying float k;varying float coverage;
    ${paintShader}
    void main(){
      k=fract(sin(position.x*47.)*729.42);
      vec2 uvBank=vec2(.5+atan(position.x,6.45-position.z)/1.46,(position.y+2.42)/32.);
      coverage=paintClock<55.?painted(uvBank).x:1.;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=2.+pow(k,3.)*8.;
    }`,
    fragmentShader:`varying float k;varying float coverage;
    void main(){float d=length(gl_PointCoord-vec2(.5));gl_FragColor=vec4(1.,.63,.22,(.5+k)*exp(-d*10.)*coverage);}`
  }))
  scene.add(pins)
  const mirror=new T.PerspectiveCamera()
  const rt=new T.WebGLRenderTarget(512,512)
  rt.texture.colorSpace=T.SRGBColorSpace
  const touches=Array.from({length:5},()=>v3(0,0,-100))
  let ti=0
  const water=mesh(new T.PlaneGeometry(240,155),new T.ShaderMaterial({
    uniforms:{map:{value:rt.texture},time,fire,ring:{value:touches},night,...landscape.uniforms(landscape.bank)},
    vertexShader:`varying vec4 clip;varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        clip=projectionMatrix*viewMatrix*vec4(world,1.);
        gl_Position=clip;
      }`,
    fragmentShader:`uniform sampler2D map; uniform float time,fire,night;
    uniform vec3 ring[5]; varying vec4 clip;varying vec3 world;
    ${paintShader}
    float h(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
    }
    float brush(vec2 p){
      vec2 id=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(h(id),h(id+vec2(1.,0.)),f.x),mix(h(id+vec2(0.,1.)),h(id+1.),f.x),f.y);
    }
    void main(){
      vec2 p=world.xz;
      vec2 uv=clip.xy/clip.w*.5+.5;uv.y=1.-uv.y;
      float z=clamp(10./clip.w,.15,1.4);
      vec2 b=p*vec2(1.2,12.)*sqrt(z);
      float broad=brush(b*.47+vec2(.52,-.48)*time);
      float flick=brush(b*2.3+vec2(-.83,.94)*time+broad);
      float grain=brush(b*vec2(1.6,7.)+vec2(.8,-.2)*time);
      float wave=broad*.46+flick*.39+grain*.15;
      float mirage=exp(-abs(p.x/clip.w)*5.);
      float circ=0.;
      for(int i=0;i<5;i++){
        float t=time-ring[i].z, d=distance(p,ring[i].xy)-2.35*t;
        circ+=sin(d*15.)*exp(-abs(d)*3.-max(t,0.)*.66)*step(0.,t);
      }
      uv+=vec2((broad-.5)*.052+(flick-.5)*.062,(wave-.5)*.265+circ*.09)*z;
      vec3 reflection=texture2D(map,uv).rgb;
      float luma=dot(reflection,vec3(.3,.55,.15));
      vec3 col=vec3(.004,.012,.045)+vec3(.013,.054,.154)*wave*wave*(.24+.76*night);
      col+=reflection*(.27+1.35*wave*wave);
      col+=vec3(.05,.13,.24)*smoothstep(.63,.89,wave)*(.38+night);
      col+=vec3(.68,.38,.09)*(max(0.,circ)*.65+fire*mirage*(.22+smoothstep(.53,.78,wave)*1.62));
      col+=vec3(.37,.16,.032)*smoothstep(.72,.95,flick)*smoothstep(.45,.85,broad)*exp(-abs(p.x/clip.w-.2)*15.);
      col+=vec3(.55,.3,.08)*smoothstep(.45,.8,luma)*grain;
      if(paintClock<55.){
        vec2 dir=vec2(atan(p.x,6.45-p.y),atan(2.55,length(p-vec2(0.,6.45))));
        vec2 stroke=vec2((.5+dir.x/2.8)*160.,dir.y*200.);
        stroke.y+=.23*sin(dir.x*56.+dir.y*29.)+.29*(broad-.5)+.17*grain;
        vec2 ink=vec2(0.);
        float total=0.;
        // The wet edges overlap across rows. Let the reflected light shine
        // through the blue underpainting even before a dab reaches the water.
        for(int row=0;row<2;row++){
          float j=floor(stroke.y)+float(row);
          float offset=stroke.x+h(vec2(j,4.))+.14*flick+.17*sin(stroke.x*5.+j);
          for(int colID=0;colID<2;colID++){
            float i=floor(offset)+float(colID);
            vec2 q=vec2(offset-i,stroke.y-j);
            float w=pow(max(.0,1.-dot(q,q)*.86),2.);
            int id=${landscape.lakeBase}+int(clamp(i,0.,159.))+160*int(clamp(j,0.,139.));
            ink+=inkTime(id,clamp(.5+q.x,.0,1.))*w;
            total+=w;
          }
        }
        ink/=max(.01,total);
        vec3 under=col*vec3(.12,.15,.19)+reflection*.31+vec3(.001,.002,.007);
        col=mix(under,col,ink.x)+ink.y*flick*(.11+wave)*vec3(.061,.13,.23);
      }
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }))
  water.rotation.x=-Math.PI/2;water.position.z=-52;scene.add(water)
  const pier=foreground(scene)
  const key=new T.DirectionalLight(0xffd291,0)
  key.position.set(0,9,-8)
  scene.add(key,new T.HemisphereLight(0xb6d4ff,0x48214b,1.48))
  let tick=0,interval=1
  return {
    pier,marks:paintData.marks,landscape,
    ripple(p,t){touches[ti++%touches.length].set(p.x,p.z,t)},
    resize(w,h,settings){
      tick=0;interval=settings.interval
      const k=Math.min(1,settings.reflection/Math.max(w,h))
      rt.setSize(Math.round(w*k),Math.round(h*k))
      span.value=skySpan(w/h)
    },
    draw(t,brightness,flash,showTime){
      dome.material.uniforms.age.value=showTime-71
      landscape.clock.value=showTime;landscape.now.value=t
      time.value=t;night.value=brightness;fire.value=showTime<55?0:flash
      wind.rotation.z=-t*.032
      windMat.opacity=brightness*.56*Math.min(1,showTime/54)
      key.intensity=flash*4.6
      dome.position.copy(camera.position)
      pier.update(t,flash)
      if(tick++%interval===0){
        mirror.copy(camera)
        mirror.position.y*=-1
        mirror.rotation.x*=-1
        dome.position.copy(mirror.position)
        water.visible=false
        pier.jetty.visible=false
        renderer.setRenderTarget(rt)
        renderer.render(scene,mirror)
        renderer.setRenderTarget(null)
        water.visible=true
        pier.jetty.visible=true
        dome.position.copy(camera.position)
      }
      renderer.render(scene,camera)
    }
  }
}
