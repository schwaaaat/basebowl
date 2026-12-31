import {runScale} from './throwDeck'
import {AIM_HZ,AIM_TICKS,BALL_RADIUS,RELAY_SPEED,type AimShot,type Pickup,type Scout,type Vec} from './contracts'

// The fielder has the ball, time crawls and there is one thing to do: point the line and let go.

export type Line={angle:number,speed:number}
type Spot={x:number,z:number}
/** What the fielder is looking at. `middle` faces the pins, which reach `half` a turn either side of it. */
export type Leave={middle:number,half:number,near:number,pins:Spot[]}

const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
/** The narrowest look that takes in every pin still up. */
export function leaveView(p:Pickup):Leave{
  const pins=p.standing.filter(pin=>!pin.down).map(({pos})=>({x:pos.x,z:pos.z}))
  const angles=pins.map(({x,z})=>Math.atan2(x-p.ball.x,z-p.ball.z)).sort((a,b)=>a-b)
  let gap=-1,after=0
  angles.forEach((a,i)=>{
    const next=i+1<angles.length?angles[i+1]:angles[0]+Math.PI*2
    if(next-a>gap){gap=next-a;after=next}
  })
  const half=Math.max(0,(Math.PI*2-gap)/2)
  return {middle:turn(after+half),half,near:Math.min(...pins.map(({x,z})=>Math.hypot(x-p.ball.x,z-p.ball.z))),pins}
}

/** Pins the ball would meet on its way, were nothing else to move. A pin is 17 cm to the belly. */
export const inTheWay=(l:Leave,from:Spot,angle:number)=>l.pins.filter(({x,z})=>{
  const dx=x-from.x,dz=z-from.z,sin=Math.sin(angle),cos=Math.cos(angle)
  return dx*sin+dz*cos>0 && Math.abs(dx*cos-dz*sin)<BALL_RADIUS+.17
}).length

/** Where the line starts: just wide of everything. Standing there and watching gets nobody out. */
export function openingAngle(l:Leave,from:Spot,side:1|-1){
  let wide=l.half
  while(wide<Math.PI && inTheWay(l,from,l.middle+side*wide))wide+=.02
  return turn(l.middle+side*Math.min(Math.PI,wide+.1))
}

/** Beyond this many metres the line runs under the finger. Nearer than that it would swing about wildly. */
const REACH=1.2
/**
 * The line for a finger on the grass at `to`. A thumb resting below the player works like one the same distance up the field,
 * so nobody has to cover the pins to point at them.
 */
export function angleTo(l:Leave,from:Spot,to:Spot):number|undefined{
  const x=to.x-from.x,z=to.z-from.z,sin=Math.sin(l.middle),cos=Math.cos(l.middle)
  // With pins all round him there is no below.
  if(l.half>1.1)return Math.hypot(x,z)<.5?undefined:Math.atan2(x,z)
  const ahead=x*sin+z*cos,across=x*cos-z*sin
  return turn(l.middle+Math.atan2(across,ahead<REACH?2*REACH-ahead:ahead))
}

/** Three seconds on every field. The runner gains a metre if you spend them all. */
export const secondsToThrow=AIM_TICKS/AIM_HZ

/** How hard he throws. Harder is not always better, so he picks whichever of these clears that line. The line itself is never touched. */
export const SPEEDS=[RELAY_SPEED,80,50,70,100] as const

type Found={angle:number,tick:number,/** Undefined when nothing clears that line. */speed?:number}
/**
 * Finds that speed a few milliseconds a picture. A whole search is far too slow for the arm swing, above all on a phone, so it starts
 * while the player is still lining up. What it learns then is only a guess, because the pins have moved by the time he lets go,
 * but a guess tried first is nearly always right, and it is what he throws if the time runs out.
 */
