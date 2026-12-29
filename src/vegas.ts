import {lot,PI,mix,sat,cos,sin,dark,gold,white,red,blue,mint} from './backlot'

export const vegas=[
  {title:'COLD FEET',cue:'whiff',sound:'glass'},
  {title:'BALL CHAIN',cue:'out',sound:'crash'},
  {title:'GOLD DIGGER',cue:'dive',sound:'cash'},
  {title:'THIRD WHEEL',cue:'split',sound:'ghost'},
  {title:'BOUQUET TOSS',cue:'homer',sound:'pop'},
  {title:'I OBJECT',cue:'foul',sound:'whoosh'},
  {title:'NO REFUNDS',cue:'miss',sound:'cash'},
  {title:'HONEYMOON',cue:'cleanExit',sound:'boom'},
  {title:'TILL DEATH',cue:'death',sound:'bell'},
  {title:'PAY OUT',cue:'clear',sound:'cash'},
  {title:'HOUSE WINS',cue:'out',sound:'crash'},
  {title:'LOADED DICE',cue:'safe',sound:'boom'},
  {title:'BAD BEAT',cue:'fielderDown',sound:'crash'},
  {title:'BUSTED',cue:'miss',sound:'glass'},
  {title:'HIGH ROLLER',cue:'homer',sound:'bounce'},
  {title:'ALL IN',cue:'clear',sound:'splash'},
  {title:'SNAKE EYES',cue:'split',sound:'zap'},
  {title:'JACKPOT!',cue:'turkey',sound:'bell'},
  {title:'LUCKY BREAK',cue:'safe',sound:'saw'},
  {title:'BROKE EVEN',cue:'out',sound:'saw'},
] as const

