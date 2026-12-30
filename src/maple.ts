import * as T from 'three'
import type {Frame} from './contracts'

// Render just the moving objects reflected across the plane of the boards.
// Same camera and projection (including mobile view offset), two unlit draws.
// Blur predominantly along the boards so the reflection breaks up in the oil.
export function maplePass(renderer:T.WebGLRenderer,scene:T.Scene,banks:T.Vector4[],sweep:T.Vector2,tension:{value:number}){
  const lane=scene.getObjectByName('Pitch maple') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  const decks=scene.getObjectByName('Rack maple') as T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>
  const pins=scene.getObjectByName('Live pins') as T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>
  const ball=scene.getObjectByName('Live resin') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  if(!lane || !decks || !pins || !ball)return
  const mirror=new T.Scene()
  const target=new T.WebGLRenderTarget(1,1)
  const size=new T.Vector2()
  const track=new T.Vector3(0,-16,0)
  const path=new T.Vector2()
  const neutral=new T.Color()
  const pinGlass=new T.MeshBasicMaterial({map:pins.material.map,color:0xd4c5a7})
  const ballGlass=new T.MeshBasicMaterial({map:ball.material.map,vertexColors:true})
  const reflectedPins=new T.InstancedMesh(pins.geometry,pinGlass,pins.count)
  reflectedPins.instanceMatrix=pins.instanceMatrix
  reflectedPins.scale.y=-1
  reflectedPins.position.y=.026
  reflectedPins.frustumCulled=false
  const reflectedBall=new T.Mesh(ball.geometry,ballGlass)
  reflectedBall.matrixAutoUpdate=false
  const invert=new T.Matrix4().makeScale(1,-1,1)
  mirror.add(reflectedBall,reflectedPins)
  for(const surface of [lane,decks]){
    const material=surface.material
    const compile=material.onBeforeCompile.bind(material)
    const previousKey=material.customProgramCacheKey()
    material.customProgramCacheKey=()=>previousKey+'-lane-reflection'
    material.onBeforeCompile=(shader,render)=>{
      compile(shader,render)
      Object.assign(shader.uniforms,{
        impactSweep:{value:sweep},
        lightBanks:{value:banks},
        tension,
        mirrorImage:{value:target.texture},drawingSize:{value:size},oilTrack:{value:track},pitchLine:{value:path},
      })
      shader.vertexShader='varying vec3 boardPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 boardVertex=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          boardVertex=instanceMatrix*boardVertex;
        #endif
        boardPosition=(modelMatrix*boardVertex).xyz;
      `)
      shader.fragmentShader=`
        varying vec3 boardPosition;
        uniform sampler2D mirrorImage;
        uniform vec2 drawingSize;
        uniform vec3 oilTrack;
        uniform vec2 pitchLine;
        uniform vec2 impactSweep;
        uniform vec4 lightBanks[6];
        uniform float tension;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 uvMirror=gl_FragCoord.xy/drawingSize;
        float crossGrain=boardPosition.x;
        float fibre=sin(crossGrain*196.+sin(boardPosition.z*3.5))*exp(-fwidth(crossGrain)*80.);
        vec2 spread=vec2(.00065,.0034)*(1.+fibre*.26);
        vec4 gleam=texture2D(mirrorImage,uvMirror)*.40
          +texture2D(mirrorImage,uvMirror+spread)*.23
          +texture2D(mirrorImage,uvMirror-spread)*.23
          +texture2D(mirrorImage,uvMirror+spread*2.4)*.07
          +texture2D(mirrorImage,uvMirror-spread*2.4)*.07;
        float glancing=1.-abs(normalize(cameraPosition-boardPosition).y);
        float reflection=.22+.42*glancing;
        outgoingLight=outgoingLight*(1.-reflection*gleam.a)+reflection*gleam.rgb;
        // Oil displaced at the edges of the ball's track catches the lamp banks.
        float travel=oilTrack.y-boardPosition.z;
        float progress=clamp((boardPosition.z+14.)/14.,0.,1.16);
        float skid=abs(crossGrain-progress*(pitchLine.x+pitchLine.y*progress));
        float wet=oilTrack.z*smoothstep(.0,.36,travel)*(1.-smoothstep(1.,8.,travel))*smoothstep(-14.,-13.,boardPosition.z);
        float rail=1.-smoothstep(.0,.045,abs(skid-.13));
        outgoingLight+=wet*(.64+.17*fibre)*rail*vec3(.42,.31,.16);
        outgoingLight*=1.-wet*.18*(1.-smoothstep(.1,.16,skid));
        // Stretch lamp reflections along the grain. Feather away from
        // the specular direction instead of bleaching the plate decals.
        vec3 ray=reflect(normalize(boardPosition-cameraPosition),vec3(0.,1.,0.));
        float polish=0.;
        for(int i=0;i<6;i++){
          vec3 lamp=normalize(lightBanks[i].xyz-boardPosition);
          vec3 diff=(lamp-ray)*vec3(6.,1.65,2.);
          polish+=lightBanks[i].w*exp(-dot(diff,diff));
        }
        float lacquer=.72+.19*fibre+.09*sin(boardPosition.z*86.+fibre);
        float clearLane=1.-smoothstep(-5.6,-2.9,boardPosition.z);
        outgoingLight+=vec3(.36,.34,.28)*polish*lacquer*(1.-.63*gleam.a)*clearLane;
        outgoingLight*=1.+.14*tension*clearLane;
        float rake=abs(boardPosition.z+impactSweep.y+.26*crossGrain);
        outgoingLight+=impactSweep.x*vec3(1.,.72,.32)*exp(-rake*.78)*(.64+.22*fibre);
        #include <opaque_fragment>
      `)
    }
  }
  return {
    draw(f:Frame,camera:T.Camera){
      renderer.getDrawingBufferSize(size)
      const scale=Math.min(.5,768/Math.max(size.x,size.y))
      target.setSize(Math.max(1,Math.round(size.x*scale)),Math.max(1,Math.round(size.y*scale)))
      if(!f.tick)track.set(0,-16,0)
      else if(!f.base && !f.play && f.ballVel && f.ballVel.z>0 && f.ball.z<2 && f.ball.z>-14){
        const u=(f.ball.z+14)/14
        const slope=14*f.ballVel.x/f.ballVel.z
        const curve=(slope-f.ball.x/u)/u
        path.set(slope-2*curve*u,curve)
        track.set(f.ball.x,f.ball.z,1)
      }else track.z=0
      ball.updateWorldMatrix(true,false)
      reflectedBall.matrix.multiplyMatrices(invert,ball.matrixWorld)
      reflectedBall.matrix.elements[13]+=.018
      reflectedBall.matrixWorldNeedsUpdate=true
      reflectedBall.visible=f.ball.y<3
      ballGlass.map=ball.material.map
      const alpha=renderer.getClearAlpha()
      renderer.getClearColor(neutral)
      renderer.setClearColor(0,0)
      renderer.setRenderTarget(target)
      renderer.render(mirror,camera)
      renderer.setRenderTarget(null)
      renderer.setClearColor(neutral,alpha)
    },
    dispose(){
      reflectedPins.dispose()
      pinGlass.dispose()
      ballGlass.dispose()
      target.dispose()
    }
  }
}
