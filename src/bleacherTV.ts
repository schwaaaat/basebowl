import {lot,red,blue,white,dark,gold,mint,sin,cos,PI,sat,ease} from './backlot'

export const bleachers=[
  {title:'KISS CAM',cue:'homer',sound:'pop'},
  {title:'FOUL LANGUAGE',cue:'foul',sound:'zap'},
  {title:'PERFECT TEN',cue:'clear',sound:'crash'},
  {title:'POLE FAULT',cue:'miss',sound:'bounce'},
  {title:'SAFE!',cue:'safe',sound:'crash'},
  {title:'RAIN DELAY',cue:'whiff',sound:'splash'},
  {title:'NUT SHOT',cue:'fielderDown',sound:'bell'},
  {title:'INSTANT REPLAY',cue:'death',sound:'zap'},
  {title:'FIELD GOAL',cue:'cleanExit',sound:'whoosh'},
  {title:'HALF TIME',cue:'split',sound:'saw'},
  {title:'PIN DOPING',cue:'out',sound:'pop'},
  {title:'TURKEY SHOOT',cue:'turkey',sound:'boom'},
  {title:'NO DIVING',cue:'dive',sound:'splash'},
  {title:'SEASON PASS',cue:'homer',sound:'glass'},
  {title:'PHOTO FINISH',cue:'out',sound:'bell'},
  {title:'EARLY SWING',cue:'whiff',sound:'whoosh'},
  {title:'PENALTY BOX',cue:'foul',sound:'crash'},
  {title:'BENCH CLEARING',cue:'clear',sound:'boom'},
] as const

