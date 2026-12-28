// Headless balance lab: npm run balance -- [--seeds 3] [--innings 5] [--out file.json]
// Three separate kinds of evidence. Only the "physical" section says anything about how the game plays.
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {BALL_RADIUS,CONTACT,HZ,center,rack,type Base,type Decisions,type GameEvent,type Pickup,type Play,type Swing,type Throw,type Vec} from './contracts'
import {decide,plan} from './defense'
import {initEngine,replay} from './engine'
import {apply,fresh,resolve} from './rules'

export type Replay=(input:Swing,d:Decisions)=>{play:Play|undefined,events:GameEvent[]}
/** `offset` null means lean in and never swing. */
export type Shape={charge:number,offset:number|null}
/** Ticks held before release: a tap, a normal cut, and about the longest hold the earliest release allows. */
export const CHARGES={weak:15,medium:60,hard:150}
// From dbl/engine 8b16455: the bat meets the ball within 24 ticks of CONTACT, and points at the
// first and third racks 18 ticks late and early. Import WINDOW and SIDE once the engine is merged.
const WINDOW=24, SIDE=18
/** Every release tick relative to CONTACT, just past both ends of the window. One tick turns the bat 2.5 degrees. */
export const OFFSETS=Array.from({length:2*WINDOW+5},(_,i)=>i-WINDOW-2)
export const nominal=(offset:number|null)=>offset===null?'no swing':offset< -SIDE/2?'early':offset>SIDE/2?'late':'on time'
export const toSwing=(seed:number,{charge,offset}:Shape):Swing=>
  ({seed,holdTick:CONTACT+(offset??0)-charge,releaseTick:offset===null?null:CONTACT+offset})

// ---------- 1. Rule fixtures: scripted plays, no physics ----------
export function ruleFixtures(){
  const inning=(plays:Play[])=>{
    let s=fresh(),used=0
    while(!s.over&&used<200) s=apply(s,plays[used++%plays.length])
    return {runs:s.runs,attempts:used,runsPerAttempt:s.runs/used,outs:s.outs,deaths:s.deaths.length}
  }
  const p=(result:Play['result'],base?:Base):Play=>({result,base,down:0,tick:0})
  return {
    'every batter dies':inning([p('death')]),
    'single then out':inning([p('safe',1),p('out',1)]),
    'triple then out':inning([p('safe',3),p('out',3)]),
    'homer then out':inning([p('homer'),p('out',1)]),
    'three deaths then homer, then outs':inning([p('death'),p('death'),p('death'),p('homer'),p('out',1),p('out',1),p('out',1)]),
  }
}

// ---------- 2. Defense fixtures: planner geometry, no physics ----------
export const LEAVES:Record<string,number[]>={'one pin (1)':[1],'one pin (10)':[10],'7-10':[7,10],'3-10':[3,10]}
/** 0 degrees is the home side of the rack, 90 the side, 180 behind it. */
export function pickupAt(base:Base,degrees:number,distance:number):Vec{
  const c=center(base), l=Math.hypot(c.x,c.z), a=degrees*Math.PI/180, hx=-c.x/l, hz=-c.z/l
  return {x:c.x+distance*(hx*Math.cos(a)-hz*Math.sin(a)),y:BALL_RADIUS,z:c.z+distance*(hx*Math.sin(a)+hz*Math.cos(a))}
}
export function defenseFixtures(){
  const rows=[]
  for(const [leave,ids] of Object.entries(LEAVES)) for(const base of [1,2,3] as Base[])
    for(const [angle,degrees] of [['front',0],['side',90],['rear',180]] as const)
      for(const [clip,distance] of [['weak',4],['hard',11]] as const){
        const standing=rack(base).filter(q=>ids.includes(q.id))
        const t=plan({tick:0,ball:pickupAt(base,degrees,distance),standing,arrivalTick:10*HZ,base,seed:0})
        rows.push({leave,base,angle,clip,releaseTick:t.releaseTick,lineCovers:`${t.expected}/${t.targets}`,estimatedFinish:t.finishTick})
      }
  return rows
}

