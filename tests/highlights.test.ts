import test from 'node:test'
import assert from 'node:assert/strict'
import {HZ, type Dive, type GameEvent, type Inning, type Play, type Swing} from '../src/contracts'
import {decide} from '../src/defense'
import {createSimulation, initEngine, replay} from '../src/engine'
import {formatReelSummary, freshReel, recordHighlight, scoreDrama, type DramaContext, type HighlightReel} from '../src/highlights'
import {apply, fresh, resolve} from '../src/rules'

await initEngine()
const decisions = {decide,resolve}
const ARRIVAL = 600
const inning = (over:Partial<Inning>={}):Inning=>({...fresh(),...over})
const LOADED = inning({batter:4,bases:[3,2,1]})
const CLUTCH:Dive = {tick:570,quality:'perfect',deltaTicks:-20}
const safe = (down=8,base:1|2|3=1):Play=>({result:'safe',base,down,tick:ARRIVAL})
const homer:Play = {result:'homer',down:0,tick:400}
const clear = (base:1|2|3):Play=>({result:'clear',base,down:10,tick:300})
const out = (margin:number):Play=>({result:'out',base:2,down:10,tick:ARRIVAL-margin})
const death:Play = {result:'death',down:0,tick:190}

type Extra = Partial<Omit<DramaContext,'play'|'before'|'after'>>
const context = (play:Play,before=fresh(),extra:Extra={}):DramaContext=>
  ({play,before,after:apply(before,play),arrivalTick:play.base&&ARRIVAL,...extra})
const drama = (play:Play,before?:Inning,extra?:Extra)=>scoreDrama(context(play,before,extra))
const record = (reel:HighlightReel,play:Play,before?:Inning,extra?:Extra,seed=1)=>
  recordHighlight(reel,{...context(play,before,extra),input:{seed,holdTick:0,releaseTick:180},seed})

test('drama ranks from grand slam down to a routine safe',()=>{
  const turkey = {turkeysBefore:0,turkeysAfter:1}
  const ranked = [
    drama(homer,LOADED),
    drama(homer,inning({batter:3,bases:[2,1,null]})),
    drama(homer,inning({batter:2,bases:[1,null,null]})),
    drama(clear(1),undefined,turkey),
    drama(homer),
    drama(safe(),undefined,{dive:CLUTCH}),
    drama(safe(10)),
    drama(safe(),undefined,{leaveAtThrow:[7,10]}),
    drama(safe(),undefined,{leaveAtThrow:[10,2]}),
    drama(clear(3)),
    drama(out(1)),
    drama(safe()),
  ]
  assert.deepEqual(ranked.map(d=>d?.title),[
    'Grand Slam','3-Run Home Run','2-Run Home Run','Turkey at 1st','Solo Home Run','Clutch Dive at 1st','Dead Heat at 1st',
    '7–10 Split Survived','2–10 Split Survived','All Ten at 3rd','Out by 0.01s at 2nd','Safe at 1st'])
  assert.deepEqual(ranked.map(d=>d?.kind),
    ['homer','homer','homer','clear','homer','dive','close','split','split','clear','close','close'])
  ranked.slice(1).forEach((d,i)=>assert.ok(ranked[i]!.score>d!.score,`${ranked[i]!.title} beats ${d!.title}`))
})

test('runs and stacked feats never lift a play out of its band',()=>{
  const bestDive = drama(safe(10,3),LOADED,{dive:CLUTCH,leaveAtThrow:[7,10]})!
  assert.equal(bestDive.kind,'dive')
  assert.ok(bestDive.score<drama(homer)!.score)
  const worstSplit = drama(safe(),undefined,{leaveAtThrow:[3,7]})!
  assert.equal(worstSplit.title,'3–7 Split Survived')
  assert.ok(drama(clear(3),LOADED)!.score<worstSplit.score)
  assert.ok(drama(safe(8,3),LOADED)!.score<drama(clear(1))!.score)
})

