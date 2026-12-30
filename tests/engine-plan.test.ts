import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { PitchPlan, Swing } from '../src/contracts'
import { contactTickFor, createSimulation, dodgeWindow, initEngine, plateForWeight, powerAtTick, replay } from '../src/engine'
import { decideAiSwing } from '../src/aiBatter'
import { computeReleaseVisual, releaseTickFor } from '../src/laneTiming'
import { decide } from '../src/defense'
import { apply, fresh, resolve } from '../src/rules'

await initEngine()
const decisions = {decide,resolve}
const plan:PitchPlan = {level:2,stuff:'fastball',aimX:0,breakX:0,speed:1}
const base:Swing = {seed:2001,weight:12,plan,holdTick:0,releaseTick:null}

// A delivery from the player makes the batter a visitor.
const visitor = {weight:12 as const,speed:1,aimX:0,spin:0}
test('house pitches retain complete frames from 3a8ad8a, including player deliveries',()=>{
  const hash = createHash('sha256')
  const cases:Swing[] = [
    {seed:1001,weight:8,shift:'left',holdTick:107,powerTick:107,releaseTick:150},
    {seed:1002,weight:16,shift:'right',holdTick:124,powerTick:124,releaseTick:203},
    {seed:1005,holdTick:0,releaseTick:null,bailTick:135},
    {seed:2097,holdTick:0,releaseTick:180,pitch:{weight:12,aimX:0,spin:0,speed:1},power:1},
    {seed:1000,holdTick:0,releaseTick:180},
  ]
  for(const input of cases){
    const sim = createSimulation(input.seed,decisions,input)
    try {
      hash.update(JSON.stringify(sim.frame))
      while(!sim.frame.play) hash.update(JSON.stringify(sim.step(input)))
    } finally { sim.dispose() }
  }
  assert.equal(hash.digest('hex'),'87f911c532ed22f334cfbea3cf1585daf18bc2b533f9d1aff3a5deb471bc4d3f')
})

test('showcase seeds ignore a plan even when supplied on tick one',()=>{
  const input = {...base,seed:1000,releaseTick:180}
  assert.deepEqual(replay(input,decisions),replay({...input,plan:undefined},decisions))
})

test('every delivery crosses the arrows once and comes home on the weight-adjusted line',()=>{
  for(const stuff of ['fastball','changeup','curve','slider','stall','spinner','knuckle'] as const){
    const delivery = {...plan,stuff,aimX:-.2,breakX:.4,speed:1.24,...stuff==='knuckle' && {flutter:.2}}
    const input = {...base,weight:8 as const,plan:delivery}
    const sim = createSimulation(input.seed,decisions,input)
    try {
      const f = sim.frame, ct = Math.round(180/(1.07*delivery.speed))
      assert.equal(f.contactTick,ct)
      assert.deepEqual(f.plan,delivery)
      assert.equal(f.ball.x,delivery.aimX)
      const velocities:number[] = []
      let drift = 0
      while(f.tick<ct){
        const prev = f.ball
        sim.step(input)
        assert.ok(f.ball.z>prev.z && f.ball.z-prev.z<.2)
        velocities.push(f.ball.z-prev.z)
        const line = -.2+.4*(1+f.ball.z/14)
        drift = Math.max(drift,Math.abs(f.ball.x-line))
        if(stuff==='knuckle' && f.tick>=ct-30) assert.ok(Math.abs(f.ball.x-line)<1e-10,'the wobble is over before the plate')
        assert.equal(f.ball.z>=14*(115/180-1),f.tick>=f.arrowTick!)
        if(f.tick>=ct-30) assert.ok(Math.abs(f.ball.z-14*(f.tick/ct-1))<1e-10)
        if(f.tick===Math.floor(ct*.6)){
          if(stuff==='slider') assert.equal(f.ball.x,-.2)
          if(stuff==='curve') assert.ok(f.ball.x>0)
        }
      }
      assert.equal(f.ball.z,0)
      assert.equal(f.ball.x,.2)
      if(stuff==='changeup') assert.ok(velocities[0]>1.25*14/ct && Math.min(...velocities)<14/ct)
      else if(stuff==='stall') assert.ok(Math.min(...velocities)<.1*14/ct)
      else if(stuff==='spinner'){
        assert.ok(velocities[0]<.55*14/ct,'it slips off the hand')
        assert.ok(Math.max(...velocities)>1.3*14/ct,'then it bites')
        assert.ok(velocities.indexOf(Math.max(...velocities))>ct*.5)
      }else if(stuff==='knuckle') assert.ok(drift>.08 && drift<.25,`it wanders ${drift.toFixed(2)} m`)
      else assert.ok(Math.max(...velocities)-Math.min(...velocities)<1e-10)
    } finally { sim.dispose() }
  }
})

