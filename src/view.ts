import * as T from 'three'
import { center,CONTACT,type Base,type BoardState,type Frame,type Inning,type Park,type PitchPreview } from './contracts'
import { sampleLaneCurve } from './swipe'
import { createPark } from './park'
import { overhead } from './overhead'

export function createView(host:HTMLElement){
  const canvas=document.createElement('canvas')
  host.append(canvas)
  const low = matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency<=4
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false})
  if(!gl) return {...overhead(canvas),setPlayMode(){},setDeadFans(){},setPitchPreview(){}}
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
  renderer.shadowMap.enabled=!low
  renderer.shadowMap.type=T.PCFShadowMap
  const park:Park=createPark(low)
  let pitching=false,previewing=false
  // Older parks have a bare maple lane. Defer to the park once it owns these graphics.
  const guide=park.setPitchPreview?null:laneGuide(park.scene)
  const camera=new T.PerspectiveCamera(53,1,.12,170)
  const focus=new T.Vector3(),target=new T.Vector3(),position=new T.Vector3()
  let scale=Math.min(low?1.25:1.5,devicePixelRatio),slow=0,baseFov=53,lastW=0,lastH=0
  function resize(){
    const w=host.clientWidth,h=host.clientHeight
    if(!w||!h)return
    lastW=w;lastH=h
    camera.aspect=w/h
    baseFov=camera.aspect<.85?62:camera.aspect>1.9?60:53
    camera.fov=baseFov
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(scale,Math.sqrt(2300000/(w*h))))
    renderer.setSize(w,h,false)
  }
  resize()
  window.addEventListener('resize',resize)
  let impact=-100, travel=false, lastTick=-1, aftermath=0, fovKick=0
  // Lens push-in from the power lock until the bat meets the ball.
  let loaded=false, push=0
  let returnTick=Infinity, lane:Base=2, loft=false, closeUp=0, framing=0, orbit=0
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const offset=new T.Vector3()
  return {
    setPlayMode(mode:'bat'|'pitch'){
      pitching=mode==='pitch'
      park.setPlayMode?.(mode)
    },
    setPitchPreview(preview:PitchPreview|null){
      previewing=!!preview
      park.setPitchPreview?.(preview)
      guide?.preview(preview)
    },
    setDeadFans(seats:ReadonlySet<number>){
      park.setDeadFans?.(seats)
    },
    setInning(inning:Inning){
      park.setInning?.(inning)
    },
    setBoard(board:BoardState){
      park.setBoard?.(board)
    },
    update(f:Frame){
      if(f.tick===0){travel=false;impact=-100;lastTick=-1;aftermath=0;returnTick=Infinity;fovKick=0;closeUp=0;loft=false;loaded=false}
      if(f.powerLocked!==undefined && !reduced)loaded=true
      const contact=f.events.find(e=>e.kind==='contact')
      if(contact){
        travel=true;impact=f.tick
        orbit=0
        const v=f.ballVel
        loft=!!v && v.y>5
        // Lock the initial line of sight. Nearest rack changes halfway to second.
        lane=!v||Math.abs(v.x)<Math.abs(v.z)*.42?2:v.x>0?1:3
        if(!reduced)fovKick=1.4+4*(contact.power??.7)*(contact.quality??.5)**2
      }
      if(f.events.some(e=>e.kind==='rack'))impact=f.tick
      if(f.events.some(e=>e.kind==='return'))returnTick=f.tick
      if(!reduced && f.base && f.tick>=returnTick && !f.play){
        let nearest=Infinity,count=0
        for(const p of f.pins)if(p.base===f.base && !p.down){
          nearest=Math.min(nearest,Math.hypot(f.ball.x-p.pos.x,f.ball.z-p.pos.z))
          count++
        }
        // Latch through impact so the lens doesn't pump when the pin drops.
        if(count<=2)closeUp=Math.max(closeUp,1-T.MathUtils.smoothstep(nearest,.65,3))
      }
      park.update(f)
    },
    draw(f:Frame,dt:number){
      if(host.clientWidth!==lastW || host.clientHeight!==lastH)resize()
      const narrow=camera.aspect<.85
      const behind=pitching && (previewing || (!travel && f.play?.result!=='death'))
      guide?.update(f,!pitching && !travel && !f.play)
      // Frame the runner and the return until the rack fills the screen.
      target.set(0,.4,narrow?-6.8:-4.2)
      position.set(0,narrow?11.4:8.9,narrow?12.6:9.6)
      if(behind){
        position.set(0,3.8,-19.2)
        target.set(0,.9,-1.5)
      }else if(f.play?.result==='death'){
        position.set(-3.2,3.4,5.2)
        target.set(-.4,.4,-.5)
      }
      if(travel && !behind){
        const b=f.ball
        const rack=center(f.base??lane)
        if(!f.base && (loft || f.play?.result==='homer')){
          // Lead by roughly one smoothing interval. Follow the arc before the fence ruling.
          const v=f.ballVel,lead=f.play?.055:.15
          target.set(b.x+(v?.x??0)*lead,Math.max(1,b.y+(v?.y??0)*lead),b.z+(v?.z??0)*lead)
          const rise=T.MathUtils.smoothstep(b.y,1,9)
          const stands=f.play?.result==='homer'?T.MathUtils.smoothstep(aftermath,0,.55):0
          offset.set(-target.x/38,.78-.42*rise+stands,1).normalize().multiplyScalar(14+rise*2-7*stands)
          position.copy(target).add(offset)
        } else {
          // Keep the rack in frame if a missed return rolls out into the field.
          const distance=Math.hypot(b.x-rack.x,b.z-rack.z)
          const finish=Boolean(f.play) || f.tick-returnTick>115
          const windup=Boolean(f.windup) && !f.play
          const slide=f.dive?1:0
          const approach=1-T.MathUtils.smoothstep((f.arrivalTick??Infinity)-f.tick,15,100)
          const reach=narrow?1.5:3.5
          const weight=!f.base ? .26 : finish||slide ? 1 : 1-Math.min(windup?.32:.28,reach/Math.max(.1,distance))
          target.set(T.MathUtils.lerp(b.x,rack.x,weight),.55,T.MathUtils.lerp(b.z,rack.z,weight))
          if(f.base){
            const len=Math.hypot(rack.x,rack.z)||1
            const lead=.55*approach+.55*slide
            target.x-=rack.x/len*lead
            target.z-=rack.z/len*lead
          }
          if(!f.base && Math.hypot(b.x,b.z)>23)target.set(b.x,Math.max(1,b.y),b.z)
          const gap=finish||slide?1:Math.min(10,distance)
          const zoom=f.base?(narrow?9.2:6.1)+gap*.52-closeUp*(narrow?.8:1.05):10
          // Turn side-on as the runner reaches the bag. Keep the last pins above the slide.
          const turn=reduced?0:.22*approach+.78*slide
          // Stay on the infield side of both foul lines to clear the gutter walls.
          const side=f.base===3?-1:1
          offset.set(rack.x/24+side*turn,-.83+.31*turn,-1+.52*turn).normalize().multiplyScalar(-zoom*1.32)
          position.copy(target).add(offset)
        }
        // Arc around the play instead of flying straight through the focus point.
        if(pitching && orbit<1){
          orbit=Math.min(1,orbit+dt*1.85)
          const angle=(1-T.MathUtils.smoothstep(orbit,0,1))*Math.PI*(lane===3?1:-1)
          position.sub(target).applyAxisAngle(T.Object3D.DEFAULT_UP,angle).add(target)
        }
      }
      const speed=f.dive?12:loft||closeUp?10:8
      const k=lastTick<0 || behind || (!travel && !f.play) ? 1 : 1-Math.exp(-Math.min(dt,.08)*speed)
      focus.lerp(target,k)
      camera.position.lerp(position,k)
      camera.lookAt(focus)
      // Leave room below the action for the portrait result card.
      const lift=narrow && f.play && travel && !behind ? .115
        :camera.aspect>1.9 && !travel && !f.play && !pitching ? .05 : 0
      if(framing!==lift){
        framing=T.MathUtils.lerp(framing,lift,k)
        if(Math.abs(framing-lift)<.001)framing=lift
        if(framing)camera.setViewOffset(camera.aspect,1,0,framing,camera.aspect,1)
        else camera.clearViewOffset()
      }
      const lean=loaded && !travel && !f.play && !pitching ? 1 : 0
      push+=(lean-push)*(1-Math.exp(-Math.min(dt,.08)*(lean?7:13)))
      if(Math.abs(push-lean)<.004)push=lean
      fovKick=fovKick>.02?fovKick*Math.exp(-Math.min(dt,.08)*11):0
      const fov=baseFov+fovKick-push*2.6
      if(camera.fov!==fov){
        camera.fov=fov
        camera.updateProjectionMatrix()
      }
      if(!reduced && f.tick-impact<14)camera.rotateZ(Math.sin(f.tick-impact)*.012*(1-(f.tick-impact)/14))
      lastTick=f.tick
      if(dt>.032 && dt<.25)slow++;else slow=Math.max(0,slow-1)
      if(slow>22 && scale>.71){scale=Math.max(.7,scale*.78);resize();slow=0}
      if(f.play)park.aftermath(f,aftermath+=dt)
      renderer.render(park.scene,camera)
    }
  }
}

