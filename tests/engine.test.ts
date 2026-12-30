import test from 'node:test'
import { createHash } from 'node:crypto'
import { ARROW_TICK, ARROW_WINDOW, arrowTickFor, contactTickFor, powerAtTick, weightForSeed } from '../src/engine'
import assert from 'node:assert/strict'
import { center, CONTACT, FENCE, HZ, type Base, type BallWeight, type Decisions, type GameEvent, type Swing } from '../src/contracts'
import { decide } from '../src/defense'
import { resolve } from '../src/rules'
import { createSimulation, DIVE_GAIN, DIVE_MAX, DIVE_MIN, DIVE_PENALTY, initEngine, pitchZoneFor, replay, SHIFT_POS } from '../src/engine'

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

test('unshifted seeds 1–25 preserve every legacy frame from 09deb49',()=>{
  // Captured before Pass 5, including tick zero, all physics poses and all events.
  const hash = createHash('sha256')
  for(let seed=1;seed<=25;seed++){
    const input = swing([162,180,198][seed%3],seed)
    const sim = createSimulation(seed,{decide,resolve})
    try {
      assert.deepEqual(sim.frame.fielder,{x:0,y:0,z:-18})
      do {
        const {pitchZone,originalArrivalTick,weight,spin,contactTick,arrowTick,rackTick,...legacy} = sim.frame
        // Strip only additive telemetry. Keep the original pre-Pass-5 digest.
        legacy.events = legacy.events.map(({weight,...event})=>event)
        hash.update(JSON.stringify(legacy))
        if(sim.frame.play) break
        sim.step(input)
      } while(sim.frame.tick<2400)
      assert.ok(sim.frame.play)
    } finally { sim.dispose() }
  }
  assert.equal(hash.digest('hex'),'b1af2ba5f9959f1265ea2285052251e5253ca1704c282b166a19b15c735cb813')
})

test('a pin already falling from the batter shot awards clear instead of a defensive out',()=>{
  // Seed 2 / 198: pin 10 is already flopping past 35 degrees when the return arrives -> batter clear.
  const clear = replay({seed:2,holdTick:0,releaseTick:198},{decide,resolve})
  assert.equal(clear.play.result,'clear')
  assert.equal(clear.play.down,10)
  // Seed 4 / 199: pins 4 and 7 remain upright (up >= 0.99) until the return strikes them -> defensive out.
  const out = replay({seed:4,holdTick:0,releaseTick:199},{decide,resolve})
  assert.equal(out.play.result,'out')
  assert.equal(out.play.down,10)
})

test('pre-pitch shifts and tick-one replay shifts agree and change pickup times',()=>{
  const d = {decide,resolve}
  for(const release of [162,180,198]){
    const input = swing(release)
    const pickups = []
    for(const shift of ['left','center','right'] as const){
      const sim = createSimulation(1,d,{shift})
      const events:GameEvent[] = []
      try {
        assert.equal(sim.frame.shift,shift)
        assert.deepEqual(sim.frame.fielder,SHIFT_POS[shift])
        while(!sim.frame.play && sim.frame.tick<2400) events.push(...sim.step(input).events)
        assert.deepEqual(replay({...input,shift},d),{play:sim.frame.play,events})
        pickups.push(events.find(e=>e.kind==='pickup')?.tick)
      } finally { sim.dispose() }
    }
    const expected = release===162 ? [317,426,undefined] : release===180 ? [482,443,484] : [541,463,359]
    assert.deepEqual(pickups,expected)
  }
})

test('first input can override the preview, with no mid-pitch repositioning',()=>{
  for(const shift of ['left','center','right'] as const){
    const sim = createSimulation(5,{decide,resolve},{shift:shift==='left'?'right':'left',pitchZone:'inside'})
    try {
      assert.equal(sim.frame.inside,true)
      const f = sim.step({...swing(null,5),shift,pitchZone:'outside'})
      assert.equal(f.shift,shift)
      assert.deepEqual(f.fielder,SHIFT_POS[shift])
      assert.equal(f.inside,false)
      for(let t=2;t<=CONTACT;t++){
        const prev = f.ballVel!
        const x = f.ball.x
        sim.step({...swing(null,5),shift:'center',pitchZone:'middle'})
        assert.ok(Math.abs((f.ball.x-x)*HZ-(prev.x+f.ballVel!.x)/2)<1e-10)
        assert.equal(f.ballVel!.z,14*HZ/CONTACT)
      }
      assert.deepEqual(f.fielder,SHIFT_POS[shift])
      assert.equal(f.pitchZone,'outside')
      assert.equal(f.ball.x,.24)
      assert.equal(f.ball.z,0)
    } finally { sim.dispose() }
  }
})