// ---------- 3. Physical simulations: the real engine, whatever it returns ----------
export type Row={seed:number,charge:number,offset:number|null,window:string,result:Play['result']|'timeout',base?:Base,down:number,
  contact:boolean,leave?:string,angle?:number,contactToPickup?:number,pickupToRelease?:number,releaseToResult?:number,contactToResult?:number,totalTime?:number}
const seconds=(from?:number,to?:number)=>from===undefined||to===undefined?undefined:+((to-from)/HZ).toFixed(3)

export function attempt(seed:number,shape:Shape,run:Replay=replay):{row:Row,play?:Play}{
  let seen:Pickup|undefined, thrown:Throw|undefined
  let finished:ReturnType<Replay>
  try{
    finished=run(toSwing(seed,shape),{resolve,decide:state=>{
      seen=structuredClone(state)
      return thrown=decide(state)
    }})
  }catch(error){
    // Only the engine's own time limit is a result. Anything else is a bug and should stop the run.
    if(!(error instanceof Error&&/exceeded/i.test(error.message))) throw error
    finished={play:undefined,events:[]}
  }
  const {play,events}=finished
  const contact=events.find(e=>e.kind==='contact')?.tick
  let angle:number|undefined
  if(seen){
    const c=center(seen.base), bx=seen.ball.x-c.x, bz=seen.ball.z-c.z
    angle=Math.round(Math.abs(Math.atan2(-c.x*bz+c.z*bx,-c.x*bx-c.z*bz))*180/Math.PI)
  }
  const row:Row={seed,...shape,window:nominal(shape.offset),result:play?.result??'timeout',base:play?.base,down:play?.down??0,contact:contact!==undefined,
    leave:seen?.standing.filter(p=>!p.down&&p.base===seen!.base).map(p=>p.id).sort((a,b)=>a-b).join('-'),angle,
    contactToPickup:seconds(contact,seen?.tick),pickupToRelease:seconds(seen?.tick,thrown?.releaseTick),
    releaseToResult:seconds(thrown?.releaseTick,play?.tick),contactToResult:seconds(contact,play?.tick),totalTime:seconds(0,play?.tick)}
  return {row,play}
}

export function sweep(seeds:number,run:Replay=replay):Row[]{
  const rows:Row[]=[]
  for(const charge of Object.values(CHARGES)) for(const offset of OFFSETS) for(let seed=1;seed<=seeds;seed++)
    rows.push(attempt(seed,{charge,offset},run).row)
  return rows
}

/** A policy is the list of swings a player cycles through. */
export const POLICIES:Record<string,Shape[]>={
  'weak, square':[{charge:CHARGES.weak,offset:0}],
  'weak clip':[{charge:CHARGES.weak,offset:1}],
  'hard clip':[{charge:CHARGES.hard,offset:1}],
  'hard singles (late)':[{charge:CHARGES.hard,offset:SIDE}],
  'hard doubles (on time)':[{charge:CHARGES.hard,offset:0}],
  'hard triples (early)':[{charge:CHARGES.hard,offset:-SIDE}],
  'mixed honest':[-SIDE,0,SIDE].map(offset=>({charge:CHARGES.medium,offset})),
  'death farming (long hold, very late)':[{charge:CHARGES.hard,offset:WINDOW}],
  'death farming (long hold, no swing)':[{charge:CHARGES.hard,offset:null}],
}
export const PITCH_CAP=120
export function playInning(firstSeed:number,shapes:Shape[],run:Replay=replay){
  let state=fresh(),pitches=0,timeouts=0
  const rows:Row[]=[]
  while(!state.over&&pitches<PITCH_CAP){
    const {row,play}=attempt(firstSeed+pitches,shapes[pitches%shapes.length],run)
    pitches++; rows.push(row)
    if(play) state=apply(state,play)
    else timeouts++
  }
  return {firstSeed,runs:state.runs,outs:state.outs,deaths:state.deaths.length,pitches,timeouts,capped:!state.over,rows}
}

