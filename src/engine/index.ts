import { BASES,rack,CONTACT, type Decisions,type Frame,type Simulation,type Swing } from '../contracts'
export async function initEngine(){}
export function createSimulation(seed:number, decisions:Decisions):Simulation{
  const frame:Frame={tick:0,ball:{x:0,y:.39,z:-14},pins:BASES.flatMap(rack),fielder:{x:5,y:0,z:-18},runner:{x:0,y:0,z:0},lean:0,inside:false,events:[]}
  return {frame,step(input:Swing){frame.tick++;frame.ball.z=-14+14*frame.tick/CONTACT
    if(frame.tick>CONTACT+30) frame.play={result:'taken',tick:frame.tick,down:0}
    return frame},dispose(){}}
}
export function replay(input:Swing,d:Decisions){
  const s=createSimulation(input.seed,d),events:Frame['events']=[]
  while(!s.frame.play && s.frame.tick<2400)events.push(...s.step(input).events)
  s.dispose()
  return {play:s.frame.play!,events}
}
