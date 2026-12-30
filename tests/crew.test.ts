import test from 'node:test'
import assert from 'node:assert/strict'
import { REPAIR_PITCHES, groundsCrew } from '../src/crew'

test('a dark tower gets five pitches of darkness, then comes back oldest first',()=>{
  const crew = groundsCrew(), broken = new Set<number>()
  for(let i=0;i<20;i++) assert.equal(crew.pitch(broken),undefined)
  broken.add(2);broken.add(0)
  for(let i=0;i<REPAIR_PITCHES;i++) assert.equal(crew.pitch(broken),undefined)
  assert.equal(crew.pitch(broken),2)
  assert.deepEqual([...broken],[0])
  for(let i=1;i<REPAIR_PITCHES+1;i++) assert.equal(crew.pitch(broken),undefined)
  assert.equal(crew.pitch(broken),0)
  assert.equal(broken.size,0)
})

test('a full blackout is always lit again within a couple of dozen pitches, sooner across innings',()=>{
  const crew = groundsCrew(), broken = new Set([3,1,0,2])
  let pitches = 0
  while(broken.size){crew.pitch(broken);pitches++}
  assert.ok(pitches<=4*(REPAIR_PITCHES+1))
  for(const id of [3,1,0,2]) broken.add(id)
  assert.equal(crew.inning(broken),3)
  assert.equal(broken.size,3)
  assert.equal(groundsCrew().inning(new Set()),undefined)
})