test('shifted plate predicts both edges, all targets and quality at the actual release tick',()=>{
  for(const [aimX,speed] of [[-.4,.75],[.6,1.35]]){
    const input = {...base,plan:{...plan,aimX,speed},power:1}
    for(const aim of [-26,-23,-18,-9,0,9,18,23,25]){
      const sim = createSimulation(input.seed,decisions,input)
      try {
        const f = sim.frame, ct = f.contactTick!, plate = f.plate!
        assert.equal(plate.scale,speed>1?1:1.2) // Heat never narrows the player's bands.
        assert.equal(plate.shift,aimX>0?2.5:-2.5)
        const releaseTick = releaseTickFor(ct,aim,plate)
        const v = computeReleaseVisual(releaseTick-1,ct,plate,f.arrowTick)
        const swing = {...input,releaseTick}
        while(f.tick<releaseTick && !f.play) sim.step(swing)
        const contact = f.events.find(e=>e.kind==='contact')
        assert.equal(!!contact,v.inWindow)
        assert.equal(v.inWindow,Math.abs(aim)<=24)
        if(!contact) continue
        assert.equal(v.isHomerGap,Math.abs(aim)===9)
        assert.equal(contact.cleanExit===true,v.isHomerGap)
        if(Math.abs(aim)<=18) assert.ok(contact.quality!>.92)
        if(!v.isHomerGap && Math.abs(aim)<=18) {
          const yaw = Math.atan2(f.ballVel!.x,-f.ballVel!.z)
          assert.ok(Math.abs(yaw-(2-v.targetBase!)*Math.PI/4)<.12)
        }
      } finally { sim.dispose() }
    }
  }
})

test('locks follow the moving arrows and lose carry when mistimed',()=>{
  const input = {...base,plan:{...plan,stuff:'stall' as const},releaseTick:162}
  const speeds:number[] = []
  for(const delta of [0,24]){
    const sim = createSimulation(input.seed,decisions,input)
    try {
      const f = sim.frame, arrow = f.arrowTick!
      assert.notEqual(arrow,115)
      assert.equal(computeReleaseVisual(arrow,180,f.plate,arrow).arrowDelta,0)
      const swing = {...input,powerTick:arrow+delta}
      while(f.tick<input.releaseTick) sim.step(swing)
      assert.equal(f.powerLocked,powerAtTick(arrow+delta,180,arrow))
      speeds.push(Math.hypot(f.ballVel!.x,f.ballVel!.z))
    } finally { sim.dispose() }
  }
  assert.ok(speeds[1]<.95*speeds[0],speeds.join(' '))
})

test('the pocket is reachable against a curve but a lazy read misses farther than on a straight ball',()=>{
  const deviation = (breakX:number,late:number)=>{
    const input = {...base,plan:{...plan,stuff:'curve' as const,aimX:-breakX,breakX},releaseTick:162+late,power:1,pitch:visitor}
    const sim = createSimulation(input.seed,decisions,input)
    try {
      const f = sim.frame
      while(f.tick<input.releaseTick) sim.step(input)
      const v = f.ballVel!
      // Signed distance of the launch line from the center of third.
      return Math.abs((f.ball.x+12)*v.z-(f.ball.z+12)*v.x)/Math.hypot(v.x,v.z)
    } finally { sim.dispose() }
  }
  assert.ok(deviation(.42,0)<.6)
  assert.ok(deviation(.42,2)>deviation(0,2))
  assert.ok(deviation(.42,2)>2)
})

