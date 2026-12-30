import * as T from 'three'
import {strike} from '../impact'
import type {Frame} from '../contracts'

const fragmentShader=`
  varying vec2 screen;
  uniform sampler2D park;
  uniform vec2 center;
  uniform float aspect, pulse, radius;
  void main(){
    vec2 stretch=vec2(aspect,1.);
    vec2 delta=(screen-center)*stretch;
    float r=length(delta);
    float d=r-radius;
    float shell=exp(-abs(d)*31.)*pulse;
    vec2 lens=delta/max(.01,r)/stretch;
    vec2 uv=screen+lens*shell*sin(83.*d)*.029;
    vec2 edge=2.*screen-1.;
    float fringe=smoothstep(.79,1.,max(abs(edge.x),abs(edge.y)));
    vec2 prism=.003*edge*fringe*pulse+.001*lens*shell;
    vec3 rgb=texture2D(park,uv).rgb;
    rgb.r=texture2D(park,uv+prism).r;
    rgb.b=texture2D(park,uv-prism).b;
    rgb*=1.-pulse*.24*fringe;
    rgb+=vec3(1.,.76,.37)*shell*(.105+.49*exp(-abs(d)*340.));
    gl_FragColor=vec4(rgb,1.);
    #include <colorspace_fragment>
  }
`

// Use presentation seconds, including draws of the same frozen physics tick.
export function broadcast(renderer:T.WebGLRenderer,scene:T.Scene,reduced:boolean){
  const target=new T.WebGLRenderTarget(1,1,{samples:4,colorSpace:T.SRGBColorSpace})
  const size=new T.Vector2(),spot=new T.Vector3(),ndc=new T.Vector3()
  const sweep=new T.Vector2()
  const uniforms={
    park:{value:target.texture},center:{value:new T.Vector2()},
    aspect:{value:1},pulse:{value:0},radius:{value:0},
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
    sweep,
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
    draw(camera:T.PerspectiveCamera,dt:number){
      const t=age/.29
      const pulse=strength*(1-T.MathUtils.smoothstep(t,.12,1))
      sweep.set(pulse,19*t)
      age+=dt
      // Prime the framebuffer and program before the first at-bat. Bypass
      // the extra scene transfer entirely between effects.
      if(warm && !pulse){
        renderer.render(scene,camera)
        return
      }
      warm=true
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x,size.y)
      camera.updateMatrixWorld()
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
