import test from 'node:test'
import assert from 'node:assert/strict'
import {
  HZ, center,
  type Frame, type GameEvent, type Inning, type Play, type Simulation, type Swing,
} from '../src/contracts'
import { inningSummary, obituary, ruling, splitCall } from '../src/copy'
import { decide } from '../src/defense'
import { createSimulation, initEngine, replay } from '../src/engine'
import { createPark } from '../src/park'
import { apply, fresh, freshBox, recordPlay, resolve, type BoxScore } from '../src/rules'
import type { InstancedMesh, Object3D } from 'three'

await initEngine()
const decisions = {decide,resolve}
const COAST_LIMIT = 3*HZ

// What a player does, by tick. The runner below reveals each action only when it is due, as main.ts does.
type Plan = {seed:number,release:number|null,rehold?:number,bail?:number,dive?:number}

/** Every number in the frame that reaches the renderer. Reports the path of the first bad one. */
function assertFinite(value:unknown,path:string){
  if(typeof value==='number') assert.ok(Number.isFinite(value),`${path} is ${value}`)
  else if(value && typeof value==='object') for(const [key,part] of Object.entries(value)) assertFinite(part,`${path}.${key}`)
}
function checkFrame(f:Frame,label:string){
  const {ball,ballVel,fielder,runner,pins,windup,dive,arrivalTick,lean} = f
  let sum = ball.x+ball.y+ball.z+fielder.x+fielder.y+fielder.z+runner.x+runner.y+runner.z+lean+(arrivalTick??0)
  for(const {pos,rot} of pins) sum += pos.x+pos.y+pos.z+rot.x+rot.y+rot.z+rot.w
  // One bad number spoils the sum. Only then walk the frame to name it.
  if(!Number.isFinite(sum)) assertFinite({ball,fielder,runner,pins,lean,arrivalTick},`${label} tick ${f.tick}`)
  assertFinite({ballVel,windup,dive},`${label} tick ${f.tick}`)
  assert.ok(lean>=0 && lean<=1,`${label} lean ${lean}`)
}

type Watch = (frame:Frame)=>void
/** Play one pitch live. The caller disposes `sim`. `input` ends up as the record main.ts keeps for Instant Replay. */
function live(plan:Plan,watch:Watch=()=>{}){
  const label = JSON.stringify(plan)
  const sim = createSimulation(plan.seed,decisions)
  const input:Swing = {seed:plan.seed,holdTick:plan.rehold===undefined?0:Infinity,releaseTick:null}
  const events:GameEvent[] = []
  while(!sim.frame.play){
    const now = sim.frame.tick
    assert.ok(now<2400,`${label} never finished`)
    if(now===plan.rehold) input.holdTick = now
    if(now===plan.bail) input.bailTick = now
    if(plan.release!==null && now+1===plan.release) input.releaseTick = plan.release
    if(plan.dive!==undefined && now+1===plan.dive) input.diveTick = plan.dive
    const frame = sim.step(input)
    checkFrame(frame,label)
    events.push(...structuredClone(frame.events))
    watch(frame)
  }
  return {sim,input,events,play:structuredClone(sim.frame.play),label}
}
function coast(sim:Simulation,ticks:number,label:string,watch:Watch=()=>{}){
  for(let i=0;i<ticks;i++){
    checkFrame(sim.coast!(),`${label} coast ${i}`)
    watch(sim.frame)
  }
}
function once(plan:Plan){
  const {sim,...rest} = live(plan)
  sim.dispose()
  return rest
}

function checkCopy(line:string,label:string){
  assert.ok(line.trim().length>0,`${label} is empty`)
  assert.doesNotMatch(line,/undefined|null|NaN|Infinity|[{}]/,label)
}
function checkInning(s:Inning,label:string){
  assert.ok(s.outs>=0 && s.outs<=3 && s.strikes>=0 && s.strikes<3 && s.runs>=0,label)
  assert.equal(new Set(s.deaths).size,s.deaths.length,`${label}: nobody dies twice`)
  assert.equal(s.bases.length,3,label)
  assert.equal(s.over,s.outs===3 || s.deaths.length===9,label)
  if(!s.over) assert.ok(s.batter>=1 && s.batter<=9 && !s.deaths.includes(s.batter),`${label}: living batter`)
}

