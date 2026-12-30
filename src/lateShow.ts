import {lot, dark, white, gold, red, mint, sin, cos, ease, sat} from './backlot'

export const lateShow=[
  {title:'SPITTING IMAGE',cue:'safe',sound:'nursery'},
  {title:'SILENCED!',cue:'foul',sound:'coconut'},
  {title:'PARTY FOUL',cue:'miss',sound:'candy'},
  {title:'PRECIOUS CARGO',cue:'dive',sound:'rescue'},
] as const

export function renderLateShow(c:CanvasRenderingContext2D,index:number,n:number){
  const {box,line,oval,vertical,radial,path,label,mono,transform,end,pin,ball,blast,meadow}=lot(c,n)
  const t=n*8
  const at=(s:number,d:number)=>ease((t-s)/d)
  const pulse=(s:number,d:number)=>sin(Math.PI*sat((t-s)/d))
  const ink='#170e27',rose='#ff3969',aqua='#45d2e6'
  function camera(x:number,y:number,z:number){
    transform(180,135,z);c.translate(-x,-y)
  }
  function heart(x:number,y:number,s:number){
    transform(x,y,s)
    path('M0 14 C-36 -7 -10 -26 0 -11 C10 -26 36 -7 0 14Z',rose,ink,2)
    end()
  }
  function thumbsUp(x:number,y:number,s:number){
    transform(x,y,s)
    path('M-21 0 H-8 Q3 -7 1 -20 Q12 -22 9 -3 H19 Q26 -1 18 18 H-21Z',white,ink,2)
    for(let i=0;i<3;i++)line(13,i*5+2,20,i*5+2,ink,1)
    end()
  }
  function nursery(){
    const reveal=at(2.26,.48)
    function blanket(x:number,y:number,s:number){
      transform(x,y,s)
      path('M-45 -25 Q-18 -47 27 -35 Q49 -31 43 -9 L35 19 Q16 43 -26 32 Q-51 22 -45 -25Z',vertical(-36,37,'#ddf9ff','#68bddc'),ink,2)
      path('M-39 -26 Q-26 -5 39 -15 M-28 21 Q-20 13 30 21',null,'#5aa6c1',2)
      label('?',0,1,38,white,27,mono,ink)
      end()
    }
    function baby(x:number,y:number,s:number){
      transform(x,y,s,.12*sin(t*7))
      oval(0,0,39,60,vertical(-60,60,white,'#89c6e4'),ink,3)
      pin(0,31,.78,'smug',0,'cap')
      path('M-37 -14 Q5 -2 29 33 Q-6 87 -37 22Z','#95d6ec',ink,2)
      path('M37 -15 Q34 65 -14 56 L-34 29Z','#dcf8fa',ink,2)
      heart(8,28,.51)
      end()
    }
    function mom(x:number,y:number,s:number){
      transform(x,y,s)
      pin(0,0,1,t<3?'smug':'shock')
      path('M-14 -108 Q-43 -131 -30 -99 L-16 -102 Q-2 -90 0 -114Z',rose,ink,1.5)
      oval(-15,-104,4,4,gold,ink,1)
      for(const d of [-1,1])oval(d*14,-82,3,2,rose)
      end()
    }
    function room(){
      box(0,0,360,270,vertical(0,270,'#a2d7d3','#e0f9ea','#3a998f'))
      for(let i=0;i<15;i++)line(i*26,0,i*26,270,'#22697922',1)
      box(0,154,360,16,'#17626d')
      box(193,23,147,100,ink)
      box(198,28,137,90,vertical(28,116,'#5f99b6','#cae9e4'))
      if(t>4.36){
        const u=at(4.36,.46)
        pin(266,269-77*u,1.29,'smug',.04*sin(11*t),'cap')
        thumbsUp(309,146-59*at(4.83,.27),.84)
      }
      path('M199 108 L252 28 H279 L219 117 H199Z','#fff3')
      box(193,117,147,7,ink)
      box(193,124,147,57,'#b8e9da')
      box(19,39,105,64,ink)
      path('M26 75 H44 L49 67 L54 74 L60 46 L65 93 L72 75 H117',null,mint,2)
      heart(101,57,.49)
      box(15,171,336,65,'#7db8bf')
      box(15,178,331,40,white)
      for(let i=0;i<6;i++)line(36+i*52,185,36+i*52,226,'#6598ac',6)
    }
    if(t<1.82){
      room()
      mom(82,217,1.29)
      ball(278,165,51,.08*sin(t*5),aqua,'smug')
      label('DAD',279,188,15,gold,55,mono,dark)
      const lift=at(.26,1.26)
      baby(178,308-154*lift,.94)
      blanket(177,248-140*lift,.93)
      for(let j=0;j<4;j++)heart(156+56*sin(j*41),112-55*((t+j/4)%1),.42)
      label("IT'S A PIN!",180,232,28,white,176,'Impact, sans-serif',dark)
    }else if(t<3.42){
      box(0,0,360,270,radial(180,119,204,'#fffadc','#ffc283','#b74a63'))
      for(let i=0;i<24;i++){
        transform(180,111,1,i*Math.PI/12+t*.32)
        path('M0 0 L-12 -241 H12Z','#fff5d056');end()
      }
      baby(180,152,1.67)
      // The blanket drops to reveal exactly the cap worn by the old fiancé.
      blanket(180,81+279*reveal,1.83)
    }else if(t<4.38){
      room()
      const punch=at(3.43,.17)
      ball(180,136,105+13*punch,0,aqua)
      label('DAD?',180,206,26,gold,80,mono,ink)
      for(const d of [-1,1]){
        oval(180+d*27,114,25,28,white,ink,3)
        oval(180+d*27+12*punch,114,8,9,ink)
        oval(180+d*27,155+43*at(3.59,.74),6,10,aqua,ink,1)
      }
    }else{
      const z=at(4.4,.45)-at(5.42,.5)
      camera(180+65*z,135-39*z,1+.65*z)
      room()
      mom(65,209,1.27)
      baby(139,154,.83)
      ball(245,181,51,.4*at(5.12,.51),aqua,'shock')
      if(t>5.18)oval(228,178+22*at(5.18,.55),4,7,aqua,ink,1)
      end()
    }
  }
  function shore(){
    box(0,0,360,270,vertical(0,122,'#217bc7','#ffe499'))
    oval(269,57,31,31,'#fff6af')
    for(let j=0;j<3;j++)for(let i=0;i<4;i++)oval(j*159+16*i-t*6,40+j*12-5*sin(i),19,8,'#fffbdb99')
    box(0,118,360,152,vertical(118,255,'#1766a8','#1ee0cf','#1c8eb0'))
    for(let i=0;i<52;i++){
      const x=i*157%365+7*sin(i+t*2),y=123+i*31%149
      line(x,y,x+11,y,'#ffeab78c',1.8)
    }
    for(let i=0;i<3;i++){
      const x=89+i*25
      path('M'+x+' 59 q5 -6 10 0 q5 -6 10 0',null,dark,1.5)
    }
  }
  function palm(x:number,y:number,s:number){
    transform(x,y,s)
    path('M-10 4 Q-58 -81 2 -137 Q-29 -72 14 4Z','#ac552e',ink,3)
    for(let j=0;j<7;j++)line(-22-7*sin(j*.63),-8-j*14,-1-12*sin(j*.59),-14-j*14,ink,1.5)
    for(let i=-3;i<=3;i++){
      transform(2,-130,.94,i*.73+.07*sin(t*4))
      path('M0 0 Q-34 -33 -1 -85 Q12 -73 12 -49 L5 -44 L13 -39 Q20 -23 0 0Z','#2c9963',ink,2)
      line(0,-5,0,-62,'#7fc548',2)
      end()
    }
    for(let i=0;i<2;i++)oval(-15+17*i,-125,12,13,'#633628',ink,2)
    end()
  }
  function beach(){
    shore()
    oval(165,247,289,84,'#fffee4')
    oval(154,246,281,78,vertical(165,270,'#ffe091','#df9741'))
    for(let j=0;j<40;j++)oval(j*89%360,186+j*71%86,2,1,'#754b3677')
  }
  function witness(){
    if(t<2.1){
      box(0,0,360,270,vertical(0,270,'#13152c','#623f56','#150f26'))
      for(let i=0;i<9;i++)line(i*49,0,i*49,270,'#411f32',5)
      for(let j=0;j<2;j++){
        const x=52+j*256
        path('M'+x+' 0 l-86 258 h172Z','#ffef9c19')
        ball(x,117,38,0,'#5f4b79','angry')
        box(x-36,99,72,14,ink)
      }
      pin(180,174,1.38,'shock',.036*sin(44*t))
      box(133,38,94,26,ink)
      box(0,154,360,116,vertical(154,238,'#c47146','#3a1d28'))
      box(89,129,182,89,'#773529')
      line(87,129,274,129,gold,4)
      line(241,132,223,93,ink,5)
      oval(220,93,11,7,dark)
      label('BIG MAPLE TRIAL',180,151,18,gold,163,mono,ink)
      label('WITNESS  07',180,190,26,white,157,mono,ink)
      if(t>1){
        transform(180,115,1+(1-at(1, .24))*2,-.16)
        box(-124,-24,248,48,'#cf0b2d')
        label('NEW IDENTITY',0,1,29,white,226,mono)
        end()
      }
    }else if(t<4.13){
      beach()
      palm(92,200,1)
      pin(198,203,1.27,'smug')
      path('M153 83 Q190 73 242 84 Q192 101 153 83Z',gold,ink,2)
      path('M171 80 Q171 46 217 65 L226 81Z',gold,ink,2)
      line(172,75,222,76,red,6)
      path('M172 85 H224 L220 96 Q210 103 203 96 L198 91 L193 96 Q185 103 176 96Z',ink)
      for(const x of [182,210])line(x,94,x+5,88,white,2)
      path('M198 106 Q186 98 178 111 L168 105 Q173 123 198 113 Q223 123 228 105 L218 111 Q210 98 198 106Z','#663628',ink,2)
      line(225,155,261,146,dark,7)
      path('M248 128 H280 L272 148 H256Z','#fc4d64',ink,2)
      line(266,137,278,113,white,3)
      path('M267 118 L282 109 L292 122Z',rose,ink)
      label('UNDISCLOSED LOCATION',180,234,17,white,259,mono,dark)
      if(t>3.17){
        const p=at(3.17,.72)
        transform(127+68*p,155-58*p)
        oval(0,0,88,88,null,'#0b1327b5',13)
        for(let j=0;j<4;j++){c.rotate(Math.PI/2);line(12,0,86,0,'#161526b3',2)}
        oval(0,0,3,3,red);end()
      }
    }else{
      const drop=at(4.26,.62)
      beach()
      palm(120,199,.99)
      const crush=at(4.86,.12)
      pin(152,205,1.15,crush?'dead':'shock',0,'',1-.79*crush)
      ball(151,38+115*drop-33*pulse(4.87,.6),40,drop*6.32,'#855334')
      for(let j=0;j<10;j++){
        const a=j*.628
        line(151+cos(a)*37,38+115*drop-33*pulse(4.87,.6)+sin(a)*37,151+cos(a)*44,38+115*drop-33*pulse(4.87,.6)+sin(a)*44,ink,2)
      }
      blast(152,170,4.86/8,gold)
      const pop=at(5.14,.46)
      transform(276,276-129*pop)
      ball(0,0,43,0,'#2a8f67','smug')
      box(-42,-19,84,14,ink)
      path('M-32 -32 L0 -64 L37 -32Z',ink,gold,2)
      oval(0,-43,6,4,white)
      oval(0,-43,2,3,ink)
      end()
      path('M186 243 Q185 167 269 168 H361 V271 H158Z','#208eb0')
      for(let i=0;i<11;i++)oval(267-i*7,166+i*i*.79+3*sin(i+t*6),11,6,'#55dad1')
      for(let i=0;i<7;i++)oval(259+i*19,166+3*sin(i+t*6),16,6,'#55dad1')
      if(pop>.8)label('BIG MAPLE',274,60,16,white,106,mono,ink)
    }
  }
  function party(){
    const swing=at(3.69,.42), hit=at(4.05,.5)
    function yard(){
      meadow()
      for(let k=0;k<2;k++){
        const x=16+k*315
        for(let i=0;i<4;i++){
          const y=102+sin(i*5.1+t*3)*24
          line(x+10*sin(i*3),y,x,192,ink,1)
          oval(x+10*sin(i*3),y,14,18,[gold,rose,aqua,red][i],ink,1.5)
        }
        box(x-20,175,46,44,k?rose:gold)
        box(x,175,7,44,white)
      }
      for(let i=0;i<=13;i++){
        transform(29*i,16+18*sin(i*.23),1,.07*sin(4*t+i))
        path('M-14 -7 H14 L0 19Z',[gold,aqua,rose,white][i%4],ink,1)
        end()
      }
    }
    function guest(x:number,y:number,s:number,shocked:boolean){
      transform(x,y,s)
      pin(0,0,1,shocked?'shock':'smug')
      path('M-19 -102 L0 -142 L22 -102Z',rose,ink,2)
      line(-10,-115,13,-115,gold,5)
      oval(0,-142,6,6,gold,ink,1)
      end()
    }
    function batter(x:number,y:number,s:number){
      transform(x,y,s)
      ball(0,0,44,0,'#9e60d5','smug')
      path('M-45 -23 Q0 -16 44 -24 V6 Q0 9 -45 6 L-63 8 L-51 -10 L-65 -28Z',rose,ink,2)
      transform(26,24,1,-.98+.73*at(.61,.61)-.7*at(2.92,.69)+2.82*swing)
      path('M-5 16 L-6 -32 L-13 -98 Q0 -121 13 -98 L6 -32 L5 16Z',vertical(-115,5,'#ffe4a1','#a85325'),ink,3)
      for(let i=0;i<4;i++)line(-8,-20+i*6,8,-20+i*6,ink,3)
      oval(0,2,13,12,white,ink,3)
      end()
      end()
    }
    function target(x:number,y:number,s:number){
      transform(x,y,s,.12*sin(t*5))
      line(0,-20,0,-199,ink,3)
      path('M-33 17 L-23 -27 L18 -26 L27 -54 L49 -47 L55 -24 L34 -22 L30 17Z',gold,ink,3)
      for(let i=0;i<5;i++)box(-25, -24+8*i,50,7,[aqua,rose,gold,mint,rose][i])
      for(const d of [-1,1])line(22*d,16,24*d,37,rose,10)
      oval(39,-39,4,4,ink)
      end()
    }
    if(t<2.08){
      yard()
      target(203,95,1.04)
      batter(88,162,1)
      guest(268,215,.8,false)
      label('HAPPY BIRTHDAY!',180,237,23,white,233,'Impact, sans-serif',ink)
    }else if(t<3.47){
      // The pin politely steps between the bat and the donkey to light his candle.
      yard()
      target(293,63,.71)
      guest(170,232,1.37,t>3.03)
      box(144,178,103,48,'#f67a8d')
      oval(195,178,52,13,white,ink,2)
      for(let i=0;i<8;i++)oval(152+i*12,183,6,7,white)
      box(191,144,8,35,aqua)
      oval(195,137,6,10+sin(29*t)*2,gold,red,2)
      label('10',195,207,29,white,53,mono,ink)
      if(t>2.94)label('!',241,81,51,gold,33,mono,ink)
    }else{
      yard()
      target(286,80,.91)
      if(hit<.7)guest(209+191*hit,202-44*hit,.96,true)
      if(hit<1){
        transform(241+166*hit,174-88*hit,.74,hit*7)
        box(-51,0,102,40,rose)
        oval(0,0,51,12,white,ink,2)
        box(-4,-35,8,34,aqua)
        oval(0,-42,6,10,gold,red,2)
        label('10',0,23,25,white,50,mono,ink)
        end()
      }
      batter(83,143,1)
      const u=sat((t-4.05)/1.29)
      if(u)for(let i=0;i<49;i++){
        const x=209+173*u*cos(4.5*i),y=137-230*u*(.71+.47*sin(i*7))+261*u*u
        transform(x,Math.min(y,191+i%6*7),1,i+u*9)
        const col=[gold,red,mint,aqua,rose][i%5]
        path('M0 0 L-11 -4 V4Z M0 0 L11 -4 V4Z',white,ink,1)
        oval(0,0,6,5,col,ink,1)
        end()
      }
      blast(207,133,4.03/8,rose)
      for(const d of [-1,1]){
        const p=at(4.7,.69)
        guest(199+d*(220-166*p),185+6*sin(t*27),.62,false)
      }
      const p=at(5.35,.39)
      if(p>0){
        box(118,102-39*p,124,32,ink)
        label('MORE!',180,118-39*p,24,gold,101,mono)
      }
    }
  }
  function rescue(){
    box(0,0,360,270,vertical(0,270,'#142d47','#3e6081',ink))
    function stranded(x:number,y:number,s:number,shocked:boolean){
      transform(x,y,s)
      pin(0,0,1,shocked?'shock':'look')
      path('M-23 -76 L-14 -83 L-7 -75 L0 -81 L8 -75 L21 -82 L12 -40 L5 -52 L-2 -32 L-8 -47 L-17 -41Z','#964c29',ink,2)
      path('M-24 -89 Q-41 -128 -14 -114 Q-4 -140 12 -110 Q43 -120 23 -89 Q16 -115 -24 -89Z','#964c29',ink,2)
      for(const d of [-1,1]){
        transform(22*d,-39,1,d*(1+.42*sin(t*13))*(1-at(4.18,.38)))
        line(0,0,0,-34,ink,6)
        oval(0,-36,8,9,white,ink,2)
        end()
      }
      end()
    }
    function friend(x:number,y:number,r:number){
      ball(x,y,r,.09*sin(6*t),aqua)
      transform(x,y,r/30)
      path('M-19 -16 Q0 -24 19 -16 L15 -3 L5 -4 L0 -11 L-5 -4 L-15 -3Z',ink)
      path('M-19 -16 Q0 -24 19 -16 L15 -3 L5 -4 L0 -11 L-5 -4 L-15 -3Z',null,gold,1)
      line(-12,-10,-9,-13,white,1.5)
      end()
    }
    function island(){
      shore()
      oval(165,200,143,36,white)
      oval(163,196,134,33,vertical(160,224,'#fff0ae','#d07949'))
      palm(79,185,.74)
    }
    function pilot(x:number,y:number,s:number){
      transform(x,y,s)
      box(-151,-77,291,185,'#b44027')
      box(-122,-63,231,125,ink)
      box(-117,-58,222,114,'#529cbd')
      ball(0,3,54,0,'#ffb827','smug')
      path('M-53 -16 Q-47 -82 17 -52 Q44 -48 53 -16Z',white,ink,3)
      box(-5,-48,11,22,red)
      box(-11,-43,23,11,red)
      thumbsUp(64,11,1.15)
      end()
    }
    if(t<1.87){
      island()
      stranded(149,178,1,false)
      friend(234,149,29)
      label('S O S',164,205,28,'#9c4926',116,mono)
      oval(526-331*at(.38,1.42),174,91,27,'#1011226a')
    }else if(t<2.88){
      pilot(180,129,1.39)
      label('WE GOT YOU',180,232,24,white,204,mono,ink)
    }else if(t<5.42){
      const lift=at(3.95,1.17)
      island()
      stranded(149,181,1,lift>.12)
      const y=149-228*lift
      friend(234,y,29)
      const h=y-33-144*(1-at(2.88,.78))
      line(234,-250,234,h,ink,4)
      for(const d of [-1,1]){
        const x=234+d*(52-21*at(3.58,.31))
        line(234,h,x,h+13,ink,5)
        line(x,h+13,x,h+49,ink,5)
        line(x,h+49,234+d*11,h+63,ink,5)
      }
      if(lift>.26)label('?',189,66,38,white,35,mono,ink)
    }else{
      const p=at(5.42,.39)
      pilot(96,123,.92)
      for(let i=0;i<4;i++)line(217,65+i*23,360,65+i*23,'#7cacc036',2)
      friend(210,155-29*p,49)
      thumbsUp(260,126,.9)
      box(0,170,360,100,vertical(170,240,'#cc512b',ink))
      for(let i=0;i<21;i++)oval(8+17*i,180,2,2,'#ffad63')
      label('BOTH ON BOARD',172,44,18,white,196,mono,ink)
      label('0 PINS',303,89,15,gold,80,mono,ink)
      label('2 BALLS',302,109,15,mint,80,mono,ink)
    }
  }
  if(index===0)nursery()
  else if(index===1)witness()
  else if(index===2)party()
  else rescue()
}