function laneGuide(scene:T.Scene){
  const stripes=new T.Group()
  scene.add(stripes)
  const band=new T.PlaneGeometry(2.24,.54).rotateX(-Math.PI/2)
  const bands=[0x55cef2,0x89edb0,0xff9670].map((color,i)=>{
    const mesh=new T.Mesh(band,new T.MeshBasicMaterial({color,transparent:true}))
    mesh.position.set(0,.025,(i-1)*1.4)
    stripes.add(mesh)
    return mesh
  })
  const arrow=new T.ConeGeometry(.115,.48,3).rotateX(Math.PI/2)
  const gold=new T.MeshBasicMaterial({color:0xffdb41})
  for(let i=-3;i<=3;i++){
    const mark=new T.Mesh(arrow,gold)
    mark.position.set(i*.31,.04,-5.05-Math.abs(i)*.12)
    stripes.add(mark)
  }
  const path=new T.InstancedMesh(new T.SphereGeometry(.085,8,6),new T.MeshBasicMaterial({color:0x5bffed}),19)
  const tip=new T.Mesh(new T.ConeGeometry(.27,.65,3),path.material)
  scene.add(path,tip)
  path.visible=tip.visible=false
  return {
    update(f:Frame,show:boolean){
      stripes.visible=show
      if(!show)return
      gold.color.setHex(Math.abs(f.tick-115)<14?0xffffff:0xffba20)
      bands.forEach((mesh,i)=>mesh.material.opacity=Math.abs(f.tick+1-CONTACT-(i-1)*18)<=6?1:.52)
    },
    preview(p:PitchPreview|null){
      path.visible=tip.visible=!!p
      if(!p)return
      const points=sampleLaneCurve(p,18)
      const matrix=new T.Matrix4()
      points.forEach(({x,z},i)=>path.setMatrixAt(i,matrix.makeTranslation(x,.13,z)))
      path.instanceMatrix.needsUpdate=true
      path.computeBoundingSphere()
      tip.position.set(points[18].x,.14,0)
      tip.rotation.set(Math.PI/2,0,0)
    }
  }
}
