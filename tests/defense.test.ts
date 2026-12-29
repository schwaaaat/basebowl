import test from 'node:test'
import assert from 'node:assert/strict'
import {BASES,center,rack,type Base,type Pickup,type Pin,type Vec} from '../src/contracts'
import {chooseShift,LIVE_THROW_SPEED,LIVE_WINDUPS,THROW_SPEED,WINDUPS,bridges,decide,estimate,plan} from '../src/defense'
import {benchThrow} from '../src/balance'
import {arrowTickFor,contactTickFor,initEngine,replay,weightForSeed} from '../src/engine'
import {fresh,resolve} from '../src/rules'

await initEngine()

const leave=(base:Base,...ids:number[])=>rack(base).filter(p=>ids.includes(p.id))
/** Ball `distance` from the rack centre, `degrees` round from the home side. */
const around=(base:Base,degrees:number,distance:number):Vec=>{
  const c=center(base), l=Math.hypot(c.x,c.z), a=degrees*Math.PI/180
  const hx=-c.x/l, hz=-c.z/l
  return {x:c.x+distance*(hx*Math.cos(a)-hz*Math.sin(a)),y:.39,z:c.z+distance*(hx*Math.sin(a)+hz*Math.cos(a))}
}
const at=(base:Base,ball:Vec,ids:number[],arrivalTick=1200):Pickup=>({tick:400,ball,standing:leave(base,...ids),arrivalTick,base,seed:1})
/** Closest the thrown line passes to a pin. */
const miss=(s:Pickup,id:number)=>{
  const v=decide(s).velocity, p=s.standing.find(q=>q.id===id)!.pos
  return Math.abs((p.x-s.ball.x)*v.z-(p.z-s.ball.z)*v.x)/THROW_SPEED
}

