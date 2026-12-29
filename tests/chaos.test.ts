import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { HZ, STADIUM_LIGHTS, type BallWeight, type Base, type GameEvent, type Swing, type Vec } from '../src/contracts'
import { lightShatterCall } from '../src/copy'
import { decide } from '../src/defense'
import { contactTickFor, createSimulation, initEngine, replay } from '../src/engine'
import { resolve } from '../src/rules'

before(initEngine)
const decisions = {decide,resolve}
const planar = ({x,z}:Vec)=>Math.hypot(x,z)
const shot = (weight:BallWeight,offset:number,power:number):Swing=>({
  seed:1002,weight,holdTick:0,releaseTick:contactTickFor(weight)+offset,power,
})

function homer(input:Swing,clean:boolean){
  const sim = createSimulation(input.seed,decisions)
  const events:GameEvent[] = []
  try {
    const f = sim.frame
    while(!f.play && f.tick<2400) events.push(...sim.step(input).events)
    assert.equal(f.play?.result,'homer')
    assert.equal(f.cleanExit,clean)
    assert.deepEqual(events.filter(e=>e.kind==='contact'||e.kind==='homer').map(e=>e.cleanExit),[clean,clean])
    const rulingTick = f.tick
    let cleared = false
    for(let i=0;i<5*HZ;i++){
      const vy = f.ballVel!.y
      events.push(...sim.coast!().events)
      if(clean) assert.ok(Math.abs(f.ballVel!.y-vy+9.81/HZ)<1e-9)
      if(planar(f.ball)>55 && f.ball.y>10) cleared = true
    }
    assert.equal(f.tick,rulingTick)
    assert.equal(cleared,clean)
    const fans = events.filter(e=>e.kind==='fanHit')
    assert.deepEqual(fans.map(e=>e.seat),(f.fanHits??[]).map(h=>h.seat))
    if(clean) assert.equal(fans.length,0)
    else {
      assert.ok(fans.length>=2)
      assert.equal(new Set(fans.map(e=>e.seat)).size,fans.length)
      assert.ok(fans.every(e=>planar(e.pos!)>=39.79 && planar(e.pos!)<=52))
    }
    return fans
  } finally { sim.dispose() }
}

for(const [weight,threshold] of [[8,.72],[12,.76],[16,.78]] as const){
  test(`${weight} lb diamonds enter the crowd at threshold and fly over it from 94%`,()=>{
    assert.notEqual(replay(shot(weight,9,threshold-.01),decisions).play.result,'homer')
    homer(shot(weight,9,threshold),false)
    homer(shot(weight,-9,.939),false)
    homer(shot(weight,9,.94),true)
    homer(shot(weight,-9,1),true)
  })
}

test('a scorching drive takes out the fielder and still scatters pins at second',()=>{
  const input:Swing = {...shot(12,0,1),shift:'center'}
  const sim = createSimulation(input.seed,decisions)
  const events:GameEvent[] = []
  try {
    const f = sim.frame
    while(!f.play && f.tick<2400){
      const incoming = f.ballVel!
      events.push(...sim.step(input).events)
      if(!f.fielderDown) continue
      const {tick,pos,dir} = f.fielderDown
      assert.deepEqual(f.fielder,pos)
      if(f.tick!==tick) continue
      const hit = f.events.find(e=>e.kind==='fielderHit')!
      assert.deepEqual(hit.pos,pos)
      assert.equal(hit.weight,input.weight)
      assert.ok(hit.power!>.9 && hit.power!<=1)
      assert.ok(Math.abs(planar(dir)-1)<1e-6 && dir.y===0)
      const v = f.ballVel!
      assert.ok(Math.abs(planar(v)/planar(incoming)-.68)<.02)
      assert.ok(Math.abs(v.y-1.8)<.01)
      assert.ok(Math.abs(v.x*dir.z-v.z*dir.x)>.1)
    }
    assert.ok(f.fielderDown && f.rackTick!>f.fielderDown.tick)
    assert.equal(events.filter(e=>e.kind==='fielderHit').length,1)
    assert.ok(!events.some(e=>e.kind==='pickup'||e.kind==='return'))
    assert.equal(f.play?.base,2)
    assert.ok(f.play.down>0 && f.play.down<10)
    assert.deepEqual(replay(input,decisions),{events,play:f.play})
  } finally { sim.dispose() }
})

