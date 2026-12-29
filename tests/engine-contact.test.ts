import test from 'node:test'
import assert from 'node:assert/strict'
import type { Swing } from '../src/contracts'
import { decide } from '../src/defense'
import { resolve } from '../src/rules'
import { arrowTickFor, contactTickFor, createSimulation, initEngine, replay, weightForSeed } from '../src/engine'

await initEngine()
const decisions = {decide,resolve}
const seeds = [1001,1002,1003,1004,1006,1007,1008,1009]

function locked(seed:number,offset:number):Swing{
  const contact = contactTickFor(weightForSeed(seed))
  const holdTick = arrowTickFor(contact)
  return {seed,holdTick,powerTick:holdTick,releaseTick:contact+offset,shift:'center'}
}

test('squaring up clears more racks than tapping or catching the edge, with races still in play',()=>{
  let square = 0, quick = 0, edge = 0, races = 0
  for(const seed of seeds) for(const lane of [-18,0,18]){
    const full = locked(seed,lane)
    const tap = full.releaseTick!-1
    const {play,events} = replay(full,decisions)
    if(play.result==='clear') square++
    if(events.some(e=>e.kind==='return')) races++
    if(replay({...full,holdTick:tap,powerTick:tap,power:.65},decisions).play.result==='clear') quick++
    if(replay(locked(seed,lane+6),decisions).play.result==='clear') edge++
  }
  assert.ok(square>quick && square>edge,JSON.stringify({square,quick,edge}))
  assert.ok(races>0)
})

test('one tick off either diamond can clip the adjacent rack or miss with the break',()=>{
  for(const [offset,base] of [[-11,3],[-7,2],[7,2],[11,1]]){
    const outcomes = new Set<number|'miss'>()
    for(const seed of seeds){
      const {play,events} = replay(locked(seed,offset),decisions)
      const rack = events.find(e=>e.kind==='rack')
      if(rack) outcomes.add(rack.base!)
      else {
        assert.equal(play.result,'miss')
        outcomes.add('miss')
      }
    }
    assert.deepEqual(outcomes,new Set([base,'miss']),String(offset))
  }
})

test('both diamonds sound like solid contact on time and glancing blows just outside',()=>{
  for(const direction of [-1,1]){
    for(const distance of [7,8,9,10,11]){
      const input = locked(1001,direction*distance)
      const {play,events} = replay(input,decisions)
      const quality = events.find(e=>e.kind==='contact')!.quality!
      if(distance===7 || distance===11) assert.ok(quality<.45)
      else {
        assert.equal(play.result,'homer')
        assert.ok(quality>=.85)
        if(distance===9) assert.equal(quality,1)
      }
    }
  }
})

test('showcase locks and player pitches keep their original loft just outside the diamond',()=>{
  const pitch = {weight:12 as const,speed:1,aimX:0,spin:0}
  for(const input of [locked(1,7),{...locked(1001,7),pitch}]){
    // As in replay(), the delivery may only become known on tick one.
    const sim = createSimulation(input.seed,decisions)
    try {
      while(sim.frame.tick<input.releaseTick!) sim.step(input)
      assert.ok(sim.frame.ballVel!.y>6)
    } finally { sim.dispose() }
  }
})
