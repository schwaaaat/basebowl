import test from 'node:test'
import assert from 'node:assert/strict'
import { AIM_TICKS, RELAY_DRAW, type Frame, type Scout, type Level, type Pickup, type PitchDelivery, type Swing } from '../src/contracts'
import { createSimulation, initEngine } from '../src/engine'
import { decideAiSwing } from '../src/aiBatter'
import { decide } from '../src/defense'
import { fresh, resolve } from '../src/rules'
import { angleTo, createSpeedHunt, inTheWay, leaveView, openingAngle, SPEEDS, type Line } from '../src/throwCall'

import { throwFrames } from '../src/throwFrames'
import { approach, deck, runScale } from '../src/throwDeck'

await initEngine()
const turn = (a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
type Chance = {input:Swing,pick:Pickup,line?:Line,idle?:boolean}
/** Play one pitch. `look` stops at the pickup and tries lines across the pins, the way a player might. */
function visit(input:Swing,look=false){
  let pick:Pickup|undefined, line:Line|undefined, idle:boolean|undefined, thrown:{angle:number,from:{x:number,z:number}}|undefined
  const sim = createSimulation(input.seed,{decide:p=>{pick = structuredClone(p); return decide(p)},resolve})
  try {
    assert.equal(sim.scout!(),null,'nobody has the ball yet')
    let looked = false, asked = false, threw = false
    while(!sim.frame.play){
      const held = {...sim.frame.ball}
      sim.step(input)
      if(sim.frame.events.some(e=>e.kind==='return')){
        threw = true
        const v = sim.frame.ballVel!
        thrown = {angle:Math.atan2(v.x,v.z),from:{x:held.x,z:held.z}}
      }
      if(look && !looked && sim.frame.windup){
        looked = true
        const scout = sim.scout!()
        asked = !!scout
        if(scout){
          const view = leaveView(pick!), clears = (angle:number)=>SPEEDS.find(speed=>scout.left(angle,speed)===0)
          for(let i=0;i<=16 && !line;i++){
            const angle = view.middle+(i%2 ? 1 : -1)*Math.ceil(i/2)/8*(view.half+.1), speed = clears(angle)
            if(speed) line = {angle,speed}
          }
          idle = !!clears(openingAngle(view,pick!.ball,pick!.seed&1 ? 1 : -1))
          scout.dispose()
        }
      }
    }
    return {frame:structuredClone(sim.frame),pick,line,idle,asked,threw,thrown}
  } finally { sim.dispose() }
}
const chances:Chance[] = []
for(let i=0;chances.filter(c=>c.line).length<6 && i<140;i++){
  const roll = (n:number)=>{const x = Math.sin((i*31+n)*127.1)*43758.5453; return x-Math.floor(x)}
  const pitch:PitchDelivery = {aimX:(roll(1)-.5)*.5,spin:(roll(2)-.5)*1.2,speed:.85+.35*roll(3),weight:([8,12,16] as const)[i%3]}
  const input = decideAiSwing(pitch,5000+i*37,fresh(),(i%5) as Level), {pick,line,idle,asked} = visit(input,true)
  if(pick && asked) chances.push({input,pick,line,idle})
}
const real = chances.filter(c=>c.line)

test('a line that clears the pins on trial clears them in the game',()=>{
  assert.equal(real.length,6)
  for(const {input,pick,line} of real) for(const wait of [1,RELAY_DRAW]){
    const {frame} = visit({...input,relay:{tick:pick.tick+wait,...line!}})
    assert.equal(frame.play!.result,'out',`seed ${input.seed}, ${wait} ticks after the pickup`)
  }
})

test('the ball leaves from where the line starts and goes where the line points',()=>{
  for(const {input,pick} of chances){
    const view = leaveView(pick)
    for(const off of [-.4,0,.3]){
      const angle = view.middle+off, {thrown} = visit({...input,relay:{tick:pick.tick+1,angle,speed:60}})
      assert.ok(Math.abs(turn(thrown!.angle-angle))<1e-3,'no help, no nudge')
      assert.ok(Math.hypot(thrown!.from.x-pick.ball.x,thrown!.from.z-pick.ball.z)<1e-3)
    }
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
    const called = {...input,relay:{tick:pick.tick+1,...line!}}
    assert.deepEqual(visit(called).frame,visit(called).frame,'a replay throws the same ball')
  }
})

test('every pin is in view, and the line starts wide of all of them',()=>{
  for(const {pick} of chances){
    const view = leaveView(pick)
    assert.equal(view.pins.length,pick.standing.length)
    for(const {x,z} of view.pins){
      const off = turn(Math.atan2(x-pick.ball.x,z-pick.ball.z)-view.middle)
      assert.ok(Math.abs(off)<=view.half+1e-9)
      assert.ok(inTheWay(view,pick.ball,view.middle+off)>=1,'a line at a pin meets it')
    }
    for(const side of [1,-1] as const) assert.equal(inTheWay(view,pick.ball,openingAngle(view,pick.ball,side)),0)
  }
  // Watching the clock run out is not a play.
  assert.ok(chances.filter(c=>c.idle).length<=chances.length*.25)
})

test('the line runs under the finger, and a thumb below the player still steers it',()=>{
  const from = {x:3,z:-9}
  for(const middle of [0,1.1,-2.6]){
    const view = {middle,half:.4,near:3,pins:[]}
    const at = (ahead:number,right:number)=>angleTo(view,from,{x:from.x+ahead*Math.sin(middle)-right*Math.cos(middle),z:from.z+ahead*Math.cos(middle)+right*Math.sin(middle)})!
    // The right of the screen is the smaller angle.
    for(const [ahead,right] of [[4,1],[2,-1.5],[9,0]] as const) assert.ok(Math.abs(turn(at(ahead,right)-middle)+Math.atan2(right,ahead))<1e-9)
    let last = Infinity
    for(let right=-2;right<=2;right+=.1){
      const off = turn(at(-2,right)-middle)
      assert.ok(off<last && Math.abs(off)<Math.PI/2,'right is right, and never backwards')
      last = off
    }
    // Sliding a finger up through the player never makes the line jump.
    for(let ahead=-3;ahead<4;ahead+=.05) assert.ok(Math.abs(turn(at(ahead,.5)-at(ahead+.05,.5)))<.04)
  }
  // Pins all round him: the line goes exactly where it is pointed.
  const round = {middle:0,half:3,near:.6,pins:[]}
  assert.ok(Math.abs(angleTo(round,from,{x:from.x-1,z:from.z-1})!+Math.PI*.75)<1e-9)
  assert.equal(angleTo(round,from,{x:from.x+.1,z:from.z}),undefined)
})

test('a late call reserves the ball, trials start at commitment and a replay needs no live input',()=>{
  let wins=0
  for(const {input,pick} of chances){
    const tick=pick.tick+AIM_TICKS+RELAY_DRAW
    const call={...input,relay:{tick,angle:leaveView(pick).middle,speed:60}}
    const sim=createSimulation(input.seed,{decide,resolve})
    try{
      while(!sim.frame.play && sim.frame.tick<tick-RELAY_DRAW){
        sim.step(call)
        assert.ok(!sim.frame.events.some(e=>e.kind==='return'))
      }
      const sc=sim.scout!()
      if(!sc)continue
      const speed=SPEEDS.find(v=>sc.left(call.relay.angle,v)===0)
      sc.dispose()
      call.relay.speed=speed??60
      let release=0
      while(!sim.frame.play){
        sim.step(call)
        if(sim.frame.events.some(e=>e.kind==='return'))release=sim.frame.tick
      }
      assert.equal(release,tick)
      if(speed){wins++;assert.equal(sim.frame.play.result,'out')}
      assert.deepEqual(sim.frame,visit(call).frame)
    }finally{sim.dispose()}
  }
  assert.ok(wins>0)
})

test('the display follows every fraction of a slow tick without changing either physics pose',()=>{
  const {input,pick}=real[0]
  const sim=createSimulation(input.seed,{decide,resolve})
  try{
    while(sim.frame.tick<pick.tick)sim.step(input)
    const a=structuredClone(sim.frame),frames=throwFrames(sim.frame)
    sim.step(input)
    const b=structuredClone(sim.frame)
    frames.push(sim.frame)
    const stride=Math.hypot(b.runner.x-a.runner.x,b.runner.z-a.runner.z)
    assert.ok(stride>0)
    for(let i=1;i<=15;i++){
      const pose=frames.sample(a.tick+i/15)
      assert.ok(Math.abs(Math.hypot(pose.runner.x-a.runner.x,pose.runner.z-a.runner.z)-stride*i/15)<1e-9)
      assert.ok(pose.pins.every(pin=>Math.abs(Math.hypot(...Object.values(pin.rot))-1)<1e-6))
    }
    assert.deepEqual(sim.frame,b)
  }finally{sim.dispose()}
})

test('the speed worked out while lining up is tried first, and is the one thrown if the search is cut off',()=>{
  const tried:number[]=[];let open=0,clears=70
  const scout=():Scout=>{
    open++
    return {left:()=>1,doomed:()=>false,dispose(){open--},*roll(_,speed=60){
      tried.push(speed)
      for(let i=0;i<3;i++)yield
      return speed===clears?0:1
    }}
  }
  const hunt=createSpeedHunt(scout)
  const wait=(angle:number,tick:number,n=40)=>{for(let i=0;i<n;i++)hunt.aim(angle,tick,.017,0)}
  // A line on the move is not worth a look.
  for(let i=0;i<20;i++)hunt.aim(i*.05,1,.017,0)
  assert.equal(tried.length,0)
  assert.equal(hunt.release(.95,1),60,'nothing known yet')
  hunt.stop()
  wait(.4,2)
  assert.deepEqual(tried,[60,80,50,70])
  assert.equal(hunt.busy,false,'one answer will do for a while')
  tried.length=0
  assert.equal(hunt.release(.405,3),70)
  hunt.work(0)
  assert.deepEqual(tried,[70])
  hunt.stop()
  // The pins moved in between, and something else clears them now.
  wait(.4,2)
  clears=100;tried.length=0
  hunt.release(.4,3)
  let found
  while(hunt.busy)found=hunt.work(0)
  assert.equal(found?.speed,100)
  assert.equal(tried[0],70)
  wait(.4,9);wait(1.2,9)
  assert.equal(hunt.release(.4,9),60,'what was learned about another line is forgotten')
  hunt.stop()
  assert.equal(open,0,'every copy of the field is given back')
})

test('a rack said to fall by itself does, and any other is still there to throw at',()=>{
  let falls=0,stands=0
  for(let k=0;k<160;k++){
    const roll=(n:number)=>{const x=Math.sin((k*17+n)*91.7)*43758.5453;return x-Math.floor(x)}
    const pitch:PitchDelivery={aimX:(roll(1)-.5)*.5,spin:(roll(2)-.5)*1.2,speed:.85+.35*roll(3),weight:([8,12,16] as const)[k%3]}
    const input=decideAiSwing(pitch,7000+k*53,fresh(),k%2?undefined:2),sim=createSimulation(input.seed,{decide,resolve})
    try{
      while(!sim.frame.play && !sim.frame.windup)sim.step(input)
      const field=!sim.frame.play && sim.scout!()
      if(!field)continue
      const start=sim.frame.tick,doomed=field.doomed(RELAY_DRAW)
      field.dispose()
      const held={...input,relay:{tick:start+AIM_TICKS+RELAY_DRAW,angle:0}}
      while(!sim.frame.play && sim.frame.tick<start+RELAY_DRAW)sim.step(held)
      assert.equal(sim.frame.play?.result==='clear',doomed,`pitch ${k}`)
      doomed?falls++:stands++
    }finally{sim.dispose()}
  }
  assert.ok(falls && stands>=20,`${falls} fell, ${stands} stood`)
})

test('a distant runner is drawn closer, keeps an even pace and still arrives on time',()=>{
  for(const left of [1,3,8,30]){
    const f={tick:100,arrivalTick:100+left*24} as Frame,run=runScale({tick:100,arrivalTick:f.arrivalTick!})
    const bag=deck(1),from=(tick:number)=>{const {x,z}=approach({...f,tick},1,run);return Math.hypot(x-bag.x,z-bag.z)}
    assert.ok(from(100)<=7 && from(100)<=left+1e-9)
    if(left<=3)assert.ok(Math.abs(from(100)-left)<1e-9)
    const [a,b,c]=[0,1,2].map(i=>from(100+i*left*12)) as [number,number,number]
    assert.ok(Math.abs(a-b-(b-c))<1e-9 && c<1e-9)
  }
})
