import test from 'node:test'
import assert from 'node:assert/strict'
import {CHARGES,OFFSETS,PITCH_CAP,attempt,benchThrow,defenseFixtures,diving,pickupAt,playInning,readShift,ruleFixtures,shownWait,sweep,toSwing,type Replay} from '../src/balance'
import {rack,type Pickup,type Pin,type Shift,type Throw} from '../src/contracts'
import {createSimulation,initEngine} from '../src/engine'
import {chooseShift,decide} from '../src/defense'
import {fresh,resolve} from '../src/rules'

await initEngine()

// Stand-ins for the engine, so these tests check the lab and not the physics.
const deadly:Replay=()=>({play:{result:'death',down:0,tick:200},events:[{kind:'contact',tick:180}]})
const stuck:Replay=()=>{throw new Error('Simulation exceeded 20 seconds')}
const fielded:Replay=(input,d)=>{
  const ball=pickupAt(2,90,8), standing=rack(2).filter(p=>p.id===7||p.id===10)
  const {releaseTick}=d.decide({tick:300,ball,standing,arrivalTick:600,base:2,seed:input.seed})
  return {play:d.resolve({base:2,down:10,tick:420,arrivalTick:600,clearTick:420}),events:[{kind:'contact',tick:180},{kind:'return',tick:releaseTick}]}
}