test('deaths: a forced run and the ninth death outrank an ordinary one',()=>{
  const ordinary = drama(death)!, forced = drama(death,LOADED)!
  const ninth = drama(death,inning({batter:9,deaths:[1,2,3,4,5,6,7,8]}))!
  assert.equal(forced.title,'Posthumous Forced Run')
  assert.ok(ninth.score>forced.score && forced.score>ordinary.score)
  assert.ok([ordinary,forced,ninth].every(d=>d.kind==='death'))
})

test('routine plays are ignored, including anything after the inning closes',()=>{
  for(const result of ['whiff','taken','foul','miss'] as const){
    assert.equal(drama({result,down:0,tick:200}),null,result)
    assert.equal(drama({result,down:0,tick:200},inning({strikes:2})),null,`${result} on two strikes`)
  }
  assert.equal(drama(out(HZ)),null,'an out by a full second')
  assert.equal(drama(homer,inning({outs:3,over:true})),null)
  const reel = record(freshReel(),{result:'whiff',down:0,tick:200})
  assert.deepEqual(reel,{entries:[],top:null})
  assert.equal(formatReelSummary(reel),null)
})

test('near misses do not get the big label',()=>{
  const label = (play:Play,extra:Extra)=>drama(play,undefined,extra)!.title
  assert.equal(label(safe(9),{}),'Safe at 1st','safe on the arrival tick with a pin up is not a tie')
  assert.equal(label(safe(),{dive:{tick:500,quality:'early',deltaTicks:14}}),'Safe at 1st')
  assert.equal(label(safe(),{dive:{tick:ARRIVAL,quality:'perfect',deltaTicks:0}}),'Safe at 1st','a dive that gained nothing')
  assert.equal(label(safe(),{leaveAtThrow:[2,5]}),'Safe at 1st')
  assert.equal(label(out(6),{leaveAtThrow:[2,10]}),'Out by 0.05s at 2nd','a converted split did not survive')
  assert.equal(label(safe(10),{leaveAtThrow:[2,10]}),'Dead Heat at 1st')
  assert.equal(label(clear(2),{turkeysBefore:1,turkeysAfter:1}),'All Ten at 2nd')
})

test('the reel keeps the best three, and the later play wins a tie',()=>{
  let reel = freshReel()
  const plays:[Play,Inning?][] = [[safe()],[homer],[clear(3)],[clear(3)],[homer,LOADED],[death]]
  plays.forEach(([play,before],i)=>{
    const old = reel, snapshot = structuredClone(reel)
    reel = record(reel,play,before,{},i+1)
    assert.deepEqual(old,snapshot,'the previous reel is untouched')
    assert.equal(reel.top,reel.entries[0])
  })
  assert.deepEqual(reel.entries.map(e=>e.input.seed),[5,2,4])
  assert.deepEqual(record(freshReel(),homer),record(freshReel(),homer),'same play, same entry')
})

test('entries carry the numbers and survive the caller changing its objects',()=>{
  const before = structuredClone(LOADED), play = out(12), leaveAtThrow = [10,7]
  before.deaths.push(9)
  const input:Swing = {seed:7,holdTick:4,releaseTick:180,diveTick:570,shift:'left',pitchZone:'inside'}
  const params = {...context(play,before,{leaveAtThrow}),input,seed:7}
  const original = structuredClone(params)
  const reel = recordHighlight(freshReel(),params)
  assert.deepEqual(params,original,'recording mutates nothing')
  input.releaseTick = 1; input.shift = 'right'
  before.bases[0] = null; before.deaths.push(8); before.runs = 99
  play.down = 0; leaveAtThrow.push(1)
  const top = reel.top!
  assert.deepEqual(top.input,original.input)
  assert.deepEqual(top.before,original.before)
  assert.deepEqual(top.play,original.play)
  assert.deepEqual(top.leave,[7,10])
  assert.equal(top.marginSeconds,.1)
  assert.equal(top.batter,4)
  assert.equal(top.runsScored,0)
  assert.equal(record(freshReel(),homer,LOADED).top!.runsScored,4)
  assert.equal(record(freshReel(),safe(10)).top!.marginSeconds,0)
  assert.ok(!('marginSeconds' in record(freshReel(),safe()).top!),'no last pin, no margin')
})

