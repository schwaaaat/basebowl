import test from 'node:test'
import assert from 'node:assert/strict'
import {timingStops} from '../art/textures'
import {arrowTickFor,contactTickFor,powerAtTick,WINDOW} from '../src/engine'
import {ARROW_PLATEAU_TICKS,computeReleaseVisual} from '../src/laneTiming'

test('the painted plate, tabs and power flash agree with the action on this frame for all weights',()=>{
  for(const ct of [140,contactTickFor(8),contactTickFor(12),contactTickFor(16),220]){
    for(let tick=0;tick<=ct+26;tick++){
      const visual=computeReleaseVisual(tick,ct)
      assert.equal(visual.arrowTick,arrowTickFor(ct))
      assert.equal(Math.abs(visual.arrowDelta)<=ARROW_PLATEAU_TICKS,powerAtTick(tick,ct)===1)
      const distance=Math.abs(tick+1-ct)
      assert.equal(visual.inWindow,distance<=WINDOW)
      assert.equal(visual.isHomerGap,distance>=8&&distance<=10)
      if(!visual.inWindow)continue
      const {plateZ,strip}=visual
      assert.ok(plateZ>timingStops[strip]&&plateZ<timingStops[strip+1])
      assert.equal(visual.targetBase,[3,null,2,null,1][strip])
    }
  }
})
