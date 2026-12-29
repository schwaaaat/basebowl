import test from 'node:test'
import assert from 'node:assert/strict'
import {BALL_RADIUS,FENCE,HZ,type BallWeight,type FanHit,type Vec} from '../src/contracts'
import {allBleacherSeats,bleacherSeat,BLEACHER_SEAT_COUNT,BLEACHER_TIERS,FAN_HEAD_RADIUS,SEATS_PER_TIER,
  simulateBleacherPachinko,stepBleacherPachinko,type PachinkoState} from '../src/bleachers'
import {decide} from '../src/defense'
import {createSimulation,initEngine} from '../src/engine'
import {resolve} from '../src/rules'

const WEIGHTS:BallWeight[]=[8,12,16]
type Shot={pos:Vec,vel:Vec}
/** A ball crossing the fence at a bearing from dead center. */
const shot=(bearing:number,y:number,speed:number,rise:number):Shot=>({
  pos:{x:Math.sin(bearing)*FENCE,y,z:-Math.cos(bearing)*FENCE},
  vel:{x:Math.sin(bearing)*speed,y:rise,z:-Math.cos(bearing)*speed},
})
/** 3..14 m up and 18..36 m/s, falling or climbing, over the whole arc. */
const FAST=Array.from({length:120},(_,i)=>shot(((i*37%61)/30-1)*.8,3+i*7%12,18+i*13%19,-8+i*11%15))
const mean=(v:number[])=>v.reduce((a,b)=>a+b,0)/v.length
const seats=(hits:FanHit[])=>hits.map(h=>h.seat)

test('seats match the art lattice',()=>{
  assert.deepEqual([BLEACHER_TIERS,SEATS_PER_TIER,BLEACHER_SEAT_COUNT],[5,224,1120])
  assert.equal(allBleacherSeats().length,1120)
  for(const s of allBleacherSeats()){
    const inTier=s.seat%224, section=Math.floor(inTier/28), radius=39.8+s.tier*2.5+s.seat%2
    const theta=Math.PI-.88+section*.22+.022+Math.floor(inTier%28/2)*.0135
    assert.deepEqual([s.tier,s.section,s.radius,s.theta],[Math.floor(s.seat/224),101+section,radius,theta])
    assert.deepEqual(s.headPos,{x:Math.sin(theta)*radius,y:2.20+s.tier*1.25+.49,z:Math.cos(theta)*radius})
    assert.ok(s.radius>FENCE&&s.radius<52.8&&s.pos.z<0)
  }
  assert.deepEqual([bleacherSeat(0).section,bleacherSeat(1119).section,bleacherSeat(1119).radius],[101,108,50.8])
  assert.equal(new Set(allBleacherSeats().map(s=>`${s.pos.x},${s.pos.z}`)).size,1120)
})

/** Height above the concrete or the grass. */
const aloft=({x,y,z}:Vec)=>{
  const r=Math.hypot(x,z)
  return y-BALL_RADIUS-(r<39.2?0:1.9+Math.min(4,Math.floor((r-39.2)/2.5))*1.25)
}

test('fast homers reliably cascade on a full house and always settle',()=>{
  for(const weight of WEIGHTS){
    const counts=FAST.map((s,i)=>{
      const {hits,state}=simulateBleacherPachinko(s.pos,s.vel,weight,i+1)
      assert.equal(new Set(seats(hits)).size,hits.length)
      hits.forEach((h,n)=>{
        const seat=bleacherSeat(h.seat)
        assert.deepEqual([h.combo,h.tier,h.section,h.pos],[n+1,seat.tier,seat.section,seat.headPos])
        assert.ok(n===0||h.tick-hits[n-1].tick>=5)
      })
      assert.ok(Object.values({...state.pos,vx:state.vel.x,vy:state.vel.y,vz:state.vel.z}).every(Number.isFinite))
      return hits.length
    })
    const average=mean(counts)
    assert.ok(average>=2.5&&average<=8,`${weight} lb averages ${average}`)
    assert.ok(counts.filter(n=>n>=2).length>=counts.length*.95,`${weight} lb leaves too many quiet homers`)
    assert.ok(Math.max(...counts)<=16,`${weight} lb runs away`)
    // The engine stops coasting a homer at 600 ticks. Only the odd moonshot may still be in the air.
    const hanging=FAST.filter((s,i)=>aloft(simulateBleacherPachinko(s.pos,s.vel,weight,i+1,[],600).state.pos)>.3)
    assert.ok(hanging.length<=FAST.length*.1,`${weight} lb freezes ${hanging.length} in mid-air`)
    const long=simulateBleacherPachinko(FAST[0].pos,FAST[0].vel,weight,1,[],60*HZ)
    assert.ok(long.hits.at(-1)!.tick<10*HZ&&Math.hypot(long.state.vel.x,long.state.vel.y,long.state.vel.z)<.5)
  }
})

