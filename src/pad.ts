/** Standard mapping. Sample before the fixed-step clock so releases agree with the last displayed tick. */
export function controller(){
  let previous=0,connected=false
  return ()=>{
    let bits=0
    const pad=navigator.getGamepads?.().find(p=>p?.connected!==false && p?.buttons.length)
    if(pad){
      for(let i=0;i<16;i++)if(pad.buttons[i]?.pressed)bits|=1<<i
      if(pad.axes[0]<-.6)bits|=1<<14
      if(pad.axes[0]>.6)bits|=1<<15
      if(pad.axes[1]<-.6)bits|=1<<12
      if(pad.axes[1]>.6)bits|=1<<13
    }
    // Don't carry a title-screen selection through as a pitch or bowl.
    const old=connected?previous:bits
    const disconnected=connected&&!pad
    connected=!!pad
    previous=bits
    if(old===bits&&!disconnected)return
    return {disconnected,released:!!(old&1)&&!(bits&1),pressed:(i:number)=>!!((bits&~old)&(1<<i))}
  }
}

/** How far the left stick or the d-pad is pushed sideways, -1 to 1. */
export function stick(){
  const pad=navigator.getGamepads?.().find(p=>p?.connected!==false && p?.buttons.length)
  if(!pad)return 0
  if(pad.buttons[14]?.pressed || pad.buttons[15]?.pressed)return pad.buttons[15]?.pressed?1:-1
  const x=pad.axes[0]??0,far=Math.abs(x)
  return far<.18?0:Math.sign(x)*Math.min(1,(far-.18)/.8)**1.5
}

/** Only pulse a controller used for this play. Some browsers expose a pad
 * with no actuator, or reject effects when the tab loses focus. */
export function feedbackMotor(){
  let pad:Gamepad|undefined, priorityUntil=0
  function stop(){
    try{void pad?.vibrationActuator?.reset()?.catch(()=>{})}catch{}
    pad=undefined
    priorityUntil=0
  }
  return {
    arm(){pad=navigator.getGamepads?.().find(p=>p?.connected && p.buttons.some(b=>b.pressed))??undefined},
    stop,
    pulse(heavy:number,light:number,duration:number,priority=false){
      const now=performance.now()
      if(!pad || !pad.connected || document.hidden || (!priority && now<priorityUntil))return
      const motor=pad.vibrationActuator
      if(!motor?.playEffect)return
      priorityUntil=now+duration*.8
      try{
        void motor.playEffect('dual-rumble',{duration,strongMagnitude:heavy,weakMagnitude:light})?.catch(()=>{})
      }catch{stop()}
    },
  }
}
