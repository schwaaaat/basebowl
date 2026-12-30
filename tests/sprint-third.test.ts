import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { arrowTickFor, contactTickFor, createSimulation, initEngine, replay, weightForSeed } from '../src/engine'
import { center, HZ, type Swing } from '../src/contracts'
import { decide } from '../src/defense'
import { resolve } from '../src/rules'

const decisions = {decide,resolve}
before(initEngine)

const swing = (seed:number,offset:number,more:Partial<Swing>={}):Swing=>{
  const contact = contactTickFor(weightForSeed(seed)), holdTick = arrowTickFor(contact)
  return {seed,holdTick,powerTick:holdTick,power:.95,releaseTick:contact+offset,...more}
}
const rackTick = (input:Swing)=>replay(input,decisions).events.find(e=>e.kind==='rack')!.tick
/** Sprint `press` ticks after the rack, then dive `lead` ticks before the new arrival. */
function race(seed:number,offset:number,press:number,lead?:number){
  const input = swing(seed,offset)
  input.dashTick = rackTick(input)+press
  const sim = createSimulation(seed,decisions)
  let fastest = 0
  try{
    while(!sim.frame.play && sim.frame.tick<2400){
      const f = sim.frame, {x,z} = f.runner
      if(lead && f.dashTick && input.diveTick===undefined && f.arrivalTick!-f.tick<=lead) input.diveTick = f.tick+1
      sim.step(input)
      if(!f.dive) fastest = Math.max(fastest,Math.hypot(f.runner.x-x,f.runner.z-z))
    }
    const {play,arrivalTick,runner} = sim.frame
    return {input,play:play!,arrival:arrivalTick!,runner:{...runner},fastest}
  } finally { sim.dispose() }
}

test('races without a sprint, and sprints to second, keep every frame from 0936697',()=>{
  const hash = createHash('sha256')
  const inputs = [
    // No sprint: a race at first, outs at second and third, and a clear.
    swing(1041,13),swing(1004,-3),swing(1008,-14),swing(1031,-20),swing(1003,18),
    // Dives alone: one timed, one early.
    swing(1041,13,{diveTick:571}),swing(1008,-14,{diveTick:560}),
    // Sprints to second: a safe race, the same race with a timed dive, and a clear.
    swing(1004,-3,{dashTick:345}),swing(1004,-3,{dashTick:345,diveTick:661}),swing(1002,0,{dashTick:326}),
  ]
  for(const input of inputs){
    const sim = createSimulation(input.seed,decisions)
    try{
      do {
        // The original race capture predates the arrow crossing telemetry.
        const {arrowTick,...raceFrame} = sim.step(input)
        hash.update(JSON.stringify(raceFrame))
      } while(!sim.frame.play && sim.frame.tick<2400)
      assert.ok(sim.frame.play)
    } finally { sim.dispose() }
  }
  assert.equal(hash.digest('hex'),'ecec21b372e2d4dc6e24c06cdd14c705630e20a0a5b2170051fb58fd50783d01')
})

test('one pitch to third gives a close out and a close safe a tick of release apart',()=>{
  const out = race(1031,-21,65), safe = race(1031,-20,65)
  assert.equal(replay(swing(1031,-21),decisions).play.result,'out')
  assert.equal(replay(swing(1031,-20),decisions).play.result,'out')
  assert.equal(out.play.result,'out')
  assert.ok(out.arrival-out.play.tick<=.15*HZ)
  assert.equal(safe.play.result,'safe')
  assert.deepEqual(safe.runner,center(3))
  // The same throw would have finished the rack moments after the runner got in.
  const beaten = replay(swing(1031,-20),decisions).play.tick-safe.arrival
  assert.ok(beaten>=0 && beaten<=.15*HZ,String(beaten))
  for(const r of [out,safe]){
    assert.ok(r.fastest<=14/HZ+1e-9)
    assert.deepEqual(replay(r.input,decisions).play,r.play)
  }
})

test('a dive finishes a sprint to third that is a step short',()=>{
  assert.equal(race(1031,-21,65).play.result,'out')
  const dived = race(1031,-21,65,40)
  assert.equal(dived.play.result,'safe')
  assert.deepEqual(replay(dived.input,decisions).play,dived.play)
})

test('a prompt sprint to third beats a late one, and a slow start can still be out',()=>{
  const prompt = race(1031,-20,40), late = race(1031,-20,105)
  assert.ok(late.arrival-prompt.arrival>=30)
  assert.equal(prompt.play.result,'safe')
  assert.equal(late.play.result,'out')
})
