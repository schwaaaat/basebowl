import {lot,red,blue,white,dark,gold,mint,sin,cos,PI,sat,mix} from './backlot'

export const factory=[
  {title:'ZERO DAYS',cue:'death',sound:'crash'},
  {title:'DOWNSIZED',cue:'out',sound:'saw'},
  {title:'CARRY ON',cue:'safe',sound:'zap'},
  {title:'PINK SLIP',cue:'foul',sound:'splash'},
  {title:'FREE SHIPPING',cue:'cleanExit',sound:'whoosh'},
  {title:'BIG MAPLE',cue:'split',sound:'cash'},
  {title:'MINIMUM WAGE',cue:'whiff',sound:'cash'},
  {title:'EXPRESS LANE',cue:'clear',sound:'crash'},
  {title:'CUSTOMER SERVICE',cue:'fielderDown',sound:'bell'},
  {title:'FINAL SALE',cue:'out',sound:'pop'},
  {title:'BALL RECALL',cue:'homer',sound:'boom'},
  {title:'SICK LEAVE',cue:'dive',sound:'whoosh'},
  {title:'SELF CHECKOUT',cue:'miss',sound:'zap'},
  {title:'QUIET QUITTING',cue:'safe',sound:'glass'},
  {title:'UNION STRIKE',cue:'clear',sound:'boom'},
  {title:'JOB OPENING',cue:'death',sound:'saw'},
] as const

