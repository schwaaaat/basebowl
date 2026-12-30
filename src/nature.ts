import {lot,white,dark,red,gold,cos,sin,ease,sat} from './backlot'

export const nature=[
  {title:'RIVER CROSSING',cue:'out',sound:'migration'},
  {title:'ICE BREAKER',cue:'clear',sound:'orca'},
] as const

export function renderNature(c:CanvasRenderingContext2D,index:number,n:number){
  // The ten-second cut runs the original twelve-second choreography at 1.2x.
  const t=n*(index?12:16)
  const {box,line,path,oval,vertical,radial,label,transform,end,pin,ball,mono}=lot(c,n)
  const at=(s:number,d:number)=>ease((t-s)/d)
  const arch=(s:number,d:number)=>sin(Math.PI*sat((t-s)/d))
  const ink='#06162c',snow='#d6fcff'
  function caption(s:string){
    const w=Math.min(340,s.length*8+32)
    box(180-w/2,231,w,25,'#020c1bdd')
    label(s,180,244,14,white,w-12,mono)
  }
  function splash(x:number,y:number,u:number,w=1){
    if(!u||u>=1)return
    transform(x,y,w)
    for(let j=0;j<42;j++){
      const a=sin(7*j)*u
      oval(a*127,-(82+118*Math.abs(cos(19*j)))*u+177*u*u,1+3*(1-u),1+6*(1-u),snow)
    }
    end()
  }
  function sea(y:number,ice=false){
    box(0,y,360,280-y,vertical(y,270,ice?'#238cae':'#458879',ink))
    for(let j=0;j<72;j++){
      const x=181+198*sin(j*92+t*.34),h=y+((j*43)%(270-y))
      line(x-10,h,x+10,h+1,'#eeffeb55',1.7)
    }
  }
  function savannah(){
    box(0,0,360,270,vertical(0,156,'#da5334','#ffd67d','#c68937'))
    oval(260,66,36,36,'#fff8a3')
    path('M0 82 L57 48 L89 62 L167 32 L230 76 L288 53 L360 75 V128 H0Z','#b45b32')
    for(const x of [55,316]){
      path('M'+x+' 114 l-5 -39 -32 -21 34 13 30 -20 -26 30 8 37Z','#451f25')
      for(let j=0;j<7;j++)oval(x+41*sin(j*41),50+7*cos(j*62),26,10,'#402327')
    }
    box(0,96,360,174,vertical(96,270,'#eba341','#984025'))
    for(let j=0;j<95;j++){
      const x=(j*127)%360,y=108+(j*13)%151
      line(x,y,x-5,y-9,'#71403588',2)
    }
  }
  function herd(x:number,y:number,s:number,panic=false){
    transform(x,y,s,.08*sin(t*12+x))
    for(const d of [-1,1]){
      transform(d*21,-100,1,d*.3)
      path('M0 3 Q14 -19 1 -40 Q6 -21 -7 3Z','#4b2921',ink,2)
      end()
      const k=sin(t*14)*12*d
      line(d*11,-15,d*13+k,12,ink,5)
    }
    pin(0,0,1,panic?'shock':'look')
    for(let i=0;i<3;i++)line(-19,-42+i*13,-7,-36+i*13,'#74432a',4)
    end()
  }
  function gator(x:number,y:number,s:number,bite:number){
    transform(x,y,s)
    path('M26 6 Q80 -16 125 12 Q85 10 38 29Z','#39884a',ink,3)
    ball(0,0,47,0,'#79a139')
    for(const d of [-1,1]){
      transform(-20,8,1,-d*.49*(1-bite))
      c.scale(1,d)
      path('M15 3 L-94 3 Q-112 8 -93 23 Q-65 35 17 24Z',vertical(3,32,'#275b3b','#98bb52'),ink,3)
      line(-91,4,8,4,'#d54e40',4)
      for(let j=0;j<8;j++){
        transform(-89+j*12,5)
        path('M0 2 L6 -12 L11 2Z',white,ink,1.3)
        end()
      }
      end()
    }
    for(const x of [-27,1]){
      oval(x,-32,13,14,gold,ink,3)
      oval(x-5,-31,3,10,ink)
    }
    end()
  }
  function scraps(x:number,y:number,u:number){
    for(let i=0;i<54;i++){
      const d=sin(i*17)
      transform(x+u*d*135,y-134*u+157*u*u+u*84*sin(71*i),1,i+t*7)
      path('M-4 -1 L0 -7 L6 1 L1 5Z',i%3?white:red,ink,1)
      end()
    }
  }
  if(!index){
    if(t<4.12){
      savannah()
      for(let i=0;i<10;i++){
        const row=i%3
        herd(132+114*at(0,4.5)-Math.floor(i/3)*39+13*row,132+40*row+3*sin(i*2+t*15),.42+.09*row)
      }
      path('M228 101 H360 V270 H162Z',vertical(100,270,'#599e8b','#17566a'))
      for(let i=0;i<17;i++)line(249+i*6,119+i*8,280+i*6,120+i*8,'#fff7',2)
      box(105,12,246,22,ink)
      label('DAVID ATTENBOWLO',226,24,15,gold,233,mono)
      caption(t<1.25?'Every year…':'ten pins attempt this river crossing.')
    }else if(t<5.74){
      sea(0)
      for(let j=0;j<5;j++){
        const x=(j*83+t*84)%430-27
        line(x,0,x+33,59,ink,10);line(x+34,54,x+53,51,ink,9)
      }
      gator(366-143*at(4.12,1.64),170-60*at(4.12,1.64),1.29,.68-at(4.2,1.4)*.65)
      for(let i=0;i<28;i++)oval(i*47%360,240-(t*39+17*i)%230,3,4,null,'#eaffff71',1)
      caption('Halfway across…')
    }else if(t<9.45){
      savannah();sea(87)
      for(let j=0;j<10;j++){
        const p=at(6.2+j*.142,.32)
        if(p<1)herd(37+j*32,161+sin(7*t+j)*7+137*p,.42,true)
      }
      for(let j=0;j<3;j++){
        const start=5.8+j*.55
        const u=at(start,.55)-at(start+.89,.67)
        const x=105+113*j,y=299-175*u
        gator(x,y,.78,at(start+.42,.13))
        if(t>start+.48&&t<start+1.4)scraps(x-42,y,sat((t-start-.48)/.85))
        splash(x,173,sat((t-start)/1.32))
      }
      sea(177)
      if(t<7.1)caption('the balligator strikes.')
      if(t>8.2)caption('All ten reach the other bank.')
    }else{
      savannah()
      for(let i=0;i<250;i++){
        const p=at(9.47+(i%23)*.042,.69)
        transform(20+i%10*35+14*sin(i*33),(-81+209*p)+26*(i%2)+13*cos(i*47),.87,i+4*p)
        path('M-5 -4 L5 -2 L8 6 L-7 5Z',i%5?white:red,ink,1.3)
        end()
      }
      if(t<12.08)caption(t<10.62?'All ten reach the other bank.':'In several hundred pieces.')
      if(t>11.1)label('10 / 10',178,84,31,white,152,mono,ink)
    }
    return
  }
  function polar(){
    box(0,0,360,270,vertical(0,167,'#285c97','#c2ffff'))
    path('M0 98 L74 38 L132 94 L267 61 L360 41 V155 H0Z','#8dbdd9')
    path('M0 98 L74 38 L56 72 L89 63 L132 94 L71 80Z',white)
    sea(111,true)
  }
  function seal(x:number,y:number,s:number,alarm:boolean){
    transform(x,y,s)
    path('M-4 -24 Q45 -37 72 -6 L91 -23 L89 1 L68 7 H-8Z','#779caa',ink,2)
    pin(0,0,1,alarm?'shock':'look')
    oval(-8,-79,5,4,ink)
    for(const d of [-1,1])for(let i=-1;i<2;i++)line(-8+d*6,-79,-8+d*27,-79+i*6,ink,1)
    oval(7,-12,10,17,'#779caa',ink,2)
    end()
  }
  /** Side view, facing right. A bowling ball first: seams, three holes where the blowhole goes. */
  function orca(x:number,y:number,r:number,{look=0,lid=0,bite=0,full=false,tip=0}={}){
    transform(x,y,r/50,tip)
    path('M-30 -34 Q-38 -92 -14 -104 Q-13 -64 9 -44Z',ink,'#28465f',2)
    path('M-40 22 Q-72 24 -78 46 Q-52 50 -30 38Z',ink,'#28465f',2)
    oval(0,0,50,50,radial(-17,-27,86,'#7fa6c4','#17324d',ink,'#040d1b'),dark,2.5)
    path('M-31 -36 Q-9 0 -31 36',null,'#ff6451',2)
    for(let i=-3;i<=3;i++)line(-24-i*i*.7,i*9-2,-17-i*i*.7,i*9+2,'#ff6451',2)
    for(const [u,v] of [[-9,-36],[4,-39],[-1,-28]] as const)oval(u,v,4.4,3.6,'#020712','#5f86a5',1)
    path('M-22 40 Q8 34 28 14 Q42 8 48 9 Q43 45 6 49.4 Q-10 49 -22 40Z',snow)
    transform(12,-19,1,-.34);oval(0,0,16,8,white);end()
    oval(27,-7,11.5,10.5,white,ink,2)
    oval(27+5.6*look,-6,4.6,6,ink)
    oval(26+5.6*look,-8.6,1.5,1.8,white)
    if(lid)path(`M14 -8 Q27 ${-21+lid*3} 40 -8 L40 ${-15+lid*11} Q27 ${-13+lid*12} 14 ${-15+lid*11}Z`,'#17324d',ink,1.5)
    if(bite>.04){
      transform(17,19)
      c.scale(1,bite)
      oval(0,0,32,25,'#71142d',ink,3)
      oval(2,13,17,9,'#e8607c')
      for(let i=0;i<7;i++)for(const d of [-1,1]){
        const u=-24+8*i,v=d*24*Math.sqrt(1-(u/33)**2)
        path(`M${u-4} ${v} L${u} ${v-d*10} L${u+4} ${v}Z`,white)
      }
      end()
    }else if(full){
      path('M10 19 Q29 31 45 11',null,ink,3)
      path('M45 11 Q49 8 48 4',null,ink,2)
    }else path('M16 21 Q33 21 47 9',null,ink,2.5)
    end()
  }
  /** A splash that starts already open, so its first frame is spray and not a block. */
  const spray=(s:number,d:number)=>{const u=sat((t-s)/d);return u>0&&u<1?.17+.83*u:0}
  /** From above, heading up the frame. */
  function swimmer(x:number,y:number,k:number,ang:number,beat:number){
    const w=8*sin(beat)
    oval(x,y+17*k,43*k,62*k,radial(x,y+15*k,62*k,'#5ff5dc99','#35c9c955','#1b8fae00'))
    transform(x,y,k,ang)
    path(`M-15 12 Q-10 46 ${w*.5-3} 66 L${w*.5+3} 66 Q10 46 15 12Z`,'#12384f','#69e6d6',1.5)
    path(`M${w*.5} 60 Q${w-20} 64 ${w-29} 82 Q${w-9} 76 ${w} 71 Q${w+9} 76 ${w+29} 82 Q${w+20} 64 ${w*.5} 60Z`,'#12384f','#69e6d6',1.5)
    for(const d of [-1,1])path(`M${d*17} 2 Q${d*44} 9 ${d*41} 31 Q${d*26} 25 ${d*14} 16Z`,'#12384f','#69e6d6',1.5)
    oval(0,0,25,25,radial(-8,-13,41,'#a9f7ee','#1f5d76','#0b2740'),'#69e6d6',1.5)
    for(const d of [-1,1]){
      path(`M${d*8} -23 Q${d*21} 0 ${d*8} 23`,null,'#ff8272',1.6)
      transform(d*13,-10,1,d*.45);oval(0,0,4.6,9,'#f4fffb');end()
    }
    for(const [u,v] of [[-4.5,-3],[4.5,-3],[0,4]] as const)oval(u,v,2.7,2.7,'#04121f')
    path('M-3.4 10 Q0 40 3.4 10Z','#071b2c')
    end()
  }
  /** The floe is one sheet until the wave runs under it. Then it is twelve. */
  function floe(crack:(row:number)=>number,rider:()=>void){
    const at4=(i:number,j:number)=>[44+i*68+(i%4?15*sin(i*41+j*67):9*sin(j*31)),-26+j*66+(j%3?13*cos(i*59+j*23):8*sin(i*47))] as const
    for(const layer of [0,1])for(let j=0;j<3;j++)for(let i=0;i<4;i++){
      const quad=[at4(i,j),at4(i+1,j),at4(i+1,j+1),at4(i,j+1)]
      const cx=quad.reduce((a,v)=>a+v[0],0)/4,cy=quad.reduce((a,v)=>a+v[1],0)/4,u=crack(j)
      const drift=u*(1+.55*sat((t-5)/1.3))
      transform(cx+(cx-180)*.17*drift,cy+(cy-66)*.2*drift+3*sin(t*5+i*2+j)*u,1-.05*u,(.13*sin(i*7+j*13)+.02*sin(t*4+i))*u)
      const d='M'+quad.map(([u,v])=>`${(u-cx).toFixed(1)} ${(v-cy).toFixed(1)}`).join(' L')+'Z'
      if(!layer){transform(0,7);path(d,'#58c6d4','#58c6d4',2);end()}
      else{
        path(d,vertical(-40,45,'#ffffff','#e4fbff'),u>.02?'#8fdde6':'#f3feff',u>.02?1.5:1.2)
        if(j===1&&i===2)rider()
      }
      end()
    }
  }
  if(t<1.15){
    // Nothing to see here. One tall fin goes by.
    polar()
    transform(180,135,1+.05*t);c.translate(-180,-135)
    path('M150 168 L171 146 L281 137 L339 150 L322 186 L176 192Z','#63cbd8',ink,2)
    path('M150 163 L171 143 L281 134 L339 146 L322 176 L176 182Z',snow)
    seal(238,155,.62,false)
    const x=-40+190*sat(t/1.15)
    path(`M${x-17} 192 Q${x-20} 133 ${x+5} 118 Q${x+1} 160 ${x+24} 192Z`,ink,'#28465f',2)
    sea(188,true)
    for(let j=0;j<3;j++)oval(x+3,191+j*4,31+j*17,3+j,null,'#e0ffff88',1.4)
    end()
  }else if(t<2.2){
    // The side-eye, from the water.
    polar()
    const up=at(1.15,.3),zoom=1+.1*at(1.6,.6)
    transform(150,150,zoom);c.translate(-150,-150)
    path('M243 171 L262 122 L361 96 V281 H233Z','#63cbd8',ink,2.5)
    path('M243 165 L262 119 L361 92 V160 L300 178Z',snow)
    orca(131,300-158*up,96,{look:at(1.52,.13),lid:.75*at(1.68,.14)})
    sea(203,true)
    for(let j=0;j<5;j++)oval(131,207+j*7,109+j*17+7*sin(t*4+j),4+j,null,'#d9ffff77',1.6)
    end()
  }else if(t<3.05){
    // The side-eye, returned.
    box(0,0,360,270,vertical(0,230,'#9ecbe6','#effeff'))
    path('M0 214 Q91 191 188 207 T360 197 V270 H0Z',snow)
    const wary=at(2.4,.14)
    transform(196,322,2.5+.13*at(2.25,.7),.04*sin(t*9)*wary)
    path('M-31 -20 Q47 -47 118 -13 L120 41 H-24Z','#779caa',ink,1.2)
    pin(0,0,1,'smug')
    // Repaint the eyes: heavy lids, pupils all the way over to the water.
    for(const d of [-1,1]){
      oval(d*8.5,-91,7.4,6.6,white,ink,1.3)
      oval(d*8.5-4.3*wary,-90.2,2.9,3.7,ink)
      path(`M${d*8.5-8} -91 Q${d*8.5} -102 ${d*8.5+8} -91 L${d*8.5+8} ${-94+2.7*wary} Q${d*8.5} ${-94+3.4*wary} ${d*8.5-8} ${-94+2.7*wary}Z`,'#b9cbd6',ink,.9)
    }
    oval(0,-80.5,4.4,3.2,ink)
    for(const d of [-1,1])for(let i=-1;i<2;i++)line(d*5,-79,d*24,-79+i*5,ink,.7)
    if(wary)path(`M25 ${-109+9*at(2.5,.5)} q-4 7 0 9 q4 -2 0 -9Z`,'#7fd8f5',ink,.8)
    end()
  }else if(t<6.35){
    // From the air. Five abreast, then flat out under the ice.
    const lead=246-42*sat((t-3.05)/1.4)-400*sat((t-4.45)/.95)
    const crest=lead-31
    transform(180,125,1+.09*at(3.05,3))
    c.translate(-180,-125)
    box(-20,-20,400,310,vertical(0,270,'#176d86','#0b4059','#072741'))
    for(let j=0;j<64;j++){
      const x=(j*73+11*sin(t+j))%390-10,y=(j*47+t*9)%300-15
      line(x,y,x+9,y-1.5,'#8fe4ea38',1.3)
    }
    for(let j=0;j<9;j++)oval(26+j*43+8*sin(j*9),212+37*sin(j*5),5+3*cos(j*3),4,snow,'#58c6d4',1.5)
    const pod=()=>{for(const j of [0,4,1,3,2])swimmer(180+(j-2)*47,lead+Math.abs(j-2)*9,.72,.02*sin(t*3+j),t*(t<4.45?9:19)+j*.5)}
    pod()
    if(crest>-60){
      for(let j=0;j<3;j++)path(`M${44-j*5} ${crest+27+j*9} Q180 ${crest-25+j*10} ${316+j*5} ${crest+27+j*9}`,null,['#ffffffdd','#c9fbff99','#8fe9f255'][j]!,[5,4,3][j])
    }
    const crack=(row:number)=>at([4.86,4.72,4.56][row]!,.42)
    floe(crack,()=>{
      transform(-9,9,.34,1.25+.5*sin(t*17)*crack(1)*(1-at(5.6,.5)))
      path('M-5 -6 Q41 -29 62 -3 L80 -16 L78 5 L60 9 H-5Z','#779caa',ink,3)
      pin(0,0,1,t>4.5?'shock':'look')
      end()
    })
    // The wave and the pod still show through the sheet.
    if(lead<205&&lead>-110){
      c.save();c.globalAlpha=.24;pod();c.restore()
      path(`M50 ${crest+26} Q180 ${crest-22} 310 ${crest+26}`,null,'#37bfd2aa',9)
    }
    // Pin swimmers slip between the orcas and disappear beneath the sheet.
    for(const j of [-1.5,-.5,.5,1.5]){
      const y=lead+Math.abs(j)*9+22
      transform(180+j*47,y,.49,.09*sin(t*13+j))
      c.globalAlpha=.9-.68*ease((205-y)/24)
      pin(0,0,1,'angry')
      for(const d of [-1,1])oval(12*d,8+5*sin(t*22+d),8,16,'#183652','#70e6dc',2)
      end()
    }
    // They regroup off to the left. The next wave comes from there.
    if(t>5.3)for(let j=0;j<5;j++)swimmer(402+j*43-560*sat((t-5.3)/1.05),226+5*sin(t*4+j),.62,-Math.PI/2+.05*sin(t*5+j),t*15+j*.5)
    for(let j=0;j<7;j++)splash(62+j*39,166-7*(j%2),spray(4.5+j*.025,.55),.36)
    end()
  }else if(t<8.05){
    // Second pass. The pod rides in its own wave.
    const w=-110+520*sat((t-6.5)/1.25)
    const top=(x:number)=>165-66*Math.exp(-(((x-w)/57)**2))+2.5*sin(x*.09+t*5)
    const sheet=(ink:string|CanvasGradient)=>{
      let d='M-10 280'
      for(let x=-10;x<=370;x+=6)d+=` L${x} ${top(x).toFixed(1)}`
      path(d+' L370 280Z',ink)
    }
    polar()
    const slope=Math.atan((top(226)-top(200))/26)
    const go=sat((t-7.18)/.6)
    sheet(vertical(90,270,'#54cfe0','#1f86a8',ink))
    for(let j=4;j>=0;j--){
      const x=w+27-39*j
      orca(x,top(x)+25,18.5,{look:.9,lid:.35,tip:Math.atan((top(x+9)-top(x-9))/18)*.8})
    }
    c.save();c.globalAlpha=.36;sheet('#2ba6c4');c.restore()
    for(let x=w-92;x<w+70;x+=7)oval(x,top(x)+1,6+3*sin(x),3.4+1.5*cos(x*3),'#f4ffff')
    transform(213,top(213)+3,1,slope*.85)
    path('M-58 -3 L-41 -13 L44 -14 L61 -2 L39 17 L-37 15Z','#63cbd8',ink,2)
    path('M-58 -5 L-41 -14 L44 -15 L61 -4 L39 6 L-37 5Z',snow)
    if(!go)seal(-4,-7,.55,t>6.6)
    end()
    if(go>0&&go<1){
      transform(213+99*go,top(213)-9-64*sin(Math.PI*Math.min(1,go*1.04))*(1-go*.4)+(166-top(213))*go,1,2.7*go)
      seal(0,22,.55,true)
      end()
    }
    splash(312,172,spray(7.76,.5),.75)
  }else{
    polar()
    path('M9 176 L38 158 L88 163 L75 183Z',snow,ink,2)
    path('M286 171 L322 154 L356 164 L340 180Z',snow,ink,2)
    const ring=1-at(8.38,.2)
    const fin=(k:number,back:boolean)=>{
      const a=t*3.1+k*Math.PI/2,y=184+25*sin(a)
      if(!ring||sin(a)<0!==back)return
      const x=180+126*cos(a),z=(.62+.28*sin(a))*ring,d=sin(a)<0?1:-1
      path(`M${x-13*z*d} ${y} Q${x-15*z*d} ${y-45*z} ${x+4*z*d} ${y-55*z} Q${x+z*d} ${y-24*z} ${x+19*z*d} ${y}Z`,ink,'#28465f',1.5)
      oval(x,y+1,27*z,3,null,'#e0ffffaa',1.3)
    }
    // Four fins go round. The fifth is directly below.
    const lunge=at(8.38,.27)-at(8.92,.3)
    const shut=at(8.68,.1),bite=at(8.42,.14)*(1-shut)
    for(let k=0;k<4;k++)fin(k,true)
    if(t<9.3)orca(158,345-205*lunge,92,{look:.2,bite,full:shut>0,tip:-.32*lunge})
    if(!shut)seal(180+9*at(8.42,.2),190+3*sin(t*11)-24*at(8.42,.2),.6-.17*at(8.46,.2),true)
    sea(182,true)
    for(let k=0;k<4;k++)fin(k,false)
    splash(180,188,spray(8.42,.72),1.15)
    if(shut)for(let j=0;j<16;j++){
      const u=sat((t-8.7)/.9)
      if(u<1)path(`M${214+(j-6)*15*u} ${171-104*u*Math.abs(cos(j*5))+170*u*u} l5 -3 l2 6 l-6 2Z`,j%4?white:red,ink,1)
    }
    // Dinner in formation.
    const order=[0,4,1,3,2]
    for(const j of order){
      const u=at(9.16+Math.abs(j-2)*.09,.36)
      if(!u)continue
      const boss=j===2,x=34+73*j,y=274-(boss?116:104)*u+2.5*sin(t*3+j)
      orca(x,y,boss?42:29,{look:j<2?.9:j>2?-.9:.8*sin(t*2.2),lid:boss?.8:.3,full:boss})
    }
    if(t>9.1){
      box(0,190,360,86,vertical(190,270,'#238cae99','#06162cdd'))
      for(let j=0;j<16;j++)line((j*53+t*13)%370-8,194+j%5*14,(j*53+t*13)%370+13,193+j%5*14,'#c9fbff66',1.5)
      // What is left: one striped collar.
      transform(217,197+2*sin(t*4),.62,.16*sin(t*3))
      path('M-22 -7 Q0 0 22 -7 L25 3 Q0 11 -25 3Z',red,ink,2)
      end()
      for(let i=0;i<5;i++){
        const u=sat((t-9.52-i*.13)/.95)
        if(u>0&&u<1)oval(216+8*sin(t*7+i),140-84*u,3+i*.8,3+i*.8,'#ffffff44',snow,1)
      }
    }
  }
}
