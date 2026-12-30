import {BALL_RADIUS,RELAY_SPEED,type AimShot,type Level,type Pickup,type Scout,type Vec} from './contracts'

// The fielder has the ball, the world has stopped and there is one thing to do: point the line and let go.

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

/** Seconds to point it. Better opposition does not hang about. */
export const secondsToThrow=(level:Level)=>3.4-.3*level

/** How hard he throws. Harder is not always better, so he picks whichever of these clears that line. The line itself is never touched. */
export const SPEEDS=[RELAY_SPEED,80,50,70,100] as const

type Hooks={
  /** The grass under a point on the screen. */ground(x:number,y:number):Spot|undefined,
  onThrow(call:Line):void,
  /** The line has come on to, or off, a pin. */onCross?():void,
  still?:boolean
}
/** The finger, the keys and the clock. Everything the player sees of it is drawn by the view, from `shot`. */
export function createThrowCall(root:HTMLElement,{ground,onThrow,onCross,still}:Hooks){
  let shot:AimShot|null=null,leave:Leave,scout:Scout|undefined,limit=1,elapsed=0,home=0
  let touched=false,held:number|null=null,steer=0,steered=0,crossing=0
  /** He is going to throw, as soon as he has settled how hard. */
  let going=false
  /** How far that has got for the line as it stands, and how long it has stood there. */
  let tried=0,speed:number|undefined,rested=0,late=0
  let trial:ReturnType<Scout['roll']>|undefined
  function point(angle:number){
    if(!shot)return
    if(turn(angle)===shot.angle)return
    shot.angle=turn(angle)
    forget()
    const now=inTheWay(leave,shot.from,shot.angle)
    if(now!==crossing && touched)onCross?.()
    crossing=now
  }
  function follow(e:PointerEvent){
    const to=ground(e.clientX,e.clientY),angle=to && angleTo(leave,shot!.from,to)
    if(angle===undefined)return
    touched=true
    point(angle)
  }
  const aiming=()=>!!shot && !shot.thrown && !going
  function letGo(){if(aiming())going=true}
  const settled=()=>speed!==undefined || tried>=SPEEDS.length
  function forget(){
    trial?.return(1);trial=undefined
    tried=rested=0;speed=undefined
  }
  /** Try him on this line for a few milliseconds. The picture must not wait for it. */
  function weigh(budget:number){
    const from=performance.now()
    while(!settled()){
      trial??=scout!.roll(shot!.angle,SPEEDS[tried])
      const {done,value}=trial.next()
      if(done){
        if(value===0)speed=SPEEDS[tried]
        tried++
        trial=undefined
      }
      if(performance.now()-from>budget)return
    }
  }
  function drop(){
    forget()
    scout?.dispose();scout=undefined
  }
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
    // Nobody reads the pins this quickly. It was meant for whatever was here before.
    if(elapsed>=.2)letGo()
  }
  root.onpointercancel=root.onlostpointercapture=e=>{if(e.pointerId===held)held=null}
  return {
    /** What to draw, from the moment the world stops until the pins have been hit. */
    get shot(){return shot as Readonly<AimShot>|null},
    /** The world is standing still. */
    get frozen(){return !!shot && !shot.thrown},
    open(p:Pickup,field:Scout,level:Level,body=false){
      drop()
      leave=leaveView(p);scout=field;limit=secondsToThrow(level);elapsed=0
      touched=going=false;held=null;steer=steered=late=0
      const from:Vec={...p.ball}
      home=openingAngle(leave,from,p.seed&1?1:-1)
      shot={from,base:p.base,angle:home,left:1,thrown:false,middle:leave.middle,half:leave.half,near:leave.near,body}
      crossing=0
      root.hidden=false
    },
    press(){if(elapsed>=.2)letGo()},
    /** -1 to 1, positive for the right of the screen. */
    steer(to:number){steer=to},
    update(dt:number){
      if(!shot || shot.thrown)return
      if(!going){
        elapsed+=dt;rested+=dt
        if(steer){
          touched=true;steered+=dt
          // Gentle at first, for nudging it from one pin to the next.
          point(shot.angle-steer*Math.min(1.5,.35+2.4*steered)*dt)
        }else steered=0
        // It rocks a little until somebody takes hold of it.
        if(!touched && !still)point(home+.05*Math.sin(elapsed*6))
        shot.left=Math.max(0,1-elapsed/limit)
        // Get it worked out while the finger rests, never while it moves. Then the ball goes the moment he is told.
        if(rested>.06)weigh(5)
        if(shot.left)return
        going=true
      }
      weigh(9)
      // A slow phone gets a tenth of a second to make up its mind. Letting go has to feel like letting go.
      if(!settled() && (late+=dt)<.1)return
      const pace=speed??RELAY_SPEED
      drop()
      shot.thrown=true
      onThrow({angle:shot.angle,speed:pace})
    },
    close(){
      drop()
      shot=null;held=null;steer=0
      root.hidden=true
    },
  }
}
