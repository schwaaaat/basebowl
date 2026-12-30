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
