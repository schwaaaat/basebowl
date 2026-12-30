// Original synthesized Channel 07 sound effects, shared by live and offline
// playback. Each sound has a preparation, an impact and a title sting.
import {speechStart,extractionTitle,extractionOff} from './extraction'
import {matinee} from './matinee'
import {newsreel} from './newsreel'
import {nature} from './nature'
import {partyCallStart} from './features'
import {strikeChorus} from './strikeChorus'
export const effects=[...matinee.map(e=>e.sound),'vest','crossing','pond','terminal','automation','crash','zap','splash','bell','saw','boom','ghost','pop','cash','bounce','glass','whoosh','proposal','meteor','fix','chopper','nursery','coconut','candy','rescue',...newsreel.map(e=>e.sound),...nature.map(e=>e.sound)] as const
export type Foley = typeof effects[number]
type VoiceCue='flock'|'smile'|'toss'|'heads'|'again'|'customs'|'mission'|'wait'|'vault'|'migration'|'chopper'|'vest'|'strike'
const narration:Partial<Record<VoiceCue,string>>={}
export function setNarration(kind:VoiceCue,data:string){narration[kind]=data}

export function playFoley(ctx:BaseAudioContext,destination:AudioNode,kind:Foley,offset=0){
  const start=ctx.currentTime-offset
  let stopped=false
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
  const archive=newsreel.some(e=>e.sound===kind)
  let title=archive?7.57:2.55,off=archive?9.16:3.67
  // Keep the environmental sound audible between transients. Starting the
  // noise part-way through the buffer avoids a repeated flutter on each swell.
  function bed(sec:number,len:number,from:number,to:number,level:number){
    const skip=Math.max(0,ctx.currentTime-start-sec)
    if(skip>=len)return
    const src=ctx.createBufferSource(),env=ctx.createGain(),filter=ctx.createBiquadFilter()
    src.buffer=noise
    src.loop=true
    filter.type='bandpass'
    filter.Q.value=.68
    const at=Math.max(ctx.currentTime,start+sec),end=at+len-skip
    filter.frequency.setValueAtTime(from*(to/from)**(skip/len),at)
    filter.frequency.exponentialRampToValueAtTime(to,end)
    env.gain.setValueAtTime(0,at)
    env.gain.linearRampToValueAtTime(level,at+Math.min(.12,(end-at)*.25))
    env.gain.linearRampToValueAtTime(level*.79,end-(end-at)*.4)
    env.gain.linearRampToValueAtTime(0,end)
    src.connect(filter).connect(env).connect(out)
    src.start(at,(sec*.71+skip)%1)
    src.stop(end)
    nodes.push(src)
  }
  function crowd(sec:number){
    bed(sec,1.42,880,383,.28)
    for(let j=0;j<16;j++){
      const f=343+Math.sin(j*31)*157
      voice(sec+.043*j,.93,f,f*(j%3?1.44:.73),.032,'triangle',.24)
      voice(sec+.067*j,.14,1530+97*j,550,.16)
    }
  }
  function boom(sec:number){
    knock(sec,111,.73)
    voice(sec,.83,2540,145,.91)
    bed(sec+.05,1.83,390,58,.76)
    voice(sec,1.12,96,29,.61,'sine')
    for(let i=0;i<9;i++)knock(sec+.08+i*i*.019,130+71*Math.sin(i*21),.21-i*.012)
  }
  function say(key:VoiceCue,seconds:number,rate=1){
    const track=narration[key]
    if(!track||stopped)return
    const cue=start+seconds
    const bytes=Uint8Array.from(atob(track.slice(track.indexOf(',')+1)),ch=>ch.charCodeAt(0))
    void ctx.decodeAudioData(bytes.buffer).then(buffer=>{
      const now=ctx.currentTime
      const elapsed=Math.max(0,now-cue)*rate
      if(stopped||elapsed>=buffer.duration)return
      const src=ctx.createBufferSource()
      src.buffer=buffer
      src.connect(out)
      src.playbackRate.value=rate
      src.start(Math.max(now,cue),elapsed)
      nodes.push(src)
    }).catch(()=>{/* Keep playing the animation if decoding fails. */})
  }
  function payoff(spare=false){
    title=10.57;off=12.81
    if(spare){ring(9.54,1090,.16);return}
    for(let j=0;j<10;j++)knock(8.25+j*.041,233+53*Math.sin(17*j),.14)
    say('strike',9.48)
  }
  switch(kind){
    case 'freeway':
      bed(.02,7.96,166,712,.3)
      for(let j=0;j<12;j++)ring(1.16+j*.23,870+j*42,.036)
      knock(3.82,528);bed(3.82,.44,4100,384,.43)
      for(let j=0;j<3;j++)knock(4.63+j*.96,98,.57)
      voice(6.6,1.63,371,893,.19,'sawtooth',1.2)
      boom(8.25);payoff()
      break
    case 'heist':
      for(let j=0;j<7;j++)voice(.11+j*.41,.24,1511,112,.12,'triangle')
      bed(3.17,1.79,791,3100,.32);knock(4.91,134)
      say('vault',5.05);bed(5.12,1.91,271,53,.27)
      bed(7.26,1.11,76,1058,.43);payoff()
      break
    case 'beam':
      bed(.05,9.35,325,841,.17)
      for(let j=0;j<4;j++)ring(.55+j*1.33,420+j*103,.033)
      knock(6.87,237)
      bed(7.23,1.54,73,1864,.51)
      for(let j=0;j<10;j++)voice(8.26+j*.052,1.15,950+71*j,127,.055,'triangle')
      payoff()
      break
    case 'harbor':
      bed(.03,4.74,156,1996,.36)
      for(let j=0;j<5;j++)voice(.23+j*.17,4,74+j*4,224+j*12,.056,'sawtooth',3)
      bed(4.85,3.41,97,671,.36)
      for(let j=0;j<4;j++)ring(4.95+j*.82,844,.061)
      boom(8.25);boom(8.87);payoff()
      break
    case 'heaven':
      bed(.03,6.8,512,1680,.115)
      for(const f of [196,294,392])voice(1.15,6.17,f*.99,f,.105,'sawtooth',2.7)
      ring(5.91,1352,.15);voice(7.36,.9,1340,64,.33,'triangle')
      boom(8.25);payoff()
      break
    case 'sedan':
      bed(.04,2.35,2700,1397,.21)
      bed(1.81,2.44,193,91,.36);knock(4.06,83)
      voice(4.85,1.61,185,134,.084,'sawtooth')
      knock(8.25,172,.75);voice(8.25,.53,3860,101,.74)
      bed(8.55,3.9,3180,1670,.21);payoff(true)
      break
    case 'banquet':
      bed(.15,4.8,1290,2600,.12)
      for(let j=0;j<10;j++)voice(.36+j*.39,.15,430,842,.067,'sine')
      for(let j=0;j<4;j++)ring(5.6+j*.18,1044+j*173,.074)
      knock(7.08,230);ring(9.31,1950,.066);payoff()
      break
    case 'portrait':
      say('smile',.72);knock(4.45,470)
      for(let i=0;i<4;i++)voice(5+i*.76,.13,1150,1150,.084,'sine')
      boom(8.25);payoff()
      break
    case 'penguins':
      say('flock',1.45);bed(.1,7.92,220,482,.125)
      bed(6.94,2.85,313,2570,.37)
      knock(8.84,105,.63);payoff()
      break
    case 'asteroid':
      bed(.06,3.2,73,241,.28)
      for(let i=0;i<5;i++)voice(.27+i*.55,.19,513,548,.095,'triangle')
      say('mission',3.6);crowd(6.31)
      voice(7.16,1.09,1151,57,.34,'triangle')
      boom(8.25);payoff()
      break
    case 'sale':
      bed(.06,5.42,313,611,.13)
      ring(5.55,680,.12);bed(5.7,3.9,162,566,.36)
      for(let j=0;j<32;j++)knock(6.35+j*.094,78+41*Math.sin(j*8),.06)
      payoff()
      break
    case 'coin':
      say('toss',.17);ring(1.19,1890,.11)
      say('heads',2.95);knock(4.71,367)
      say('again',5.78);ring(7.02,1750,.11)
      knock(8.25,104,.7);payoff(true)
      break
    case 'elevator':
      ring(.23,720,.12);bed(.25,1.62,143,309,.22)
      say('wait',1.96)
      for(let j=0;j<8;j++)knock(3.96+j*.24,578,.18)
      bed(6.91,1.43,568,159,.27)
      knock(8.26,133,.62);payoff(true)
      break
    case 'chair':
      bed(.02,7.7,62,92,.17)
      knock(2.43,134);knock(8.21,212,.51)
      for(let i=0;i<13;i++)voice(8.26+i*.074,.15,1820,114,.15,'sawtooth')
      voice(9.23,.29,378,37,.22,'triangle');payoff(true)
      break
    case 'suitcase':
      say('customs',.6)
      for(const s of [2.43,5.53]){
        knock(s,417);voice(s+.11,.78,556,163,.14,'triangle')
        ring(s+1.06,901,.082)
      }
      knock(8.24,130,.67);voice(8.25,.6,2910,134,.83)
      payoff(true)
      break
    case 'vest':
    case 'crossing':
    case 'pond':
    case 'terminal':{
      title=9.07;off=10.99
      if(kind==='vest'){
        say('vest',partyCallStart)
        bed(.02,5.85,412,172,.12)
        for(let j=0;j<9;j++)knock(.15+j*.36,125,.18)
        for(let j=0;j<4;j++)voice(2.42+j*.4,.11,1285,1220,.12,'sine')
        boom(6.28)
      }else if(kind==='crossing'){
        bed(.05,6.42,122,635,.24)
        voice(.03,1.93,61,108,.12,'sawtooth',.42)
        knock(2.64,216,.27);ring(3.89,966,.14)
        for(let j=0;j<10;j++)voice(4.35+j*.153,.19,680+j*45,321+j*27,.12,'sawtooth')
        voice(5.84,.94,1181,166,.24,'triangle',.43)
        bed(6.08,.91,431,3214,.53)
      }else if(kind==='pond'){
        bed(.03,3.85,512,312,.12)
        knock(.8,975,.14);bed(.84,2.97,4200,1810,.31)
        voice(2.19,1.62,423,95,.13,'sine')
        bed(3.86,.65,2312,147,.51)
        for(let j=0;j<14;j++)voice(3.94+j*.105,.17,221+j*11,710,.08,'sine')
        boom(5.5);bed(6.43,1.51,543,3100,.35)
      }else{
        bed(.05,5.72,417,641,.13)
        for(let j=0;j<11;j++)knock(.32+j*.44,154,.09)
        for(let j=0;j<2;j++)voice(.34+j*.27,.22,498,503,.1,'triangle')
        voice(5.8,1,72,1064,.19,'sawtooth',.89)
        knock(6.87,132,.74);voice(6.87,.55,4200,93,.82)
        bed(6.93,.72,2002,371,.41);knock(7.71,94,.51)
        ring(8.05,1110,.16)
      }
      if(kind!=='terminal'){
        for(let j=0;j<10;j++){
          const sec=kind==='pond'?6.56+j*.108:kind==='vest'?6.28+j*.049:6.27+j*.038
          if(kind==='pond')voice(sec,.19,241+j*23,850,.15,'sine')
          else knock(sec,304+99*Math.sin(j*21),.16)
        }
        say('strike',8,kind==='pond'?.9:kind==='crossing'?1.08:1)
      }
      break
    }
    case 'migration':{
      say('migration',0)
      title=12.12;off=14.65
      bed(.1,11.61,734,223,.09)
      for(let j=0;j<26;j++)voice(.1+j*.14,.11,166,53,.09,'triangle')
      bed(4.11,1.52,182,93,.165)
      for(let j=0;j<3;j++){
        const s=6.24+j*.55
        bed(s-.16,.8,3100,324,.29);knock(s,159,.34)
        for(let i=0;i<8;i++)voice(s+i*.044,.09,1230+i*237,295,.21)
      }
      for(let j=0;j<17;j++)knock(9.69+j*.054,312+63*Math.sin(17*j),.06)
      break
    }
    case 'automation':
      title=10.57;off=13.45
      for(let i=0;i<18;i++)voice(.1+i*.09,.08,410+i*55,880,.09,'triangle')
      voice(1.77,.6,780,1900,.22,'sine')
      for(let i=0;i<3;i++)voice(2.6+i*.12,.35,244,85,.13,'sawtooth')
      voice(3.37,.8,132,74,.19,'triangle')
      for(let i=0;i<3;i++){
        const s=4.7+i*.81
        voice(s,2.3,76,215,.14,'sawtooth')
        // The ball gains 168 pixels per second on the fleeing pins.
        for(let j=0;j<4;j++){
          const hit=s+(169+70*j+13*i*.81-35*(.46+i*.26))/168
          if(hit>=8.45)continue
          voice(hit,.42,212,32,.52,'sine')
          for(let k=0;k<8;k++)voice(hit+.012*k,.09,1630+401*k,135,.065,'square')
        }
      }
      for(let i=0;i<24;i++)voice(8.46+i*.055,.51,132+i*7,36,.24,'triangle')
      voice(12.24,.31,970,970,.17,'sine')
      break
    case 'orca':
      title=7.55;off=9.16
      bed(.03,8.92,413,157,.12)
      bed(.1,.79,240,820,.17)
      // Two side-eyes, each with its own opinion.
      bed(.96,.35,1900,420,.22)
      voice(1.29,.28,212,151,.2,'triangle')
      voice(2.02,.14,612,548,.14,'triangle');voice(2.19,.2,520,431,.13,'triangle')
      // The pod keeps time, then sprints.
      for(let j=0;j<8;j++)voice(2.6+j*.142,.083,1640,1210,.075,'sine')
      for(let j=0;j<3;j++)voice(2.67+j*.333,.43,74+j*9,112+j*12,.17,'sine')
      bed(3.67,.79,190,2350,.4)
      for(let j=0;j<9;j++){knock(3.82+j*.052,410+37*(j%4),.28);ring(3.83+j*.059,1290+j*143,.05)}
      bed(3.85,1,2900,480,.2)
      bed(5.42,1.1,170,2700,.47)
      voice(6,.48,1240,310,.14,'triangle')
      bed(6.48,.38,2600,420,.31);knock(6.48,168,.4)
      bed(6.98,.46,320,2500,.4)
      knock(7.27,96,.85);knock(7.29,430,.4)
      for(let j=0;j<5;j++)knock(7.64+Math.abs(j-2)*.075,236+j*21,.12)
      voice(7.92,.175,128,83,.23,'sawtooth')
      break
    case 'cigar':
      bed(1.34,2.14,1990,347,.19)
      for(let j=0;j<8;j++)voice(1.41+j*.25,.12,1830,315,.17)
      knock(4.98,240)
      bed(5.04,1.77,2780,617,.21)
      voice(6.34,.57,471,970,.11,'triangle')
      break
    case 'powder':
      for(let j=0;j<12;j++)knock(1.62+j*.149,498,.15)
      bed(4.16,1.56,470,2672,.53)
      for(let j=0;j<3;j++)voice(5.87+j*.21,.27,217,909,.18,'triangle')
      break
    case 'motorcade':
      title=10.62;off=12.82
      crowd(.1);bed(.3,2.86,94,231,.29)
      for(const sec of [3.44,3.62,4.49])knock(sec,451,.17)
      for(const sec of [4.74,5.59]){
        voice(sec,.37,4180,179,.88)
        knock(sec,184,.67);knock(sec+.19,498)
        bed(sec+.07,.6,1628,241,.26)
      }
      bed(6.42,.98,520,2170,.31)
      voice(6.43,.96,349,1314,.073,'sawtooth')
      for(const sec of [7.7,8.82]){
        bed(sec-.22,.45,267,1803,.47)
        knock(sec+.1,78,.71)
      }
      bed(9.53,1.13,820,187,.27)
      knock(10.48,352,.32)
      voice(10.9,.33,2780,540,.19,'triangle')
      break
    case 'moonset':
      bed(.18,2.83,3200,1480,.097)
      for(const sec of [.37,1.44,2.84])voice(sec,.17,1280,1260,.09,'sine')
      bed(3.26,1.12,95,1606,.42)
      for(let i=0;i<15;i++)voice(3.37+i*.13,.09,421,80,.23)
      knock(5.61,330,.76);ring(5.66,1291,.07)
      break
    case 'copper':
      bed(.91,.92,194,551,.31)
      knock(1.85,280);voice(1.96,.46,512,77,.1,'square')
      for(let j=0;j<15;j++)voice(3.71+j*.127,.11,2580,723,.28)
      knock(5.85,128,.51);ring(6.5,1120)
      break
    case 'sortie':case 'airshow':case 'dirigible':case 'disposal':{
      if(kind==='disposal'){
        for(const s of [.18,1.18,2.18,3.18,3.51])voice(s,.11,1274,1274,.14,'sine')
        knock(3.86,511,.2);ring(4.28,843)
        voice(5.13,.18,1800,1520,.13,'square')
        ring(6.94,505)
      }else if(kind==='dirigible'){
        crowd(.32);bed(.02,3.78,73,137,.29);bed(3.39,2.12,2600,310,.52)
      }else{
        if(kind==='sortie'){
          knock(1.71,263);voice(1.8,.2,768,1390,.11,'triangle')
        }else crowd(.09)
        const s=kind==='sortie'?2.32:.46
        bed(s,4.31-s,247,1490,.31)
        voice(s,4.32-s,231,989,.063,'triangle',.53)
        bed(4.37,1.33,930,164,.32)
        voice(4.51,1.12,1122,89,.14,'triangle')
      }
      boom(kind==='disposal'?5.37:kind==='dirigible'?4.67:5.62)
      break
    }
    case 'choir':{
      bed(1.12,2.21,91,212,.35)
      for(let i=0;i<10;i++)knock(3.24+i*.053,310+101*Math.sin(56*i),.24)
      const delta=Math.max(0,offset-5.11)
      if(delta<1.55){
        const src=ctx.createBufferSource()
        src.buffer=strikeChorus(ctx)
        src.connect(out)
        src.start(Math.max(ctx.currentTime,start+5.11),delta)
        nodes.push(src)
      }
      break
    }
    case 'oxygen':
      bed(.12,6.7,387,1810,.119)
      for(let i=0;i<32;i++)voice(.22+i*.161,.14,186+120*Math.sin(i*21),981,.14,'sine')
      for(let i=0;i<6;i++)voice(3.65+i*.27,.65,352+i*32,63,.113,'triangle')
      ring(5.88,1573,.086)
      break
    case 'hatch':
      for(let j=0;j<5;j++){
        voice(.21+j*.26,2.24,221+j*7,279,.023,'sawtooth',.32)
        voice(1.66+j*.23,.17,622,177,.17,'sine')
        knock(4.45+j*.19,413,.17)
        voice(4.52+j*.19,.22,682,1536,.13,'sine')
      }
      voice(5.45,.71,142,38,.21,'triangle')
      break
    case 'liner':
      bed(.03,8.56,509,218,.18)
      for(const f of [98,147,195])voice(.46,1.58,f,f*.98,.1,'triangle',.18)
      knock(2.07,96,.72);bed(2.1,1.67,2840,140,.47)
      voice(2.2,2.09,331,44,.087,'sawtooth')
      for(let i=0;i<7;i++)ring(5.51+i*.069,1441+241*i,.048)
      for(let i=0;i<6;i++)voice(6.36+i*.142,.17,188,461,.17,'sine')
      break
    case 'serial':
      for(let i=0;i<13;i++)voice(.98+i*.144,.169,710+i*42,660,.093,'triangle')
      bed(3.04,1.02,193,719,.36)
      voice(4.22,.52,611,123,.098,'square')
      bed(6.23,.6,122,574,.42)
      for(let i=0;i<3;i++)knock(6.52+.12*i,323+i*74,.47)
      break
    case 'river':
      for(const s of [.19,.63,1.02])voice(s,.41,533,925,.09,'triangle')
      knock(2.12,134);bed(2.62,1.2,138,1488,.29)
      bed(3.8,.82,2430,294,.56)
      for(let i=0;i<9;i++)voice(4.02+i*.134,.21,212+i*13,698,.157,'sine')
      knock(5.92,112,.6);ring(6.39,814)
      break
    case 'belt':
      for(let j=0;j<5;j++)ring(.25+j*.35,1317+j*64,.07)
      knock(2.49,141);bed(3.42,.73,324,1774,.26)
      voice(4.37,.23,407,3387,.46,'noise',.135);knock(4.55,262)
      voice(4.87,.46,82,1033,.13,'triangle');knock(5.39,131,.59)
      knock(6.62,87,.75)
      break
    case 'honeymoon':
      ring(.64,621,.17);ring(.95,487,.17)
      knock(2.18,134,.53)
      for(const sec of [2.42,2.7,4.91,5.18,5.47])voice(sec,.24,312,509,.075,'triangle')
      voice(3.37,.67,516,123,.13,'triangle')
      knock(5.78,118,.74);bed(5.82,.92,2470,410,.42)
      for(let i=0;i<7;i++)knock(5.84+i*.067,222+i*52,.17)
      break
    case 'nursery':
      title=6.06;off=7.33
      for(let j=0;j<4;j++)voice(.12+j*.73,.14,1030,1030,.12,'sine')
      bed(.36,1.14,158,583,.12)
      for(let j=0;j<3;j++)voice(1.1+.27*j,.31,850,530,.14,'triangle')
      ring(1.87,1693,.09)
      bed(2.25,.52,2710,159,.22)
      ring(2.73,1210,.21)
      voice(3.45,.81,433,48,.15,'sawtooth')
      knock(3.46,119,.58)
      voice(4.39,.41,166,641,.12,'triangle')
      knock(4.96,397,.18);ring(5.04,1527,.1)
      voice(5.3,.58,392,77,.12,'triangle')
      break
    case 'coconut':
      title=6.06;off=7.33
      for(const s of [.27,.51,1.19])knock(s,181,.54)
      bed(1.2,.36,940,150,.46)
      bed(2.11,3.98,781,231,.15)
      for(let j=0;j<3;j++)voice(2.26+.19*j,.21,920+j*71,1830,.07,'sine')
      for(let j=0;j<4;j++)voice(3.23+j*.19,.086,800+j*160,830+j*160,.083,'square')
      voice(4.21,.62,1427,158,.21,'sine')
      knock(4.86,207,.61);voice(4.87,.24,721,114,.23,'triangle')
      bed(5.16,.54,439,1604,.35)
      ring(5.66,1710,.081)
      break
    case 'candy':
      title=6.06;off=7.33
      crowd(.07)
      voice(.59,.74,140,1550,.31,'noise',.44)
      ring(2.14,1820,.093)
      voice(2.95,.29,260,940,.14,'triangle')
      bed(3.7,.4,132,1790,.52)
      knock(4.06,155,.73)
      voice(4.06,.32,2300,195,.74)
      for(let i=0;i<18;i++)ring(4.15+.045*i,1313+Math.sin(i*31)*679,.049)
      crowd(4.94)
      break
    case 'rescue':
      title=6.06;off=7.33
      bed(.01,1.92,727,416,.19)
      bed(.52,4.95,83,365,.3)
      for(let i=0;i<46;i++)voice(.64+i*.106,.138,129,61,.14,'triangle')
      voice(1.87,.12,915,1035,.11,'sine')
      voice(2.11,.21,512,278,.14,'triangle')
      voice(2.95,.65,554,165,.062,'sawtooth')
      knock(3.84,261)
      voice(3.95,1.13,127,416,.08,'sawtooth')
      voice(4.6,.4,170,705,.14,'triangle')
      knock(5.43,143,.22);ring(5.73,1154,.12)
      break
    case 'chopper':{
      say('chopper',speechStart)
      title=extractionTitle;off=extractionOff
      function rotor(start:number,duration:number,level:number){
        bed(start,duration,142,325,level*.55)
        for(let i=0;i<duration*12;i++){
          const s=start+i/12
          voice(s,.132,92+i*.44,46,level*(i%2?.31:.53),'triangle')
          voice(s,.103,520,167,level*.62)
        }
      }
      rotor(.03,2.23,.6)
      rotor(2.27,1.35,.21)
      for(let j=0;j<8;j++)voice(2.46+j*.134,.105,338+j*124,421+j*149,.11,'square')
      voice(2.69,.95,135,1328,.094,'sawtooth',.85)
      knock(3.66,132,.63)
      bed(3.68,.87,2600,120,.39)
      for(let j=0;j<13;j++)voice(3.7+j*.091,.19,2016-j*78,331+j*47,.19,'triangle')
      for(let j=0;j<7;j++)voice(4.52+j*.117,.19,121+j*53,594-j*34,.11,'sine')
      voice(4.88,.94,740,145,.066,'sawtooth')
      knock(5.86,253);ring(5.92,768,.16)
      voice(6.18,1.23,74,357,.08,'sawtooth',.27)
      rotor(6.31,1.16,.34)
      rotor(7.49,1.31,.64)
      voice(7.7,.99,157,520,.45,'noise',.64)
      knock(9.24,253,.22)
      ring(9.48,1540,.18);ring(9.58,2293,.13)
      break
    }
    case 'proposal':
      title=6.06;off=7.33
      crowd(.14)
      voice(.43,.61,730,1820,.43,'noise',.46)
      knock(1.59,413,.22)
      ring(1.68,1690,.12)
      ring(1.79,2380,.08)
      crowd(1.94)
      voice(2.7,.29,1320,120,.21,'triangle')
      voice(3.21,.98,128,960,.51,'noise',.85)
      voice(3.57,.71,274,1280,.15,'sawtooth',.67)
      knock(4.28,168,.88)
      voice(4.28,.48,1180,116,.89)
      bed(4.31,.63,380,138,.41)
      for(let i=0;i<8;i++)voice(4.31+i*i*.01,.11,4400,800,.23)
      ring(4.98,1540,.12)
      crowd(5.15)
      break
    case 'meteor':
      title=6.06;off=7.33
      for(let j=0;j<16;j++)voice(.55+j*.077,.14,151,58,.2-j*.008,'triangle')
      voice(.61,1,247,82,.35,'noise',.35)
      ring(1.82,338,.15)
      for(let j=0;j<4;j++)voice(2.14+.22*j,.24,1200+100*j,2400,.06,'sine')
      voice(3.2,.7,134,443,.14,'sawtooth',.09)
      voice(3.85,.91,246,2200,.73,'noise',.78)
      voice(3.95,.8,883,84,.16,'triangle',.63)
      bed(1.94,1.45,480,860,.091)
      bed(3.32,1.64,105,310,.33)
      knock(4.68,104,.84)
      voice(4.68,.85,2610,130,.9)
      bed(4.69,1.34,410,65,.88)
      voice(4.69,1.32,83,34,.53,'sine',.12)
      for(let j=0;j<6;j++)voice(4.8+j*.118,.56,158-14*j,33,.15,'triangle',.027)
      ring(5.5,872,.065)
      break
    case 'fix':
      title=6.06;off=7.33
      for(let j=0;j<7;j++)voice(j*.23,.26,81,79,.055,'triangle',.07)
      voice(.68,.78,260,914,.31,'noise',.5)
      knock(1.34,129)
      for(let j=0;j<4;j++)ring(1.41+j*.061,1673+127*j,.066)
      voice(2.43,.44,154,54,.13,'sawtooth')
      knock(2.86,202)
      voice(2.92,.14,1088,1088,.13,'sine')
      voice(3.11,.14,1088,1088,.13,'sine')
      voice(3.63,.45,390,83,.15,'sawtooth')
      knock(4.04,143)
      voice(4.05,.52,171,410,.31,'noise',.4)
      knock(4.52,135,.78)
      voice(4.52,.46,2300,240,.71)
      for(let i=0;i<9;i++){
        const s=4.54+i*.026+i*i*.008
        const pitch=314+Math.sin(i*17)*114
        knock(s,pitch,.22)
        voice(s,.16,pitch*2.7,pitch*2.5,.17,'triangle')
        voice(s+.022,.23,pitch*5,pitch*4,.11,'sine')
      }
      ring(4.6,790,.15)
      knock(5.91,190,.5)
      break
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
  if(kind!=='choir'){
    voice(title-.34,.39,250,2450,.28,'noise',.24)
    knock(title,117,.52)
    ring(title+.06,1255,.082)
  }
  voice(off,.16,520,71,.1,'triangle')
  return ()=>{
    stopped=true
    out.disconnect()
    for(const node of nodes)node.stop()
  }
}
