import test from 'node:test'
import assert from 'node:assert/strict'
import type {Base,Inning,Play,Result} from '../src/contracts'
import {apply,fresh,freshBox,recordPlay,resolve,type BoxScore,type PlayMeta} from '../src/rules'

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

/** Play a list through apply and the ledger together, the way the game shell should. */
const ledger=(plays:(Play&{bailed?:boolean})[],from=fresh())=>plays.reduce(({box,inning},{bailed,...p})=>{
  const after=apply(inning,p)
  return {box:recordPlay(box,inning,p,after,bailed),inning:after}
},{box:freshBox(),inning:from})
/** Everything that is not zero, leaving out the play-by-play, which has its own test. */
const only=(box:BoxScore)=>Object.fromEntries(Object.entries(box).filter(([k,v])=>k!=='history'&&(Array.isArray(v)?v.length:v)))

test('a fresh box is empty and shares nothing',()=>{
  assert.deepEqual(only(freshBox()),{})
  freshBox().obituaries.push({batter:1,forcedRuns:0})
  assert.deepEqual(freshBox().obituaries,[])
})
test('each result lands in its own columns',()=>{
  const cases:[Play&{bailed?:boolean},Partial<BoxScore>][]=[
    [{...play('safe',1),down:7},{hits:1,sparesSurvived:1,pinsFelled:7,currentStreak:1,bestStreak:1}],
    [{...play('clear',3),down:10},{hits:1,clears:1,pinsFelled:10,currentStreak:1,bestStreak:1,clearStreak:1,bestClearStreak:1}],
    [play('homer'),{hits:1,homers:1,currentStreak:1,bestStreak:1,clearStreak:1,bestClearStreak:1}],
    [{...play('out',2),down:10},{sparesLost:1,pinsFelled:10}],
    [play('miss'),{fairMisses:1}],
    [play('foul'),{fouls:1}],
    [play('whiff'),{}],
    [play('taken'),{}],
    [{...play('taken'),bailed:true},{bails:1}],
    [play('death'),{obituaries:[{batter:1,forcedRuns:0}]}],
  ]
  for(const [p,expected] of cases) assert.deepEqual(only(ledger([p]).box),{pitches:1,...expected},p.result)
})
test('only a taken pitch can be a bail',()=>{
  for(const result of ['whiff','foul','miss','death'] as const) assert.equal(ledger([{...play(result),bailed:true}]).box.bails,0)
})
test('the third strike is one strikeout whichever way it comes',()=>{
  for(const result of ['whiff','taken','foul'] as const){
    const {box,inning}=ledger([play('whiff'),play('taken'),play(result)])
    assert.deepEqual([box.strikeouts,box.pitches,box.fouls,inning.outs],[1,3,result==='foul'?1:0,1],result)
  }
  assert.equal(ledger([play('miss'),play('out',1)]).box.strikeouts,0)
})
test('hits build a streak, strikes and deaths leave it, and any out ends it',()=>{
  const hits=[play('safe',1),play('clear',2),play('homer')]
  const held=ledger([...hits,play('whiff'),play('foul'),play('death')]).box
  assert.deepEqual([held.currentStreak,held.bestStreak],[3,3])
  assert.equal(ledger([...hits,play('death'),play('safe',1)]).box.currentStreak,4)
  for(const end of [[play('out',1)],[play('miss')],[play('whiff'),play('foul'),play('taken')]]){
    const after=ledger([...hits,...end]).box
    assert.deepEqual([after.currentStreak,after.bestStreak],[0,3])
    assert.deepEqual([ledger([...hits,...end,play('safe',1)]).box.currentStreak,ledger([...hits,...end,play('safe',1)]).box.bestStreak],[1,3])
  }
})
test('obituaries name the dead in order with the runs they forced in',()=>{
  const {box,inning}=ledger(Array.from({length:9},()=>play('death')))
  assert.deepEqual(box.obituaries.map(o=>o.batter),[1,2,3,4,5,6,7,8,9])
  assert.deepEqual(box.obituaries.map(o=>o.forcedRuns),[0,0,0,1,1,1,1,1,1])
  assert.equal(inning.runs,6)
})
test('recording changes neither the box nor the innings, and stops when the inning does',()=>{
  const {box,inning}=ledger([play('safe',1),play('death'),play('miss')])
  const after=apply(inning,play('death')), copy=structuredClone({box,inning,after})
  const next=recordPlay(box,inning,play('death'),after)
  assert.deepEqual({box,inning,after},copy)
  assert.notEqual(next.obituaries,box.obituaries)
  const done=ledger([play('miss'),play('miss'),play('miss')])
  assert.deepEqual(recordPlay(done.box,done.inning,play('homer'),apply(done.inning,play('homer'))),done.box)
})
test('clears and homers in a row build the clear streak, and anything else ends it',()=>{
  const two=[play('clear',1),play('homer')]
  assert.deepEqual([ledger(two).box.clearStreak,ledger(two).box.bestClearStreak],[2,2])
  for(const p of [play('safe',1),play('out',1),play('miss'),play('foul'),play('whiff'),play('taken'),play('death')]){
    const {box}=ledger([...two,p,play('clear',2)])
    assert.deepEqual([box.clearStreak,box.bestClearStreak],[1,2],p.result)
  }
})
test('a turkey is every third clear or homer in a row',()=>{
  const turkeys=(n:number)=>ledger(Array.from({length:n},(_,i)=>i%2?play('homer'):play('clear',1))).box.turkeys
  assert.deepEqual([0,2,3,5,6,8,9].map(turkeys),[0,0,1,1,2,2,3])
  const three=[play('clear',1),play('clear',1),play('clear',1)]
  assert.equal(ledger([...three,play('whiff'),...three]).box.turkeys,2)
  assert.equal(ledger([play('clear',1),play('clear',1),play('whiff'),play('clear',1)]).box.turkeys,0)
})
test('dives are counted when made, and saved only on a safe play',()=>{
  const dive=(p:Play,meta:PlayMeta)=>{const s=fresh(),b=recordPlay(freshBox(),s,p,apply(s,p),meta);return [b.divesAttempted,b.divesSaved]}
  assert.deepEqual(dive(play('safe',1),{dived:true,diveSaved:true}),[1,1])
  assert.deepEqual(dive(play('safe',1),{dived:true}),[1,0])
  assert.deepEqual(dive(play('out',1),{dived:true}),[1,0])
  assert.deepEqual(dive(play('out',1),{dived:true,diveSaved:true}),[1,0])
  assert.deepEqual(dive(play('safe',1),{diveSaved:true}),[0,0])
  assert.deepEqual(dive(play('safe',1),{}),[0,0])
})
test('history keeps one line a pitch with the runs that pitch scored',()=>{
  const {box}=ledger([{...play('safe',1),down:7},play('whiff'),{...play('clear',3),down:10},play('homer'),play('death')])
  assert.deepEqual(box.history,[
    {batter:1,result:'safe',base:1,runs:0,down:7},
    {batter:2,result:'whiff',runs:0,down:0},
    {batter:2,result:'clear',base:3,runs:1,down:10},
    {batter:3,result:'homer',runs:2,down:0},
    {batter:4,result:'death',runs:0,down:0},
  ])
  const {box:full,inning}=ledger(Array.from({length:12},()=>play('death')))
  assert.equal(full.history.length,9)
  assert.equal(full.history.reduce((n,p)=>n+p.runs,0),inning.runs)
})
test('the old boolean still means bailed, and matches the new form',()=>{
  const s=fresh(), p=play('taken'), after=apply(s,p)
  assert.deepEqual(recordPlay(freshBox(),s,p,after,true),recordPlay(freshBox(),s,p,after,{bailed:true}))
  assert.equal(recordPlay(freshBox(),s,p,after,true).bails,1)
  const none=recordPlay(freshBox(),s,p,after)
  assert.deepEqual([recordPlay(freshBox(),s,p,after,false),recordPlay(freshBox(),s,p,after,{})],[none,none])
  assert.deepEqual([none.bails,none.divesAttempted],[0,0])
})
test('a new ledger never shares its history with the old one',()=>{
  const {box,inning}=ledger([play('safe',1)]), copy=structuredClone(box), p=play('homer')
  const next=recordPlay(box,inning,p,apply(inning,p))
  assert.deepEqual(box,copy)
  assert.equal(next.history.length,2)
  freshBox().history.push(next.history[0])
  assert.equal(freshBox().history.length,0)
})
