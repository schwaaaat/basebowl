// Whole live innings on the real engine, batted with human timing error.
//   node --import tsx tests/human-curve.ts [policy,policy…|all] [innings] [level 0-4|house] [stuff,stuff…] [ms] [follow]
// Each policy runs in its own process, so the default table takes well under a minute.
// `ms` is one standard deviation. 15 is an expert, 30 a regular, 50 a first-timer.
import { spawn } from 'node:child_process'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { arrowTickFor, createSimulation, dashWindow, DIVE_MAX, initEngine, powerAtTick } from '../src/engine'
import { chooseShift, decide } from '../src/defense'
import { apply, fresh, freshBox, recordPlay, resolve } from '../src/rules'
import { pitchRate, type Level, type Shift, type Stuff, type Swing } from '../src/contracts'
import { armFor, callPitch, noGrudge, rageAt, relief, remember } from '../src/bullpen'

const OFFSET:Record<string,number> = {'3B':-18,HR:-9,'2B':0,HRlate:9,'1B':18}
const ALL = ['3B','HR','2B','1B','mix','away']
const CAP = 30
const [list='all', count='16', tier='house', repertoire='', timing='', mode=''] = process.argv.slice(2)
const policies = list==='all' ? ALL : list.split(',')

if(policies.length>1){
  const queue = [...policies], rows:string[] = []
  const worker = async()=>{
    for(let p=queue.shift(); p; p=queue.shift()) await new Promise<void>((done,fail)=>{
      const child = spawn(process.execPath,['--import','tsx',fileURLToPath(import.meta.url),p!,count,tier,repertoire,timing,mode],{stdio:['ignore','pipe','inherit']})
      child.stdout.on('data',d=>rows.push(String(d)))
      child.on('error',fail)
      child.on('exit',code=>code?fail(new Error(p+' exited '+code)):done())
    })
  }
  await Promise.all(Array.from({length:Math.max(1,Math.min(5,availableParallelism()-2))},worker))
  console.log(rows.join('').split('\n').filter(Boolean).sort().join('\n'))
} else {
  await initEngine()
  const policy = policies[0], innings = Number(count)
  const level = tier==='house' ? undefined : Number(tier) as Level
  for(const ms of timing ? [Number(timing)] : [15,30,50]){
    let s = 7
    const random = ()=>{s=(s+0x6d2b79f5)|0;let t=Math.imul(s^s>>>15,1|s);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/2**32}
    const gauss = ()=>Math.sqrt(-2*Math.log(1-random()))*Math.cos(2*Math.PI*random())
    let runs = 0, bonus = 0, pitches = 0, swings = 0, full = 0, endless = 0, deaths = 0
    let batted = 0, hits = 0, fatal = 0
    const tally:Record<string,number> = {}
    for(let g=0; g<innings; g++){
      let state = fresh(), box = freshBox(), shift:Shift = 'center', n = 0
      let index = 0, pitch = 0, rattled = false, grudge = noGrudge()
      const nextArm = ()=>{
        const arm = armFor(2001+g*997,index++,level??0,['House'])
        if(repertoire) arm.repertoire = repertoire.split(',') as Stuff[]
        return arm
      }
      let arm = nextArm()
      const seats = new Set<number>(), lights = new Set<number>()
      let atCap:number|undefined
      while(!state.over && n<(mode==='follow'?4*CAP:CAP)){
        // Diagnostic only. Continue this same game beyond 30, then restore
        // the timing stream so the following inning matches the normal run.
        if(n===CAP) atCap = s
        const seed = 2001+g*997+n*13
        const plan = level===undefined ? undefined : callPitch(arm,seed,{
          strikes:state.strikes,rage:rageAt(arm,grudge,state.batter),rattled,pitch,
        })
        // Heat from the best arms runs on a quicker clock, so the same nerves cost more ticks.
        const perTick = 1000/(120*pitchRate(plan))
        n++; pitches++
        const base = {shift,...(plan && {plan})}
        const sim = createSimulation(seed,{decide,resolve},base)
        const contact = sim.frame.contactTick!, arrows = sim.frame.arrowTick??arrowTickFor(contact)
        const names = Object.keys(OFFSET)
        const aim = policy==='mix' ? names[Math.floor(random()*5)]
          : policy==='away' ? (shift==='left' ? '1B' : shift==='right' ? '3B' : random()<.5 ? '1B' : '3B')
          // No diamond on it. Anybody who can see takes a base instead.
          : policy.startsWith('HR') && plan?.grounded ? '2B' : policy
        // A batter reads most of a moving window, not all of it.
        const {shift:late,scale} = sim.frame.plate??{shift:0,scale:1}
        const lock = Math.round(arrows+gauss()*ms/perTick)
        const release = Math.round(contact+late*(1+gauss()*.25)+OFFSET[aim]*scale+gauss()*ms/perTick)
        const power = powerAtTick(lock,contact,arrows)
        const input:Swing = sim.frame.inside
          // A regular waits out the brushback, then goes. Late enough to be brave, usually.
          ? {seed,...base,holdTick:Infinity,releaseTick:null,bailTick:Math.round(contact-14+gauss()*ms/perTick)}
          : {seed,...base,holdTick:lock,powerTick:lock,power,releaseTick:release,deadFans:[...seats],brokenLights:[...lights]}
        if(!sim.frame.inside){swings++;if(power>=.94)full++}
        let f = sim.frame
        while(!f.play){
          if(f.base && f.arrivalTick){
            const reaction = f.tick+1+Math.max(0,Math.round(20+gauss()*ms/8))
            if(dashWindow(f)==='go') input.dashTick ??= reaction
            else if(f.arrivalTick-f.tick<=DIVE_MAX && !dashWindow(f)) input.diveTick ??= reaction
          }
          f = sim.step(input)
        }
        const before = state, play = f.play!
        if(!['whiff','taken','death'].includes(play.result)) batted++
        if(f.pitcherDown){ hits++; if(f.pitcherDown.fatal) fatal++ }
        state = apply(state,play)
        if(plan){
          grudge = remember(grudge,before.batter,{homer:play.result==='homer',runs:state.runs-before.runs,
            killed:play.result==='death',dodgedBean:!!plan.bean && !!play.dodged})
          const swap = relief(arm,grudge,!!f.pitcherDown?.fatal)
          if(swap){ arm = nextArm(); grudge = noGrudge() }
          rattled = !!play.dodged && !swap
          pitch = state.batter===before.batter && (state.strikes || play.dodged) ? pitch+1 : 0
        }
        box = recordPlay(box,before,play,state,{bailed:!!input.bailTick,dived:!!f.dive,diveSaved:false})
        let extra = 0
        if(play.result==='homer') for(let i=0;i<600;i++) for(const e of sim.coast!().events){
          if(e.kind==='fanHit' && !seats.has(e.seat!)){seats.add(e.seat!);extra++}
          if(e.kind==='lightHit' && !lights.has(e.light!)){lights.add(e.light!);extra+=lights.size>=4?8:3}
        }
        const key = play.result==='homer' ? (f.cleanExit?'exit':'stands') : play.dodged ? 'dodge' : play.caught ? 'caught' : play.result
        tally[key] = (tally[key]??0)+1
        bonus += extra; runs += state.runs-before.runs+extra
        if(extra) state = {...state,runs:state.runs+extra}
        shift = chooseShift(box.history,state)
        sim.dispose()
      }
      deaths += state.deaths.length
      if(atCap!==undefined){
        console.log(`${policy} L${level} ${ms}ms inning ${g+1} ${state.over?'ended':'still live'} at ${n} pitches`)
        s = atCap
      }
      if(!state.over) endless++
    }
    const share = Object.keys(tally).sort((a,b)=>tally[b]-tally[a]).map(k=>k+' '+Math.round(100*tally[k]/pitches)+'%').join(' ')
    console.log(`${policy.padEnd(6)} ${ms}ms  runs/inning ${(runs/innings).toFixed(1).padStart(4)} (bonus ${(bonus/innings).toFixed(1)})  pitches ${(pitches/innings).toFixed(1).padStart(4)}  endless ${endless}/${innings}  full power ${Math.round(100*full/Math.max(1,swings))}%  deaths ${deaths}  pitcher ${hits}/${batted} fatal ${fatal}  totals ${runs} runs ${pitches} pitches ${full}/${swings} locks  | ${share}`)
  }
}
