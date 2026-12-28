import test from 'node:test'
import assert from 'node:assert/strict'
import {CHARGES,OFFSETS,PITCH_CAP,attempt,defenseFixtures,physical,pickupAt,playInning,ruleFixtures,sweep,toSwing,type Replay} from '../src/balance'
import {rack} from '../src/contracts'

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
  const game=playInning(1,[{charge:60,offset:0}],stuck)
  assert.deepEqual([game.timeouts,game.capped,game.rows[0].result],[PITCH_CAP,true,'timeout'])
  assert.throws(()=>attempt(1,{charge:60,offset:0},()=>{throw new Error('solver broke')}),/solver broke/)
})
test('nine deaths score six forced runs, in the script and through the lab',()=>{
  assert.deepEqual([ruleFixtures()['every batter dies'].runs,ruleFixtures()['every batter dies'].attempts],[6,9])
  assert.equal(playInning(1,[{charge:120,offset:30}],deadly).runs,6)
})
test('the same settings give the same log',()=>{
  assert.deepEqual(sweep(2,fielded),sweep(2,fielded))
  assert.deepEqual(defenseFixtures(),defenseFixtures())
  assert.equal(physical(1,1,stuck).contacts,0)
})