test('every throw is a legal, flat, repeatable command at the agreed speed',()=>{
  for(const base of BASES) for(const degrees of [0,60,90,135,180,270]) for(const ids of [[10],[7,10],[3,10],[1,2,3,4,5,6,7,8,9,10]]){
    const s=at(base,around(base,degrees,7),ids), copy=structuredClone(s), t=decide(s)
    assert.ok(Number.isInteger(t.releaseTick)&&t.releaseTick>=s.tick+WINDUPS.at(-1)!)
    assert.equal(t.velocity.y,0)
    assert.ok(Math.abs(Math.hypot(t.velocity.x,t.velocity.z)-THROW_SPEED)<1e-9)
    assert.deepEqual(decide(s),t)
    assert.deepEqual(s,copy)
  }
})
test('a single pin is aimed at from any side of any rack',()=>{
  for(const base of BASES) for(let degrees=0;degrees<360;degrees+=45)
    assert.ok(miss(at(base,around(base,degrees,9),[6]),6)<.3,`${base} ${degrees}`)
})
test('7-10 has a line through both pins from the side but not from behind',()=>{
  for(const base of BASES){
    const side=at(base,around(base,90,8),[7,10]), rear=at(base,around(base,180,8),[7,10])
    assert.ok(miss(side,7)<.58&&miss(side,10)<.58)
    assert.equal(plan(side).expected,2)
    assert.equal(plan(rear).expected,1)
  }
})
test('the committed line itself covers the leave, not just its near misses',()=>{
  for(const degrees of [0,90,180]) for(const ids of [[3,10],[7,10],[10]]) for(const distance of [4,11]){
    const t=plan(at(1,around(1,degrees,distance),ids))
    if(t.releaseTick===400+WINDUPS[0]) assert.equal(t.expected,t.targets,`${ids} ${degrees} ${distance}`)
  }
})
test('a hurried fielder releases sooner, and a hopeless one still throws',()=>{
  const ball=around(1,90,8)
  const calm=plan(at(1,ball,[7,10]))
  assert.equal(calm.releaseTick,400+WINDUPS[0])
  // A few ticks short, so no other line at the calm windup can make it either.
  const tight=plan(at(1,ball,[7,10],calm.finishTick!-6))
  assert.ok(tight.releaseTick<calm.releaseTick)
  assert.ok(tight.finishTick!<calm.finishTick!)
  const late=decide(at(1,ball,[7,10],401))
  assert.equal(late.releaseTick,400+WINDUPS.at(-1)!)
})
test('fallen pins are ignored and pins in other racks are only obstacles',()=>{
  const s=at(2,around(2,90,6),[4])
  const extra=[...s.standing,{...leave(2,7)[0],down:true},...leave(1,1)]
  assert.equal(plan({...s,standing:extra}).targets,1)
  assert.ok(miss({...s,standing:extra},4)<.58)
})
test('awkward pickups still give a finite command',()=>{
  const pin=leave(3,5)[0].pos
  for(const s of [at(3,around(3,20,5),[]),at(3,center(3),[]),at(3,pin,[5]),at(3,{...pin,x:pin.x+.1},[5,9])]){
    const {velocity:v}=decide(s)
    assert.ok(Math.abs(Math.hypot(v.x,v.y,v.z)-THROW_SPEED)<1e-9)
  }
})
test('in the solver, a 7-10 falls to a side pickup and survives one from behind',()=>{
  for(const [degrees,falls] of [[90,true],[180,false]] as const) for(const distance of [4,8]){
    const s=at(2,around(2,degrees,distance),[7,10])
    assert.equal(benchThrow(s.ball,s.standing,decide(s).velocity,360).clearTick!==undefined,falls,`${degrees} ${distance}`)
  }
})
// Exclude off-target short holds and offensive clears from the spare denominator.
test('the fielder makes a partial triple a gamble in the live engine',()=>{
  let outs=0, races=0
  for(const charge of [72,100,150]) for(const releaseTick of [161,162,163]) for(let seed=101;seed<=108;seed++){
    const {play}=replay({seed,holdTick:releaseTick-charge,releaseTick},{decide,resolve})
    if(play.result==='out') outs++
    if(play.result==='out'||play.result==='safe') races++
  }
  assert.ok(races>=40 && outs/races>=.3 && outs/races<=.75,`${outs} of ${races} returns`)
})
test('planning a nine-pin leave is far inside one frame',()=>{
  let worst=0
  for(let out=1;out<=10;out++) for(const [degrees,distance] of [[0,1.6],[70,3],[180,9]]){
    const s=at(2,around(2,degrees,distance),[1,2,3,4,5,6,7,8,9,10].filter(id=>id!==out))
    // Best of three, so a busy test machine is not mistaken for a slow planner.
    worst=Math.max(worst,Math.min(...[0,1,2].map(()=>{const t=performance.now();plan(s);return performance.now()-t})))
  }
  assert.ok(worst<5,`${worst.toFixed(2)} ms`)
})
test('bridge lines reach both pins of a split, and the planner takes one or better',()=>{
  // The first four need one pin carried into the other. The 7-10 from the side is the straight case.
  for(const [ids,degrees] of [[[6,10],0],[[2,7],150],[[5,7],120],[[4,10],60],[[7,10],90]] as const) for(const distance of [5,9]){
    const s=at(2,around(2,degrees,distance),[...ids]), up=s.standing
    const covers=(angle:number)=>estimate(s.ball,{x:Math.sin(angle),z:Math.cos(angle)},up).length===2
    const lines=bridges(s.ball,up)
    assert.ok(lines.some(covers),`${ids} at ${degrees}, ${distance} m`)
    assert.equal(plan(s).expected,2,`${ids} at ${degrees}, ${distance} m`)
  }
  assert.deepEqual(bridges({x:0,z:0},leave(2,5)),[])
})
test('only pins beside the ball are expected to have slid by release',()=>{
  const pin=leave(2,5)[0], reaches=(ahead:number)=>{
    // The line passes .58 m to one side of the pin: a touch if it stays put.
    const ball={x:pin.pos.x+.58,z:pin.pos.z+ahead}
    return estimate(ball,{x:0,z:-1},[pin]).length===1
  }
  assert.equal(reaches(6),true)
  assert.equal(reaches(.3),false)
})
const lying=(base:Base,id:number,pos:Vec,quarter:'x'|'z'='z'):Pin=>
  ({base,id,pos:{...pos,y:.235},rot:{x:quarter==='z'?Math.SQRT1_2:0,y:0,z:quarter==='x'?Math.SQRT1_2:0,w:Math.SQRT1_2},down:true})

