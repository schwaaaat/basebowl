import * as T from 'three'
import {HZ,type BallWeight,type Frame} from '../contracts'

const count=84
const colors={8:0xffae27,12:0x23ffac,16:0xff3914}

// A camera-facing ribbon sampled along the actual flight, including coasting
// past the fence. Its length is measured in game time, independent of FPS.
export function comet(scene:T.Scene,reduced:boolean){
  const path=Array.from({length:count},()=>({p:new T.Vector3(),tick:0}))
  const geo=new T.BufferGeometry()
  const position=new T.BufferAttribute(new Float32Array(count*6),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(count*4),2).setUsage(T.DynamicDrawUsage)
  const indices:number[]=[]
  for(let i=2;i<count*2;i+=2)indices.push(i-2,i-1,i,i,i-1,i+1)
  geo.setIndex(indices)
  geo.setAttribute('position',position)
  geo.setAttribute('uv',uv)
  const color=new T.Color()
  const phase={value:0}
  const mat=new T.ShaderMaterial({
    uniforms:{fire:{value:color},phase},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 trail;
      void main(){
        trail=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 trail;
      uniform vec3 fire;
      uniform float phase;
      void main(){
        float age=trail.y;
        float x=trail.x;
        float wave=sin(phase+age*17.+sin(age*11.-phase*.57));
        float curl=x+.27*wave*age;
        float streak=exp(-abs(curl-.21*sin(age*29.+phase))*24.);
        float core=exp(-abs(curl)*7.);
        float veil=1.-smoothstep(.49,1.,abs(x));
        float vein=exp(-abs(curl+.32+.07*wave)*32.);
        vec3 c=fire*(.08+1.72*core+.85*vein)+vec3(1.,.87,.54)*(core*core+.68*streak);
        float a=veil*(.68+core+.55*streak)*(1.-smoothstep(.28,1.,age));
        a*=smoothstep(0.,.1,age);
        gl_FragColor=vec4(c,min(.95,a));
        #include <colorspace_fragment>
      }`,
  })
  const ribbon=new T.Mesh(geo,mat)
  ribbon.frustumCulled=false
  ribbon.visible=false
  ribbon.renderOrder=4
  scene.add(ribbon)
  const eye=new T.Vector3(),side=new T.Vector3(),tangent=new T.Vector3()
  let length=0,head=0
  return {
    color,
    draw(f:Frame,camera:T.Camera,weight:BallWeight,airborne:boolean){
      const tick=f.coastTick??f.tick
      color.setHex(colors[weight])
      ribbon.visible=false
      if(!airborne || f.base || f.ball.y<1 || f.lightHit || f.fanHits?.length || tick<path[head].tick){
        length=0
        return
      }
      if(!length || tick>path[head].tick){
        head=(head+1)%count
        path[head].p.copy(f.ball)
        path[head].tick=tick
        length=Math.min(count,length+1)
      }
      if(length<2)return
      const span=HZ*(f.cleanExit?.68:.34)
      let n=0
      for(;n<length;n++){
        const i=(head-n+count)%count
        const {p,tick:then}=path[i]
        const age=(tick-then)/span
        tangent.subVectors(path[n? (i+1)%count:i].p,path[n===length-1?i:(i+count-1)%count].p)
        eye.subVectors(camera.position,p)
        side.crossVectors(eye,tangent).normalize().multiplyScalar((f.cleanExit?1.15:.78)*(1-.67*age))
        position.setXYZ(2*n,p.x-side.x,p.y-side.y,p.z-side.z)
        position.setXYZ(2*n+1,p.x+side.x,p.y+side.y,p.z+side.z)
        uv.setXY(2*n,-1,age)
        uv.setXY(2*n+1,1,age)
        if(age>=1){n++;break}
      }
      geo.setDrawRange(0,6*(n-1))
      phase.value=reduced?0:tick*.14
      position.needsUpdate=uv.needsUpdate=true
      ribbon.visible=true
    },
    dispose(){
      scene.remove(ribbon)
      mat.dispose()
      geo.dispose()
    }
  }
}
