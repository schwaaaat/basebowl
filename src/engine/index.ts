import R from '@dimforge/rapier3d-compat'
import { effectiveOffset, releaseTickFor } from '../laneTiming'
import { arrowCrossing, plateFor, rollPitch } from './flight'
import { stepBleacherPachinko, stepFlight, type PachinkoState } from '../bleachers'
import {
  AIM_TICKS, BALL_RADIUS as radius, BASES, center, CONTACT, deadBodyPose, FENCE, HZ, MOUND, PIN_HEIGHT, rack, RELAY_DRAW, RELAY_SPEED, STADIUM_LIGHTS,
  type Base, type Decisions, type Frame, type GameEvent, type Level, type Pin, type Play, type Scout,
  type BallWeight, type PitchPlan, type PitchZone, type Shift, type Simulation, type Swing, type Throw, type Vec,
} from '../contracts'

let ready: Promise<void> | undefined
export async function initEngine(){
  await (ready ??= R.init())
}

/** Pay Rapier's first snapshot/restore cost at load, never on the first release. */
export function primeThrow(){
  const field=new R.World({x:0,y:-9.81,z:0})
  const body=field.createRigidBody(R.RigidBodyDesc.dynamic())
  field.createCollider(R.ColliderDesc.ball(radius),body)
  field.step()
  const copy=R.World.restoreSnapshot(field.takeSnapshot())
  copy.step()
  copy.free()
  field.free()
}

export const WINDOW = 24
export const ARROW_TICK = 115
export const ARROW_WINDOW = 32
/** Ticks either side of the arrows that still count as a perfect lock. */
const ARROW_PLATEAU = 4
const clamp = (n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))
/** The tick a pitch crosses the seven inlaid arrows. A faster ball gets there sooner. */
export function arrowTickFor(contactTick = CONTACT){
  return Math.round(contactTick*ARROW_TICK/CONTACT)
}
export function powerAtTick(tick:number,contactTick = CONTACT,arrowTick = arrowTickFor(contactTick)){
  const delta = Math.abs(tick-arrowTick)
  const late = Math.max(0,delta-ARROW_PLATEAU)
  // The closing ring on the lane shuts on the same plateau, so what looks perfect is.
  return clamp(1-.45*(late/(ARROW_WINDOW-ARROW_PLATEAU))**2,.45,1)
}

const weights = {
  8: {mass:4.2,speed:1.07,exit:1.10,loft:1.18,hook:.44},
  12:{mass:6,speed:1,exit:1,loft:1,hook:.55},
  16:{mass:8.8,speed:.93,exit:.94,loft:.78,hook:.36},
}
export function weightForSeed(seed:number,override?:BallWeight):BallWeight{
  if(override!=null) return override
  if(seed<=1000) return 12
  const mixed = Math.imul(seed,0x85ebca6b)
  return ([8,12,16] as const)[((mixed ^ (mixed>>>16))>>>0)%3]
}
/** When a weight's ordinary pitch reaches the plate: 168, 180 or 194. */
export function contactTickFor(weight:BallWeight = 12,pace=1){
  return Math.round(CONTACT/(weights[weight].speed*pace))
}
export const plateForWeight = (plan:PitchPlan,weight:BallWeight)=>plateFor(plan,plan.speed*weights[weight].speed)
export const SIDE = 18
/** Inclusive ticks remaining before arrival. */
export const dodgeWindow = (bean=false)=>bean ? {from:18,to:11} : {from:22,to:8}
export const DIVE_MIN = 6
export const DIVE_MAX = 54
export const DIVE_GAIN = 20
export const DIVE_PENALTY = 14
export const SHIFT_POS:Record<Shift,Vec> = {
  left:{x:-6.5,y:0,z:-16.5},
  center:{x:0,y:0,z:-21.5},
  right:{x:6.5,y:0,z:-16.5},
}

export function pitchZoneFor(seed:number,override?:PitchZone):PitchZone{
  if(override) return override
  if(seed%5===0) return 'inside'
  if(seed<=1000) return 'middle'
  return Math.imul(seed,0x9e3779b1)<0 ? 'outside' : 'middle'
}

export function batAngle(tick:number){
  return (tick-CONTACT)*Math.PI/(4*SIDE)
}

const distance = (a:Vec,b:Vec) => Math.hypot(a.x-b.x,a.z-b.z)
const home = {x:0,y:0,z:0}
const path = distance(home,center(1))
const runnerSpeed = 5
// One burst after a live double or triple. Ramp from a jog to a sprint over
// 0.4 seconds. Integrate the same speed curve for travel and time to the bag.
// A triple is three legs against the same throw, so its runner needs a longer
// stride to reach a close finish. See reports/sprint-third.md.
const sprintSpeed=(base?:Base)=>base===3?14:9.6
const ramp=.4
export const DASH_OPEN=38,DASH_CLOSE=108
export function dashWindow(f:Frame){
  if(!f.rackTick||!f.base||f.base===1||f.dashTick||f.play)return
  const elapsed=f.tick+1-f.rackTick
  if(elapsed<=DASH_CLOSE)return elapsed<DASH_OPEN?'ready':'go'
}
function runningDistance(ticks:number,burst:number,top:number){
  const ramped=Math.min(ramp,burst)
  // Keep the original arithmetic order for the replay's exact foot positions.
  return ticks*runnerSpeed/HZ+(top-runnerSpeed)*(ramped*ramped/(2*ramp)+burst-ramped)
}
const zero = {x:0,y:0,z:0}

function advance(a:Vec,b:Vec,metres:number){
  const t = Math.min(1,metres/(distance(a,b)||1))
  return {x:a.x+(b.x-a.x)*t,y:0,z:a.z+(b.z-a.z)*t}
}

