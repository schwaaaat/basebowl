import test from 'node:test'
import assert from 'node:assert/strict'
import {episodes,schedule} from '../src/channel'

test('each ruling reaches every short once before it repeats, even with quiet turns',()=>{
  for(const cue of new Set(episodes.map(ep=>ep.cue))){
    const pool=episodes.filter(ep=>ep.cue===cue)
    const seen=new Set<string>()
    const quiet=cue==='whiff'||cue==='miss'||cue==='safe'
    const cycle=cue==='suite'?1:quiet ? pool.length*3 : pool.length+1
    for(let i=0;i<cycle;i++){
      const current=schedule(cue,i)
      assert.equal(schedule(cue,i+cycle),current)
      if(!current)continue
      assert.equal(current.cue,cue)
      assert.ok(!seen.has(current.title),current.title)
      seen.add(current.title)
      if(quiet)assert.ok(!schedule(cue,i+1)&&!schedule(cue,i+2))
    }
    assert.deepEqual(seen,new Set(pool.map(ep=>ep.title)))
  }
})

test('title cards are unique, one or two words, with a playable effect',async()=>{
  const {effects}=await import('../src/foley')
  const cards=new Set<string>()
  for(const {title,sound} of episodes){
    const key=title.toUpperCase().replace(/[!?.,]/g,'')
    assert.match(key,/^\S+( \S+)?$/)
    assert.ok(!cards.has(key),title)
    assert.ok(effects.includes(sound),title)
    cards.add(key)
  }
})

/** Runs a short against a canvas that only remembers, and reports how far each lettered word was tipped over. */
function lettering(draw:(c:CanvasRenderingContext2D)=>void){
  const shell=globalThis as unknown as {Path2D?:unknown}
  shell.Path2D??=class{}
  let turn=0
  const stack:number[]=[],words=new Map<string,number>()
  const gradient={addColorStop(){}}
  const ctx=new Proxy({} as Record<string,unknown>,{
    get:(store,key:string)=>key in store?store[key]:(...args:unknown[])=>{
      if(key==='save')stack.push(turn)
      if(key==='restore')turn=stack.pop()??0
      if(key==='rotate')turn+=args[0] as number
      if(key==='fillText')words.set(String(args[0]),turn)
      return key==='measureText'?{width:10}:/Gradient$/.test(key)?gradient:undefined
    },
    set:(store,key:string,value)=>{store[key]=value;return true},
  })
  draw(ctx as unknown as CanvasRenderingContext2D)
  assert.equal(stack.length,0,'every save is restored')
  return words
}

test('rewinding Second Bowler restores the pin and slow motion hits it again',async()=>{
  const {motorcade}=await import('../src/motorcade')
  const tilt=(t:number)=>Math.abs(lettering(c=>motorcade(c,t)).get('MVP')!)
  assert.ok(tilt(4.9)<.05,`upright before the first shot, ${tilt(4.9)}`)
  assert.ok(tilt(5.5)>.6,`hit, ${tilt(5.5)}`)
  assert.ok(tilt(6.38)>1,`down when the tape stops, ${tilt(6.38)}`)
  assert.ok(tilt(7.4)<.05,`upright again once rewound, ${tilt(7.4)}`)
  assert.ok(tilt(7.6)<.05,`still upright as slow motion starts, ${tilt(7.6)}`)
  assert.ok(tilt(8.5)>.6&&tilt(9.4)>1,`hit twice more, ${tilt(8.5)} and ${tilt(9.4)}`)
})

test('the two closing Lost Tapes render all frames through their scheduled cues',()=>{
  const tapes=episodes.filter(e=>e.series==='Lost Tapes')
  for(const [title,cue,seconds] of [['ICE BREAKER','clear',10],['FULL AUTOMATION','death',14]] as const){
    const ep=tapes.find(e=>e.title===title)!
    assert.equal(ep.duration,seconds*1000)
    assert.ok(episodes.some((_,visit)=>schedule(cue,visit)===ep))
    const frames=seconds*24
    for(let i=0;i<=frames;i++)lettering(c=>ep.draw(c,i/frames))
  }
})