function firstBase(input:Swing,deadBases?:Base[]){
  const sim = createSimulation(input.seed,decisions,{deadBases})
  const events:GameEvent[] = [], path:Vec[] = []
  try {
    while(!sim.frame.play && sim.frame.tick<2400){
      const f = sim.step(input)
      events.push(...f.events)
      path[f.tick] = {...f.ball}
    }
    assert.ok(sim.frame.play)
    return {events,path,play:sim.frame.play}
  } finally { sim.dispose() }
}

test('a fallen teammate deflects an early first-base drive before the rack',()=>{
  const input = shot(12,15,1)
  const open = firstBase(input)
  const blocked = firstBase({...input,deadBases:[1]})
  assert.deepEqual(blocked,firstBase(input,[1]))
  const hits = blocked.events.filter(e=>e.kind==='corpseHit')
  assert.equal(hits.length,1)
  const [{tick,base,pos,weight}] = hits
  assert.equal(base,1)
  assert.equal(weight,12)
  assert.deepEqual(pos,blocked.path[tick])
  assert.notDeepEqual(blocked.path[tick+5],open.path[tick+5])
  assert.ok(open.play.down>0)
  assert.equal(blocked.play.down,0)
  assert.ok(!blocked.events.some(e=>e.kind==='rack'))
})

test('a spare can strike the body even when the offensive shot missed it',()=>{
  const input = {...shot(8,24,.65),seed:1008}
  const open = firstBase(input)
  const blocked = firstBase(input,[1])
  const release = blocked.events.find(e=>e.kind==='return')!
  const hit = blocked.events.find(e=>e.kind==='corpseHit')!
  assert.ok(hit.tick>release.tick && hit.base===1)
  assert.deepEqual(open.path[release.tick],blocked.path[release.tick])
  assert.notDeepEqual(open.path[hit.tick+5],blocked.path[hit.tick+5])
  assert.deepEqual([open.play.down,blocked.play.down],[9,8])
  assert.deepEqual(replay({...input,deadBases:[1]},decisions),{play:blocked.play,events:blocked.events})
})

function coastCleanHomer(input:Swing){
  const sim = createSimulation(input.seed,decisions,{brokenLights:input.brokenLights})
  const events:GameEvent[] = []
  try {
    while(!sim.frame.play && sim.frame.tick<2400) events.push(...sim.step(input).events)
    assert.equal(sim.frame.play?.result,'homer')
    assert.equal(sim.frame.cleanExit,true)
    for(let i=0;i<5*HZ;i++) events.push(...sim.coast!().events)
    return {events,lightHit:sim.frame.lightHit}
  } finally { sim.dispose() }
}

test('clean-exit homers can shatter all four outfield floodlight towers and skip already-broken ones',()=>{
  const shots: readonly [number, Swing][] = [
    [0, {...shot(12,10,1),hook:1}],   // Right Field
    [1, shot(12,9,1)],                // Right-Center
    [2, shot(12,-8,1)],               // Left-Center
    [3, shot(12,-10,1)],              // Left Field
  ]
  for(const [expectedId,input] of shots){
    const hit = coastCleanHomer(input)
    const lightEvents = hit.events.filter(e=>e.kind==='lightHit')
    assert.equal(lightEvents.length,1,`expected tower ${expectedId} hit`)
    assert.equal(lightEvents[0].light,expectedId)
    assert.equal(hit.lightHit?.light,expectedId)
    const spec = STADIUM_LIGHTS[expectedId]
    assert.ok(Math.hypot(hit.lightHit!.pos.x-spec.bankPos.x,hit.lightHit!.pos.z-spec.bankPos.z)<spec.halfW+2.5)
    // Repeating with that tower already destroyed does not emit a second hit.
    const again = coastCleanHomer({...input,brokenLights:[expectedId]})
    assert.equal(again.events.filter(e=>e.kind==='lightHit').length,0)
    assert.equal(again.lightHit,undefined)
    assert.ok(lightShatterCall(spec.name,expectedId+1,1002).includes(spec.name))
  }
})
