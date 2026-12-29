import test,{before} from 'node:test'
import assert from 'node:assert/strict'
import {CONTACT,type Play,type Swing} from '../src/contracts'
import {decide} from '../src/defense'
import {createSimulation,initEngine,replay} from '../src/engine'
import {SHOWCASE_MAX} from '../src/pitches'
import {apply,resolve} from '../src/rules'
import {CHALLENGES,challengeSeed,checkChallenge,createChallengeInning,loadCompletedChallenges,markChallengeComplete,
  type ChallengeId,type ChallengeProgress} from '../src/challenges'

before(initEngine)
/** The campaign that follows these has its own tests and its own rules. */
const ORIGINALS=CHALLENGES.slice(0,8)
const get=(id:ChallengeId)=>CHALLENGES.find(c=>c.id===id)!

type Move=Partial<Pick<Swing,'releaseTick'|'bailTick'|'diveTick'>>
/** The real replay, plus what the game sees along the way: any split and the dive. */
function swing(input:Swing){
  const {play,events}=replay(input,{decide,resolve})
  const sim=createSimulation(input.seed,{decide,resolve})
  const splits=new Map<string,number>()
  let returned=false
  try{
    while(!sim.frame.play){
      const f=sim.step(input)
      returned||=f.events.some(e=>e.kind==='return')
      // The rule the game uses for its split call: two pins, over 1.5 m apart, during the spare attempt.
      const up=f.pins.filter(p=>p.base===f.base&&!p.down), name=up.map(p=>p.id).join('-')
      if((f.windup||returned)&&!f.play&&up.length===2&&!splits.has(name)
        &&Math.hypot(up[0].pos.x-up[1].pos.x,up[0].pos.z-up[1].pos.z)>1.5) splits.set(name,f.tick)
    }
    assert.deepEqual(sim.frame.play,play)
    return {play,events,dive:sim.frame.dive,splits,splitSeen:splits.size>0}
  }finally{sim.dispose()}
}
/** Plays an attempt through the real engine and rules until it is decided or the moves run out. */
function attempt(id:ChallengeId,moves:Move[]){
  const challenge=get(id)
  let state=createChallengeInning(challenge)
  const verdicts:ChallengeProgress[]=[], swings:ReturnType<typeof swing>[]=[]
  for(const [pitch,move] of moves.entries()){
    const s=swing({seed:challengeSeed(challenge,pitch),holdTick:0,releaseTick:null,
      ...(challenge.shift&&{shift:challenge.shift}),...move})
    const after=apply(state,s.play)
    verdicts.push(checkChallenge(challenge,{before:state,after,play:s.play,dive:s.dive,splitSeen:s.splitSeen,shift:challenge.shift}))
    swings.push(s);state=after
    if(verdicts.at(-1)!=='continue') break
  }
  return {verdicts,swings,state,plays:swings.map(s=>s.play.result+(s.play.base??''))}
}
const at=(releaseTick:number):Move=>({releaseTick})
const bail:Move={bailTick:150}

test('clean-sweep is won by a clear and lost by a partial hit',()=>{
  const won=attempt('clean-sweep',[at(161)])
  assert.deepEqual([won.plays,won.verdicts],[['clear3'],['won']])
  // A strike throws the same ball again.
  assert.deepEqual(attempt('clean-sweep',[at(80),at(161)]).verdicts,['continue','won'])
  assert.deepEqual(attempt('clean-sweep',[at(80),at(80),at(80)]).verdicts,['continue','continue','lost'])
  assert.deepEqual(attempt('clean-sweep',[at(195)]).verdicts,['lost'])
})

test('clutch-slide is out standing up, safe with a timed dive, and lost with an early one',()=>{
  const upright=attempt('clutch-slide',[at(197)])
  assert.deepEqual([upright.plays,upright.verdicts],[['out1'],['lost']])
  const slide=attempt('clutch-slide',[{releaseTick:197,diveTick:575}])
  assert.deepEqual([slide.plays,slide.verdicts],[['safe1'],['won']])
  assert.equal(slide.swings[0].dive?.quality,'perfect')
  const early=attempt('clutch-slide',[{releaseTick:197,diveTick:500}])
  assert.equal(early.swings[0].dive?.quality,'early')
  assert.deepEqual(early.verdicts,['lost'])
  assert.deepEqual(attempt('clutch-slide',[at(200)]).plays,['safe1'])
  assert.deepEqual(attempt('clutch-slide',[at(200)]).verdicts,['lost'])
})