test('pitch zones protect showcase seeds and vary live deliveries deterministically',()=>{
  const counts = {inside:0,middle:0,outside:0}
  for(let seed=1;seed<=1000;seed++){
    assert.equal(pitchZoneFor(seed),seed%5===0?'inside':'middle')
    const zone = pitchZoneFor(seed+1000)
    assert.equal(pitchZoneFor(seed+1000),zone)
    assert.equal(zone==='inside',seed%5===0)
    counts[zone]++
  }
  assert.ok(counts.middle>380 && counts.outside>380)
  assert.equal(pitchZoneFor(5,'outside'),'outside')
  assert.equal(pitchZoneFor(1,'inside'),'inside')
})

test('carry rewards only the matching exit lane, including an explicit middle override',()=>{
  for(const [zone,release,speed] of [
    ['outside',198,31.5],['outside',180,42],['middle',180,43.26],['middle',162,30],['inside',162,30],
  ] as const){
    const sim = createSimulation(1,{decide,resolve},{pitchZone:zone})
    try {
      assert.equal(sim.frame.pitchZone,zone)
      while(sim.frame.tick<release) sim.step(swing(release))
      const v = sim.frame.ballVel!
      assert.ok(Math.abs(Math.hypot(v.x,v.z)-speed)<1e-5)
    } finally { sim.dispose() }
  }
})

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

test('arrow power locks once and changes exit speed independently of aim',()=>{
  assert.equal(powerAtTick(ARROW_TICK),1)
  for(const sign of [-1,1]){
    assert.ok(Math.abs(powerAtTick(ARROW_TICK+sign*ARROW_WINDOW)-.55)<1e-12)
    assert.equal(powerAtTick(ARROW_TICK+sign*100),.45)
  }
  for(const [power,powerTick,expected] of [[undefined,115,1],[undefined,147,.55],[.1,undefined,.25]] as const){
    const input = {...swing(180),power,powerTick}
    const sim = live(input)
    try {
      const f = sim.until('powerLock')
      assert.equal(f.tick,powerTick??1)
      assert.ok(Math.abs(f.powerLocked!-expected)<1e-10)
      sim.until('contact')
      assert.equal(f.lean,f.powerLocked)
      assert.ok(Math.abs(Math.hypot(f.ballVel!.x,f.ballVel!.z)-(12+30*(1-.35*(1-expected))))<1e-5)
      assert.equal(replay(input,{decide,resolve}).events.filter(e=>e.kind==='powerLock').length,1)
    } finally { sim.dispose() }
  }
})

test('weight changes the pitch clock, flight and rack momentum',()=>{
  for(let i=1;i<=1000;i++) assert.equal(weightForSeed(i),12)
  assert.deepEqual(new Set(Array.from({length:50},(_,i)=>weightForSeed(1001+i))),new Set([8,12,16]))
  const flights = ([8,12,16] as const).map(weight=>{
    const tick = weight===8?168:weight===16?194:180
    const sim = live({...swing(tick-9),weight})
    try {
      const f = sim.until('pitch')
      assert.equal(f.contactTick,tick)
      assert.equal(f.events[0].weight,weight)
      sim.until('contact')
      assert.equal(f.events.find(e=>e.kind==='contact')?.weight,weight)
      for(let i=0;i<HZ;i++) sim.step({...swing(tick-9),weight})
      const {x,y,z} = f.ball
      return {height:y,range:Math.hypot(x,z)}
    } finally { sim.dispose() }
  })
  for(const key of ['height','range'] as const){
    assert.ok(flights[0][key]>flights[1][key] && flights[1][key]>flights[2][key])
  }
  const down = ([8,16] as const).map(weight=>{
    const sim = live({...swing(weight===8?168:194,2),weight})
    try {
      return sim.until('pickup').pins.filter(p=>p.base===2 && p.down).length
    } finally { sim.dispose() }
  })
  assert.ok(down[1]>down[0])
})

test('swipe hook has analytical velocity, shifted contact and a lethal inside edge',()=>{
  const pitch = {aimX:.2,spin:-.8,speed:1.25,weight:12} as const
  const input = {...swing(144),pitch}
  const sim = live(input)
  try {
    const f = sim.until('pitch')
    assert.equal(f.spin,pitch.spin)
    assert.equal(f.contactTick,144)
    while(f.tick<72) sim.step(input)
    assert.ok(Math.abs(f.ball.x-(-.01))<1e-10)
    assert.equal(f.ball.z,-7)
    assert.ok(Math.abs(f.ballVel!.x-(-.2))<1e-10)
    assert.equal(f.ballVel!.z,14*HZ/144)
    sim.until('contact')
    assert.equal(f.ball.z,0)
    assert.equal(f.events.find(e=>e.kind==='contact')?.quality,1)
  } finally { sim.dispose() }
  const brush = replay({...input,releaseTick:null,pitch:{...pitch,aimX:-.1}},{decide,resolve})
  assert.deepEqual(brush.play,{result:'death',tick:156,down:0})
  const ai = live(swing(null,1001))
  try { assert.ok(ai.until('pitch').spin) } finally { ai.dispose() }
})

