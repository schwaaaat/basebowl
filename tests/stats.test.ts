import test from 'node:test'
import assert from 'node:assert/strict'
import {CONTACT,type Inning,type Play,type Result,type Swing} from '../src/contracts'
import {decide} from '../src/defense'
import {createSimulation,initEngine} from '../src/engine'
import {apply,fresh,freshBox,recordPlay,resolve} from '../src/rules'
import {dailySeed,freshCareer,loadCareer,recordInning,saveCareer,type CareerStats} from '../src/stats'
import {formatCareerLedger,formatPlayChip,formatShiftRead,formatSwingTelemetry,formatWeightBadge,type SwingTelemetry} from '../src/hud'

const freeze=<T>(v:T):T=>{
  if(typeof v==='object'&&v!==null){Object.values(v).forEach(freeze);Object.freeze(v)}
  return v
}
const inning=(runs:number,deaths=0):Inning=>({...fresh(),runs,outs:3,over:true,deaths:Array.from({length:deaths},(_,i)=>i+1)})
const none={hits:0,clears:0,homers:0,bestStreak:0}
const store=(data:Record<string,string>={})=>({data,
  getItem:(k:string)=>data[k]??null,
  setItem:(k:string,v:string)=>{data[k]=v},
})

test('the daily seed follows the local day and never opens on an inside pitch',()=>{
  const morning=dailySeed(new Date(2026,0,5,0,1)), night=dailySeed(new Date(2026,0,5,23,59))
  assert.deepEqual(morning,night)
  assert.equal(morning.date,'2026-01-05')
  const seen:number[]=[]
  for(let day=0;day<800;day++){
    const {seed}=dailySeed(new Date(2026,0,1+day,12))
    assert.ok(Number.isInteger(seed)&&seed>0&&seed<=999999999&&seed%5!==0,String(seed))
    seen.push(seed)
  }
  seen.sort((a,b)=>a-b)
  // Pitches count up from the seed, so close seeds would share an inning.
  assert.ok(seen.every((s,i)=>i===0||s-seen[i-1]>20))
})

test('a career survives a round trip and keeps the legacy best in step',()=>{
  const s=store()
  const {next}=recordInning(freshCareer(),inning(6,2),{...none,hits:5},{dailyDate:'2026-01-05',dailySeed:7})
  saveCareer(next,s)
  assert.equal(s.data['dbl.best'],'6')
  assert.deepEqual(loadCareer(s),next)
})

test('loading migrates the legacy best and never lowers it',()=>{
  assert.deepEqual(loadCareer(store({'dbl.best':'8'})),{...freshCareer(),bestRuns:8})
  const s=store({'dbl.best':'9','dbl.career':JSON.stringify({...freshCareer(),bestRuns:4,innings:2})})
  assert.deepEqual([loadCareer(s).bestRuns,loadCareer(s).innings],[9,2])
})

test('corrupt or blocked storage yields a usable career',()=>{
  for(const bad of ['','{','null','[]','"x"','7','{"recent":{},"daily":[]}'])
    assert.deepEqual(loadCareer(store({'dbl.career':bad,'dbl.best':'NaN'})),freshCareer(),bad)
  const messy=loadCareer(store({'dbl.career':JSON.stringify({
    innings:-3,totalRuns:'12',totalHits:4.7,recent:[null,3,...Array(9).fill({runs:1,hits:'<b>'})],
    daily:{date:'<img src=x>',seed:1,bestRuns:1,attempts:1},
  })}))
  assert.deepEqual([messy.innings,messy.totalRuns,messy.totalHits,messy.recent.length,messy.daily],[0,0,4,5,null])
  assert.deepEqual(messy.recent[0],{runs:1,hits:0,clears:0,homers:0,deaths:0})
  const blocked={getItem():string{throw new Error('blocked')},setItem(){throw new Error('blocked')}}
  assert.deepEqual(loadCareer(blocked),freshCareer())
  assert.doesNotThrow(()=>saveCareer(freshCareer(),blocked))
  assert.deepEqual(loadCareer(null),freshCareer())
  assert.doesNotThrow(()=>saveCareer(freshCareer(),null))
})