export function renderFactory(c:CanvasRenderingContext2D,index:number,t:number){
  const {go,tick,arc,set,city,sign,pin,ball,blast,hazard,box,line,label,oval,path,transform,end,vertical,mono}=lot(c,t)
  const wind=go(.08,.30),hit=go(.37,.08),after=go(.44,.15),jolt=tick(.44,.12)
  function mill(){
    set('#14223b','#557489','#967969')
    for(let x=0;x<400;x+=60){
      box(x,0,4,160,'#13223b99')
      oval(x+2,40,1.5,2,'#92b4cf')
    }
    hazard(0,145,360)
  }
  function belt(y:number){
    box(-6,y,372,54,dark)
    for(let i=-1;i<14;i++){
      const x=i*30+(t*230)%30
      oval(x,y+14,12,12,'#a0b5c8')
      oval(x,y+14,6,6,'#2c4761')
    }
    box(0,y-2,360,4,'#cedfe7')
  }
  function crate(x:number,y:number){
    transform(x,y)
    box(-42,-68,84,68,dark)
    box(-39,-65,78,62,'#be733d')
    box(-39,-65,78,11,'#e6a969')
    box(-10,-65,20,23,'#fff0ad')
    label('↑ ↑',0,-21,21,dark)
    end()
  }
  function office(){
    set('#388b98','#cee6ba','#903943')
    box(192,18,135,103,dark)
    box(196,22,127,95,'#f4a95e')
    for(let j=0;j<7;j++)box(197+j*19,62+21*sin(j*3),16,34+22*(1-sin(j*3)),'#41536c')
    box(257,20,5,99,dark)
    for(let j=0;j<4;j++)box(196,21+8*j,128,4,white)
  }
  switch(index){
    case 0:{
      mill()
      box(21,36,167,101,dark)
      box(24,39,161,95,'#218069')
      label('DAYS SINCE',104,54,19,white)
      label(hit===1?'000':'999',104,87,42,gold,140,mono)
      label('LAST ACCIDENT',104,119,18,white)
      pin(251,181,.98,t>.33?'shock':'smug',0,'hard',1-hit*.84)
      ball(251,-48+160*hit+6*jolt,51,t*4)
      blast(248,147,.43)
      if(t>.45){
        transform(250-98*after,127-99*arc(after)+5*after,1,after*PI*2)
        path('M-22 0 Q0 -41 22 0Z',gold,dark,2)
        line(-27,0,27,0,gold,5)
        end()
      }
      break
    }
    case 1:{
      mill()
      belt(173)
      const x=mix(12,180,wind)+after*113
      pin(x,164-10*after,1,t>.31?'shock':'smug',0,'bow',1-hit*.81)
      const y=18+124*hit-104*after
      box(155,-120,50,y+120,'#8294a8')
      box(110,y-24,140,35,dark)
      hazard(113,y-14,134,18)
      sign(180,y-27,'HR',17,46)
      blast(180,148,.425)
      break
    }
    case 2:{
      set('#23466d','#68b2ba','#65788c')
      belt(168)
      const x=-42+431*go(0,.97)
      ball(x,126,40,t*8)
      box(87,28,189,142,dark)
      box(96,52,171,106,'#18535f')
      sign(182,39,'BAGGAGE SCAN',15,148,white)
      c.save()
      c.beginPath();c.rect(96,52,171,106);c.clip()
      oval(x,112,43,43,'#80ffdc44',mint,2)
      for(let i=0;i<3;i++){
        transform(x+(i-1)*13,110,1,(i-1)*.3)
        box(-5,-20,10,41,'#ff835e')
        line(-4,-13,4,-13,white,2)
        end()
      }
      transform(x,0)
      path('M-6 91 Q-15 62 12 75',null,gold,2)
      end()
      for(let i=0;i<13;i++)box(96,53+i*8,171,1,'#ffffff2b')
      end()
      pin(314,180,.82,'smug',0,'cap')
      if(t>.47)sign(271,67,'CLEARED',21,130,mint)
      break
    }
    case 3:{
      office()
      sign(86,56,'HR',29,68)
      oval(176,179,72,7,'#fa569a')
      path('M105 180 Q116 159 135 173 L214 170 L248 180Z','#ff90cf')
      const x=53+93*wind+102*hit
      pin(x,175-66*arc(hit)+5*after,.89,t>.32?'shock':'look',hit*PI*1.5,'bow')
      blast(190,165,.4,'#ff87ca')
      break
    }
    case 4:{
      city()
      const u=go(.41,.24)
      pin(86,174,.98,'smug',0,'cap')
      box(146,138,118,36,dark)
      for(let i=0;i<6;i++)line(165+i*13,144,182+i*13,113+i%2*14,white,4)
      const y=145-206*u
      ball(202+u*111,y-124+66*wind,27,t*7,red,'shock')
      crate(202+u*111,y)
      blast(206,151,.44,mint)
      sign(84,38,'PRIORITY',18,102)
      break
    }
    case 5:{
      set('#1a102d','#782849','#6b302c')
      for(let i=0;i<3;i++)pin(67+113*i,156,i===1?1.04:.87,'smug',0,'bow')
      box(0,137,360,50,'#48241e')
      line(0,138,360,138,gold,5)
      for(let i=0;i<9;i++){
        const x=43+i*34
        box(x-12,151-i%2*6,25,20,'#b76932')
        line(x-8,155,x+8,155,'#ffe8a5',2)
      }
      transform(180,52+3*sin(20*t),.6+after*.5)
      path('M0 -42 L56 36 L-56 36Z','#1b2d24',gold,3)
      path('M-25 8 Q0 -14 25 8 Q0 30 -25 8Z',white)
      ball(0,8,10+hit*4,t*3)
      end()
      for(let i=0;i<2;i++)box(i===0?0:360-180*(1-wind),0,180*(1-wind),270,'#600f32')
      break
    }
    case 6:{
      office()
      sign(89,52,'PAYDAY',21,120)
      pin(75,182,.9,t>.45?'shock':'smug',0,'hard')
      box(170,55,166,129,dark)
      box(177,61,152,116,'#415678')
      box(191,74,124,39,'#102a2e')
      label(t>.4?'$0.01':'$1,000',253,95,26,mint,112,mono)
      box(207,129,94,11,dark)
      const u=go(.35,.19)
      oval(253-u*110,133+39*u-52*arc(u),8,7-4*sin(t*39),gold,dark)
      label('1',253-u*110,134+39*u-52*arc(u),9,dark)
      break
    }
    case 7:{
      city()
      for(let i=0;i<10;i++){
        const u=go(.26+i*.029,.17)
        pin(51+i*30+u*34,169-arc(u)*(63+26*sin(i*21)),.38,u?'dead':'look',u*PI*3.5)
      }
      const x=-116+650*sat((t-.14)/.57)
      box(x-123,67,151,86,red)
      box(x+28,91,53,62,gold)
      box(x+36,96,40,25,'#143653')
      sign(x-44,107,'16 LB',29,115,white)
      for(const j of [-94,51])ball(x+j,154,24,t*30)
      blast(x+78,135,.33)
      break
    }
    case 8:{
      set('#753452','#eba65e','#8f4938')
      pin(177,163,1.03,t>.36?'shock':'smug',0,'bow',1-hit*.84)
      box(0,140,360,44,'#592a28')
      line(0,140,360,140,gold,5)
      sign(64,92,'RING FOR',14,95,white)
      sign(64,114,'SERVICE',14,95,white)
      const y=16+117*hit
      box(114,y-9,125,12,dark)
      path('M120 '+(y-10)+' q56 -98 112 0Z',vertical(y-64,y,white,gold,'#90420c'),dark)
      ball(176,y-60,14,t*4)
      blast(176,132,.436)
      for(let i=0;i<3;i++)oval(176,137,67+i*15+10*jolt,10+i*6,null,'rgba(255,232,118,'+jolt+')',2)
      break
    }
    case 9:{
      set('#3e345b','#ff9254','#77749c')
      sign(180,38,'CLEARANCE',20,136,white)
      for(let i=0;i<3;i++)pin(54+114*i,178,.87,'shock',0,'bow')
      const x=mix(-66,252,wind)
      transform(x,35+64*hit-26*after,1,-.12)
      box(-11,-95,22,92,dark)
      box(-43,-12,86,24,red)
      end()
      if(hit>.72){
        transform(247,126,.25+go(.42,.10),-.22)
        sign(0,0,'99% OFF',30,126,red)
        end()
      }
      blast(260,118,.44)
      break
    }
    case 10:{
      city(true)
      const u=go(.43,.18)
      ball(33+274*wind-270*u,91+40*sin(t*20),34,t*23,red,'angry')
      pin(44,178,.85,u?'dead':'smug',u*1.57,'cap')
      if(t>.32)sign(186,57,'RECALL',21,119,white)
      blast(52,128,.562)
      break
    }
    case 11:{
      office()
      pin(108+138*hit,178-55*arc(hit),.91,'shock',hit*1.57,'bow')
      box(158,127,168,56,'#793a29')
      box(190,65,92,57,dark)
      box(196,71,80,43,mint)
      label(t<.38?'DENIED':'APPROVED',236,94,16,dark,75)
      box(224,118,24,10,dark)
      ball(65+124*hit,136,31,hit*5,red,'angry')
      blast(147,135,.406)
      break
    }
    case 12:{
      mill()
      sign(180,36,'SCAN ITEM',17,132)
      belt(166)
      const x=34+148*wind
      pin(x,160,.9,t>.35?'shock':'look',0,'bow',1-hit*.77)
      for(let j=0;j<20;j++){
        const h=Math.max(0,after*70)
        box(x-57+6*j,162-h,2+j%3,h,white)
      }
      const y=70+93*go(.31,.19)
      line(111,y,255,y,'#ff2259',6)
      line(111,y,255,y,white,1.5)
      blast(180,134,.44,mint)
      break
    }
    case 13:{
      office()
      const x=85+173*wind
      if(t<.42)pin(x,168-32*wind-53*hit,.97-.71*hit,'smug',wind*1.45+after*PI*3,'bow')
      box(24,131,144,51,'#5a3030')
      sign(90,142,'I QUIT',19,85,white)
      blast(260,68,.39,'#a6eefd',43)
      if(t>.42){
        path('M208 61 L238 63 L242 31 L268 58 L302 41 L278 73 L318 93 L280 88 L263 116 L247 93 L216 105 L237 77Z',dark)
        pin(260,74+14*after,.32*(1-go(.5,.27))+.02,'smug',after*PI*2)
      }
      break
    }
    case 14:{
      city(true)
      for(let i=0;i<10;i++){
        const x=25+34*i
        pin(x,177,.52,'angry',sin(t*24+i)*.12,'hard')
        if(i%3===1){
          const y=75+10*sin(i+31*t)
          line(x+13,145,x+13,y,'#bf7640',5)
          sign(x+13,y,['MORE','LANE','OIL'][Math.floor(i/3)],20,88,white)
        }
      }
      ball(180,280-142*hit+106*after,82,wind*6)
      blast(180,158,.434,red)
      break
    }
    case 15:{
      mill()
      sign(176,44,'NOW HIRING',24,169,white)
      const u=go(.38,.22)
      oval(180,174,75*wind,14*wind,dark)
      c.save()
      c.beginPath();c.rect(0,0,360,178);c.clip()
      pin(180,169+134*u,.89,u?'shock':'smug',u*.35,'hard')
      end()
      if(t>.48){
        line(219,145,319,145,gold,5)
        label('NEXT',275,125,25,white,93,'Impact',dark)
        path('M217 145 L236 132 V158Z',gold)
      }
      break
    }
  }
}
