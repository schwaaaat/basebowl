import * as T from 'three'
import { center,CONTACT,FENCE,type Base,type BoardState,type Frame,type Inning } from './contracts'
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
  let returnTick=Infinity, lane:Base=2, loft=false, closeUp=0, framing=0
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
      if(f.tick===0){travel=false;impact=-100;lastTick=-1;aftermath=0;returnTick=Infinity;fovKick=0;closeUp=0;loft=false}
      const contact=f.events.find(e=>e.kind==='contact')
      if(contact){
        travel=true;impact=f.tick
        const v=f.ballVel
        loft=!!v && v.y>5
        // Lock the initial line of sight. Nearest rack changes halfway to second.
        lane=!v||Math.abs(v.x)<Math.abs(v.z)*.42?2:v.x>0?1:3
        if(!reduced)fovKick=Math.min(4.2,1.6+2.6*(contact.power??.7)*(.45+.55*(contact.quality??.5)))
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
        const rack=center(f.base??lane)
        if(!f.base && (loft || f.play?.result==='homer')){
          // Lead by roughly one smoothing interval. Follow the arc before the fence ruling.
          const v=f.ballVel,lead=f.play?.09:.15
          target.set(b.x+(v?.x??0)*lead,Math.max(1,b.y+(v?.y??0)*lead),b.z+(v?.z??0)*lead)
          // The physics ball can coast through the stands. Hold the shot at the fence.
          const range=Math.hypot(target.x,target.z)
          if(range>FENCE+2){
            target.x*=(FENCE+2)/range
            target.z*=(FENCE+2)/range
            target.y=Math.max(4,target.y)
          }
          const rise=T.MathUtils.smoothstep(b.y,1,9)
          offset.set(-target.x/38,.78-.42*rise,1).normalize().multiplyScalar(14+rise*2)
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
      }
      const speed=f.dive?12:loft||closeUp?10:8
      const k=lastTick<0 || (!travel && !f.play) ? 1 : 1-Math.exp(-Math.min(dt,.08)*speed)
      focus.lerp(target,k)
      camera.position.lerp(position,k)
      camera.lookAt(focus)
      // Leave room below the action for the portrait result card.
      const lift=narrow && f.play && travel?.115:0
      if(framing!==lift){
        framing=T.MathUtils.lerp(framing,lift,k)
        if(Math.abs(framing-lift)<.001)framing=lift
        if(framing)camera.setViewOffset(camera.aspect,1,0,framing,camera.aspect,1)
        else camera.clearViewOffset()
      }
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