test('blocked global storage is harmless too',()=>{
  const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('denied')}})
  try{
    assert.deepEqual(loadCareer(),freshCareer())
    assert.doesNotThrow(()=>saveCareer(freshCareer()))
  }finally{
    if(before)Object.defineProperty(globalThis,'localStorage',before)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})

test('recording an inning is pure, adds totals and keeps the last five, newest first',()=>{
  let career=freeze(freshCareer())
  for(let runs=1;runs<=7;runs++)
    career=freeze(recordInning(career,freeze(inning(runs,1)),freeze({hits:2,clears:1,homers:1,turkeys:1,divesSaved:1,bestStreak:runs})).next)
  assert.deepEqual(career.recent.map(r=>r.runs),[7,6,5,4,3])
  const {recent,...totals}=career
  assert.deepEqual(totals,{innings:7,bestRuns:7,totalRuns:28,totalHits:14,totalClears:7,totalHomers:7,
    totalFanKills:0,bestFanCombo:0,totalFanBonus:0,totalLightsBroken:0,pitchStrikeouts:0,pitchOuts:0,
    totalTurkeys:7,totalDivesSaved:7,totalDeaths:7,bestStreak:7,baseHits:[0,0,0],baseClears:[0,0,0],daily:null})
})

test('the spray chart fills from a real box score and survives a reload',()=>{
  let state=fresh(), box=freshBox()
  const bat=(result:Result,base?:1|2|3)=>{
    const p:Play={result,down:0,tick:500,...(base&&{base})}, after=apply(state,p)
    box=recordPlay(box,state,p,after);state=after
  }
  bat('safe',1);bat('clear',1);bat('clear',3);bat('homer');bat('out',2);bat('safe',2);bat('miss');bat('out',1)
  assert.ok(state.over)
  const prior=freeze({...freshCareer(),baseHits:[5,0,1],baseClears:[1,0,0]} as CareerStats)
  const {next}=recordInning(prior,state,freeze(box))
  assert.deepEqual([next.baseHits,next.baseClears],[[7,1,2],[2,0,1]])
  const s=store()
  saveCareer(next,s)
  assert.deepEqual(loadCareer(s),next)
  const html=formatCareerLedger(next,{date:'2026-01-05',seed:7})
  for(const line of [/1B hits <b>7</,/2B hits <b>1</,/3B hits <b>2</,/1B clears <b>2</,/2B clears <b>0</,/3B clears <b>1</])
    assert.match(html,line)
})

test('careers saved before the spray chart load intact, and bad charts read as zero',()=>{
  const {baseHits:_,baseClears:__,...old}={...freshCareer(),innings:4,totalHits:9}
  const loaded=loadCareer(store({'dbl.career':JSON.stringify(old)}))
  assert.deepEqual(loaded,{...freshCareer(),innings:4,totalHits:9})
  const {next}=recordInning(loaded,inning(1),{...none,hits:1,history:[{result:'safe',base:2}]})
  assert.deepEqual([next.totalHits,next.baseHits],[10,[0,1,0]])
  const bad=loadCareer(store({'dbl.career':JSON.stringify({baseHits:[2.9,'<b>',-1,8],baseClears:{0:3}})}))
  assert.deepEqual([bad.baseHits,bad.baseClears],[[2,0,0],[0,0,0]])
})

test('shift reads name the open lanes',()=>{
  assert.equal(formatShiftRead('right'),'Fielder shaded right · 2nd & 3rd open')
  assert.equal(formatShiftRead('left','middle'),'Fielder shaded left · 1st & 2nd open')
  assert.equal(formatShiftRead(),'Deep center · All lanes live')
  assert.equal(formatShiftRead('center','inside'),'Deep center · All lanes live · Pitch inside')
  assert.equal(formatShiftRead('right','outside'),'Fielder shaded right · 2nd & 3rd open · Pitch outside')
})

test('milestones fire once, on the inning that crosses them',()=>{
  const summary={...none,clears:3,homers:1,turkeys:1}
  const first=recordInning(freshCareer(),inning(3),summary)
  assert.ok(first.isNewBest)
  for(const line of [/new best inning: 3 runs/i,/first home run/i,/first turkey/i])
    assert.ok(first.milestones.some(m=>line.test(m)),String(line))
  const again=recordInning(first.next,inning(3),summary)
  assert.deepEqual([again.isNewBest,again.milestones],[false,[]])
  // Nine can die in one inning, so the tenth is usually jumped over.
  const toll=recordInning({...first.next,totalDeaths:7},inning(0,5),none)
  assert.ok(toll.milestones.some(m=>m.startsWith('10 lifetime fatalities')))
  assert.equal(recordInning(freshCareer(),inning(0),none).isNewBest,false)
})