export function createSpeedHunt(scout:()=>Scout|null|undefined){
  let field:Scout|null|undefined,search:Generator<undefined,number|undefined>|undefined
  let on:Found={angle:0,tick:0},known:Found|undefined,anchor=NaN,rest=0
  const same=(a:number,b:number)=>Math.abs(turn(a-b))<.012
  const guess=(angle:number)=>known && same(known.angle,angle)?known.speed:undefined
  function drop(){
    search?.return(undefined);field?.dispose()
    search=undefined;field=undefined
  }
  function* tryAll(on:Scout,angle:number,first?:number){
    for(const speed of first?[first,...SPEEDS.filter(v=>v!==first)]:SPEEDS)if((yield* on.roll(angle,speed))===0)return speed
    return undefined
  }
  function begin(angle:number,tick:number){
    drop()
    field=scout()
    if(!field)return
    search=tryAll(field,angle,guess(angle))
    on={angle,tick}
  }
  /** Returns the answer on the picture that finds it. */
  function work(ms:number){
    const until=performance.now()+ms
    while(search){
      const step=search.next()
      if(step.done){
        known={...on,speed:step.value}
        drop()
        return known
      }
      if(performance.now()>=until)return
    }
  }
  return {
    get busy(){return !!search},
    work,
    /** Look ahead along a line that has stopped moving, and look again now and then as the pins go on falling. */
    aim(angle:number,tick:number,dt:number,ms:number){
      if(!same(angle,anchor)){
        anchor=angle;rest=0
        drop()
        return
      }
      if((rest+=dt)<.05)return
      if(!search && !(known && same(known.angle,angle) && tick-known.tick<4))begin(angle,tick)
      work(ms)
    },
    /** The line is settled. Try it on the field as it really is, and say what to throw until that is done. */
    release(angle:number,tick:number){
      begin(angle,tick)
      return guess(angle)??RELAY_SPEED
    },
    stop(){
      drop()
      known=undefined;anchor=NaN;rest=0
    },
  }
}

type Hooks={
  ground(x:number,y:number):Spot|undefined,
  onCross?():void
}
export function createThrowCall(root:HTMLElement,{ground,onCross}:Hooks){
  let shot:AimShot|null=null,leave:Leave,elapsed=0
  let held:number|null=null,steer=0,steered=0,crossing=0
  function point(angle:number){
    if(!shot)return
    if(turn(angle)===shot.angle)return
    shot.angle=turn(angle)
    const now=inTheWay(leave,shot.from,shot.angle)
    if(now!==crossing)onCross?.()
    crossing=now
  }
  function follow(e:PointerEvent){
    const to=ground(e.clientX,e.clientY),angle=to && angleTo(leave,shot!.from,to)
    if(angle===undefined)return
    point(angle)
  }
  const aiming=()=>!!shot && !shot.thrown
  function letGo(){if(shot)shot.thrown=true}
  root.onpointerdown=e=>{
    e.stopPropagation();e.preventDefault()
    if(!aiming() || e.button || !e.isPrimary)return
    held=e.pointerId
    try{root.setPointerCapture(held)}catch{}
    follow(e)
  }
  root.onpointermove=e=>{
    e.stopPropagation()
    if(aiming() && (e.pointerId===held || held===null && e.pointerType==='mouse'))follow(e)
  }
  root.onpointerup=e=>{
    e.stopPropagation()
    if(e.pointerId!==held)return
    held=null
    letGo()
  }
  root.onpointercancel=root.onlostpointercapture=e=>{if(e.pointerId===held)held=null}
  return {
    get shot(){return shot as Readonly<AimShot>|null},
    get aiming(){return aiming()},
    get ticks(){return elapsed*AIM_HZ},
    open(p:Pickup,body=false){
      leave=leaveView(p);elapsed=0
      held=null;steer=steered=0
      const from:Vec={...p.ball}
      const home=openingAngle(leave,from,p.seed&1?1:-1)
      shot={from,base:p.base,angle:home,left:1,thrown:false,middle:leave.middle,half:leave.half,near:leave.near,body,run:runScale(p)}
      crossing=0
      root.hidden=false
    },
    press:letGo,
    /** -1 to 1, positive for the right of the screen. */
    steer(to:number){steer=to},
    update(dt:number){
      if(!shot || shot.thrown)return
      elapsed=Math.min(secondsToThrow,elapsed+dt)
      if(steer){
        steered+=dt
        // A nudge for distant pins, then enough turn to get around a surrounding rack.
        point(shot.angle-steer*Math.min(2.6,.36+2.8*steered)*dt)
      }else steered=0
      shot.left=1-elapsed/secondsToThrow
      if(!shot.left)letGo()
    },
    commit(tick:number){if(shot)shot.drawTick=tick},
    close(){
      shot=null;held=null;steer=0
      root.hidden=true
    },
  }
}
