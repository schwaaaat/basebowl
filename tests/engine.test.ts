import test from 'node:test'
import assert from 'node:assert/strict'
import { center, FENCE, HZ, type Decisions, type GameEvent, type Swing } from '../src/contracts'
import { decide } from '../src/defense'
import { resolve } from '../src/rules'
import { createSimulation, initEngine, replay } from '../src/engine'

await initEngine()
const decisions:Decisions = {
  decide({tick,ball,standing}){
    const target = standing[0].pos
    const x = target.x-ball.x, z = target.z-ball.z
    const scale = 16/Math.hypot(x,z)
    return {releaseTick:tick+24,velocity:{x:x*scale,y:0,z:z*scale}}
  },
  resolve({base,tick,down,arrivalTick,clearTick}){
    return {base,tick,down,result:clearTick!==undefined && clearTick<arrivalTick?'out':'safe'}
  }
}
const swing = (releaseTick:number|null,seed=1,holdTick=0):Swing=>({seed,holdTick,releaseTick})

function live(input:Swing){
  const sim = createSimulation(input.seed,{decide,resolve})
  function until(kind:GameEvent['kind']){
    while(!sim.frame.play && sim.frame.tick<2400){
      const frame = sim.step(input)
      if(frame.events.some(e=>e.kind===kind)) return frame
    }
    assert.fail(`Missing ${kind}`)
  }
  return {...sim,until}
}

test('homer coasts beyond the fence while the ruling and gameplay clock stay frozen',()=>{
  const input = swing(171)
  const sim = live(input)
  try {
    const frame = sim.until('homer')
    const play = structuredClone(frame.play)
    const range = ()=>Math.hypot(frame.ball.x,frame.ball.z)
    const crossing = range()
    assert.ok(crossing>=FENCE)
    for(let i=0;i<30;i++) assert.deepEqual(sim.coast!().events,[])
    assert.ok(range()>crossing+1)
    assert.deepEqual(frame.play,play)
    assert.equal(frame.tick,play!.tick)
    const frozen = structuredClone(frame)
    assert.deepEqual(sim.step(input),frozen)
  } finally { sim.dispose() }
})

test('clear lets pins settle and runner finish without scoring again',()=>{
  const sim = live(swing(162))
  try {
    const frame = sim.until('clear')
    const before = structuredClone(frame)
    assert.equal(frame.windup,undefined)
    for(let i=0;i<3*HZ;i++) assert.deepEqual(sim.coast!().events,[])
    assert.notDeepEqual(frame.pins,before.pins)
    assert.deepEqual(frame.pins.map(p=>p.down),before.pins.map(p=>p.down))
    assert.deepEqual(frame.play,before.play)
    assert.deepEqual(frame.runner,center(3))
    const settled = structuredClone(frame)
    assert.deepEqual(sim.coast!(),settled)
  } finally { sim.dispose() }
})

test('inside pitch rolls through the box after death',()=>{
  const sim = live(swing(200,5))
  try {
    const frame = sim.until('death')
    const {x,z} = frame.ball
    const speed = frame.ballVel!.z
    sim.coast!()
    assert.ok(frame.ball.x<x && frame.ball.z>z && frame.ballVel!.z<speed)
    assert.deepEqual(frame.events,[])
  } finally { sim.dispose() }
})

test('pitch, contact, pickup and release expose the live motion and commanded line',()=>{
  const sim = live(swing(178))
  try {
    const frame = sim.until('pitch')
    const pitch = structuredClone(frame)
    assert.deepEqual(sim.coast!(),pitch)
    assert.equal(frame.ballVel!.z,14*HZ/180)
    sim.until('contact')
    assert.equal(frame.events.find(e=>e.kind==='contact')!.quality,1-2/9)
    assert.ok(frame.ballVel!.z<0)
    sim.until('pickup')
    const pickup = frame.events.find(e=>e.kind==='pickup')!
    const {startTick,releaseTick,target} = frame.windup!
    assert.equal(startTick,pickup.tick)
    assert.equal(releaseTick,pickup.releaseTick)
    assert.deepEqual(target,pickup.target)
    assert.equal(target.y,0)
    assert.deepEqual(frame.ballVel,{x:0,y:0,z:0})
    const dx = target.x-frame.ball.x, dz = target.z-frame.ball.z
    assert.ok(Math.abs(Math.hypot(dx,dz)-Math.hypot(frame.ball.x,frame.ball.z+24))<1e-6)
    sim.until('return')
    assert.equal(frame.tick,releaseTick)
    assert.equal(frame.windup,undefined)
    const v = frame.ballVel!
    assert.ok(dx*v.x+dz*v.z>0 && Math.abs(dx*v.z-dz*v.x)<1e-4)
    sim.until('safe')
    assert.deepEqual(frame.pins.filter(p=>p.base===2&&!p.down).map(p=>p.id),[2,10])
  } finally { sim.dispose() }
})

