import test from 'node:test'
import assert from 'node:assert/strict'
import {CONTACT,type BallWeight,type Inning,type PitchDelivery} from '../src/contracts'
import {decideAiSwing} from '../src/aiBatter'
import {fresh} from '../src/rules'
import {classifyPitch,decodeSwipe,plateX,sampleLaneCurve,type SwipeSample} from '../src/swipe'

const W=390, H=844
/** An upward stroke. `bow` pushes the middle right, in pixels; `flick` turns the last quarter, positive right. */
function stroke({dx=0,rise=420,ms=260,bow=0,flick=0,noise=0,hz=120}={}):SwipeSample[]{
  const n=Math.max(2,Math.round(ms*hz/1000))
  return Array.from({length:n+1},(_,i)=>{
    const u=i/n, jitter=(k:number)=>noise*Math.sin(i*k)
    return {x:180+dx*u+bow*4*u*(1-u)+flick*Math.max(0,u-.75)*4+jitter(12.9),y:700-rise*u+jitter(7.3),t:1000+u*ms}
  })
}
const pitch=(samples:SwipeSample[],weight:BallWeight=12,w=W,h=H)=>{
  const p=decodeSwipe(samples,w,h,weight)
  assert.ok(p,'expected a pitch')
  return p
}

test('straight swipes go straight, at any angle, length or sample rate',()=>{
  for(const dx of [-90,0,60,100]) for(const rise of [90,420]) for(const hz of [30,60,240])
    assert.equal(pitch(stroke({dx:dx*rise/420,rise,hz})).spin,0,`dx ${dx} rise ${rise} at ${hz} Hz`)
  assert.ok(Math.abs(pitch(stroke()).aimX)<.01)
  for(const dx of [-60,0,60]) assert.ok(Math.abs(pitch(stroke({dx,noise:2})).spin)<.12,'touch noise')
  assert.equal(pitch([{x:100,y:600,t:0},{x:100,y:400,t:40}]).spin,0)
})

test('right is inside, left is outside, and both ends clamp',()=>{
  const aims=[-400,-80,0,80,400].map(dx=>pitch(stroke({dx})).aimX)
  assert.deepEqual(aims,[...aims].sort((a,b)=>b-a))
  assert.deepEqual([aims[0],aims[4]],[.52,-.78])
  const inside=pitch(stroke({dx:112}))
  assert.ok(Math.abs(inside.aimX+.61)<.03,String(inside.aimX))
  assert.equal(classifyPitch(inside).zone,'inside')
  // A desktop window is wide, but the lane in it is not.
  const wide=pitch(stroke({dx:280,rise:500}),12,1920,1080)
  assert.ok(Math.abs(wide.aimX+.61)<.03,String(wide.aimX))
})

test('the ball bends the way the stroke bends, from the arc or the wrist',()=>{
  const left=pitch(stroke({bow:70})), right=pitch(stroke({bow:-70}))
  assert.ok(left.spin>.5&&Math.abs(left.spin+right.spin)<1e-9,String(left.spin))
  assert.ok(pitch(stroke({bow:30})).spin>.05&&pitch(stroke({bow:30})).spin<left.spin)
  const flickLeft=pitch(stroke({flick:-60})), flickRight=pitch(stroke({flick:60}))
  assert.ok(flickLeft.spin>.25&&flickRight.spin<-.25,`${flickLeft.spin} ${flickRight.spin}`)
  assert.equal(pitch(stroke({bow:400})).spin,1)
  // The preview bows to the same side as the finger. Right on screen is -X.
  const mid=sampleLaneCurve(left,2)
  assert.ok(mid[1].x<(mid[0].x+mid[2].x)/2)
})

