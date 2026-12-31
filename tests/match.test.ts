import test from 'node:test'
import assert from 'node:assert/strict'
import { armFor, callPitch, forADeath, handOver, noGrudge, rageAt, relief, remember } from '../src/bullpen'
import { afterPitch, batting, finishGame, mercy, newMatch, nextHalf, openHalf, playerBats, readRecord, record, settle, spared, tension, total, type Match } from '../src/match'
import { apply, fresh, WALK } from '../src/rules'
import type { Inning, Level, Play } from '../src/contracts'

const names=['A. One','B. Two','C. Three','D. Four','E. Five','F. Six','G. Seven']
const homer:Play={result:'homer',down:0,tick:1}, out:Play={result:'miss',down:0,tick:1}
const quiet={runs:0,bean:false,killed:false}
/** Play a half with these results and fold it in, as the game does. */
function half(m:Match,...plays:Play[]){
  let s=openHalf(m)
  for(const p of plays){s=apply(s,p);m=settle(record(m,s,Number(p.result==='homer')),s);if(m.over)break}
  return {m,s}
}
const three=[out,out,out]

test('better arms carry more pitches and nobody above the cap ever comes in',()=>{
  for(let seed=1;seed<60;seed++)for(const level of [0,1,2,3,4] as Level[]){
    const arm=armFor(seed,0,level,names)
    assert.ok(arm.repertoire.includes('fastball') && arm.repertoire.length<=level+1)
    if(level)assert.ok(arm.repertoire.length>=2)
  }
  let m=nextHalf(newMatch(9,4,9,2,names))
  assert.equal(m.level,2)
  for(let i=0;i<12;i++){
    const next=afterPitch(m,1,homer,{...quiet,killed:true},2,names)
    assert.equal(next.change?.kind,'killed')
    assert.notEqual(next.change?.in.name,next.change?.out.name)
    m=next.match
    assert.ok(m.away.arm.level<=2)
  }
  assert.equal(m.away.lost,12)
})

test('a call is repeatable, stays in range and gets faster with level',()=>{
  const count={strikes:0,rage:0,rattled:false,pitch:1}
  let last=0
  for(const level of [0,2,4] as Level[]){
    let sum=0
    for(let seed=2000;seed<2300;seed++){
      const arm={...armFor(5,0,level,names),pace:1,repertoire:['fastball'] as const}
      const p=callPitch(arm,seed,count)
      assert.deepEqual(p,callPitch(arm,seed,count))
      assert.ok(p.speed>=.75 && p.speed<=1.35 && Math.abs(p.aimX+p.breakX)<=.61 && !p.bean)
      sum+=p.speed
    }
    assert.ok(sum>last);last=sum
  }
})

test('one homer is baseball, two by the same man is personal, and a killing settles it',()=>{
  const arm={...armFor(3,0,2,names),temper:.8}
  const hit={homer:true,runs:1,killed:false,dodgedBean:false}
  const one=remember(noGrudge(),4,hit), two=remember(one,4,hit)
  assert.ok(rageAt(arm,one,4)>0 && rageAt(arm,one,4)<rageAt(arm,two,4))
  assert.ok(rageAt(arm,two,4)>=.85,'the second homer should have him throwing')
  assert.ok(rageAt(arm,two,5)<.5,'the next man is not the one he is angry with')
  const count={strikes:0,rage:rageAt(arm,two,4),rattled:false,pitch:0}
  assert.equal(callPitch(arm,2001,count).bean,true)
  assert.ok(!callPitch(arm,2001,{...count,rattled:true}).bean,'a brave dodge earns an honest pitch')
  assert.equal(rageAt(arm,remember(two,4,{...hit,homer:false,killed:true}),4),0)
  const warned=remember(remember(two,4,{...hit,homer:false,dodgedBean:true}),4,{...hit,homer:false,dodgedBean:true})
  assert.equal(relief(arm,warned,false),'ejected')
  assert.equal(relief(arm,warned,true),'killed')
})

