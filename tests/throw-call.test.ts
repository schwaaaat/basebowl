import test from 'node:test'
import assert from 'node:assert/strict'
import { RELAY_DRAW, type Level, type Pickup, type PitchDelivery, type Swing } from '../src/contracts'
import { createSimulation, initEngine } from '../src/engine'
import { decideAiSwing } from '../src/aiBatter'
import { decide } from '../src/defense'
import { fresh, resolve } from '../src/rules'
import { angleOf, callThrow, leaveView, lineHalf, linesToTry, uOf, type Line } from '../src/throwCall'

// The gold line is a promise. Tap it in time and the runner is out.
await initEngine()
type Chance = {input:Swing,pick:Pickup,line?:Line}
function visit(input:Swing,look=false){
  let pick:Pickup|undefined, line:Line|undefined
  const sim = createSimulation(input.seed,{decide:p=>{pick = structuredClone(p); return decide(p)},resolve})
  try {
    assert.equal(sim.scout!(),null,'nobody has the ball yet')
    let looked = false, asked = false, threw = false
    while(!sim.frame.play){
      sim.step(input)
      threw ||= sim.frame.events.some(e=>e.kind==='return')
      if(look && !looked && sim.frame.windup){
        looked = true
        const scout = sim.scout!()
        asked = !!scout
        if(scout) for(const at of linesToTry(pick!)) if(!scout.left(at.angle,at.speed)){line = at; break}
      }
    }
    return {frame:structuredClone(sim.frame),pick,line,asked,threw}
  } finally { sim.dispose() }
}
const chances:Chance[] = []
for(let i=0;chances.filter(c=>c.line!==undefined).length<6 && i<140;i++){
  const roll = (n:number)=>{const x = Math.sin((i*31+n)*127.1)*43758.5453; return x-Math.floor(x)}
  const pitch:PitchDelivery = {aimX:(roll(1)-.5)*.5,spin:(roll(2)-.5)*1.2,speed:.85+.35*roll(3),weight:([8,12,16] as const)[i%3]}
  const input = decideAiSwing(pitch,5000+i*37,fresh(),(i%5) as Level), {pick,line} = visit(input,true)
  if(pick) chances.push({input,pick,line})
}
const real = chances.filter(c=>c.line!==undefined)

test('the gold line always gets the runner, however late it is tapped',()=>{
  assert.equal(real.length,6)
  for(const {input,pick,line} of real) for(const wait of [1,12,RELAY_DRAW]){
    const {frame} = visit({...input,relay:{tick:pick.tick+wait,...line!}})
    assert.equal(frame.play!.result,'out',`seed ${input.seed}, ${wait} ticks after the pickup`)
  }
})

test('no fielder ever throws without asking the player first',()=>{
  // Justin, 2026-12-30: "my fielders are still auto throwing". They were, on racks that were already going down.
  let throws = 0
  for(let k=0;k<70;k++){
    const roll = (n:number)=>{const x = Math.sin((k*17+n)*91.7)*43758.5453; return x-Math.floor(x)}
    const pitch:PitchDelivery = {aimX:(roll(1)-.5)*.5,spin:(roll(2)-.5)*1.2,speed:.85+.35*roll(3),weight:([8,12,16] as const)[k%3]}
    // Odd ones are Pitch mode, whose batters have no level.
    const {asked,threw} = visit(decideAiSwing(pitch,7000+k*53,fresh(),k%2 ? undefined : 2),true)
    if(threw){throws++;assert.ok(asked,`pitch ${k}`)}
  }
  assert.ok(throws>=12,`${throws} throws`)
})

test('looking for a throw changes nothing, and neither does calling one too late',()=>{
  for(const {input,pick,line} of real.slice(0,3)){
    const quiet = visit(input).frame
    assert.deepEqual(visit(input,true).frame,quiet)
    assert.deepEqual(visit({...input,relay:{tick:pick.tick+90,...line!}}).frame,quiet)
    const called = {...input,relay:{tick:pick.tick+9,...line!}}
    assert.deepEqual(visit(called).frame,visit(called).frame,'a replay throws the same ball')
  }
})

test('the picture and the field agree about where a tap points',()=>{
  for(const {pick} of chances){
    const leave = leaveView(pick)
    for(const u of [0,.2,.5,.83,1]) assert.ok(Math.abs(uOf(leave,angleOf(leave,u))-u)<1e-9)
    for(const pin of leave.pins) assert.ok(pin.u>.02 && pin.u<.98,`a pin at ${pin.u.toFixed(2)}`)
    for(const pin of pick.standing){
      const u = uOf(leave,Math.atan2(pin.pos.x-pick.ball.x,pin.pos.z-pick.ball.z))
      assert.ok(leave.pins.some(p=>Math.abs(p.u-u)<1e-9))
    }
  }
  for(const {pick,line} of real) for(const level of [0,2,4] as const){
    const leave = leaveView(pick), at = uOf(leave,line!.angle), half = lineHalf(level)
    assert.ok(at>0 && at<1,`the line is in the picture, at ${at.toFixed(2)}`)
    assert.deepEqual(callThrow(leave,at+half*.95,line!,level),{...line!,locked:true})
    const wide = callThrow(leave,at>.5?at-half*1.5:at+half*1.5,line!,level)
    assert.ok(!wide.locked && Math.abs(wide.angle-line!.angle)>.01)
    const blind = callThrow(leave,at,undefined,level)
    assert.ok(!blind.locked && Math.abs(uOf(leave,blind.angle)-at)<1e-9,'with no gold it goes where he points')
  }
})
