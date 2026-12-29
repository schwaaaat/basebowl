// Manual comparison: node --import tsx tests/sprint-curve.ts [first seed] [count] [base 2 or 3] [engine module]
// Pair every race with the same swing without a sprint. To compare an older engine, extract its three files:
//   mkdir -p .local/base && git archive 0936697 src/engine src/bleachers.ts src/contracts.ts | tar -x -C .local/base
// and pass ../.local/base/src/engine/index.ts, which resolves from this file.
import { fork } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { HZ, type Pin, type Swing } from '../src/contracts'
import { decide } from '../src/defense'
import { resolve } from '../src/rules'
import type * as Engine from '../src/engine'

const [first='1001',count='24',baseArg='3',engine='../src/engine/index.ts',shard] = process.argv.slice(2)
const base = Number(baseArg), SHARDS = 8
/** Ticks from rack contact to the sprint, then ticks before arrival to dive. 38 is the first legal press. */
const POLICIES = [[38,0],[65,0],[90,0],[38,40],[65,40]] as const
/** The game calls an out close within .15 s. */
const CLOSE = .15*HZ

type Run = {result:string,base?:number,arrival:number,clear?:number}
type Row = {seed:number,offset:number,plain:Run,sprints:Run[]}

if(shard===undefined){
  const rows = (await Promise.all(Array.from({length:SHARDS},(_,i)=>new Promise<Row[]>((done,fail)=>{
    let rows:Row[]|undefined
    fork(fileURLToPath(import.meta.url),[first,count,baseArg,engine,String(i)],{execArgv:['--import','tsx']})
      .on('message',m=>{rows=m as Row[]}).on('error',fail)
      .on('exit',code=>rows ? done(rows) : fail(new Error('Shard '+i+' exited with '+code)))
  })))).flat()
  const of = (kind:string)=>rows.filter(r=>r.plain.result===kind)
  const outs = of('out'), races = [...outs,...of('safe')]
  console.log(engine,'seeds',first,'through',Number(first)+Number(count)-1,'base',base)
  console.log('no sprint: clear',of('clear').length,'safe',of('safe').length,'out',outs.length)
  POLICIES.forEach(([press,dive],i)=>{
    const turned = outs.filter(r=>r.sprints[i].result==='safe')
    // The runner beat the very throw that got them out. The rest also changed what the fielder did.
    const footrace = turned.filter(r=>r.sprints[i].arrival<=r.plain.clear!)
    const margins = races.flatMap(r=>r.sprints[i].clear===undefined ? [] : [r.sprints[i].arrival-r.sprints[i].clear!])
    console.log(`sprint +${press}${dive ? `, dive ${dive} early` : ''}: out to safe ${turned.length} (${footrace.length} on foot),`,
      'safe to out',races.filter(r=>r.plain.result==='safe' && r.sprints[i].result==='out').length+',',
      'clears lost',of('clear').filter(r=>r.sprints[i].result!=='clear').length+',',
      'within .15 s',margins.filter(m=>Math.abs(m)<=CLOSE).length+',',
      'within .5 s',margins.filter(m=>Math.abs(m)<=HZ/2).length)
  })
  console.log('Closest finishes sprinting at +65. Positive margins are outs, in ticks.')
  const close = races.map(r=>({r,s:r.sprints[1]})).filter(({s})=>s.clear!==undefined && Math.abs(s.arrival-s.clear)<=CLOSE)
  for(const {r,s} of close) console.log(`  seed ${r.seed} offset ${r.offset}: ${r.plain.result} to ${s.result}, margin ${s.arrival-s.clear!}`)
} else {
  const {arrowTickFor,contactTickFor,createSimulation,initEngine,weightForSeed}:typeof Engine = await import(engine)
  await initEngine()
  const run = (swing:Swing,press=0,dive=0):Run=>{
    const sim = createSimulation(swing.seed,{decide,resolve}), input = {...swing}, f = sim.frame
    try{
      while(!f.play && f.tick<2400){
        if(press && f.rackTick && f.tick+1===f.rackTick+press) input.dashTick = f.tick+1
        if(dive && f.arrivalTick && input.diveTick===undefined && f.arrivalTick-f.tick<=dive) input.diveTick = f.tick+1
        sim.step(input)
      }
      const play = f.play!
      let clear = play.result==='out' || play.result==='clear' ? play.tick : undefined
      if(play.result==='safe'){
        // The bodies keep moving after the call. Find when the last pin would have counted.
        let up:Pin[] = f.pins.filter(p=>p.base===play.base && !p.down)
        for(let i=1;i<=3*HZ && clear===undefined;i++){
          sim.coast!()
          up = up.filter(({rot:{x,z}})=>1-2*(x*x+z*z)>.5)
          if(!up.length) clear = play.tick+i
        }
      }
      return {result:play.result,base:play.base,arrival:f.arrivalTick ?? 0,clear}
    } finally { sim.dispose() }
  }
  const rows:Row[] = []
  for(let seed=Number(first);seed<Number(first)+Number(count);seed++){
    if(seed%SHARDS!==Number(shard)) continue
    const contact = contactTickFor(weightForSeed(seed)), holdTick = arrowTickFor(contact)
    for(const error of [-6,-4,-3,-2,0,2,3,4,6]){
      const offset = (2-base)*18+error
      const swing:Swing = {seed,holdTick,powerTick:holdTick,power:.95,releaseTick:contact+offset}
      const plain = run(swing)
      if(plain.base===base) rows.push({seed,offset,plain,sprints:POLICIES.map(([press,dive])=>run(swing,press,dive))})
    }
  }
  process.send!(rows)
}
