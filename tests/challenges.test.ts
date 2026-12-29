import test,{before} from 'node:test'
import assert from 'node:assert/strict'
import {CONTACT,type Play,type Swing} from '../src/contracts'
import {decide} from '../src/defense'
import {createSimulation,initEngine,replay} from '../src/engine'
import {SHOWCASE_MAX} from '../src/pitches'
import {apply,resolve} from '../src/rules'
import {CHALLENGES,challengeSeed,checkChallenge,createChallengeInning,loadCompletedChallenges,markChallengeComplete,
  type ChallengeId,type ChallengeProgress} from '../src/challenges'
import {LOCKS,toInput,type Move as Press} from './campaignSolutions'
import {ORIGINAL_SOLUTIONS} from './challengeSolutions'

before(initEngine)
/** The campaign that follows these has its own tests and its own rules. */
const ORIGINALS=CHALLENGES.slice(0,8)
const get=(id:ChallengeId)=>CHALLENGES.find(c=>c.id===id)!

type Move=Partial<Pick<Swing,'holdTick'|'releaseTick'|'bailTick'|'diveTick'>>
/** The real replay, checked against the step-by-step game, plus the dive. */
function swing(input:Swing){
  const {play,events}=replay(input,{decide,resolve})
  const sim=createSimulation(input.seed,{decide,resolve})
  try{
    while(!sim.frame.play) sim.step(input)
    assert.deepEqual(sim.frame.play,play)
    return {play,events,dive:sim.frame.dive,arrivalTick:sim.frame.originalArrivalTick}
  }finally{sim.dispose()}
}
/** Plays an attempt through the real engine and rules until it is decided or the moves run out. Every swing is the classic hold. */
function attempt(id:ChallengeId,moves:Move[]){
  const challenge=get(id)
  let state=createChallengeInning(challenge)
  const verdicts:ChallengeProgress[]=[], swings:ReturnType<typeof swing>[]=[]
  for(const [pitch,move] of moves.entries()){
    const s=swing({seed:challengeSeed(challenge,pitch),holdTick:0,releaseTick:null,
      ...(challenge.shift&&{shift:challenge.shift}),...move})
    const after=apply(state,s.play)
    verdicts.push(checkChallenge(challenge,{before:state,after,play:s.play,dive:s.dive,shift:challenge.shift}))
    swings.push(s);state=after
    if(verdicts.at(-1)!=='continue') break
  }
  return {verdicts,swings,state,plays:swings.map(s=>s.play.result+(s.play.base??''))}
}
const at=(releaseTick:number):Move=>({releaseTick})
const bail:Move={bailTick:150}

/** The same, but with the inputs main.ts records for a lock, a tap or a hold. Dives `dive` ticks before arrival. */
function press(id:ChallengeId,moves:readonly Press[],dive?:number){
  const c=get(id)
  let state=createChallengeInning(c), verdict:ChallengeProgress='continue'
  for(const [pitch,move] of moves.entries()){
    const input=toInput(c,pitch,move), sim=createSimulation(input.seed,{decide,resolve},{shift:c.shift})
    while(!sim.frame.play){
      const f=sim.frame
      if(dive&&input.diveTick===undefined&&f.arrivalTick&&f.arrivalTick-f.tick<=dive) input.diveTick=f.tick+1
      sim.step(input)
    }
    const {play,dive:dived}=sim.frame, after=apply(state,play)
    sim.dispose()
    verdict=checkChallenge(c,{before:state,after,play,dive:dived,shift:input.shift})
    state=after
    if(verdict!=='continue') break
  }
  return verdict
}

for(const {id,lead=[],center,windows,locks=LOCKS,tap,classic,dives=[undefined]} of ORIGINAL_SOLUTIONS)
  test(`${id} is won by a lock anywhere in its window, by a classic hold${tap===null?'':' and by a quick tap'}`,()=>{
    assert.ok(center===undefined||windows.some(([from,to])=>from<=center&&center<=to),'a perfect swing at the base in the hint wins')
    for(const dive of dives){
      for(const [from,to] of windows) for(let release=from;release<=to;release++) for(const lock of locks)
        assert.equal(press(id,[...lead,{at:release,lock}],dive),'won',`released ${release}, lock ${lock} off, dive ${dive}`)
      assert.equal(press(id,[...lead,{field:classic}],dive),'won',`classic, dive ${dive}`)
      if(tap!==null) assert.equal(press(id,[...lead,{tap}],dive),'won',`tap, dive ${dive}`)
    }
    if(tap===null) for(const at of [-9,9]) assert.equal(press(id,[{tap:at}]),'lost','a tap is short of the fence')
  })

