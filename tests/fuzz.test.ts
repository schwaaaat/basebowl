import test from 'node:test'
import assert from 'node:assert/strict'
import { CONTACT, HZ, type Frame, type GameEvent, type Play, type Swing } from '../src/contracts'
import { inningSummary, obituary } from '../src/copy'
import { decide } from '../src/defense'
import { createSimulation, initEngine, replay } from '../src/engine'
import { resolve } from '../src/rules'

await initEngine()
const decisions = {decide,resolve}
const SEEDS = 500

/** `lead` dives that many ticks before arrival, once the race is on. `rehold` is a quick tap, then a later hold. */
type Plan = {seed:number,release:number|null,rehold?:number,bail?:number,lead?:number}

function checkFrame(f:Frame,label:string){
  let sum = f.lean+(f.arrivalTick??0)+(f.dive?.deltaTicks??0)
  for(const v of [f.ball,f.fielder,f.runner,f.ballVel,f.windup?.target]) if(v) sum += v.x+v.y+v.z
  // One bad number spoils the whole sum.
  for(const {pos,rot} of f.pins) sum += pos.x+pos.y+pos.z+rot.x+rot.y+rot.z+rot.w
  if(!Number.isFinite(sum)) assert.fail(`${label} tick ${f.tick}: ${JSON.stringify(f,(_,v)=>typeof v==='number' && !Number.isFinite(v)?String(v):v)}`)
}

/** Reveals each input only when it is due, as the browser does. The caller disposes `sim`. */
function live(plan:Plan){
  const label = JSON.stringify(plan)
  const sim = createSimulation(plan.seed,decisions)
  const input:Swing = {seed:plan.seed,holdTick:plan.rehold===undefined?0:Infinity,releaseTick:null}
  const events:GameEvent[] = []
  while(!sim.frame.play){
    const {tick,arrivalTick} = sim.frame
    assert.ok(tick<2400,`${label} timed out`)
    if(tick===plan.rehold) input.holdTick = tick
    if(tick===plan.bail) input.bailTick = tick
    if(tick+1===plan.release) input.releaseTick = plan.release
    if(plan.lead!==undefined && input.diveTick===undefined && arrivalTick && arrivalTick-tick-1<=plan.lead) input.diveTick = tick+1
    const frame = sim.step(input)
    checkFrame(frame,label)
    events.push(...structuredClone(frame.events))
  }
  return {sim,input,events,play:structuredClone(sim.frame.play),label}
}

// Offsets from CONTACT. Third, second and first sit at -18, 0 and 18. The gaps between them lift the ball.
const SHAPES:((n:number)=>Omit<Plan,'seed'>)[] = [
  n=>({release:CONTACT-18+n%5-2}),                      // early
  n=>({release:CONTACT+n%7-3}),                         // center
  n=>({release:CONTACT+18+n%5-2}),                      // late
  n=>({release:CONTACT+(n%2?9:-9)+n%3-1}),              // homer gaps
  n=>({release:[40,100,150,155,205,230][n%6]}),         // whiffs
  n=>({release:CONTACT+(n%2?24:-24)}),                  // outer edges, mostly fouls
  n=>({release:[162,180,198][n%3],rehold:30+n*37%130}), // short holds, from most of a lean to a flick
  n=>({release:n%2?null:195,bail:1+n*53%190}),          // bails, some with a release that comes too late
  n=>({release:[197,198,199][n%3],lead:[54,30,6][n%3]}),   // perfect dives
  n=>({release:[180,197,198][n%3],lead:[300,55,120][n%3]}),// early dives
  n=>({release:[198,180][n%2],lead:[5,1,0][n%3]}),      // last-moment dives
  ()=>({release:null}),                                 // no swing at all: every fifth seed is fatal
]