test('a brave dodge is a ball, an early bail is still a strike',()=>{
  const taken:Play={result:'taken',down:0,tick:9}
  assert.equal(apply(fresh(),taken).strikes,1)
  assert.deepEqual(apply({...fresh(),strikes:2},{...taken,dodged:true}),{...fresh(),strikes:2,balls:1})
})

test('a club remembers its dead, answers with one pitch each, and tells the reliever',()=>{
  const death:Play={result:'death',down:0,tick:9}
  let m=newMatch(1,1,3,4,names)
  assert.ok(!playerBats(m))
  // The player kills two visitors. The visitors' own pitcher now owes two.
  m=afterPitch(m,1,death,{runs:0,bean:false,killed:true},4,names).match
  assert.deepEqual([m.home.grudge.owed,m.away.grudge.owed],[0,1])
  const one=rageAt(m.away.arm,m.away.grudge,7)
  m=afterPitch(m,2,death,{runs:0,bean:false,killed:true},4,names).match
  assert.equal(m.away.grudge.owed,2)
  assert.ok(one>=.5&&rageAt(m.away.arm,m.away.grudge,7)>one,'one death gets a warning thrown, more get worse')
  assert.equal(callPitch(m.away.arm,2001,{strikes:0,rage:one,rattled:false,pitch:0}).bean,true)
  // Throwing at somebody settles one of them, hit or miss.
  m=nextHalf({...m,over:false})
  assert.ok(playerBats(m))
  const missed:Play={result:'taken',down:0,tick:9,dodged:true}
  m=afterPitch(m,1,missed,{runs:0,bean:true,killed:false},4,names).match
  assert.equal(m.away.grudge.owed,1)
  assert.equal(m.home.grudge.owed,0,'a dodge is nobody dead')
  // The next arm keeps the list and the names, and none of the runs.
  const worn=remember({...noGrudge(),owed:2},4,{homer:true,runs:3,killed:false,dodgedBean:true}),next=handOver(worn)
  assert.deepEqual([next.owed,next.homers[4],next.runs,next.dodged,next.total],[2,1,0,0,0])
  assert.equal(rageAt(m.away.arm,noGrudge(),4),0)
  // Enough home runs make him furious with everybody. That is not the same as being owed a body.
  assert.deepEqual([forADeath(worn,5),forADeath({...worn,owed:0},5),forADeath({...worn,homers:{4:2}},4)],[true,false,false])
})

test('dodging twice in one at-bat is a walk, and a walk forces runners along',()=>{
  const dodge:Play={result:'taken',down:0,tick:9,dodged:true}
  const once=apply(fresh(),dodge),twice=apply(once,dodge)
  assert.equal(WALK,2)
  assert.deepEqual([once.batter,once.bases,once.balls],[1,[null,null,null],1])
  assert.deepEqual([twice.batter,twice.bases,twice.balls,twice.strikes,twice.outs],[2,[1,null,null],undefined,0,0])
  // The count belongs to the at-bat: an out in between starts the next batter at nothing.
  assert.equal(apply(once,{result:'out',down:0,tick:9}).balls,undefined)
  const loaded=apply({...fresh(),batter:4,bases:[3,2,1],balls:1},dodge)
  assert.deepEqual([loaded.runs,loaded.bases],[1,[4,3,2]])
  // First base is open, so nobody else has to move.
  assert.deepEqual(apply({...fresh(),batter:4,bases:[null,2,null],balls:1},dodge).bases,[4,2,null])
})

