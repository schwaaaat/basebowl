// Headless balance lab: npm run balance -- [--only rules|defense|bench|sweep|search|policies] [--policy text]
//   [--seeds 3] [--innings 5] [--miss 3] [--min-felled 4] [--out file.json]
// Sections are separate kinds of evidence. "sweep", "search" and "policies" play the real game.
// Each section and policy can run in its own process, which is the quick way to do a large sample.
import {writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import R from '@dimforge/rapier3d-compat'
import {BALL_RADIUS,CONTACT,HZ,PIN_HEIGHT,center,rack,type Base,type Pin,type Decisions,type GameEvent,type Inning,type Pickup,type Play,type Shift,type Swing,type Throw,type Vec} from './contracts'
import {chooseShift,decide,plan} from './defense'
import {SIDE,WINDOW,createSimulation,initEngine,replay} from './engine'
import {apply,fresh,resolve} from './rules'

export type Replay=(input:Swing,d:Decisions)=>{play:Play|undefined,events:GameEvent[]}
/** `offset` null means lean in and never swing. `bail` steps out before an inside pitch arrives. */
export type Shape={charge:number,offset:number|null,bail?:true}
/** Ticks held before release. Lean is full at 144, and an inside pitch only kills above lean .72 (104 ticks). */
export const CHARGES={weak:43,medium:72,safe:100,hard:150}
/** Every release tick relative to CONTACT, just past both ends of the window. One tick turns the bat 2.5 degrees. */
export const OFFSETS=Array.from({length:2*WINDOW+5},(_,i)=>i-WINDOW-2)
export const nominal=(offset:number|null)=>offset===null?'no swing':offset< -SIDE/2?'early':offset>SIDE/2?'late':'on time'
export const toSwing=(seed:number,{charge,offset,bail}:Shape):Swing=>
  ({seed,holdTick:CONTACT+(offset??0)-charge,releaseTick:offset===null?null:CONTACT+offset,...(bail&&{bailTick:CONTACT-10})})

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
export type Row={shift?:Shift,seed:number,charge:number,offset:number|null,window:string,result:Play['result']|'timeout',base?:Base,down:number,
  /** Pins the batter's own shot put down before pickup. `down` also counts the fielder's. */
  felled:number,contact:boolean,leave?:string,angle?:number,contactToPickup?:number,pickupToRelease?:number,releaseToResult?:number,contactToResult?:number,totalTime?:number,shown?:number,
  /** Seconds between the last thing that happened (a pin or the throw) and the result. */
  idle?:number}
const seconds=(from?:number,to?:number)=>from===undefined||to===undefined?undefined:+((to-from)/HZ).toFixed(3)

/** Seconds of screen time from contact to result, using the playback speeds in main.ts. */
export function shownWait(contact:number,end:number,release=end){
  const chase=release-contact, back=Math.min(165,end-release), rest=end-release-back
  const swing=Math.min(13,chase)
  return +(.055+(swing/.7+(chase-swing)/1.65+back/1.1+rest/4)/HZ).toFixed(3)
}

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
    felled:seen?10-seen.standing.length:play?.down??0,
    leave:seen?.standing.filter(p=>!p.down&&p.base===seen!.base).map(p=>p.id).sort((a,b)=>a-b).join('-'),angle,
    contactToPickup:seconds(contact,seen?.tick),pickupToRelease:seconds(seen?.tick,thrown?.releaseTick),
    releaseToResult:seconds(thrown?.releaseTick,play?.tick),contactToResult:seconds(contact,play?.tick),totalTime:seconds(0,play?.tick),
    shown:play&&contact!==undefined?shownWait(contact,play.tick,events.find(e=>e.kind==='return')?.tick):undefined,
    idle:contact===undefined?undefined:seconds(events.filter(e=>e.kind==='pin'||e.kind==='return'||e.kind==='contact').at(-1)?.tick,play?.tick)}
  return {row,play}
}

/** Seeds the fielder was never fitted on. */
export const SWEEP_FROM=301
export function sweep(seeds:number,run:Replay=replay):Row[]{
  const rows:Row[]=[]
  for(const charge of Object.values(CHARGES)) for(const offset of OFFSETS) for(let seed=SWEEP_FROM;seed<SWEEP_FROM+seeds;seed++)
    rows.push(attempt(seed,{charge,offset},run).row)
  return rows
}

/** Swings a player cycles through, and what they do instead when the game warns of an inside pitch. */
export type Policy={swings:Shape[],inside?:Shape,
  /** Picks the swing from what the batter can see: where the fielder stands and the state of the inning. Replaces `swings`. */
  read?:(shift:Shift,inning:Inning)=>Shape}
