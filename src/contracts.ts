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
export type FanHit = {seat:number,section:number,tier:number,pos:Vec,tick:number,combo:number}
export type Swing = {
  seed:number,holdTick:number,releaseTick:number|null,bailTick?:number,diveTick?:number,dashTick?:number,
  shift?:Shift,pitchZone?:PitchZone,power?:number,powerTick?:number,
  weight?:BallWeight,pitch?:PitchDelivery,deadFans?:readonly number[],deadBases?:readonly Base[],hook?:-1|1
}
export type Result = 'whiff'|'taken'|'foul'|'miss'|'death'|'homer'|'clear'|'safe'|'out'
export type Play = {result:Result,base?:Base,down:number,tick:number}
export type EventKind = 'pitch'|'powerLock'|'swing'|'contact'|'pin'|'rack'|'pickup'|'return'|'dive'|'arrival'|'bounds'|'fanHit'|'fielderHit'|'corpseHit'|Result
export type GameEvent = {
  kind:EventKind,tick:number,base?:Base,id?:number,power?:number,quality?:number,
  releaseTick?:number,target?:Vec,seat?:number,section?:number,combo?:number,pos?:Vec,weight?:BallWeight,
  cleanExit?:boolean
}
export type Pickup = {tick:number,ball:Vec,standing:Pin[],fallen?:Pin[],arrivalTick:number,base:Base,seed:number}
export type Throw = {releaseTick:number,velocity:Vec}
export type Decide = (state:Pickup)=>Throw
export type Race = {base:Base,down:number,tick:number,arrivalTick:number,clearTick?:number}
export type Decisions = {decide:Decide,resolve:(race:Race)=>Play}
export type Windup = {startTick:number,releaseTick:number,target:Vec}
export type Dive = {tick:number,quality:'perfect'|'early',deltaTicks:number}
export type BoardState = {runs:number,outs:number,strikes:number,deaths:number,batter:number,headline?:string,detail?:string,fanKills?:number,fanBonus?:number,weight?:BallWeight}
export type FielderDown = {tick:number,pos:Vec,dir:Vec}
export type Frame = {
  tick:number,ball:Vec,ballVel?:Vec,pins:Pin[],fielder:Vec,runner:Vec,lean:number,inside:boolean,
  shift?:Shift,pitchZone?:PitchZone,weight?:BallWeight,spin?:number,contactTick?:number,powerLocked?:number,
  base?:Base,rackTick?:number,dashTick?:number,arrivalTick?:number,originalArrivalTick?:number,windup?:Windup,dive?:Dive,fanHits?:FanHit[],coastTick?:number,
  cleanExit?:boolean,fielderDown?:FielderDown,
  play?:Play,events:GameEvent[]
}
export type Simulation = {frame:Frame,step:(input:Swing)=>Frame,coast?:()=>Frame,dispose:()=>void}
export type Inning = {runs:number,outs:number,strikes:number,deaths:number[],batter:number,bases:(number|null)[],over:boolean}
export type Park = {
  scene:import('three').Scene
  update:(frame:Frame)=>void
  aftermath:(frame:Frame,seconds:number)=>void
  setInning?:(inning:Inning)=>void
  setBoard?:(board:BoardState)=>void
  setDeadFans?:(seats:ReadonlySet<number>|readonly number[])=>void
  setPitchPreview?:(preview:PitchPreview|null)=>void
  setPlayMode?:(mode:'bat'|'pitch')=>void
  dispose:()=>void
}