test('home bats last, skips a half it does not need, and can walk it off',()=>{
  let m=newMatch(1,1,3,4,names)
  assert.ok(!playerBats(m))
  for(const inning of [1,2]){
    m=nextHalf(half(m,...three).m);assert.ok(playerBats(m))
    m=nextHalf(half(m,...three).m);assert.equal(m.inning,inning+1)
  }
  m=nextHalf(half(m,homer,...three).m)
  assert.equal(total(m.away),1)
  const tied=half(m,homer,...three).m
  assert.ok(!tied.over,'a tie plays on')
  assert.deepEqual([nextHalf(tied).inning,nextHalf(tied).half],[4,'top'])
  const won=half(m,homer,homer,out).m
  assert.deepEqual([won.over,won.won,won.reason,total(won.home)],[true,true,'walkoff',2])
  assert.equal(half(m,...three).m.won,false)
  let ahead=nextHalf(half(newMatch(1,1,3,4,names),...three).m)
  ahead=half(ahead,homer,...three).m
  ahead=nextHalf(half(nextHalf(half(nextHalf(ahead),...three).m),...three).m)
  assert.deepEqual([ahead.inning,ahead.half],[3,'top'])
  assert.equal(half(ahead,...three).m.reason,'score','no bottom half when already ahead')
})

test('ten runs with the lead ends a half, a side that is behind bats on, and nobody loses a turn',()=>{
  const s=(runs:number):Inning=>({...fresh(),runs,batter:6})
  const top=newMatch(1,1,3,4,names)
  assert.equal(mercy(record(top,s(9),0),s(9)),false)
  assert.equal(mercy(record(top,s(10),0),s(10)),true)
  const stopped={...s(10),over:true},m=settle(record(top,stopped,0),stopped)
  assert.equal(m.over,false)
  assert.equal(spared(m,stopped),true)
  assert.equal(spared(m,{...stopped,outs:3}),false)
  assert.equal(m.away.batter,6)
  // Home trails by 14, so ten runs is only the start of a comeback.
  const bottom={...nextHalf(m),away:{...m.away,runs:[14]}}
  assert.equal(mercy(record(bottom,s(12),0),s(12)),false)
  assert.equal(mercy(record(bottom,s(14),0),s(14)),false)
  assert.equal(mercy(record(bottom,s(15),0),s(15)),true)
  // In the last inning going ahead is a walk-off, never a mercy.
  const last=settle(record({...bottom,inning:3},s(15),0),s(15))
  assert.deepEqual([last.over,last.reason,mercy(last,s(15))],[true,'walkoff',false])
})
test('the dead stay dead and the order carries on between innings',()=>{
  let m=newMatch(1,1,3,4,names)
  const {m:after,s}=half(m,{result:'death',down:0,tick:1},...three)
  assert.deepEqual(after.away.dead,[1])
  assert.equal(s.batter,4)
  const later=openHalf(nextHalf(nextHalf(after)))
  assert.deepEqual([later.batter,later.deaths,later.outs,later.runs],[5,[1],0,0])
  const wiped:Inning={...fresh(),deaths:[1,2,3,4,5,6,7,8,9],over:true}
  const lost=settle(record({...m,half:'bottom'},wiped,0),wiped)
  assert.deepEqual([lost.over,lost.won,lost.reason],[true,false,'roster'])
  assert.equal(batting(m).name,m.away.name)
})

test('tension rises late and close, and records survive bad storage',()=>{
  const m=newMatch(1,1,9,4,names), bases:Inning={...fresh(),bases:[1,2,3],outs:2}
  assert.ok(tension(m,fresh())<.2)
  assert.ok(tension({...m,inning:9,half:'bottom'},bases)>.9)
  assert.ok(tension({...m,inning:9,away:{...m.away,runs:[12]}},bases)<.1)
  assert.deepEqual(readRecord('{"wins":"x","beaten":9}'),{wins:0,losses:0,streak:0,bestStreak:0,beaten:4})
  assert.deepEqual(readRecord('nope').wins,0)
  const r=finishGame(readRecord(null),{...m,over:true,won:true})
  assert.deepEqual([r.wins,r.streak,r.beaten],[1,1,1])
})

