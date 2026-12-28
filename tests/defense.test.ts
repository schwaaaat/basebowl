import test from 'node:test'
import assert from 'node:assert/strict'
import {BASES,center,rack,type Base,type Pickup,type Vec} from '../src/contracts'
import {THROW_SPEED,WINDUPS,bridges,decide,estimate,plan} from '../src/defense'
import {benchThrow} from '../src/balance'
import {initEngine,replay} from '../src/engine'
import {resolve} from '../src/rules'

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
  const tight=plan(at(1,ball,[7,10],calm.finishTick!))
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
