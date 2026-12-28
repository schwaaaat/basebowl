import { BASES,rack,CONTACT, type Decisions,type Frame,type Simulation,type Swing } from '../contracts'
import R from '@dimforge/rapier3d-compat'

let ready: Promise<void> | undefined
export async function initEngine(){
  await (ready ??= R.init())
}

export const WINDOW = 24
export const SIDE = 18
export function batAngle(tick:number){
  return (tick-CONTACT)*Math.PI/(4*SIDE)
}
export function createSimulation(seed:number, decisions:Decisions):Simulation{
  const frame:Frame={tick:0,ball:{x:0,y:.39,z:-14},pins:BASES.flatMap(rack),fielder:{x:5,y:0,z:-18},runner:{x:0,y:0,z:0},lean:0,inside:false,events:[]}
  return {frame,step(input:Swing){frame.tick++;frame.ball.z=-14+14*frame.tick/CONTACT
    if(frame.tick>CONTACT+30) frame.play={result:'taken',tick:frame.tick,down:0}
    return frame},dispose(){}}
}
// After await initEngine(), replay({seed:1,holdTick:0,releaseTick:180}, decisions).
// All times are absolute 120 Hz ticks. Return velocity is in metres per second.
export function replay(input:Swing,d:Decisions){
  const s=createSimulation(input.seed,d),events:Frame['events']=[]
  try {
    while(!s.frame.play && s.frame.tick<2400)events.push(...s.step(input).events)
    if(!s.frame.play) throw new Error('Simulation exceeded 20 seconds')
    return {play:s.frame.play,events}
  } finally {
    s.dispose()
  }
}