test('the daily record counts attempts, ignores normal play and resets on a new day',()=>{
  const day={dailyDate:'2026-01-05',dailySeed:7}
  const a=recordInning(freshCareer(),inning(4),none,day)
  const b=recordInning(a.next,inning(2),none,day)
  const c=recordInning(b.next,inning(9),none)
  const d=recordInning(c.next,inning(5),none,day)
  assert.deepEqual([a,b,c,d].map(r=>r.isNewDailyBest),[true,false,false,true])
  assert.deepEqual(c.next.daily,{date:'2026-01-05',seed:7,bestRuns:4,attempts:2})
  assert.deepEqual(d.next.daily,{date:'2026-01-05',seed:7,bestRuns:5,attempts:3})
  assert.deepEqual([d.isNewBest,d.next.recent[0].daily,d.next.recent[1].daily],[false,true,undefined])
  const e=recordInning(d.next,inning(1),none,{dailyDate:'2026-01-06'})
  assert.ok(e.isNewDailyBest)
  assert.deepEqual(e.next.daily,{...dailySeed(new Date(2026,0,6)),bestRuns:1,attempts:1})
})

const play=(result:Result,over:Partial<Play>={}):Play=>({result,down:0,tick:500,...over})
const call=(over:Partial<SwingTelemetry>&{play:Play})=>
  formatSwingTelemetry({releaseTick:CONTACT,contactTick:CONTACT,lean:1,...over})

test('timing is signed from the nearest lane center',()=>{
  const at=(releaseTick:number,base:1|2|3)=>call({releaseTick,exitSpeed:27.6,play:play('clear',{base,down:10})})
  assert.deepEqual(at(160,3),{primary:'Third · All ten',detail:'-2 ticks · Early · 28 m/s'})
  assert.deepEqual(at(180,2),{primary:'Second · All ten',detail:'Dead center · Squared up · 28 m/s'})
  assert.deepEqual(at(201,1),{primary:'First · All ten',detail:'+3 ticks · Late · 28 m/s'})
  assert.match(at(181,2).detail,/^\+1 tick · Late/)
})

test('race calls print only margins the play measured',()=>{
  const race=(result:Result,down:number,tick:number,over={})=>
    call({arrivalTick:500,play:play(result,{base:2,down,tick}),...over})
  assert.equal(race('out',10,490).primary,'Second · Out by 0.08 s')
  assert.equal(race('safe',10,505).primary,'Second · Safe by 0.04 s')
  assert.equal(race('safe',10,500).primary,'Second · Dead heat · Tie goes to runner')
  assert.equal(race('safe',9,500).primary,'Second · Safe · 1 pin standing')
  assert.match(race('safe',8,500,{returnTick:400,leaveAtThrow:3}).detail,/3 left at throw$/)
  assert.doesNotMatch(race('safe',8,500,{returnTick:0,leaveAtThrow:0}).detail,/throw/)
})

test('dives report the time they moved',()=>{
  const dive=(result:Result,quality:'perfect'|'early',deltaTicks:number)=>
    call({arrivalTick:510,dive:{tick:470,quality,deltaTicks},play:play(result,{base:1,down:9,tick:result==='out'?500:510})})
  assert.match(dive('safe','perfect',-20).detail,/^Clutch dive · Shaved 0\.17 s/)
  assert.match(dive('safe','early',14).detail,/^Early dive · Lost 0\.12 s/)
  assert.match(dive('out','perfect',-20).detail,/^Dive · Shaved/)
  assert.match(dive('out','perfect',-20).primary,/Out by 0\.08 s/)
  assert.doesNotMatch(dive('safe','perfect',0).detail,/Shaved|0\.00/)
})