const seen = new Map<Play['result'],number>()
const dives = {perfect:0,early:0}
for(let part=0;part<5;part++){
  const first = part*SEEDS/5+1
  test(`fuzz seeds ${first}-${first+SEEDS/5-1}: finite, on time and consistent`,()=>{
    for(let seed=first;seed<first+SEEDS/5;seed++){
      const plan = {seed,...SHAPES[seed%SHAPES.length](Math.floor(seed/SHAPES.length))}
      const {sim,input,events,play,label} = live(plan)
      try {
        seen.set(play.result,(seen.get(play.result)??0)+1)
        if(sim.frame.dive) dives[sim.frame.dive.quality]++
        assert.ok(play.down>=0 && play.down<=10,label)
        assert.equal(play.tick,sim.frame.tick,label)
        assert.equal(events.filter(e=>e.kind===play.result).length,1,`${label} rules once`)
        assert.ok(events.filter(e=>e.kind==='dive').length<=1,label)
        if(play.result==='death') assert.equal(seed%5,0,`${label}: only inside pitches kill`)
        if(plan.bail!==undefined) assert.equal(play.result,'taken',label)
        if(play.result==='out' || play.result==='clear') assert.equal(play.down,10,label)
        // Replaying costs a second simulation, so sample it. The step is prime to the shapes and covers them all.
        if(seed%7===2) assert.deepEqual(replay(input,decisions),{play,events},`${label} replays exactly`)
      } finally { sim.dispose() }
    }
  })
}
test('the fuzz run reached every ruling and both dive grades',()=>{
  const kinds:Play['result'][] = ['clear','death','foul','homer','miss','out','safe','taken','whiff']
  assert.deepEqual([...seen.keys()].sort(),kinds)
  assert.equal([...seen.values()].reduce((a,b)=>a+b),SEEDS)
  assert.ok(dives.perfect>=10 && dives.early>=10,JSON.stringify(dives))
})

const inside = Array.from({length:24},(_,i)=>5*(i+1))
const result = (input:Swing)=>replay(input,decisions).play.result
test('P0-1: an early swing at an inside pitch is a strike, never a death',()=>{
  for(const seed of inside){
    for(let release=60;release<=155;release++) assert.equal(result({seed,holdTick:0,releaseTick:release}),'whiff',`seed ${seed} release ${release}`)
    for(const bailTick of [1,100,191]) assert.equal(result({seed,holdTick:0,releaseTick:null,bailTick}),'taken',`seed ${seed} bail ${bailTick}`)
  }
})
test('P0-1: leaning in past CONTACT + 12 without a swing is always fatal, and only on inside pitches',()=>{
  for(const seed of inside){
    for(const releaseTick of [null,CONTACT+13,CONTACT+24]){
      assert.deepEqual(replay({seed,holdTick:0,releaseTick},decisions).play,{result:'death',down:0,tick:CONTACT+12},`seed ${seed} release ${releaseTick}`)
    }
    // A late, shallow lean stays clear of the ball.
    assert.equal(result({seed,holdTick:150,releaseTick:null}),'taken',`seed ${seed} shallow lean`)
    assert.equal(result({seed:seed+1,holdTick:0,releaseTick:null}),'taken',`seed ${seed+1} is not inside`)
  }
})

test('P2-2: consecutive fatal seeds use most of the obituaries and closing lines',()=>{
  const seeds = Array.from({length:50},(_,i)=>5*(i+1))
  const variety = (line:(seed:number)=>string)=>new Set(seeds.map(line)).size
  assert.ok(variety(seed=>obituary(4,1,seed))>=8)
  assert.ok(variety(seed=>obituary(4,9,seed))>=8)
  assert.ok(variety(seed=>inningSummary(6,0,9,seed))>=8)
})

test('coasting past the ruling changes nothing that was ruled',()=>{
  // Fixed generator, so a failure repeats.
  let state = 20261228
  const random = (n:number)=>{ state = state*16807%2147483647; return state%n }
  for(let i=0;i<20;i++){
    const plan:Plan = {seed:1+random(100000),release:156+random(49),...(i%4===0 && {lead:random(60)})}
    const {sim,play,label} = live(plan)
    try {
      const ruled = ()=>{
        const {tick,base,arrivalTick,dive,pins} = sim.frame
        return structuredClone({tick,base,arrivalTick,dive,down:pins.map(p=>p.down)})
      }
      const before = ruled()
      for(let tick=0;tick<3*HZ+40;tick++){
        checkFrame(sim.coast!(),`${label} coast ${tick}`)
        if(play.result==='homer') assert.ok(sim.frame.events.every(e=>e.kind==='fanHit'||e.kind==='lightHit'),label)
        else assert.equal(sim.frame.events.length,0,label)
      }
      assert.deepEqual(sim.frame.play,play,label)
      assert.deepEqual(ruled(),before,label)
    } finally { sim.dispose() }
  }
})
