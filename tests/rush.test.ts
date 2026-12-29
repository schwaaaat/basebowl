import {test} from 'node:test'
import assert from 'node:assert/strict'
import {COURSE,freshRush,scoreShot} from '../src/rush'
import {arrowTickFor,contactTickFor,initEngine,replay,SIDE,weightForSeed} from '../src/engine'
import {decide} from '../src/defense'
import {resolve} from '../src/rules'

test('all ten calls are winnable with the actual two-step input and a clean release',async()=>{
  await initEngine()
  let rush=freshRush()
  for(const {seed,target} of COURSE){
    const ct=contactTickFor(weightForSeed(seed)),holdTick=arrowTickFor(ct)
    const {play}=replay({seed,holdTick,powerTick:holdTick,power:1,releaseTick:ct+(2-target)*SIDE},{decide,resolve})
    const shot=scoreShot(rush,play)
    assert.equal(shot.next.chain,rush.chain+1,JSON.stringify({seed,play}))
    assert.equal(shot.done,rush.chain===9)
    rush=shot.next
  }
  assert.ok(rush.points>=540)
  assert.throws(()=>scoreShot(rush,{result:'taken',down:0,tick:200}))
})
test('the defense cannot score pins for you, and an off-target clear pays without a multiplier',()=>{
  const first=scoreShot(freshRush(),{base:2,result:'safe',down:9,tick:600})
  const second=scoreShot(first.next,{base:1,result:'clear',down:10,tick:400})
  const third=scoreShot(second.next,{base:2,result:'clear',down:10,tick:450})
  const fourth=scoreShot(third.next,{base:2,result:'out',down:10,tick:700})
  assert.deepEqual(fourth.next,{points:100,chain:0,calls:2,shots:[20,60,20,0]})
  assert.deepEqual(first.next.shots,[20])
})
