import test from 'node:test'
import assert from 'node:assert/strict'
import {arrowTickFor,contactTickFor,createSimulation,dashWindow,initEngine,replay,weightForSeed} from '../src/engine'
import {center,type Swing} from '../src/contracts'
import {decide} from '../src/defense'
import {resolve} from '../src/rules'

const decisions={decide,resolve}

for(const [seed,offset,base] of [[1004,-3,2],[1008,-14,3]] as const){
  test('a timed sprint reverses a real out at base '+base+' without teleporting or changing the swing',async()=>{
    await initEngine()
    const ct=contactTickFor(weightForSeed(seed)),holdTick=arrowTickFor(ct)
    const input:Swing={seed,holdTick,powerTick:holdTick,power:.95,releaseTick:ct+offset}
    const original=replay(input,decisions)
    assert.equal(original.play.result,'out')
    const rack=original.events.find(e=>e.kind==='rack')!
    const sim=createSimulation(seed,decisions)
    try{
      let distance=0
      while(!sim.frame.play&&sim.frame.tick<2000){
        const {x,z}=sim.frame.runner
        if(sim.frame.tick===rack.tick+64){
          assert.equal(dashWindow(sim.frame),'go')
          input.dashTick=sim.frame.tick+1
        }
        const frame=sim.step(input)
        const step=Math.hypot(frame.runner.x-x,frame.runner.z-z)
        distance+=step
        assert.ok(step<(base===3?.117:.081))
      }
      assert.equal(sim.frame.play?.result,'safe')
      assert.deepEqual(sim.frame.runner,center(base))
      assert.ok(Math.abs(distance-Math.hypot(12,12)*base)<.15)
      assert.deepEqual(replay(input,decisions).play,sim.frame.play)
      assert.deepEqual(replay({...input,dashTick:rack.tick+1},decisions),original)
      assert.deepEqual(replay({...input,dashTick:rack.tick+200},decisions),original)
    }finally{sim.dispose()}
  })
}
