import * as T from 'three'
import type { HumanoidRig } from '../art/geometry'
import { HZ, type Frame } from './contracts'

const { clamp, lerp, smoothstep } = T.MathUtils
const tau = 2*Math.PI
const hip = new T.Vector3(0,.84,0)

// The rig bakes each limb into one draw. Rotate the distal vertices about the
// cuff, always from rest. The ankle can roll independently for toe-off.
function joint(mesh:T.Mesh, pivot:number, ankle=false) {
  const position = mesh.geometry.getAttribute('position') as T.BufferAttribute
  const normal = mesh.geometry.getAttribute('normal') as T.BufferAttribute
  const p = position.clone(), n = normal.clone()
  if (ankle) {
    // Pick out the two rows of cleat teeth in the rim light as the heel lifts.
    const tint = mesh.geometry.getAttribute('color')
    const brass = new T.Color(0xe2a148)
    for (let i=0;i<p.count;i++) {
      if (p.getY(i)<-.821) tint.setXYZ(i,brass.r,brass.g,brass.b)
    }
  }
  position.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
  const weights = Float32Array.from({length:p.count},(_,i)=>smoothstep(-p.getY(i),pivot-.045,pivot+.075))
  let lastBend = NaN, lastRoll = NaN
  return (bend:number,roll=0) => {
    if (Math.abs(bend-lastBend) < 1e-4 && Math.abs(roll-lastRoll) < 1e-4) return
    lastBend = bend
    lastRoll = roll
    const c = Math.cos(bend), s = Math.sin(bend)
    const ca = Math.cos(roll), sa = Math.sin(roll)
    for (let i=0;i<p.count;i++) {
      const w = weights[i]
      if (!w) continue
      let y = p.getY(i), z = p.getZ(i), ny = n.getY(i), nz = n.getZ(i)
      if (ankle && y < -.668) {
        y += .75
        const py = y*ca-z*sa, dy = ny*ca-nz*sa
        z = y*sa+z*ca
        y = py-.75
        nz = ny*sa+nz*ca
        ny = dy
      }
      y += pivot
      position.setXYZ(i,p.getX(i),lerp(y,y*c-z*s,w)-pivot,lerp(z,y*s+z*c,w))
      normal.setXYZ(i,n.getX(i),lerp(ny,ny*c-nz*s,w),lerp(nz,ny*s+nz*c,w))
    }
    position.needsUpdate = normal.needsUpdate = true
  }
}

type Scuff = (x:number,z:number,yaw:number,strength:number)=>void

export function createRunnerActor(rig:HumanoidRig, scuff:Scuff) {
  const {body,head,shadow,root} = rig
  const limbs = [rig.leftLeg,rig.rightLeg].map((leg,i)=>{
    const arm = i ? rig.rightArm : rig.leftArm
    return {leg,arm,knee:joint(leg,.4,true),elbow:joint(arm.children[0] as T.Mesh,.24)}
  })
  const foot = new T.Vector3()
  const counter = new T.Quaternion()
  let stride = 0, lastSlide = -1
  function reset() {
    stride = 0
    lastSlide = -1
  }

  function move(frame:Frame, distance:number, age:number, perfect:boolean) {
    const left = (frame.arrivalTick ?? Infinity)-frame.tick
    const dash = frame.dashTick == null ? 0 : smoothstep(frame.tick-frame.dashTick,0,48)
    const effort = Math.max(dash,1-smoothstep(left,30,96))
    const diving = age >= 0
    const fly = Math.min(perfect ? .122 : .093,Math.max(1/HZ,age+left/HZ))
    const reach = diving ? smoothstep(age,0,fly) : 0
    const slide = Math.max(0,age-fly)
    const bounce = Math.sin(slide*52)*Math.exp(-slide*15)
    const arc = Math.sin(Math.PI*reach)
    const strideLength = 2.48+.85*dash
    const previous = stride
    if (!diving) stride += distance/strideLength
    const cycle = stride*tau
    const pump = Math.cos(cycle)
    const airborne = Math.sin(cycle)**2
    const hipHeight = .724+airborne*(.074+.047*effort)
    const pitch = lerp(.2+.19*effort+.045*pump*pump,1.59+.06*bounce,reach)
    const roll = lerp(.065*pump,(perfect ? -.046 : .14)*Math.exp(-slide*8),reach)
    body.rotation.set(pitch,.22*pump*(1-reach),roll,'YXZ')
    counter.copy(body.quaternion).invert()
    body.position.copy(hip).applyQuaternion(body.quaternion).negate()
    body.position.y += lerp(hipHeight,.285+.042*bounce,reach)+arc*(perfect ? .23 : .115)
    // At arrival the forward glove, not the runner's heels, reaches the white bag.
    body.position.z -= 1.21*reach
    head.rotation.set(-pitch*(.56+.32*reach)-.08*bounce,lerp(-.19*pump,.24,reach),-roll)
    shadow.position.z = -.98*reach
    shadow.scale.set(1-.23*arc,1+reach,1)

    for (let i=0;i<2;i++) {
      const {leg,arm,knee,elbow} = limbs[i]
      const side = i ? 1 : -1
      const phase = (stride+i*.5)%1
      // Plant through the bottom of the cycle. Drive the heel up and fold
      // the knee during recovery, then extend over the next patch of clay.
      const half = .34/strideLength
      const t = clamp((phase-half)/(1-2*half),0,1)
      const swing = Math.sin(Math.PI*t)
      const z = t===0 ? -phase*strideLength : t===1 ? (1-phase)*strideLength
        : -.34*Math.cos(Math.PI*t)-.25*Math.sin(t*tau)
      const lift = swing*(.32+.17*effort+.08*Math.sin(t*tau))
      const drop = hipHeight-.09-lift
      const span = clamp(Math.hypot(drop,z),.06,.75)
      const thigh = -Math.atan2(z,drop)-Math.acos(clamp((.4**2+span**2-.35**2)/(.8*span),-1,1))
      const shin = Math.acos(clamp((span**2-.4**2-.35**2)/(.8*.35),-1,1))
      const kick = Math.exp(-slide*7)*(i ? .28 : .52)
      leg.quaternion.copy(counter)
      leg.rotateX(lerp(thigh,pitch-.03+kick,reach))
      leg.rotateZ(side*reach*(i ? .29 : .14))
      knee(lerp(shin,kick+.08,reach),lerp(-thigh-shin+.72*swing,.25,reach))
      const drive = Math.sin(cycle)*side
      arm.rotation.set(lerp(.31+.92*drive+.14*effort*drive,i ? -2.69 : -2.94,reach),
        .12*side*(1-reach),side*lerp(.16,-.32,reach))
      elbow(lerp(-1.16-.21*effort,i ? -.31 : -.045,reach))
      if (!diving && Math.floor(previous+i*.5-half)!==Math.floor(stride+i*.5-half)) {
        root.localToWorld(foot.set(side*.155,0,-.33))
        scuff(foot.x,foot.z,root.rotation.y,.75+.55*effort)
      }
    }
    if (diving && age>=fly && slide-lastSlide>.065 && (lastSlide<0 || distance>.002)) {
      const strength = lastSlide<0 ? (perfect ? 1.65 : 2) : 1
      lastSlide = slide
      for (const side of [-1,1]) {
        root.localToWorld(foot.set(side*.35,0,-.79))
        scuff(foot.x,foot.z,root.rotation.y-side*.94,strength)
      }
    }
    return reach
  }
  return {move,reset}
}