test('misses, fouls and takes name the correction',()=>{
  assert.match(call({releaseTick:80,contactTick:0,play:play('whiff')}).primary,/^Too early/)
  assert.match(call({releaseTick:205,contactTick:0,play:play('whiff')}).primary,/^Too late/)
  assert.match(call({releaseTick:204,play:play('foul')}).primary,/^Too late/)
  assert.match(call({releaseTick:156,play:play('miss')}).primary,/^Too early/)
  assert.match(call({lean:.3,play:play('foul')}).primary,/^Short reach/)
  assert.doesNotMatch(call({play:play('miss')}).primary,/Too/)
  assert.match(call({releaseTick:null,contactTick:0,bailed:true,play:play('taken')}).primary,/^Bailed/)
  assert.match(call({releaseTick:null,contactTick:0,play:play('taken')}).primary,/^No swing/)
})

test('real engine plays keep the words the browser tests look for',async()=>{
  await initEngine()
  const swing=(seed:number,releaseTick:number)=>{
    const input:Swing={seed,holdTick:0,releaseTick}
    const sim=createSimulation(seed,{decide,resolve})
    let contactTick=0, returnTick=0, leaveAtThrow=0, quality:number|undefined, exitSpeed:number|undefined
    try{
      for(let i=0;i<3000;i++){
        const f=sim.step(input)
        for(const e of f.events){
          if(e.kind==='contact'){
            contactTick=e.tick;quality=e.quality
            exitSpeed=Math.hypot(f.ballVel!.x,f.ballVel!.y,f.ballVel!.z)
          }
          if(e.kind==='return'){returnTick=e.tick;leaveAtThrow=f.pins.filter(p=>p.base===f.base&&!p.down).length}
        }
        if(f.play) return {result:f.play.result,...formatSwingTelemetry({releaseTick,contactTick,lean:f.lean,quality,exitSpeed,
          play:f.play,arrivalTick:f.arrivalTick,dive:f.dive,returnTick,leaveAtThrow})}
      }
      throw new Error('no play')
    }finally{sim.dispose()}
  }
  for(const [seed,tick,want] of [
    [1,162,/Third/],[2,199,/First/],[3,80,/Too early/],[4,205,/Too late/],[5,200,/Inside pitch/],
    [1,180,/Second/],[1,181,/Second · Out by \d+\.\d\d s/],[3,171,/Home run/],
  ] as const){
    const t=swing(seed,tick)
    assert.match(t.primary,want,`seed ${seed} tick ${tick}: ${t.result}`)
    assert.doesNotMatch(t.primary+t.detail,/undefined|NaN|0\.00 s/)
  }
})

test('a dive never claims more time than the engine gave it',async()=>{
  await initEngine()
  const run=(diveTick?:number)=>{
    const sim=createSimulation(1,{decide,resolve})
    try{
      for(let i=0;i<3000;i++){
        const f=sim.step({seed:1,holdTick:0,releaseTick:178,diveTick})
        if(f.play)return {arrival:f.arrivalTick!,dive:f.dive,
          detail:call({releaseTick:178,play:f.play,arrivalTick:f.arrivalTick,dive:f.dive}).detail}
      }
      throw new Error('no play')
    }finally{sim.dispose()}
  }
  const {arrival}=run()
  const full=run(arrival-40), late=run(arrival-10), last=run(arrival-3), early=run(arrival-80)
  assert.deepEqual([full,late,last,early].map(r=>arrival-r.arrival),[20,10,3,-14])
  assert.match(full.detail,/dive · Shaved 0\.17 s/i)
  assert.match(late.detail,/dive · Shaved up to 0\.17 s/i)
  assert.match(last.detail,/dive · Shaved 0\.0[23] s/i)
  assert.match(early.detail,/^Early dive · Lost 0\.12 s/)
})

test('play chips are compact',()=>{
  const chip=(result:Result,base?:1|2|3,runs=0)=>formatPlayChip({batter:3,result,base,runs,down:0})
  assert.deepEqual(chip('clear',3),{label:'3B ★',tone:'win'})
  assert.deepEqual(chip('homer',undefined,2),{label:'HR +2',tone:'win'})
  assert.deepEqual(chip('safe',1),{label:'1B',tone:'win'})
  assert.deepEqual(chip('out',2),{label:'OUT',tone:'out'})
  assert.deepEqual(chip('miss'),{label:'OUT',tone:'out'})
  for(const r of ['whiff','taken','foul'] as const)assert.deepEqual(chip(r),{label:'K',tone:'out'})
  assert.deepEqual(chip('death'),{label:'☠ #03',tone:'death'})
})