test('homers from the real engine, which arrive slow and steep, all cascade too',async()=>{
  await initEngine()
  const shots:Shot[]=[]
  for(let seed=1;seed<=24;seed++) for(const releaseTick of [171,189]){
    const sim=createSimulation(seed,{decide,resolve})
    try{
      while(!sim.frame.play) sim.step({seed,holdTick:0,releaseTick})
      if(sim.frame.play.result==='homer') shots.push({pos:{...sim.frame.ball},vel:{...sim.frame.ballVel!}})
    }finally{sim.dispose()}
  }
  assert.ok(shots.length>=8,`only ${shots.length} homers`)
  for(const weight of WEIGHTS) shots.forEach((s,i)=>{
    const {hits,state}=simulateBleacherPachinko(s.pos,s.vel,weight,i+1,[],600)
    assert.ok(aloft(state.pos)<.3&&hits.at(-1)!.tick<=560,`${weight} lb homer ${i} is still going`)
    assert.ok(hits.length>=2&&hits.length<=14,`${weight} lb homer ${i}: ${hits.length}`)
  })
})

test('the dead stay dead, and later homers pass through their seats',()=>{
  for(const weight of WEIGHTS) for(const [i,s] of FAST.slice(0,20).entries()){
    const first=simulateBleacherPachinko(s.pos,s.vel,weight,i+1)
    const toll=Object.freeze([...first.state.dead])
    const second=simulateBleacherPachinko(s.pos,s.vel,weight,i+1,toll)
    assert.ok(second.hits.every(h=>!toll.includes(h.seat)))
    assert.equal(second.state.dead.size,toll.length+second.hits.length)
  }
  // Survivors are still found beyond the first ball's damage.
  const {pos,vel}=FAST[0], toll=new Set<number>()
  const counts=Array.from({length:6},()=>{
    const {hits}=simulateBleacherPachinko(pos,vel,12,1,toll)
    hits.forEach(h=>toll.add(h.seat))
    return hits.length
  })
  assert.ok(counts.filter(n=>n>0).length>=5,counts.join())
  const everyone=Array.from({length:1120},(_,i)=>i)
  const empty=simulateBleacherPachinko(pos,vel,8,1,everyone)
  assert.deepEqual([empty.hits.length,empty.state.combo,empty.state.dead.size],[0,0,1120])
})

test('a light ball ping-pongs and a heavy one plows',()=>{
  const [light,house,heavy]=WEIGHTS.map(weight=>{
    const runs=FAST.map((s,i)=>simulateBleacherPachinko(s.pos,s.vel,weight,i+1).hits).filter(h=>h.length>1)
    const arcs=runs.map(h=>{const a=h.map(x=>Math.atan2(x.pos.x,-x.pos.z)*45);return Math.max(...a)-Math.min(...a)})
    return {hits:mean(runs.map(h=>h.length)),width:mean(arcs),gap:mean(runs.map(h=>(h.at(-1)!.tick-h[0].tick)/(h.length-1)))}
  })
  assert.ok(light.width>house.width&&house.width>heavy.width,'lateral spread')
  assert.ok(light.gap>house.gap&&house.gap>heavy.gap,'hang time between hits')
  assert.ok(heavy.hits>house.hits&&house.hits>light.hits,'adjacent damage')
  // The pop itself, off the same head.
  const pops=WEIGHTS.map(weight=>{
    const {x,y,z}=bleacherSeat(500).headPos
    const s:PachinkoState={pos:{x,y:y+.3,z},vel:{x:0,y:-8,z:-4},weight,seed:3,combo:0,dead:new Set(),lastHitTick:-Infinity}
    assert.ok(stepBleacherPachinko(s,1,1/HZ))
    return s.vel.y
  })
  assert.ok(pops[0]>pops[1]&&pops[1]>pops[2]&&pops[2]>0,pops.join())
})

test('a cascade is pure, repeatable and independent of the clock',()=>{
  const {pos,vel}=structuredClone(FAST[3]), dead=new Set([5])
  const a=simulateBleacherPachinko(pos,vel,8,9,dead)
  assert.deepEqual(simulateBleacherPachinko(pos,vel,8,9,dead),a)
  assert.deepEqual([{pos,vel},[...dead]],[FAST[3],[5]])
  const s:PachinkoState={pos:{...pos},vel:{...vel},weight:8,seed:9,combo:0,dead:new Set([5]),lastHitTick:-Infinity}
  const late:FanHit[]=[]
  for(let i=1;i<=480;i++){const h=stepBleacherPachinko(s,5000+i,1/HZ);if(h) late.push(h)}
  assert.deepEqual(seats(late),seats(a.hits))
  assert.notDeepEqual(seats(simulateBleacherPachinko(pos,vel,8,10,dead).hits),seats(a.hits))
  assert.equal(simulateBleacherPachinko(pos,vel,8,9,dead,0).hits.length,0)
  assert.ok(FAN_HEAD_RADIUS>0)
})

test('glancing blows to opposite sides of one fan separate even with identical spin and seed',()=>{
  const {headPos, theta}=bleacherSeat(500)
  const tangent={x:Math.cos(theta),z:-Math.sin(theta)}
  for(const weight of WEIGHTS) for(const side of [-1,1]){
    const pos={x:headPos.x+side*.22*tangent.x,y:headPos.y+.5,z:headPos.z+side*.22*tangent.z}
    const s:PachinkoState={pos,vel:{x:0,y:-8,z:0},weight,seed:3,combo:0,dead:new Set(),lastHitTick:-Infinity}
    assert.equal(stepBleacherPachinko(s,1,1/HZ)?.seat,500)
    assert.ok(side*(s.vel.x*tangent.x+s.vel.z*tangent.z)>0)
  }
})
