import test from 'node:test'
import assert from 'node:assert/strict'
import { HZ, type Decisions, type GameEvent, type Swing } from '../src/contracts'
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
