import { HZ, center, type Frame, type GameEvent } from './contracts'

// Peak force comes from driving through the barrel, with an extra kick from
// the heavier balls. Contact is sampled once, before leaving the contact tick.
export function strike(e: GameEvent){
  const clean=Math.max(0,Math.min(1,(e.quality??0)*(e.power??1)))
  const mass=((e.weight??12)-8)/8
  const drive=clean*clean
  const force=.14+.23*mass+drive*(.54+.09*mass)
  return {force,hold:.018+.012*mass+drive*(.058+.022*mass),clean}
}

export function closeRace(f:Frame){
  if(!f.base || !f.arrivalTick || f.arrivalTick-f.tick>54 || f.windup)return false
  const goal=center(f.base)
  const dx=goal.x-f.ball.x,dz=goal.z-f.ball.z,v=f.ballVel
  // The last spare can be won by a rolling pin even after the ball passes.
  let standing=0, tipping=false
  for(const p of f.pins){
    if(p.base!==f.base || p.down)continue
    standing++
    if(p.rot.x**2+p.rot.z**2>.025)tipping=true
  }
  const moving=v && Math.hypot(v.x,v.z)>1.5
  const inbound=moving && dx*v.x+dz*v.z>0 && dx*dx+dz*dz<36
  return standing<=3 && (tipping || !!inbound || (!!moving && dx*dx+dz*dz<6.25))
}

// A short, silent broadcast angle from actual simulation samples. No second
// simulation, event delivery, score updates or decisions during the cutaway.
export function finishCamera(){
  const tape:Frame[]=[]
  let time=0,rolling=false,caption='',threat=-Infinity
  function reset(){
    tape.length=0
    time=0
    rolling=false
    caption=''
    threat=-Infinity
  }
  function record(f:Frame){
    if(!f.base || !f.arrivalTick || f.arrivalTick-f.tick>90)return
    if(closeRace(f))threat=f.tick
    if(tape.length===55)tape.shift()
    // Rapier replaces the vectors but mutates the pin records in place.
    tape.push({...f,events:[],pins:f.pins.map(p=>({...p}))})
    if(!f.play)return
    const margin=f.arrivalTick-f.tick
    const out=f.play.result==='out' && margin>=0 && margin<=24
    const saved=f.play.result==='safe' && f.tick-threat<=16 && f.play.down>=8
    if((out || saved) && tape.length>=25){
      rolling=true
      caption=out?'OUT BY '+(margin/HZ).toFixed(3)+' S':'SAFE · '+(10-f.play.down)+' PIN'+(f.play.down===9?'':'S')+' UP'
    }
  }
  return {
    reset,record,
    get active(){return rolling},
    get caption(){return caption},
    sample(dt:number){
      if(!rolling)return
      time+=dt
      // Let the original angle land, play the final .45 seconds at 1/3
      // speed, then hold the actual ruling frame for a beat.
      if(time<.36)return
      const i=Math.floor((time-.36)*HZ/3)
      if(i>=tape.length+14){reset();return}
      return tape[Math.min(i,tape.length-1)]
    }
  }
}
