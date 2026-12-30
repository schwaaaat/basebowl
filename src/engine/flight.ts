import { ARROW_BASE_TICK } from '../laneTiming'
import { BALL_RADIUS, CONTACT, HZ, type Frame, type PitchPlan, type Plate } from '../contracts'

// Radians per effective tick, in plate order. The back corners are
// 1.41 m off-axis. Add the radii of the rolling ball and outside pin.
export const rackSlope = [.064,.0275,.044] as const
const reach = 1.41+BALL_RADIUS+.235
export function pitchCut(plan:PitchPlan,speed:number){
  return (1+plan.level*.10)*(1+.55*(speed-1)+.38*Math.abs(plan.breakX))
}

export function plateFor(plan:PitchPlan,speed:number):Plate{
  const cut = pitchCut(plan,speed)
  const width = (lane:0|1|2,range:number)=>Math.asin(reach/range)/(rackSlope[lane]*cut)
  return {
    shift:Math.max(-7,Math.min(7,(plan.aimX+plan.breakX)*16)),
    scale:Math.max(.75,Math.min(1.2,1-.8*(speed-1))),
    pockets:[width(0,16.8),width(1,25.64),width(2,18.8)],
  }
}

// Both time warps vanish with zero slope before the plate. The change
// starts 32% faster, the stall retains at least 6% of its rolling speed.
function progress(plan:PitchPlan,t:number,ct:number) {
  const span = ct-30, u = t/span
  if(u<1 && plan.stuff==='changeup') return t*(1+.32*(1-u)**2)/ct
  if(plan.stuff==='stall'){
    const x = (u-.58)/.38
    if(Math.abs(x)<1) return (t-.94*span*.38*x*(1-x*x)**2)/ct
  }
  return t/ct
}

export function arrowCrossing(plan:PitchPlan,ct:number){
  let lo = 0, hi = ct
  while(lo<hi){
    const mid = (lo+hi)>>>1
    if(progress(plan,mid,ct)<ARROW_BASE_TICK/CONTACT) lo = mid+1
    else hi = mid
  }
  return lo
}

function position(plan:PitchPlan,t:number,ct:number){
  const u = progress(plan,t,ct)
  const s = Math.min(1,u)
  const late = Math.max(0,(s-.62)/.38)
  const bend = plan.stuff==='slider' ? late*late*(3-2*late)
    : plan.stuff==='curve' ? s*s*(3-2*s) : s
  return {x:plan.aimX+plan.breakX*bend,y:BALL_RADIUS,z:14*(u-1)}
}

export function rollPitch(frame:Frame,plan:PitchPlan,ct:number){
  const p = position(plan,frame.tick,ct)
  const next = position(plan,frame.tick+1,ct)
  frame.ball = p
  frame.ballVel = {x:(next.x-p.x)*HZ,y:0,z:(next.z-p.z)*HZ}
}