test('a moving pin is led, and led further the longer it has to slide',()=>{
  const ball={x:0,y:.39,z:-16}, pin={...leave(2,5)[0],pos:{x:0,y:.56,z:-24}}
  const state=(vel?:Vec):Pickup=>({tick:0,ball,standing:[{...pin,vel}],arrivalTick:900,base:2,seed:1})
  // Where the line crosses the pin's row.
  const cross=(s:Pickup)=>{const {velocity:v}=decide(s);return ball.x+v.x/v.z*(pin.pos.z-ball.z)}
  const rest=cross(state({x:0,y:0,z:0}))
  assert.ok(Math.abs(rest)<.25,`${rest}`)
  const right=cross(state({x:1.5,y:0,z:0}))-rest, left=cross(state({x:-1.5,y:0,z:0}))-rest
  // 1.5 m/s for a 30 tick windup and a third of a second of travel, slowing on the way.
  assert.ok(right>.3&&right<.9,`${right}`)
  assert.ok(Math.abs(right+left)<.05)
  const touches=(x:number,wait:number)=>estimate({x,z:-16},{x:0,z:-1},[{...pin,vel:{x:1.5,y:0,z:0}}],[],wait).length
  assert.deepEqual([touches(-.2,0),touches(-.2,.5)],[1,0])
})
test('known velocity replaces the guess that pins beside the ball are sliding',()=>{
  const pin=leave(2,5)[0], ball={x:pin.pos.x+.58,z:pin.pos.z+.3}, ahead={x:0,z:-1}
  assert.equal(estimate(ball,ahead,[pin]).length,0)
  assert.equal(estimate(ball,ahead,[{...pin,vel:{x:0,y:0,z:0}}]).length,1)
})
test('a fallen pin in the way turns the ball, and the planner allows for it',()=>{
  const ball={x:0,y:.39,z:-16}, target={...leave(2,5)[0],pos:{x:0,y:.56,z:-26}}
  // Lying lengthways to the throw, a little off centre and well short of the target.
  const block=lying(2,1,{x:.4,y:0,z:-17.5})
  const state:Pickup={tick:0,ball,standing:[target],arrivalTick:900,base:2,seed:1}
  const straight={x:0,z:-1}
  assert.equal(estimate(ball,straight,[target]).length,1)
  assert.equal(estimate(ball,straight,[target],[block]).length,0)
  const clear=decide(state).velocity, round=decide({...state,fallen:[block]}).velocity
  assert.ok(Math.abs(round.x-clear.x)>.3,`${round.x} against ${clear.x}`)
  const speed=Math.hypot(round.x,round.z)
  assert.equal(estimate(ball,{x:round.x/speed,z:round.z/speed},[target],[block]).length,1)
})
test('fallen pins off the line change nothing, and are never counted as targets',()=>{
  const s=at(2,around(2,0,8),[5]), far=lying(2,7,{...around(2,180,6)})
  assert.deepEqual(plan({...s,fallen:[far]}),plan(s))
  assert.deepEqual(plan({...s,fallen:[]}),plan(s))
  assert.equal(plan({...s,fallen:[far]}).targets,1)
  assert.equal(plan({...s,standing:[],fallen:[far]}).expected,0)
})
test('planning stays fast, repeatable and pure with moving and fallen pins',()=>{
  let worst=0
  for(let standing=1;standing<=9;standing++) for(const [degrees,distance] of [[0,1.2],[80,2.5],[180,9]]){
    const pins=rack(2).map((pin,i)=>({...pin,vel:{x:Math.sin(i),y:0,z:Math.cos(i)}}))
    // No time to win, so every windup is examined.
    const s:Pickup={tick:0,ball:around(2,degrees,distance),standing:pins.slice(0,standing),
      fallen:pins.slice(standing).map(p=>({...p,...lying(2,p.id,p.pos,p.id%2?'x':'z')})),arrivalTick:15,base:2,seed:1}
    const copy=structuredClone(s), first=plan(s)
    assert.deepEqual(plan(s),first)
    assert.deepEqual(s,copy)
    assert.ok(Math.abs(Math.hypot(first.velocity.x,first.velocity.z)-THROW_SPEED)<1e-9)
    worst=Math.max(worst,Math.min(...[0,1,2].map(()=>{const t=performance.now();plan(s);return performance.now()-t})))
  }
  assert.ok(worst<5,`${worst.toFixed(2)} ms`)
})
const hits=(...bases:(Base|undefined)[])=>bases.map(base=>({result:base?'safe' as const:'foul' as const,base}))
test('the fielder shades toward the last base hit to, safe or out',()=>{
  const inning=fresh()
  assert.deepEqual([[],hits(1),hits(2),hits(3)].map(h=>chooseShift(h,inning)),['center','right','center','left'])
  assert.deepEqual([hits(1,1),hits(3,3),hits(2,1),hits(2,3),hits(1,2)].map(h=>chooseShift(h,inning)),['right','left','right','left','center'])
  for(const result of ['safe','out','clear'] as const) assert.equal(chooseShift([{result,base:3}],inning),'left')
})
test('pitches that never reach a rack do not move the fielder',()=>{
  assert.equal(chooseShift([...hits(1),...hits(undefined,undefined)],fresh()),'right')
  assert.equal(chooseShift([{result:'homer'},{result:'whiff'},{result:'miss'}],fresh()),'center')
})
test('going back and forth between first and third stops the chase until a base repeats',()=>{
  assert.equal(chooseShift(hits(1,3),fresh()),'center')
  assert.equal(chooseShift([...hits(1),...hits(undefined),...hits(3,1)],fresh()),'center')
  assert.equal(chooseShift(hits(3,1,1),fresh()),'right')
})
test('two outs with a runner on third guards first, unless a side is being chased',()=>{
  const danger={...fresh(),outs:2,bases:[null,null,4]}
  assert.deepEqual([[],hits(2),hits(1),hits(3)].map(h=>chooseShift(h,danger)),['right','right','right','left'])
  assert.equal(chooseShift([],{...danger,outs:1}),'center')
  assert.equal(chooseShift([],{...danger,bases:[4,5,null]}),'center')
})
test('choosing a shift changes nothing it is given',()=>{
  const history=Object.freeze(hits(1,3,2)), inning=Object.freeze(fresh())
  assert.equal(chooseShift(history,inning),chooseShift(history,inning))
})
test('pickups from the shaded and deep positions still get a full-speed throw in time',()=>{
  // Where the ball lies when the fielder comes across from a side, or up from behind.
  let worst=0
  for(const base of [1,2,3] as const) for(const degrees of [90,120,-90,-120,180]) for(const distance of [1.6,4,9]){
    const s=at(base,around(base,degrees,distance),[4,6,7,8,9,10]), t=plan(s)
    assert.ok(Math.abs(Math.hypot(t.velocity.x,t.velocity.z)-THROW_SPEED)<1e-9)
    assert.ok(t.releaseTick>=s.tick+WINDUPS.at(-1)!&&t.releaseTick<=s.tick+WINDUPS[0])
    worst=Math.max(worst,Math.min(...[0,1,2].map(()=>{const a=performance.now();plan(s);return performance.now()-a})))
  }
  assert.ok(worst<5,`${worst.toFixed(2)} ms`)
})
test('live seeds use human throw speed, longer windups and repeatable aim variance',()=>{
  const base=at(2,around(2,60,7),[4,7,10]), angles=new Set<number>()
  for(const seed of [1001,1002,1003,1004,1005]){
    const s={...base,seed}, copy=structuredClone(s), t=decide(s), p=plan(s)
    assert.ok(Math.abs(Math.hypot(t.velocity.x,t.velocity.z)-LIVE_THROW_SPEED)<1e-9)
    assert.ok(Math.abs(Math.hypot(p.velocity.x,p.velocity.z)-LIVE_THROW_SPEED)<1e-9)
    assert.equal(t.velocity.y,0)
    assert.ok(t.releaseTick>=s.tick+LIVE_WINDUPS.at(-1)!&&t.releaseTick<=s.tick+LIVE_WINDUPS[0])
    assert.deepEqual(decide(s),t)
    assert.deepEqual(s,copy)
    angles.add(Math.round(Math.atan2(t.velocity.x,t.velocity.z)*1000))
  }
  assert.ok(angles.size>=4,'different live seeds vary human release aim')
})
test('live fielders convert spares at a fair human rate instead of locking down every partial hit',()=>{
  let outs=0, races=0
  for(let seed=1001;seed<=1030;seed++){
    if(seed%5===0) continue
    const ct=contactTickFor(weightForSeed(seed)), atTick=arrowTickFor(ct)
    for(const off of [-18,0,18]){
      const {play}=replay({seed,holdTick:0,powerTick:atTick,releaseTick:ct+off+2},{decide,resolve})
      if(play.result==='out') outs++
      if(play.result==='out'||play.result==='safe') races++
    }
  }
  assert.ok(races>=35 && outs/races>=.2 && outs/races<=.58,`${outs} of ${races} live spare races`)
})
