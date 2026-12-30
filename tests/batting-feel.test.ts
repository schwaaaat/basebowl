import test from 'node:test'
import assert from 'node:assert/strict'
import { LEVELS, type Frame, type Level, type PitchPlan, type Swing } from '../src/contracts'
import { contactTickFor, createSimulation, initEngine, powerAtTick } from '../src/engine'
import { ARROW_PLATEAU_TICKS, computeReleaseVisual, effectiveOffset, platePaint, releaseTickFor, stripForReleaseOffset } from '../src/laneTiming'
import { armFor, callPitch } from '../src/bullpen'
import { decide } from '../src/defense'
import { resolve } from '../src/rules'

// Batting off a real pitcher has to feel like the house swing. Each of these broke once:
// full power only on the exact tick, and racks that most of their own painted band could not reach.
await initEngine()
const levels = [0,1,2,3,4] as const
const pitch = (level:Level,more:Partial<PitchPlan>={}):PitchPlan=>({stuff:'fastball',aimX:0,breakX:0,level,speed:[.86,.95,1.05,1.14,1.22][level],...more})
/** Swing on this tick and return the frame once the first rack or the ruling is known. */
function swing(seed:number,plan:PitchPlan,releaseTick:number,until:(f:Frame)=>boolean=f=>!!f.play,power=1){
  const input:Swing = {seed,plan,weight:12,holdTick:0,power,releaseTick}
  const sim = createSimulation(seed,{decide,resolve},input)
  try {
    while(!sim.frame.play && !until(sim.frame)) sim.step(input)
    return structuredClone(sim.frame)
  } finally { sim.dispose() }
}

test('a ring that looks shut is full power, and nearly shut is nearly full',()=>{
  for(const side of [-1,1]){
    for(let d=0;d<=ARROW_PLATEAU_TICKS;d++) assert.equal(powerAtTick(115+side*d,180,115),1)
    assert.ok(powerAtTick(115+side*8,180,115)>=.97)
    assert.ok(powerAtTick(115+side*12,180,115)>=.9)
  }
})

test('no pitcher gets a smaller target than the house ball, in ticks or on the plate',()=>{
  const open = (offset:(t:number)=>number,strip:(t:number)=>number)=>{
    let homer = 0, base = 0
    for(let t=-45;t<=45;t++) if(Math.abs(offset(t))<=24) [1,3].includes(strip(t)) ? homer++ : base++
    return {homer,base}
  }
  const house = open(t=>t,t=>stripForReleaseOffset(t))
  for(const level of levels) for(const speed of [.75,1,1.35]) for(const aimX of [-.45,0,.45]){
    const plate = swing(3001,pitch(level,{speed,aimX}),1,()=>true).plate!
    const real = open(t=>effectiveOffset(t,plate),t=>stripForReleaseOffset(t,plate))
    assert.ok(real.homer>=house.homer,`${LEVELS[level]} at ${speed}: ${real.homer} homer ticks, house ${house.homer}`)
    assert.ok(real.homer+real.base>=48,`${LEVELS[level]} at ${speed}: ${real.homer+real.base} playable ticks`)
    assert.ok(Math.abs(plate.shift)<=2.5)
  }
})

test('a swing is judged on the picture the player acted on',()=>{
  const plan = pitch(3), ct = contactTickFor(12,plan.speed), plate = swing(3001,plan,1,()=>true).plate!
  for(const lane of [-18,-9,0,9,18]) for(const lag of [2,3,5]){
    const at = releaseTickFor(ct,lane,plate), input:Swing = {seed:3075,plan,weight:12,holdTick:0,power:1,releaseTick:at+lag,lag}
    const sim = createSimulation(3075,{decide,resolve},input)
    try {
      while(!sim.frame.play && !sim.frame.base) sim.step(input)
      if(Math.abs(lane)===9) assert.equal(sim.frame.play?.result,'homer',`diamond ${lane}, ${lag} ticks of lag`)
      else assert.equal(sim.frame.base,2-lane/18,`band ${lane}, ${lag} ticks of lag`)
    } finally { sim.dispose() }
  }
})

test('good timing clears the rack and the whole painted diamond leaves the yard',()=>{
  for(const level of levels){
    const plan = pitch(level), ct = contactTickFor(12,plan.speed), plate = swing(3001,plan,1,()=>true).plate!
    for(const lane of [-18,0,18]){
      let down = 0
      for(const seed of [3001,3038,3075,3260]) down += swing(seed,plan,releaseTickFor(ct,lane,plate)).play!.down
      assert.ok(down/4>=8.5,`${LEVELS[level]} lane ${lane}: ${down/4} pins`)
    }
    for(let t=ct-16;t<=ct+16;t++) if([1,3].includes(stripForReleaseOffset(t-ct,plate)))
      assert.equal(swing(3038,plan,t).play!.result,'homer',`${LEVELS[level]} tick ${t-ct}`)
  }
})

