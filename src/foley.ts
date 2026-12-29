// Original synthesized Channel 07 sound effects, shared by live and offline
// playback. Each sound has a preparation, an impact and a title sting.
export const effects=['crash','zap','splash','bell','saw','boom','ghost','pop','cash','bounce','glass','whoosh'] as const
export type Foley = typeof effects[number]

export function playFoley(ctx:BaseAudioContext,destination:AudioNode,kind:Foley,offset=0){
  const start=ctx.currentTime-offset
  const nodes:AudioScheduledSourceNode[]=[]
  const out=ctx.createGain()
  out.gain.value=.63
  out.connect(destination)
  const noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
  const samples=noise.getChannelData(0)
  let seed=711
  for(let i=0;i<samples.length;i++){
    seed=(seed*16807)%2147483647
    samples[i]=seed/1073741824-1
  }
  function voice(sec:number,len:number,f0:number,f1:number,vol:number,type:OscillatorType|'noise'='noise',attack=.004){
    const at=start+sec
    if(at<ctx.currentTime-.015)return
    let src:AudioScheduledSourceNode
    let hz:AudioParam
    const env=ctx.createGain()
    if(type==='noise'){
      const s=ctx.createBufferSource()
      s.buffer=noise
      const f=ctx.createBiquadFilter()
      f.type='bandpass'
      f.Q.value=.9
      s.connect(f);f.connect(env)
      src=s;hz=f.frequency
    }else{
      const o=ctx.createOscillator()
      o.type=type
      o.connect(env)
      src=o;hz=o.frequency
    }
    hz.setValueAtTime(f0,at)
    hz.exponentialRampToValueAtTime(f1,at+len)
    env.gain.setValueAtTime(.0001,at)
    env.gain.exponentialRampToValueAtTime(vol,at+attack)
    env.gain.exponentialRampToValueAtTime(.0001,at+len)
    env.connect(out)
    src.start(at)
    src.stop(at+len+.01)
    nodes.push(src)
  }
  const knock=(s:number,f:number,v=.42)=>{
    voice(s,.34,f,f*.29,v,'sine')
    voice(s,.17,3100,170,.34)
  }
  const ring=(s:number,f:number,v=.18)=>{
    for(const n of [1,2.08,3.66])voice(s,1.02/n,f*n,f*n*.99,v/n,'sine')
  }
  voice(.055,.13,2000,210,.23)
  const hit=1.76
  switch(kind){
    case 'crash':case 'boom':case 'glass':
      voice(.55,1,155,62,.32,'noise',.68)
      voice(1.17,.58,530,2600,.31,'noise',.42)
      knock(hit,kind==='boom'?83:137,.7)
      voice(hit,.94,kind==='glass'?6400:790,92,.88)
      for(let i=0;i<10;i++){
        const s=hit+.03+i*i*.007
        if(kind==='glass')ring(s,1420+900*Math.sin(21*i),.062)
        else knock(s,236+119*Math.sin(21*i),.16/(1+.4*i))
      }
      break
    case 'splash':case 'pop':case 'bounce':
      for(let i=0;i<4;i++)knock(.21+i*.34,114+i*53,.25)
      if(kind==='splash')voice(hit,.93,3140,240,.58)
      for(let i=0;i<7;i++){
        const f=200+113*i
        voice(hit+i*.097,.19,f,kind==='bounce'?f*.47:f*3,.23/(1+i*.24),'sine')
      }
      break
    case 'bell':case 'cash':
      for(let i=0;i<7;i++)voice(.36+i*.17,.08,1120+i*143,230,.25)
      knock(hit,350)
      ring(hit+.018,kind==='cash'?1550:730,.23)
      if(kind==='cash')for(let i=0;i<6;i++)ring(hit+.11+i*.065,1400+i*172,.05)
      break
    case 'zap':case 'saw':
      for(let i=0;i<12;i++)voice(.48+i*.097,.11,kind==='saw'?76+i*10:600,kind==='saw'?67+i*7:1050,.065,'sawtooth')
      voice(hit,.55,1500,54,.18,'triangle')
      voice(hit,.5,5400,410,.43)
      break
    case 'ghost':case 'whoosh':
      voice(.51,.98,221,1560,.35,'noise',.62)
      if(kind==='ghost'){
        voice(.39,.95,240,610,.17,'sine',.49)
        voice(1.24,.94,610,157,.18,'sine',.14)
      }
      voice(1.19,.88,104,2820,.69,'noise',.52)
      knock(hit,184)
      break
  }
  voice(2.21,.39,250,2450,.28,'noise',.24)
  knock(2.55,117,.52)
  ring(2.61,1255,.082)
  voice(3.67,.16,520,71,.1,'triangle')
  return ()=>{
    out.disconnect()
    for(const node of nodes)node.stop()
  }
}