test('the almanac shows today only, and escapes everything it is given',()=>{
  const today={date:'2026-01-05',seed:7}
  const {next}=recordInning(freshCareer(),inning(6,2),{...none,hits:5},{dailyDate:today.date,dailySeed:today.seed})
  const html=formatCareerLedger(next,today)
  assert.match(html,/Lifetime runs <b>6<\/b>/)
  assert.match(html,/memorial toll: <b>2<\/b>/)
  assert.match(html,/Attempts <b>1<\/b>/)
  assert.match(formatCareerLedger(next,{date:'2026-01-06',seed:8}),/No attempt on file/)
  assert.match(formatCareerLedger(freshCareer(),today),/No innings on file/)
  const evil='<img src=x onerror="a()">'
  const dirty={...next,totalRuns:evil,totalDeaths:evil,recent:[{...next.recent[0],runs:evil}],
    daily:{date:evil,seed:7,bestRuns:evil,attempts:evil}} as unknown as CareerStats
  const out=formatCareerLedger(dirty,{date:evil,seed:7})
  assert.ok(!out.includes('<img'))
  assert.ok(!out.includes('"a()"'))
})

test('pre-Diehard saves retain their history and start both new ledgers at zero',()=>{
  const old={innings:4,totalDeaths:2,bestRuns:8,baseHits:[2,3,4],recent:[{runs:8,hits:5,clears:2,homers:1,deaths:2}]}
  const read=(extra={})=>loadCareer(store({'dbl.career':JSON.stringify({...old,...extra})}))
  assert.deepEqual(read(),{...freshCareer(),...old})
  assert.deepEqual(read({totalFanKills:-4,bestFanCombo:'4',totalFanBonus:null,pitchStrikeouts:[],pitchOuts:2.9}),
    {...freshCareer(),...old,pitchOuts:2})
})

test('fan milestones cross once, recording the longest single chain independently of totals',()=>{
  const file=(career:CareerStats,fanKills:number,bestFanCombo:number,fanBonus:number)=>
    recordInning(freeze(career),inning(0),{...none,fanKills,bestFanCombo,fanBonus})
  const first=file({...freshCareer(),innings:1},9,3,7)
  assert.deepEqual(first.milestones,['First spectator casualty on file. Netting proposal tabled.'])
  const ten=file(first.next,5,5,5)
  assert.deepEqual(ten.milestones,['10 bleacher casualties. The fans remain literally diehard.',
    'Four-skull home run. Insurance inquiries have been redirected.'])
  const fifty=file(ten.next,36,4,36)
  assert.deepEqual(fifty.milestones,['50 bleacher casualties. Attendance sets a franchise record.'])
  assert.deepEqual([fifty.next.totalFanKills,fifty.next.bestFanCombo,fifty.next.totalFanBonus,fifty.next.totalDeaths],
    [50,5,48,0])
  const again=file(fifty.next,6,6,6)
  assert.deepEqual(again.milestones,[])
  assert.equal(again.next.bestFanCombo,6)
  const storage=store()
  saveCareer(again.next,storage)
  assert.deepEqual(loadCareer(storage),again.next)
})

test('pitching totals survive batting innings and reloads without counting strikeouts twice',()=>{
  let career=freshCareer()
  for(const stats of [{pitchStrikeouts:2,pitchOuts:3},{},{pitchStrikeouts:1,pitchOuts:3}])
    career=recordInning(freeze(career),inning(0),{...none,...stats}).next
  const storage=store()
  saveCareer(career,storage)
  const saved=loadCareer(storage)
  assert.deepEqual([saved.pitchStrikeouts,saved.pitchOuts],[3,6])
})

test('weight and locked power accompany the call, with fan bonuses only on homers',()=>{
  assert.deepEqual([formatWeightBadge(),formatWeightBadge(8),formatWeightBadge(12),formatWeightBadge(16)],
    ['','8 lb · Flyer','12 lb · Curve','16 lb · Anvil'])
  const homer=call({play:play('homer'),weight:16,powerLocked:.978,fanHits:4})
  assert.match(homer.detail,/16 lb · Anvil · Arrow power 98% · 4 fans bonked · \+4 bonus/)
  assert.match(call({play:play('homer'),fanHits:1}).detail,/1 fan bonked · \+1 bonus/)
  assert.doesNotMatch(call({play:play('homer'),fanHits:0}).detail,/bonus|power|lb/)
  const miss=call({play:play('whiff'),powerLocked:0,weight:8,fanHits:3})
  assert.match(miss.detail,/8 lb · Flyer · Arrow power 0%/)
  assert.doesNotMatch(miss.detail,/bonus/)
})