test('homer coast emits a cascade and skips seats lost in a prior play',()=>{
  function cascade(deadFans:number[]){
    const sim = live({...swing(171),deadFans})
    try {
      const f = sim.until('homer')
      const seats:number[] = []
      for(let i=1;i<=5*HZ;i++){
        for(const e of sim.coast!().events){
          assert.equal(e.kind,'fanHit')
          assert.equal(e.tick,f.tick+i)
          assert.equal(e.weight,12)
          assert.equal(e.combo,seats.length+1)
          assert.ok(!deadFans.includes(e.seat!) && !seats.includes(e.seat!))
          seats.push(e.seat!)
        }
      }
      assert.deepEqual(f.fanHits?.map(hit=>hit.seat),seats)
      assert.ok(seats.length>1)
      const final = structuredClone(f.ball)
      assert.deepEqual(sim.coast!().ball,final)
      return seats
    } finally { sim.dispose() }
  }
  cascade(cascade([]))
})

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

test('no dive preserves the close first-base race with Pass 4 defense',()=>{
  const input = swing(197,13)
  const baseline = replay(input,{decide,resolve})
  assert.deepEqual(baseline.play,{result:'out',base:1,down:10,tick:594})
  assert.deepEqual(replay({...input,diveTick:605},{decide,resolve}),baseline)
})

test('releasing early on an inside pitch swings for a whiff instead of killing the batter',()=>{
  assert.equal(replay(swing(120,5),{decide,resolve}).play.result,'whiff')
  assert.equal(replay(swing(null,5),{decide,resolve}).play.result,'death')
})

test('perfect dive beats the last pin and replays at 30, 60 and 144 fps',()=>{
  const input = {...swing(197,13),diveTick:605-DIVE_MAX}
  const sim = live(input)
  try {
    const f = sim.until('dive')
    assert.deepEqual(f.dive,{tick:551,quality:'perfect',deltaTicks:-DIVE_GAIN})
    assert.deepEqual(f.events,[{kind:'dive',tick:551,base:1,quality:1}])
    assert.equal(f.arrivalTick,605-DIVE_GAIN)
    assert.equal(f.originalArrivalTick,605)
    const start = f.runner
    const goal = center(1)
    for(let tick=552;tick<=585;tick++){
      sim.step(input)
      const fraction = (tick-551)/34
      assert.ok(Math.abs(f.runner.x-start.x-(goal.x-start.x)*fraction)<1e-9)
      assert.ok(Math.abs(f.runner.z-start.z-(goal.z-start.z)*fraction)<1e-9)
    }
    assert.deepEqual(f.runner,goal)
    assert.equal(f.play?.result,'safe')
    assert.equal(f.play?.tick,585)
  } finally { sim.dispose() }
  const expected = replay(input,{decide,resolve})
  assert.equal(expected.events.filter(e=>e.kind==='dive').length,1)
  checkRenderRates(input,{decide,resolve},expected)
})

test('one tick early slows the runner without reversing and costs a close single',()=>{
  const input = swing(196,6)
  assert.equal(replay(input,{decide,resolve}).play.result,'safe')
  const early = {...input,diveTick:604-DIVE_MAX-1}
  const sim = live(early)
  try {
    const f = sim.until('return')
    for(let tick=f.tick+1;tick<=608;tick++){
      const prev = f.runner
      sim.step(early)
      assert.ok(f.runner.x>prev.x && f.runner.z<prev.z)
      if(tick===549){
        assert.deepEqual(f.events,[{kind:'dive',tick,base:1,quality:0}])
        assert.deepEqual(f.dive,{tick,quality:'early',deltaTicks:DIVE_PENALTY})
        assert.equal(f.arrivalTick,604+DIVE_PENALTY)
        assert.equal(f.originalArrivalTick,604)
      }
    }
    assert.deepEqual(f.play,{result:'out',base:1,down:10,tick:608})
  } finally { sim.dispose() }
})