type Card = {state:Inning,box:BoxScore,plays:Play[]}
const newCard = ():Card=>({state:fresh(),box:freshBox(),plays:[]})
/** The scoring half of main.ts finish(), with the inputs checked for mutation. */
function score(card:Card,play:Play,seed:number,bailed=false):Card{
  const before = structuredClone(card.state)
  const state = apply(card.state,play)
  const box = recordPlay(card.box,card.state,play,state,bailed)
  assert.deepEqual(card.state,before,'apply and recordPlay leave the old inning alone')
  const label = `seed ${seed} ${play.result}`
  checkInning(state,label)
  checkCopy(play.result==='death'?obituary(before.batter,state.deaths.length,seed):ruling(play,seed),label)
  if(state.over) checkCopy(inningSummary(state.runs,state.outs,state.deaths.length,seed),`${label} summary`)
  return {state,box,plays:[...card.plays,play]}
}
function checkLedger({state,box,plays}:Card){
  const count = (...kinds:Play['result'][])=>plays.filter(p=>kinds.includes(p.result)).length
  assert.equal(box.pitches,plays.length)
  assert.equal(box.hits,count('safe','clear','homer'))
  assert.equal(box.sparesLost,count('out'))
  assert.equal(box.strikeouts+box.fairMisses+box.sparesLost,state.outs)
  assert.deepEqual(box.obituaries.map(o=>o.batter),state.deaths)
  // Everyone who reached base is home, still aboard, or was never put out: only the batter can be.
  assert.equal(state.runs+state.bases.filter(id=>id!==null).length,box.hits+count('death'))
}

const RELEASES = [162,171,180,198,168,186,193,156]
const sweep = Array.from({length:64},(_,i):Plan=>{
  const seed = i+1, release = RELEASES[i%RELEASES.length]
  if(i%16===9) return {seed,release:null,bail:90+i}
  if(i%16===13) return {seed,release,rehold:release-100}
  return {seed,release}
})
// Two halves, so a failure points at a smaller set.
for(const half of [0,1]) test(`64 seeds, part ${half+1}: finite motion, exact replays, frozen rulings and a 400-tick coast`,()=>{
  const seen = new Set<string>()
  for(const plan of sweep.filter((_,i)=>i%2===half)){
    const {sim,input,events,play,label} = live(plan)
    try {
      seen.add(play.result)
      assert.deepEqual(replay(input,decisions),{play,events},`${label} replays exactly`)
      const {tick} = sim.frame, down = sim.frame.pins.map(p=>p.down)
      const limit = play.result==='homer' ? 5*HZ : COAST_LIMIT
      coast(sim,limit,label)
      const settled = structuredClone({...sim.frame,events:[]})
      coast(sim,40,label)
      assert.deepEqual(sim.frame,settled,`${label} stops for good`)
      assert.deepEqual(sim.frame.play,play,`${label} ruling`)
      assert.equal(sim.frame.tick,tick,`${label} clock`)
      assert.deepEqual(sim.frame.pins.map(p=>p.down),down,`${label} pin count`)
      assert.equal(sim.frame.events.length,0)
      const card = score(newCard(),play,plan.seed,plan.bail!==undefined)
      checkLedger(card)
    } finally { sim.dispose() }
  }
  assert.ok(seen.size>=4,`only saw ${[...seen]}`)
})