test('a fly off the diamond must descend within reach before it counts as a catch',()=>{
  for(const seed of [2001,2003]){
    const input:Swing = {...base,seed,shift:'left',releaseTick:187,power:1,pitch:visitor}
    const sim = createSimulation(seed,decisions,input)
    try {
      const f = sim.frame
      let peak = 0
      const events = []
      while(!f.play){
        sim.step(input)
        peak = Math.max(peak,f.ball.y)
        events.push(...f.events)
      }
      assert.ok(peak>3 && f.popup)
      assert.equal(f.base,undefined)
      assert.equal(events.find(e=>e.kind==='popup')?.tick,187)
      assert.equal(f.play.result,'miss')
      if(seed===2001){
        assert.ok(f.play.caught)
        assert.equal(events.find(e=>e.kind==='catch')?.tick,f.tick)
        assert.ok(Math.hypot(f.fielder.x-f.ball.x,f.fielder.z-f.ball.z)<=.72)
      } else {
        assert.ok(!f.play.caught && !events.some(e=>e.kind==='catch'))
        assert.ok(f.ball.y<.42)
      }
    } finally { sim.dispose() }
  }
})

test('inside bails reward both boundaries, penalize flinching and kill on a late dodge',()=>{
  for(const bean of [false,true]){
    const {from,to} = dodgeWindow(bean)
    for(const lead of [from+1,from,to,to-1,0]){
      const input = {...base,holdTick:Infinity,plan:{...plan,aimX:bean?0:-.61,bean},bailTick:180-lead}
      const sim = createSimulation(input.seed,decisions,input)
      try {
        const f = sim.frame, events = []
        assert.ok(f.inside)
        while(!f.play) events.push(...sim.step(input).events)
        assert.ok(f.ball.x<=-.6)
        if(lead<to){
          assert.equal(f.play.result,'death')
          assert.equal(f.dodge,undefined)
        } else {
          const brave = lead<=from
          assert.equal(f.play.result,'taken')
          assert.equal(!!f.play.dodged,brave)
          assert.deepEqual(f.dodge,{tick:input.bailTick,quality:brave?'brave':'early'})
          assert.deepEqual(events.filter(e=>e.kind==='dodge').map(e=>e.quality),[Number(brave)])
          assert.equal(apply(fresh(),f.play).strikes,brave?0:1)
        }
      } finally { sim.dispose() }
    }
  }
})

test('only fast square comebacks hit the pitcher, carom and stay live on either side',()=>{
  const pitch = {weight:12 as const,speed:1,aimX:0,spin:0}
  const ai = {...decideAiSwing(pitch,2002,fresh(),4),releaseTick:180,power:1,bailTick:undefined}
  for(const [input,fatal] of [
    [{...base,releaseTick:180,power:1,pitch},true],
    [{...base,releaseTick:180,power:.95,pitch},false],
    [{...base,releaseTick:180,power:.9,pitch},undefined],
    [{...base,releaseTick:182,power:1,pitch},undefined],
    [ai,true],
  ] as const){
    const sim = createSimulation(input.seed,decisions)
    try {
      const f = sim.frame
      let hits = 0
      while(!f.play){
        const v = f.ballVel!
        sim.step(input)
        if(f.events.some(e=>e.kind==='pitcherHit')){
          hits++
          assert.equal(f.pitcherDown?.tick,f.tick)
          assert.ok(Math.abs(f.ball.z+15.2)<.4 && f.ballVel!.z>v.z && f.ballVel!.y>0)
          assert.ok(!f.play)
        }
      }
      assert.equal(hits,Number(fatal!==undefined))
      assert.equal(f.pitcherDown?.fatal,fatal)
    } finally { sim.dispose() }
  }
})

test('AI levels improve reads of the same moving pitch and keep exhibition swings unchanged',()=>{
  const pitch = {weight:12 as const,speed:1.1,aimX:-.2,spin:.5}
  const inning = fresh()
  const legacy = decideAiSwing(pitch,2001,inning)
  assert.ok(!legacy.plan)
  assert.deepEqual(decideAiSwing(pitch,999,inning,4),decideAiSwing(pitch,999,inning))
  const results = []
  for(const level of [0,1,2,3,4] as const){
    let square = 0
    for(let seed=2001;seed<=2200;seed++){
      const input = decideAiSwing(pitch,seed,inning,level)
      assert.equal(input.plan?.level,level)
      if(!input.releaseTick) continue
      const v = computeReleaseVisual(input.releaseTick-1,contactTickFor(pitch.weight,pitch.speed),
        plateForWeight(input.plan!,pitch.weight))
      // Better bats go for the fence more often, so a read counts whether he wanted a rack or the gap.
      if(Math.abs(v.releaseOffset-Math.round(v.releaseOffset/9)*9)<1.5 && input.power!>.45) square++
    }
    results.push(square)
  }
  assert.ok(results[4]>results[2] && results[2]>results[0],JSON.stringify(results))
})
