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