test('faster swipes throw faster, across the whole range',()=>{
  const speeds=[2000,700,350,180,90,40].map(ms=>pitch(stroke({ms})).speed)
  assert.deepEqual(speeds,[...speeds].sort((a,b)=>a-b))
  assert.ok(speeds[0]<.86&&speeds[5]>1.19,speeds.join())
  assert.ok(speeds.every(s=>s>=.82&&s<=1.22))
  const flick=pitch(stroke({rise:60,ms:50}))
  assert.ok(flick.speed>.9,'a short flick still counts')
})

test('pauses, backswings and a held finish do not change the pitch',()=>{
  const plain=stroke({dx:60}), clean=pitch(plain)
  const wait=Array.from({length:30},(_,i)=>({x:180+i%2,y:700-i%2,t:400+i*20}))
  const windup=Array.from({length:10},(_,i)=>({x:180,y:600+i*10,t:880+i*12}))
  const hold=Array.from({length:20},(_,i)=>({x:240,y:280+i%2,t:1270+i*16}))
  for(const [name,s] of Object.entries({wait:[...wait,...plain],windup:[...windup,...plain],hold:[...plain,...hold]})){
    const p=pitch(s)
    assert.ok(Math.abs(p.aimX-clean.aimX)<.03&&Math.abs(p.spin)<.05&&Math.abs(p.speed-clean.speed)<.03,name+JSON.stringify([p,clean]))
  }
})

test('taps, short, sideways, downward, cancelled and broken swipes are not pitches',()=>{
  const down=stroke().map((s,i,all)=>({...s,y:all[all.length-1-i].y}))
  const cancelled=[...stroke(),{x:180,y:690,t:1500}]
  const bad:Record<string,SwipeSample[]>={empty:[],tap:[{x:1,y:1,t:0}],still:[{x:1,y:1,t:0},{x:1,y:1,t:9}],
    short:stroke({rise:20}),sideways:stroke({dx:300,rise:50}),down,cancelled,nan:[{x:NaN,y:9,t:0},{x:1,y:NaN,t:1}]}
  for(const [name,s] of Object.entries(bad)) assert.equal(decodeSwipe(s,W,H),null,name)
  const odd=decodeSwipe([{x:0,y:500,t:5},{x:0,y:100,t:5}],0,0,8)!
  assert.ok([odd.aimX,odd.spin,odd.speed].every(Number.isFinite))
  assert.equal(odd.weight,8)
})

const P=(aimX:number,spin:number,speed:number,weight:BallWeight=12):PitchDelivery=>({aimX,spin,speed,weight})
test('pitches are named by where they finish and what they do',()=>{
  for(const [p,zone,label] of [
    [P(-.1,-.8,1),'inside','Inside Hook'],[P(-.61,0,1.2),'inside','Inside Heater'],[P(-.61,0,.9),'inside','Inside Brushback'],
    [P(.1,.6,1),'outside','Outside Slider'],[P(.35,0,1),'outside','Outside Corner'],[P(-.3,.6,1),'middle','Center Curve'],
    [P(0,0,1.2,16),'middle','Heavy Anvil'],[P(0,0,1.15,8),'middle','Fast Flyer'],
    [P(0,0,.9),'middle','Slow Meatball'],[P(0,0,1),'middle','Center Cut'],
  ] as const) assert.deepEqual(classifyPitch(p),{zone,label})
  for(const w of [8,12,16] as const){
    const p=P(-.2,.7,1,w), lane=sampleLaneCurve(p)
    assert.equal(lane.length,19)
    assert.ok(Math.abs(lane[18].x-plateX(p))<1e-9)
    assert.deepEqual([lane[0].x,lane[0].z,lane[18].z+0],[0,-14,0])
  }
})