const cut=(charge:keyof typeof CHARGES,offset:number|null):Shape=>({charge:CHARGES[charge],offset})
const BAIL:Shape={...cut('weak',null),bail:true}, DIE=cut('hard',null)
/** Hits where the fielder is not. Between the two open bases it picks the one that suits the runners. */
export const readShift=(shift:Shift,{bases}:Inning):Shape=>{
  const [first,,third]=bases.map(id=>id!==null)
  const aim=shift==='left'?(third?1:2):shift==='right'?(first?3:2):(third?1:3)
  return cut('hard',aim===1?SIDE-1:aim===2?0:-SIDE)
}
export const POLICIES:Record<string,Policy>={
  'weak singles':{swings:[cut('weak',SIDE-1)]},
  'weak doubles':{swings:[cut('weak',0)]},
  'weak clipped doubles':{swings:[cut('weak',2)]},
  'medium singles':{swings:[cut('medium',SIDE)]},
  'light triples':{swings:[cut('weak',-SIDE-2)]},
  'safe-lean triples':{swings:[cut('safe',-SIDE+2)]},
  'safe-lean late singles':{swings:[cut('safe',SIDE+1)]},
  'safe-lean singles':{swings:[cut('safe',SIDE-1)]},
  'hard singles, bail inside':{swings:[cut('hard',SIDE-1)],inside:BAIL},
  'hard singles, never react':{swings:[cut('hard',SIDE-1)]},
  'hard doubles':{swings:[cut('hard',0)]},
  'hard triples':{swings:[cut('hard',-SIDE)]},
  'hard homers':{swings:[cut('hard',-SIDE/2)]},
  'honest mix, early if inside':{swings:[-SIDE,0,SIDE-1].map(o=>cut('hard',o)),inside:cut('hard',-SIDE)},
  'honest mix, bail inside':{swings:[-SIDE,0,SIDE-1].map(o=>cut('hard',o)),inside:BAIL},
  'honest mix, never react':{swings:[-SIDE,0,SIDE-1].map(o=>cut('hard',o))},
  'hard singles, early if inside':{swings:[cut('hard',SIDE-1)],inside:cut('hard',-SIDE)},
  'weak singles, die inside':{swings:[cut('weak',SIDE-1)],inside:DIE},
  'hard doubles, die inside':{swings:[cut('hard',0)],inside:DIE},
  'shift reader, bail inside':{swings:[],inside:BAIL,read:readShift},
  'only deaths, bail otherwise':{swings:[BAIL],inside:DIE},
}
export const PITCH_CAP=60
export type Options={
  /** Largest release error in ticks. A stand-in for a sloppy hand, not a measurement of people. */
  miss?:number
  /** What-if: a hit that fells fewer pins than this is an out. Not a game rule. */
  minFelled?:number
  /** Where the fielder stands before each pitch, such as chooseShift. Passed to the engine as `Swing.shift`; left out, the engine decides. */
  shift?:typeof chooseShift
}
/** Repeatable release error, denser near zero. */
function slip(seed:number,miss:number){
  const unit=(n:number)=>(Math.imul(n^n>>>15,0x2c1b3c6d)>>>0)/2**32
  return Math.round((unit(seed*7919)+unit(seed*104729+1)-1)*miss)
}
const isInside=(seed:number)=>{
  const sim=createSimulation(seed,{decide,resolve})
  try{return sim.frame.inside}finally{sim.dispose()}
}
export function playInning(firstSeed:number,{swings,inside,read}:Policy,run:Replay=replay,{miss=0,minFelled=0,shift}:Options={}){
  let state=fresh(),pitches=0,timeouts=0
  const rows:Row[]=[], history:{result:Play['result'],base?:Base}[]=[]
  while(!state.over&&pitches<PITCH_CAP){
    const seed=firstSeed+pitches, stance=shift?.(history,state)
    const shape={...(inside&&isInside(seed)?inside:read?read(stance??'center',state):swings[pitches%swings.length])}
    if(shape.offset!==null) shape.offset+=slip(seed,miss)
    const {row,play}=attempt(seed,shape,stance?(input,d)=>run({...input,shift:stance},d):run)
    if(stance) row.shift=stance
    if(play?.result==='safe'&&row.felled<minFelled) play.result=row.result='out'
    pitches++; rows.push(row)
    if(play){state=apply(state,play);history.push(play)}
    else timeouts++
  }
  return {firstSeed,runs:state.runs,outs:state.outs,deaths:state.deaths.length,pitches,timeouts,capped:!state.over,rows}
}

// ---------- 4. Return bench: one rack, a chosen leave, the engine's own body settings ----------
/** The same game with a dive in every race the fielder reaches, `lead` ticks before the runner is due plus `slip(seed)`.
 * Aimed when the fielder picks the ball up, because that is when the arrival is known. Does nothing on an engine without dives. */
