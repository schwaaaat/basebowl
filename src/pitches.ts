// Pitch personalities. Pure and seeded: the same seed always throws the same ball.
// Only the engine should need this file, so it must never import from ./engine.
import {BALL_RADIUS,CONTACT,HZ,type Vec} from './contracts'

export type PitchKind='house'|'left-hook'|'right-hook'|'heavy'|'inside'
export type PitchProfile={
  kind:PitchKind
  /** Broadcast call. */
  label:string
  /** Metres off the lane centre at CONTACT. Negative is toward the batter's box, where inside pitches go. */
  breakX:number
  /** Multiplies the batted ball's horizontal speed. */
  powerScale:number
  /** Radians added to the launch direction, so a hook carries on turning off the bat. Zero for every other kind. */
  spin:number
  /** Shape of the break. 2 is the original roll; higher holds straight longer, then moves late. */
  curvePower:number
  inside:boolean
  /** Ball centre in metres at a tick since the pitch started. z is exactly 0 at CONTACT for every kind. */
  positionAt(tick:number):Vec
  /** Metres per second. */
  velocityAt(tick:number):Vec
}

/** Seeds up to here keep the original pitches exactly, so ?seed=1, the tests and the lab's old numbers still hold. */
export const SHOWCASE_MAX=1000
export const isShowcaseSeed=(seed:number)=>seed<=SHOWCASE_MAX

/** Metres either side of centre, before the seed's own small wobble. */
export const HOOK=.22
/** Radians of spin per metre of break. The path alone does not vary the leaves; see reports/pitch-design.md. */
export const SPIN=.1
const LIVE:PitchKind[]=['house','left-hook','right-hook','heavy']
const STYLE:Record<PitchKind,{label:string,base:number,wobble:number,powerScale:number,curvePower:number}>={
  house:{label:'House shot',base:0,wobble:.12,powerScale:1,curvePower:2},
  'left-hook':{label:'Left hook',base:-HOOK,wobble:.04,powerScale:.97,curvePower:2.6},
  'right-hook':{label:'Right hook',base:HOOK,wobble:.04,powerScale:.97,curvePower:2.6},
  heavy:{label:'Heavy 16-lb',base:0,wobble:.06,powerScale:1.06,curvePower:2},
  inside:{label:'Inside brushback',base:-.61,wobble:0,powerScale:1,curvePower:2},
}

/** The engine's own -1..1 variation for a seed. Keep the two expressions identical. */
const variationOf=(seed:number)=>(Math.imul(seed^0x51ac,0x9e3779b1)>>>0)/2**31-1

/** Murmur3 finaliser. Unrelated to variationOf, so the kind does not predict the bat's deflection. */
function mix(n:number){
  n=Math.imul(n^n>>>16,0x85ebca6b)
  n=Math.imul(n^n>>>13,0xc2b2ae35)
  return (n^n>>>16)>>>0
}

export function pitchKind(seed:number):PitchKind{
  if(seed%5===0) return 'inside'
  return isShowcaseSeed(seed)?'house':LIVE[mix(seed)%LIVE.length]
}

export function pitchProfile(seed:number):PitchProfile{
  const kind=pitchKind(seed), {label,base,wobble,powerScale,curvePower}=STYLE[kind]
  const breakX=base+variationOf(seed)*wobble
  const hook=kind==='left-hook'||kind==='right-hook'
  return {
    kind,label,breakX,powerScale,spin:hook?SPIN*breakX:0,curvePower,inside:kind==='inside',
    positionAt:tick=>({x:breakX*(tick/CONTACT)**curvePower,y:BALL_RADIUS,z:14*(tick/CONTACT-1)}),
    // Written so that a power of 2 reduces to the engine's original expression, bit for bit.
    velocityAt:tick=>({x:curvePower*breakX*tick*HZ/CONTACT**2*(tick/CONTACT)**(curvePower-2),y:0,z:14*HZ/CONTACT}),
  }
}
