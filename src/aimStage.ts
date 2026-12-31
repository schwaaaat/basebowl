import {deck,landmarks} from './throwDeck'
import * as T from 'three'
import {AIM_LAYER as LAYER,BALL_RADIUS,deadBodyPose,type AimShot,type Frame} from './contracts'

const NIGHT=0x081420

/** A quiet cut of the diamond, reusing the park's actors, physical ball and pins. */
export function aimStage(renderer:T.WebGLRenderer,scene:T.Scene,reduced:boolean){
  const camera=new T.PerspectiveCamera(40,1,.2,120)
  camera.layers.set(LAYER)
  const lights:{light:T.Light,full:number}[]=[]
  scene.traverse(o=>{
    if(!(o as T.Light).isLight)return
    o.layers.enable(LAYER)
    lights.push({light:o as T.Light,full:(o as T.Light).intensity})
  })
  const ring=scene.getObjectByName('Fielder ring')
  scene.getObjectByName('Fielder')?.traverse(o=>{if(o!==ring)o.layers.enable(LAYER)})
  scene.getObjectByName('Live resin')?.traverse(o=>o.layers.enable(LAYER))
  const root=new T.Group()
  const livePins=scene.getObjectByName('Live pins') as T.InstancedMesh,liveShadows=scene.getObjectByName('Pin shadows') as T.InstancedMesh
  const pins=new T.InstancedMesh(livePins.geometry,livePins.material,10)
  pins.castShadow=livePins.castShadow;pins.receiveShadow=livePins.receiveShadow
  const shadows=new T.InstancedMesh(liveShadows.geometry,liveShadows.material,10)

  // One unlit surface for the turf, chalk, timber and bag. All coordinates in metres.
  const ground={bag:{value:new T.Vector2()},forward:{value:new T.Vector2()},lane:{value:new T.Vector2()}}
  const floorGeo=new T.PlaneGeometry(100,100).rotateX(-Math.PI/2)
  const floor=new T.Mesh(floorGeo,new T.ShaderMaterial({
    uniforms:ground,
    vertexShader:`varying vec2 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 world;uniform vec2 bag,forward,lane;
      vec2 local(vec2 p,vec2 axis){return vec2(dot(p,vec2(axis.y,-axis.x)),dot(p,axis));}
      float box(vec2 p,vec2 size){
        vec2 d=abs(p)-size;
        float e=max(d.x,d.y),w=max(.002,fwidth(e));
        return 1.-smoothstep(-w,w,e);
      }
      void main(){
        vec2 d=world-bag,p=local(d,forward),path=local(d,lane);
        vec2 board=p+vec2(0.,2.33);
        float stripe=smoothstep(-.08,.08,sin((world.x-world.y)*1.55));
        vec3 turf=mix(vec3(.012,.065,.078),vec3(.017,.084,.092),stripe);
        float run=box(path+vec2(0.,12.),vec2(.83,12.));
        turf=mix(turf,vec3(.104,.09,.084),run);
        float chalk=box(vec2(abs(path.x)-.79,path.y+12.),vec2(.025,12.));
        turf=mix(turf,vec3(.24,.31,.30),chalk);
        float panel=box(board,vec2(2.32,2.47));
        float plank=floor(p.x*2.5);
        float grain=.87+.13*sin(plank*35.)+.025*sin(96.*p.x+sin(3.*p.y+plank));
        vec3 wood=vec3(.175,.106,.064)*grain;
        wood*=.8+.2*smoothstep(0.,.035,abs(fract(p.x*2.5)-.5));
        vec3 color=mix(turf,vec3(.022,.034,.042),box(board,vec2(2.43,2.58)));
        color=mix(color,vec3(.36,.23,.115),panel);
        color=mix(color,wood,box(board,vec2(2.265,2.415)));
        color=mix(color,vec3(.046,.055,.06),box(p,vec2(.49)));
        color=mix(color,vec3(.61,.65,.59),box(p,vec2(.42)));
        color=mix(color,vec3(.83,.82,.73),box(p,vec2(.35)));
        gl_FragColor=vec4(mix(color,vec3(.002,.007,.015),smoothstep(4.,17.,length(board))),1.);
        #include <colorspace_fragment>
      }`
  }))
  floor.position.y=-.02

  // One strip, as wide as the ball. The bright core burns back to the player as his time runs out.
  const uniforms={length:{value:10},left:{value:1},show:{value:1},near:{value:0},color:{value:new T.Color(0xffdb41)}}
  const line=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,0,.5),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 at;uniform float length;
      void main(){at=vec2(position.x*2.,position.z*length);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 at;uniform float length,left,show,near;uniform vec3 color;
      void main(){
        float across=abs(at.x),soft=fwidth(at.x)*1.2;
        float core=1.-smoothstep(.19-soft,.19+soft,across);
        float lit=1.-smoothstep(left-.07,left+.07,at.y);
        float band=(1.-smoothstep(1.-soft*2.,1.,across))*.2;
        float edge=smoothstep(.93-soft,.93,across)*(1.-smoothstep(1.-soft,1.,across))*.45;
        float ends=smoothstep(near,near+.12,at.y)*(1.-smoothstep(length*.72,length,at.y));
        float a=max(max(band,edge),core*mix(.43,1.,lit))*ends*show;
        if(a<.004)discard;
        gl_FragColor=vec4(mix(color,vec3(1.),core*lit*.6),a);
        #include <colorspace_fragment>
      }`
  }))
  line.renderOrder=2;line.frustumCulled=false
  shadows.renderOrder=1
  root.add(floor,shadows,pins,line)
  root.traverse(o=>{o.layers.set(LAYER);o.frustumCulled=false})
  // Borrow the actor roots without reparenting them. A layer alone still makes
  // Three traverse and update every spectator and stadium object on each draw.
  const stage=new T.Scene()
  stage.add(root)
  for(const child of scene.children){
    if(child.layers.test(camera.layers) || child.userData.bag)stage.children.push(child)
  }

  const target=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),toward=new T.Vector3(),point=new T.Vector3()
  const place=new T.Matrix4(),turn=new T.Quaternion(),size=new T.Vector3(),tone=new T.Color(),lean=new T.Vector3()
  const ray=new T.Raycaster(),grass=new T.Plane(new T.Vector3(0,1,0),0),pointer=new T.Vector2()
  let framed:AimShot|undefined,range=10,reach=10,since=0

  /** Behind his shoulder, looking at the pins, with him and all of them in the picture. Steeper the closer they are. */
  function frameUp(f:Frame,aim:AimShot){
    const aspect=camera.aspect,sin=Math.sin(aim.middle),cos=Math.cos(aim.middle)
    const tilt=Math.min(1.36,Math.max(aspect<1?.88:.62,Math.atan(2.3/Math.max(.3,aim.near-.4)),.62+aim.half*.62))
    toward.set(sin*Math.cos(tilt),-Math.sin(tilt),cos*Math.cos(tilt))
    right.set(-cos,0,sin)
    up.crossVectors(right,toward)
    // He walks round the ball as the line turns, so leave him room to.
    const see:T.Vector3[]=[]
    for(const [x,z] of [[-1,0],[1,0],[0,-1],[0,1]] as const)for(const y of [0,1.75])see.push(new T.Vector3(aim.from.x+x,y,aim.from.z+z))
    const {x,z,yaw,heading}=deck(aim.base)
    ground.bag.value.set(x,z)
    ground.forward.value.set(Math.sin(yaw),Math.cos(yaw))
    ground.lane.value.set(Math.sin(heading),Math.cos(heading))
    for(const [i,p] of landmarks(f,aim.base,aim.run).entries()){
      see.push(new T.Vector3(p.x,0,p.z))
      if(!i)see.push(new T.Vector3(p.x,1.9,p.z))
    }
    reach=0
    for(const p of f.pins)if(p.base===aim.base && !p.down){
      reach=Math.max(reach,Math.hypot(p.pos.x-aim.from.x,p.pos.z-aim.from.z))
      for(const y of [0,1.2])for(const side of [-.3,.3])see.push(new T.Vector3(p.pos.x+right.x*side,y,p.pos.z+right.z*side))
    }
    if(aim.body){
      const {pos}=deadBodyPose(aim.base)
      for(const [x,z] of [[-1,0],[1,0],[0,-1],[0,1]] as const)see.push(new T.Vector3(pos.x+x,.1,pos.z+z))
    }
    const tall=Math.tan(camera.fov*Math.PI/360),wide=tall*aspect
    target.set(0,0,0)
    for(const p of see)target.add(p)
    target.divideScalar(see.length)
    range=12
    for(let pass=0;pass<24;pass++){
      let l=9,r=-9,b=9,t=-9,deep=0
      for(const p of see){
        point.copy(p).sub(target)
        const depth=Math.max(.5,range+point.dot(toward)),x=point.dot(right)/depth/wide,y=point.dot(up)/depth/tall
        l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);deep=Math.max(deep,depth)
      }
      target.addScaledVector(right,(l+r)/2*range*wide).addScaledVector(up,(b+t)/2*range*tall)
      range=T.MathUtils.clamp(range*Math.sqrt(Math.max(r-l,t-b)/1.56),6.5,60)
    }
    camera.position.copy(target).addScaledVector(toward,-range)
    camera.up.set(0,1,0)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    floor.position.x=target.x;floor.position.z=target.z
    // Past the last pin, so there is always some of it showing beyond a finger.
    uniforms.length.value=(reach+3.2)/.86
    since=0
  }
  function render(){
    const kept=lights.map(({light})=>light.intensity)
    const alpha=renderer.getClearAlpha()
    renderer.getClearColor(tone)
    // Smashed floodlights stay smashed out there. In here he can see what he is doing.
    for(const {light,full} of lights)light.intensity=full
    renderer.setClearColor(NIGHT,1)
    renderer.setRenderTarget(null)
    renderer.render(stage,camera)
    renderer.setClearColor(tone,alpha)
    lights.forEach(({light},i)=>{light.intensity=kept[i]!})
  }
  return {
    draw(f:Frame,aim:AimShot,dt:number,aspect:number){
      if(aim!==framed || aspect!==camera.aspect){
        framed=aim
        camera.aspect=aspect
        camera.updateProjectionMatrix()
        frameUp(f,aim)
      }
      let i=0
      for(const p of f.pins){
        if(p.base!==aim.base || i>=10)continue
        turn.set(p.rot.x,p.rot.y,p.rot.z,p.rot.w)
        if(turn.lengthSq()<1e-6)turn.identity()
        else turn.normalize()
        pins.setMatrixAt(i,place.compose(point.set(p.pos.x,p.pos.y,p.pos.z),turn,size.set(1,1,1)))
        pins.setColorAt(i,tone.setHex(p.down?0x4c5b68:0xffffff))
        const upright=Math.abs(lean.set(0,1,0).applyQuaternion(turn).y)
        turn.setFromAxisAngle(lean.set(0,1,0),0)
        shadows.setMatrixAt(i,place.compose(point.set(p.pos.x,.012,p.pos.z),turn,size.set(.8,1,.8).multiplyScalar(p.down?.001:upright)))
        i++
      }
      pins.count=shadows.count=i
      pins.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true
      if(pins.instanceColor)pins.instanceColor.needsUpdate=true
      line.position.set(aim.from.x,.02,aim.from.z)
      line.rotation.y=aim.angle
      line.scale.set(BALL_RADIUS*2,1,uniforms.length.value)
      uniforms.left.value=aim.left*(reach+.8)
      uniforms.color.value.setHex(aim.left<.3?0xff6536:0xffca22)
      // Let go and it gets out of the way of the ball.
      if(aim.thrown)since+=dt
      uniforms.show.value=aim.thrown?Math.max(0,1-since/.14):1
      // Ease back as it goes, to see where the pins fly.
      camera.position.copy(target).addScaledVector(toward,-range*(aim.thrown && !reduced?1+.2*T.MathUtils.smoothstep(since,.04,.42):1))
      camera.updateMatrixWorld()
      render()
    },
    /** Build every program before it is needed. The next picture covers it up. */
    prime(){
      pins.count=shadows.count=1
      pins.setColorAt(0,tone.setHex(0xffffff))
      const actors=stage.children.filter(o=>o.name==='Active runner' || o.name==='Fielder')
      const visible=actors.map(o=>o.visible)
      actors.forEach(o=>{o.visible=true})
      render()
      actors.forEach((o,i)=>{o.visible=visible[i]})
    },
    /** The grass under a point, with -1 to 1 across the screen and up it. */
    ground(x:number,y:number){
      ray.setFromCamera(pointer.set(x,y),camera)
      const hit=ray.ray.intersectPlane(grass,point)
      return hit?{x:hit.x,z:hit.z}:undefined
    },
    dispose(){
      floorGeo.dispose();floor.material.dispose()
      line.geometry.dispose();line.material.dispose()
      pins.dispose();shadows.dispose()
    },
  }
}
