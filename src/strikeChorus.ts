// A short sung scoreboard call. Three voiced oscillators run through moving
// vocal-tract resonances. The consonants stay unpitched and in the center.
export function strikeChorus(ctx:BaseAudioContext){
  const rate=ctx.sampleRate
  const buffer=ctx.createBuffer(1,Math.round(rate*1.55),rate)
  const data=buffer.getChannelData(0)
  const {sin,cos,exp,PI}=Math
  const tau=2*PI
  const phases=[0,.7,1.3]
  const gains=[.54,.24,.2]
  const formants=[[390,1100,1560],[795,1240,2820],[304,2230,2950]]
  let seed=1147,prev=0
  for(let i=0;i<data.length;i++){
    const t=i/rate
    const ramp=(a:number,b:number)=>Math.max(0,Math.min(1,(t-a)/(b-a)))
    const gate=(a:number,b:number,d=.015)=>ramp(a,a+d)*(1-ramp(b-d,b))
    seed=seed*16807%2147483647
    const noise=seed/1073741824-1
    const hiss=noise-prev
    prev=noise
    let v=hiss*.19*gate(0,.158)+noise*.32*gate(.178,.231,.006)+hiss*.19*gate(1.302,1.399,.006)
    const up=ramp(.722,.787)
    const attack=ramp(.23,.352)
    const close=ramp(1.01,1.246)
    for(let j=0;j<3;j++){
      const freq=([212,267,159][j]*(1-up)+[424,318,267][j]*up)*(.89+.11*attack+.009*sin(35*t+j))
      phases[j]+=tau*freq/rate
      let sample=0
      for(let k=1;k<=19;k++){
        const f=freq*k
        let amp=.12/k
        for(let g=0;g<3;g++){
          const center=(formants[0][g]*(1-attack)+formants[1][g]*attack)*(1-close)+formants[2][g]*close
          amp+=[.86,.49,.21][g]*exp(-(((f-center)/(128+44*g))**2))
        }
        sample+=sin(phases[j]*k)*amp/(1+.09*k)
      }
      v+=gains[j]*sample*gate(.206+.008*j,1.287,.042)
    }
    // A kick, rim shot and a clipped electric-piano chord leave a hard gap
    // before the little subtitle.
    for(const hit of [.19,.777]){
      const u=t-hit
      if(u<0)continue
      v+=.28*exp(-15*u)*sin(tau*(77*u+1.3*(1-exp(-51*u))))
      v+=.22*noise*exp(-24*u)
    }
    for(const f of [106,212,267,318,400]){
      const u=t-.777
      if(u>=0)v+=.084*gate(.777,1.423)*exp(-3*u)*cos(tau*f*u+1.2*sin(tau*2*f*u)*exp(-12*u))
    }
    data[i]=Math.tanh(v*1.53)
  }
  return buffer
}