test('a dead-on swing is a strike and three ticks off is a gamble',()=>{
  const plan = pitch(2), ct = contactTickFor(12,plan.speed), plate = swing(3001,plan,1,()=>true).plate
  const strikes = (off:number)=>{
    let clear = 0, all = 0
    for(let i=0;i<20;i++) for(const lane of [-18,0,18]) for(const side of off?[-1,1]:[0]){
      const at = releaseTickFor(ct,lane+side*off,plate)
      clear += Number(swing(9001+i*137,plan,at).play!.result==='clear')
      all++
    }
    return clear/all
  }
  const dead = strikes(0), off = strikes(3)
  assert.ok(dead>=.85,`dead on: ${dead.toFixed(2)}`)
  assert.ok(off>=.3 && off<=.62,`three ticks off: ${off.toFixed(2)}`)
})

test('drives to second flatten the pitcher now and then, and rarely for good',()=>{
  let hits = 0, fatal = 0
  const plan = pitch(1), ct = contactTickFor(12,plan.speed)
  for(let i=0;i<150;i++){
    const down = swing(3001+i*37,plan,ct+i%5-2,f=>!!f.pitcherDown||f.tick>ct+60).pitcherDown
    hits += Number(!!down); fatal += Number(!!down?.fatal)
  }
  assert.ok(hits>=15 && hits<=70,`${hits} hit`)
  assert.ok(fatal>=1 && fatal<=20,`${fatal} fatal`)
})

test('every lit tick goes where the light says, and the arrow points there',()=>{
  const lit = ['3B','HR','2B','HR','1B']
  for(const level of levels) for(const plan of [pitch(level),pitch(level,{stuff:'curve',aimX:-.3,breakX:.38})]){
    const ct = contactTickFor(12,plan.speed), plate = swing(3001,plan,1,()=>true).plate!
    for(const seed of [3001,3260]) for(let t=ct-30;t<=ct+30;t++){
      const v = computeReleaseVisual(t-1,ct,plate)
      if(!v.inWindow) continue
      const where = `${LEVELS[level]} ${plan.stuff}, seed ${seed}, ${v.releaseOffset.toFixed(2)} ticks`
      const hit = swing(seed,plan,t,f=>f.tick>=t).ballVel!, yaw = Math.atan2(-hit.x,-hit.z)
      const f = swing(seed,plan,t,f=>!!f.base), got = f.play?.result==='homer' ? 'HR' : f.base ? f.base+'B' : f.play?.result
      assert.equal(got,lit[v.strip],where)
      assert.ok(Math.abs(yaw-v.fanYaw)<8*Math.PI/180,`${where}: the arrow is ${((yaw-v.fanYaw)*180/Math.PI).toFixed(1)} degrees off`)
    }
  }
})

test('the painted band stays under the ball for everything the bullpen throws',()=>{
  const thrown = new Set<string>()
  for(const level of levels) for(let i=0;i<40;i++){
    // Seeds up to 1000 are the old house pitch and never get a pitcher's plate.
    const seed = 5001+i*131+level*17
    const plan = callPitch(armFor(900+i*7,i%5,level,['x']),seed,{strikes:i%3,rage:0,rattled:false,pitch:1+i%7})
    const input:Swing = {seed,plan,holdTick:0,releaseTick:null}
    const sim = createSimulation(seed,{decide,resolve},input), contact = sim.frame.contactTick!, plate = sim.frame.plate
    assert.ok(plate)
    if(!sim.frame.inside){
      thrown.add(plan.stuff)
      const paint = platePaint(contact,plate)
      let seen = 0
      while(sim.frame.tick<contact+15){
        sim.step(input)
        const v = computeReleaseVisual(sim.frame.tick-1,contact,plate)
        if(Math.abs(v.releaseOffset)>18) continue
        seen++
        const gap = paint.shift+v.plateZ*paint.scale-sim.frame.ball.z
        assert.ok(Math.abs(gap)<.16,`${LEVELS[level]} ${plan.stuff}, seed ${seed}, ${v.releaseOffset.toFixed(1)} ticks: ${(gap*100).toFixed(0)} cm off the ball`)
      }
      assert.ok(seen>25)
    }
    sim.dispose()
  }
  assert.deepEqual([...thrown].sort(),['changeup','curve','fastball','slider','stall'])
})