test('nothing is won by standing there, and no one swing wins more than half',()=>{
  const habits:Record<string,Press>={third:{at:-18},'home run':{at:-9},second:{at:0},first:{at:18},'quick second':{tap:0}}
  for(const c of ORIGINALS) for(const idle of ['bail',{at:null},{field:null}] as Press[])
    assert.notEqual(press(c.id,Array(9).fill(idle)),'won',`${c.id} by ${JSON.stringify(idle)}`)
  // Delivering the pitch and never touching the bat again is what a new player does first.
  for(const c of ORIGINALS){
    const taken=attempt(c.id,Array(9).fill({holdTick:Infinity}))
    assert.equal(taken.verdicts.at(-1),'lost',c.id)
  }
  for(const [name,move] of Object.entries(habits)){
    const won=ORIGINALS.filter(c=>press(c.id,Array(4).fill(move))==='won').map(c=>c.id)
    assert.ok(won.length<=4,`${name} wins ${won}`)
  }
})

test('clean-sweep is won by a clear and lost by a partial hit',()=>{
  const won=attempt('clean-sweep',[at(161)])
  assert.deepEqual([won.plays,won.verdicts],[['clear3'],['won']])
  // A strike throws the same ball again.
  assert.deepEqual(attempt('clean-sweep',[at(80),at(161)]).verdicts,['continue','won'])
  assert.deepEqual(attempt('clean-sweep',[at(80),at(80),at(80)]).verdicts,['continue','continue','lost'])
  assert.deepEqual(attempt('clean-sweep',[at(195)]).verdicts,['lost'])
})

test('clutch-slide turns an out into a safe with a timed dive, and is lost standing or diving early',()=>{
  const upright=attempt('clutch-slide',[at(201)])
  assert.deepEqual([upright.plays,upright.verdicts],[['out1'],['lost']])
  const arrival=upright.swings[0].arrivalTick!
  const slide=attempt('clutch-slide',[{releaseTick:201,diveTick:arrival-30}])
  assert.deepEqual([slide.plays,slide.verdicts],[['safe1'],['won']])
  assert.equal(slide.swings[0].dive?.quality,'perfect')
  const early=attempt('clutch-slide',[{releaseTick:193,diveTick:arrival-110}])
  assert.equal(early.swings[0].dive?.quality,'early')
  assert.deepEqual(early.verdicts,['lost'])
  assert.deepEqual(attempt('clutch-slide',[at(193)]).plays,['safe1'])
  assert.deepEqual(attempt('clutch-slide',[at(193)]).verdicts,['lost'])
})

test('beat-the-shift is won without the fielder touching the ball, so any shading loses to it',()=>{
  const won=attempt('beat-the-shift',[at(161)])
  assert.deepEqual([won.plays,won.verdicts],[['clear3'],['won']])
  assert.ok(!won.swings[0].events.some(e=>e.kind==='pickup'))
  assert.deepEqual(attempt('beat-the-shift',[at(195)]).verdicts,['lost'])
  const c=get('beat-the-shift'), start=createChallengeInning(c), {play}=won.swings[0]
  assert.equal(checkChallenge(c,{before:start,after:won.state,play}),'lost','no shift, no credit')
})

test('split-survivor wants second base with pins up, after a throw, and not all ten',()=>{
  const won=attempt('split-survivor',[at(190)])
  assert.deepEqual([won.plays,won.verdicts],[['safe2'],['won']])
  assert.ok(won.swings[0].events.some(e=>e.kind==='return')&&won.swings[0].play.down<10)
  const tidy=attempt('split-survivor',[at(194)])
  assert.deepEqual([tidy.plays,tidy.verdicts],[['clear2'],['lost']])
  const single=attempt('split-survivor',[at(207)])
  assert.deepEqual([single.plays,single.verdicts],[['safe1'],['lost']])
})

test('bases-loaded-two-outs is won by a double or by two singles',()=>{
  const double=attempt('bases-loaded-two-outs',[at(179)])
  assert.deepEqual([double.plays,double.verdicts,double.state.runs],[['clear2'],['won'],2])
  const singles=attempt('bases-loaded-two-outs',[at(195),at(195)])
  assert.deepEqual([singles.plays,singles.verdicts,singles.state.runs],[['safe1','safe1'],['continue','won'],2])
  const out=attempt('bases-loaded-two-outs',[at(181)])
  assert.deepEqual([out.plays,out.verdicts,out.state.over],[['out2'],['lost'],true])
})