test('complete innings end on the third out and a recorded inning replays to the same card',()=>{
  // Different habits, so innings contain hits, strikeouts, fair misses, spares and deaths.
  const habits:((n:number,seed:number)=>Plan)[] = [
    (n,seed)=>({seed,release:[162,198,180][n%3]}),
    (n,seed)=>({seed,release:[199,180,205,171][n%4]}),
    (n,seed)=>seed%5===0 ? {seed,release:null,bail:120} : {seed,release:[181,197,163][n%3]},
    (n,seed)=>({seed,release:[140,162,null,199][n%4]}),
    (n,seed)=>({seed,release:180,rehold:36+n}),
    (n,seed)=>({seed,release:[171,198][n%2]}),
  ]
  habits.forEach((habit,h)=>{
    let card = newCard(), n = 0
    const record:{input:Swing,events:GameEvent[]}[] = []
    while(!card.state.over){
      assert.ok(n<120,`habit ${h} never ends`)
      const seed = 100*(h+1)+n
      const {input,events,play} = once(habit(n++,seed))
      record.push({input,events})
      card = score(card,play,seed,input.bailTick!==undefined)
    }
    checkLedger(card)
    assert.equal(card.state.outs,3)
    assert.equal(apply(card.state,{result:'homer',down:0,tick:400}),card.state,'nothing scores after the last out')

    let again = newCard()
    for(const {input,events} of record){
      const second = replay(input,decisions)
      assert.deepEqual(second.events,events)
      again = score(again,second.play,input.seed,input.bailTick!==undefined)
    }
    assert.deepEqual(again,card)
  })
})

/** Nine consecutive fatal pitches in the engine: every fifth seed comes inside. */
function deaths(count:number){
  let card = newCard()
  for(let n=1;n<=count;n++){
    const {play} = once({seed:n*5,release:null})
    assert.equal(play.result,'death')
    card = score(card,play,n*5)
  }
  return card
}

test('nine physical deaths wipe out the roster and force in six runs with nobody out',()=>{
  const card = deaths(9)
  const {state,box} = card
  assert.deepEqual(state.deaths,[1,2,3,4,5,6,7,8,9])
  assert.deepEqual(state.bases,[9,8,7])
  assert.deepEqual([state.runs,state.outs,state.over],[6,0,true])
  assert.deepEqual(box.obituaries.map(o=>o.forcedRuns),[0,0,0,1,1,1,1,1,1])
  checkLedger(card)
  assert.deepEqual(fresh(),{runs:0,outs:0,strikes:0,deaths:[],batter:1,bases:[null,null,null],over:false})
})

test('dead runners score, then the last three survivors bat with their own ghosts aboard',()=>{
  let card = deaths(6)
  assert.deepEqual(card.state.bases,[6,5,4])
  const single = once({seed:2,release:199}).play
  assert.deepEqual([single.result,single.base],['safe',1])
  const hit = ()=>{card = score(card,single,2)}
  hit(); hit(); hit()
  assert.equal(card.state.runs,6,'three forced in, three driven in posthumously')
  assert.deepEqual(card.state.bases,[9,8,7])
  assert.equal(card.state.batter,7,'every survivor is aboard, so the next one bats again')
  hit()
  assert.equal(card.state.runs,7,'the ghost on third crosses')
  assert.deepEqual(card.state.bases,[7,9,8],'and the same batter takes first')
  assert.equal(card.state.batter,8)
  checkLedger(card)
})

test('one dive flips a close race each way, on the scorecard as well as in the engine',()=>{
  const outs = (plan:Plan)=>{
    const {play,events,input} = once(plan)
    assert.deepEqual(replay(input,decisions),{play,events})
    const card = score(newCard(),play,plan.seed)
    checkLedger(card)
    return {result:play.result,outs:card.state.outs,first:card.state.bases[0],hits:card.box.hits}
  }
  const aboard = {result:'safe',outs:0,first:1,hits:1}, retired = {result:'out',outs:1,first:null,hits:0}
  assert.deepEqual(outs({seed:13,release:197}),retired)
  assert.deepEqual(outs({seed:13,release:197,dive:551}),aboard)
  assert.deepEqual(outs({seed:6,release:196}),aboard)
  assert.deepEqual(outs({seed:6,release:196,dive:549}),retired)
})

