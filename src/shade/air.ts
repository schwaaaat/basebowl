import * as T from 'three'
import type {Frame} from '../contracts'

// One closed, tapered volume per live bank. Draw the entry surface only.
// Integrate dust along the eye ray inside the cone, fading out before it
// reaches the field. The rig zeros the whole instance when a bank goes out.
export function shaftMaterial(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{time:{value:0}},
    vertexShader:`
      varying vec3 entry, source, axis;
      void main(){
        mat4 tower=modelMatrix*instanceMatrix;
        source=(tower*vec4(0.,20.9,.45,1.)).xyz;
        // Cross-light the opposite half of the diamond. Looking straight
        // into a radial beam would flatten it into the halo on the bank.
        axis=mat3(tower)*vec3(-sign(source.x)*14.,-19.8,36.5);
        vec3 up=normalize(axis);
        vec3 right=normalize(cross(vec3(0.,1.,0.),up));
        vec3 across=cross(up,right);
        entry=source+axis*(.5-position.y)+right*position.x+across*position.z;
        gl_Position=projectionMatrix*viewMatrix*vec4(entry,1.);
      }
    `,
    fragmentShader:`
      varying vec3 entry, source, axis;
      uniform float time;
      void main(){
        vec3 ray=normalize(entry-cameraPosition);
        vec3 line=axis/dot(axis,axis);
        vec3 accum=vec3(0.);
        for(int i=0;i<8;i++){
          vec3 p=entry-source+ray*(.8+2.6*float(i));
          float t=dot(p,line);
          vec3 q=p-t*axis;
          float width=3.+5.*clamp(t,0.,1.);
          float edge=clamp(1.-dot(q,q)/(width*width),0.,1.);
          float fade=smoothstep(0.,.055,t)*(1.-smoothstep(.03,.93,t));
          float dust=.79+.15*sin(p.y*2.2+sin(p.x+time*.34)+p.z*.58+time*.44)
            +.12*sin(p.x*1.31+p.y*.58-time*.7);
          accum+=mix(vec3(1.,.88,.66),vec3(.35,.7,1.),smoothstep(.06,.48,t))
            *edge*edge*fade*dust;
        }
        gl_FragColor=vec4(accum*.096,1.);
      }
    `,
  })
}

// Sample two cloud strata in world direction. Stars stay fixed above the
// clouds as the lens climbs through the upper deck on a home run.
export function nightSky(scene:T.Scene,cloud:T.Data3DTexture,fire:T.Color){
  const dome=scene.children.find(o=>o instanceof T.Mesh && o.material.map?.name==='Night sky')
  if(!(dome instanceof T.Mesh))return
  const time={value:0}
  const flare={value:0},exit=new T.Vector3()
  dome.material.onBeforeCompile=(shader:T.WebGLProgramParametersWithUniforms)=>{
    Object.assign(shader.uniforms,{cloud:{value:cloud},time,fire:{value:fire},flare,exitDir:{value:exit}})
    shader.vertexShader=`
      varying vec3 sky;
      void main(){
        sky=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `
    shader.fragmentShader=`
      varying vec3 sky;
      uniform highp sampler3D cloud;
      uniform float time;
      uniform vec3 fire,exitDir;
      uniform float flare;
      float haze(vec3 q){return texture(cloud,q/32.).r;}
      void main(){
        vec3 d=normalize(sky-cameraPosition);
        vec3 q=d*vec3(5.,21.,5.)+vec3(time*.038,2.,7.);
        float bank=.54*haze(q)+.28*haze(q*2.2)+.18*haze(q*5.4);
        float cirrus=haze(q*vec3(3.,4.,3.)+time*.074+7.);
        vec3 rgb=mix(vec3(.022,.094,.126),vec3(.001,.004,.021),smoothstep(.0,.61,d.y));
        rgb+=vec3(.043,.078,.091)*smoothstep(.42,.76,bank+.095*cirrus)
          *(1.-smoothstep(.2,.85,d.y))*(.45+cirrus);
        vec3 star=d*102.;
        float seed=haze(floor(star)+.5);
        float glint=1.-smoothstep(.01,.165,length(fract(star)-.5));
        rgb+=vec3(.78,.92,1.)*glint*smoothstep(.69,1.,seed)*(1.-bank)*.92;
        float r=length(d-exitDir);
        float arc=exp(-abs(r-.27)*36.);
        rgb+=fire*flare*(exp(-r*6.)+.32*arc)*(.07+.44*bank*cirrus);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }
    `
  }
  return {
    draw(seconds:number,f:Frame,camera:T.Camera){
      time.value=seconds
      const distance=Math.hypot(f.ball.x,f.ball.z)
      flare.value=f.cleanExit && !f.lightHit
        ? T.MathUtils.smoothstep(distance,12,36)*(1-T.MathUtils.smoothstep(distance,54,88)) : 0
      exit.copy(f.ball).sub(camera.position).normalize()
    }
  }
}
