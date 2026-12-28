import R from '@dimforge/rapier3d-compat'
import {
  BALL_RADIUS as radius, BASES, center, CONTACT, FENCE, HZ, PIN_HEIGHT, rack,
  type Base, type Decisions, type Frame, type GameEvent, type Pin, type Play,
  type Simulation, type Swing, type Throw, type Vec,
} from '../contracts'

let ready: Promise<void> | undefined
export async function initEngine(){
  await (ready ??= R.init())
}

export const WINDOW = 24
export const SIDE = 18
export function batAngle(tick:number){
  return (tick-CONTACT)*Math.PI/(4*SIDE)
}

const distance = (a:Vec,b:Vec) => Math.hypot(a.x-b.x,a.z-b.z)
const home = {x:0,y:0,z:0}
const path = distance(home,center(1))
const runnerSpeed = 6
const zero = {x:0,y:0,z:0}

function advance(a:Vec,b:Vec,metres:number){
  const t = Math.min(1,metres/(distance(a,b)||1))
  return {x:a.x+(b.x-a.x)*t,y:0,z:a.z+(b.z-a.z)*t}
}

// The offensive shot starts at the actual pitch position. Correct for its
// depth, then compress a few degrees near each lane to widen the sweet spot.
function launch(frame:Frame, variation:number){
  const offset = frame.tick-CONTACT
  const lane = Math.round(offset/SIDE)
  const target = center((2-lane) as Base)
  const error = offset-lane*SIDE
  // A short reach catches the edge of an off-centre pitch. A full lean
  // squares up that same delivery. Only the launch direction changes.
  const deflection = variation * (.037 + .23*Math.sqrt(1-frame.lean))
  const angle = Math.atan2(target.x-frame.ball.x,frame.ball.z-target.z)
    + (batAngle(frame.tick)-lane*Math.PI/4)*(.55+.05*Math.abs(error)) + deflection
  const speed = (12+18*frame.lean)*(1-.025*Math.abs(error))
  const lift = Math.max(0,1-Math.abs(Math.abs(offset)-9)/3)*frame.lean
  return {x:Math.sin(angle)*speed,y:lift*(19+4*variation),z:-Math.cos(angle)*speed}
}

