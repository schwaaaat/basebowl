import * as T from 'three'
import {maplePass} from './maple'
import {liveResin} from './shade/resin'
import {broadcast} from './shade/broadcast'
import {nightSky} from './shade/air'
import {comet} from './shade/comet'
import {strike, closeRace} from './impact'
import { center,CONTACT,type AimShot,type BallWeight,type Base,type BoardState,type Frame,type Inning,type Park,type PitcherLook,type PitchPreview,type Stakes } from './contracts'
import { sampleLaneCurve } from './swipe'
import { createPark } from './park'
import { followPlay, overhead } from './overhead'
import { aimStage } from './aimStage'

export function createView(host:HTMLElement){
  const canvas=document.createElement('canvas')
  host.append(canvas)
  const low = matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency<=4
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false})
  if(!gl) return overhead(canvas)
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
  renderer.shadowMap.enabled=!low
  renderer.shadowMap.type=T.PCFShadowMap
  const park:Park=createPark(low)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const resin=low?undefined:liveResin(park.scene,reduced)
  let previewWeight:BallWeight|undefined,boardWeight:BallWeight=12
  const grade=low?undefined:broadcast(renderer,park.scene,reduced)
  const maple=resin && grade && maplePass(renderer,park.scene,resin.banks,grade.sweep,grade.tension)
  const tail=low?undefined:comet(park.scene,reduced)
  const sky=resin && tail && nightSky(park.scene,resin.volume,tail.color)
  const stage=aimStage(renderer,park.scene,reduced)
  let aim:AimShot|null=null,primed=false
  let seconds=0
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return
    window.removeEventListener('resize',resize)
    maple?.dispose()
    resin?.dispose()
    grade?.dispose()
    tail?.dispose()
    stage.dispose()
    park.dispose()
    renderer.dispose()
  })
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
    baseFov=camera.aspect<.85?62:53
    camera.fov=baseFov
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(scale,Math.sqrt(2300000/(w*h))))
    renderer.setSize(w,h,false)
  }
  resize()
  window.addEventListener('resize',resize)
  const follow=followPlay()
  let lastTick=-1,aftermath=0,fovKick=0,push=0,framing=0
  let lane:Base=2,loft=false
  const offset=new T.Vector3()
  let force=0, direction=0, reviewAngle=false, jolt=0, sprintFov=0
  const recoil=new T.Vector3()
  let downTick=-1,downAge=1
  return {
    setStakes(stakes:Stakes){
      park.setStakes?.(stakes)
      grade?.stakes(stakes)
    },
    setPitcher(look:PitcherLook){
      park.setPitcher?.(look)
    },
    /** While there is a throw to line up, or one on its way, there is nothing else to look at. */
    setAim(shot:AimShot|null){
      if(!shot && !aim)return
      aim=shot
      park.setAim?.(shot)
      // Come back to the diamond in one cut.
      if(!shot)lastTick=-1
    },
    /** The grass under a point on the screen, while the player is lining up a throw. */
    ground(x:number,y:number){
      const box=canvas.getBoundingClientRect()
      return stage.ground((x-box.left)/box.width*2-1,1-(y-box.top)/box.height*2)
    },
    setDelivery(windup:number|null){
      park.setDelivery?.(windup)
    },
    setPlayMode(mode:'bat'|'pitch'){
      pitching=mode==='pitch'
      park.setPlayMode?.(mode)
    },
    setPitchPreview(preview:PitchPreview|null){
      previewWeight=preview?.weight
      previewing=!!preview
      park.setPitchPreview?.(preview)
      guide?.preview(preview)
    },
    setDeadFans(seats:ReadonlySet<number>){
      park.setDeadFans?.(seats)
    },
    setBrokenLights(lights:ReadonlySet<number>){
      resin?.lights(lights)
      park.setBrokenLights?.(lights)
    },
    setInning(inning:Inning){
      park.setInning?.(inning)
    },
    setBoard(board:BoardState){
      boardWeight=board.weight??12
      park.setBoard?.(board)
    },
    update(f:Frame){
      follow.update(f)
      grade?.update(f)
      if(!f.tick){downTick=-1;downAge=1}
      if(f.pitcherDown && f.pitcherDown.tick!==downTick){
        downTick=f.pitcherDown.tick
        downAge=0
      }
      if(f.tick===0){force=0;jolt=0;sprintFov=0;lastTick=-1;aftermath=fovKick=push=0;loft=false}
      const contact=f.events.find(e=>e.kind==='contact')
      if(contact){
        const v=f.ballVel
        loft=!!v && v.y>5
        // Lock the initial line of sight. Nearest rack changes halfway to second.
        lane=!v||Math.abs(v.x)<Math.abs(v.z)*.42?2:v.x>0?1:3
        if(!reduced){
          force=strike(contact).force*(contact.cleanExit?1.25:1)
          direction=(v?.x??0)/Math.max(1,Math.hypot(v?.x??0,v?.z??0))
          fovKick=contact.cleanExit?-5.4:-force*3.8
        }
      }
      if(!reduced){
        for(const e of f.events){
          if(e.kind==='fielderHit'){jolt=1;fovKick=-3.6}
          else if(e.kind==='corpseHit'){jolt=Math.max(jolt,.6);fovKick=Math.min(fovKick,-1.8)}
          else if(e.kind==='lightHit'){jolt=1.25;fovKick=-4.8}
        }
      }
      // During the close-up, pose only the visible actors once per display frame.
      if(!aim)park.update(f)
    },
    draw(f:Frame,dt:number,review=false){
      if(host.clientWidth!==lastW || host.clientHeight!==lastH)resize()
      if(aim && !review){
        canvas.style.filter=''
        park.setAim?.(aim,f)
        stage.draw(f,aim,dt,camera.aspect)
        return
      }
      if(pitching && !primed){
        primed=true
        stage.prime()
      }
      const narrow=camera.aspect<.85
      const travel=f.tick>follow.contactTick
      const behind=pitching && (previewing || (!travel && f.play?.result!=='death'))
      guide?.update(f,!pitching && !travel && !f.play)
      // Clear the outer-edge 1B tab from Bail on tall phones. Keep the
      // plate still through contact and the game's built-in hit stop.
      const bias=narrow?Math.max(0,Math.min(.85,(.55-camera.aspect)*4)):0
      target.set(bias,.4,narrow?-6.3:-3.9)
      position.set(bias,narrow?10.6:9,narrow?11.4:9.6)
      // Ground-level establishing shot. Reach the normal batting camera
      // before the first warning or timing input and hold it steady.
      if(!reduced && !behind && !travel && f.tick<44){
        const rise=T.MathUtils.smootherstep(f.tick,0,44)
        const lowX=narrow?-3.35:-2.36
        position.lerpVectors(offset.set(lowX,2.52,narrow?8.1:6.1),position,rise)
        target.lerpVectors(offset.set(.35,.91,-7.5),target,rise)
      }
      if(behind){
        position.set(0,3.8,-21.2)
        target.set(0,.9,-1.5)
      }else if(f.play?.result==='death'){
        position.set(-3.2,3.4,5.2)
        target.set(-.4,.4,-.5)
      }
      if(travel && !behind){
        const b=f.ball
        // On wide screens look across the diamond from the foul line.
        // Phones need the distance between runner and rack along the long axis.
        // On the long run to third, move to the foul side before the runner
        // arrives so their overhead marker doesn't mask the last pin.
        const thirdSide=narrow && !reduced && lane===3
        const approach=thirdSide?1-T.MathUtils.smoothstep((f.arrivalTick??Infinity)-f.tick,180,520):0
        let yaw=-.18
        if(lane===1)yaw=narrow?-.26:.34
        if(lane===3)yaw=thirdSide?T.MathUtils.lerp(.45,-.27,approach):-.16
        if(!f.base && (loft || f.play?.result==='homer')){
          if(f.cleanExit){
            // Clean out-of-the-park moonshot: low dramatic hero angle looking up over
            // the centerfield scoreboard & floodlights as the blazing ball leaves the stadium.
            if(f.lightHit){
              const lp=f.lightHit.pos
              const since=((f.coastTick??f.tick)-f.lightHit.tick)/120
              const linger=T.MathUtils.smoothstep(since,0,.35)
              const v=f.ballVel,lead=.08
              target.set(
                T.MathUtils.lerp(b.x+(v?.x??0)*lead,lp.x,linger),
                T.MathUtils.lerp(Math.max(4,b.y+(v?.y??0)*lead),lp.y-2.5,linger),
                T.MathUtils.lerp(b.z+(v?.z??0)*lead,lp.z,linger),
              )
              position.set(lp.x*.18,7.2,-6.5)
            } else {
              const v=f.ballVel,lead=.08
              target.set(b.x+(v?.x??0)*lead,Math.max(4,b.y+(v?.y??0)*lead),b.z+(v?.z??0)*lead)
              const soar=T.MathUtils.smoothstep(Math.hypot(b.x,b.z),12,56)
              position.set(T.MathUtils.lerp(-2.4,b.x*.16,soar),T.MathUtils.lerp(4.2,6.6,soar),T.MathUtils.lerp(6.8,-4.5,soar))
              // See the side of the arc instead of looking up its tail.
              if(!reduced && !low){
                const side=T.MathUtils.smoothstep(Math.hypot(b.x,b.z),10,42)
                // Keep above the dugout roofs on either foul line.
                position.x-=Math.sign(b.x||1)*side*15
                position.y-=side*1.5
                position.z-=side*5
              }
            }
          } else {
            // Lead by roughly one smoothing interval. Follow the arc before the fence ruling.
            const v=f.ballVel,lead=f.play?.055:.15
            target.set(b.x+(v?.x??0)*lead,Math.max(1,b.y+(v?.y??0)*lead),b.z+(v?.z??0)*lead)
            const rise=T.MathUtils.smoothstep(b.y,1,9)
            const stands=f.play?.result==='homer'?T.MathUtils.smoothstep(aftermath,0,.55):0
            // Stay tight on each bounce, then reveal the trail across the rows.
            const lastHit=f.fanHits?.at(-1)
            const reveal=lastHit && !reduced && v && Math.hypot(v.x,v.y,v.z)<.85
              ? T.MathUtils.smoothstep((f.coastTick??f.tick)-lastHit.tick,65,225) : 0
            offset.set(-target.x/38,.78-.42*rise+stands,1).normalize()
              .multiplyScalar(14+rise*2-(narrow?7.6:9)*stands+reveal*(narrow?3:2.4))
            position.copy(target).add(offset)
          }
        } else if(f.base){
          const tight=review || (!reduced && !narrow && closeRace(f))
          if(review)yaw=lane===1?-.66:lane===3?.44:.59
          const box=follow.race(f,yaw)
          const tilt=review?(narrow?.71:.44):narrow?.88+.06*approach:tight?.56:.76
          const sin=Math.sin(tilt),cos=Math.cos(tilt)
          // Fit the near edge too. Reserve the top of a phone for the live
          // leave/race card and enough depth for a head-first finish.
          const span=Math.max((box.width+.5)/camera.aspect,(box.depth*sin+1.8)/(narrow?.62:review?.91:.78))
          const range=span/(2*Math.tan(baseFov*Math.PI/360))+box.depth*cos*.38
          target.set(box.x,.65,box.z)
          offset.set(Math.sin(yaw)*cos,sin,Math.cos(yaw)*cos)
          position.copy(target).addScaledVector(offset,range)
        } else {
          // Lead by the response time of the camera. Ease out of the lead
          // as the rolling ball reaches the pins, even on a miss.
          const v=f.ballVel
          const c=center(lane)
          const lead=f.play?0:.104*T.MathUtils.smoothstep(Math.hypot(b.x-c.x,b.z-c.z),2,8)
          target.set(b.x+(v?.x??0)*lead,Math.max(.6,b.y),b.z+(v?.z??0)*lead)
          const tilt=.7
          offset.set(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt))
          position.copy(target).addScaledVector(offset,Math.max(11,5.7/camera.aspect))
        }
      }
      const beat=1-T.MathUtils.smoothstep(downAge,.09,.58)
      const drain=beat*(f.pitcherDown?.fatal?.87:.58)
      downAge+=dt
      // A small pull back buys space for the fallen pitcher. Limit the
      // glance to half a metre and release it before framing a rack.
      const glance=!reduced && !review && !f.base ? beat : 0
      if(glance && f.pitcherDown){
        offset.copy(f.pitcherDown.pos).sub(target).clampLength(0,.5)
        target.addScaledVector(offset,glance)
      }
      // Pitch mode cuts across the diamond on the hit, avoiding a 180-degree
      // orbit through the action. Otherwise keep the optical axis continuous.
      const cut=reviewAngle!==review || pitching && travel && lastTick<=follow.contactTick
      reviewAngle=review
      const speed=f.cleanExit?6.5:f.base?8.5:loft?9.5:11.5
      const k=lastTick<0 || cut || behind || (!travel && !f.play) ? 1 : 1-Math.exp(-Math.min(dt,.08)*speed)
      // Bounded, one-way kick opposite the hit. Remove the previous offset
      // before following so camera motion never accumulates across frames.
      camera.position.sub(recoil)
      recoil.set(0,0,0)
      focus.lerp(target,k)
      camera.position.lerp(position,k)
      if(force && !review && !f.play){
        const t=(f.tick-follow.contactTick)/120
        if(t>=0 && t<.24){
          const impulse=force*Math.exp(-t*15)
          recoil.set(-direction*.48,.19,.38).multiplyScalar(impulse)
          camera.position.add(recoil)
        }else force=0
      }
      if(jolt>.01 && !review){
        jolt*=Math.exp(-Math.min(dt,.08)*16)
        recoil.x+=Math.sin(f.tick*1.9)*.22*jolt
        recoil.y+=.14*jolt
        camera.position.add(recoil)
      }else jolt=0
      camera.lookAt(focus)
      // On short phones the two fixed score rows and live card can occupy
      // nearly half the viewport. A homer stays between the TV and verdict.
      const topCard=lastW<900 && lastH>550
      const resultLift=narrow && f.base ? (f.base===1 ? .085 : .048) : 0
      const lift=behind ? (lastH<550?.155:.09)
        :f.play && travel ? resultLift
        :f.base && topCard ? -T.MathUtils.clamp(148/lastH-.075,.09,.19)
        :camera.aspect>1.9 && !travel && !f.play && !pitching ? .067 : 0
      // View offsets store the full viewport dimensions, including on resize.
      if(framing!==lift || camera.view?.enabled && camera.view.fullWidth!==camera.aspect){
        framing=T.MathUtils.lerp(framing,lift,k)
        if(Math.abs(framing-lift)<.001)framing=lift
        if(framing)camera.setViewOffset(camera.aspect,1,0,framing,camera.aspect,1)
        else camera.clearViewOffset()
      }
      const lean=!reduced && f.powerLocked!==undefined && !travel && !f.play && !pitching ? 1 : 0
      push+=(lean-push)*(1-Math.exp(-Math.min(dt,.08)*(lean?7:13)))
      if(Math.abs(push-lean)<.004)push=lean
      const sprinting=!reduced && !review && f.dashTick!==undefined && !f.play && !f.dive && f.tick-f.dashTick<84 ? 1 : 0
      sprintFov+=(sprinting-sprintFov)*(1-Math.exp(-Math.min(dt,.08)*(sprinting?12:5)))
      if(Math.abs(sprintFov-sprinting)<.004)sprintFov=sprinting
      fovKick=Math.abs(fovKick)>.02?fovKick*Math.exp(-Math.min(dt,.08)*11):0
      const fov=baseFov+fovKick-push*2.6+sprintFov*3.8+glance*2.2
      if(camera.fov!==fov){
        camera.fov=fov
        camera.updateProjectionMatrix()
      }
      lastTick=f.tick
      if(dt>.021 && dt<.1)slow+=2
      else slow=Math.max(0,slow-1)
      if(slow>24 && scale>.71){scale=Math.max(.7,scale*.82);resize();slow=0}
      if(f.play)park.aftermath(f,aftermath+=dt)
      const weight=previewWeight??f.weight??boardWeight
      resin?.draw(f,weight)
      tail?.draw(f,camera,weight,loft && travel)
      if(!reduced)seconds+=dt
      sky?.draw(seconds,f,camera)
      maple?.draw(f,camera)
      if(grade)grade.draw(camera,dt,drain)
      else {
        canvas.style.filter=drain?`grayscale(${drain})`:''
        renderer.render(park.scene,camera)
      }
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
