// Metres, seconds, Y up. Home faces -Z. Absolute ticks from pitch start.
export const HZ = 120
export const CONTACT = 180
export const FENCE = 37
export type Base = 1|2|3
export type Vec = {x:number,y:number,z:number}
export const BASES: Base[] = [1,2,3]
export const center = (b:Base):Vec => ({x:(2-b)*12,y:0,z:b===2?-24:-12})
export const PIN_HEIGHT = 1.12, BALL_RADIUS = .39
export type Pin = {base:Base,id:number,pos:Vec,rot:{x:number,y:number,z:number,w:number},down:boolean,vel?:Vec}
export function rack(base:Base):Pin[] {
  const c=center(base), l=Math.hypot(c.x,c.z), pins:Pin[]=[]
  for(let row=0;row<4;row++) for(let j=0;j<=row;j++){
    const u=(j-row/2)*.94,v=(row-2)*.82
    pins.push({base,id:pins.length+1,pos:{x:c.x+(v*c.x-u*c.z)/l,y:PIN_HEIGHT/2,z:c.z+(v*c.z+u*c.x)/l},rot:{x:0,y:0,z:0,w:1},down:false})
  }
  return pins
}
export function deadBodyPose(base:Base):{pos:Vec,yaw:number,halfExtents:Vec}{
  const c=center(base), l=Math.hypot(c.x,c.z)
  // Forward from home toward the rack center, and perpendicular right.
  const fx=c.x/l, fz=c.z/l, rx=-fz, rz=fx
  const side=base===3?1:-1
  // Sprawled across the infield-side front approach, ~0.9m ahead of Pin 1 (zero pin overlap at rest).
  const v=-2.55, u=side*.42
  return {
    pos:{x:c.x+v*fx+u*rx,y:.22,z:c.z+v*fz+u*rz},
    yaw:Math.atan2(fx,fz)+side*.68,
    halfExtents:{x:.28,y:.22,z:.78},
  }
}
export type Shift = 'left'|'center'|'right'
export type PitchZone = 'inside'|'middle'|'outside'
export type BallWeight = 8|12|16
export type PitchDelivery = {aimX:number,spin:number,speed:number,weight:BallWeight}
export type PitchPreview = {aimX:number,spin:number,speed:number,weight:BallWeight,active:boolean}
/** 0 Rookie, 1 Amateur, 2 Pro, 3 All-Star, 4 Legend. */
export type Level = 0|1|2|3|4
export const LEVELS = ['Rookie','Amateur','Pro','All-Star','Legend'] as const
/** How fast the display runs a pitch, as a share of 120 Hz. The same for every arm up to Pro, so a band is open as long. */
export const PITCH_RATE = .46
/** Where the pitcher stands when a batted ball comes back through the box. */
export const MOUND:Vec = {x:0,y:0,z:-15.2}
export type Stuff = 'fastball'|'changeup'|'curve'|'slider'|'stall'|'spinner'|'knuckle'
/**
 * One pitch to the batter. Absent means the original house ball.
 * The ball starts on `aimX` and arrives at `aimX + breakX`. Metres, negative is in on the batter.
 */
export type PitchPlan = {
  stuff:Stuff,level:Level,/** Multiplies the pace of the ball's weight. .75 to 1.35. */speed:number,
  aimX:number,breakX:number,/** Thrown at the batter. */bean?:boolean,
  /** Too well placed to lift. Good for any base, never over the wall. */grounded?:boolean,
  /** Where a knuckleball starts its wobble, 0 to 1. */flutter?:number,
  /** Thrown by the player, who already knows what it is. */bowled?:boolean
}
/**
 * The clock for one pitch. All-Stars and Legends throw heat that really does come quicker, so its bands are open for less time.
 * Anything at the batter keeps the usual clock. Nobody should die of a frame rate.
 */
export function pitchRate(plan?:PitchPlan){
  if(!plan || plan.level<3 || plan.bean || plan.aimX+plan.breakX<-.45) return PITCH_RATE
  const [slow,quick] = plan.level===4?[.62,1.18]:[.54,.84]
  return slow+(quick-slow)*Math.max(0,Math.min(1,(plan.speed-.98)/.24))
}
/** True when an All-Star or a Legend has made a mistake. Those two leave the yard on nothing else, so it is worth showing. */
export const hittable = (f:Pick<Frame,'plan'|'plate'>)=>(f.plan?.level??0)>=3 && !f.plan?.bowled && !!f.plate?.diamond && !f.plate.grounded
/**
 * The swing window for this pitch, in ticks. Read it as
 * `effective = (releaseTick - contactTick - shift) / scale`, then use the usual -18, -9, 0, 9, 18.
 * Inside pitches must be met early and outside ones late. Heat narrows the bands.
 */