test('last-moment dive lands on the same tick, including the minimum lead',()=>{
  for(const lead of [DIVE_MIN,DIVE_MIN-1,0]){
    const tick = 604-lead
    const sim = live({...swing(196,6),diveTick:tick})
    try {
      const f = sim.until('dive')
      assert.equal(f.arrivalTick,tick)
      assert.deepEqual(f.runner,center(1))
      assert.equal(f.dive?.deltaTicks,lead===DIVE_MIN?-DIVE_GAIN:tick-604)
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

const WEIGHTS = [8,12,16] as const
test('a lock is perfect as the ball crosses the arrows, whatever it weighs',()=>{
  assert.deepEqual(WEIGHTS.map(w=>contactTickFor(w)),[168,180,194])
  assert.deepEqual([168,180,194].map(t=>arrowTickFor(t)),[107,115,124])
  assert.equal(arrowTickFor(),ARROW_TICK)
  for(const weight of WEIGHTS){
    const contact = contactTickFor(weight), arrow = arrowTickFor(contact)
    for(let d=-4;d<=4;d++) assert.equal(powerAtTick(arrow+d,contact),1)
    let last = 1
    for(let d=5;d<=60;d++){
      const power = powerAtTick(arrow+d,contact)
      assert.equal(power,powerAtTick(arrow-d,contact))
      assert.ok(power>=.45 && (power<last || power===.45))
      last = power
    }
    assert.ok(powerAtTick(arrow+5,contact)>.99)
    // The engine locks from the same clock, with the ball on the arrows.
    const sim = live({...swing(null,1001),weight,powerTick:arrow})
    try {
      const f = sim.until('powerLock')
      assert.equal(f.powerLocked,1)
      assert.ok(Math.abs(f.ball.z+5.05)<.05,`${weight} lb at ${f.ball.z}`)
    } finally { sim.dispose() }
  }
})

/** Outcome and the rack reached for one live, locked swing. */
function liveSwing(seed:number,weight:BallWeight,offset:number,power:number){
  const contact = contactTickFor(weight)
  const {play,events} = replay({...swing(contact+offset,seed),weight,power,powerTick:arrowTickFor(contact)},{decide,resolve})
  return {result:play.result,rack:events.find(e=>e.kind==='rack')?.base}
}
// Inside pitches are left out: a late swing at one is meant to be fatal.
const LIVE = Array.from({length:10},(_,i)=>1001+i*7).filter(seed=>pitchZoneFor(seed)!=='inside')
for(const weight of WEIGHTS){
  test(`${weight} lb: every tick of a base band reaches that rack, at any lock`,()=>{
    for(const [base,middle] of [[3,-18],[2,0],[1,18]] as [Base,number][])
      for(const error of [-6,-4,0,4,6]) for(const power of [1,.65]) for(const seed of LIVE){
        const {result,rack} = liveSwing(seed,weight,middle+error,power)
        assert.equal(rack,base,`seed ${seed} ${middle+error} at ${power}: ${result}`)
      }
  })
  test(`${weight} lb: the diamonds clear the fence with a strong lock and not with a weak one`,()=>{
    for(const seed of LIVE.slice(0,4)) for(const offset of [-10,-9,-8,8,9,10]){
      for(const power of [1,.9]) assert.equal(liveSwing(seed,weight,offset,power).result,'homer',`seed ${seed} ${offset} at ${power}`)
      assert.notEqual(liveSwing(seed,weight,offset,.65).result,'homer')
    }
  })
}
test('a lighter ball needs less lock to leave the park',()=>{
  const out = (weight:BallWeight,power:number)=>[-9,9].every(o=>liveSwing(1002,weight,o,power).result==='homer')
  assert.deepEqual(WEIGHTS.map(w=>out(w,.81)),[true,false,false])
  assert.deepEqual(WEIGHTS.map(w=>out(w,.89)),[true,true,false])
})
test('showcase seeds only change flight once an arrow lock is used',()=>{
  const exit = (input:Swing)=>{const sim = live(input);try {return {...sim.until('contact').ballVel!}} finally {sim.dispose()}}
  const plain = exit(swing(174)), locked = exit({...swing(174),power:1})
  assert.notDeepEqual(locked,plain)
  assert.deepEqual(exit(swing(174,1)),plain)
})
test('on live swings a heavier ball knocks down more of the rack before the throw',()=>{
  const felled = WEIGHTS.map(weight=>{
    const contact = contactTickFor(weight)
    let down = 0
    for(const seed of LIVE) for(const middle of [-18,0,18]) for(const error of [-1,1]){
      const input = {...swing(contact+middle+error,seed),weight,power:1}
      const sim = live(input)
      try {
        while(!sim.frame.play && !sim.frame.windup) sim.step(input)
        down += sim.frame.pins.filter(p=>p.base===sim.frame.base && p.down).length
      } finally { sim.dispose() }
    }
    return down
  })
  assert.ok(felled[0]<felled[1] && felled[1]<felled[2],felled.join(' < '))
})
