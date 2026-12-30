import {lot, dark, white, gold, red, mint, sin, cos, ease, sat} from './backlot'

// Eight-second director's cuts. Camera and sound cues share a clock in seconds.
// All movement is sampled, including particles, so the player can seek backwards.
export const premieres = [
  {title:'HOME WRECKER',cue:'homer',sound:'proposal'},
  {title:'MASS EXTINCTION',cue:'clear',sound:'meteor'},
  {title:'RIGGED!',cue:'split',sound:'fix'},
] as const

export function renderPremiere(c:CanvasRenderingContext2D,index:number,n:number){
  const t=n*8
  const a=lot(c,n)
  const {transform,end,box,path,oval,line,radial,vertical,label,mono,ball,pin}=a
  const at=(sec:number,d:number)=>ease((t-sec)/d)
  const flick=(sec:number,d:number)=>sin(Math.PI*sat((t-sec)/d))
  const ink='#100d22'
  function lens(x:number,y:number,scale:number,shake=0){
    transform(180+sin(t*94)*shake,135+cos(t*113)*shake,scale)
    c.translate(-x,-y)
  }
  function glint(x:number,y:number,size:number){
    transform(x,y,size*.1,t*2)
    path('M0 -14 L2 -2 L10 0 L2 2 L0 14 L-2 2 L-10 0 L-2 -2Z',white)
    end()
  }
  function starField(){
    box(0,0,360,270,vertical(0,270,'#040418','#211947','#643152'))
    for(let i=1;i<=165;i++){
      const x=i*83.37%360,y=i*317.89%270
      oval(x,y,.4+.5*(i%2),.8,i%3?'#ffedcb9f':'#83caff')
      if(i%31===0)glint(x,y,2+sin(t*4+i))
    }
  }
  function shakeBurst(x:number,y:number,sec:number,color:string){
    const u=sat((t-sec)/.84)
    if(!u||u>=1)return
    for(let i=1;i<=38;i++){
      transform(x+u*213*cos(i*13),y-234*u*sin(i*7)+170*u*u-98*u,1-.7*u,i+9*u)
      path('M-6 -1 L5 -5 L3 3 L-7 6Z',i%2?white:color,ink,1)
      end()
    }
  }
  function heart(x:number,y:number,s:number,rot=0){
    transform(x,y,s,rot)
    path('M0 19 C-49 -9 -13 -32 0 -13 C13 -32 49 -9 0 19Z','#ef265e','#ffb39e',2)
    oval(-11,-9,5,3,'#fff8e9')
    end()
  }
  function ring(x:number,y:number,s:number,r=0){
    transform(x,y,s,r)
    oval(0,0,13,15,null,ink,8)
    oval(0,0,13,15,null,gold,5)
    path('M-11 -19 L-6 -25 H6 L11 -19 L0 -9Z','#67ecfc',ink,2)
    path('M-6 -25 L0 -9 L6 -25Z M-11 -19 L0 -19 L-6 -25Z',white)
    glint(5,-23,6+4*sin(t*12))
    end()
  }
  function roseBall(x:number,y:number,r:number,angle:number){
    ball(x,y,r,angle,'#45d2e6')
    transform(x,y,r/36,angle)
    path('M-18 12 Q-13 4 -8 9 Q-6 3 0 5 Q-4 20 -18 12Z','#ff4771','#bd1637',.8)
    line(-16,12,-3,8,'#7c1132',1)
    end()
  }
  function proposal(){
    const lift=at(1.02,.67),impact=at(4.26,.44)
    function seats(){
      box(-25,-20,410,320,vertical(0,270,'#24113b','#c34a67','#280d2d'))
      for(let row=0;row<3;row++)for(let j=0;j<8;j++){
        const x=j*55-row*15,y=row*39
        pin(x,y+55+3*sin(j*3+t*5),.48,'look',.09*sin(t*5+j),j%3?'':'cap')
        box(x-26,y+35,51,34,'#20132d')
        box(x-24,y+37,47,26,'#911b3a')
      }
      for(const x of [98,254]){
        box(x-64,82,128,167,ink)
        box(x-60,86,120,156,vertical(86,224,'#fb4762','#901332','#301234'))
        for(let j=0;j<6;j++)line(x-49+20*j,92,x-49+20*j,209,'#530b2855',3)
      }
    }
    function couple(){
      seats()
      const lean=at(1.9,.77)
      const pan=at(4.4,.52)
      const shock=t>2.66
      if(pan<1){
        pin(102-233*pan,225-60*pan,1.48,shock?'shock':'smug',.25*lean-2.1*pan,'cap')
      }
      const a=-.28*lean-.14*pan+.49*flick(4.19,.52)
      transform(246,228,1.48,a)
      pin(0,0,1,pan>.8?'smug':shock||lift>.8?'shock':'look')
      for(const s of [-1,1]){
        for(let i=0;i<3;i++)line(s*(12+i*2),-92,s*(15+3*i),-96-i,ink,1.6)
        oval(s*15,-82,4,2.5,'#ff6a7399')
      }
      path('M-14 -108 Q-43 -131 -30 -99 L-16 -102 Q-2 -90 0 -114Z','#ff2950',ink,1.5)
      oval(-15,-104,4,4,gold,ink,1)
      end()
      if(pan<1){
        const y=314-147*lift-102*pan
        transform(152+17*lift-205*pan,y,1,pan*8)
        line(-54,29,-14,15,ink,7)
        oval(-17,12,13,12,white,ink,3)
        box(-26,-29,52,33,ink)
        box(-22,-25,44,27,'#ffdea5')
        ring(0,0,.96)
        path('M-32 0 H32 L26 24 H-26Z','#b00435',ink,3)
        line(-25,6,26,6,gold,3)
        end()
      }
      if(t>=4.18){
        const p=at(4.18,.19)
        roseBall(-69+201*p-21*pan,127+3*sin(9*t)-33*flick(4.38,.39),59,p*6.28)
      }
      if(t>4.38)ring(103+78*(1-pan),101-102*flick(4.38,.63),1.33,pan*6.28-.24)
      shakeBurst(128,110,4.29,'#ff5075')
      if(pan>.95)for(let i=0;i<6;i++)heart(161+sin(i*51)*110,106-87*((t*.52+i/6)%1),.26+i*.033,sin(t*5+i)*.5)
    }
    if(t<1){
      starField()
      const z=at(.21,.79)
      lens(180,132,1+z*.62)
      for(let i=0;i<9;i++)line(64+30*i,215,64+30*i,270,'#436580',7)
      box(55,34,250,194,ink)
      for(let i=0;i<24;i++)for(const y of [41,221])oval(64+i*10,y,2.5,2.5,(i+Math.floor(t*9))%3?gold:white)
      transform(72,51,.6);couple();end()
      label('KISS CAM',180,64,31,white,150,'Impact, sans-serif','#d51b52')
      for(const s of [-1,1])heart(180+s*88,64,.63+.06*sin(t*12))
      for(let j=0;j<10;j++)oval(j*42,268+sin(j*13)*9,27,36,ink)
      end()
    }else if(t>=2.95&&t<4.18){
      // The stadium operator pans off the couple and finds the incoming home run.
      const u=at(2.95,1.22)
      starField()
      for(const s of [-1,1]){
        const x=180+s*(88+66*u)
        line(x,147,x+22*s,275,ink,12)
        box(x-33,123,66,44,ink)
        for(let j=0;j<12;j++)oval(x-23+j%4*15,130+Math.floor(j/4)*14,5,5,white)
        oval(x,145,77,77,radial(x,145,77,'#ffedab99','#ffedab00'))
      }
      path('M0 189 Q180 244 360 189 V270 H0Z','#232348')
      for(let i=0;i<160;i++)box(i*83%360,215+i*17%55,4,2,i%3?gold:red)
      const x=181+32*sin(t*6)*(1-u)
      ball(x,116-58*sin(u*3.14),7+204*u**6,t*8,'#45d2e6')
      for(const s of [-1,1])for(const k of [-1,1]){
        const y=116-58*sin(u*3.14),w=38+68*u
        line(x+s*w,y+k*w,x+s*(w-14),y+k*w,white,2)
        line(x+s*w,y+k*w,x+s*w,y+k*(w-14),white,2)
      }
      label('117 MPH',180,221,23,gold,123,mono,ink)
    }else{
      lens(180,129,1.04+.14*at(1.03,1.7),7*flick(4.26,.37))
      couple()
      end()
      if(t<2.95)label('MARRY ME?',180,231,31,white,180,'Impact, sans-serif','#b30743')
      if(t>=5)label('SHE SAID YES',180,37,21,white,172,'Impact, sans-serif','#b30743')
    }
    if(t>1&&t<5){
      box(13,27,61,17,'#cf0d45')
      label('● LIVE',44,36,13,white,55,mono)
      label('CAM 03',310,23,12,white,60,mono,ink)
    }
  }
  function meteor(){
    const glow='#ffb14e'
    function world(x:number,y:number,r:number){
      transform(x,y,r/48)
      oval(0,0,53,53,radial(0,0,53,'#44fbff','#67eaff88','#52e8ff00'))
      oval(0,0,48,48,radial(-19,-27,75,'#7ffaff','#2374d9','#08133b'),'#9befff',1)
      path('M-41 -21 Q-22 -52 1 -40 L11 -29 L-1 -24 L-5 -14 L-24 -8 L-18 5 L-7 9 L-32 1Z M-12 4 L11 9 L16 19 L1 24 L-7 39 L-13 22 L-21 15Z M19 -31 L35 -27 L42 -8 L35 -12 L34 11 L24 23 L15 4 L9 -4 L22 -17Z',vertical(-33,34,'#dcf56c','#168558'))
      for(let i=0;i<5;i++)oval(sin(i*5)*20,12*i-31,14,1.8,'#fff9')
      end()
    }
    function valley(){
      box(-10,-10,380,290,vertical(0,180,'#3d3984','#ef7060','#ffd562'))
      oval(92,86,48,48,'#ffe98c')
      path('M0 161 L46 84 L80 147 L138 109 L156 144 L240 101 L260 153 L340 71 L360 99 V206 H0Z','#994653')
      path('M158 167 Q220 129 242 79 H268 Q280 119 360 164Z','#562846')
      path('M231 101 L242 79 H268 L289 114 L264 94 L259 108 L249 90Z','#ff9a45')
      for(let i=0;i<10;i++){
        const y=(t*22+i*9)%91
        oval(255+y*.4,73-y,8+y*.26,8+y*.22,'#4c284949')
      }
      path('M0 169 Q47 131 155 164 Q199 175 360 145 V270 H0Z',vertical(150,270,'#acb042','#164348',ink))
      for(let i=0;i<96;i++){
        const x=i*115%360,y=180+i*11%86
        line(x,y,x-3,y-6,i%2?'#144344':'#f9ef963b',2)
      }
      for(const x of [25,331]){
        transform(x,196,x<90?1:.8)
        path('M-6 0 Q-20 -57 0 -121 Q-6 -55 7 0Z','#231b3a')
        for(let i=-2;i<=2;i++){
          transform(0,-120,1,i*.85+sin(t*3)*.08)
          path('M0 0 Q-34 -36 0 -76 Q24 -41 10 -21 L3 -25 L8 -16Z','#183b3f',ink,1)
          end()
        }
        end()
      }
    }
    function rex(x:number,y:number,s:number,surprise:boolean){
      transform(x,y,s)
      path('M-20 -48 Q-41 -8 -91 -38 Q-64 -4 -18 -4Z','#67a940',ink,3)
      c.save()
      for(let j=0;j<5;j++){
        path('M-9 -53 L-20 -73 L10 -56Z','#f07738',ink,2)
        c.translate(-10,6)
      }
      end()
      pin(0,0,1,surprise?'shock':'look')
      path('M-24 -76 C-41 -117 1 -133 24 -114 Q59 -118 52 -91 L22 -92 Q17 -113 -8 -100 L-17 -72Z','#8ec143',ink,2.7)
      path('M24 -91 L29 -83 L34 -91 L39 -82 L45 -91',white,ink,1.4)
      oval(42,-104,2.6,3.2,ink)
      oval(2,-111,5,6,white,ink,1.4)
      oval(3,-113,2.3,3.2,ink)
      for(const side of [-1,1]){
        oval(side*18,-1,14,6,'#92c43a',ink,2)
        line(19*side,-42,30*side,-39,ink,9)
        line(19*side,-42,30*side,-39,'#92c43a',5)
      }
      end()
    }
    if(t<1.92){
      starField()
      lens(180,135,1+at(0,1.92)*.12)
      world(243,74,41)
      const lane=vertical(90,256,'#ffc95f','#965631','#381834')
      path('M205 104 L261 104 L322 270 H-80Z',lane,ink,4)
      for(let i=0;i<=12;i++)line(205+i*4.7,104,-80+i*33.5,270,'#411b3259',1.2)
      for(let i=0;i<7;i++)oval(90+i*28,194+6*Math.abs(3-i),3,6,ink)
      for(const i of [0,1])line(205+56*i,104,-80+402*i,270,'#5beaff',4)
      const roll=at(.61,1.28)
      ball(70+163*roll,210-133*roll,55-44*roll,roll*13,'#eb5421')
      label('EARTH   •   LANE  01',113,47,14,white,158,mono,ink)
      end()
    }else if(t<5.17){
      const panic=at(3.2,.11), zoom=flick(3.05,1.04)
      lens(180-53*zoom,135-31*zoom,1+.92*zoom,3*flick(4.7,.33))
      valley()
      const run=at(4.02,.83)
      rex(124-192*run,188-11*Math.abs(sin(t*19))*panic,1.08,panic>0)
      rex(210-90*run,201-6*Math.abs(sin(t*19))*panic,.57,panic>0)
      for(let i=0;i<3;i++)oval(261+i*17,193+4*sin(i*2),11,16,'#f5d77a',ink,2)
      const d=at(2.59,2.18)
      transform(349-152*d,9+159*d**3, .06+1.26*d**4,-.2)
      for(let i=0;i<22;i++){
        const q=(t*1.9+i/22)%1
        oval(q*162,-q*136,51*(1-q),50*(1-q),i%2?'#ff4114bb':'#ffd234ab')
      }
      ball(0,0,42,t*5,'#ed5722')
      end()
      if(t<3.13)label('66,000,000 BC',147,40,17,white,159,mono,ink)
      if(t>=4.68){
        const u=at(4.68,.36)
        oval(187,178,365*u,355*u,radial(187,178,350,'#fff9ba','#ff822e','#b33623'))
        shakeBurst(191,174,4.68,glow)
      }
      end()
    }else{
      // Museum match cut. Exhibit preserves the exact moment of impact.
      box(0,0,360,270,vertical(0,270,'#0d162b','#477076','#143544'))
      for(let i=0;i<6;i++)box(i*65,0,3,270,'#08163355')
      for(let i=0;i<3;i++)oval(62+i*117,86,97,97,radial(62+i*117,86,97,'#fffacb6b','#ffe19500'))
      box(33,145,294,52,ink)
      box(33,145,294,7,'#dba65e')
      path('M48 144 V51 L70 34 H289 L312 51 V144Z','#b98157',ink,4)
      path('M54 136 V57 L74 41 H282 L304 55 V136Z','#794839')
      for(let i=0;i<78;i++)oval(61+i*59%233,49+i*77%81,i%4,1,'#fdb86948')
      transform(156,124,.72,-.42)
      for(let i=0;i<9;i++){
        oval(-10-12*i,-44+2*i,6,5,white,ink,1.5)
        if(i<5)line(-12-12*i,-40+2*i,-14-12*i,-17+2*i,white,4)
      }
      pin(0,0,1,'dead')
      path('M-21 -102 Q-10 -130 16 -115 L50 -105 L49 -95 H15Z',white,ink,3)
      oval(5,-109,6,5,ink)
      end()
      ball(239,91,38,-.37,'#884633')
      label('EXHIBIT 01    •    FOUL PLAY',180,165,12,gold,201,mono)
      if(t<5.6)box(0,0,360,270,'rgba(255,211,124,'+(1-at(5.17,.4))+')')
    }
  }
  function fix(){
    function screen(x:number,y:number,w:number,h:number){
      box(x-5,y-5,w+10,h+10,ink)
      box(x-2,y-2,w+4,h+4,'#669193')
      box(x,y,w,h,'#08262d')
      for(let i=0;i<h;i+=5)line(x,y+i,x+w,y+i,'#65ffb71a',1)
    }
    function seal(x:number,y:number,s:number){
      transform(x,y,s)
      for(let i=0;i<36;i++){
        c.rotate(Math.PI/18)
        line(0,47,0,54+(i%2)*9,'#ffcf5980',1.4)
      }
      path('M0 -48 L51 35 H-51Z',ink,gold,3)
      path('M-32 6 Q0 -19 32 6 Q0 33 -32 6Z',white,gold,2)
      ball(sin(t*6)*10,6,12,0,'#009866')
      end()
    }
    function office(){
      box(0,0,360,270,vertical(0,270,'#050a19','#065257','#020613'))
      for(let i=0;i<5;i++){
        screen(i*79-13,43,64,70)
        for(let j=0;j<12;j++)box(i*79-8+j*4,101,2,-12-21*Math.abs(sin(j*73+i+t*2)),mint)
      }
      for(let k=0;k<2;k++){
        const x=41+278*k
        for(let j=0;j<6;j++)line(x+j*6-15,0,x+j*8-21,175,'#081419',5)
        oval(x,51,45,50,radial(x,51,47,'#ff482a88','#ff1b0300'))
        oval(x,51,6,6,red)
      }
      seal(180,54,.71)
      path('M0 187 L77 157 H289 L360 188 V270 H0Z',vertical(156,265,'#ad6232','#552033',ink),ink,3)
      for(let i=0;i<20;i++)line(i*20,188,i*20-41,270,'#ffb56642')
    }
    if(t<1.88){
      const slide=at(.68,.71)
      lens(180,135,1+at(0,1.88)*.21)
      office()
      pin(94,174,1.1,'look',.14,'bow')
      path('M69 76 L74 45 L88 48 L105 41 L116 70Z',ink)
      line(54,79,134,66,ink,8)
      ball(254,119,48,-.15,'#199777','smug')
      oval(267,107,11,12,'#d6ffee42',gold,2)
      line(277,112,291,156,gold,1)
      transform(80+124*slide,174,1)
      box(-61,-33,122,60,ink)
      box(-56,-28,112,51,'#6a3a2d')
      for(let j=0;j<8;j++){
        const x=-42+j%4*28,y=-14+20*Math.floor(j/4)
        box(x-11,y-8,23,15,'#599555')
        box(x-10,y-7,21,11,'#94df79')
        label('$',x,y,12,ink,17,mono)
      }
      box(-60,14,120,16,ink)
      for(const x of [-39,39])box(x,18,11,8,gold)
      end()
      label('BIG MAPLE',180,224,21,gold,159,mono,ink)
      end()
    }else if(t<3.62){
      const pull=at(2.56,.36)
      box(0,0,360,270,vertical(0,270,'#112b37','#1e5359',ink))
      screen(26,30,171,207)
      label('LANE  07',111,51,18,mint,145,mono)
      for(let i=0;i<10;i++){
        const row=Math.floor((Math.sqrt(8*i+1)-1)/2)
        const side=i-row*(row+1)/2-row/2
        const keep=i===6||i===9
        oval(111+side*36,184-row*32,11,11,pull&&!keep?'#08353c':pull?red:mint,keep?white:'#60b69a',1)
        label(String(i+1),111+side*36,184-row*32,12,keep&&pull?white:ink,18,mono)
      }
      label(pull?'SPLIT LOCKED':'AUTO',111,216,14,pull?gold:mint,137,mono)
      box(213,25,125,216,ink)
      box(220,32,111,201,'#466271')
      a.hazard(223,39,104)
      a.hazard(223,212,104)
      box(256,69,33,129,ink)
      const y=74+118*pull
      line(272,136,272,y,'#adccca',14)
      line(269,136,269,y,white,3)
      oval(272,y,25,25,radial(263,y-11,33,'#ffd079','#fe2e22','#87172c'),ink,3)
      transform(386-86*at(1.91,.57)+83*at(3.13,.4),y)
      line(2,4,120,14,ink,39)
      box(14,-17,20,44,white)
      oval(1,1,23,23,'#e5d9b4',ink,3)
      for(let j=0;j<3;j++)oval(-14+j*12,-13,8,13,white,ink,2)
      end()
    }else if(t<5.54){
      const lock=at(3.65,.47),hit=at(4.53,.59)
      box(0,0,360,270,vertical(0,270,'#120920','#383156','#cc7536'))
      path('M83 102 H277 L395 270 H-35Z',vertical(102,270,'#ffc977','#914a22','#f6a233'),ink,3)
      for(let i=0;i<=14;i++)line(83+i*14,103,-35+i*31,270,'#42132d66',1)
      screen(97,19,166,60)
      label('LANE 07',180,47,22,mint,133,mono)
      for(const s of [-1,1]){
        transform(180+s*87,99-134*(1-lock))
        line(0,-119,0,-15,'#7ea299',8)
        path('M-22 10 V-25 Q0 -48 22 -25 V10 H9 V-16 Q0 -30 -9 -16 V10Z',red,ink,3)
        for(const x of [-22,9])box(x,0,13,10,white)
        end()
      }
      for(let row=3;row>=0;row--)for(let i=0;i<=row;i++){
        const s=i-row/2,held=Math.abs(s)===1.5
        const u=held?0:hit
        pin(180+58*s+160*u*(s||1),167-row*9-113*u+u*u*312,.61,held?'smug':'shock',s*u*6)
      }
      const approach=at(4.02,.59)
      ball(180,343-196*approach,57-30*approach,approach*8,'#288bd6')
      shakeBurst(180,154,4.52,gold)
    }else{
      office()
      transform(180,114,1,-.12)
      box(-128,-88,256,191,'#ffebba')
      box(-120,-80,240,175,'#79492f')
      box(-118,-78,236,171,'#ffebba')
      label('OFFICIAL REVIEW',0,-59,20,ink,204,mono)
      seal(0,-17,.47)
      for(let i=0;i<5;i++)line(-85,17+i*11,84,17+i*11,'#733b2d88',2)
      const stamp=at(5.78,.17)
      if(stamp>0){
        transform(0,5,1+1.1*(1-stamp),.22)
        box(-87,-22,174,44,'#af132b')
        box(-83,-18,166,36,'#ffe8ae')
        label('FAIR PLAY',0,1,30,'#b41123',154,mono)
        end()
      }
      end()
    }
  }
  if(index===0)proposal()
  else if(index===1)meteor()
  else fix()
}