export type Plate = {
  shift:number,scale:number,
  /** Half width, in effective ticks, of the part of the 3B, 2B and 1B bands that really reaches the rack. */
  pockets?:readonly [number,number,number],
  /** Half a gold diamond in effective ticks. One when absent. */
  diamond?:number,
  /** This pitch cannot leave the yard. There is no gold, and the three bases share its room. */
  grounded?:boolean,
}
export type PitcherDown = {tick:number,pos:Vec,dir:Vec,/** Killed, not just knocked down. */fatal:boolean}
export type Dodge = {tick:number,quality:'early'|'brave'}
export type FanHit = {seat:number,section:number,tier:number,pos:Vec,tick:number,combo:number}
export type StadiumLight = {
  id:number,name:string,x:number,z:number,yaw:number,scaleY:number,scaleW:number,side:boolean,
  bankPos:Vec,halfW:number,halfH:number
}
export const STADIUM_LIGHTS: readonly StadiumLight[] = [
  ...([
    [-0.51,'Right Field'],
    [-0.31,'Right-Center'],
    [0.31,'Left-Center'],
    [0.51,'Left Field'],
  ] as const).map(([a,name],id)=>{
    const x = -54.5*Math.sin(a), z = -54.5*Math.cos(a), scaleY = 1.04
    return {
      id,name,x,z,yaw:a,scaleY,scaleW:1,side:false,
      bankPos:{x:x+Math.sin(a)*.45,y:20.9*scaleY,z:z+Math.cos(a)*.45},
      halfW:3.65,halfH:3.85,
    }
  }),
  {id:4,name:'Third-Base Mast',x:-29.5,z:-12,yaw:-1.32,scaleY:.8,scaleW:.84,side:true,
    bankPos:{x:-29.5+Math.sin(-1.32)*.38,y:20.9*.8,z:-12+Math.cos(-1.32)*.38},halfW:3.2,halfH:2.8},
  {id:5,name:'First-Base Mast',x:29.5,z:-12,yaw:1.32,scaleY:.8,scaleW:.84,side:true,
    bankPos:{x:29.5+Math.sin(1.32)*.38,y:20.9*.8,z:-12+Math.cos(1.32)*.38},halfW:3.2,halfH:2.8},
]
export type LightHit = {light:number,tick:number,pos:Vec}
export type Swing = {
  seed:number,holdTick:number,releaseTick:number|null,bailTick?:number,diveTick?:number,dashTick?:number,
  shift?:Shift,pitchZone?:PitchZone,power?:number,powerTick?:number,
  weight?:BallWeight,pitch?:PitchDelivery,deadFans?:readonly number[],deadBases?:readonly Base[],
  brokenLights?:readonly number[],hook?:-1|1,
  /** The player in the field picks the throw: release tick (at least RELAY_DRAW after pickup), and direction. `angle` runs from +z towards +x. Ignored once the ball has gone. */
  relay?:{tick:number,angle:number,/** Absent means the usual hard throw. */speed?:number},
  /** Ticks between the picture a player acted on and the swing reaching the engine. It is judged on the picture. */
  lag?:number,
  /** Absent keeps the house ball. Everything that changes a pitch lives here, so replays stay exact. */
  plan?:PitchPlan
}
export type Result = 'whiff'|'taken'|'foul'|'miss'|'death'|'homer'|'clear'|'safe'|'out'
export type Play = {result:Result,base?:Base,down:number,tick:number,
  /** A brave bail. The pitch is a ball, so no strike is charged. */ dodged?:boolean,
  /** A popped-up drive that never reached a rack. */ caught?:boolean}
export type EventKind = 'dodge'|'popup'|'catch'|'pitcherHit'|'pitch'|'powerLock'|'swing'|'contact'|'pin'|'rack'|'pickup'|'return'|'dive'|'arrival'|'bounds'|'fanHit'|'fielderHit'|'corpseHit'|'lightHit'|Result
export type GameEvent = {
  kind:EventKind,tick:number,base?:Base,id?:number,power?:number,quality?:number,
  releaseTick?:number,target?:Vec,seat?:number,section?:number,combo?:number,pos?:Vec,weight?:BallWeight,
  cleanExit?:boolean,light?:number
}
export type Pickup = {tick:number,ball:Vec,standing:Pin[],fallen?:Pin[],arrivalTick:number,base:Base,seed:number}
export type Throw = {releaseTick:number,velocity:Vec}
/** A called throw takes eight ticks from commitment to release. Allow up to three seconds at 1/15 speed. */
export const AIM_HZ = 8, AIM_TICKS = 3*AIM_HZ
export const RELAY_DRAW = 8, RELAY_SPEED = 60
/** Throws tried on a copy of the field. `left` is how many pins would still stand when the runner is in. */
export type Scout = {left:(angle:number,speed?:number)=>number,
  /** The same throw a few ticks at a time, for a phone with a finger on it. Drop one half way with `return`. */roll:(angle:number,speed?:number)=>Generator<undefined,number,void>,
  /** Whether the rack falls down by itself in this many ticks. */doomed:(ticks:number)=>boolean,
  dispose:()=>void}
