export function soundtrack(){
 let ctx:AudioContext|undefined, master:GainNode, noise:AudioBuffer, roll:AudioBufferSourceNode|undefined, motor:GainNode
 let level=0, paused=false
 function volume(value:number){
   level=value
   if(ctx)master.gain.setTargetAtTime(value,ctx.currentTime,.02)
 }
 function pause(state:boolean){
   paused=state
   if(ctx)void (state?ctx.suspend():ctx.resume()).catch(()=>{})
 }
 function unlock(){
   if(!window.AudioContext)return
   if(!ctx){
     ctx=new AudioContext()
     master=ctx.createGain()
     master.gain.value=level
     master.connect(ctx.destination)
     noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
     const samples=noise.getChannelData(0)
     for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
   }
   if(!paused && ctx.state!=='running')pause(false)
 }
 function rumble(power:number){
   if(!ctx)return
   if(!roll && power>0){
     roll=ctx.createBufferSource()
     roll.buffer=noise;roll.loop=true
     const filter=ctx.createBiquadFilter()
     filter.frequency.value=105;filter.Q.value=4
     motor=ctx.createGain();motor.gain.value=0
     roll.connect(filter).connect(motor).connect(master)
     roll.start()
   }
   if(roll){
     motor.gain.setTargetAtTime(power*1.55,ctx.currentTime,.04)
     roll.playbackRate.value=.5+power
   }
 }
 function strike(freq:number,end:number,gain:number,duration:number,delay=0){
   if(!ctx)return
   const t=ctx.currentTime+delay, env=ctx.createGain(), tone=ctx.createOscillator()
   tone.frequency.setValueAtTime(freq,t)
   tone.frequency.exponentialRampToValueAtTime(end,t+duration*.55)
   env.gain.setValueAtTime(0,t)
   env.gain.linearRampToValueAtTime(gain,t+.002)
   env.gain.exponentialRampToValueAtTime(.0001,t+duration)
   tone.connect(env).connect(master)
   tone.start(t);tone.stop(t+duration)
 }
 function thock(){
   strike(127,36,.94,.77)
   strike(481,69,.55,.14)
   strike(2130,210,.35,.055)
 }
 function pins(){
   for(let i=0;i<21;i++){
     const t=Math.random()**2*.89, f=430+Math.random()*520
     strike(f,f*.72,.13,.117,t)
     strike(f*3,f,.075,.036,t)
   }
 }
 return {volume,unlock,pause,rumble,thock,pins,tick:()=>strike(650,310,.09,.06),destroy(){roll?.stop();void ctx?.close();ctx=undefined}}
}