export function renderVegas(c:CanvasRenderingContext2D,index:number,t:number){
  const {go,set,arc,oval,path,line,transform,end,sign,label,box,pin,ball,blast,vertical,radial}=lot(c,t)
  const start=go(.06,.29),hit=go(.36,.095),after=go(.44,.17)
  const rose='#eb245d', black='#180d2e',velvet='#6b0d35'
  function heart(x:number,y:number,size:number,angle=0){
    transform(x,y,size,angle)
    path('M0 21 C-61 -14 -17 -41 0 -17 C18 -41 58 -12 0 21Z',rose,white,2)
    path('M-18 -9 Q-16 -21 -9 -18',null,white,3)
    end()
  }
  function sparkle(x:number,y:number,s:number){
    transform(x,y,s)
    path('M0 -13 Q1 -1 10 0 Q1 1 0 13 Q-1 1 -10 0 Q-1 -1 0 -13Z',white)
    end()
  }
  function chapel(){
    set('#682359','#ff879a','#ed7185',157)
    path('M-4 0 H368 V202 Q295 163 302 24 H61 Q61 163 -4 202Z',vertical(0,181,'#480f39',velvet,rose),black,4)
    for(const x of [40,320]){
      line(x,130,x,165,white,33)
      oval(x,162,24,6,white)
      for(let j=0;j<9;j++){
        oval(x+cos(j*2.4)*15,121+sin(j*2.4)*11,9,8,j%2?rose:white,velvet,1)
      }
    }
    for(let i=0;i<18;i++)oval(30+i*17.6,29+11*sin(i*PI/17),3.5,3.5,i%2?white:gold)
    path('M142 156 L218 156 L304 270 H56Z','#ae133d')
    heart(180,53,.92+.07*sin(t*25))
  }
  function bride(x:number,y:number,rot=0,shocked=false){
    transform(x,y,1,rot)
    path('M-14 -108 Q-58 -92 -55 -3 Q-32 2 12 -8 L8 -90Z','#fff9eeaa',white)
    pin(0,0,1,shocked?'shock':'smug')
    for(let j=-2;j<=2;j++)oval(j*9,-104+j*j*1.4,6,5,j%2?rose:white,dark,1)
    end()
  }
  function groom(x:number,y:number,a=0,sad=false){
    transform(x,y,1,a)
    pin(0,0,1,sad?'shock':'smug',0,'bow')
    box(-17,-129,34,29,dark)
    box(-17,-110,34,6,rose)
    box(-25,-103,50,7,dark)
    end()
  }
  function coin(x:number,y:number,r:number,i:number){
    transform(x,y,r/13,0)
    c.scale(.32+.68*Math.abs(cos(t*26+i)),1)
    oval(0,0,13,13,'#ff9423','#722d12',2)
    oval(0,-1,10,10,gold,'#fffbd3',1.7)
    label('$',0,0,16,'#8f3e15')
    end()
  }
  function casino(){
    set('#18052f','#981637','#0e4b42',140)
    for(let i=0;i<20;i++){
      const x=i*20-10
      box(x,0,9,145,'#3907354a')
      oval(x,38+9*sin(i*.65),5,5,i%2?gold:rose,dark,1)
      oval(x,38+9*sin(i*.65),17,17,radial(x,38+9*sin(i*.65),15,'#ffae4759','#ff510000'))
    }
    oval(180,197,233,88,'#88371d',gold,4)
    oval(180,202,210,86,vertical(115,234,'#168e63','#074e48'),dark,5)
    oval(180,199,171,72,null,'#f5db8a99',2)
  }
  function card(x:number,y:number,num:string,a=0){
    transform(x,y,1,a)
    box(-33,-46,66,92,dark)
    box(-30,-43,60,86,white)
    label(num,-19,-28,17,red,19)
    heart(0,4,.61)
    label(num,19,31,17,red,19)
    end()
  }
  function die(x:number,y:number,s:number,n:number,rot:number){
    transform(x,y,s,rot)
    path('M-29 -36 H25 Q36 -36 36 -23 V24 Q36 36 24 36 H-24 Q-36 36 -36 24 V-24 Q-36 -36 -29 -36Z',vertical(-36,36,'#fff8ed','#eed6ae'),dark,3)
    for(let j=0;j<9;j++){
      if([[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][n-1].includes(j))
        oval((j%3-1)*20,(Math.floor(j/3)-1)*20,6,6,n===1?red:dark)
    }
    end()
  }
  if(index<9)chapel()
  else casino()
  switch(index){
    case 0:{
      bride(102,170,0,hit>.1)
      groom(251,170,0,true)
      transform(249,171,.98)
      c.scale(1,Math.max(.015,start))
      path('M-41 -5 L-35 -102 L-10 -135 L37 -119 L44 -11 L14 1Z','#57c9f1b0',white,3)
      path('M-36 -59 L-3 -127 L9 -122 L-35 -23Z M-9 -4 L39 -85 L42 -67 L11 -6Z','#d6fcffb8')
      end()
      for(let j=0;j<8;j++)sparkle(250+39*sin(9*j),157-105*sat((t*2+.16*j)%1),hit*.56)
      break
    }
    case 1:{
      bride(97,172)
      const x=245+47*start-99*after,y=166-36*arc(start)
      const a=after*1.38
      for(let j=0;j<9;j++){
        const u=j/8
        oval(mix(166,x,u),mix(153,y-11,u)+6*sin(u*PI),8,j%2?6:3,null,dark,4)
      }
      groom(x,y,a,true)
      ball(166,146,39,after*2)
      blast(176,139,.46)
      break
    }
    case 2:{
      groom(247,166,0,hit>.3)
      const u=go(.21,.32)
      bride(71+98*u,165-52*arc(u),u*PI*2.46)
      for(let j=0;j<13;j++){
        const v=go(.4+j*.008,.24)
        coin(248-v*(138+46*sin(j*3)),124-arc(v)*(55+26*sin(j*73))+26*v,11,j)
      }
      if(t>.55)sign(92,71,'PRENUP?',22,112,white)
      break
    }
    case 3:{
      bride(103-47*after,168,-after*.4,true)
      groom(259+43*after,168,after*.25,true)
      const y=260-131*hit
      ball(180,y,52,-7*hit,red,'smug')
      heart(180,y-57,.6)
      blast(179,151,.427,rose)
      break
    }
    case 4:{
      bride(88,167,.2)
      for(let j=0;j<3;j++)pin(204+47*j,174,.69,hit?'dead':'smug',1.6*go(.42+j*.021,.1))
      const toss=go(.14,.31)
      const x=107+151*toss, y=105-62*arc(toss)+28*toss
      ball(x,y,26,toss*13)
      for(let j=0;j<11;j++)oval(x+cos(j*.58)*(29+125*after),y+sin(j*.58)*(30+118*after)+106*after,8,8,j%2?rose:white,black,1)
      blast(246,122,.43,rose)
      break
    }
    case 5:{
      bride(100,170,-after*.38,hit>.1)
      groom(248,172,after*1.38,true)
      const x=184,y=304-170*hit
      ball(x,y,53,hit*6.28,blue,'angry')
      if(t>.42)sign(x,54,'WAIT!',26,104,white)
      break
    }
    case 6:{
      groom(228,174,0,true)
      const x=114-238*hit
      bride(x,174,-.13)
      transform(188,130,.56+after*.54,-.14)
      box(-68,-34,136,68,white)
      label('CHAPEL FEE',0,-21,14,dark)
      label('$49.95',0,9,32,rose)
      end()
      if(t>.5)line(124,170,238,92,red,6)
      break
    }
    case 7:{
      const v=go(.27,.34)
      box(0,0,360,270,vertical(0,203,dark,'#703f88'))
      for(let i=0;i<38;i++)sparkle(180+174*sin(i*6.75),125+112*cos(i*3.81),.22+.1*sin(t*12+i))
      oval(252,78,52,52,white)
      for(let i=0;i<5;i++)oval(250+26*cos(i*11),78+21*sin(i*11),9,9,'#e3d4b8')
      transform(84+162*v,169-95*v,.77-.43*v,.56*v)
      bride(-38,0)
      groom(33,0)
      ball(0,12,51,7*v,red)
      end()
      blast(244,80,.535)
      break
    }
    case 8:{
      bride(96,169,.06,true)
      groom(210,169,1.55*hit,true)
      if(t>.38){
        transform(232,173)
        c.scale(1,Math.max(.02,after))
        path('M-39 2 L-39 -70 Q0 -119 39 -70 L39 2Z',vertical(-91,0,'#d4cdca','#586574'),dark,3)
        label('R.I.P.',0,-52,22,dark)
        label('00:01',0,-23,16,dark)
        end()
      }
      blast(222,163,.44,white)
      break
    }
    case 9:case 17:{
      box(39,34,269,147,dark)
      box(44,38,259,137,'#ba193b')
      for(let i=0;i<3;i++){
        const x=93+i*80
        box(x-38,64,76,85,dark)
        box(x-34,68,68,77,white)
        const u=sat((t-.16-i*.1)/.08)
        if(u===1){
          if(index===17){
            for(let j=-2;j<=2;j++){
              transform(x,105,1,j*.54)
              oval(0,-19,8,19,j%2?gold:red,dark)
              end()
            }
            ball(x,114,20,0,red,'smug')
          }else label('7',x,109,71,red,54)
        }else{
          label(String(Math.floor(t*84+i*19)%10),x,104,66,dark,53)
          for(let j=0;j<6;j++)box(x-32,79+11*j,64,4,'#ffc09688')
        }
      }
      const y=55+81*start
      line(307,113,333,y,'#b1bacc',8)
      ball(334,y,18,t*3,red)
      if(index===9){
        for(let i=0;i<10;i++){
          const u=go(.41+.009*i,.22)
          if(u)pin(175+u*sin(i*29)*131,174-101*arc(u)+9*u,.47,'shock',u*9+i*.06)
        }
      }else for(let j=0;j<17;j++){
        const u=sat((t-.43-j*.012)/.28)
        if(u)coin(23+j*19,9+176*u,10,j)
      }
      break
    }
    case 10:{
      pin(180,167,.85,'shock',0,'cap',1-hit*.85)
      transform(180,-104+205*hit-28*arc(after))
      box(-64,-43,128,101,white)
      path('M-88 -38 L0 -107 L88 -38Z',red,dark,4)
      box(-19,6,38,52,dark)
      for(const x of [-45,45])box(x-11,-22,22,27,blue)
      sign(0,-16,'CASINO',18,87)
      end()
      blast(180,146,.43)
      break
    }
    case 11:{
      const x=63+67*start
      die(x,93,1.21,5,start*6.1)
      die(359-138*start,135,1.15,3,-start*5.94)
      for(let j=0;j<6;j++){
        const u=go(.34+j*.016,.22)
        if(!u)continue
        const a=j*PI/3
        ball(177+cos(a)*u*150,112+sin(a)*u*106,7+u*14,a)
      }
      blast(176,122,.42)
      break
    }
    case 12:{
      pin(268,175,1,'shock',after*1.4,'bow')
      const x=78+hit*130-after*141
      line(14,127,x,117,dark,23)
      ball(x,114,47,8*hit,red,'angry')
      card(152,131,'K',hit*1.5)
      blast(237,118,.423)
      break
    }
    case 13:{
      card(113,117,'K',-.16)
      card(181,110,'Q',.07)
      card(414-159*hit,129,'2',.2)
      sign(180,49,hit>.77?'22':'20',23,80)
      if(after>.25){
        transform(180,111,after,-.15)
        sign(0,0,'BUST',41,150,red)
        end()
      }
      break
    }
    case 14:{
      const y=162-83*start
      for(let i=0;i<11;i++){
        const v=go(.38+i*.007,.22)
        oval(180+v*sin(23*i)*121,161-i*8*start+v*i*7-33*arc(v),44,10,i%2?red:black,white,2)
      }
      ball(180-41*after,y-39+89*after,37,hit*4,blue,'smug')
      break
    }
    case 15:{
      oval(180,138,92,32,black,gold,4)
      for(let i=0;i<10;i++){
        const u=go(.2+i*.025,.145)
        const x=180+149*(i%2?1:-1)*(1-u)
        const y=169-59*arc(u)-11*(i%4)
        if(u<1)pin(x,y,.45,'shock',u*3.1)
      }
      blast(183,144,.45,mint)
      if(t>.59)ball(180,132,34,0,red,'smug')
      break
    }
    case 16:{
      for(const d of [-1,1]){
        die(180+d*(140-88*start),114,1.19,1,d*PI*2*start)
        if(hit){
          const y=115-55*hit+6*sin(t*28)
          line(180+52*d,114,180+61*d,y,'#208454',16)
          oval(180+58*d,y,24,16,mint,dark)
          oval(180+44*d,y-5,5,6,red,dark)
          line(180+35*d,y+6,180+17*d,y+7,rose,3)
        }
      }
      break
    }
    case 18:{
      const u=go(.29,.25)
      for(let j=0;j<6;j++){
        const r=Math.floor((Math.sqrt(8*j+1)-1)/2)
        const k=j-r*(r+1)/2
        ball(184+27*r+cos(j*7)*after*119,126+(k-r/2)*31+after*sin(j*4)*91,15,0,[gold,blue,red,mint,rose,dark][j])
      }
      const x=10+105*hit-123*after
      line(x-130,126,x,126,'#d09d63',9)
      ball(40+114*u,126,25,8*u)
      blast(186,120,.43)
      break
    }
    case 19:{
      const gap=51*after
      for(const d of [-1,1]){
        c.save()
        c.beginPath();c.rect(d<0?0:180+gap,0,180-gap,192);c.clip()
        ball(180+d*gap,117,57,0,blue,'shock')
        end()
      }
      line(180,0,180,159*hit-159*after,white,6)
      blast(180,126,.43)
      break
    }
  }
}