/** What the batter did over many seeds and situations, as shares. Offsets are from the engine's contact tick. */
function scout(p:PitchDelivery,over:Partial<Inning>={}){
  const n=600, tally={bail:0,freeze:0,lift:0,miss:0,whiff:0,power:0,swings:0,early:0,offset:0}
  const contact=Math.max(120,Math.round(CONTACT/p.speed))
  for(let i=0;i<n;i++){
    const inning={...fresh(),batter:1+i%9,strikes:i%3,outs:(i>>2)%3,...over}
    const s=decideAiSwing(p,1000+i*7,inning)
    assert.deepEqual([s.seed,s.pitch,s.weight],[1000+i*7,p,p.weight])
    if(s.releaseTick===null){tally[s.bailTick===undefined?'freeze':'bail']++;continue}
    assert.ok(Number.isInteger(s.releaseTick)&&s.releaseTick>0&&s.releaseTick<=contact+25&&s.power!>=.25&&s.power!<=1)
    const off=s.releaseTick-contact, near=Math.min(...[-18,0,18].map(l=>Math.abs(off-l)))
    tally.swings++;tally.power+=s.power!;tally.offset+=off
    if(Math.abs(Math.abs(off)-9)<=1&&s.power===1) tally.lift++
    if(near>3) tally.miss++
    if(Math.abs(off)>24) tally.whiff++
    if(off<-24) tally.early++
  }
  const {power,offset,swings}=tally
  return {...Object.fromEntries(Object.entries(tally).map(([k,v])=>[k,v/n])) as typeof tally,
    power:power/swings,offset:offset/swings}
}

test('brushbacks draw all three reactions, and surprise makes them deadlier',()=>{
  const slow=scout(P(-.61,0,.84)), fast=scout(P(-.61,0,1.22)), hook=scout(P(-.1,-.8,1.15))
  for(const s of [slow,fast,hook]){
    assert.ok(s.bail>.05&&s.freeze>.08&&s.swings>.15&&s.early>.05,JSON.stringify(s))
    assert.equal(s.lift,0)
  }
  assert.ok(slow.freeze<fast.freeze&&fast.freeze<hook.freeze)
  assert.ok(slow.bail>fast.bail&&fast.bail>hook.bail)
  // With two strikes a bail is an out, so the batter protects the plate.
  assert.ok(scout(P(-.61,0,1),{strikes:2}).bail<scout(P(-.61,0,1),{strikes:0}).bail-.1)
})

test('breaking balls and changes of pace beat the timing',()=>{
  const plain=scout(P(0,0,1.02)), curve=scout(P(-.2,.6,1)), big=scout(P(-.3,.9,1.1))
  const heat=scout(P(0,0,1.2)), change=scout(P(-.15,.5,.84))
  assert.ok(plain.miss<curve.miss&&curve.miss>.3&&big.miss>.3,`${plain.miss} ${curve.miss} ${big.miss}`)
  assert.ok(plain.whiff===0&&heat.whiff>.05&&curve.whiff>.05&&big.whiff>.08,`${heat.whiff} ${curve.whiff} ${big.whiff}`)
  assert.ok(plain.power>curve.power&&curve.power>big.power,'weak contact')
  assert.ok(heat.miss>plain.miss&&heat.offset>2&&change.offset<-1,'late on heat, early on the change')
  assert.ok(big.bail>.05,'some hooks are watched')
  assert.equal(plain.freeze,0,'only an inside pitch freezes anyone')
})

test('slow meatballs are punished, lighter ones over the fence',()=>{
  const [light,house,heavy]=([8,12,16] as const).map(w=>scout(P(.03,0,.88,w)))
  assert.ok(light.lift>.22&&light.lift>house.lift+.08&&house.lift>heavy.lift+.05&&heavy.lift>.03)
  for(const s of [light,house,heavy]) assert.ok(s.power>.93&&s.swings===1)
  assert.ok(scout(P(-.2,.6,1)).lift<.03)
})

test('the same pitch, seed and inning always get the same swing',()=>{
  const inning=Object.freeze({...fresh(),batter:4,strikes:1}), p=Object.freeze(P(.1,.3,1.1,8))
  assert.deepEqual(decideAiSwing(p,77,inning),decideAiSwing(p,77,inning))
  const varied=new Set(Array.from({length:30},(_,i)=>decideAiSwing(p,77+i,inning).releaseTick))
  assert.ok(varied.size>5)
})