test('every swing in the sweep is a valid input',()=>{
  for(const charge of Object.values(CHARGES)) for(const offset of OFFSETS){
    const s=toSwing(1,{charge,offset})
    assert.ok(s.holdTick>=0&&s.releaseTick!-s.holdTick===charge)
  }
  assert.equal(toSwing(1,{charge:120,offset:null}).releaseTick,null)
})
test('an attempt records the leave, approach angle and each wait',()=>{
  const {row}=attempt(9,{charge:60,offset:0},fielded)
  assert.deepEqual([row.seed,row.result,row.leave,row.angle],[9,'out','7-10',90])
  assert.deepEqual([row.contactToPickup,row.contactToResult],[1,2])
  assert.ok(Math.abs(row.pickupToRelease!+row.releaseToResult!-1)<.01)
})
test('an unfinished play is logged as a timeout and cannot hang an inning',()=>{
  const game=playInning(1,{swings:[{charge:60,offset:0}]},stuck)
  assert.deepEqual([game.timeouts,game.capped,game.rows[0].result],[PITCH_CAP,true,'timeout'])
  assert.throws(()=>attempt(1,{charge:60,offset:0},()=>{throw new Error('solver broke')}),/solver broke/)
})
test('nine deaths score six forced runs, in the script and through the lab',()=>{
  assert.deepEqual([ruleFixtures()['every batter dies'].runs,ruleFixtures()['every batter dies'].attempts],[6,9])
  assert.equal(playInning(1,{swings:[{charge:120,offset:24}]},deadly).runs,6)
})
test('the same settings give the same log',()=>{
  assert.deepEqual(sweep(2,fielded),sweep(2,fielded))
  assert.deepEqual(defenseFixtures(),defenseFixtures())
})
test('a policy can react to the inside warning and slip its timing repeatably',()=>{
  const seen:(number|null)[]=[]
  const spy:Replay=(input,d)=>{seen.push(input.releaseTick);return deadly(input,d)}
  playInning(1,{swings:[{charge:43,offset:0}],inside:{charge:150,offset:null}},spy)
  assert.deepEqual(seen.slice(0,5),[180,180,180,180,null])
  const swings=[{charge:43,offset:0}]
  const sloppy=()=>playInning(1,{swings},deadly,{miss:3}).rows.map(r=>r.offset!)
  assert.deepEqual(sloppy(),sloppy())
  assert.ok(sloppy().every(o=>Math.abs(o)<=3)&&new Set(sloppy()).size>1)
  assert.equal(swings[0].offset,0)
})
test('screen time follows the playback speeds in the game shell',()=>{
  // 13 ticks of follow-through, one second of flight, one of return
  assert.equal(shownWait(0,211),1.21)
  assert.equal(shownWait(0,211+132,211),2.21)
})
test('the return bench tracks the engine once the rack has settled',()=>{
  // Fixed throws, not the planner's, so retuning the fielder cannot move this comparison.
  const gaps:number[]=[]
  for(const offset of [-18,18]) for(const seed of [1,2,3,4,6]) for(const lean of [72,150]){
    let s:Pickup|undefined,t:Throw|undefined,standing:Pin[]=[]
    const input=toSwing(seed,{charge:lean,offset})
    const sim=createSimulation(seed,{resolve,decide:p=>{
      s=structuredClone(p)
      const x=p.standing[0].pos.x-p.ball.x, z=p.standing[0].pos.z-p.ball.z, d=Math.hypot(x,z)
      return t={releaseTick:p.tick+20,velocity:{x:24*x/d,y:0,z:24*z/d}}
    }})
    try{
      while(!sim.frame.play){
        // Pins can still drift during the windup, so start the bench from where they are at release.
        if(t&&sim.frame.tick===t.releaseTick-1) standing=structuredClone(sim.frame.pins.filter(p=>p.base===s!.base&&!p.down))
        sim.step(input)
      }
      if(!standing.length) continue
      const {tick,down}=sim.frame.play
      gaps.push(benchThrow(s!.ball,standing,t!.velocity,tick-t!.releaseTick+1).down-(down-(10-standing.length)))
    }finally{sim.dispose()}
  }
  const average=gaps.reduce((a,b)=>a+Math.abs(b),0)/gaps.length
  assert.ok(gaps.length>=10,`${gaps.length} throws`)
  assert.ok(average<=1,`off by ${average} pins on average: ${gaps}`)
})
test('a diving run aims its dive from the arrival, never in the past, and leaves the input alone',()=>{
  const seen:(number|undefined)[]=[]
  const run:Replay=(input,d)=>{
    for(const [tick,arrivalTick] of [[200,500],[490,500]]) d.decide({tick,arrivalTick,ball:{x:0,y:.39,z:-9},standing:[],base:2,seed:input.seed}),seen.push(input.diveTick)
    return {play:undefined,events:[]}
  }
  const input={seed:3,holdTick:30,releaseTick:180}
  diving(run)(input,{decide,resolve})
  diving(run,30,seed=>seed*4)(input,{decide,resolve})
  assert.deepEqual(seen,[470,491,482,491])
  assert.deepEqual(input,{seed:3,holdTick:30,releaseTick:180})
})
test('a shifting fielder reacts to the last hit, and the engine and the log both see it',()=>{
  // Every swing is an out at the base it was aimed at.
  const sent:(Shift|undefined)[]=[]
  const run:Replay=input=>{
    sent.push(input.shift)
    const base=(2-Math.round((input.releaseTick!-180)/18)) as 1|2|3
    return {play:{result:'out',base,down:4,tick:400},events:[{kind:'contact',tick:180}]}
  }
  const at=(...offsets:number[])=>({swings:offsets.map(offset=>({charge:150,offset}))})
  const first=playInning(1,at(17),run,{shift:chooseShift})
  assert.deepEqual(first.rows.map(r=>r.shift),['center','right','right'])
  assert.deepEqual(sent,['center','right','right'])
  assert.deepEqual(playInning(1,at(-18),run,{shift:chooseShift}).rows.map(r=>r.shift),['center','left','left'])
  sent.length=0
  assert.ok(!('shift' in playInning(1,at(17),run).rows[0]))
  assert.deepEqual(sent,[undefined,undefined,undefined])
})
test('the shift reader never swings at the guarded base',()=>{
  const guarded={right:1,left:3,center:2}
  for(const shift of ['left','center','right'] as const) for(let on=0;on<8;on++){
    const inning={...fresh(),bases:[0,1,2].map(i=>on>>i&1?i+1:null)}
    const base=2-Math.round(readShift(shift,inning).offset!/18)
    assert.notEqual(base,guarded[shift],`${shift} ${on}`)
  }
})
