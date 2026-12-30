import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {BALL_RADIUS,STADIUM_LIGHTS,type Frame,type BallWeight} from '../contracts'

// Same spherical seam and socket orientation as art/balls. Space the loops
// by arc length so the thread doesn't bunch up around the two tight turns.
function lacing(){
  const points:T.Vector3[]=[]
  const tilt=Math.atan2(.41,.91)
  for(let i=0;i<256;i++){
    const t=2*Math.PI*i/256
    const a=Math.cos(t)**3,b=Math.sin(t)**3
    const d=(a-b)*Math.SQRT1_2,h=Math.sqrt(.75)*Math.sin(2*t)
    points.push(new T.Vector3((a+b)*Math.SQRT1_2,
      d*Math.sin(tilt)+h*Math.cos(tilt),d*Math.cos(tilt)-h*Math.sin(tilt)))
  }
  const seam=new T.CatmullRomCurve3(points,true)
  const pieces:T.BufferGeometry[]=[]
  for(let i=0;i<48;i++){
    const n=seam.getPointAt(i/48).normalize(),along=seam.getTangentAt(i/48)
    const across=new T.Vector3().crossVectors(n,along)
    const knots=[-1,0,1].map(s=>n.clone().addScaledVector(across,.106*s)
      .addScaledVector(along,s===0?.04:-.039).normalize().multiplyScalar(BALL_RADIUS*(s===0?1.021:.989)))
    pieces.push(new T.TubeGeometry(new T.CatmullRomCurve3(knots),6,.0095,5))
  }
  const mesh=new T.Mesh(mergeGeometries(pieces),new T.MeshPhongMaterial({
    color:0xcd140c,specular:0xff8051,shininess:14,
  }))
  for(const part of pieces)part.dispose()
  return mesh
}

function cloud(){
  const bytes=new Uint8Array(32**3)
  let seed=517
  for(let i=0;i<bytes.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    bytes[i]=seed>>>24
  }
  const tex=new T.Data3DTexture(bytes,32,32,32)
  tex.format=T.RedFormat
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

const fragment=`
  uniform highp sampler3D cloud;
  uniform float pounds, charge, drift;
  uniform vec4 banks[6];
  varying vec3 localShell, normalW, worldShell;
  varying float socket;
  float mist(vec3 p){return texture(cloud,p/32.).r;}
  float fbm(vec3 p){return .63*mist(p)+.26*mist(p.zxy*2.13+3.7)+.11*mist(p.yzx*4.4);}
  void main(){
    vec3 p=normalize(localShell);
    vec3 n=normalize(normalW),eye=normalize(cameraPosition-worldShell);
    float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
    // Low-frequency curls stay legible at a diameter of 30-50 pixels.
    vec3 q=p*1.65;
    vec3 w=vec3(fbm(q+drift),fbm(q.yzx-drift+7.),fbm(q.zxy+drift+13.));
    float f=fbm(q+w*2.5);
    float s=fbm(q*1.32+f*2.4+w*3.);
    float phase=21.*f+9.*s+q.y*2.2;
    float ripple=.5+.5*sin(phase);
    float pearl=smoothstep(.29,.78,s+.26*(ripple-.5));
    float vein=pow(ripple,9.)*smoothstep(.29,.63,f)/(1.+fwidth(phase)*.52);
    vec3 gold=vec3(1.,.58,.12);
    vec3 deep=vec3(.002,.024,.022), body=vec3(.026,.55,.36),fire=vec3(.13,1.,.61);
    if(pounds<10.){
      deep=vec3(.31,.121,.015); body=vec3(1.,.98,.78); fire=gold;
    }else if(pounds>14.){
      deep=vec3(.004,.002,.009); body=vec3(.118,.072,.125);
      gold=vec3(1.,.12,.008); fire=vec3(1.,.048,.004);
    }
    vec3 resin=mix(deep,body,pearl*pearl)+gold*vein*.86;
    resin*=.42+.81*max(0.,dot(n,normalize(vec3(-.65,1.,.52))));
    resin+=fire*charge*(.047+.29*pearl*pearl+.63*vein);
    vec3 r=reflect(-eye,n);
    vec3 coat=vec3(.36,.74,1.)*rim*.79+vec3(.18,.09,.035)*max(0.,-n.y);
    for(int i=0;i<6;i++){
      vec3 axis=normalize(banks[i].xyz-worldShell);
      vec3 side=normalize(cross(axis,vec3(0.,1.,0.)));
      vec2 d=vec2(dot(side,r),dot(cross(side,axis),r));
      vec2 box=abs(d)*vec2(4.1,8.);
      float strip=1.-smoothstep(.66,1.2,max(box.x,box.y));
      float lamps=.67+.33*cos(71.*d.x)*cos(54.*d.y);
      float halo=exp(-dot(d,d)*14.);
      coat+=vec3(1.,.92,.72)*banks[i].w*max(0.,dot(axis,r))*(strip*lamps*1.6+.18*halo);
    }
    // Socket bevels and recesses are cut into the park mesh. Keep the
    // walls dark even when the reflected bank crosses a finger hole.
    float depth=smoothstep(.18,.94,socket);
    gl_FragColor=vec4(mix(vec3(.001),resin+coat,depth),1.);
    #include <colorspace_fragment>
  }
`

export function liveResin(scene:T.Scene,reduced:boolean){
  const ball=scene.getObjectByName('Live resin') as T.Mesh<T.BufferGeometry,T.MeshPhysicalMaterial>
  if(!ball)return
  const thread=lacing(),volume=cloud()
  ball.add(thread)
  const banks=STADIUM_LIGHTS.map(({bankPos:p})=>new T.Vector4(p.x,p.y,p.z,1))
  const uniforms={cloud:{value:volume},banks:{value:banks},pounds:{value:12},charge:{value:0},drift:{value:0}}
  // Leave the park's material and maps in place for weight swaps and maple.
  ball.material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=`
      varying vec3 localShell, normalW, worldShell;
      varying float socket;
      void main(){
        localShell=position;
        normalW=mat3(modelMatrix)*normal;
        worldShell=(modelMatrix*vec4(position,1.)).xyz;
        socket=color.r;
        gl_Position=projectionMatrix*viewMatrix*vec4(worldShell,1.);
      }`
    shader.fragmentShader=fragment
  }
  return {
    banks,volume,
    lights(ids:ReadonlySet<number>){banks.forEach((b,i)=>b.w=ids.has(i)?0:1)},
    draw(f:Frame,weight:BallWeight){
      uniforms.pounds.value=weight
      uniforms.charge.value=f.powerLocked??0
      uniforms.drift.value=reduced?0:(f.coastTick??f.tick)*.00047
      if(f.lightHit)banks[f.lightHit.light].w=0
    },
    dispose(){
      ball.remove(thread)
      volume.dispose()
      thread.geometry.dispose()
      thread.material.dispose()
    }
  }
}