test('the almanac escapes all new counters and only reports netting after a casualty',()=>{
  const today=dailySeed()
  assert.doesNotMatch(formatCareerLedger(freshCareer(),today),/netting/)
  const dirty={...freshCareer(),totalFanKills:'<img>',bestFanCombo:'<img>',totalFanBonus:'<img>',
    pitchStrikeouts:'<img>',pitchOuts:'<img>'} as unknown as CareerStats
  const html=formatCareerLedger(dirty,today)
  assert.doesNotMatch(html,/<img>/)
  assert.equal(html.match(/&#60;img&#62;/g)?.length,5)
  assert.match(formatCareerLedger({...freshCareer(),totalFanKills:1},today),/Protective netting status: under committee review\./)
})

test('timing is measured from the plate tick of the ball that was thrown',()=>{
  for(const [weight,contact] of [[8,168],[12,180],[16,194]] as const){
    // Told outright, or worked out from the weight.
    for(const clock of [{expectedContactTick:contact},{weight}]){
      const at=(offset:number,over={})=>call({releaseTick:contact+offset,contactTick:contact+offset,play:play('clear',{base:2,down:10}),...clock,...over}).detail
      assert.match(at(0),/^Dead center/)
      assert.match(at(3),/^\+3 ticks · Late/)
      assert.match(at(-19),/^-1 tick · Early/)
      assert.match(at(-15,{powerLocked:1}),/^Locked 100% · \+3 ticks late for 3B/)
      assert.match(at(17,{powerLocked:1}),/^Locked 100% · -1 tick early for 1B/)
    }
    const whiff=(releaseTick:number)=>call({releaseTick,contactTick:0,weight,play:play('whiff')}).primary
    assert.match(whiff(contact-25),/^Too early/)
    assert.match(whiff(contact+25),/^Too late/)
  }
  // The engine's own clock wins over the usual one for that weight.
  assert.match(call({releaseTick:150,weight:8,expectedContactTick:150,play:play('safe',{base:2})}).detail,/^Dead center/)
})

test('a locked swing gets one lesson for the arrows and one for the plate',()=>{
  const at=(over:Partial<SwingTelemetry>)=>call({powerLocked:1,play:play('clear',{base:2,down:10}),...over}).detail
  assert.match(at({}),/^Locked 100% · Dead center on 2B/)
  assert.match(at({powerLocked:.72,powerTick:93}),/^Lock later at the arrows \(72%\)/)
  assert.match(at({powerLocked:.72,powerTick:137,releaseTick:165}),/^Lock sooner at the arrows \(72%\) · \+3 ticks late for 3B/)
  // Tick 115 is on the arrows for 12 lb, late for 8 and early for 16.
  assert.match(at({powerLocked:.97,powerTick:115,weight:8}),/^Lock sooner/)
  assert.match(at({powerLocked:.97,powerTick:115,weight:16}),/^Lock later/)
  // Without the tick there is no direction to give.
  assert.match(at({powerLocked:.72}),/^Lock right at the arrows \(72%\)/)
  assert.doesNotMatch(call({play:play('clear',{base:2,down:10})}).detail,/arrows|2B/)
})

test('swings between the bases are judged against the diamond',()=>{
  const at=(offset:number,result:Result,powerLocked:number)=>call({releaseTick:CONTACT+offset,powerLocked,play:play(result)})
  assert.match(at(9,'homer',1).detail,/^Locked 100% · Dead center on ◆ HR/)
  assert.match(at(-10,'homer',1).detail,/-1 tick early for ◆ HR/)
  assert.equal(at(9,'homer',1).primary,'Home run · Fence cleared')
  assert.match(at(-9,'miss',.65).primary,/^Fly ball short · Lock more power/)
  assert.match(at(11,'miss',1).primary,/^Just off ◆ HR/)
  assert.match(at(11,'miss',1).detail,/\+2 ticks late for ◆ HR/)
})
