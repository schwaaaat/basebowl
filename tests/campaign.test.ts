import test,{before} from 'node:test'
import assert from 'node:assert/strict'
import type {Play} from '../src/contracts'
import {CAMPAIGN,type CampaignId} from '../src/campaign'
import {CHALLENGES,checkChallenge,createChallengeInning,loadCompletedChallenges,markChallengeComplete,nextChallenge,
  type ChallengeId,type ChallengeProgress} from '../src/challenges'
import {decide} from '../src/defense'
import {createSimulation,initEngine,replay,weightForSeed} from '../src/engine'
import {apply,resolve} from '../src/rules'
import {LOCKS,SOLUTIONS,challenge,toInput,type Move} from './campaignSolutions'

before(initEngine)

/** Plays an attempt the way main.ts does, until it is decided or the moves run out. */
function attempt(id:ChallengeId,moves:readonly Move[]){
  const c=challenge(id)
  let state=createChallengeInning(c)
  const verdicts:ChallengeProgress[]=[], plays:string[]=[]
  for(const [pitch,move] of moves.entries()){
    const input=toInput(c,pitch,move)
    // The game builds the simulation before the swing exists, then hands it the input a tick at a time.
    const sim=createSimulation(input.seed,{decide,resolve},{shift:c.shift})
    while(!sim.frame.play) sim.step(input)
    const {play,dive}=sim.frame, after=apply(state,play)
    sim.dispose()
    verdicts.push(checkChallenge(c,{before:state,after,play,dive,shift:input.shift}))
    plays.push(play.result+(play.base??''))
    state=after
    if(verdicts.at(-1)!=='continue') break
  }
  return {verdicts,plays,state,last:verdicts.at(-1)}
}
const range=([from,to]:readonly [number,number])=>Array.from({length:to-from+1},(_,i)=>from+i)

for(const {id,moves,window} of SOLUTIONS) test(`${id}: the listed solution wins, and so does everything near it`,()=>{
  const c=challenge(id), won=attempt(id,moves)
  assert.deepEqual(won.verdicts,[...moves.slice(1).map(()=>'continue'),'won'],won.plays.join())
  // Instant replay takes a different route through the engine and must agree.
  moves.forEach((move,pitch)=>{
    const {play}=replay(toInput(c,pitch,move),{decide,resolve})
    assert.equal(play.result+(play.base??''),won.plays[pitch])
  })
  if(!window) return
  const tap='tap' in Object(moves[0])
  for(const at of range(window)) for(const lock of tap?[0]:LOCKS)
    assert.equal(attempt(id,moves.map(()=>tap?{tap:at}:{at,lock})).last,'won',`${id} released ${at} with the lock ${lock} off`)
})

test('no single habit clears the campaign',()=>{
  const habits:Record<string,Move>={third:{at:-18},'home run':{at:-9},second:{at:0},first:{at:18},'quick first':{tap:16},'never let go':{at:null},bail:'bail'}
  const cleared=Object.fromEntries(Object.entries(habits).map(([name,move])=>
    [name,CAMPAIGN.filter(c=>attempt(c.id,Array(4).fill(move)).last==='won').map(c=>c.id)]))
  assert.deepEqual(cleared.bail,[])
  assert.deepEqual(cleared['never let go'],['team-player'],'dying is the answer once')
  for(const [name,ids] of Object.entries(cleared)) assert.ok(ids.length<=4,`${name} clears ${ids}`)
  // A homer empties the bases or overshoots, so it only settles the first and last.
  assert.deepEqual(cleared['home run'],['any-hit','last-standing'])
})

test('a strike costs a strike, not the attempt, until the finale',()=>{
  for(const {id,moves} of SOLUTIONS){
    const after=attempt(id,['bail',...moves])
    assert.deepEqual([after.verdicts[0],after.last],id==='last-standing'?['lost','lost']:['continue','won'],id)
  }
})