export const diving=(run:Replay=replay,lead=30,error:(seed:number)=>number=()=>0):Replay=>(input,d)=>{
  const swing={...input}
  return run(swing,{...d,decide:p=>{
    swing.diveTick=Math.max(p.tick+1,p.arrivalTick-lead+Math.round(error(input.seed)))
    return d.decide(p)
  }})
}

/** Keep these bodies in step with src/engine. tests/balance.test.ts compares the two. */
export function benchThrow(ball:Vec,standing:Pin[],velocity:Vec,ticks=5*HZ){
  const world=new R.World({x:0,y:-9.81,z:0})
  try{
    world.timestep=1/HZ
    world.integrationParameters.maxCcdSubsteps=4
    world.createCollider(R.ColliderDesc.cuboid(60,.5,60).setTranslation(0,-.5,0).setFriction(.48))
    const up=standing.map(({pos,rot})=>{
      const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x,pos.y,pos.z).setRotation(rot)
        .setSleeping(true).setCcdEnabled(true).setAngularDamping(.65).setLinearDamping(.55))
      world.createCollider(R.ColliderDesc.cylinder(PIN_HEIGHT/2,.235).setMass(1.5).setFriction(.58).setRestitution(.24),body)
      return body
    })
    const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(ball.x,ball.y,ball.z).setCcdEnabled(true).setLinearDamping(.48))
    world.createCollider(R.ColliderDesc.ball(BALL_RADIUS).setMass(6).setFriction(.25).setRestitution(.18),body)
    body.setLinvel(velocity,true)
    const down=new Set<number>()
    for(let tick=1;tick<=ticks;tick++){
      world.step()
      up.forEach((pin,i)=>{const {x,z}=pin.rotation();if(1-2*(x*x+z*z)<=.5) down.add(i)})
      if(down.size===up.length) return {down:down.size,clearTick:tick}
    }
    return {down:down.size,clearTick:undefined}
  }finally{world.free()}
}
export function bench(){
  const rows=[]
  for(const [leave,ids] of Object.entries(LEAVES)) for(const [from,degrees] of [['front',0],['side',90],['rear',180]] as const){
    let tries=0,cleared=0,winnable=0,time=0
    for(const distance of [4,8,12]) for(const turn of [-12,-6,0,6,12]){
      const ball=pickupAt(2,degrees+turn,distance), standing=rack(2).filter(p=>ids.includes(p.id))
      const {velocity,releaseTick}=plan({tick:0,ball,standing,arrivalTick:5*HZ,base:2,seed:0})
      const {clearTick}=benchThrow(ball,standing,velocity,5*HZ-releaseTick)
      tries++
      if(clearTick){cleared++;time+=(releaseTick+clearTick)/HZ}
      // Is there any line at all? Sweep a fan wide enough to cover both pins.
      const mid=Math.atan2(velocity.x,velocity.z), speed=Math.hypot(velocity.x,velocity.z)
      if(clearTick||Array.from({length:61},(_,i)=>mid+(i-30)*.8/distance/6).some(a=>
        benchThrow(ball,standing,{x:Math.sin(a)*speed,y:0,z:Math.cos(a)*speed},2*HZ).clearTick)) winnable++
    }
    rows.push({leave,from,tries,cleared,anyLineClears:winnable,pickupToClear:cleared?+(time/cleared).toFixed(2):undefined})
  }
  return rows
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

export function sweepSummary(rows:Row[]){
  return Object.entries(CHARGES).flatMap(([charge,ticks])=>['early','on time','late'].map(window=>{
    const some=rows.filter(r=>r.charge===ticks&&r.window===window), hits=some.filter(r=>r.base)
    return {charge,window,attempts:some.length,results:tally(some),felled:mean(hits.map(r=>r.felled)),wait:mean(hits.map(r=>r.contactToResult)),shown:mean(hits.map(r=>r.shown)),idle:mean(hits.map(r=>r.idle))}
  }))
}
export function leaveSummary(rows:Row[]){
  const count:Record<string,Row[]>={}
  for(const r of rows) if(r.leave&&r.leave.split('-').length<=2) (count[r.leave]??=[]).push(r)
  return Object.entries(count).sort((a,b)=>b[1].length-a[1].length).map(([leave,some])=>({leave,seen:some.length,
    ...Object.fromEntries(['front','side','rear'].map(from=>{
      const here=some.filter(r=>side(r.angle!)===from)
      return [from,`${here.filter(r=>r.result==='out').length}/${here.length}`]
    })),seeds:some.slice(0,3).map(r=>`${r.seed}:${r.charge}/${r.offset}`).join(' ')}))
}
/** Look for a swing with no risk: every lane at leans an inside pitch cannot punish, scored under each what-if pin threshold. */
export function search(seeds:number,run:Replay=replay){
  const tried=[-SIDE,0,SIDE].flatMap(lane=>[30,43,58,72,86,100].flatMap(charge=>[-2,-1,0,1,2].map(d=>{
    const shape={charge,offset:lane+d}
    return {lane,...shape,rows:Array.from({length:seeds},(_,i)=>attempt(201+i,shape,run).row)}
  })))
  const summary=[0,1,2,3,4,5].map(minFelled=>{
    const good=(t:typeof tried[number])=>t.rows.filter(r=>r.result==='clear'||r.result==='homer'||(r.result==='safe'&&r.felled>=minFelled)).length/seeds
    const best=(lane:number)=>{
      const top=tried.filter(t=>t.lane===lane).reduce((a,b)=>good(b)>good(a)?b:a)
      return `${top.charge}/${top.offset} ${Math.round(good(top)*100)}%`
    }
    return {minFelled,first:best(SIDE),second:best(0),third:best(-SIDE),'swings 90%+ safe':`${tried.filter(t=>good(t)>=.9).length}/${tried.length}`}
  })
  return {tried,summary}
}
export function policyRun(policy:string,innings:number,options:Options={},run:Replay=replay){
  const games=Array.from({length:innings},(_,i)=>playInning(1001+i*PITCH_CAP,POLICIES[policy],run,options))
  const rows=games.flatMap(g=>g.rows), runs=games.reduce((a,g)=>a+g.runs,0), outs=games.reduce((a,g)=>a+g.outs,0)
  return {games,summary:{policy,innings,neverEnded:games.filter(g=>g.capped).length,attempts:rows.length,runs,outs,
    deaths:games.reduce((a,g)=>a+g.deaths,0),runsPerAttempt:+(runs/rows.length).toFixed(2),runsPerInning:+(runs/innings).toFixed(1),
    /** Standard error of runs per inning. Two policies closer than about twice this are not told apart. */
    error:+Math.sqrt(games.reduce((a,g)=>a+(g.runs-runs/innings)**2,0)/Math.max(1,innings-1)/innings).toFixed(1),
    results:tally(rows),wait:mean(rows.map(r=>r.contactToResult)),shown:mean(rows.map(r=>r.shown)),idle:mean(rows.map(r=>r.idle)),
    longest:Math.max(0,...rows.map(r=>r.contactToResult??0))}}
}

async function main(){
  const option=(name:string)=>{const i=process.argv.indexOf(`--${name}`);return i<0?undefined:process.argv[i+1]}
  const count=(name:string,fallback:number,least=1)=>{
    const n=Number(option(name)??fallback)
    if(!Number.isInteger(n)||n<least) throw new Error(`--${name} needs a whole number of at least ${least}`)
    return n
  }
  const sections=['rules','defense','bench','sweep','search','policies'], only=option('only')
  if(only&&!sections.includes(only)) throw new Error(`--only takes one of ${sections.join(', ')}`)
  const wants=(name:string)=>!only||only===name
  const seeds=count('seeds',3), innings=count('innings',5)
  const options={miss:count('miss',0,0),minFelled:count('min-felled',0,0)}
  const log:Record<string,unknown>={seeds,innings,options}
  const show=(title:string,table:unknown)=>{console.log(`\n${title}`);console.table(table)}
  if(wants('rules')) show('RULE FIXTURES (scripted plays, no physics)',log.rules=ruleFixtures())
  if(wants('defense')) show('DEFENSE FIXTURES (planner opinion, no physics)',log.defense=defenseFixtures())
  await initEngine()
  if(wants('bench')) show('RETURN BENCH (real solver, placed leaves, no fallen pins, 5 s clock)',log.bench=bench())
  if(wants('sweep')){
    const rows=sweep(seeds)
    log.sweep=rows
    if(!rows.some(r=>r.contact)) console.log('NO BAT CONTACT: engine is a mock or broken. Not balance evidence.')
    show(`SWEEP (real game, ${rows.length} attempts, seeds ${SWEEP_FROM}-${SWEEP_FROM+seeds-1}, every release tick)`,sweepSummary(rows))
    show('NATURAL LEAVES of one or two pins at pickup (outs/seen by angle)',leaveSummary(rows))
  }
  if(wants('search')){
    const found=search(seeds)
    log.search=found
    show(`SEARCH for risk-free swings (real game, seeds 201-${200+seeds}, hold/offset and share reaching base)`,found.summary)
  }
  if(wants('policies')){
    const names=Object.keys(POLICIES).filter(name=>name.includes(option('policy')??''))
    const runs=names.map(name=>policyRun(name,innings,options))
    log.policies=runs
    show(`POLICIES (real game, seeds from 1001, cap ${PITCH_CAP} pitches, ${JSON.stringify(options)})`,runs.map(r=>r.summary))
  }
  const out=option('out')
  if(out){
    writeFileSync(out,JSON.stringify(log,null,1))
    console.log(`Every seed, input and timing written to ${out}`)
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) await main()
