import test from 'node:test'
import assert from 'node:assert/strict'
import { center, FENCE, HZ, type Decisions, type GameEvent, type Swing } from '../src/contracts'
import { decide } from '../src/defense'
import { resolve } from '../src/rules'
import { createSimulation, DIVE_GAIN, DIVE_MAX, DIVE_MIN, DIVE_PENALTY, initEngine, replay } from '../src/engine'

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
    assert.ok(frame.pins.some(p=>p.base===2 && !p.down))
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
  checkRenderRates(input,decisions,expected)
})

function checkRenderRates(input:Swing,d:Decisions,expected:ReturnType<typeof replay>){
  for(const fps of [30,60,144]){
    const sim = createSimulation(input.seed,d)
    const events:GameEvent[] = []
    try {
      for(let render=1; !sim.frame.play && render<=fps*12; render++){
        while(!sim.frame.play && sim.frame.tick<Math.floor(render*HZ/fps)){
          const next = sim.frame.tick+1
          events.push(...sim.step({...input,
            releaseTick:next<(input.releaseTick??Infinity)?null:input.releaseTick,
            diveTick:next===input.diveTick?next:undefined,
          }).events)
        }
      }
      assert.deepEqual({play:sim.frame.play,events},expected)
    } finally { sim.dispose() }
  }
}

test('no dive preserves the close first-base race from 78d7cd3',()=>{
  const input = swing(198,8)
  const baseline = replay(input,{decide,resolve})
  assert.deepEqual(baseline.play,{result:'out',base:1,down:10,tick:594})
  assert.deepEqual(baseline.events.map(e=>[e.kind,e.tick]),[
    ['pitch',1],['swing',198],['contact',198],['rack',277],
    ['pin',329],['pin',333],['pin',335],['pin',338],['pin',352],['pin',360],
    ['pin',405],['pin',407],['pickup',483],['return',503],['pin',568],['pin',594],['out',594],
  ])
  assert.deepEqual(replay({...input,diveTick:606},{decide,resolve}),baseline)
})

test('perfect dive beats the last pin and replays at 30, 60 and 144 fps',()=>{
  const input = {...swing(198,8),diveTick:606-DIVE_MAX}
  const sim = live(input)
  try {
    const f = sim.until('dive')
    assert.deepEqual(f.dive,{tick:552,quality:'perfect',deltaTicks:-DIVE_GAIN})
    assert.deepEqual(f.events,[{kind:'dive',tick:552,base:1,quality:1}])
    assert.equal(f.arrivalTick,606-DIVE_GAIN)
    const start = f.runner
    const goal = center(1)
    for(let tick=553;tick<=586;tick++){
      sim.step(input)
      const fraction = (tick-552)/34
      assert.ok(Math.abs(f.runner.x-start.x-(goal.x-start.x)*fraction)<1e-9)
      assert.ok(Math.abs(f.runner.z-start.z-(goal.z-start.z)*fraction)<1e-9)
    }
    assert.deepEqual(f.runner,goal)
    assert.deepEqual(f.play,{result:'safe',base:1,down:9,tick:586})
  } finally { sim.dispose() }
  const expected = replay(input,{decide,resolve})
  assert.equal(expected.events.filter(e=>e.kind==='dive').length,1)
  checkRenderRates(input,{decide,resolve},expected)
})

test('one tick early slows the runner without reversing and costs a close single',()=>{
  const input = swing(197,13)
  assert.deepEqual(replay(input,{decide,resolve}).play,{result:'safe',base:1,down:8,tick:605})
  const early = {...input,diveTick:605-DIVE_MAX-1}
  const sim = live(early)
  try {
    const f = sim.until('return')
    for(let tick=f.tick+1;tick<=612;tick++){
      const prev = f.runner
      sim.step(early)
      assert.ok(f.runner.x>prev.x && f.runner.z<prev.z)
      if(tick===550){
        assert.deepEqual(f.events,[{kind:'dive',tick,base:1,quality:0}])
        assert.deepEqual(f.dive,{tick,quality:'early',deltaTicks:DIVE_PENALTY})
        assert.equal(f.arrivalTick,605+DIVE_PENALTY)
      }
    }
    assert.deepEqual(f.play,{result:'out',base:1,down:10,tick:612})
  } finally { sim.dispose() }
})

test('last-moment dive lands on the same tick, including the minimum lead',()=>{
  for(const lead of [DIVE_MIN,DIVE_MIN-1,0]){
    const tick = 605-lead
    const sim = live({...swing(197,13),diveTick:tick})
    try {
      const f = sim.until('dive')
      assert.equal(f.arrivalTick,tick)
      assert.deepEqual(f.runner,center(1))
      assert.equal(f.dive?.deltaTicks,lead===DIVE_MIN?-DIVE_GAIN:tick-605)
      assert.deepEqual(f.events.map(e=>e.kind),['dive','arrival','safe'])
    } finally { sim.dispose() }
  }
})

test('pickup snapshots include moving standing and fallen pins isolated from the live rack',()=>{
  let checked = false
  const sim = createSimulation(13,{resolve,decide(p){
    const command = decide(p)
    assert.ok(p.fallen?.length)
    const pins = [...p.standing,...p.fallen]
    assert.equal(new Set(pins.map(pin=>pin.id)).size,10)
    for(const group of [p.standing,p.fallen]){
      assert.ok(group.some(pin=>Math.hypot(pin.vel!.x,pin.vel!.y,pin.vel!.z)>.01))
      for(const pin of group){
        assert.equal(pin.base,p.base)
        assert.equal(pin.down,group===p.fallen)
        assert.ok(pin.vel && [pin.vel.x,pin.vel.y,pin.vel.z].every(Number.isFinite))
        const livePin = sim.frame.pins.find(q=>q.base===p.base && q.id===pin.id)!
        assert.notEqual(pin.pos,livePin.pos)
        assert.notEqual(pin.rot,livePin.rot)
        assert.equal(livePin.vel,undefined)
      }
    }
    checked = true
    return command
  }})
  try {
    while(!checked && sim.frame.tick<605) sim.step(swing(197,13))
    assert.ok(checked)
  } finally { sim.dispose() }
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