// The offensive shot starts at the actual pitch position. Correct for its
// depth, then compress a few degrees near each lane to widen the sweet spot.
function launch(frame:Frame, variation:number, carryZone?:PitchZone){
  const offset = frame.tick-(frame.contactTick??CONTACT)
  const profile = weights[frame.weight??12]
  const lane = Math.round(offset/SIDE)
  const target = center((2-lane) as Base)
  const error = offset-lane*SIDE
  // A short reach catches the edge of an off-centre pitch. A full lean
  // squares up that same delivery. Only the launch direction changes.
  const deflection = variation * (.037 + .23*Math.sqrt(1-frame.lean))
  const centerScale = lane===0 && carryZone!==undefined ? .7 : 1
  const angle = Math.atan2(target.x-frame.ball.x,frame.ball.z-target.z)
    + (batAngle(CONTACT+offset)-lane*Math.PI/4)*(.55+.05*Math.abs(error))*centerScale + deflection + (frame.spin??0)*.018
  const carry = carryZone==='outside' && lane===1 ? 1.05 : carryZone==='middle' && lane===0 ? 1.03 : 1
  const speed = (12+frame.lean*(18+12*Math.max(0,1-Math.abs(offset)/6)))*(1-.025*Math.abs(error))*carry*profile.exit
  const lift = Math.max(0,1-Math.abs(Math.abs(offset)-9)/3)*frame.lean*profile.loft
  const hrBoost = (frame.powerLocked!=null || carryZone!==undefined) && frame.lean>=.9 && Math.abs(Math.abs(offset)-9)<=1.5
  return {x:Math.sin(angle)*speed,y:lift*(hrBoost?21.5+2*variation:19+4*variation),z:-Math.cos(angle)*speed}
}

// What the meter promises, kept. Six ticks either side of a base still meets
// its rack squarely, and the diamonds between bases clear the fence.
const BAND = 6
// `drive` is speed along the floor. Kept nearly level, so a heavier ball hits its rack harder.
const flight = {
  8: {homer:.72,oldHomer:.8,rise:1.09,drive:1.02},
  12:{homer:.76,oldHomer:.88,rise:1,drive:1},
  16:{homer:.78,oldHomer:.9,rise:.985,drive:1},
}

const pinRadius = .235
// Aim through the back row in rack-local metres. The width ends where
// the ball just brushes the outside pin (1.41 m plus the two radii).
function pocketAngle(frame:Frame,target:Vec,u:number,variation:number){
  const d = Math.min(1,Math.abs(u))
  // A hot ball has fewer playable ticks. Spend more of the outer band
  // crossing the last pin so one late tick can still graze it.
  const bend = .54+clamp((frame.plan!.speed-1.05)*2.4,0,.4)
  const path = Math.abs(u)<=1 ? u*(1+bend*(1-d)) : Math.sign(u)*(1+.54*Math.min(1,Math.abs(u)-1))
  const length = Math.hypot(target.x,target.z)
  // A side drive starts about a metre off the rack axis. Cancel its
  // sideways drift through the front rows, fading out at the corners.
  const cross = (frame.ball.z*target.x-frame.ball.x*target.z)/length
  const bias = target.x===0 ? 0 : cross*1.64/length*4*d*(1-d)
  const lateral = path*(1.41+radius+pinRadius) + variation*(.08+.18*d)-bias
  const x = target.x+(1.64*target.x-lateral*target.z)/length
  const z = target.z+(1.64*target.z+lateral*target.x)/length
  return Math.atan2(x-frame.ball.x,frame.ball.z-z)
}

/**
 * The player's swing is the same off every arm. Seven ticks either side of a base reach its rack, and a diamond is
 * two either side, which is exactly what is painted. Every lit tick goes where the light says. Pitchers are harder because of what
 * they throw, never because the target got smaller.
 */
export const SQUARE = 7
export const DIAMOND = 2
/**
 * Where a drive meets each rack, in radians off the head pin: third, second, first. Dead on the head pin splits
 * the rack, so good timing finds the pocket beside it. An early or late swing slides off it by up to `early` or `late`.
 */
const POCKET = [{at:.010,early:.034,late:.044},{at:-.009,early:.022,late:.048},{at:.006,early:.036,late:.030}] as const

