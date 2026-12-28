import test from 'node:test'
import assert from 'node:assert/strict'
import type {Base,Inning,Play,Result} from '../src/contracts'
import {apply,fresh,resolve} from '../src/rules'

const play=(result:Result,base?:Base):Play=>({result,base,down:0,tick:1})
const run=(s:Inning,...plays:Play[])=>plays.reduce(apply,s)
const state=(over:Partial<Inning>):Inning=>({...fresh(),...over})

test('whiffs, taken strikes and fouls all count, and the third is an out',()=>{
  const two=run(fresh(),play('whiff'),play('foul'))
  assert.deepEqual([two.strikes,two.outs,two.batter],[2,0,1])
  const three=apply(two,play('foul'))
  assert.deepEqual([three.strikes,three.outs,three.batter],[0,1,2])
})
test('a new batter starts with no strikes after any finished at-bat',()=>{
  for(const p of [play('safe',1),play('clear',2),play('out'),play('miss'),play('homer'),play('death')])
    assert.deepEqual([apply(state({strikes:2}),p).strikes,apply(state({strikes:2}),p).batter],[0,2],p.result)
})
test('three outs end the inning and later plays change nothing',()=>{
  const done=run(state({bases:[7,8,9]}),play('miss'),play('out',1),play('miss'))
  assert.deepEqual([done.outs,done.over,done.runs,done.bases],[3,true,0,[7,8,9]])
  assert.deepEqual(apply(done,play('homer')),done)
})
test('runners advance together by the value of the hit',()=>{
  const loaded=state({batter:4,bases:[3,2,1]})
  const expected:[Base,number,Inning['bases']][]=[[1,1,[4,3,2]],[2,2,[null,4,3]],[3,3,[null,null,4]]]
  for(const [base,runs,bases] of expected) for(const result of ['safe','clear'] as const){
    const s=apply(loaded,play(result,base))
    assert.deepEqual([s.runs,s.bases],[runs,bases],`${result} ${base}`)
  }
})
test('a homer clears the bases and scores the batter',()=>{
  const s=apply(state({batter:5,bases:[null,2,1]}),play('homer'))
  assert.deepEqual([s.runs,s.bases],[3,[null,null,null]])
})
test('a death moves only forced runners and is not an out',()=>{
  const cases:[Inning['bases'],Inning['bases'],number][]=[
    [[null,null,null],[5,null,null],0],[[null,2,1],[5,2,1],0],[[4,null,1],[5,4,1],0],
    [[4,3,null],[5,4,3],0],[[4,3,2],[5,4,3],1]]
  for(const [before,after,runs] of cases){
    const s=apply(state({batter:5,bases:before}),play('death'))
    assert.deepEqual([s.bases,s.runs,s.outs,s.deaths],[after,runs,0,[5]])
  }
})
test('a dead runner can score but never bats again',()=>{
  let s=run(fresh(),play('death'),play('safe',3))
  assert.deepEqual([s.runs,s.bases],[1,[null,null,2]])
  s=state({deaths:[1,2],batter:9})
  assert.equal(apply(s,play('homer')).batter,3)
})
test('the ninth death still scores its forced run, then ends the inning',()=>{
  const s=apply(state({deaths:[1,2,3,4,5,6,7,8],batter:9,bases:[8,7,6],runs:5}),play('death'))
  assert.deepEqual([s.runs,s.over,s.deaths.length,s.outs],[6,true,9,0])
})
test('a living runner is not called to bat while someone else is free',()=>{
  const s=state({deaths:[4,5,6,7,8,9],batter:1,bases:[null,2,null]})
  assert.equal(apply(s,play('out',1)).batter,3)
})
test('a lone survivor keeps batting behind their own ghost runner',()=>{
  let s=state({deaths:[1,2,3,4,5,6,7,8],batter:9})
  s=run(s,play('safe',1),play('safe',1))
  assert.deepEqual([s.batter,s.bases],[9,[9,9,null]])
  assert.equal(apply(s,play('homer')).runs,3)
})
test('apply leaves its input alone and restart shares nothing',()=>{
  const s=state({batter:4,bases:[3,2,1],deaths:[9]}), copy=structuredClone(s)
  apply(s,play('death')); apply(s,play('safe',2))
  assert.deepEqual(s,copy)
  const a=fresh(); a.bases[0]=1; a.deaths.push(1)
  assert.deepEqual([fresh().bases,fresh().deaths],[[null,null,null],[]])
})
test('only a last pin strictly before the runner is an out',()=>{
  const race={base:2 as Base,down:10,tick:500,arrivalTick:500}
  assert.equal(resolve({...race,clearTick:499}).result,'out')
  assert.equal(resolve({...race,clearTick:500}).result,'safe')
  assert.equal(resolve({...race,clearTick:501}).result,'safe')
  assert.deepEqual(resolve(race),{result:'safe',base:2,down:10,tick:500})
})
