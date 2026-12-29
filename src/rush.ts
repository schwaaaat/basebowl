import type {Base,Play} from './contracts'

// Identical course for every attempt. Each base can be won with a centered swing.
export const COURSE:readonly {seed:number,target:Base}[]=[
  {seed:1013,target:2},{seed:1001,target:1},{seed:1006,target:3},
  {seed:1007,target:2},{seed:1002,target:1},{seed:1018,target:3},
  {seed:1012,target:2},{seed:1009,target:1},{seed:1003,target:3},{seed:1024,target:1}
]
export const targetName=(base:Base)=>['','1B · Late','2B · Center','3B · Early'][base]
export type Rush={points:number,chain:number,calls:number,shots:number[]}
export const freshRush=():Rush=>({points:0,chain:0,calls:0,shots:[]})
export type Duel={players:[Rush,Rush],turn:0|1}
export const freshDuel=():Duel=>({players:[freshRush(),freshRush()],turn:0})
export const rounds=5
export function winner(duel:Duel){
  const [a,b]=duel.players.map(p=>p.points)
  return a===b?'Dead heat':a>b?'P1 wins':'P2 wins'
}
/** Each pair of players gets the same delivery. The ruling belongs to the
 * outgoing hitter, the next prompt to the incoming hitter. */
export function scoreTurn(duel:Duel,play:Play){
  const {turn,players}=duel
  if(players[turn].shots.length>=rounds)throw Error('Duel has ended')
  const shot=scoreShot(players[turn],play)
  const next:Duel={players:[...players],turn:turn===0?1:0}
  next.players[turn]=shot.next
  const done=next.players[next.turn].shots.length===rounds
  return {...shot,done,duel:next,label:'P'+(turn+1)+' · '+shot.label}
}
export const multiplier=(rush:Rush)=>Math.min(3,rush.chain+1)
export function scoreShot(rush:Rush,play:Play){
  const call=COURSE[rush.shots.length]
  if(!call)throw Error('Rack Rush has ended')
  const reached=play.result==='safe'||play.result==='clear'
  const matched=reached&&play.base===call.target
  // Play.down includes the defense's work. Only score the actual base result.
  const value=play.result==='clear'?20:reached?10:play.result==='homer'?15:0
  const points=matched?(value+10)*multiplier(rush):value
  const next:Rush={
    shots:[...rush.shots,points],points:rush.points+points,
    chain:matched?rush.chain+1:0,calls:rush.calls+Number(matched)
  }
  const label=matched?'Called '+play.base+'B ×'+multiplier(rush):reached?'Off target':play.result==='homer'?'Over the fence':'Chain broken'
  return {next,points,label,done:next.shots.length===COURSE.length}
}