test('dives at any moment stay finite, land on the base and replay exactly',()=>{
  const quality = new Set<string>()
  for(const [seed,release] of [[13,197],[1,178],[3,162]] as const){
    const {events} = once({seed,release})
    const rack = events.find(e=>e.kind==='rack')
    assert.ok(rack?.base)
    const arrival = release+Math.ceil(Math.hypot(12,12)*rack.base*HZ/5)
    for(const dive of [rack.tick+1,arrival-55,arrival-54,arrival-6,arrival-1,arrival]){
      const {sim,input,events,play,label} = live({seed,release,dive})
      try {
        assert.deepEqual(replay(input,decisions),{play,events},label)
        if(sim.frame.dive) quality.add(sim.frame.dive.quality)
        coast(sim,COAST_LIMIT,label)
        if(play.result==='safe' || play.result==='clear') assert.deepEqual(sim.frame.runner,center(rack.base),label)
      } finally { sim.dispose() }
    }
  }
  assert.deepEqual([...quality].sort(),['early','perfect'])
})

test('split calls cover every possible leave',()=>{
  for(let mask=0;mask<1024;mask++){
    const pins = Array.from({length:10},(_,i)=>i+1).filter(id=>mask>>(id-1)&1)
    for(let seed=0;seed<8;seed++) checkCopy(splitCall(pins,seed),`leave ${pins}`)
  }
})

/** Bad numbers in a transform make a mesh vanish without an error, so check what the park hands to the GPU. */
function checkScene(root:Object3D,label:string){
  root.traverse(o=>{
    assertFinite({p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray()},`${label} ${o.type}`)
    const {instanceMatrix} = o as InstancedMesh
    if(instanceMatrix) assert.ok((instanceMatrix.array as Float32Array).every(Number.isFinite),`${label} instances`)
  })
}
for(const low of [false,true]) test(`park lifecycle in ${low?'low':'high'} detail: pitch, race, dive, aftermath, replay and dispose`,()=>{
  const plans:[Plan,Play['result']][] = [
    [{seed:1,release:162},'clear'],[{seed:1,release:171},'homer'],[{seed:1,release:178},'safe'],
    [{seed:13,release:197,dive:551},'safe'],[{seed:6,release:196,dive:549},'out'],
    [{seed:5,release:null},'death'],[{seed:1,release:156},'foul'],[{seed:7,release:null,bail:100},'taken'],
  ]
  for(let life=0;life<2;life++){
    const park = createPark(low)
    let card = newCard()
    const board = (headline?:string)=>{
      const {runs,outs,strikes,deaths,batter} = card.state
      park.setInning!(card.state)
      park.setBoard!({runs,outs,strikes,batter,deaths:deaths.length,...(headline && {headline,detail:'Detail'})})
    }
    board()
    // The second life runs fewer pitches. It only has to show that nothing was left behind.
    for(const [plan,expected] of life?plans.slice(0,2):plans){
      const show = (count:boolean)=>{
        const start = createSimulation(plan.seed,decisions)
        park.update(start.frame)
        start.dispose()
        const {sim,play,label} = live(plan,frame=>{
          park.update(frame)
          if(frame.tick%60===0) checkScene(park.scene,`${JSON.stringify(plan)} tick ${frame.tick}`)
        })
        try {
          assert.equal(play.result,expected,label)
          if(count) card = score(card,play,plan.seed)
          board(play.result)
          coast(sim,400,label,frame=>{ park.update(frame) })
          for(const seconds of [0,.2,.46,.62,1.5,3,30]){
            park.aftermath(sim.frame,seconds)
            checkScene(park.scene,`${label} aftermath ${seconds}`)
          }
        } finally { sim.dispose() }
      }
      show(true)
      const kept = structuredClone(card)
      if(expected==='clear' || expected==='death') show(false)
      assert.deepEqual(card,kept)
    }
    assert.ok(park.scene.children.length>20)
    park.dispose()
    assert.equal(park.scene.children.length,0)
  }
})