export function createSimulation(seed:number, decisions:Decisions):Simulation{
  const random = Math.imul(seed ^ 0x51ac,0x9e3779b1) >>> 0
  const variation = random/2**31-1
  const frame:Frame = {
    tick:0,ball:{x:0,y:radius,z:-14},pins:BASES.flatMap(rack),
    fielder:{x:0,y:0,z:-18},runner:{...home},lean:0,inside:seed%5===0,events:[],
  }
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
    const collider = world.createCollider(R.ColliderDesc.cylinder(PIN_HEIGHT/2,.235)
      .setMass(1.5).setFriction(.58).setRestitution(.24),body)
    pins.set(collider.handle,pin)
    return body
  })
  const ball = world.createRigidBody(R.RigidBodyDesc.dynamic().setCcdEnabled(true).setLinearDamping(.48))
  const sphere = world.createCollider(R.ColliderDesc.ball(radius).setMass(6).setFriction(.25)
    .setRestitution(.18).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),ball)
  let hit = 0, down = 0
  let swung = false, bailed = false, returned = false
  let command:Throw|undefined

  function emit(kind:GameEvent['kind'],data:Partial<GameEvent>={}){
    frame.events.push({kind,tick:frame.tick,...data})
  }
  function finish(play:Play){
    frame.play = play
    emit(play.result,play.base ? {base:play.base} : {})
    return frame
  }
  function result(kind:Play['result']){
    return finish({result:kind,tick:frame.tick,down,...(frame.base && {base:frame.base})})
  }
  function pitch(input:Swing){
    const t = frame.tick
    if(t===1) emit('pitch')
    if(input.bailTick!=null && input.bailTick<=t) bailed = true
    if(!swung) frame.lean = Math.max(0,Math.min(1,(t-input.holdTick)/144))
    if(bailed) frame.lean = 0
    frame.ball = {x:(frame.inside ? -.61 : variation*.12)*(t/CONTACT)**2,y:radius,z:14*(t/CONTACT-1)}
    if(!swung && !bailed && input.releaseTick!=null && input.releaseTick<=t){
      swung = true
      emit('swing',{power:frame.lean})
      if(Math.abs(t-CONTACT)<=WINDOW){
        hit = t
        const velocity = launch(frame,variation)
        ball.setTranslation(frame.ball,true)
        ball.applyImpulse({x:velocity.x*ball.mass(),y:velocity.y*ball.mass(),z:velocity.z*ball.mass()},true)
        emit('contact',{power:frame.lean})
        return frame
      }
    }
    if(frame.inside && t>=CONTACT+12 && frame.lean>.72) return result('death')
    if(t>CONTACT+WINDOW) return result(swung?'whiff':'taken')
    return frame
  }

  function integrate(){
    world.step(queue)
    // Initial floor contacts wake the rack. Settle once before the ball can reach it.
    if(frame.tick===hit+1) bodies.forEach(body=>body.sleep())
    frame.ball = {...ball.translation()}
    queue.drainCollisionEvents((a,b,started)=>{
      if(!started || frame.base || (a!==sphere.handle && b!==sphere.handle)) return
      const pin = pins.get(a===sphere.handle ? b : a)
      if(!pin) return
      frame.base = pin.base
      frame.arrivalTick = hit+Math.ceil(path*pin.base*HZ/runnerSpeed)
      emit('rack',{base:pin.base,id:pin.id})
    })
    bodies.forEach((body,i)=>{
      if(body.isSleeping()) return
      const pin = frame.pins[i]
      pin.pos = {...body.translation()}
      pin.rot = {...body.rotation()}
      // Local up dotted with world up. A fall is latched at 60 degrees.
      const {x,z} = pin.rot
      if(!pin.down && 1-2*(x*x+z*z)<=.5){
        pin.down = true
        if(pin.base===frame.base) down++
        emit('pin',{base:pin.base,id:pin.id})
      }
    })
  }

  function chase(base:Base,arrivalTick:number){
    const p = frame.ball
    frame.fielder = advance(frame.fielder,p,10/HZ)
    if(distance(frame.fielder,p)>.72 || p.y>1.1) return
    emit('pickup',{base})
    ball.setEnabled(false)
    command = decisions.decide({base,arrivalTick,seed,tick:frame.tick,ball:{...p},
      standing:frame.pins.filter(pin=>pin.base===base && !pin.down)
        .map(pin=>({...pin,pos:{...pin.pos},rot:{...pin.rot}}))})
  }

  function step(input:Swing){
    frame.events = []
    if(frame.play) return frame
    frame.tick++
    if(!hit) return pitch(input)
    integrate()
    const {tick,base,arrivalTick,ball:p} = frame
    const travel = (tick-hit)*runnerSpeed/HZ
    const leg = Math.min((base??3)-1,Math.floor(travel/path))
    frame.runner = advance(leg ? center(leg as Base) : home,center((leg+1) as Base),travel-leg*path)
    const range = distance(home,p)
    if(!base || !arrivalTick){
      // Give the fielder a short read on the direction. The ball remains live
      // until the first rack has been contacted, even on a slow roller.
      if(tick-hit>=48) frame.fielder = advance(frame.fielder,p,10/HZ)
      if(Math.abs(p.x)>-p.z*1.24 && range>11){
        emit('bounds')
        return result('foul')
      }
      if(range>=FENCE || tick-hit>=4*HZ || (tick-hit>HZ && Math.hypot(ball.linvel().x,ball.linvel().z)<1)){
        emit('bounds')
        return result(range>=FENCE && p.y>1.8?'homer':'miss')
      }
      return frame
    }
    if(tick===arrivalTick) emit('arrival',{base})
    if(down===10 && !returned) return result('clear')
    if(down===10 || tick>=arrivalTick){
      return finish(decisions.resolve({base,arrivalTick,tick,down,clearTick:down===10?tick:undefined}))
    }
    // A ball already in play caroms off the outfield wall.
    if(range>=FENCE && !command){
      const v = ball.linvel()
      const outward = (v.x*p.x+v.z*p.z)/range
      if(outward>0){
        emit('bounds',{base})
        ball.setLinvel({x:v.x-1.5*outward*p.x/range,y:v.y,z:v.z-1.5*outward*p.z/range},true)
      }
    }
    if(!command) chase(base,arrivalTick)
    if(command && !returned && tick>=command.releaseTick){
      returned = true
      ball.setEnabled(true)
      ball.setAngvel(zero,true)
      ball.setLinvel(command.velocity,true)
      emit('return',{base})
    }
    return frame
  }
  return {frame,step,dispose(){queue.free();world.free()}}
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
