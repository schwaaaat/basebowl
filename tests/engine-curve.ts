// Manual playtest: npx tsx tests/engine-curve.ts [first seed] [pitch count]
// Pair each release with the same pitch and defense. Exclude brushbacks so
// late releases measure batting, not the separate decision to bail.
import { decide } from '../src/defense'
import { resolve } from '../src/rules'
import { arrowTickFor, contactTickFor, initEngine, pitchZoneFor, replay, weightForSeed } from '../src/engine'

await initEngine()
const start = Number(process.argv[2] ?? 1001)
const count = Number(process.argv[3] ?? 30)
const seeds = Array.from({length:count},(_,i)=>start+i).filter(seed=>pitchZoneFor(seed)!=='inside')

function swing(seed:number,offset:number,quick:boolean){
  const weight = weightForSeed(seed)
  const contact = contactTickFor(weight)
  const releaseTick = contact+offset
  const powerTick = quick ? releaseTick-1 : arrowTickFor(contact)
  const {play,events} = replay({
    seed,weight,holdTick:powerTick,powerTick,power:quick ? .65 : 1,releaseTick,shift:'center',
  },{decide,resolve})
  const pickup = events.find(e=>e.kind==='pickup')?.tick ?? play.tick
  const pins = events.filter(e=>e.kind==='pin' && e.base===play.base && e.tick<=pickup).length
  return {pins,...play}
}

console.log('Seeds',start,'through',start+count-1,'excluding inside.',seeds.length,'swings per cell.')
console.log('offset | full then quick: pins at pickup/end, clear, safe, out, homer, miss, foul')
for(let offset=-24;offset<=24;offset++){
  const cells = [false,true].map(quick=>{
    const plays = seeds.map(seed=>swing(seed,offset,quick))
    const pins = plays.reduce((n,p)=>n+p.pins,0)/plays.length
    const results = ['clear','safe','out','homer','miss','foul'].map(kind=>plays.filter(p=>p.result===kind).length)
    return [pins.toFixed(2),...results].join(' ')
  })
  console.log(offset,cells.join(' | '))
}
