import test from 'node:test'
import assert from 'node:assert/strict'
import { type BallWeight, type Level, type PitchPlan, type Swing } from '../src/contracts'
import { contactTickFor, createSimulation, initEngine, plateForWeight } from '../src/engine'
import { effectiveOffset, releaseTickFor } from '../src/laneTiming'
import { decide } from '../src/defense'
import { resolve } from '../src/rules'

await initEngine()
const lanes = [-18,0,18]
// The narrow pockets belong to the visitors. A delivery from the player marks the swing as theirs.
const visitor = {weight:12 as const,speed:1,aimX:0,spin:0}
const fastball = (level:Level):PitchPlan=>({
  stuff:'fastball',aimX:0,breakX:0,level,speed:[.86,.95,1.05,1.14,1.22][level],
})

test('a full swing at the nearest playable center drives through every rack, including the mound',()=>{
  for(const level of [0,1,2,3,4] as const){
    const plan = fastball(level)
    for(const lane of lanes){
      let sum = 0
      for(const seed of [3038,3075,3260]){
        const input:Swing = {seed,plan,weight:12,holdTick:0,power:1,pitch:visitor,releaseTick:null}
        const sim = createSimulation(seed,{decide,resolve},input)
        try {
          const f = sim.frame
          input.releaseTick = releaseTickFor(f.contactTick!,lane,f.plate)
          while(!f.play) sim.step(input)
          assert.equal(f.base,2-lane/18)
          assert.equal(!!f.pitcherDown,lane===0)
          sum += f.play.down
        } finally { sim.dispose() }
      }
      assert.ok(sum>=27,`level ${level}, lane ${lane}, mean ${sum/3}`)
    }
  }
})

test('the painted widths predict actual first rack contact on both sides of each lane',t=>{
  const cases:[BallWeight,PitchPlan][] = [
    [12,fastball(0)], [12,fastball(2)], [12,fastball(4)],
    [8,{level:3,stuff:'slider',aimX:-.1,breakX:.29,speed:1.21}],
    [16,{level:1,stuff:'curve',aimX:.18,breakX:-.38,speed:.85}],
  ]
  for(const [weight,plan] of cases){
    const ct = contactTickFor(weight,plan.speed), plate = plateForWeight(plan,weight)
    let inside=0, outside=0, touches=0, leaks=0
    for(const [i,lane] of lanes.entries()){
      const width = plate.pockets![i]
      // Bracket the true boundary from actual integer ticks, without
      // rounding an intended error back into the ambiguous edge.
      for(const side of [-1,1]){
        const ticks = Array.from({length:81},(_,k)=>ct+k-40)
          .map(t=>({t,d:(effectiveOffset(t-ct,plate)-lane)*side}))
          .filter(({d})=>d>=0 && d<=6).sort((a,b)=>a.d-b.d)
        const inner = ticks.filter(({d})=>d<=width-.5).at(-1)
        const outer = ticks.find(({d})=>d>width+1)!
        // A very narrow plate may have just one tick inside the band,
        // falling on the other side of the fractional center.
        for(const {t:releaseTick,d} of inner ? [inner,outer] : [outer]) for(const seed of [3001,3038,3260]){
          const input:Swing = {seed,weight,plan,holdTick:0,power:1,pitch:visitor,releaseTick}
          const sim = createSimulation(input.seed,{decide,resolve},input)
          try {
            const f = sim.frame
            assert.deepEqual(f.plate?.pockets,plate.pockets)
            while(!f.base && !f.play) sim.step(input)
            if(d<width){inside++; if(f.base===2-lane/18) touches++}
            else {outside++; if(f.base) leaks++}
          } finally { sim.dispose() }
        }
      }
    }
    t.diagnostic(`${plan.stuff} L${plan.level} ${weight} lb, inside ${touches}/${inside}, beyond ${leaks}/${outside}`)
    assert.ok(inside>=9 && touches>=.9*inside && leaks<=.1*outside,JSON.stringify({plan,inside,touches,outside,leaks}))
  }
})

test('outside the Pro pocket a drive clips the corner before it misses the rack entirely',()=>{
  const plan = fastball(2)
  const plate = plateForWeight(plan,12)
  for(const lane of lanes){
    let clips = 0, misses = 0
    for(const sign of [-1,1]) for(const i of [0,1,4,7]){
      const input:Swing = {plan,seed:3001+37*i,weight:12,holdTick:0,power:1,pitch:visitor,
        releaseTick:releaseTickFor(contactTickFor(12,plan.speed),lane+2*sign,plate)}
      const sim = createSimulation(input.seed,{decide,resolve},input)
      try {
        const f = sim.frame
        while(!f.play && !f.base) sim.step(input)
        if(!f.base) misses++
        else {
          const first = f.events.find(e=>e.kind==='rack')!
          assert.ok(first.id===7 || first.id===10,`corner pin expected, hit ${first.id}`)
          clips++
        }
      } finally { sim.dispose() }
    }
    assert.ok(clips>0 && misses>0,`lane ${lane}, clips ${clips}, misses ${misses}`)
  }
})