test('goals are judged on the bases and the play, never on runs',()=>{
  const play=(result:Play['result'],base?:Play['base']):Play=>({result,base,down:0,tick:0})
  const judge=(id:CampaignId,p:Play)=>{
    const c=challenge(id), start=createChallengeInning(c)
    // Fans struck by an earlier homer keep adding runs. They must not buy a win.
    start.runs=40
    return checkChallenge(c,{before:start,after:apply(start,p),play:p,shift:c.shift})
  }
  const table:Record<CampaignId,[Play['result'],Play['base']?][]>={
    'any-hit':[['safe',1],['safe',2],['safe',3],['clear',1],['clear',2],['clear',3],['homer']],
    'standing-room':[['safe',1],['clear',1],['death']],
    'right-at-them':[['safe',2],['clear',2]],
    'first-alive':[['safe',1],['clear',1]],
    'team-player':[['death']],
    'three-weights':[],
    'last-standing':[['safe',3],['clear',3],['homer']],
  }
  const every:[Play['result'],Play['base']?][]=[['safe',1],['safe',2],['safe',3],['clear',1],['clear',2],['clear',3],['homer'],['death'],['out',1],['miss']]
  for(const c of CAMPAIGN) for(const [result,base] of every){
    const wins=table[c.id].some(w=>w[0]===result&&w[1]===base)
    assert.equal(judge(c.id,play(result,base))==='won',wins,`${c.id}: ${result}${base??''}`)
  }
})

test('three-weights forgives one out, and a wrong hit can still be mended',()=>{
  const p=(result:Play['result'],base?:Play['base']):Play=>({result,base,down:0,tick:0})
  const run=(plays:Play[])=>{
    const c=challenge('three-weights')
    let state=createChallengeInning(c)
    return plays.map(play=>{const was=state;state=apply(was,play);return checkChallenge(c,{before:was,after:state,play})})
  }
  assert.deepEqual(run([p('safe',1),p('out',1),p('safe',1),p('clear',1)]),['continue','continue','continue','won'])
  assert.deepEqual(run([p('safe',1),p('out',1),p('miss')]),['continue','continue','lost'])
  assert.deepEqual(run([p('homer'),p('safe',1),p('safe',1),p('safe',1)]),['continue','continue','continue','won'])
})

test('the campaign follows the original eight, fits the screen and starts from legal innings',()=>{
  assert.deepEqual(CHALLENGES.slice(8),CAMPAIGN)
  assert.equal(new Set(CHALLENGES.map(c=>c.id)).size,CHALLENGES.length)
  assert.deepEqual(SOLUTIONS.map(s=>s.id),CAMPAIGN.map(c=>c.id))
  assert.deepEqual(challenge('three-weights').seeds.map(s=>weightForSeed(s)),[8,12,16],'the brief names the weights')
  for(const c of CAMPAIGN){
    // The originals run to 26, 57 and 66 characters. The mission box is 29vw wide on a phone held sideways.
    assert.ok(c.title.length<=26&&c.brief.length<=57&&c.hint.length<=66,c.id)
    assert.ok(c.seeds.every(s=>s>1000),c.id)
    assert.equal(c.seeds.every(s=>s%5===0),/inside|Eight dead/.test(c.brief),`${c.id}: the brief warns of inside pitches`)
    const s=createChallengeInning(c), on=s.bases.filter(id=>id!==null)
    assert.ok(!s.over&&s.runs===0&&!s.deaths.includes(s.batter)&&!on.includes(s.batter)&&new Set(on).size===on.length,c.id)
    s.bases[0]=s.batter;s.deaths.push(s.batter)
    assert.notDeepEqual(createChallengeInning(c),s,c.id)
  }
})

test('old saves still load, and next walks the unfinished challenges in order',()=>{
  const data:Record<string,string>={'dbl.challenges':'["clean-sweep","yard-work"]'}
  const s={getItem:(k:string)=>data[k]??null,setItem:(k:string,v:string)=>{data[k]=v}}
  const old=loadCompletedChallenges(s)
  assert.deepEqual(old,['clean-sweep','yard-work'])
  const done=markChallengeComplete('any-hit',old,s)
  assert.deepEqual(loadCompletedChallenges(s),['clean-sweep','yard-work','any-hit'])
  assert.equal(nextChallenge('any-hit',done)?.id,'standing-room')
  assert.equal(nextChallenge('last-standing',done)?.id,'clutch-slide','wraps to the first one missed')
  assert.equal(nextChallenge(undefined,[])?.id,'clean-sweep')
  assert.equal(nextChallenge('yard-work',CHALLENGES.map(c=>c.id)),undefined)
  assert.equal(nextChallenge('last-standing',CHALLENGES.slice(0,-1).map(c=>c.id)),undefined,'never offers the one just played')
})
