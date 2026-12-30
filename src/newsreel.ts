import {motorcade} from './motorcade'
import {lot, dark, white, gold, mint, red, sin, cos, sat, ease} from './backlot'

// The archives of an unreliable sports network. The parade uses an extended running time.
// Match cuts, particles and camera moves all follow the player's seek clock.
export const newsreel=[
  {title:'SECOND BOWLER',cue:'split',sound:'motorcade'},
  {title:'STAGE FRIGHT',cue:'foul',sound:'moonset'},
  {title:'ONE STAR',cue:'miss',sound:'copper'},
  {title:'PRECISION STRIKE',cue:'clear',sound:'sortie'},
  {title:'STRIKE',cue:'turkey',sound:'choir'},
  {title:'FRESH AIR',cue:'death',sound:'oxygen'},
  {title:'LABOR STRIKE',cue:'out',sound:'hatch'},
  {title:'SPARE ROOM',cue:'safe',sound:'liner'},
  {title:'CROWD PLEASER',cue:'homer',sound:'airshow'},
  {title:'HOT AIR',cue:'cleanExit',sound:'dirigible'},
  {title:'HAVANA',cue:'fielderDown',sound:'serial'},
  {title:'NINE LIVES',cue:'dive',sound:'river'},
  {title:'WHIPLASH',cue:'whiff',sound:'belt'},
  {title:'ROOM SERVICE',cue:'suite',sound:'honeymoon'},
  {title:'SHORT FUSE',cue:'out',sound:'disposal'},
  {title:'SMOKED',cue:'foul',sound:'cigar'},
  {title:'WHITE LINES',cue:'whiff',sound:'powder'},
] as const

