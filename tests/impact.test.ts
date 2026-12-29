import test from 'node:test'
import assert from 'node:assert/strict'
import {createSimulation,initEngine} from '../src/engine'
import {decide} from '../src/defense'
import {resolve} from '../src/rules'
import {finishCamera,strike} from '../src/impact'

test('heavy barrel contact has more authority than a graze without stalling for a quarter second',()=>{
  const event={tick:180,kind:'contact',power:1} as const
  const skim=strike({...event,weight:16,quality:.22})
  const quick=strike({...event,weight:12,quality:1,power:.65})
  const light=strike({...event,weight:8,quality:1})
  const heavy=strike({...event,weight:16,quality:1})
  assert.ok(skim.hold<quick.hold && quick.hold<light.hold && light.hold<heavy.hold && heavy.hold<.125)
  assert.ok(skim.force<light.force && light.force<heavy.force && heavy.force<=1)
})

test('the finish camera can be sampled and skipped without replaying events or changing the simulation',async()=>{
  await initEngine()
  const tape=finishCamera(),sim=createSimulation(1,{decide,resolve})
  try{
    let returning=false
    while(!sim.frame.play){
      const f=sim.step({seed:1,holdTick:0,releaseTick:198})
      if(f.events.some(e=>e.kind==='return'))returning=true
      if(returning)tape.record(f)
    }
    const final=structuredClone(sim.frame)
    assert.match(tape.caption,/SAFE/)
    const first=tape.sample(.4)!
    assert.ok(first.tick<final.tick && first.runner.x!==final.runner.x)
    assert.deepEqual(first.events,[])
    assert.deepEqual(sim.frame,final)
    tape.reset()
    assert.equal(tape.sample(1),undefined)
    assert.equal(tape.active,false)
  }finally{sim.dispose()}
})

test('optional batter hook curves ground drives into either side without altering straight or lofted hits',async()=>{
  await initEngine()
  const measure=(hook?:-1|1,releaseTick=180)=>{
    const sim=createSimulation(1002,{decide,resolve},{weight:12})
    try{
      let hitX=0
      while(!sim.frame.play && sim.frame.tick<400){
        const f=sim.step({seed:1002,holdTick:0,powerTick:115,releaseTick,hook})
        if(f.events.some(e=>e.kind==='rack')){hitX=f.ball.x;break}
      }
      return {hitX,play:sim.frame.play}
    }finally{sim.dispose()}
  }
  const left=measure(-1), straight=measure(undefined), right=measure(1)
  assert.ok(left.hitX<straight.hitX-.15,`left ${left.hitX} vs straight ${straight.hitX}`)
  assert.ok(right.hitX>straight.hitX+.15,`right ${right.hitX} vs straight ${straight.hitX}`)
  // Lofted home run ignores ground-surface hook spin.
  const hrStraight=measure(undefined,171), hrHook=measure(1,171)
  assert.deepEqual(hrHook.play,hrStraight.play)
})