function liveLaunch(frame:Frame, offset:number, variation:number, carryZone:PitchZone|undefined, batting:boolean,
                    playerPitch:boolean, legacyLock:boolean, hook?:Swing['hook'], lag=0){
  const lane = Math.round(offset/SIDE)
  const plate = frame.plate
  const rawError = offset-lane*SIDE
  // Center the best playable tick. Fade the rounding adjustment at the
  // outer row so the visible fractional edge stays in the same place.
  const width = plate?.pockets?.[lane+1]
  const delta = plate ? (frame.tick-lag-releaseTickFor(frame.contactTick!,lane*SIDE,plate))/plate.scale : rawError
  const error = width ? delta+(rawError-delta)*Math.min(.4,.5*(delta/width)**2) : rawError
  const reach = 2.5*Math.max(0,.94-frame.lean)
  // The player's own swing keeps the house drive. The narrow pockets are for the visitors.
  const own = !!frame.plan && !playerPitch
  const u = width && !own ? error/width*(1+reach) : 0
  // House pitches have a one-tick glancing edge. Planned offsets can
  // be fractional, so use the same inclusive diamond as the visual.
  const diamondError = Math.abs(Math.abs(offset)-9)
  const diamond = diamondError<=(own ? DIAMOND : 1)
  const edge = batting && !own && (frame.plan ? Math.abs(error)>BAND && !diamond : Math.abs(error)===BAND+1)
  const gap = frame.plan ? diamond : Math.abs(error)>BAND && !edge
  const weight = frame.weight??12, profile = weights[weight], power = frame.lean
  const target = center((2-lane) as Base), pocket = POCKET[clamp(lane,-1,1)+1]
  // Where the gold would be on a mistake there is nothing at all on a good pitch. Straight up, and somebody is under it.
  if(own && diamond && plate?.grounded){
    frame.popup = true
    const yaw = Math.sign(offset)*(Math.PI/8+variation*.04)
    return {x:9*Math.sin(yaw),y:12.4+variation*2,z:-9*Math.cos(yaw)}
  }
  if(frame.plan && !own && power>=.94 && diamondError>1 && diamondError<=3.5){
    frame.popup = true
    // Clip the underside. Drag drops the fly in the gap, short of all three racks.
    const yaw = Math.sign(offset)*(.45-variation*.13)
    return {x:9*Math.sin(yaw),y:12.4+variation*4.5,z:-9*Math.cos(yaw)}
  }
  // Second is 24 m away and the others 17, so its aim is held tighter.
  // Later than first starts behind the plate, close to the foul line, so it gets less rope.
  // The outside pins are 1.41 m off center at the back of the rack.
  // With 0.625 m combined radii, a 2 m glancing line can break either way.
  const aim = frame.plan && !own ? rawError*Math.PI/(4*SIDE)
    : gap ? (batAngle(CONTACT+offset)-lane*Math.PI/4)*(.55+.05*Math.abs(error))
    : edge ? Math.sign(error)*Math.atan2(2,distance(frame.ball,target)+.82)
    // Dead center finds the pocket. Every tick off it slides a little further along the rack.
    : own ? pocket.at+(error<0?-pocket.early:pocket.late)*Math.min(1,Math.abs(error)/SQUARE)**1.1
    : error*(lane===0?.0045:offset>SIDE?.0035:.0065)
  // A loaded swing through the barrel adds up to 2.4 m/s and holds the
  // same lateral spread at the distant rack. Quick swings keep their drive.
  const square = batting ? Math.max(0,1-Math.abs(error)/4)*Math.max(0,(power-.65)/.35) : 0
  // Good timing is not rolled for. Luck only moves a swing that was already off.
  const luck = own && !gap ? 1-.75*Math.max(0,1-Math.abs(error)/5) : 1
  const scatter = variation*luck*(gap?.037:.016+.015*Math.sqrt(1-power)-(lane===0?.005*square:0))
  const angle = plate?.pockets && !gap && !own ? pocketAngle(frame,target,u,variation)
    : Math.atan2(target.x-frame.ball.x,frame.ball.z-target.z)+aim+scatter+(own ? 0 : (frame.spin??0)*.018)
  const carry = carryZone==='outside' && lane===1 ? 1.05 : carryZone==='middle' && lane===0 ? 1.03 : 1
  const threshold = frame.plan && !own ? .91 : playerPitch || legacyLock ? flight[weight].oldHomer : flight[weight].homer
  const homer = diamond && power>=threshold
  if(homer && (!playerPitch || frame.plan)){
    frame.cleanExit = power>=.94
    // Optional wrist roll steers a clean-exit moonshot toward the outer floodlight towers.
    const launchAngle = angle + (frame.cleanExit && hook ? hook*.095 : 0)
    // Equal carry into the middle tiers. The clean shot keeps its weight-specific exit speed.
    const speed = frame.cleanExit ? 40*profile.exit : 30
    const y = frame.cleanExit ? flight[weight].rise*(27.5+variation) : 17.6+variation
    return {x:Math.sin(launchAngle)*speed,y,z:-Math.cos(launchAngle)*speed}
  }
  const drive = 12+(1-.35*(1-power))*(18+(gap||lane?0:12*Math.max(0,1-Math.abs(offset)/14)))
  // Beyond the barrel the ball rolls off the end of the bat. Losing
  // carry also changes the angle and speed of a one-pin deflection.
  const glancing = clamp((Math.abs(u)-.12)/.88,0,1)
  const tip = clamp((Math.abs(u)-1.08)/.24,0,1)
  const barrel = .35+.65*power
  // A pull finds the end of the bat before the swing is fully loaded.
  const rim = lane<0 ? .15+.85*power**3 : .25+.75*power**2
  const transfer = frame.plan && !own ? (gap?.82*barrel:(1-.20*glancing-.54*tip)*(rim+(barrel-rim)*square)) : 1
  const speed = homer ? 30*profile.exit
    : (drive+2.4*square)*(1-.025*Math.abs(error))*carry*flight[weight].drive*transfer
  // Off a real arm, only the diamond gets under it. A lit rack is always a drive along the lane.
  const lift = edge || own && !gap ? 0 : Math.max(0,1-Math.abs(Math.abs(offset)-9)/3)*power*profile.loft*19
  return {x:Math.sin(angle)*speed,y:homer?flight[weight].rise*(21.5+variation):lift,z:-Math.cos(angle)*speed}
}