const mean=(ns:(number|undefined)[])=>{
  const known=ns.filter((n):n is number=>n!==undefined)
  return known.length?+(known.reduce((a,b)=>a+b,0)/known.length).toFixed(3):undefined
}
const tally=(rows:Row[])=>{
  const n:Record<string,number>={}
  for(const r of rows) n[r.result]=(n[r.result]??0)+1
  return Object.entries(n).map(([k,v])=>`${k} ${v}`).join(', ')
}
const side=(angle:number)=>angle<60?'front':angle<=120?'side':'rear'

export function physical(seeds:number,innings:number,run:Replay=replay){
  const rows=sweep(seeds,run)
  const policies=Object.entries(POLICIES).map(([policy,shapes])=>{
    const games=Array.from({length:innings},(_,i)=>playInning(1000+i*PITCH_CAP,shapes,run))
    return {policy,innings:games}
  })
  const all=[...rows,...policies.flatMap(p=>p.innings.flatMap(g=>g.rows))]
  return {
    contacts:all.filter(r=>r.contact).length, attempts:all.length, rows, policies,
    windows:Object.entries(CHARGES).flatMap(([charge,ticks])=>['early','on time','late'].map(window=>{
      const some=rows.filter(r=>r.charge===ticks&&r.window===window)
      return {charge,window,attempts:some.length,results:tally(some),bases:[...new Set(some.flatMap(r=>r.base??[]))].sort().join('/'),wait:mean(some.map(r=>r.contactToResult))}
    })),
    summary:policies.map(({policy,innings:games})=>{
      const plays=games.flatMap(g=>g.rows), runs=games.reduce((a,g)=>a+g.runs,0)
      return {policy,innings:games.length,capped:games.filter(g=>g.capped).length,attempts:plays.length,runs,runsPerAttempt:+(runs/plays.length).toFixed(3),runsPerInning:+(runs/games.length).toFixed(2),
        results:tally(plays),toPickup:mean(plays.map(r=>r.contactToPickup)),toRelease:mean(plays.map(r=>r.pickupToRelease)),toResult:mean(plays.map(r=>r.releaseToResult))}
    }),
    // Natural occurrences only: the engine has no way to start from a chosen leave.
    leaves:Object.values(LEAVES).map(ids=>ids.join('-')).flatMap(leave=>['front','side','rear'].map(from=>{
      const some=all.filter(r=>r.leave===leave&&r.angle!==undefined&&side(r.angle)===from)
      return {leave,from,seen:some.length,outs:some.filter(r=>r.result==='out').length,seeds:some.slice(0,5).map(r=>`${r.seed}:${r.charge}/${r.offset}`).join(' ')}
    })),
  }
}

async function main(){
  const option=(name:string)=>{const i=process.argv.indexOf(`--${name}`);return i<0?undefined:process.argv[i+1]}
  const count=(name:string,fallback:number)=>{
    const n=Number(option(name)??fallback)
    if(!Number.isInteger(n)||n<1) throw new Error(`--${name} needs a positive whole number`)
    return n
  }
  const seeds=count('seeds',3), innings=count('innings',5)
  const rules=ruleFixtures(), defense=defenseFixtures()
  console.log('\n1. RULE FIXTURES (scripted plays, no physics)'); console.table(rules)
  console.log('\n2. DEFENSE FIXTURES (planner estimate, no physics, not conversion rates)'); console.table(defense)
  await initEngine()
  const sim=physical(seeds,innings)
  console.log(`\n3. PHYSICAL SIMULATIONS (${sim.attempts} attempts, seeds 1-${seeds} and 1000+)`)
  if(!sim.contacts) console.log('NO BAT CONTACT IN ANY ATTEMPT: engine is a mock or broken. These numbers are not balance evidence.')
  console.table(sim.windows); console.table(sim.summary); console.table(sim.leaves)
  const out=option('out')
  if(out){
    writeFileSync(out,JSON.stringify({rules,defense,physical:sim},null,1))
    console.log(`Every seed, input and timing written to ${out}`)
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) await main()