test('the swing read is plain words and matches the band it was nearest',async()=>{
  const {plainRead}=await import('../src/hud')
  assert.equal(plainRead(0,1),'Dead center on 2B · Full power')
  assert.equal(plainRead(-9),'Dead center on ◆ HR')
  assert.equal(plainRead(-16,.7),'A hair late for 3B · 70% power')
  assert.equal(plainRead(13),'Bit early for 1B')
  assert.equal(plainRead(26),'Way behind it')
})

test('a full power swing near a diamond is read against the diamond, and only a real hit is dead center',async()=>{
  const {plainRead,plannedCall}=await import('../src/hud')
  assert.equal(plainRead(-7.6,1),'A hair late for ◆ HR · Full power')
  assert.equal(plainRead(-9.9,1),'Dead center on ◆ HR · Full power')
  assert.equal(plainRead(1.1,1),'A hair late for 2B · Full power')
  assert.equal(plannedCall({offset:-7.6,power:1,result:'miss',popup:true}),'Popped up · Release a touch sooner for ◆ HR')
  assert.equal(plannedCall({offset:9,power:.7,result:'miss'}),'Fly ball short · ◆ needs 78% power')
  assert.equal(plannedCall({offset:-4.3,power:.8,result:'miss'}),'Wide of 2B · Hold a touch longer')
  assert.equal(plannedCall({offset:21,power:1,result:'foul'}),'Foul · Behind 1B · Release sooner')
  assert.equal(plannedCall({offset:0,result:'death'}),'Inside pitch · Wait for it, then dodge')
  for(const result of ['safe','out','homer','whiff','taken','clear'] as const)assert.equal(plannedCall({offset:0,result}),undefined)
})

test('the card never blames power at full power or calls a rackless swing dead center on a homer',async()=>{
  const {createSimulation,initEngine}=await import('../src/engine')
  const {effectiveOffset}=await import('../src/laneTiming')
  const {plainRead,plannedCall,HOMER_POWER}=await import('../src/hud')
  const {decide}=await import('../src/defense')
  const {resolve}=await import('../src/rules')
  await initEngine()
  const plan={level:2 as const,stuff:'fastball' as const,aimX:0,breakX:0,speed:1.1}
  const play=(offset:number,power:number)=>{
    const swing={seed:2003,weight:12 as const,plan,holdTick:0,releaseTick:null as number|null,powerTick:0,power}
    const sim=createSimulation(swing.seed,{decide,resolve},swing)
    swing.releaseTick=sim.frame.contactTick!+offset;swing.powerTick=sim.frame.arrowTick!
    while(!sim.frame.play)sim.step(swing)
    const f=sim.frame,effective=effectiveOffset(offset,f.plate),{result}=f.play!
    sim.dispose()
    return {result,read:plainRead(effective,power),call:plannedCall({offset:effective,power,result,popup:f.popup})}
  }
  let homers=0
  for(let offset=-12;offset<=12;offset++){
    const {result,read,call}=play(offset,1)
    if(result==='homer')homers++
    if(result==='homer')assert.ok(read.includes('◆ HR'),`${offset}: homer read "${read}"`)
    else assert.ok(!read.startsWith('Dead center on ◆ HR'),`${offset}: ${result} read "${read}"`)
    assert.ok(!call?.includes('power'),`${offset}: "${call}"`)
  }
  assert.ok(homers>=2)
  assert.equal(play(-9,HOMER_POWER).result,'homer')
  assert.equal(play(-9,HOMER_POWER-.03).call,'Fly ball short · ◆ needs 78% power')
})

test('every arm knocked out of a Full Game is replaced by a better one',()=>{
  // The default opponent once never got past Pro, so nobody met the pitchers who are hard to homer off.
  let m=nextHalf(newMatch(9,1,3,4,names))
  const met=[m.away.arm.level]
  for(let i=0;i<4;i++){m=afterPitch(m,1,homer,{...quiet,killed:true},4,names).match;met.push(m.away.arm.level)}
  assert.deepEqual(met,[1,2,3,4,4])
})
