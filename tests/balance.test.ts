import test from 'node:test'
import assert from 'node:assert/strict'
import {CHARGES,OFFSETS,PITCH_CAP,attempt,benchThrow,defenseFixtures,pickupAt,playInning,ruleFixtures,shownWait,sweep,toSwing,type Replay} from '../src/balance'
import {rack,type Pickup,type Pin,type Throw} from '../src/contracts'
import {decide} from '../src/defense'
import {createSimulation,initEngine} from '../src/engine'
import {resolve} from '../src/rules'

await initEngine()

// Stand-ins for the engine, so these tests check the lab and not the physics.
const deadly:Replay=()=>({play:{result:'death',down:0,tick:200},events:[{kind:'contact',tick:180}]})
const stuck:Replay=()=>{throw new Error('Simulation exceeded 20 seconds')}
const fielded:Replay=(input,d)=>{
  const ball=pickupAt(2,90,8), standing=rack(2).filter(p=>p.id===7||p.id===10)
  const {releaseTick}=d.decide({tick:300,ball,standing,arrivalTick:600,base:2,seed:input.seed})
  return {play:d.resolve({base:2,down:10,tick:420,arrivalTick:600,clearTick:420}),events:[{kind:'contact',tick:180},{kind:'return',tick:releaseTick}]}
}

test('every swing in the sweep is a valid input',()=>{
  for(const charge of Object.values(CHARGES)) for(const offset of OFFSETS){
    const s=toSwing(1,{charge,offset})
    assert.ok(s.holdTick>=0&&s.releaseTick!-s.holdTick===charge)
  }
  assert.equal(toSwing(1,{charge:120,offset:null}).releaseTick,null)
})
test('an attempt records the leave, approach angle and each wait',()=>{
  const {row}=attempt(9,{charge:60,offset:0},fielded)
  assert.deepEqual([row.seed,row.result,row.leave,row.angle],[9,'out','7-10',90])
  assert.deepEqual([row.contactToPickup,row.contactToResult],[1,2])
  assert.ok(Math.abs(row.pickupToRelease!+row.releaseToResult!-1)<.01)
})
test('an unfinished play is logged as a timeout and cannot hang an inning',()=>{
  const game=playInning(1,{swings:[{charge:60,offset:0}]},stuck)
  assert.deepEqual([game.timeouts,game.capped,game.rows[0].result],[PITCH_CAP,true,'timeout'])
  assert.throws(()=>attempt(1,{charge:60,offset:0},()=>{throw new Error('solver broke')}),/solver broke/)
})
test('nine deaths score six forced runs, in the script and through the lab',()=>{
  assert.deepEqual([ruleFixtures()['every batter dies'].runs,ruleFixtures()['every batter dies'].attempts],[6,9])
  assert.equal(playInning(1,{swings:[{charge:120,offset:24}]},deadly).runs,6)
})
test('the same settings give the same log',()=>{
  assert.deepEqual(sweep(2,fielded),sweep(2,fielded))
  assert.deepEqual(defenseFixtures(),defenseFixtures())
})
test('a policy can react to the inside warning and slip its timing repeatably',()=>{
  const seen:(number|null)[]=[]
  const spy:Replay=(input,d)=>{seen.push(input.releaseTick);return deadly(input,d)}
  playInning(1,{swings:[{charge:43,offset:0}],inside:{charge:150,offset:null}},spy)
  assert.deepEqual(seen.slice(0,5),[180,180,180,180,null])
  const swings=[{charge:43,offset:0}]
  const sloppy=()=>playInning(1,{swings},deadly,{miss:3}).rows.map(r=>r.offset!)
  assert.deepEqual(sloppy(),sloppy())
  assert.ok(sloppy().every(o=>Math.abs(o)<=3)&&new Set(sloppy()).size>1)
  assert.equal(swings[0].offset,0)
})
test('screen time follows the playback speeds in the game shell',()=>{
  // 13 ticks of follow-through, one second of flight, one of return
  assert.equal(shownWait(0,211),1.21)
  assert.equal(shownWait(0,211+132,211),2.21)
})
test('the return bench matches the engine once the rack has settled',()=>{
  let compared=0
  for(const offset of [-18,18]) for(const seed of [1,2,3,4,6]){
    let s:Pickup|undefined,t:Throw|undefined,standing:Pin[]=[]
    const input=toSwing(seed,{charge:43,offset})
    const sim=createSimulation(seed,{resolve,decide:p=>{s=structuredClone(p);return t=decide(p)}})
    try{
      while(!sim.frame.play){
        // Pins can still drift during the windup, so start the bench from where they are at release.
        if(t&&sim.frame.tick===t.releaseTick-1) standing=structuredClone(sim.frame.pins.filter(p=>p.base===s!.base&&!p.down))
        sim.step(input)
      }
      if(!standing.length) continue
      const {tick,down}=sim.frame.play, bench=benchThrow(s!.ball,standing,t!.velocity,tick-t!.releaseTick+1).down
      const engine=down-(10-standing.length)
      assert.ok(Math.abs(bench-engine)<=1,`${offset}/${seed}: bench ${bench}, engine ${engine}`)
      compared++
    }finally{sim.dispose()}
  }
  assert.ok(compared>=5)
})