/** The slow-motion moment in which the player lines up a throw. The ball goes from `from` along `angle`, exactly as drawn. */
export type AimShot = {
  from:Vec,base:Base,/** From +z towards +x. */angle:number,/** Time left, 1 to 0. */left:number,
  /** The line is committed. The arm and ball move at full speed. */thrown:boolean,drawTick?:number,
  /** The pins reach `half` radians either side of `middle`. The closest is `near` metres off. */middle:number,half:number,near:number,
  /** How much of his real distance from the bag the runner is drawn at. 1 unless he is a long way off. */run:number,
  /** A dead batter lies on this base. He is solid, so he has to be seen. */body:boolean
}
/** The render layer for a throw: the active deck, race, line and playable pieces. */
export const AIM_LAYER = 7
export type Decide = (state:Pickup)=>Throw
export type Race = {base:Base,down:number,tick:number,arrivalTick:number,clearTick?:number}
export type Decisions = {decide:Decide,resolve:(race:Race)=>Play}
export type Windup = {startTick:number,releaseTick:number,target:Vec}
export type Dive = {tick:number,quality:'perfect'|'early',deltaTicks:number}
export type BoardState = {runs:number,outs:number,strikes:number,deaths:number,batter:number,headline?:string,detail?:string,fanKills?:number,fanBonus?:number,lightsOut?:number,weight?:BallWeight,line?:LineScore}
export type FielderDown = {tick:number,pos:Vec,dir:Vec}
export type Frame = {
  tick:number,ball:Vec,ballVel?:Vec,pins:Pin[],fielder:Vec,runner:Vec,lean:number,inside:boolean,
  shift?:Shift,pitchZone?:PitchZone,weight?:BallWeight,spin?:number,contactTick?:number,powerLocked?:number,
  plan?:PitchPlan,plate?:Plate,pitcherDown?:PitcherDown,/** The tick this ball crosses the seven arrows. */arrowTick?:number,dodge?:Dodge,popup?:boolean,
  base?:Base,rackTick?:number,dashTick?:number,arrivalTick?:number,originalArrivalTick?:number,windup?:Windup,dive?:Dive,fanHits?:FanHit[],coastTick?:number,
  cleanExit?:boolean,fielderDown?:FielderDown,lightHit?:LightHit,
  play?:Play,events:GameEvent[]
}
export type Simulation = {frame:Frame,step:(input:Swing)=>Frame,coast?:()=>Frame,/** Only while a fielder has the ball. */scout?:()=>Scout|null,dispose:()=>void}
export type Inning = {runs:number,outs:number,strikes:number,/** Pitches at his body he has got out of the way of this time up. Two and he walks. */balls?:number,deaths:number[],batter:number,bases:(number|null)[],over:boolean}
export type Park = {
  scene:import('three').Scene
  update:(frame:Frame)=>void
  aftermath:(frame:Frame,seconds:number)=>void
  setInning?:(inning:Inning)=>void
  setBoard?:(board:BoardState)=>void
  setDeadFans?:(seats:ReadonlySet<number>|readonly number[])=>void
  setBrokenLights?:(lights:ReadonlySet<number>|readonly number[])=>void
  setPitchPreview?:(preview:PitchPreview|null)=>void
  setPlayMode?:(mode:'bat'|'pitch')=>void
  setPitcher?:(look:PitcherLook)=>void
  /** The pitcher's windup, 0 to 1. He has the ball until it reaches 1. Null when there is no windup to show. */
  setDelivery?:(windup:number|null)=>void
  setStakes?:(stakes:Stakes)=>void
  /** Stand the fielder on the player's line with the ball drawn back. Null puts him where the simulation has him. */
  setAim?:(aim:AimShot|null,frame?:Frame)=>void
  dispose:()=>void
}

/** A pitcher on the staff. Everything the bullpen decides goes through a PitchPlan. */
export type Arm = {
  name:string,number:number,level:Level,repertoire:readonly Stuff[],
  /** Multiplies speed. */pace:number,/** Share of pitches that miss inside. */wild:number,/** 0 forgives. 1 throws at you next time. */temper:number
}
export type PitcherLook = {
  number:number,level:Level,jersey:number,trim:number,cap:number,
  /** 0 calm to 1 about to throw at somebody. */rage:number
}
/** Late and close is 1. Drives the crowd, the light and the camera. */
export type Stakes = {tension:number,rage:number}
export type LineScore = {away:string,home:string,awayRuns:readonly number[],homeRuns:readonly number[],inning:number,half:'top'|'bottom',innings:number}