type Options = Pick<Swing,'shift'|'pitchZone'|'weight'|'pitch'|'plan'|'deadFans'|'deadBases'|'brokenLights'>
export function createSimulation(seed:number, decisions:Decisions, opts:Options={}):Simulation{
  const random = Math.imul(seed ^ 0x51ac,0x9e3779b1) >>> 0
  const variation = random/2**31-1
  let carryZone:PitchZone|undefined
  let batting = false
  let playerPitch = false, legacyLock = false
  let pitchX:number, aimX:number, contactTick:number
  let dead = new Set(opts.deadFans)
  let brokenLights = new Set(opts.brokenLights)
  let pachinko:PachinkoState|undefined
  const frame:Frame = {
    tick:0,ball:{x:0,y:radius,z:-14},pins:BASES.flatMap(rack),
    ballVel:{x:0,y:0,z:14*HZ/CONTACT},
    fielder:{x:0,y:0,z:-18},runner:{...home},lean:0,inside:false,events:[],
  }
  function configure({shift,pitchZone:override,weight,pitch,plan}:Options){
    if(seed<=1000) plan = undefined
    playerPitch = !!pitch
    batting = seed>1000 && (!pitch || !!plan)
    if(shift){
      frame.shift = shift
      frame.fielder = {...SHIFT_POS[shift]}
    }
    frame.weight = weightForSeed(seed,weight??pitch?.weight)
    const profile = weights[frame.weight]
    const speed = plan ? profile.speed*plan.speed : pitch ? clamp(pitch.speed,.78,1.25) : profile.speed
    contactTick = Math.max(120,Math.round(CONTACT/speed))
    frame.contactTick = contactTick
    frame.arrowTick = plan ? arrowCrossing(plan,contactTick) : arrowTickFor(contactTick)
    let zone = pitchZoneFor(seed,override)
    aimX = 0
    frame.spin = 0
    if(plan){
      if(plan.bean && plan.aimX+plan.breakX>-.61) plan = {...plan,breakX:-.61-plan.aimX}
      const end = plan.aimX+plan.breakX
      zone = plan.bean || end<-.45 ? 'inside' : end>.18 ? 'outside' : 'middle'
      frame.plan = plan
      frame.plate = plateForWeight(plan,frame.weight)
      if(!pitch){
        // Location still moves the bands, by less than a band. Heat never narrows them.
        const {shift,scale} = frame.plate
        frame.plate = {shift:clamp(shift*.4,-2.5,2.5),scale:Math.max(1,scale),
          pockets:[SQUARE,SQUARE,SQUARE],diamond:DIAMOND,...plan.grounded && {grounded:true}}
      }
      frame.spin = plan.breakX/profile.hook
    } else if(pitch){
      aimX = pitch.aimX
      frame.spin = pitch.spin
      pitchX = pitch.spin*profile.hook
      const end = aimX+pitchX
      zone = end<-.45 ? 'inside' : end>.18 ? 'outside' : 'middle'
    } else {
      pitchX = zone==='inside' ? -.61 : zone==='outside' ? .24 : variation*.12
      if(seed>1000 && zone!=='inside'){
        // Bend the path without moving the advertised plate location.
        frame.spin = Math.sign(variation||1)*(.18+.24*Math.abs(variation))
        aimX = pitchX-frame.spin*profile.hook
        pitchX = frame.spin*profile.hook
      }
    }
    if(plan) rollPitch(frame,plan,contactTick)
    else frame.ballVel = {x:aimX*HZ/contactTick,y:0,z:14*HZ/contactTick}
    frame.pitchZone = zone
    frame.inside = zone==='inside'
    carryZone = seed>1000 || override ? zone : undefined
  }
  configure(opts)
  const world = new R.World({x:0,y:-9.81,z:0})
  world.timestep = 1/HZ
  world.integrationParameters.maxCcdSubsteps = 4
  const queue = new R.EventQueue(true)
  world.createCollider(R.ColliderDesc.cuboid(60,.5,60).setTranslation(0,-.5,0).setFriction(.48))
  const pins = new Map<number,Pin>()
  const bodies = frame.pins.map(pin=>{
    const {x,y,z} = pin.pos
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y,z)
      .setSleeping(true).setCcdEnabled(true).setAngularDamping(.65).setLinearDamping(.55))
    const collider = world.createCollider(R.ColliderDesc.cylinder(PIN_HEIGHT/2,pinRadius)
      .setMass(1.5).setFriction(.58).setRestitution(.24),body)
    pins.set(collider.handle,pin)
    return body
  })
  const ball = world.createRigidBody(R.RigidBodyDesc.dynamic().setCcdEnabled(true).setLinearDamping(.48))
  const initialMass = weights[frame.weight!].mass
  const sphere = world.createCollider(R.ColliderDesc.ball(radius).setMass(initialMass).setFriction(.25)
    .setRestitution(.18).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),ball)
  const corpses = new Map<number,Base>()
  const lastCorpseHit = new Map<Base,number>()
  function addCorpses(bases:readonly Base[]){
    for(const base of new Set(bases)){
      const {pos,yaw,halfExtents:h} = deadBodyPose(base)
      const collider = world.createCollider(R.ColliderDesc.cuboid(h.x,h.y,h.z)
        .setTranslation(pos.x,pos.y,pos.z).setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)})
        .setRestitution(.58).setFriction(.35).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS))
      corpses.set(collider.handle,base)
    }
  }
  let hit = 0, down = 0
  let swung = false, bailed = false, returned = false, returnContact = false
  let command:Throw|undefined
  let coastTicks = 0
  let diveOrigin:Vec|undefined
  let defenseRequired = false

  function emit(kind:GameEvent['kind'],data:Partial<GameEvent>={}){
    frame.events.push({kind,tick:frame.tick,...data})
  }
  function finish(play:Play){
    frame.play = play
    frame.windup = undefined
    if(play.result==='homer'){
      frame.cleanExit ??= false
      emit('homer',{cleanExit:frame.cleanExit})
    } else emit(play.result,play.base ? {base:play.base} : {})
    return frame
  }
  function result(kind:Play['result']){
    return finish({result:kind,tick:frame.tick,down,...(frame.base && {base:frame.base})})
  }
  // Showcase seeds without an arrow lock keep the original flight, tick for tick.
  const live = ()=>seed>1000 || frame.powerLocked!=null
  function pitch(input:Swing){
    const t = frame.tick
    if(t===1){
      configure({shift:input.shift??opts.shift,pitchZone:input.pitchZone??opts.pitchZone,
        weight:input.weight??opts.weight,pitch:input.pitch??opts.pitch,plan:input.plan??opts.plan})
      const mass = weights[frame.weight!].mass
      if(mass!==initialMass){
        sphere.setMass(mass)
        ball.recomputeMassPropertiesFromColliders()
      }
      if(input.deadFans) dead = new Set(input.deadFans)
      if(input.brokenLights) brokenLights = new Set(input.brokenLights)
      const bases = input.deadBases??opts.deadBases
      if(bases?.length) addCorpses(bases)
      emit('pitch',{weight:frame.weight})
    }
    if(!bailed && input.bailTick!=null && input.bailTick<=t){
      bailed = true
      if(frame.plan && frame.inside && !swung){
        const lead = contactTick-t
        const window = dodgeWindow(frame.plan.bean)
        if(lead>=window.to){
          const brave = lead<=window.from
          frame.dodge = {tick:t,quality:brave?'brave':'early'}
          emit('dodge',{quality:brave?1:0})
        }
      }
    }
    if(frame.powerLocked==null && (input.power!=null || input.powerTick!=null) && t>=(input.powerTick??1)){
      frame.powerLocked = clamp(input.power??powerAtTick(input.powerTick!,contactTick,frame.arrowTick),.25,1)
      // Historical balance replays override a perfect arrow tick with a weaker
      // lock. The playable meter always produces 1 at that tick.
      legacyLock = !frame.plan && input.powerTick===arrowTickFor(contactTick) && frame.powerLocked<1
      emit('powerLock',{power:frame.powerLocked})
    }
    if(!swung) frame.lean = frame.powerLocked??clamp((t-input.holdTick)/144,0,1)
    if(bailed) frame.lean = 0
    if(frame.plan) rollPitch(frame,frame.plan,contactTick)
    else {
      const u = t/contactTick
      frame.ball = {x:aimX*u+pitchX*u**2,y:radius,z:14*(u-1)}
      frame.ballVel = {x:aimX*HZ/contactTick+2*pitchX*t*HZ/contactTick**2,y:0,z:14*HZ/contactTick}
    }
    const offset = effectiveOffset(t-(input.lag??0)-contactTick,frame.plate)
    if(!swung && !bailed && input.releaseTick!=null && input.releaseTick<=t){
      swung = true
      emit('swing',{power:frame.lean})
      if(Math.abs(offset)<=WINDOW){
        hit = t
        const velocity = live()
          ? liveLaunch(frame,offset,variation,carryZone,batting,playerPitch,legacyLock,input.hook,input.lag)
          : launch(frame,variation,carryZone)
        ball.setTranslation(frame.ball,true)
        ball.applyImpulse({x:velocity.x*ball.mass(),y:velocity.y*ball.mass(),z:velocity.z*ball.mass()},true)
        // An optional wrist roll puts the drive on its running surface
        // with lateral slip. Rapier friction steers it into the pocket.
        // Lofted balls keep the same carry and the unshaped launch is exact.
        if(input.hook && !input.pitch && velocity.y===0){
          const speed=Math.hypot(velocity.x,velocity.z)
          const slip=input.hook*(frame.weight===16?3.4:frame.weight===8?4.8:4.2)
          ball.setAngvel({
            x:(velocity.z-velocity.x/speed*slip)/radius,
            y:-input.hook*9,
            z:(-velocity.x+velocity.z/speed*slip)/radius,
          },true)
        }
        frame.ballVel = {...ball.linvel()}
        const error = offset-Math.round(offset/SIDE)*SIDE
        // A diamond is a deliberate target, too. Give a centered drive the
        // same crack and camera response as a centered shot at a rack.
        const diamondError = Math.abs(Math.abs(offset)-SIDE/2)
        const timing = batting && diamondError<=1 ? diamondError : Math.abs(error)
        emit('contact',{power:frame.lean,weight:frame.weight,quality:Math.max(0,1-timing/(SIDE/2)),
          ...(frame.cleanExit!=null && {cleanExit:frame.cleanExit})})
        if(frame.popup) emit('popup',{weight:frame.weight})
        return frame
      }
    }
    if(frame.plan && frame.inside && !swung){
      if(t>=contactTick && !frame.dodge) return result('death')
    } else if(frame.inside && !swung && t>=contactTick+12 && frame.lean>.72) return result('death')
    if(offset>WINDOW){
      if(frame.dodge?.quality==='brave') return finish({result:'taken',tick:t,down,dodged:true})
      return result(swung?'whiff':'taken')
    }
    return frame
  }

  function integrate(){
    world.step(queue)
    // Initial floor contacts wake the rack. Settle once before the ball can reach it.
    if(!frame.play && frame.tick===hit+1) bodies.forEach(body=>body.sleep())
    if(ball.isEnabled()){
      frame.ball = {...ball.translation()}
      frame.ballVel = {...ball.linvel()}
    }
    queue.drainCollisionEvents((a,b,started)=>{
      if(frame.play || !started || (a!==sphere.handle && b!==sphere.handle)) return
      const other = a===sphere.handle ? b : a
      const base = corpses.get(other)
      if(base){
        if(frame.tick-(lastCorpseHit.get(base)??-Infinity)>=18){
          lastCorpseHit.set(base,frame.tick)
          emit('corpseHit',{base,pos:{...frame.ball},weight:frame.weight})
        }
        return
      }
      const pin = pins.get(other)
      if(!pin) return
      if(!frame.base){
        frame.base = pin.base
        frame.rackTick=frame.tick
        frame.arrivalTick = hit+Math.ceil(path*pin.base*HZ/runnerSpeed)
        frame.originalArrivalTick = frame.arrivalTick
        emit('rack',{base:pin.base,id:pin.id})
      } else if(returned && !returnContact && pin.base===frame.base){
        returnContact = true
        // Defense earns an out only if at least one standing pin is still upright (not already flopped past ~35°).
        defenseRequired = frame.pins.some(p=>p.base===frame.base && !p.down && 1-2*(p.rot.x*p.rot.x+p.rot.z*p.rot.z)>.82)
      }
    })
    bodies.forEach((body,i)=>{
      if(body.isSleeping()) return
      const pin = frame.pins[i]
      pin.pos = {...body.translation()}
      pin.rot = {...body.rotation()}
      if(frame.play) return
      // Local up dotted with world up. A fall is latched at 60 degrees.
      const {x,z} = pin.rot
      if(!pin.down && 1-2*(x*x+z*z)<=.5){
        pin.down = true
        if(pin.base===frame.base) down++
        emit('pin',{base:pin.base,id:pin.id})
      }
    })
  }

  function checkPitcher(){
    const {ball:p,ballVel:v,tick} = frame
    // Intersect the last step with the pitcher's plane. Slower balls
    // give him four tenths of a second to get off the rubber.
    if(!v || v.z>=0 || p.z>MOUND.z || p.z-v.z/HZ<=MOUND.z || tick-hit>48 || p.y>1.9) return
    const dx = p.x+(MOUND.z-p.z)*v.x/v.z-MOUND.x
    const speed = Math.hypot(v.x,v.z)
    // Square drives to second come back again and again off the player's bat. He gets out of the way of most.
    const own = !playerPitch, luck = (random>>>5)%100
    if(Math.abs(dx)>(own?.4:radius+.30) || speed<33 || own && luck>=15) return
    const dir = {x:v.x/speed,y:0,z:v.z/speed}
    const fatal = speed>=35.5 && (own?luck<3:Math.abs(dx)<.045)
    frame.pitcherDown = {tick,pos:{...MOUND},dir,fatal}
    emit('pitcherHit',{pos:{...MOUND},power:clamp(speed/38,0,1),weight:frame.weight})
    // The low carom stays on the running surface. A high bounce here
    // also struck the fielder, stripping most of a square drive's speed.
    // He never costs the player a good swing. The drive goes through him and on to second.
    const kick = own ? 0 : dx*.025+Math.sign(dx||variation)*.014, keep = own ? .98 : .76
    ball.setLinvel({x:keep*v.x-kick*v.z,y:own?Math.max(0,v.y):.95,z:keep*v.z+kick*v.x},true)
    frame.ballVel = {...ball.linvel()}
  }

  function checkFielder(){
    const {ball:p,fielder,ballVel:v,tick} = frame
    if(!v || p.y>1.85) return
    const speed = Math.hypot(v.x,v.z)
    const d = distance(p,fielder)
    const airborne = p.y>radius+.08 && speed>=18 && d<=radius+.38
    const sideShift = (frame.shift==='left' || frame.shift==='right') && speed>=22 && d<=radius+.38
    // A center fielder only gets obliterated on a blistering near-max rocket straight through the box;
    // normal off-center or moderate-power grounders let second-base spare races play out.
    const rocket = speed>=33 && frame.lean>=.96 && d<=radius+.36 && Math.abs(effectiveOffset(hit-contactTick,frame.plate))<=1
    if(!airborne && !sideShift && !rocket) return
    const dir = {x:v.x/speed,y:0,z:v.z/speed}
    frame.fielderDown = {tick,pos:{...fielder},dir}
    emit('fielderHit',{pos:{...fielder},power:clamp(speed/35,.4,1),weight:frame.weight})
    // Carom away from the side of the torso that took the hit.
    const side = (p.x-fielder.x)*dir.z-(p.z-fielder.z)*dir.x
    const kick = .08*side
    ball.setLinvel({x:.68*v.x+kick*v.z,y:1.8,z:.68*v.z-kick*v.x},true)
    frame.ballVel = {...ball.linvel()}
  }

  function chase(base:Base,arrivalTick:number){
    const p = frame.ball
    frame.fielder = advance(frame.fielder,p,10/HZ)
    if(distance(frame.fielder,p)>.72 || p.y>1.1) return
    ball.setEnabled(false)
    frame.ballVel = {...zero}
    const standing:Pin[] = [], fallen:Pin[] = []
    frame.pins.forEach((pin,i)=>{
      if(pin.base!==base) return
      const group = pin.down ? fallen : standing
      group.push({...pin,pos:{...pin.pos},rot:{...pin.rot},vel:{...bodies[i].linvel()}})
    })
    command = decisions.decide({base,arrivalTick,seed,tick:frame.tick,ball:{...p},standing,fallen})
    telegraph(base)
    emit('pickup',{base,releaseTick:command.releaseTick,target:{...frame.windup!.target}})
  }

  /** Show where the throw is going before it goes. */
  function telegraph(base:Base){
    const p = frame.ball, {velocity:v,releaseTick} = command!, startTick = frame.windup?.startTick??frame.tick
    const rackCenter = center(base)
    const speed = Math.hypot(v.x,v.z)
    const scale = speed ? distance(p,rackCenter)/speed : 0
    const target = speed ? {x:p.x+scale*v.x,y:0,z:p.z+scale*v.z} : rackCenter
    frame.windup = {startTick,releaseTick,target}
  }

  function reflect(base:Base,nx:number,nz:number){
    const v = ball.linvel()
    const outward = v.x*nx+v.z*nz
    if(outward<=0) return
    ball.setLinvel({x:v.x-1.5*outward*nx,y:v.y,z:v.z-1.5*outward*nz},true)
    frame.ballVel = {...ball.linvel()}
    emit('bounds',{base})
  }

  function updateDive(base:Base,arrival:number,diveTick?:number){
    const {tick} = frame
    if(!diveOrigin && diveTick!=null && diveTick<=tick){
      const remaining = arrival-tick
      const early = remaining>DIVE_MAX
      const deltaTicks = early ? DIVE_PENALTY : remaining<DIVE_MIN ? tick-arrival : -DIVE_GAIN
      diveOrigin = {...frame.runner}
      frame.dive = {tick,quality:early?'early':'perfect',deltaTicks}
      arrival = Math.max(tick,arrival+deltaTicks)
      frame.arrivalTick = arrival
      emit('dive',{base,quality:early?0:1})
    }
    if(diveOrigin && frame.dive){
      const goal = center(base)
      const start = frame.dive.tick
      frame.runner = tick>=arrival ? goal :
        advance(diveOrigin,goal,distance(diveOrigin,goal)*(tick-start)/(arrival-start))
    }
    return arrival
  }

  function step(input:Swing){
    frame.events = []
    if(frame.play) return frame
    frame.tick++
    if(!hit) return pitch(input)
    integrate()
    const {tick,base,ball:p} = frame
    if(frame.plan && !base && !frame.pitcherDown) checkPitcher()
    if(!frame.popup && live() && !legacyLock && !frame.fielderDown && !returned && tick>hit+4) checkFielder()
    const elapsed=(tick-hit)/HZ,top=sprintSpeed(base)
    if(base && base>1 && frame.rackTick && !frame.dashTick && !frame.dive && input.dashTick===tick){
      const sinceRack=tick-frame.rackTick
      if(sinceRack>=DASH_OPEN && sinceRack<=DASH_CLOSE){
        frame.dashTick=tick
        const left=path*base-elapsed*runnerSpeed
        const rampMeters=ramp*(top+runnerSpeed)/2
        frame.arrivalTick=tick+Math.ceil(HZ*(ramp+(left-rampMeters)/top))
      }
    }
    const travel=runningDistance(tick-hit,frame.dashTick?(tick-frame.dashTick)/HZ:0,top)
    const leg = Math.min((base??3)-1,Math.floor(travel/path))
    frame.runner = advance(leg ? center(leg as Base) : home,center((leg+1) as Base),travel-leg*path)
    const range = distance(home,p)
    if(!base || !frame.arrivalTick){
      // Give the fielder a short read on the direction. The ball remains live
      // until the first rack has been contacted, even on a slow roller.
      if(!frame.fielderDown && tick-hit>=48){
        // When shaded over second, leave a glancing drive a lane to pass.
        // A ball straight at the chest gives the fielder no side to pick.
        const dx = p.x-frame.fielder.x
        if(live() && !legacyLock && frame.shift==='center' && Math.abs(dx)>.45 && Math.abs(p.x)<3 && p.z>frame.fielder.z-1){
          frame.fielder = advance(frame.fielder,{...p,x:p.x-Math.sign(dx)},10/HZ)
        } else frame.fielder = advance(frame.fielder,p,10/HZ)
      }
      if(frame.popup && frame.ballVel!.y<0){
        if(p.y<=2 && distance(frame.fielder,p)<=.72){
          ball.setEnabled(false)
          frame.ballVel = {...zero}
          emit('catch',{pos:{...p}})
          return finish({result:'miss',tick,down,caught:true})
        }
        if(p.y<=radius+.02) return result('miss')
      }
      // A late swing starts behind home. Give a ball coming back
      // across the line time to reach the outside pins at first.
      if(Math.abs(p.x)>-p.z*1.24 && range>(frame.plan && p.x>0?19:11)){
        emit('bounds')
        return result('foul')
      }
      if(range>=FENCE || tick-hit>=4*HZ || (tick-hit>HZ && Math.hypot(ball.linvel().x,ball.linvel().z)<1)){
        emit('bounds')
        return result(range>=FENCE && p.y>1.8?'homer':'miss')
      }
      return frame
    }
    const arrivalTick = updateDive(base,frame.arrivalTick,input.diveTick)
    if(tick===arrivalTick) emit('arrival',{base})
    if(down===10 && (!returnContact || !defenseRequired)) return result('clear')
    if(down===10 || tick>=arrivalTick){
      return finish(decisions.resolve({base,arrivalTick,tick,down,clearTick:down===10?tick:undefined}))
    }
    if(!command){
      if(range>=FENCE) reflect(base,p.x/range,p.z/range)
      if(Math.abs(p.x)+p.z>10.5) reflect(base,Math.sign(p.x)*Math.SQRT1_2,Math.SQRT1_2)
      if(p.z>2.5) reflect(base,0,1)
      if(!frame.fielderDown) chase(base,arrivalTick)
    }
    // A recorded call reserves the ball even when the house windup would finish first.
    // Read speed at release so trials can run during the eight ticks of the arm swing.
    if(command && !returned && input.relay){
      const {tick:due,angle,speed=RELAY_SPEED} = input.relay
      const earliest=frame.windup!.startTick+RELAY_DRAW
      if(due<=earliest+(seed>1000?AIM_TICKS:0)){
        const releaseTick=Math.max(earliest,due)
        if(tick<(due<=earliest?due:releaseTick-RELAY_DRAW))return frame
        command={releaseTick,velocity:{x:Math.sin(angle)*speed,y:0,z:Math.cos(angle)*speed}}
        telegraph(base)
      }
    }
    if(command && !returned && tick>=command.releaseTick){
      returned = true
      ball.setEnabled(true)
      ball.setAngvel(zero,true)
      ball.setLinvel(command.velocity,true)
      frame.ballVel = {...ball.linvel()}
      frame.windup = undefined
      emit('return',{base})
    }
    return frame
  }
  /** Copy the field as it will be when the throw leaves, then roll one line at a time through it. Same bodies, same steps, same answer. */
  function scout():Scout|null{
    const {base,windup,arrivalTick} = frame
    if(!base || !windup || !arrivalTick || returned || frame.play) return null
    const up = frame.pins.flatMap((pin,i)=>pin.base===base && !pin.down ? [bodies[i].handle] : [])
    const release = frame.tick+RELAY_DRAW, latest = Math.min(arrivalTick-release-1,120)
    if(latest<=0) return null
    /** Take out of `standing` whatever has just gone past the angle that counts as down. */
    const fell = (on:R.World,standing:Set<number>)=>{
      for(const handle of standing){
        const {x,z} = on.getRigidBody(handle).rotation()
        if(1-2*(x*x+z*z)<=.5) standing.delete(handle)
      }
    }
    /** Whatever is still up is at rest and the ball has gone by. Giving up here can only miss a chance, never promise a bad one. */
    const settled = (on:R.World,standing:Set<number>,thrown:R.RigidBody)=>{
      const b = thrown.translation()
      for(const handle of standing){
        const pin = on.getRigidBody(handle), p = pin.translation(), v = pin.linvel(), w = pin.angvel()
        if(v.x*v.x+v.z*v.z+w.x*w.x+w.z*w.z>.03 || Math.hypot(b.x-p.x,b.z-p.z)<1.2) return false
      }
      return true
    }
    const start=world.takeSnapshot(),contacts=new R.EventQueue(true)
    let field:Uint8Array|undefined, waiting:Set<number>|undefined
    /** The umpire's test for whether a throw still had anything to do. */
    const upright = (on:R.World,standing:Set<number>)=>[...standing].some(handle=>{
      const {x,z} = on.getRigidBody(handle).rotation()
      return 1-2*(x*x+z*z)>.82
    })
    function* roll(angle:number,speed=RELAY_SPEED):Generator<undefined,number,void>{
      const trial = R.World.restoreSnapshot(field??start), standing = new Set(waiting??up), thrown = trial.getRigidBody(ball.handle)
      try{
        // Share the actual release pose between speeds. Include the arm swing in
        // the time budget and tolerate abandoning a trial halfway through it.
        if(!field){
          for(let i=0;i<RELAY_DRAW;i++){
            trial.step()
            fell(trial,standing)
            yield
          }
          field=trial.takeSnapshot()
          waiting=new Set(standing)
        }
        if(!standing.size)return 1
        // Whatever an abandoned throw left behind is not this one's.
        contacts.clear()
        thrown.setEnabled(true)
        thrown.setAngvel(zero,true)
        thrown.setLinvel({x:Math.sin(angle)*speed,y:0,z:Math.cos(angle)*speed},true)
        // A rack that finishes itself off is the batter's. The throw has to get there while something is still up.
        let hit = false, earned = false, up = upright(trial,standing)
        for(let i=0;i<latest && standing.size;i++){
          trial.step(contacts)
          if(!hit) contacts.drainCollisionEvents((a,b,started)=>{
            const other = a===sphere.handle ? b : b===sphere.handle ? a : undefined
            if(hit || !started || other===undefined || pins.get(other)?.base!==base) return
            hit = true;earned = up
          })
          fell(trial,standing)
          if(!hit) up = upright(trial,standing)
          if(i>=36 && i%6===0 && settled(trial,standing,thrown)) break
          if(i%3===2) yield
        }
        return earned ? standing.size : Math.max(1,standing.size)
      } finally { trial.free() }
    }
    return {
      roll,
      left(angle,speed){
        const throwing = roll(angle,speed)
        for(;;){const {done,value} = throwing.next(); if(done) return value as number}
      },
      doomed(ticks){
        const trial = R.World.restoreSnapshot(start), standing = new Set(up)
        for(let i=0;i<ticks && standing.size;i++){trial.step();fell(trial,standing)}
        trial.free()
        return !standing.size
      },
      dispose(){contacts.free()},
    }
  }
  function coast(){
    if(!frame.play) return frame
    if(frame.events.length) frame.events = []
    const homer = frame.play.result==='homer'
    if(coastTicks>=(homer?5:3)*HZ) return frame
    coastTicks++
    // Keep the ruling clock frozen. Only body poses and visual motion advance.
    if(homer){
      frame.coastTick = frame.tick + coastTicks
      if(frame.cleanExit){
        const prevX = frame.ball.x, prevY = frame.ball.y, prevZ = frame.ball.z
        stepFlight(frame.ball,frame.ballVel!,1/HZ)
        if(!frame.lightHit){
          const bx = frame.ball.x, by = frame.ball.y, bz = frame.ball.z
          for(const light of STADIUM_LIGHTS){
            if(light.side || brokenLights.has(light.id)) continue
            const cos = Math.cos(light.yaw), sin = Math.sin(light.yaw)
            const pz = (prevX-light.x)*sin + (prevZ-light.z)*cos
            const cz = (bx-light.x)*sin + (bz-light.z)*cos
            // Check crossing or passage through the lamp bank's plane.
            const crossed = (pz>=0 && cz<=0) || (pz<=0 && cz>=0)
            const inDepth = Math.abs(cz)<=2.2
            if(!crossed && !inDepth) continue
            const t = crossed && Math.abs(cz-pz)>1e-6 ? clamp(-pz/(cz-pz),0,1) : 1
            const hx = prevX+(bx-prevX)*t, hy = prevY+(by-prevY)*t, hz = prevZ+(bz-prevZ)*t
            const lx = (hx-light.x)*cos - (hz-light.z)*sin
            const ly = hy-light.bankPos.y
            if(Math.abs(lx)<=light.halfW && Math.abs(ly)<=light.halfH){
              brokenLights.add(light.id)
              const pos = {x:hx,y:hy,z:hz}
              frame.lightHit = {light:light.id,tick:frame.coastTick,pos}
              emit('lightHit',{tick:frame.coastTick,light:light.id,pos,weight:frame.weight})
              break
            }
          }
        }
        return frame
      }
      pachinko ??= {pos:{...frame.ball},vel:{...frame.ballVel!},weight:frame.weight!,seed,
        combo:0,dead,lastHitTick:-Infinity,controlled:live() && !playerPitch}
      const fan = stepBleacherPachinko(pachinko,frame.coastTick,1/HZ)
      frame.ball = {...pachinko.pos}
      frame.ballVel = {...pachinko.vel}
      if(fan){
        frame.fanHits ??= []
        frame.fanHits.push(fan)
        const {tick,seat,section,combo,pos} = fan
        emit('fanHit',{tick,seat,section,combo,pos,weight:frame.weight})
      }
    } else if(hit) integrate()
    else if(frame.play.result==='death' && frame.ballVel){
      const v = frame.ballVel
      frame.ball.x += v.x/HZ
      frame.ball.z += v.z/HZ
      frame.ballVel = {x:v.x*.995,y:0,z:v.z*.995}
    }
    if(frame.base && (frame.play.result==='safe' || frame.play.result==='clear')){
      const goal = center(frame.base)
      const remaining = 3*HZ-coastTicks+1
      frame.runner = advance(frame.runner,goal,Math.max(runnerSpeed/HZ,distance(frame.runner,goal)/remaining))
    }
    return frame
  }
  return {frame,step,coast,scout,dispose(){queue.free();world.free()}}
}

// After await initEngine(), replay({seed:1,holdTick:0,releaseTick:180}, decisions).
// All times are absolute 120 Hz ticks. Return velocity is in metres per second.
export function replay(input:Swing,d:Decisions){
  const s=createSimulation(input.seed,d),events:Frame['events']=[]
  try {
    while(!s.frame.play && s.frame.tick<2400)events.push(...s.step(input).events)
    if(!s.frame.play) throw new Error('Simulation exceeded 20 seconds')
    return {play:s.frame.play,events}
  } finally {
    s.dispose()
  }
}
