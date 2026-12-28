import * as T from 'three'
import { BASES,center,CONTACT,type BoardState,type Frame,type Inning } from './contracts'
import { createPark } from './park'
import { overhead } from './overhead'

export function createView(host:HTMLElement){
  const canvas=document.createElement('canvas')
  host.append(canvas)
  const low = matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency<=4
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false})
  if(!gl) return overhead(canvas)
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
  renderer.shadowMap.enabled=!low
  renderer.shadowMap.type=T.PCFShadowMap
  const park=createPark(low)
  const camera=new T.PerspectiveCamera(53,1,.12,170)
  const focus=new T.Vector3(),target=new T.Vector3(),position=new T.Vector3()
  let scale=Math.min(low?1.25:1.5,devicePixelRatio),slow=0,baseFov=53
  function resize(){
    const w=host.clientWidth,h=host.clientHeight
    camera.aspect=w/h
    baseFov=camera.aspect<.85?62:53
    camera.fov=baseFov
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(scale,Math.sqrt(2300000/(w*h))))
    renderer.setSize(w,h,false)
  }
  resize()
  window.addEventListener('resize',resize)
  let impact=-100, travel=false, lastTick=-1, aftermath=0, fovKick=0
  let returnTick=Infinity
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const offset=new T.Vector3()
  return {
    setInning(inning:Inning){
      park.setInning?.(inning)
    },
    setBoard(board:BoardState){
      park.setBoard?.(board)
    },
    update(f:Frame){
      if(f.tick===0){travel=false;impact=-100;lastTick=-1;aftermath=0;returnTick=Infinity;fovKick=0}
      const contact=f.events.find(e=>e.kind==='contact')
      if(contact){
        travel=true;impact=f.tick
        if(!reduced)fovKick=Math.min(4.2,1.6+2.6*(contact.power??.7)*(.45+.55*(contact.quality??.5)))
      }
      if(f.events.some(e=>e.kind==='rack'))impact=f.tick
      if(f.events.some(e=>e.kind==='return'))returnTick=f.tick
      park.update(f)
    },
    draw(f:Frame,dt:number){
      const narrow=camera.aspect<.85
      // Frame the runner and the return until the rack fills the screen.
      target.set(0,.5,narrow?-8:-5.15)
      position.set(0,narrow?11:8.4,narrow?12:9)
      if(f.play?.result==='death'){
        position.set(-1.6,2.25,2.9)
        target.set(-1.32,0,1.12)
      }
      if(travel && f.tick>=CONTACT-30){
        const b=f.ball
        const rack=f.base?center(f.base):center(BASES.reduce((a,n)=>{
          const da=center(a),db=center(n)
          return Math.hypot(b.x-da.x,b.z-da.z)<Math.hypot(b.x-db.x,b.z-db.z)?a:n
        }))
        if(f.play?.result==='homer'){
          // Track the homer ball soaring over the fence into the bleachers.
          target.set(b.x,Math.max(2.2,Math.min(11,b.y)),b.z)
          offset.set(b.x/38,-.48,-1).normalize().multiplyScalar(-15.5)
          position.copy(target).add(offset)
        } else {
          // Keep the rack in frame if a missed return rolls out into the field.
          const distance=Math.hypot(b.x-rack.x,b.z-rack.z)
          const finish=Boolean(f.play) || f.tick-returnTick>115
          const windup=Boolean(f.windup) && !f.play
          const diving=Boolean(f.dive)
          const nearFinish=!f.play && f.arrivalTick!==undefined && f.arrivalTick-f.tick<95
          const weight=!f.base ? .26 : finish||diving ? 1 : windup ? .72 : 1-Math.min(.26,(narrow?1.3:3.5)/Math.max(.1,distance))
          target.set(T.MathUtils.lerp(b.x,rack.x,weight),.55,T.MathUtils.lerp(b.z,rack.z,weight))
          // Subtle lead toward the base bag during the final moments or head-first dive.
          if(f.base && (nearFinish || diving)){
            const len=Math.hypot(rack.x,rack.z)||1
            const lead=diving?1.05:.55
            target.x-=rack.x/len*lead
            target.z-=rack.z/len*lead
          }
          if(!f.base && Math.hypot(b.x,b.z)>23)target.set(b.x,Math.max(1,b.y),b.z)
          const gap=finish||diving?1:Math.min(10,distance)
          const zoom=f.base?(narrow?9.2:diving?5.6:6.1)+(windup?Math.min(7,distance)*.55:gap*.52):10
          offset.set(rack.x/24,diving?-.72:-.83,-1).normalize().multiplyScalar(-zoom*1.32)
          position.copy(target).add(offset)
        }
      }
      const k=lastTick<0 || (!travel && !f.play) ? 1 : 1-Math.exp(-Math.min(dt,.08)*8)
      focus.lerp(target,k)
      camera.position.lerp(position,k)
      camera.lookAt(focus)
      if(fovKick>.02){
        fovKick*=Math.exp(-Math.min(dt,.08)*11)
        camera.fov=baseFov+fovKick
        camera.updateProjectionMatrix()
      }else if(camera.fov!==baseFov){
        camera.fov=baseFov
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