test('every caption is one finished line for every seed',()=>{
  const cases:[Play,Inning?,Extra?][] = [
    [homer],[homer,LOADED,{turkeysBefore:0,turkeysAfter:1}],[clear(2)],[safe()],[safe(10)],[out(3)],
    [safe(),undefined,{dive:CLUTCH}],[safe(10),undefined,{dive:CLUTCH}],[safe(),undefined,{leaveAtThrow:[7,10]}],
    [death],[death,LOADED],[death,inning({batter:9,deaths:[1,2,3,4,5,6,7,8]})],
  ]
  for(const [play,before,extra] of cases) for(let seed=0;seed<24;seed++){
    const reel = record(freshReel(),play,before,extra,seed), card = formatReelSummary(reel)!
    assert.equal(card.title,reel.top!.title)
    assert.ok(card.caption.endsWith(reel.top!.caption))
    const {batter} = reel.top!
    assert.equal(card.caption.match(new RegExp(`Batter ${batter}\\.|#0${batter}`,'g'))?.length,1,`names the batter once: ${card.caption}`)
    for(const line of [card.badge,card.title,reel.top!.caption]){
      assert.ok(line.trim())
      assert.doesNotMatch(line,/undefined|null|NaN|Infinity|[{}\n]/)
    }
  }
})

/** One pitch, wired the way main.ts plays it, with an optional dive this many ticks before arrival. */
function live(seed:number,release:number,diveBefore?:number){
  const sim = createSimulation(seed,decisions), input:Swing = {seed,holdTick:0,releaseTick:null}
  const events:GameEvent[] = []
  let leaveAtThrow:number[]|undefined
  const standing = ()=>sim.frame.pins.filter(p=>p.base===sim.frame.base && !p.down).map(p=>p.id)
  try {
    while(!sim.frame.play){
      const {tick,arrivalTick} = sim.frame
      assert.ok(tick<2400)
      if(tick+1===release) input.releaseTick = release
      if(diveBefore && arrivalTick && input.diveTick===undefined && arrivalTick-tick<=diveBefore) input.diveTick = tick+1
      const f = sim.step(input)
      events.push(...structuredClone(f.events))
      if(f.events.some(e=>e.kind==='return')) leaveAtThrow = standing()
    }
    const {play,dive,arrivalTick} = structuredClone(sim.frame)
    return {input,events,play:play!,dive,arrivalTick,leaveAtThrow,leaveAtRuling:standing()}
  } finally { sim.dispose() }
}

test('a split the throw created counts, as in the 2–10 at seed 1',()=>{
  const leaves = {leaveAtThrow:[1,2,5,10],leaveAtRuling:[10,2]}
  const {top} = record(freshReel(),safe(),undefined,leaves)
  assert.equal(top!.title,'2–10 Split Survived')
  assert.deepEqual(top!.leave,[2,10])
  assert.deepEqual(record(freshReel(),out(3),undefined,leaves).top!.leave,[1,2,5,10])
  const {input,events,...shot} = live(1,178)
  const real = scoreDrama({...shot,before:fresh(),after:apply(fresh(),shot.play)})
  assert.equal(shot.leaveAtRuling.join(),'2,10')
  assert.equal(real?.title,'2–10 Split Survived')
})

test('stored inputs replay through the real engine to the same play and events',()=>{
  let recorded = 0, dives = 0
  for(let seed=1;seed<=12;seed++) for(const [release,dive] of [[178],[162+seed*3,40]]){
    const {events,...shot} = live(seed,release,dive)
    const before = fresh(), after = apply(before,shot.play)
    const {top} = recordHighlight(freshReel(),{...shot,before,after,seed})
    const expected = {play:structuredClone(shot.play),events}
    shot.input.seed += 1000; shot.input.releaseTick = null; delete shot.input.diveTick
    if(!top) continue
    recorded++
    if(top.input.diveTick!==undefined) dives++
    assert.deepEqual(top.before,fresh())
    assert.deepEqual(replay(top.input,decisions),expected,`seed ${seed} release ${release}`)
  }
  assert.ok(recorded>=6 && dives>=1,`${recorded} recorded, ${dives} with a dive`)
})
