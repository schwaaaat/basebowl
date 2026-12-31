import test from 'node:test'
import assert from 'node:assert/strict'
import { MERCY } from '../src/match'
import { fresh } from '../src/rules'
import type { Inning } from '../src/contracts'

test('the visitors learn a repeated pitch, and level and variety both matter',async()=>{
  const {createSimulation,initEngine}=await import('../src/engine')
  const {decideAiSwing,familiarity}=await import('../src/aiBatter')
  const {decide}=await import('../src/defense')
  const {apply,fresh,resolve}=await import('../src/rules')
  await initEngine()
  const same={weight:12 as const,aimX:0,spin:0,speed:1}
  const corners=[
    {weight:16 as const,aimX:.45,spin:0,speed:1.2},{weight:8 as const,aimX:-.3,spin:.7,speed:.88},
    {weight:12 as const,aimX:-.45,spin:0,speed:.85},{weight:16 as const,aimX:.35,spin:-.7,speed:1.1},
  ]
  assert.equal(familiarity(same,[]),0)
  assert.ok(familiarity(same,[same,same,same,same])>.95)
  assert.ok(familiarity(corners[0]!,corners.slice(1))<.4)
  const allowed=(level:0|2|4,pitch:(n:number)=>typeof same|typeof corners[number])=>{
    let runs=0
    for(let k=0;k<12;k++){
      const thrown:(typeof same|typeof corners[number])[]=[]
      let state=fresh(),n=0
      while(!state.over&&n<60&&state.runs<MERCY){
        const ball=pitch(n),input=decideAiSwing(ball,30001+k*997+n*13,state,level,familiarity(ball,thrown))
        thrown.push(ball)
        const sim=createSimulation(input.seed,{decide,resolve},input)
        while(!sim.frame.play)sim.step(input)
        state=apply(state,sim.frame.play);n++;sim.dispose()
      }
      assert.ok(state.over||state.runs>=MERCY,'every half inning ends')
      runs+=Math.min(MERCY,state.runs)
    }
    return runs/12
  }
  const lazy=[allowed(0,()=>same),allowed(2,()=>same),allowed(4,()=>same)],careful=allowed(4,n=>corners[n%4]!)
  assert.ok(lazy[0]!<lazy[1]!&&lazy[1]!<lazy[2]!,`rises with level: ${lazy}`)
  assert.ok(lazy[0]!>1.5,`even Rookies score off a pitcher who never changes: ${lazy[0]}`)
  assert.ok(lazy[2]!<9.6,`a Legend lineup is beatable: ${lazy[2]}`)
  assert.ok(careful>.2&&careful<lazy[2]!*.75,`a mix helps but is not a shutout: ${careful}`)
})

test('visitors leave a base with a body on it alone, better ones more often, and one lane is always open',async()=>{
  const {createSimulation,initEngine}=await import('../src/engine')
  const {decideAiSwing}=await import('../src/aiBatter')
  const {decide}=await import('../src/defense')
  const {resolve}=await import('../src/rules')
  await initEngine()
  const pitch={weight:12 as const,aimX:0,spin:0,speed:1}
  // How far from the ball he lets go, which is the side of the park he meant.
  const share=(level:0|4,state:Inning)=>{
    let there=0,swings=0
    for(let seed=30001;seed<30161;seed++){
      const input=decideAiSwing(pitch,seed,state,level)
      if(input.releaseTick==null)continue
      const sim=createSimulation(seed,{decide,resolve},input),contact=sim.frame.contactTick!;sim.dispose()
      swings++;if(Math.abs(input.releaseTick-contact)<=5)there++
    }
    return there/swings
  }
  const open=fresh(),blocked:Inning={...fresh(),batter:4,bases:[null,2,null],deaths:[2]}
  const legend=share(4,open)-share(4,blocked),rookie=share(0,open)-share(0,blocked)
  assert.ok(share(4,blocked)<share(4,open)*.4,`Legends look first: ${share(4,open)} to ${share(4,blocked)}`)
  assert.ok(legend>rookie,`Rookies mostly do not: ${rookie} against ${legend}`)
  assert.ok(share(4,{...fresh(),batter:4,bases:[1,2,3],deaths:[1,2,3]})>.1,'with nowhere clean to go he swings anyway')
})

test('a steady diet of curves is learned, and an honest pitch after it is not',async()=>{
  const {familiarity}=await import('../src/aiBatter')
  const curve=(aimX:number,spin:number,speed:number,weight:8|12|16)=>({aimX,spin,speed,weight})
  const diet=[curve(.4,-.8,1.1,8),curve(-.4,.9,.85,16),curve(.1,-.7,1.2,12),curve(-.2,.75,.95,8)]
  const next=curve(.3,.85,1.02,16),straight=curve(.3,0,1.02,16)
  assert.ok(familiarity(next,diet)>.7,`${familiarity(next,diet)}`)
  assert.ok(familiarity(straight,diet)<.35,`${familiarity(straight,diet)}`)
  assert.ok(familiarity(next,[straight,straight,straight,diet[0]!])<.6,'one curve is not a diet')
})
