import { ARROW_BASE_TICK } from '../laneTiming'
import { BALL_RADIUS, CONTACT, HZ, type Frame, type PitchPlan } from '../contracts'

export function plateFor(plan:PitchPlan,speed:number){
  return {
    shift:Math.max(-7,Math.min(7,(plan.aimX+plan.breakX)*16)),
    scale:Math.max(.75,Math.min(1.2,1-.8*(speed-1))),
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
