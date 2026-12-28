import assert from 'node:assert/strict'
import test from 'node:test'
import {BALL_RADIUS,CONTACT,HZ} from '../src/contracts'
import {WINDOW,createSimulation,initEngine} from '../src/engine'
import {HOOK,SHOWCASE_MAX,isShowcaseSeed,pitchKind,pitchProfile,type PitchKind} from '../src/pitches'

await initEngine()
const LAST=CONTACT+WINDOW
/** A repeatable spread of live seeds, like the browser's 1..999999999 draw. */
const live=Array.from({length:1000},(_,i)=>SHOWCASE_MAX+1+(Math.imul(i+1,0x9e3779b1)>>>0)%999_000_000)
const one=(kind:PitchKind)=>pitchProfile(live.find(s=>pitchKind(s)===kind)!)

test('a seed always throws the same pitch, in any order',()=>{
  const read=(seed:number)=>{
    const {positionAt,velocityAt,...rest}=pitchProfile(seed)
    return {...rest,at:[0,90,CONTACT,LAST].map(t=>[positionAt(t),velocityAt(t)])}
  }
  const first=live.map(read)
  assert.deepEqual([...live].reverse().map(read).reverse(),first)
})

test('showcase seeds roll exactly where the original engine rolled them',()=>{
  for(const seed of [...Array.from({length:20},(_,i)=>i+1),101,108,301,SHOWCASE_MAX]){
    assert.ok(isShowcaseSeed(seed))
    const p=pitchProfile(seed), variation=(Math.imul(seed^0x51ac,0x9e3779b1)>>>0)/2**31-1
    const x=seed%5===0?-.61:variation*.12
    assert.equal(p.powerScale,1)
    assert.equal(p.spin,0)
    for(let t=0;t<=LAST;t++){
      assert.deepEqual(p.positionAt(t),{x:x*(t/CONTACT)**2,y:BALL_RADIUS,z:14*(t/CONTACT-1)})
      assert.deepEqual(p.velocityAt(t),{x:2*x*t*HZ/CONTACT**2,y:0,z:14*HZ/CONTACT})
    }
  }
})

test('the engine agrees about showcase pitches and about which pitches are inside',()=>{
  for(let seed=1;seed<=20;seed++){
    const sim=createSimulation(seed,{decide:()=>assert.fail(),resolve:()=>assert.fail()}), p=pitchProfile(seed)
    try{
      assert.equal(sim.frame.inside,p.inside)
      while(!sim.frame.play){
        const {tick,ball}=sim.step({seed,holdTick:Infinity,releaseTick:null})
        assert.deepEqual(ball,p.positionAt(tick))
      }
    }finally{sim.dispose()}
  }
})

test('every pitch reaches the plate on the same beat',()=>{
  for(const seed of live){
    const p=pitchProfile(seed)
    assert.equal(p.positionAt(CONTACT).z,0)
    assert.equal(p.positionAt(CONTACT).x,p.breakX)
    assert.ok(p.positionAt(0).x===0)
    assert.equal(p.positionAt(0).z,-14)
    for(const t of [1,60,150,LAST]) assert.equal(p.velocityAt(t).z,14*HZ/CONTACT)
  }
})

test('velocity is the slope of position, with no jumps',()=>{
  const h=1e-3
  for(const kind of ['house','left-hook','right-hook','heavy','inside'] as const){
    const p=one(kind)
    for(let t=1;t<=LAST;t++) for(const axis of ['x','y','z'] as const){
      const slope=(p.positionAt(t+h)[axis]-p.positionAt(t-h)[axis])/(2*h)*HZ
      assert.ok(Math.abs(slope-p.velocityAt(t)[axis])<1e-6,`${kind} ${axis} at ${t}`)
      assert.ok(Math.abs(p.velocityAt(t)[axis]-p.velocityAt(t-1)[axis])<.03,`${kind} ${axis} jumps at ${t}`)
    }
  }
})

test('live seeds share the five pitches evenly and every fifth seed is inside',()=>{
  const count:Partial<Record<PitchKind,number>>={}
  for(const seed of live) count[pitchKind(seed)]=(count[pitchKind(seed)]??0)+1
  assert.equal(Object.keys(count).length,5)
  for(const [kind,n] of Object.entries(count)) assert.ok(n>=150&&n<=250,`${kind} ${n}`)
  for(const seed of [...live,...Array.from({length:1000},(_,i)=>i+1)]){
    assert.equal(pitchProfile(seed).inside,seed%5===0)
    assert.equal(pitchKind(seed)==='inside',seed%5===0)
  }
})

test('hooks break late, to their own side, and stay clear of the brushback line',()=>{
  for(const seed of live){
    const {kind,breakX,spin,positionAt}=pitchProfile(seed)
    if(kind!=='left-hook'&&kind!=='right-hook'){assert.equal(spin,0);continue}
    assert.equal(Math.sign(spin),Math.sign(breakX))
    assert.ok(Math.abs(spin)<.03,'under two degrees')
    assert.equal(Math.sign(breakX),kind==='left-hook'?-1:1)
    assert.ok(Math.abs(breakX)>=HOOK-.04&&Math.abs(breakX)<=HOOK+.04)
    assert.ok(Math.abs(positionAt(CONTACT/2).x)<Math.abs(breakX)/5,'less than a fifth of the break by half way')
  }
})