test('beat-the-shift is won without the fielder touching the ball, so any shading loses to it',()=>{
  const won=attempt('beat-the-shift',[at(161)])
  assert.deepEqual([won.plays,won.verdicts],[['clear3'],['won']])
  assert.ok(!won.swings[0].events.some(e=>e.kind==='pickup'))
  assert.deepEqual(attempt('beat-the-shift',[at(195)]).verdicts,['lost'])
  const c=get('beat-the-shift'), start=createChallengeInning(c), {play}=won.swings[0]
  assert.equal(checkChallenge(c,{before:start,after:won.state,play}),'lost','no shift, no credit')
})

test('split-survivor is won against a live 2–10',()=>{
  const won=attempt('split-survivor',[at(178)])
  assert.deepEqual([won.plays,won.verdicts],[['safe2'],['won']])
  const {splits,events,play}=won.swings[0], seen=splits.get('2-10')
  assert.ok(events.some(e=>e.kind==='return'))
  assert.ok(seen!==undefined&&play.tick-seen>120,'the split stands for over a second of live race')
  const plain=attempt('split-survivor',[at(195)])
  assert.deepEqual([plain.plays,plain.swings[0].splitSeen,plain.verdicts],[['safe1'],false,['lost']])
})

test('bases-loaded-two-outs is won by a double or by two singles',()=>{
  const double=attempt('bases-loaded-two-outs',[at(179)])
  assert.deepEqual([double.plays,double.verdicts,double.state.runs],[['clear2'],['won'],2])
  const singles=attempt('bases-loaded-two-outs',[at(195),at(195)])
  assert.deepEqual([singles.plays,singles.verdicts,singles.state.runs],[['safe1','safe1'],['continue','won'],2])
  const out=attempt('bases-loaded-two-outs',[at(197)])
  assert.deepEqual([out.plays,out.verdicts,out.state.over],[['out1'],['lost'],true])
})

test('inside-survivor is won by bailing or swinging, and lost by leaning in',()=>{
  const patient=attempt('inside-survivor',[bail,bail,at(162)])
  assert.deepEqual([patient.plays,patient.verdicts],[['taken','taken','clear3'],['continue','continue','won']])
  assert.deepEqual(attempt('inside-survivor',[at(181)]).verdicts,['won'])
  assert.deepEqual(attempt('inside-survivor',[bail,bail,bail]).verdicts,['continue','continue','won'])
  const greedy=attempt('inside-survivor',[bail,at(CONTACT+20)])
  assert.deepEqual([greedy.plays,greedy.verdicts],[['taken','death'],['continue','lost']])
})

test('ghost-rally is won by a big hit or by two singles',()=>{
  const big=attempt('ghost-rally',[at(163)])
  assert.deepEqual([big.plays,big.verdicts,big.state.runs],[['clear3'],['won'],1])
  const singles=attempt('ghost-rally',[at(196),at(195)])
  assert.deepEqual([singles.plays,singles.verdicts],[['safe1','safe1'],['continue','won']])
  assert.deepEqual(singles.state.deaths,[1])
  // One out to start, so one more is allowed.
  assert.deepEqual(attempt('ghost-rally',[at(181),at(199)]).verdicts,['continue','lost'])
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
    assert.ok(c.seeds.length>0&&c.seeds.every(s=>s>0&&s<=SHOWCASE_MAX),c.id)
    // Only the brushback clinic may throw inside.
    assert.ok(c.seeds.every(s=>(s%5===0)===(c.id==='inside-survivor')),c.id)
    const a=createChallengeInning(c), pristine=structuredClone(a)
    assert.ok(!a.over&&a.runs===0&&!a.deaths.includes(a.batter)&&!a.bases.includes(a.batter),c.id)
    a.bases[0]=9;a.deaths.push(9)
    assert.deepEqual(createChallengeInning(c),pristine,c.id)
  }
  assert.deepEqual(createChallengeInning(get('bases-loaded-two-outs')),
    {runs:0,outs:2,strikes:0,deaths:[],batter:4,bases:[3,2,1],over:false})
  assert.deepEqual([0,1,2,3].map(n=>challengeSeed(get('inside-survivor'),n)),[5,10,15,5])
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
