import * as T from 'three'
import {strike} from '../impact'
import {MOUND,type Frame,type Stakes} from '../contracts'

const fragmentShader=`
  varying vec2 screen;
  uniform sampler2D park;
  uniform vec2 center;
  uniform float aspect, pulse, radius;
  uniform vec3 mound;
  uniform float heat, shade, time, drain, motion;
  void main(){
    vec2 stretch=vec2(aspect,1.);
    vec2 delta=(screen-center)*stretch;
    float r=length(delta);
    float d=r-radius;
    float shell=exp(-abs(d)*31.)*pulse;
    vec2 lens=delta/max(.01,r)/stretch;
    vec2 uv=screen+lens*shell*sin(83.*d)*.029;
    vec2 hot=(screen-mound.xy)*stretch*mound.z;
    float air=heat*exp(-dot(hot,hot));
    float shimmer=sin(hot.y*26.-time*6.+2.*sin(hot.x*7.+time*4.));
    uv.x+=motion*shimmer*air*.0018/aspect;
    vec2 edge=2.*screen-1.;
    float fringe=smoothstep(.79,1.,max(abs(edge.x),abs(edge.y)));
    vec2 prism=.003*edge*fringe*pulse+.001*lens*shell;
    vec3 rgb=texture2D(park,uv).rgb;
    if(pulse>0.){
      rgb.r=texture2D(park,uv+prism).r;
      rgb.b=texture2D(park,uv-prism).b;
    }
    rgb*=1.-pulse*.24*fringe;
    rgb+=vec3(1.,.76,.37)*shell*(.105+.49*exp(-abs(d)*340.));
    rgb+=air*vec3(.17,.023,.003)*(.85+.15*shimmer);
    rgb*=1.-shade*smoothstep(.22,1.8,dot(edge,edge));
    rgb=mix(rgb,vec3(dot(rgb,vec3(.213,.715,.072))),drain);
    gl_FragColor=vec4(rgb,1.);
    #include <colorspace_fragment>
  }
`

// Use presentation seconds, including draws of the same frozen physics tick.
export function broadcast(renderer:T.WebGLRenderer,scene:T.Scene,reduced:boolean){
  const target=new T.WebGLRenderTarget(1,1,{samples:4,colorSpace:T.SRGBColorSpace})
  const size=new T.Vector2(),spot=new T.Vector3(),ndc=new T.Vector3()
  const sweep=new T.Vector2()
  const mound=new T.Vector3(MOUND.x,1.55,MOUND.z)
  const fog=scene.fog instanceof T.Fog?scene.fog:null
  const far=fog?.far??0
  const tension={value:0}
  const uniforms={
    park:{value:target.texture},center:{value:new T.Vector2()},
    aspect:{value:1},pulse:{value:0},radius:{value:0},
    heat:{value:0},shade:{value:0},time:{value:0},motion:{value:reduced?0:1},
    drain:{value:0},mound:{value:new T.Vector3()},
  }
  const screen=new T.Scene()
  const lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms,fragmentShader,
    vertexShader:`
      varying vec2 screen;
      void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
  }))
  screen.add(quad)
  let age=1,strength=0,warm=false
  return {
    sweep,tension,
    stakes(stakes:Stakes){
      tension.value=T.MathUtils.clamp(stakes.tension,0,1)
      uniforms.heat.value=T.MathUtils.clamp(stakes.rage,0,1)
      if(fog)fog.far=far-42*tension.value
    },
    update(f:Frame){
      if(!f.tick)age=1
      if(reduced)return
      const contact=f.events.find(e=>e.kind==='contact')
      if(contact){
        age=0
        strength=T.MathUtils.smoothstep(strike(contact).clean,.44,.99)
        spot.copy(f.ball)
      }
    },
    draw(camera:T.PerspectiveCamera,dt:number,drain:number){
      const t=age/.29
      const pulse=strength*(1-T.MathUtils.smoothstep(t,.12,1))
      sweep.set(pulse,19*t)
      age+=dt
      // Prime the framebuffer and program before the first at-bat. Bypass
      // the extra scene transfer entirely between effects.
      if(warm && !pulse && !tension.value && !uniforms.heat.value && !drain){
        renderer.render(scene,camera)
        return
      }
      warm=true
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x,size.y)
      camera.updateMatrixWorld()
      const depth=-ndc.copy(mound).applyMatrix4(camera.matrixWorldInverse).z
      if(depth>.1){
        ndc.copy(mound).project(camera)
        uniforms.mound.value.set(.5+.5*ndc.x,.5+.5*ndc.y,
          Math.max(1,depth*1.29*Math.tan(camera.fov*Math.PI/360)))
      }else uniforms.mound.value.set(-10,0,1)
      if(!reduced)uniforms.time.value+=dt
      uniforms.shade.value=tension.value*(.29+.055*Math.sin(uniforms.time.value*1.62))
      uniforms.drain.value=drain
      ndc.copy(spot).project(camera)
      uniforms.center.value.set(.5+.5*ndc.x,.5+.5*ndc.y)
      uniforms.aspect.value=camera.aspect
      uniforms.pulse.value=pulse
      uniforms.radius.value=.085+.86*t
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      renderer.render(screen,lens)
    },
    dispose(){
      target.dispose()
      quad.geometry.dispose()
      quad.material.dispose()
    }
  }
}
