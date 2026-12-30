// node --import tsx tests/engine-pockets.ts LEVEL [SEEDS] [ERRORS] [LANES]
// Same fastballs, release rounding and seeds as the sprint 14 lead probe.
import { type Level, type PitchPlan, type Swing } from '../src/contracts'
import { contactTickFor, createSimulation, initEngine, plateForWeight } from '../src/engine'
import { decide } from '../src/defense'
import { resolve } from '../src/rules'
import { effectiveOffset, releaseTickFor } from '../src/laneTiming'

await initEngine()
const [tier='2',count='8',errors='-3,-2,-1,0,1,2,3',lanes='-18,0,18'] = process.argv.slice(2)
const level = Number(tier) as Level, n = Number(count)
const plan:PitchPlan = {level,stuff:'fastball',aimX:0,breakX:0,speed:[.86,.95,1.05,1.14,1.22][level]}
const ct = contactTickFor(12,plan.speed), plate = plateForWeight(plan,12)
for(const lane of lanes.split(',').map(Number)){
  for(const error of errors.split(',').map(Number)){
    const releaseTick = releaseTickFor(ct,lane+error,plate)
    let pins=0, touches=0, clears=0, pitcher=0, outs=0
    for(let i=0;i<n;i++){
      const input:Swing = {seed:3001+i*37,weight:12,plan,holdTick:0,releaseTick,power:1}
      const sim = createSimulation(input.seed,{decide,resolve},input)
      try {
        const f = sim.frame
        while(!f.play) sim.step(input)
        pins+=f.play.down
        if(f.base) touches++
        if(f.play.down===10) clears++
        if(f.pitcherDown) pitcher++
        if(f.play.result==='out') outs++
      } finally { sim.dispose() }
    }
    console.log(JSON.stringify({level,lane,error,actual:effectiveOffset(releaseTick-ct,plate)-lane,
      width:plate.pockets![1+lane/18],n,pins,touches,clears,pitcher,outs}))
  }
}
