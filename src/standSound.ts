import type {BallWeight,GameEvent} from './contracts'

// Short, original sample banks. Render once, then let Web Audio vary pitch,
// placement and timing independently of the draw rate and the pin voice limit.
const rate = 24000
const tau = Math.PI*2
type Voice = 'impact'|'gallery'|'shriek'|'yell'|'gasp'|'clap'

function resonator(hz:number,width:number){
  const r=Math.exp(-Math.PI*width/rate)
  const a=2*r*Math.cos(tau*hz/rate)
  let y=0,prev=0
  return (sample:number)=>{
    const next=sample*(1-r)+a*y-r*r*prev
    prev=y
    y=next
    return y
  }
}

export function standSamples(kind:Voice){
  let seed=0x54eb91
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223|0)/2147483648)
  const distant=kind==='gallery'
  const duration=kind==='impact'?.39:distant?2.3:kind==='shriek'?1.12:kind==='gasp'?.42:kind==='clap'?.16:.87
  const data=new Float32Array(Math.ceil(rate*duration))
  let peak=0
  const chest=resonator(158,98), shell=resonator(460,310), snap=resonator(2440,1450)
  const vowel=resonator(distant?725:915,distant?280:175)
  const throat=resonator(distant?1160:1420,245)
  const edge=resonator(2830,375)
  let phase=0,hiss=0,jitter=0,fractureEnvelope=0
  for(let i=0;i<data.length;i++){
    const t=i/rate,u=t/duration,n=noise()
    let sample:number
    if(kind==='gasp'){
      hiss=.9*hiss+.1*n
      const env=Math.min(1,t/.04)*Math.min(1,(duration-t)/.16)
      sample=(hiss*1.4+n*.35)*env*(.7+.3*Math.sin(t*38))
    }else if(kind==='clap'){
      const crack=snap(n)*Math.exp(-48*t)
      const body=chest(n)*Math.exp(-28*t)
      sample=Math.tanh(1.6*crack+1.1*body)*Math.min(1,t*2200)
    }else if(kind==='impact'){
      // Short falling fundamental, hollow midrange and a staggered, granular crack.
      phase+=tau*(51+188*Math.exp(-t*49))/rate
      const rough=(1+.78*noise())*n
      const fracture=(1+Math.sin(t*340)*.51+Math.sin(t*870)*.36)*Math.exp(-32*t)
      const thud=(Math.sin(phase)+.32*Math.sin(phase*1.98))*Math.exp(-15*t)
      const pulp=chest(rough)*1.18*Math.exp(-19*t)+shell(n)*fracture
      // Fractures trail the transient, with a second short cluster as it compresses.
      fractureEnvelope*=.972
      if(t<.093 && noise()>.976)fractureEnvelope=(1-t*7)*(.65+.35*noise())
      const crack=snap(rough)*(1.2*Math.exp(-190*t)+.91*fracture+1.65*fractureEnvelope)
      sample=Math.tanh(1.05*thud+1.45*pulp+1.75*crack)*Math.min(1,t*1700)
    }else{
      // A diffuse open vowel from the cheap seats. Nearby voices have pulsed
      // glottal excitation, breath, pitch breaks and independent downward slides.
      hiss=.94*hiss+.06*n
      jitter=.987*jitter+.013*noise()
      const high=kind==='shriek'
      const bend=high ? .58*Math.min(1,u*10)-.68*u*u-.09*Math.sin(t*17)
        : .36*Math.min(1,u*5)-.7*u*u+.08*Math.sin(t*14)
      const f=(high?563:295)*(1+bend+.037*Math.sin(t*37)+.51*jitter)
      phase=(phase+f/rate)%1
      const pulse=phase<.26?Math.sin(phase*Math.PI/.26):0
      const source=distant?n+hiss*3:pulse-.165+n*(.14+.18*u+.22*Math.abs(jitter))
      const ah=vowel(source)+.87*throat(source)+.8*edge(source)
      const attack=Math.min(1,u/(distant?.19:.085))
      const tail=Math.min(1,(1-u)/(distant?.58:.49))
      sample=(ah+(distant?.24*hiss:.018*n))*attack*tail*(.86+.14*Math.sin(t*29))
    }
    data[i]=sample
    peak=Math.max(peak,Math.abs(sample))
  }
  for(let i=0;i<data.length;i++)data[i]*=.96/peak
  return data
}

export function createStandSound(ctx:AudioContext,dest:AudioNode){
  const bank=new Map<Voice,AudioBuffer>()
  const active=new Set<AudioBufferSourceNode>()
  let last=-Infinity,lastCry=-Infinity
  function play(kind:Voice,when:number,level:number,pitch:number,pan:number){
    let buffer=bank.get(kind)
    if(!buffer){
      const samples=standSamples(kind)
      buffer=ctx.createBuffer(1,samples.length,rate)
      buffer.getChannelData(0).set(samples)
      bank.set(kind,buffer)
    }
    const src=ctx.createBufferSource(), gain=ctx.createGain()
    src.buffer=buffer
    if(src.playbackRate)src.playbackRate.value=pitch
    gain.gain.value=level
    const stereo=ctx.createStereoPanner?.()
    src.connect(gain)
    if(stereo){
      stereo.pan.value=pan
      gain.connect(stereo)
      stereo.connect(dest)
    }else gain.connect(dest)
    active.add(src)
    src.onended=()=>{
      active.delete(src)
      src.disconnect()
      gain.disconnect()
      stereo?.disconnect()
    }
    src.start(when)
    src.stop(when+buffer.duration/pitch+.01)
  }
  return {
    hit(e:GameEvent,weight:BallWeight){
      const t=ctx.currentTime
      const seat=e.seat??0
      const side=Math.max(-.78,Math.min(.78,(e.pos?.x??0)/34))
      const drift=1+((seat*13)%17-8)*.009
      const rapid=t-last<.19
      play('impact',t,rapid?.53:.83,(1+(12-weight)*.032)*drift,side*.57)
      if(t-last>.95){
        play('gallery',t+.068,.205,.97,-.68)
        play('gallery',t+.105,.20,1.06,.68)
      }
      if(t-lastCry>.29){
        const first=!Number.isFinite(lastCry)
        play(seat%2?'yell':'shriek',t+.074,.15,drift,side)
        if(first)play(seat%2?'shriek':'yell',t+.211,.11,1.04/drift,side*.6)
        lastCry=t
      }
      last=t
    },
    gasp(when=ctx.currentTime,level=.22,pan=0){
      play('gasp',when,level,.98,pan)
    },
    clap(when=ctx.currentTime,level=.28,pan=.12){
      play('clap',when,level,1.02,pan)
    },
    reset(){
      last=lastCry=-Infinity
      for(const src of active)src.stop()
      active.clear()
    },
  }
}