export function renderBleachers(c:CanvasRenderingContext2D,index:number,t:number){
  const {go,tick,arc,set,meadow,sign,pin,ball,blast,hazard,box,line,label,oval,path,transform,end,crowd,vertical,radial,mono}=lot(c,t)
  const wind=go(.05,.35),hit=go(.37,.095),post=go(.44,.16),bounce=tick(.43,.16)
  function game(){
    set('#0f173b','#6c5183','#376554',146)
    for(let i=0;i<2;i++){
      const x=38+284*i
      box(x-3,46,6,91,'#6e8198')
      box(x-28,26,56,28,dark)
      for(let j=0;j<8;j++)oval(x-19+j%4*13,34+Math.floor(j/4)*13,5,5,white)
      oval(x,37,64,64,radial(x,37,61,'#fff6b975','#fff6b900'))
    }
    crowd(143)
    oval(180,174,88,19,'#ba603a')
    path('M164 168 H196 L193 180 L180 186 L167 180Z',white,dark,1)
  }
  function waves(y:number){
    box(0,y,360,270-y,vertical(y,y+110,'#2dbaba','#124ca2',dark))
    for(let j=0;j<17;j++)oval(j*24,y+4*sin(t*19+j),16,7,'#39c9d1')
    for(let j=0;j<16;j++){
      const x=177+sin(53*j+t*2)*170
      line(x-11,y+13+j%5*10,x+10,y+13+j%5*10,'#9effed77',1.5)
    }
  }
  function heart(x:number,y:number,s:number){
    transform(x,y,s)
    path('M0 18 C-71 -17 -7 -45 0 -20 C7 -45 71 -17 0 18Z','#ff406e',white,2)
    end()
  }
  switch(index){
    case 0:{
      set('#3c1848','#de6b83','#96133e')
      for(let i=0;i<8;i++)heart(26+46*i,75+21*sin(i*2+t*8),.38)
      for(const s of [-1,1]){
        const x=180+s*64
        box(x-45,88,90,116,dark)
        box(x-41,92,82,109,'#b11332')
        pin(x+post*67*s,183,1.06,hit?'dead':'smug',-s*.38*wind+post*s*1.54,s===1?'bow':'cap')
      }
      heart(180,55,.6+wind*.49)
      const x=180-204*(1-wind)
      for(const i of [-1,1])for(const j of [-1,1]){
        line(x+45*i,125+44*j,x+45*i,125+32*j,white,3)
        line(x+45*i,125+44*j,x+32*i,125+44*j,white,3)
      }
      ball(x,113,5+50*hit,-t*8,blue,hit?'smug':'')
      blast(180,123,.43,'#ff6179')
      break
    }
    case 1:{
      game()
      pin(100,187,1.25,'angry',.1*sin(t*77),'cap')
      pin(274,186,.93,hit?'shock':'look',0,'cap')
      const y=63+3*sin(t*76)
      transform(217,y,.25+1.02*wind)
      path('M-70 -23 H68 V22 H-32 L-63 39 L-50 22 H-70Z',white,dark,3)
      label(t>.29?'#@!%*':'HEY!',0,1,29,red,119,mono)
      end()
      box(51-178*(1-hit),84,103,26,dark)
      label('CENSORED',102-178*(1-hit),98,16,white,99)
      if(t>.48)sign(280,129,'$50,000',18,101,gold)
      break
    }
    case 2:{
      set('#062337','#34799d','#f8ce78')
      for(let i=0;i<3;i++){
        const x=77+i*103
        pin(x,173,.87,hit?'shock':'look',0,'bow',1-hit*.86)
        transform(x,137-85*wind+79*hit,1,.05*sin(38*t+i))
        box(-3,0,6,51,dark)
        sign(0,0,'10',26,56,white)
        end()
      }
      const y=-50+136*hit+10*bounce
      line(60,y,300,y,dark,15)
      for(const x of [65,180,295])ball(x,y,43,t*7,red)
      blast(182,143)
      break
    }
    case 3:{
      meadow()
      box(229,44,8,146,dark)
      line(119,58,297,58,red,6)
      const u=go(.15,.39)
      const x=41+149*u-147*post
      pin(x,164-82*arc(u)-43*bounce,.77,hit?'dead':'shock',-u*.8-post*3.8,'cap')
      line(182,177,x+6,124-82*arc(u)-39*bounce,'#ffce50',6)
      line(124,176,304,176,dark,5)
      blast(189,69,.4)
      break
    }
    case 4:{
      game()
      pin(31+122*wind,161,.77,'shock',wind*1.44,'cap')
      const y=-108+182*hit-12*bounce
      box(192,y,117,104,dark)
      box(197,y+5,107,94,'#50657c')
      box(203,y+12,95,81,dark)
      box(206,y+15,89,75,'#8693a9')
      oval(245,y+51,25,25,dark)
      for(let i=0;i<6;i++)line(245,y+51,245+cos(i*PI/3+t*5)*20,y+51+sin(i*PI/3+t*5)*20,white,3)
      blast(241,174,.45)
      sign(177,41,hit?'SAFE':'1ST',20,76,hit?mint:white)
      break
    }
    case 5:{
      game()
      const flood=go(.18,.33)
      const y=219-94*flood
      pin(193,180-24*flood+71*post,1,'shock',sin(t*17)*flood,'cap')
      waves(y)
      const x=26+wind*116+post*111
      transform(x,y-2+4*sin(t*24))
      path('M-31 0 Q-11 -10 -20 -45 Q19 -34 26 0Z','#708491',dark,3)
      end()
      blast(184,129,.43,mint)
      transform(180,y-49*bounce+7*sin(t*23),1,bounce*3)
      path('M-17 0 Q0 -27 18 -2 H34Z',red,dark)
      end()
      for(let j=0;j<55;j++){
        const rx=(j*71+510*t)%400-16,ry=(j*61+790*t)%290-11
        line(rx,ry,rx-6,ry+12,'#bdffff88',1)
      }
      break
    }
    case 6:{
      meadow()
      // A squirrel catches the ball with an acorn.
      transform(212,136-52*bounce,1,post*.5)
      path('M24 33 Q103 42 93 -30 C92 -91 34 -55 66 -25 Q75 -12 28 6Z','#98452a',dark,4)
      oval(4,1,37,46,'#c86737',dark,3)
      oval(0,8,24,29,'#ffdd90')
      for(const s of [-1,1])oval(-15+s*20,-73,10,16,'#c86737',dark)
      oval(-18,-47,38,33,'#d47036',dark,3)
      for(const x of [-30,-7]){
        oval(x,-51,10,12,white,dark)
        oval(x-4,-51,4,6,dark)
      }
      oval(-48,-41,11,7,dark)
      box(-44,-30,12,11,white)
      oval(-41,7,21,28,'#91501c',dark,3)
      oval(-41,-8,25,10,'#4b2d1a')
      end()
      ball(-35+wind*175-81*post,144-75*bounce,29,t*12)
      blast(160,135,.406)
      break
    }
    case 7:{
      game()
      const f=t<.39?go(.11,.27):t<.55?1-go(.39,.16):go(.55,.15)
      const fall=ease((f-.76)/.24)
      pin(194,159,.9,fall?'dead':'smug',fall*1.59,'cap')
      ball(18+153*f,115,31,7*f)
      sign(176,42,t<.39?'LIVE':t<.55?'◀◀':'REPLAY',20,116,white)
      blast(180,113,.36)
      blast(180,113,.67)
      break
    }
    case 8:{
      game()
      for(const x of [124,236])line(x,96,x,29,gold,7)
      line(124,96,236,96,gold,7)
      line(180,100,180,149,gold,8)
      pin(180,175-113*hit-154*post,1-.85*hit,'shock',wind+post*7,'cap')
      ball(95+81*hit,160,34,-wind*3,red,'smug')
      if(post>.2)sign(180,67,'+3',24,75,mint)
      blast(180,131,.408)
      break
    }
    case 9:{
      set('#410c3d','#ba2a48','#7a3152')
      for(let i=0;i<8;i++)box(i*54,0,22,125,'#36072055')
      const gap=post*50
      for(const d of [-1,1]){
        const x=180+d*(42+gap)
        box(x-43,101,85,55,dark)
        box(x-40,104,79,49,'#9f2343')
        label(d<0?'1':'2',x,131,33,gold)
        box(x-4,153,8,25,dark)
      }
      pin(180-75-gap,124,.55,hit?'shock':'smug',-1.57,'bow')
      for(const y of [118,136])oval(277+gap,y,16,7,white,dark)
      const y=3+112*hit-129*post
      transform(180,y,1,13*t)
      for(let j=0;j<16;j++){c.rotate(PI/8);path('M-6 -27 L4 -41 L8 -26Z',white,dark,1)}
      oval(0,0,32,32,'#78869d',dark)
      ball(0,0,16,t*9)
      end()
      blast(180,117,.425)
      break
    }
    case 10:{
      game()
      sign(87,59,'TESTING',18,105)
      const big=go(.2,.24)
      for(const d of [-1,1]){
        const x=180+d*(24+55*big)
        line(180,120,x,137,white,22)
        oval(x,120,13+33*big,14+18*big,white,dark)
        oval(x+d*9,82,10+11*big,14+14*big,red,dark)
      }
      pin(180,178,.82+.56*big,big?'angry':'look')
      if(post>.2)sign(282,64,'POSITIVE',17,107,red)
      break
    }
    case 11:{
      meadow()
      const x=40+143*wind+242*post
      for(let j=-3;j<=3;j++){
        transform(x,143,1,j*.42)
        oval(0,-54,18,42,j%2?gold:red,dark)
        end()
      }
      ball(x,141,47,post*8,'#ad5325','shock')
      path('M'+(x-10)+' 147 h20 l-10 10Z',gold,dark)
      const cross=310-125*wind
      oval(cross,136,55,55,null,white,3)
      line(cross-75,136,cross+75,136,red,2)
      line(cross,61,cross,211,red,2)
      blast(190,134,.44)
      for(let j=0;j<12;j++){
        const fall=go(.445+j*.007,.29)
        if(!fall)continue
        transform(183+(j-5.5)*19*fall,129+fall*35-(52+25*sin(j*21))*arc(fall),.9,fall*j)
        oval(0,0,6,19,j%2?gold:red,dark)
        line(0,-13,0,22,white,1.5)
        end()
      }
      break
    }
    case 12:{
      meadow()
      box(0,70,141,13,dark)
      box(8,79,25,122,white)
      sign(285,61,'NO DIVING',17,114)
      line(285,76,285,171,dark,5)
      pin(66+151*wind,67+122*hit-25*wind,.75,'shock',PI*wind,'cap')
      waves(162)
      if(hit){
        // A stubborn pair of shoes sticks out of the water.
        for(const d of [-1,1]){
          line(218+d*7,164,218+d*13,131+7*d*sin(61*t),dark,6)
          oval(218+d*14,130+7*d*sin(61*t),11,6,white,dark)
        }
      }
      blast(215,163,.439,mint)
      break
    }
    case 13:{
      game()
      pin(185,185,1.22,'smug',0,'cap')
      transform(180,142,1,-.12)
      box(-81,-22,162,44,gold)
      label('SEASON PASS',0,0,22,dark,154)
      end()
      ball(180,117,1+wind*21+hit*145-159*post,t*8)
      blast(180,120,.433)
      if(post>.5){
        oval(180,128,52,48,dark)
        oval(180,128,44,40,'#602f2a')
        pin(179,153,.38,'smug',0,'cap')
      }
      break
    }
    case 14:{
      game()
      for(let i=0;i<2;i++){
        const u=go(.06+i*.018,.38)
        pin(12+172*u,144+i*32,.69,'shock',u*1.39,'cap')
      }
      for(let j=0;j<12;j++)box(254,40+11*j,15,11,j%2?white:dark)
      if(t>.43){
        transform(182,106,.24+.76*post,-.1)
        box(-84,-67,168,141,white)
        box(-77,-60,154,106,dark)
        ball(-26,-7,45,0,red,'smug')
        pin(37,37,.82,'dead',0,'cap')
        label('BY A NOSE',0,60,19,dark)
        end()
      }
      blast(180,113,.411,white)
      break
    }
    case 15:{
      meadow()
      line(6,24,354,24,'#522e23',16)
      transform(179,24,1,.83*cos(17*t))
      for(const d of [-1,1])line(31*d,0,31*d,159,dark,4)
      box(-48,155,96,11,'#a75a2d')
      pin(0,154,.82,hit?'shock':'smug',0,'cap')
      end()
      ball(-35+488*sat((t-.23)/.43),111,30,t*17)
      break
    }
    case 16:{
      game()
      pin(179,175,.93,t>.31?'shock':'angry',0,'cap')
      const y=-209+230*hit
      box(108,y,144,29,dark)
      for(let j=0;j<7;j++)box(109+j*22,y+23,8,133,'#5a6877')
      sign(181,y+27,'2 MINUTES',19,145)
      blast(180,166,.439)
      break
    }
    case 17:{
      game()
      box(34,153,289,9,'#582b15')
      for(const x of [57,296])box(x,159,8,24,dark)
      for(let i=0;i<7;i++){
        const u=go(.3+i*.025,.21)
        pin(51+i*43+55*u,151-u*245,.72,'shock',u*4,'cap')
      }
      ball(16+408*go(.17,.48),127,39,t*17,red,'angry')
      blast(183,128,.424)
      break
    }
  }
}
