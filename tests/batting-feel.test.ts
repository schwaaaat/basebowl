import test from 'node:test'
import assert from 'node:assert/strict'
import { hittable, LEVELS, PITCH_RATE, pitchRate, type Frame, type Level, type PitchPlan, type Swing } from '../src/contracts'
import { contactTickFor, createSimulation, initEngine, powerAtTick } from '../src/engine'
import { ARROW_PLATEAU_TICKS, computeReleaseVisual, effectiveOffset, platePaint, releaseTickFor, stripForReleaseOffset } from '../src/laneTiming'
import { armFor, callPitch } from '../src/bullpen'
import { decide } from '../src/defense'
import { apply, fresh, resolve } from '../src/rules'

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
  for(const level of levels) for(const plan of [pitch(level),pitch(level,{stuff:'curve',aimX:-.3,breakX:.38}),
    ...level>=3 ? [pitch(level,{aimX:.26,grounded:true}),pitch(level,{aimX:-.24,grounded:true})] : []]){
    const ct = contactTickFor(12,plan.speed), plate = swing(3001,plan,1,()=>true).plate!, gap = plan.grounded ? 'miss' : 'HR'
    const lit = ['3B',gap,'2B',gap,'1B']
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
  assert.deepEqual([...thrown].sort(),['changeup','curve','fastball','knuckle','slider','spinner','stall'])
})

test('only the two hardest levels keep pitches in the yard, and only off the heart of the plate',()=>{
  for(const level of levels){
    let over = 0, stays = 0
    for(let a=0;a<30;a++) for(let i=0;i<30;i++){
      const plan = callPitch(armFor(100+a*13,a%7,level,['x']),5001+a*977+i*31,{strikes:i%3,rage:0,rattled:false,pitch:i%6})
      const end = Math.abs(plan.aimX+plan.breakX)
      if(level<3) assert.ok(!plan.grounded,`${LEVELS[level]} is never grounded`)
      else assert.equal(!!plan.grounded,end>.18,`${LEVELS[level]} crossing ${end.toFixed(2)} from the middle`)
      if(plan.grounded) stays++; else over++
    }
    const share = over/(over+stays)
    if(level===3) assert.ok(share>.3 && share<.5,`All-Star: ${share.toFixed(2)}`)
    if(level===4) assert.ok(share>.18 && share<.36,`Legend: ${share.toFixed(2)}`)
    const honest = callPitch(armFor(100,0,level,['x']),5001,{strikes:0,rage:1,rattled:true,pitch:1})
    assert.ok(!honest.grounded,'the pitch after a brave dodge can always be hit out')
  }
})

test('a pitch that stays in the yard is just as hard to hit for a base, and its gaps are an out',()=>{
  for(const level of [3,4] as const) for(const aimX of [-.3,.22]){
    const plan = pitch(level,{aimX,grounded:true}), ct = contactTickFor(12,plan.speed), frame = swing(3001,plan,1,()=>true), plate = frame.plate!
    assert.ok(!hittable(frame) && hittable(swing(3001,pitch(level),1,()=>true)))
    const ticks = {base:0,gap:0}
    for(let t=ct-30;t<=ct+30;t++){
      const v = computeReleaseVisual(t-1,ct,plate)
      if(!v.inWindow) continue
      assert.ok(!v.isHomerGap)
      // Justin, 2026-12-30: the base bands must not grow into the room the diamonds leave.
      const open = computeReleaseVisual(t-1,ct,{...plate,grounded:false})
      assert.deepEqual([v.strip,v.targetBase,v.isDeadGap],[open.strip,open.targetBase,open.isHomerGap])
      if(!v.isDeadGap){ticks.base++;continue}
      ticks.gap++
      for(const power of [1,.6]) for(const seed of [3001,3038,3075,3260]){
        const {play} = swing(seed,plan,t,f=>!!f.play,power)
        assert.equal(play!.result,'miss',`${LEVELS[level]} ${v.releaseOffset.toFixed(1)}`)
        assert.equal(apply(fresh(),play!).outs,1)
      }
    }
    assert.ok(ticks.base>=36 && ticks.gap>=8,JSON.stringify(ticks))
  }
})

test('only All-Star and Legend heat runs on a quicker clock, and never at the batter',()=>{
  for(const level of [0,1,2] as const) for(const speed of [.75,1,1.35]) assert.equal(pitchRate(pitch(level,{speed})),PITCH_RATE)
  for(const level of [3,4] as const){
    assert.ok(pitchRate(pitch(level,{speed:.9}))<=.62,'off-speed stays off-speed')
    assert.equal(pitchRate(pitch(level,{speed:1.35,bean:true})),PITCH_RATE)
    assert.equal(pitchRate(pitch(level,{speed:1.35,aimX:-.6})),PITCH_RATE)
  }
  // Justin saw no fast pitches when the best heat still took a second and a half.
  assert.ok(pitchRate(pitch(4,{speed:1.22}))>=1.1 && pitchRate(pitch(3,{speed:1.22}))>=.8)
  assert.equal(pitchRate(undefined),PITCH_RATE)
})