test('third-base deflection reflects inward at the side stands before pickup',()=>{
  const input = swing(159)
  const sim = live(input)
  try {
    sim.until('rack')
    const frame = sim.until('bounds')
    assert.equal(frame.base,3)
    assert.ok(Math.hypot(frame.ball.x,frame.ball.z)<FENCE)
    assert.ok(-frame.ball.x+frame.ball.z>10.5)
    assert.ok(-frame.ballVel!.x+frame.ballVel!.z<0)
    for(let i=0;i<4;i++) sim.step(input)
    assert.ok(-frame.ball.x+frame.ball.z<10.5)
  } finally { sim.dispose() }
})

test('full-speed releases select third, second and first through actual contacts',()=>{
  for(const [tick,base] of [[162,3],[180,2],[198,1]]){
    const {play,events} = replay(swing(tick),decisions)
    assert.equal(play.base,base)
    assert.equal(events.find(e=>e.kind==='contact')?.tick,tick)
    const rack = events.find(e=>e.kind==='rack')!
    assert.ok(rack.tick>tick && rack.base===base)
    const fallen = events.filter(e=>e.kind==='pin' && e.base===base)
    assert.ok(fallen.length>0 && fallen.every(e=>e.tick>=rack.tick))
    assert.equal(new Set(fallen.map(e=>e.id)).size,play.down)
    assert.equal(fallen.length,play.down)
  }
})

test('near misses, foul gutters, short holds, and inside pitch bail',()=>{
  for(const tick of [155,205]) assert.equal(replay(swing(tick),decisions).play.result,'whiff')
  for(const tick of [156,204]) assert.equal(replay(swing(tick),decisions).play.result,'foul')
  assert.equal(replay(swing(null,5),decisions).play.result,'death')
  assert.equal(replay({...swing(null,5),bailTick:191},decisions).play.result,'taken')
  const weak = replay(swing(180,1,179),decisions)
  assert.ok(weak.events.find(e=>e.kind==='contact')!.power!<.1)
  assert.equal(weak.play.result,'miss')
})

test('untouched racks stay upright throughout a live race and falls require tilt',()=>{
  const sim = createSimulation(1,decisions)
  try {
    const idle = ()=>sim.frame.pins.filter(p=>p.base!==2)
    const start = structuredClone(idle())
    while(!sim.frame.play && sim.frame.tick<1000){
      const frame = sim.step(swing(180))
      for(const event of frame.events.filter(e=>e.kind==='pin')){
        const {x,z} = frame.pins.find(p=>p.base===event.base && p.id===event.id)!.rot
        assert.ok(1-2*(x*x+z*z)<=.5)
      }
    }
    assert.ok(sim.frame.tick>6*HZ)
    idle().forEach(({pos,rot,down},i)=>{
      const p = start[i].pos
      const drift = Math.hypot(pos.x-p.x,pos.y-p.y,pos.z-p.z)
      assert.ok(drift<.01 && Math.hypot(rot.x,rot.z)<.01 && !down,JSON.stringify({drift,rot,down}))
    })
    assert.equal(sim.frame.events[0].kind,'arrival')
    assert.deepEqual(sim.step(swing(180)).events,[])
  } finally { sim.dispose() }
})

test('live inputs grouped by render rate match advance replay including the return',()=>{
  const input = swing(181)
  const expected = replay(input,decisions)
  const pickup = expected.events.find(e=>e.kind==='pickup')!
  assert.equal(expected.events.find(e=>e.kind==='return')?.tick,pickup.tick+24)
  assert.equal(expected.play.result,'out')
  assert.equal(expected.events.filter(e=>e.kind==='out').length,1)
  for(const fps of [30,60,144]){
    const sim = createSimulation(1,decisions)
    const events:GameEvent[] = []
    try {
      for(let render=1; !sim.frame.play && render<=fps*12; render++){
        while(!sim.frame.play && sim.frame.tick<Math.floor(render*HZ/fps)){
          events.push(...sim.step(sim.frame.tick+1<181?swing(null):input).events)
        }
      }
      assert.deepEqual({play:sim.frame.play,events},expected)
    } finally { sim.dispose() }
  }
})

test('fence ruling depends on height at crossing',()=>{
  for(const [seed,result] of [[1,'homer'],[2,'miss']] as const){
    const {play,events} = replay(swing(171,seed),decisions)
    assert.equal(play.result,result)
    assert.equal(events.find(e=>e.kind==='bounds')?.tick,play.tick)
  }
})

test('releasing at the same time can clip or miss an off-centre pitch with a short hold',()=>{
  const result=(seed:number,hold:number)=>replay(swing(180,seed,hold),decisions)
  const edge=result(2,136)
  assert.ok(edge.events.some(e=>e.kind==='contact'))
  assert.equal(edge.play.result,'miss')
  assert.equal(result(1,136).play.base,2)
  assert.equal(result(2,0).play.base,2)
})
