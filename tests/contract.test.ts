import test from 'node:test'
import assert from 'node:assert/strict'
import {BASES,center,rack} from '../src/contracts'
test('racks face home and keep all 30 pin positions distinct',()=>{
 const distance=({x,z}:{x:number,z:number})=>Math.hypot(x,z)
 assert.equal(new Set(BASES.flatMap(rack).map(p=>JSON.stringify(p.pos))).size,30)
 for(const b of BASES){
 const pins=rack(b)
 assert.ok(distance(pins[0].pos)<distance(center(b)))
 assert.ok(distance(pins[9].pos)>distance(center(b)))
 }
})