test('inside-survivor wants a hit on the last strike: not before, not a strikeout and not a funeral',()=>{
  const patient=attempt('inside-survivor',[bail,bail,at(180)])
  assert.deepEqual([patient.plays,patient.verdicts],[['taken','taken','clear2'],['continue','continue','won']])
  // The very same swing on the first pitch is a hit, and a failure.
  const hasty=attempt('inside-survivor',[at(180)])
  assert.deepEqual([hasty.plays,hasty.verdicts],[['clear2'],['lost']])
  assert.deepEqual(attempt('inside-survivor',[bail,bail,bail]).verdicts,['continue','continue','lost'])
  const greedy=attempt('inside-survivor',[bail,at(CONTACT+20)])
  assert.deepEqual([greedy.plays,greedy.verdicts],[['taken','death'],['continue','lost']])
  const c=get('inside-survivor')
  for(const strikes of [0,1,2]) for(const play of [{result:'safe',base:1},{result:'clear',base:3},{result:'homer'}] as Play[]){
    const start={...createChallengeInning(c),strikes}
    assert.equal(checkChallenge(c,{before:start,after:apply(start,play),play}),strikes===2?'won':'lost',play.result+' at '+strikes)
  }
})

test('ghost-rally is won by a big hit or by two singles',()=>{
  const big=attempt('ghost-rally',[at(180)])
  assert.deepEqual([big.plays,big.verdicts,big.state.runs],[['clear2'],['won'],1])
  const singles=attempt('ghost-rally',[at(196),at(195)])
  assert.deepEqual([singles.plays,singles.verdicts],[['safe1','safe1'],['continue','won']])
  assert.deepEqual(singles.state.deaths,[1])
  // One out to start, so one more is allowed.
  assert.deepEqual(attempt('ghost-rally',[at(181),at(181)]).verdicts,['continue','lost'])
})

test('yard-work is won over the fence and lost on the ground',()=>{
  const won=attempt('yard-work',[at(171)])
  assert.deepEqual([won.plays,won.verdicts],[['homer'],['won']])
  assert.deepEqual(attempt('yard-work',[at(161)]).verdicts,['lost'])
})

test('the catalogue is complete, on stable pitches, and starts clean every time',()=>{
  assert.deepEqual(ORIGINALS.map(c=>c.id),['clean-sweep','clutch-slide','beat-the-shift','split-survivor',
    'bases-loaded-two-outs','inside-survivor','ghost-rally','yard-work'])
  for(const c of ORIGINALS){
    // These two need the live fielder. The rest stay put when the live game is tuned.
    const live=c.id==='clutch-slide'||c.id==='split-survivor'
    assert.ok(c.seeds.length>0&&c.seeds.every(s=>s>0&&(s>SHOWCASE_MAX)===live),c.id)
    // Only the brushback clinic may throw inside.
    assert.ok(c.seeds.every(s=>(s%5===0)===(c.id==='inside-survivor')),c.id)
    const a=createChallengeInning(c), pristine=structuredClone(a)
    assert.ok(!a.over&&a.runs===0&&!a.deaths.includes(a.batter)&&!a.bases.includes(a.batter),c.id)
    a.bases[0]=9;a.deaths.push(9)
    assert.deepEqual(createChallengeInning(c),pristine,c.id)
  }
  assert.deepEqual(createChallengeInning(get('bases-loaded-two-outs')),
    {runs:0,outs:2,strikes:0,deaths:[],batter:4,bases:[3,2,1],over:false})
  assert.deepEqual([0,1,2,3].map(n=>challengeSeed(get('three-weights'),n)),[1026,1056,1019,1026])
})

test('a death extends the run challenges but ends the single at-bats',()=>{
  const death:Play={result:'death',down:0,tick:192}
  for(const c of ORIGINALS){
    const start=createChallengeInning(c)
    const verdict=checkChallenge(c,{before:start,after:apply(start,death),play:death,shift:c.shift})
    assert.equal(verdict,c.start?'continue':'lost',c.id)
  }
})

test('completion persists and tolerates bad or blocked storage',()=>{
  const data:Record<string,string>={}
  const s={getItem:(k:string)=>data[k]??null,setItem:(k:string,v:string)=>{data[k]=v}}
  assert.deepEqual(loadCompletedChallenges(s),[])
  const one=Object.freeze(markChallengeComplete('yard-work',[],s))
  const two=markChallengeComplete('clean-sweep',one,s)
  assert.deepEqual(two,['clean-sweep','yard-work'])
  assert.deepEqual(markChallengeComplete('yard-work',two,s),two)
  assert.deepEqual(loadCompletedChallenges(s),two)
  for(const bad of ['','{','null','{}','"yard-work"','7']){
    data['dbl.challenges']=bad
    assert.deepEqual(loadCompletedChallenges(s),[],bad)
  }
  data['dbl.challenges']='["nope",null,"yard-work","yard-work"]'
  assert.deepEqual(loadCompletedChallenges(s),['yard-work'])
  const blocked={getItem():string{throw new Error('blocked')},setItem(){throw new Error('blocked')}}
  assert.deepEqual(loadCompletedChallenges(blocked),[])
  assert.deepEqual(markChallengeComplete('yard-work',[],blocked),['yard-work'])
  assert.deepEqual(loadCompletedChallenges(null),[])
  assert.deepEqual(markChallengeComplete('yard-work',[],null),['yard-work'])
})