export function renderNewsreel(c:CanvasRenderingContext2D,index:number,n:number){
  const a=lot(c,n)
  const {transform,end,path,oval,line,vertical,radial,label,mono,pin,ball,face,sign,city,meadow,set}=a
  function box(x:number,y:number,w:number,h:number,ink:string|CanvasGradient,stroke?:string,width=2){
    a.box(x,y,w,h,ink)
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.strokeRect(x,y,w,h)}
  }
  const t=10*n
  const at=(s:number,d:number)=>ease((t-s)/d)
  const pulse=(s:number,d:number)=>sin(Math.PI*sat((t-s)/d))
  const black='#101021',sky='#60cced',pink='#ff5d88',rust='#a54328',brass='#efaf54'
  const caption=(msg:string,y=230,w=268)=>{
    box(180-w/2,y-14,w,28,'#080f20ed')
    label(msg,180,y+1,16,white,w-14,mono)
  }
  function lens(x:number,y:number,z:number,r=0){
    transform(180,135,z,r)
    c.translate(-x,-y)
  }
  function reel(){
    for(let i=1;i<34;i++){
      const j=Math.floor(15*t)+27*i
      box(180+179*cos(j*3),135+134*sin(j*17),1+i%3,1,'#fff6')
    }
    if(sin(Math.floor(19*t)*43)>.66)box(188+142*cos(Math.floor(7*t)),0,1,270,'#fff3')
    box(0,0,360,270,radial(180,134,222,'#28100000','#462d2506','#170a1e73'))
  }
  function stars(){
    box(0,0,360,270,vertical(0,270,'#04091d','#253450','#684065'))
    for(let i=1;i<92;i++)oval(i*73%359,i*317%246,i%4?.6:1,.85,'#fffc')
  }
  function water(y:number,tint='#235080'){
    box(0,y,360,270-y,vertical(y,277,tint,'#0a1a33'))
    for(let i=0;i<52;i++){
      const x=360*((i*.618+t*.032)%1),v=y+(i*43%(270-y))
      line(x-8,v,x+9,v+sin(i*3+t*5)*2,'#bdeeff77',1.5)
    }
  }
  function explosion(x:number,y:number,sec:number,s=1){
    const u=sat((t-sec)/1.9)
    if(!u)return
    transform(x,y,s)
    for(let i=0;i<28;i++){
      const q=(u*1.7+i/28)%1,r=(9+q*31)*at(sec,.28)
      oval(67*sin(i*93)*q,-q*152,r,r,radial(0,-q*140,r+69,'#695959cd','#28233194'))
    }
    const fade=1-.78*at(sec+.36,1.47)
    for(let i=0;i<33;i++){
      const q=((t-sec)*1.56+.618*i)%1,r=at(sec,.14)*(1-q)*31*fade
      const x=56*sin(i*73.3),y=-q*(85+39*cos(i*24))*fade
      oval(x,y,r,r*1.29,radial(x,y+4,Math.max(.1,r*1.55),'#fffadc','#ffad1a','#ec3515cc','#d82b0300'))
    }
    for(let i=0;i<18;i++){
      const q=((t-sec)*.88+i*.57)%1
      oval(91*sin(i*34)*q,-q*155,1.4,2.6,gold)
    }
    for(let i=0;i<31;i++){
      const q=sat(u*2.2)
      if(q<1)line(cos(i*31)*q*175,-q*162+q*q*202+q*74*sin(i*27),cos(i*31)*q*184,-q*172+q*q*202+q*74*sin(i*27),white,2.5)
    }
    end()
  }
  function mrs(x:number,y:number,s:number,state='smug',r=0){
    transform(x,y,s,r)
    pin(0,0,1,state)
    path('M-18 -107 Q-46 -132 -33 -97 L-16 -103 Q4 -89 1 -117Z',pink,black,2)
    oval(-17,-105,5,5,gold,black,1)
    for(const d of [-1,1])oval(d*15,-81,4,2.5,pink)
    end()
  }
  function moonset(){
    function moon(){
      stars()
      oval(254,57,29,29,radial(241,45,43,'#a6f6e1','#2364c8',dark))
      path('M235 43 L245 33 L265 39 L250 53 L260 65 L249 78 L246 61Z','#67ad77')
      oval(180,244,282,135,vertical(103,245,'#e7e5d6','#697182'))
      for(let i=0;i<19;i++)oval(i*73%354,151+i*17%103,8+5*sin(i*7),4,'#53536988')
      line(226,64,226,175,dark,4)
      box(226,65,71,39,'#bb2e35')
      label('DBL',262,84,23,white,53,mono)
      const y=178-47*pulse(.42,2.4)
      box(86,y-80,40,69,'#c0bac0',black)
      pin(137,y,1,'smug')
      oval(137,y-86,34,32,'#ffdd8d88',white,6)
      line(111,y-93,131,y-112,white,4)
      line(157,y-45,187,y-55,white,7)
      line(187,y-55,226,y-120,black,3)
      line(201,y-119,256,y-119,black,3)
      if(t>1.84)ball(185+98*at(1.84,1.71),23+115*at(1.84,1.71),16,t*4)
    }
    if(t<3.28){
      moon()
      caption('LIVE  •  SEA OF TRANQUILITY')
    }else{
      const u=at(3.28,1.24)
      set('#110f21','#613439','#734731',176)
      for(const x of [32,329]){
        line(x,20,x,179,black,6)
        box(x-23,33,46,33,black)
        oval(x,53,13,13,gold)
        path('M'+x+' 56 l-71 157 h142Z','#fff5c331')
      }
      transform(180,135-41*u,1-.48*u)
      c.translate(-180,-135);moon();end()
      for(let j=0;j<2;j++)line(67+j*43,125,44+j*86,226,black,5)
      box(45,102,79,43,black)
      path('M122 113 L153 98 V147 L122 132Z',black)
      oval(63,96,21,21,dark,white,1)
      oval(103,96,21,21,dark,white,1)
      pin(259,242-34*u,1.02,'angry',0,'cap')
      if(t>4.7){
        transform(186,275-115*at(4.71,.57),1,-.09)
        box(-85,-11,170,74,black)
        label('MOON  /  TAKE  47',0,30,16,white,157,mono)
        transform(-85,-10,1,-.46*(1-at(5.47,.17)))
        a.hazard(0,-18,170,20);end()
        end()
      }
      if(t>6.15)label('CUT!',292,59,39,gold,105,'Impact',dark)
    }
    reel()
  }
  function copper(){
    function tablet(x:number,y:number,s:number){
      transform(x,y,s,.04)
      path('M-67 -73 Q0 -86 67 -74 Q80 4 66 73 Q0 82 -68 71 Q-79 0 -67 -73Z',vertical(-76,74,'#edbb7c','#af632f'),black,3)
      for(let row=0;row<7;row++)for(let i=0;i<10;i++){
        transform(i*12-54,row*12-32,1,Math.floor(5*sin(i*23+row*17))*1.57)
        path('M-4 -3 L6 0 L-4 3Z M-3 1 L-1 7 L1 1Z','#784228')
        end()
      }
      for(let j=0;j<5;j++)label('★',-45+23*j,-51,21,j?rust:gold,21,mono)
      end()
    }
    if(t<3.6){
      box(0,0,360,270,vertical(0,270,'#df762e','#fada87','#984126'))
      oval(282,56,39,39,'#fff1b1')
      for(let i=0;i<5;i++)box(53-16*i,54+17*i,110+i*32,21,'#c16e36')
      pin(80,187,1.13,t>2?'angry':'look',.05*sin(t*8))
      ball(283,121,48,0,brass,'smug')
      box(0,160,360,110,'#77372a')
      label('EA-NASIR',282,182,17,gold,114,mono)
      label('NANNI',79,182,17,white,74,mono)
      const x=211-65*at(.84,1.02)
      transform(x,142,1)
      path('M-41 11 L-34 -18 H32 L43 11 L32 21 H-45Z','#cc753f',black,2)
      if(t>1.93){
        path('M-16 -18 L-1 -5 L-8 2 L11 20',null,black,3)
        for(let i=0;i<9;i++)oval(28*sin(i*14),i*3-8,6,4,'#378775')
      }
      end()
      caption(t>2?'THIS IS GARBAGE.':'UR  •  PREMIUM COPPER')
    }else if(t<5.84){
      box(0,0,360,270,'#6a3627')
      tablet(180,130,1.35)
      transform(110+130*at(3.8,1.6),134+10*sin(35*t),1,-.6)
      path('M0 0 L13 -33 L17 -166 H34 L22 -24Z',brass,black,2)
      end()
      caption('TO EA-NASIR')
    }else{
      set('#43302c','#ad6e3b','#572518')
      for(let y=0;y<3;y++){
        for(let i=0;i<6;i++)tablet(27+62*i,41+74*y,.43)
        box(0,74+74*y,360,7,black)
      }
      ball(261,114,57,0,brass,'smug')
      tablet(113,124-30*at(5.88,.74),.84)
      caption('FILED',34,92)
    }
  }
  function jet(x:number,y:number,s:number,r:number,demo=false){
    transform(x,y,s,r)
    const paint=demo?'#e54332':'#65778a'
    path('M-53 -6 L-121 -12 L-92 0 L-145 5 L-51 8Z',gold)
    path('M-14 -6 L-46 -51 L-23 -51 L32 -5Z',paint,dark,2)
    path('M-66 10 L-75 -37 L-58 -33 L-35 -7 H44 L86 4 L27 15 H-49Z',vertical(-28,18,white,paint,dark),dark,2)
    oval(21,-7,30,15,'#89deed',dark,2)
    ball(15,-10,14,r,brass,'shock')
    path('M-61 3 H71 L27 11 H-64Z',demo?white:'#a7b6ca')
    path('M-4 3 L-46 44 H-14 L35 3Z',paint,dark,2)
    label(demo?'07':'35',-54,-15,10,white,14,mono)
    end()
  }
  function flight(demo:boolean){
    if(!demo&&t<2.31){
      set('#1a2137','#175461','#395771')
      for(let i=0;i<3;i++){
        box(12+i*117,39,103,91,dark)
        for(let j=1;j<5;j++)oval(64+i*117,83,9*j,9*j,null,'#31877a',1)
        line(64+i*117,83,64+i*117+38*cos(t*4),83+38*sin(t*4),mint,2)
      }
      ball(167,127,66,-.1,'#ff8517','angry')
      path('M100 120 C94 20 228 20 234 120',null,dark,9)
      for(const x of [104,232])oval(x,129,11,24,'#434766',black)
      box(0,174,360,96,black)
      oval(273,182,36,12,white)
      oval(273,176,29,11,red)
      oval(273,123+49*at(1.31,.44),21,19,white,black,3)
      caption(t>1.79?'F-35  •  CLEARED':'DRONE WORKS  /  TARGET 01')
    }else if(t<4.37){
      meadow()
      if(demo){
        const u=at(.18,3.8)
        for(let i=0;i<112*u;i++){
          const w=i/112
          oval(180+108*sin(6.28*w)**3,113-5*(13*cos(6.28*w)-5*cos(12.56*w)-2*cos(18.84*w)),6,5,'#fff9')
        }
        jet(180+108*sin(6.28*u)**3,113-5*(13*cos(6.28*u)-5*cos(12.56*u)-2*cos(18.84*u)),.48,u*6.28,true)
        caption('AIR SHOW  •  1988')
      }else{
        jet(52+95*(t-2.4),61,.63,-.12)
        jet(33+124*(t-2.4),124,1.02,-.03)
        const drop=at(3.3,1)
        if(drop)ball(144+93*drop,131+167*drop,18,t*5,red)
        caption('F-35  /  BALL AWAY')
      }
    }else{
      meadow()
      const h=at(5.64,.49)
      if(demo){
        for(let j=0;j<3;j++)for(let i=0;i<10;i++){
          const u=at(5.57+j*.085+Math.abs(i-5)*.034,.7)
          pin(i*37+13+(i-5)*u*47,171+j*34-148*u+220*u*u,.55,u?'dead':'shock',u*(i%2?6:-7),'cap')
        }
        const q=at(4.37,1.28)
        if(h<1)jet(-40+251*q,8+159*q*q,.86, .12+q*.99,true)
      }else{
        for(let i=0;i<3;i++){
          transform(i*111+64,181+111*h,1,h*(i-1))
          box(-48,-72,96,73,'#8a837a')
          path('M-49 -71 L0 -103 L50 -71Z',rust,black,2)
          box(-40,-56,81,56,black)
          pin(0,-3,.51,'shock',0,'hard')
          end()
        }
        for(const s of [-1,1]){
          transform(180+s*(91+99*h),47+5*sin(17*t)-123*h)
          line(-29,1,29,1,black,6)
          for(const d of [-1,1])oval(d*23,-3,15,3,white,black,1)
          pin(0,17,.33,'angry');end()
        }
        const p=at(4.5,1.15)
        ball(180,147*p,6+29*p,t*5,red)
        if(t<5.64)caption('PIN DRONE FACTORY')
      }
      explosion(180,190,5.61,1.6)
      if(t>6.56){
        if(demo){
          transform(67,125,.87,-.15)
          box(-46,-57,92,103,white,black,4)
          label('0.0',0,-3,43,black,79,mono)
          end()
        }else caption('FACTORIES  0 / 3',56,190)
      }
    }
    if(demo)reel()
  }
  function choir(){
    if(t<5.12){
      set('#251340','#cf4465','#ffba57')
      const h=at(2.98,.6)
      for(let i=0;i<10;i++){
        const u=at(3.24+.06*Math.abs(i-4),.91)
        pin(19+i*36+(i-4)*u*37,153-86*u+189*u*u,.56,h?'shock':'look',u*(i-4)*3)
      }
      ball(180,315-at(1.1,2.26)*211,53-at(1.1,2.26)*28,t*7,mint)
      if(t<3)caption('TEN PINS WALK INTO A BAR.')
      if(t>3.89)caption('WHAT DO YOU CALL THAT?')
    }else{
      box(0,0,360,270,'#070411')
      const u=at(5.88,.19),p=at(5.11,.19)
      const col=u>.55?'#bdff2d':'#ff389c'
      transform(180,119,.7+.3*p+.12*pulse(5.88,.28),.12-.3*u)
      c.shadowColor=col;c.shadowBlur=30
      for(let i=0;i<2;i++)label('STRIKE',0,0,81,black,298,'Comic Sans MS, Arial',col)
      c.shadowBlur=0
      label('STRIKE',0,0,81,white,298,'Comic Sans MS, Arial')
      end()
      if(t>6.72)label('they were on their break.',180,211,17,white,286,mono)
    }
  }
  function oxygen(){
    box(0,0,360,270,vertical(0,150,'#c65132','#ffe786'))
    oval(70,65,39,39,'#fff1ae')
    path('M174 104 L234 43 H254 L320 99Z','#5b302a')
    water(92,'#30948b')
    for(let j=0;j<24;j++)oval(j*17,253+sin(21*j)*11,19,24,'#6a3221')
    const bloom=at(.76,4.11)
    for(let j=0;j<11;j++){
      const x=22+j*27
      ball(x,194-12*sin(t*3+j),12+9*bloom,t*.9,'#88d844','smug')
      for(let i=0;i<6*bloom;i++){
        const y=196-((i*39+j*87+60*t)%170)
        oval(x+7*sin(i+t*5),y,7,7,'#d5fff74a',white,1)
      }
    }
    for(let i=0;i<6;i++){
      const u=at(3.65+.27*i,.76)
      transform(37+i*56,165+5*sin(i+t*4)-71*u,.6,Math.PI*u)
      for(let j=0;j<8;j++)line(0,-32,43*cos(j*2.4),-32+48*sin(j*2.4),'#e8865a',4)
      pin(0,0,1,u?'dead':'shock');end()
    }
    if(t<2.4)caption('EARTH  •  2.4 BILLION YEARS AGO',43,304)
    else if(t<5.8){
      box(57,26,246,36,black);box(102,34,190*at(2.4,3),19,mint)
      label('O₂',80,44,21,white,34,mono)
    }else caption('NOW WITH OXYGEN!',43,197)
  }
  function hatch(){
    meadow()
    path('M-11 203 Q110 87 374 175 Q244 277 -11 203Z','#379142',black,3)
    line(0,205,354,181,'#99cf48',6)
    const death=at(5.13,.52)
    transform(182,159+22*death,1,-death*.19)
    c.scale(1+.27*death,1-.48*death)
    ball(0,0,67,0,'#9ecf3b',death?'dead':t>1.6?'shock':'look')
    end()
    for(let j=0;j<5;j++){
      const x=119+j*30,y=128-23*sin(j*.79)
      const p=at(.22+j*.25,.79)-at(2.1+j*.24,.75)
      if(p>0){
        transform(x,y-144+117*p,.45,.32)
        for(const d of [-1,1])oval(d*35,-42,29,11+9*sin(71*t),'#fffd',black,2)
        path('M-10 0 L0 39 L10 0Z',black)
        pin(0,0,1,'angry')
        for(let i=0;i<3;i++)line(-26,-41+i*15,26,-41+i*15,black,7)
        end()
      }
      const u=at(1.65+j*.23,.42),breakout=at(4.44+j*.19,.43)
      if(u&&!breakout)oval(x,y,10*u,21*u,white,dark,2)
      if(breakout)pin(x+(j-2)*35*breakout,y+18*breakout-55*pulse(4.44+j*.19,.59),.45*breakout,'smug',.11*sin(11*t+j))
    }
    if(t<1.71)caption('NATURE  •  THE PIN WASP')
    if(t>5.9)caption(t<7.44?'FIVE HEALTHY BABIES.':'NO SURVIVING PARENT.',44,226)
  }
  function liner(){
    stars()
    if(t<4.52){
      const hit=at(2.1,2.32)
      transform(77+91*at(.08,2.09),146+135*hit,1,.91*hit)
      path('M-136 -13 H137 L92 34 H-106Z',black,rust,4)
      box(-97,-38,185,25,white)
      for(let j=0;j<4;j++){
        box(-80+43*j,-73,19,35,brass)
        box(-80+43*j,-75,19,10,black)
      }
      for(let i=0;i<12;i++)oval(i*15-86,-24,4,4,dark)
      label('RMS PIN TITANIC',0,1,13,white,152,mono)
      end()
      ball(320,133,61,-.25,sky)
      path('M260 143 L271 112 L291 133 L307 112 L322 149 L354 114 L364 174 H241Z','#abefff',white,2)
      water(154)
      if(t<2.1)caption('NORTH ATLANTIC  /  1912')
      if(t>2.31)for(let j=0;j<8;j++)pin(24+j*37,217+119*at(2.36+j*.13,.97),.48,'dead',sin(j*7)*1.28)
    }else{
      water(93)
      const b=sin(t*6)*3
      const freeze=at(5.47,.58),sink=at(6.23,1.07)
      transform(161,147+b,1,.03*sin(t*7))
      for(let i=0;i<4;i++)box(-129,i*8,258,7,'#ac6935')
      for(const d of [-1,1])line(87*d,1,87*d,30,black,4)
      pin(-81,0,.94,'look')
      if(t>5.17)label('VACANT',38,-23,22,gold,126,mono,dark)
      end()
      transform(257,221+b+137*sink,.85,.23*sink)
      pin(0,0,1,freeze?'dead':'shock')
      if(freeze)path('M-33 -34 L-29 -108 L-11 -124 L23 -114 L36 -37Z','#55dfff88','#cdfaff',2)
      end()
      water(169+b)
      if(t>6.45)for(let j=0;j<4;j++)oval(245+j*9,175-38*((t+j/4)%1),3,4,null,white,1)
    }
  }
  function dirigible(){
    box(0,0,360,270,vertical(0,189,'#7d7877','#e6e5d8'))
    box(0,184,360,86,'#635949')
    for(let i=0;i<2;i++){
      const x=34+i*274
      for(let j=0;j<7;j++)line(x-16,j*21+40,x+16,j*21+61,black,2)
      for(const d of [-1,1])line(x+16*d,40,x+16*d,185,black,3)
    }
    for(let j=0;j<12;j++){
      const u=at(5.12+.017*j,.68)
      pin(23+j*28+u*(j-6)*31,214-84*u+162*u*u,.48,u?'dead':'look',u*(j-6)*2,'cap')
    }
    const fall=at(3.87,1.48)
    transform(-71+257*at(0,3.36),72+102*fall,1,-.32*fall)
    path('M-79 0 L-129 -49 H-152 L-148 47 H-122Z','#655f52',dark)
    box(-41,26,89,27,'#625b58',black)
    for(let i=0;i<7;i++)oval(-31+11*i,42,4,4,white)
    oval(0,0,142,46,vertical(-45,46,'#fffde8','#ada998','#645f55'),black,2)
    for(let i=-2;i<=2;i++)oval(0,0,140,Math.abs(i)*14+8,null,'#18161944',1)
    label('HINDENBOWL',-20,1,23,black,142,mono)
    for(const [x,y] of [[87,-15],[112,-12],[98,9]])oval(x,y,9,10,black,white,1)
    explosion(-99,18,3.45,.58)
    end()
    explosion(104,218,4.68,1.3);explosion(234,210,5.12,1.16)
    if(t<3.1)caption('LAKEHURST  •  1937')
    if(t>6.08)caption('OH, THE PINMANITY!',45,216)
    reel()
  }
  function serial(){
    if(t<3.01){
      city(true)
      for(let i=0;i<2;i++){
        ball(41+70*i,147-i*23,34,0,'#599157','angry')
        oval(39+70*i,118-i*23,31,10,'#385335',dark,2)
        label('★',39+70*i,118-i*23,16,gold,20,mono)
      }
      box(54,152,105,38,black)
      label('RU • MW',105,172,15,mint,84,mono)
      path('M151 151 L180 126 L180 190 L151 179Z','#87a7ae',dark,3)
      pin(278,193,1,t>1?'shock':'look',.11*sin(43*t)*at(1,.4))
      if(t>1)for(let i=0;i<6;i++){
        const q=(t*1.58+i/6)%1
        oval(182+111*q,155-39*q,5+10*q,13+28*q,null,mint,2)
      }
      caption('HAVANA  •  SOAP OPERA')
    }else if(t<5.54){
      set('#73b2ad','#dce9db','#297480')
      box(121,32,185,157,black)
      pin(212,174,1.14,'shock')
      oval(209,140,18,21,'#8096ae',dark,2)
      line(129,43+(t*98)%135,297,43+(t*98)%135,mint,2)
      pin(69,176,1,'look')
      oval(68,65,19,13,white,black,3)
      oval(68,65,6,6,dark)
      if(t<4.22)caption('HAVANA SYNDROME?')
      else caption('SCAN RESULT  •  CANCER')
    }else{
      set('#702c48','#ffb36a','#723329')
      mrs(215,166,.98,t>6?'shock':'smug',at(6.58,.4)*1.74)
      for(let d=0;d<2;d++)pin(267+d*47,171+106*at(6.64+d*.1,.38),.63,t>6.69?'dead':'look',at(6.7,.44)*2)
      pin(55,175,1.1,'angry')
      ball(91+332*at(6.24,.66),139,31,at(6.25,.68)*9,red)
      a.blast(243,117,.662)
      if(t>=7.05)for(let j=0;j<3;j++)label('†',168+68*j,133-31*at(7.1,.63),49,white,43,mono,dark)
      caption('SEASON FINALE',44,182)
    }
  }
  function kitten(x:number,y:number,s:number){
    transform(x,y,s)
    path('M-22 -90 L-23 -126 L-3 -105 L21 -128 L23 -92Z',pink,dark,3)
    pin(0,0,1,'look')
    for(const d of [-1,1])for(let j=-1;j<2;j++)line(d*12,-81,d*30,-81+6*j,dark,1.3)
    end()
  }
  function river(){
    meadow()
    water(147,'#318b9e')
    box(0,136,164,25,'#5a3524')
    for(let j=0;j<5;j++)box(j*33,138,29,9,brass)
    box(111,161,20,94,'#804328')
    const p=at(2.64,1.23),q=at(4,1.2),r=at(5.73,.91)
    const x=128+133*p,y=135+134*q-91*pulse(2.64,1.32)
    ball(58+7*sin(11*t)-139*r,98,41,-2*r,'#64358b',r?'shock':'angry')
    for(const d of [-1,1])oval(58+35*d-139*r,108+10*sin(12*t+d),18,17,red,dark,2)
    if(t<2.56){
      for(let j=0;j<3;j++){
        const h=at(.15+j*.41,.49)
        kitten(221+48*j-(92+48*j)*h,115-31*pulse(.15+j*.41,.49),.54)
      }
      const stone=at(1.45,.8)
      oval(299-174*stone,93-47*pulse(1.45,.8),22,18,'#474955',black,3)
      caption('FREE TO A GOOD HOME')
    }
    transform(x,y,1,p*6.28)
    path('M-34 -59 H34 L23 -43 Q67 16 0 3 Q-66 14 -23 -43Z','#a97a49',black,3)
    line(-27,-36*at(2.1,.32)-9,27,-36*at(2.1,.32)-9,black,5)
    end()
    for(let j=0;j<4;j++)oval(257+17*sin(7*t+j),213-61*((t+j/4)%1),5,5,null,white,1)
    if(t>5.1)for(let j=0;j<3;j++){
      const k=at(5.12+j*.12,.73)
      kitten(244-k*(143-j*61),283-132*k-58*pulse(5.12+j*.12,.72),.74)
    }
    if(t>5.73)oval(134-108*r,149-86*r,28,25,red,black,3)
    if(t>6.62)caption('8 LEFT',45,97)
  }
  function belt(){
    if(t<2.41){
      set('#47122a','#c27238','#713523')
      sign(180,49,'LAST CALL',23,172)
      ball(172,147,55,.37*sin(t*7),'#653398','smug')
      box(0,178,360,92,'#512424')
      for(let j=0;j<6;j++){
        const x=39+j*54
        box(x,147,25,40,'#e18a15')
        oval(x+12,146,14,6,white)
      }
      caption('02:13 AM')
    }else{
      set('#372247','#a95e65','#613343')
      box(17,23,132,150,black)
      box(22,28,122,142,'#40243c')
      oval(126,109,6,6,gold)
      box(212,47,91,81,white)
      heart(257,88,1.3)
      const bash=at(4.44,.23),snap=at(5.22,.24),exit=at(6.08,.6)
      mrs(265,187,1.16,t<4?'look':snap?'smug':'shock',.47*pulse(4.43,.57))
      const x=27+91*at(2.43,.99)-215*exit
      ball(x,138+6*sin(10*t)-59*pulse(6.05,.68),49,exit*9+.17*sin(t*8),'#653398',snap?'shock':'angry')
      const pull=at(3.39,.74)
      transform(x,149,1,-1.48*pull+1.27*bash-2.12*snap)
      const w=49+71*pull
      box(-45,-6,w+45,12,'#4d1b0d',black,2)
      box(w-6,-10,20,21,gold,black,2)
      end()
      if(t>4.51&&t<5.24)line(240,115,259,90,gold,4)
      if(t>5.36)for(let i=0;i<4;i++)label('★',x+41*sin(9*t+1.57*i),73+9*cos(9*t+1.57*i),21,gold,24,mono,dark)
      if(t>6.55)caption('LOCKS CHANGED',58,181)
    }
  }
  function heart(x:number,y:number,s:number){
    transform(x,y,s)
    path('M0 20 C-54 -8 -13 -42 0 -16 C13 -42 54 -8 0 20Z',pink,black,2)
    end()
  }
  function suite(){
    set('#3b1532','#b74467','#511f36')
    for(let i=0;i<12;i++)line(15+i*30,0,15+i*30,150,'#ffe3be20',5)
    sign(186,42,'HONEYMOON SUITE',17,192)
    const jump=at(1.65,.58),shock=at(2.14,.21)
    function chair(){
      box(12,87,89,99,black);box(17,91,79,93,'#5b2445')
      pin(56,171,.78,shock?'shock':'look',0,'bow')
      for(const x of [14,84])box(x,140,16,50,'#943858',black,2)
    }
    if(t>3.04&&t<4.81){
      lens(59,125,2.67,.023*sin(25*t))
      chair()
      oval(60,112+23*at(3.39,.94),2,4,sky)
      end()
      caption('SEATING FOR ONE',231,214)
    }else{
      chair()
      const crash=at(5.67,.31)
      transform(235,166+54*crash,1,.14*crash+.024*sin(24*t)*shock)
      box(-106,-91,213,124,'#6e2e32',black,4)
      for(let i=-2;i<=2;i++)oval(40*i,-74,6,6,brass)
      mrs(42,0,.79,shock?'shock':'look',-.13)
      path('M22 -53 Q9 -99 43 -99 Q80 -97 69 -38 L58 -47 L53 -79 L40 -88Z',gold,black,1.5)
      ball(-87+86*jump,-134+81*jump-19*Math.abs(sin(t*11))*shock,57,t*4,'#20212f')
      box(-103,-36,204,39,white)
      path('M-107 -11 Q-33 -40 27 -17 L106 -37 V40 H-107Z','#ce2046',black,3)
      for(let i=0;i<4;i++)heart(-80+i*51,7,.47)
      end()
      if(t>2.21){
        transform(305,43,1,.32*sin(16*t))
        line(0,-47,0,0,black,3)
        box(-41,0,82,39,white,black,2)
        label('DO NOT',0,11,13,red,66,mono)
        label('DISTURB',0,26,13,red,68,mono);end()
      }
      if(crash)for(let i=0;i<25;i++){
        transform(226+98*sin(8*i),168-126*pulse(5.69+i*.02,1.1)+26*sin(i),1,t*8+i)
        oval(0,0,3,11,white);end()
      }
      if(t>6.22)caption('ONE LEFT STANDING',70,204)
    }
  }
  function bomb(){
    city()
    a.hazard(0,178,360)
    const h=at(5.37,.24)
    function helmet(x:number,y:number,s:number,r:number,empty=false){
      transform(x,y,s,r)
      oval(0,0,43,43,'#47563f',black,4)
      box(-39,-20,78,48,'#1e342e',black,3)
      if(!empty)face(0,-3,t>4.45&&t<5.22?'smug':'shock')
      path('M-36 17 L-6 -18 H14 L-23 26 H-36Z','#aaffff55')
      end()
    }
    if(t>2.04&&t<4.29)lens(239,140,2.13)
    if(!h){
      pin(101,200,1.18,'shock')
      path('M53 116 L82 99 H124 L152 125 L143 187 H55Z','#526749',black,4)
      box(69,130,61,39,'#2b3633')
      label('EOD',100,150,20,white,55,mono)
      helmet(102,88,1,0)
      line(145,133,197,152,dark,18)
      line(143,130,195,150,'#526749',11)
    }
    ball(244,151,55,0,'#212734',t>4.75?'smug':'')
    box(208,137,73,29,black)
    label(t<4.2?'00:0'+Math.ceil(4.2-t):t<5.11?'SAFE':'OOPS',244,151,17,t>4.2&&t<5.11?mint:red,67,mono)
    for(const j of [-1,1])line(183,149,205,149+j*12*(1-at(3.51,.37)),white,3)
    if(t>2.04&&t<4.29)end()
    if(t>4.36&&t<5.15)caption('ALL CLEAR')
    if(h){
      explosion(161,203,5.37,1.65)
      a.blast(127,112,.539,'#879555',33)
      helmet(118+65*at(5.37,1.58),108-171*pulse(5.37,1.54)+43*at(5.37,1.54),.93,at(5.37,1.54)*12.87,true)
    }
  }
  function contraband(cigar:boolean){
    set(cigar?'#50202a':'#13244b',cigar?'#d47932':'#378285','#4e211e',144)
    for(let i=0;i<5;i++){
      const x=14+i*73
      box(x,17,46,106,black)
      box(x+3,21,40,99,vertical(21,120,'#b75141','#ffdb82'))
      for(let j=0;j<6;j++)box(x,27+14*j,46,4,'#4d2121')
    }
    function boss(x:number,y:number,r:number){
      transform(x,y,r/48)
      ball(0,0,48,0,cigar?'#a35d17':'#693b8e',t>5.91?'shock':'smug')
      if(cigar){
        path('M-36 -31 L-27 -64 H27 L36 -31Z',white,dark,3)
        oval(0,-31,56,8,white,dark,2)
        box(-31,-45,63,9,black)
      }else{
        for(const d of [-1,1]){
          oval(18*d,-10,18,12,black,gold,2)
          line(18*d-3,-14,18*d+5,-17,white,2)
        }
        path('M-36 8 Q0 78 36 8',null,gold,4)
        label('$',0,35,20,gold,27,mono,dark)
      }
      end()
    }
    boss(75,106,43)
    const recoil=cigar?0:at(5.68,.64)
    boss(261,111+24*recoil,58)
    box(0,151,360,119,vertical(151,270,'#8c4929',black))
    for(let j=0;j<6;j++)line(0,161+21*j,360,161+21*j,'#451b19',2)
    if(t<2.26)caption(cigar?'HAVANA  •  HAND ROLLED':'COLOMBIA  •  NIGHT SHIFT')
    if(cigar){
      const roll=at(1.31,2.14),lift=at(3.7,1.4)
      transform(168+15*lift,186-57*lift,1,.13*lift)
      path('M-80 8 Q-53 -51 68 -24 L82 26 Q-22 37 -80 8Z',vertical(-28,30,'#82a146','#344424'),black,2)
      pin(56,0,1,'shock',-1.57)
      if(roll){
        const h=roll*41
        box(-26,21-h,111,h,vertical(-21,22,'#51200e','#c8763a','#532110'))
        for(let i=0;i<5;i++)line(-23+i*20,21-h,-11+i*20,21,'#431a13aa',2)
        box(51,21-h,18,h,gold)
        if(roll>.8)label('DBL',60,1,9,black,17,mono)
      }
      if(lift>.9){
        oval(-68,0,8,16,'#fa4219',gold,2)
        for(let i=0;i<13;i++){
          const u=((t-4.82)*.58+i/13)%1
          oval(-68+16*sin(u*9),-126*u,6+12*u,9+15*u,'#ffeacf65')
        }
        if(t>6.34)label('HELP',-56,-79,17,white,63,mono,dark)
      }
      end()
    }else{
      const chop=at(1.67,1.77),inhale=at(4.18,1.38)
      box(53,157,254,61,'#588390',white,3)
      for(let i=0;i<3;i++){
        const x=100+74*i
        if(chop<1)pin(x,190,.52*(1-chop),'shock',-1.34)
        if(chop)for(let j=0;j<43;j++){
          const p=at(4.14+i*.25+j*.01,.82)
          if(p<1)oval(x-27+j*1.27+(231-x+27-j*1.27)*p,196-9*i+2*sin(j*7)-p*(55-9*i),1.86*chop,1.93*chop,j%12?white:red)
        }
      }
      if(t<3.82){
        transform(80+203*chop,158-19*Math.abs(sin(21*t)),1,-.24)
        box(-32,-15,63,41,'#114585',white,2)
        label('DBL',0,5,15,gold,41,mono)
        end()
      }else if(t<5.79){
        line(269,98,231,144,gold,12)
        line(267,98,229,144,white,3)
      }
      if(inhale===1){
        for(let i=0;i<3;i++)pin(238+24*i,110-38*at(5.87+i*.21,.4),.34,'smug',.3*(i-1))
        caption('100% PURE MAPLE',159,183)
      }
    }
  }
  switch(index){
    case 0:motorcade(c,n*14);reel();break
    case 1:moonset();break
    case 2:copper();break
    case 3:flight(false);break
    case 4:choir();break
    case 5:oxygen();break
    case 6:hatch();break
    case 7:liner();break
    case 8:flight(true);break
    case 9:dirigible();break
    case 10:serial();break
    case 11:river();break
    case 12:belt();break
    case 13:suite();break
    case 14:bomb();break
    case 15:contraband(true);break
    case 16:contraband(false);break
  }
}
