import {lot,white,gold,mint,red,sin,cos,PI,ease,sat} from './backlot'

export const matinee=[
  {title:'FINAL DESTINATION',cue:'clear',sound:'freeway'},
  {title:"OCEAN'S TEN",cue:'clear',sound:'heist'},
  {title:'WRECKING CREW',cue:'clear',sound:'beam'},
  {title:'PEARL HARBOWL',cue:'clear',sound:'harbor'},
  {title:'THE RAPTURE',cue:'clear',sound:'heaven'},
  {title:'WITNESS PROTECTION',cue:'raid',sound:'sedan'},
  {title:'LAST SUPPER',cue:'clear',sound:'banquet'},
  {title:'FRIENDLY FIRE',cue:'clear',sound:'portrait'},
  {title:'NATURAL SELECTION',cue:'clear',sound:'penguins'},
  {title:'BOWLMAGEDDON',cue:'clear',sound:'asteroid'},
  {title:'BLACK FRIDAY',cue:'clear',sound:'sale'},
  {title:'NO COUNTRY',cue:'raid',sound:'coin'},
  {title:'CLOSING TIME',cue:'raid',sound:'elevator'},
  {title:'GREEN MILE',cue:'raid',sound:'chair'},
  {title:'CARTEL DELIVERY',cue:'raid',sound:'suitcase'},
] as const

export const featureSeconds=14
export function renderMatinee(c:CanvasRenderingContext2D,index:number,n:number){
  const t=n*featureSeconds
  const {box,oval,path,line,vertical,radial,transform,end,pin,ball,blast,city,meadow,set,label,mono,hazard,arc}=lot(c,n)
  const at=(s:number,d:number)=>ease((t-s)/d)
  const ink='#070f20',ice='#b7f6ff',steel='#718599',orange='#ff783d'
  const age=t-8.25
  function camera(x:number,y:number,k:number,roll=0){
    transform(180,135,k,roll)
    c.translate(-x,-y)
  }
  function card(s:string,y=232,color=white){
    const w=Math.min(336,s.length*9+25)
    box(180-w/2,y-13,w,26,ink)
    label(s,180,y,15,color,w-12,mono)
  }
  function glow(x:number,y:number,r:number,col=gold){
    if(r>0)oval(x,y,r,r,radial(x,y,r,white,col,'#ff6b2400'))
  }
  function shades(x:number,y:number,k:number){
    transform(x,y,k)
    line(-22,-4,22,-4,ink,4)
    for(const d of [-1,1]){
      oval(d*10,0,9,7,ink,steel,1)
      line(d*10-5,0,d*10,-4,ice,1.4)
    }
    end()
  }
  function row(y:number,k:number,hat='',start=27,step=34){
    for(let j=0;j<10;j++){
      const u=Math.max(0,age-j*.023),p=sat(u/1.18)
      const x=start+step*j
      oval(x,y+2,24*k,4,'#0006')
      pin(x+sin(7*j)*p*33,y-(115+44*cos(j*9))*arc(p),k,u?'dead':t>7?'shock':'look',p*(j%2?7.85:-7.85),hat)
    }
  }
  function sea(y:number){
    box(0,y,360,270-y,vertical(y,270,'#2c9fb2','#073650',ink))
    for(let j=0;j<90;j++){
      const x=180+190*sin(43*j+t*.32),h=y+(j*71)%(270-y)
      line(x,h,x+14,h+1,'#bafaff66',1.3)
    }
  }
  function car(x:number,y:number,k:number,windows=true){
    transform(x,y,k)
    oval(0,4,149,13,'#05061380')
    path('M-136 0 V-42 L-75 -51 L-42 -89 H64 L99 -52 L139 -42 V0Z',vertical(-90,0,steel,ink,'#19304b',ink),ink,3)
    path('M-61 -53 L-37 -82 H55 L87 -53Z','#0c1831',steel,2)
    if(windows){
      const h=29*(1-at(4.5,1.8))
      box(-35,-52-h,48,h,'#6090a5')
      box(18,-82,36,29,'#497285')
    }
    line(-128,-13,134,-13,steel,2)
    box(-135,-38,25,12,gold);box(125,-38,14,13,red)
    for(const d of [-1,1]){
      oval(87*d,0,25,25,ink)
      oval(87*d,0,14,14,steel,white,2)
      oval(87*d,0,6,6,ink)
    }
    end()
  }
  function freeway(){
    box(0,0,360,270,vertical(0,150,'#153454','#ffb85c'))
    oval(275,68,36,36,'#fff197')
    for(let j=0;j<15;j++)path('M'+(j*36-50)+' 107 l40 -'+(33+24*sin(j*7))+' l54 65Z','#673f51')
    box(0,103,360,167,'#8b6244')
    path('M148 103 H212 L420 270 H-60Z',vertical(103,270,'#494761',ink))
    for(let j=0;j<12;j++){
      const u=((j+t*4.7)%12/12)**2
      for(const d of [-1,1]){
        line(180+d*(11+58*u),103+167*u,180+d*(13+68*u),108+187*u,gold,1+4*u)
        box(180+d*(43+221*u),103+167*u-36*u,4+7*u,39*u,white)
      }
    }
    if(t<4.65){
      const zoom=at(1.5,2.2)
      transform(180,135,1+1.22*zoom,.017*sin(t*15))
      transform(0,19+sin(t*19)*2)
      for(const d of [-1,1])box(58*d-14,0,28,46,ink)
      box(-88,-70,176,89,'#a5332d');hazard(-88,0,176)
      for(let j=0;j<3;j++)ball(49*j-49,-31,25,0,'#47495c')
      ball(0,-72,29,0,'#232744')
      for(let j=-7;j<=7;j++){
        const u=at(3.82,.6)
        transform(j*11+Math.sign(j)*74*u,-48+15*cos(j*.2)+u*67,1,u*j)
        oval(0,0,8,4,null,j===0&&t>3.5?orange:steel,3);end()
      }
      if(t>3.82)blast(0,-33,3.82/14,orange,9)
      end();end()
      if(t<1.9)card('I-10  /  KEEP YOUR DISTANCE')
    }else if(t<6.6){
      const u=at(4.65,1.95)
      ball(180+35*sin(u*6),123+113*u-74*Math.abs(sin(u*PI*2)),21+107*u,t*6,'#222e46')
    }else if(t<10){
      box(0,0,360,270,vertical(0,200,'#7796a4','#f2b280'))
      for(let j=0;j<10;j++){
        const x=48+66*(j%5),y=j<5?144:233
        box(x-30,y-76,60,100,'#4d3843')
        pin(x,y,.87,t>7.35?'shock':'look',.05*sin(j+t*9))
      }
      for(const x of [13,347])box(x,0,9,270,ink)
      box(0,218,360,52,'#252336')
      label('LANE 10  •  TEAM SHUTTLE',180,239,17,gold,290,mono)
      const u=at(7.32,1.13)
      if(u)ball(180,388-254*u,180*u,t*3,'#303248')
      blast(180,142,8.22/14,ice,72)
    }else{
      box(33,54,294,115,ink)
      box(40,61,280,101,vertical(61,162,'#5c94bc','#ffd59a'))
      ball(113,122,49,0,'#b32331','smug')
      shades(115,114,1.47)
      for(let i=0;i<10;i++)pin(185+i*13,141,.19,'dead',1.5)
      label('OBJECTS WERE CLOSER',245,81,10,ink,132,mono)
    }
  }
  function heist(){
    set('#0c152a','#276871','#203347',182)
    for(let i=0;i<12;i++)line(30*i,0,30*i,180,'#11263c',3)
    const u=at(5.13,2)
    if(t<3.18){
      for(let j=0;j<10;j++){
        const x=(t*85+38*j)%420-29,y=160+51*(j%2)+5*sin(t*11+j)
        pin(x,y,.61,'angry',.16)
        shades(x+9,y-54,.65)
      }
      for(let j=0;j<7;j++){
        const h=44+j*25
        line(0,h,360,215-h+21*sin(j+t),'#fb184a88',6)
        line(0,h,360,215-h+21*sin(j+t),'#ff8095',1)
      }
      card('THE HOUSE  /  03:17:04')
      return
    }
    camera(180,130,1+.43*(1-at(4,1.9)))
    oval(180,124,102,102,ink,steel,8)
    path('M160 111 H200 L313 232 H47Z',vertical(111,232,'#8e4d24','#ffbc58'),ink,2)
    for(let i=-2;i<=2;i++)line(180+i*7,111,180+i*53,230,'#703628',2)
    const rush=at(7.05,1.47)
    oval(180,153+62*rush,41+80*rush,10,'#0008')
    ball(180,115+49*rush,39+114*rush,8*rush,'#69348b','smug')
    transform(82,124)
    c.scale(1-u*1.6,1)
    oval(98,0,94,94,radial(60,-57,165,ice,steel,'#23364f'),ink,6)
    for(let j=0;j<16;j++)oval(98+80*cos(j*PI/8),80*sin(j*PI/8),5,5,ink,ice,1)
    transform(98,0,1,at(3.55,1.45)*PI)
    oval(0,0,44,44,null,ink,7)
    for(let j=0;j<6;j++)line(0,0,44*cos(j*PI/3),44*sin(j*PI/3),ink,6)
    oval(0,0,14,14,gold,ink,3)
    end();end()
    if(t<5){
      line(320,210,232,122,ink,16);line(320,207,232,119,steel,6)
      for(let j=0;j<18;j++)line(232,122,232+46*sin(t*28+j),122+38*cos(j*7+t*22),gold,2)
    }
    if(t>5.1)row(257,.48,'bow')
    end()
    blast(180,191,8.25/14,gold,46)
  }
  function beam(){
    city(false)
    const u=at(2.26,3.15)
    camera(177+58*sin(t*.7)*(1-u),135,1+1.21*(1-u),-.035*sin(t))
    for(let j=0;j<13;j++){
      const x=j*32,y=175+48*cos(j*7)
      box(x,y,29,170,'#466078')
      for(let h=0;h<12;h++)box(x+5,y+9+10*h,19,4,'#a9d3da')
    }
    for(let j=0;j<10;j++){
      const x=33+j*33,p=Math.max(0,age-j*.058)
      transform(x+113*p,148+239*p*p-117*p,.49,p*6.7)
      for(const d of [-1,1])line(11*d,0,16*d+6*sin(t*4+j),43,ink,10)
      pin(0,0,1,p?'dead':t>7.2?'shock':'look',0,'hard')
      box(-23,-32,45,16,'#a35330')
      box(-23,-29,45,6,gold)
      end()
    }
    box(-35,150,440,20,'#253249')
    line(-30,151,400,151,steel,5)
    for(let j=0;j<22;j++)oval(j*18,161,2,2,steel)
    if(t>4.6){
      const p=sat((t-7.53)/2.18),a=-1.16+p*2.42
      const x=180+366*sin(a),y=-237+366*cos(a)
      line(180,-254,x,y,ink,8)
      ball(x,y,56,2*a,'#252b3a')
    }
    end()
    if(t<1.92)card('LUNCH  /  69 FLOORS UP')
    if(t>5.4&&t<7.25){
      box(0,0,360,270,'#ecaa25')
      box(25,15,310,176,vertical(15,190,'#184360','#75c9de'))
      ball(169,113,76,0,'#cf5035','smug')
      shades(169,102,2)
      box(0,172,360,98,ink)
      label('SWING',119,213,26,gold,133,mono)
      line(229,244,213+69*at(6.24,.66),171,steel,12)
      oval(213+69*at(6.24,.66),171,21,21,red,ink,3)
    }
    blast(175,143,8.27/14,orange,37)
  }
  function harbor(){
    box(0,0,360,270,vertical(0,150,'#e84b4d','#ffda87'))
    oval(181,71,50,50,white)
    sea(135)
    if(t<4.85){
      for(let j=-2;j<=2;j++){
        const u=at(.17,4.35)
        transform(180+j*(24+66*u),52+12*Math.abs(j)+27*u,.18+u*.71)
        path('M-88 7 L-83 -4 L-12 -9 L0 -45 L12 -9 L83 -4 L88 7Z',steel,ink,2)
        for(const d of [-1,1])oval(56*d,0,9,5,red)
        ball(0,0,19,0,'#35445d','angry')
        end()
      }
      box(0,175,360,99,'#b07743')
      row(218,.44,'cap')
      if(t>3.25){
        transform(180,289,1.86)
        pin(0,0,1,'shock',0,'cap')
        for(const d of [-1,1])oval(13*d,-89+32*at(3.79,.51),13,13,'#284c6c',ink,3)
        end()
      }
    }else if(t<8.25){
      sea(0)
      path('M280 0 H360 V154 Q310 153 280 0Z','#722b37',ink,4)
      const u=at(4.85,3.46),x=31+282*u
      for(let i=0;i<78;i++)oval(x-38-i*3,127+sin(i*16+t*6)*(7+i*.5),3,2,null,ice,1)
      transform(x,130-50*u,1.4-.77*u,-.1)
      path('M-15 0 L-79 -25 V27Z',steel,ink,3)
      ball(0,0,34,t*5,'#252d41')
      end()
    }else{
      transform(180,145+11*age,1,.063*age)
      path('M-170 0 H170 L125 53 H-105Z',steel,ink,4)
      box(-35,-47,86,47,'#46576d');line(0,-93,0,-43,ink,6)
      label('X',94,22,21,white)
      row(0,.39,'cap',-144,32)
      end()
      for(let j=0;j<5;j++)blast(55+62*j,143,(8.24+j*.19)/14,orange,40)
      for(let j=0;j<44;j++){
        const u=sat((age-j*.021)/2.41)
        if(u)oval(46+j*6+21*sin(j*5)*u,167-203*u,31*sin(PI*u),42*sin(PI*u),u<.25?'#ff8f25':'#393245c0')
      }
      sea(186)
    }
  }
  function heaven(){
    meadow()
    const light=at(1,3)
    for(let j=0;j<18;j++){
      const d=j-9
      path('M180 0 L'+(180+43*d)+' 270 h25Z','rgba(255,255,182,'+light*(.15+.1*sin(t*2+j))+')')
    }
    for(let j=0;j<10;j++){
      const x=36+32*j
      if(age<0){
        for(const d of [-1,1])line(x,183,x+d*18,195-35*at(2+j*.11,.73),ink,3)
        pin(x,200,.42,t>7?'shock':'smug')
      }else{
        const y=200-192*arc(sat(age/1.99))
        pin(x,y,.42,'dead',age*6)
      }
    }
    const fall=at(7.37,.9)
    const y=-53+106*at(3.7,2.6)+101*fall
    glow(180,y,120*light,gold)
    const r=36+91*fall
    oval(180,y,r,r,radial(180-r*.38,y-r*.46,r*1.52,white,'#ffe65d','#d78407','#874304'),ink,3)
    transform(180,y,r/36,fall*3)
    for(const [x,h] of [[-9,-8],[9,-8],[0,10]])oval(x,h,6,7,'#713411',white,1)
    end()
    oval(180,y-r-8,38,6,null,gold,4)
    for(let j=0;j<23;j++){
      const d=j%2?1:-1
      oval(180+d*(j*9+141*at(1.1,3)),9+12*sin(j*41+t),57,36,white)
    }
    for(const d of [-1,1]){
      transform(180+d*(46+83*light),64,.85,d*.38)
      c.scale(d,1)
      path('M-3 0 L48 -5 L77 -31 V31 L48 5Z',gold,'#99461a',2)
      oval(76,0,7,30,'#af5d24',gold,3)
      end()
    }
    blast(180,191,8.21/14,white,75)
  }
  function sedan(){
    meadow()
    for(let j=0;j<10;j++)box(36*j,112,30,69,white)
    box(0,169,360,12,'#dad7ba')
    box(0,207,360,63,'#39485e')
    const x=550-279*at(1.8,2.28)
    if(t<1.94)card('MONTANA  /  11 YEARS LATER')
    if(t>=7.2&&age<0){
      for(const d of [-1,1]){
        ball(x-10+d*16,175,15,0,red);shades(x-10+d*16,172,.48)
      }
      line(x-18,183,x-69,163,ink,6)
    }
    if(t<8.25){
      pin(76,192,.91,t>5.33?'shock':'look')
      for(const d of [-1,1])oval(76+d*8,125,10,4,ink)
      path('M0 208 Q89 247 90 155 L123 147',null,'#094337',7)
      line(104,152,124,145,steel,9)
      for(let i=0;i<24;i++){
        const p=(t*1.4+i/24)%1
        oval(124+p*88,146-61*p+119*p*p,2,2,ice)
      }
    }
    car(x,213,1)
    if(t>=4.13&&t<7.2){
      const u=at(4.13,.65)-at(6.65,.55)
      camera(180,135,2.2+.52*u)
      box(0,0,360,270,vertical(0,270,steel,ink))
      box(105,83,150,104,ink)
      for(const d of [-1,1]){
        ball(180+32*d,135,32,0,'#7b3545')
        shades(180+32*d,131,.94)
      }
      const h=104*(1-at(4.8,1.61))
      if(h){
        c.save()
        c.beginPath();c.rect(105,83,150,h);c.clip()
        box(105,83,150,104,vertical(83,187,'#193547','#7595ab'))
        path('M111 188 L186 76 H199 L125 188Z M142 188 L216 76 H247 L173 188Z','#ffffff24')
        pin(188,189,.59,'look')
        for(const d of [-1,1])oval(188+d*5,146,7,3,ink)
        box(105,83,150,104,'#23406488')
        c.restore()
        line(105,83+h,255,83+h,ice,1)
      }
      end()
    }
    if(t>=8.25){
      const p=sat(age/.95)
      for(const d of [-1,1])oval(76+d*8,194-125*arc(p),10,4,ink)
      box(79,187,31,9,ink)
      for(let i=0;i<66;i++){
        const v=(i/33+t)%1,d=i<33?1:-1
        oval(94+d*v*85,187-221*v*(1-v),2,2,ice)
      }
      blast(71,139,8.25/14,white,23)
    }
  }
  function supper(){
    set('#311930','#bb5538','#7f3926',166)
    for(let j=0;j<5;j++){
      const x=40+70*j
      oval(x,82,27,53,'#1e2447',ink,6)
      for(let h=0;h<8;h++)oval(x+18*cos(h*5),72+32*sin(h*17),2,2,gold)
      line(x,29,x,130,ink,4);line(x-25,73,x+25,73,ink,4)
    }
    const zoom=1-at(2.61,1.63)
    camera(110+70*(1-zoom),133,1+1.21*zoom)
    for(let i=0;i<10;i++){
      const x=31+33*i,p=at(8.23,.56)
      transform(x,171,.45,p*1.4)
      pin(0,0,1,p?'dead':'smug',0,i===4?'crown':'bow')
      end()
    }
    box(0,166,360,58,'#78243b')
    box(0,165,360,22,'#fff0bb')
    for(let i=0;i<10;i++){
      const x=31+33*i,y=161-32*at(5.38,.81)+32*at(7.58,.55)
      oval(x,175,13,6,white,ink,1)
      transform(x+9,y,.75,at(6.61,.72)-at(7.32,.6)+at(8.23,.5)*1.52)
      line(0,0,0,17,gold,3);line(-6,17,6,17,gold,3)
      oval(0,0,10,10,gold,ink,2)
      oval(0,-4,8,4,'#9a0038')
      end()
    }
    const x=42+238*at(.23,4.77)+153*at(5,.8)-154*at(8.48,.92)
    transform(x,208-73*at(8.5,.91))
    ball(0,0,37,0,'#5d2366','smug')
    path('M-11 18 L11 27 V18 L-11 27Z',red,ink,2)
    if(t<5.8){
      path('M27 -9 L52 -29 L43 -38 L50 -46 L61 -36 L76 -45 L89 -33 L44 4Z','#186449',ink,2)
      line(46,-43,42,-50,gold,6)
      line(42,-49,24,-43,'#a20936',3)
    }else{
      line(-25,12,-54,5,ink,7)
      oval(-48,3,13,13,white,gold,3)
      line(-48,3,-47,-6,ink,2);line(-48,3,-40,5,ink,2)
    }
    end();end()
    if(t>4.39&&t<6.6)card('TO A LONG LIFE.',44,gold)
  }
  function cannon(){
    meadow()
    if(t<4.45){
      camera(180,145,1+.12*at(.5,3))
      box(0,155,360,115,'#ad8e60')
      for(let j=0;j<10;j++){
        const x=180+(j%5-2)*(65-17*at(1.64,1.15)),y=147+67*Math.floor(j/5)
        pin(x,y,.76,t>4.1?'shock':'smug',0,'cap')
      }
      for(const d of [-1,1])for(const e of [-1,1]){
        const x=180+143*d,y=139+90*e
        line(x,y,x-22*d,y,white,3);line(x,y,x,y-22*e,white,3)
      }
      end()
      card('SELF TIMER  /  00:0'+Math.ceil(4.45-t),234)
    }else{
      const wide=at(6.36,1.45)
      camera(85+95*wide,136,2.09-1.09*wide)
      for(let j=0;j<10;j++){
        const u=Math.max(0,age),x=237+23*(j%5)
        pin(x+99*u,141+55*Math.floor(j/5)+179*u*u-(189+89*sin(j*9))*u,.47,u?'dead':'look',u*7,'cap')
      }
      const kick=arc(at(8.24,.46))
      box(82,138,83,43,'#36553b')
      for(const x of [91,145])oval(x,177,21,21,ink,steel,5)
      box(100-15*kick,121,112,25,'#4b7341')
      box(186-15*kick,116,30,35,ink)
      ball(59,145,31,0,'#1c6243','smug')
      const pull=at(7.1,1.12)
      line(108,130,92-23*pull,145+31*pull,red,3)
      oval(92-23*pull,145+31*pull,8,9,white,ink,2)
      box(43,167,39,22,ink);oval(63,178,9,9,steel,ice)
      end()
      blast(218,133,8.23/14,orange,61)
      if(age>.61)card('PRINTS AVAILABLE AT THE DESK',234)
    }
  }
  function flock(){
    box(0,0,360,270,vertical(0,180,'#14436e','#e2fbff'))
    for(let j=0;j<8;j++)path('M'+(j*61-60)+' 131 l52 -'+(62+35*sin(7*j))+' l67 100Z',ice,'#88a8ca',2)
    sea(121)
    const k=at(2,2.31)
    camera(156+24*k,149,1.62-.62*k)
    path('M22 174 L94 118 L280 136 L336 187 L315 206 L67 215Z','#6bbcd5',ink,2)
    path('M22 174 L94 118 L280 136 L336 187 L73 197Z',white)
    for(let j=0;j<10;j++){
      const u=at(8.24+j*.042,.42)
      if(u===1)continue
      const x=180+(j%5-2)*(42-16*at(3,2.3))
      transform(x+(180-x)*u,146+36*Math.floor(j/5)-83*arc(u),.42*(1-u),.08*sin(6*t+j)+u*4)
      oval(0,-58,36,58,ink)
      pin(0,0,1,t>7?'shock':'look')
      path('M-9 -84 L19 -80 L0 -72Z',gold,ink,2)
      end()
    }
    if(t>5){
      const up=at(5.3,2.69),bite=at(7.4,.7)-at(8.8,.36)
      c.save();c.beginPath();c.rect(0,0,360,205);c.clip()
      transform(180,346-137*up-102*at(7.86,.62)+242*at(9.05,1.23),1)
      ball(0,0,76,0,'#647784','angry')
      for(let i=0;i<12;i++)oval(56*cos(i*7),51*sin(i*7),4,3,'#07172780')
      oval(0,23,62,13+36*bite,'#761c36',ink,4)
      for(let j=-4;j<=4;j++){
        transform(j*11,15-32*bite+Math.abs(j)*3)
        path('M-6 0 H6 L0 15Z',white,ink,1);end()
      }
      end()
      c.restore()
      sea(205)
    }
    end()
    if(t<2.4)card('DAVID ATTENBOWLO',44,gold)
    if(age>0)for(let i=0;i<65;i++){
      const p=age-i*.012
      if(p>0)oval(180+142*sin(i*8)*p,210-282*p+245*p*p+45*cos(i),2,5,ice)
    }
  }
  function asteroid(){
    function space(){
      box(0,0,360,270,ink)
      for(let j=0;j<128;j++)oval(j*73%360,j*103%270,1,1,white)
      oval(334,255,144,144,radial(266,153,213,ice,'#2072b6','#030e2a'),ice,3)
      path('M209 192 L251 158 L274 166 L313 149 L339 174 L305 203 L309 243 L259 256Z','#5eaf73')
    }
    if(t<3.31){
      space()
      line(32,50,288,173,red,2)
      const u=at(0,3.4)
      ball(45+134*u,39+81*u,33+34*u,t*2,'#785141')
      card('IMPACT PROBABILITY   100%',230,red)
    }else if(t<7.17){
      set('#081029','#174d65','#172543')
      box(46,31,268,94,ink)
      for(let j=0;j<18;j++)line(50+15*j,36,50+15*j,119,'#124c4f')
      path('M65 51 Q169 105 274 48',null,mint,3)
      label('IMPACT AVERTED',180,101,22,mint,221,mono)
      for(let j=0;j<10;j++){
        const x=27+j*34,y=190+24*(j%2)-20*Math.abs(sin(t*7+j))
        pin(x,y,.52,'smug')
        box(x-17,191+24*(j%2),34,23,steel)
      }
      card('MISSION CONTROL  /  HOUSTON')
    }else{
      city(false)
      box(48,105,264,101,'#9db3bc')
      for(let i=0;i<10;i++)box(57+i*25,143,21,48,ink)
      label('MISSION CONTROL',180,125,18,ink,224,mono)
      row(192,.38,'',67,25)
      const p=at(7.18,1.12)
      glow(180,-130+238*p,145,orange)
      ball(180,-130+238*p,106,t*3,'#612e27')
      blast(180,154,8.19/14,orange,83)
      if(age>.66)card('DIRECT HIT  /  10 OF 10',236)
    }
  }
  function sale(){
    set('#1c2548','#935072','#47556f')
    box(0,40,360,125,'#672036')
    box(50,67,260,99,ink)
    const open=at(5.51,1.26)
    for(let j=0;j<33;j++){
      const p=sat((t-6.26-.064*j)/2.45)
      ball(180+sin(11*j)*(94+96*p),108+19*cos(j*13)+176*p,16+34*p,8*p,j%2?'#c63651':'#297aaa','angry')
    }
    for(const d of [-1,1]){
      const x=180+65*d+130*d*open
      box(x-65,67,130,99,'#23364a')
      box(x-59,72,118,76,vertical(72,148,'#6fc3c9','#165481'))
      box(x-58,121,116,9,steel)
    }
    box(32,28,296,40,ink)
    label('BLACK FRIDAY   •   90% OFF',180,48,21,red,274,mono)
    if(t<6.55){
      ball(63-112*open,144,29,0,'#b03537','smug')
      line(86-112*open,147,112-112*open,127,gold,5)
      if(t<4)card('DOORS OPEN AT 5:00 AM',235)
    }
    row(199,.52,'cap')
    if(t>6.71)for(let i=0;i<21;i++){
      const p=sat((t-6.71-i*.095)/2.53)
      if(p>0&&p<1)ball(180+cos(i*21)*(67+115*p),135+246*p,13+41*p,p*11,i%2?'#169699':'#933799','angry')
    }
    if(age>1)card('SOLD OUT',137)
  }
  function coin(){
    set('#553833','#9e7046','#675946')
    for(let j=0;j<10;j++){
      const x=j*37
      box(x,32,32,109,'#352834')
      for(let i=0;i<5;i++)box(x+5,39+20*i,22,13,i%2?'#b56a37':'#9c353a')
    }
    const zoom=at(1.67,.87)-at(5.49,.66)
    camera(180,139,1+1.32*zoom)
    const fall=at(8.26,.52)
    pin(277,177+121*fall,1.07,fall?'dead':'shock',fall*1.2,'cap')
    ball(76,129,53,0,'#623b37','angry')
    path('M19 154 L18 110 Q21 56 78 65 Q138 67 132 155 H113 L105 92 H45 L41 155Z',vertical(66,151,'#311e21','#78452c',ink),ink,3)
    box(0,166,360,104,vertical(166,270,'#bf834d','#34242b'))
    box(222,149,112,39,steel);box(239,155,79,21,ink)
    label('$ 0.25',278,166,16,mint,67,mono)
    const u=at(1.12,3.67),again=at(6.95,1.3)
    const flip=u+again,y=169-73*(arc(u)+arc(again))
    transform(180+97*again,y-55*again,1+again*2.8)
    c.scale(1,.08+.92*Math.abs(cos(12*PI*flip)))
    oval(0,0,22,22,gold,ink,2);oval(0,0,18,18,null,'#af6812',2)
    if(again>.5)ball(0,0,20,flip*5,'#252531')
    else label('H',0,0,22,ink)
    end();end()
    if(t>4.86&&t<5.97)card('HEADS.  YOU WIN.',224)
    if(age>=0)blast(276,95,8.22/14,red)
  }
  function elevator(){
    set('#293252','#a77259','#72503b',203)
    const open=at(.2,1.8)-at(6.9,1.37)
    box(67,34,226,186,ink)
    box(77,41,206,172,vertical(41,213,'#814c33','#382433'))
    ball(229,141,44,0,'#642046','smug')
    for(let i=0;i<6;i++)oval(267,80+i*15,5,5,i===4?red:gold)
    if(t<5.83){
      line(238,154,262+6*sin(t*25),140,ink,8)
      oval(262+6*sin(t*25),140,8,8,white,ink,2)
    }
    const run=at(1.3,5.7)
    if(t>5.94){
      transform(180,217)
      c.scale(.14+.86*open,1)
      pin(0,0,1.14,age>0?'dead':'shock')
      end()
    }
    for(const d of [-1,1]){
      const x=180+d*102*open
      c.save();c.beginPath();c.rect(77,41,206,172);c.clip()
      const a=x+(d<0?-105:0)
      box(a,41,105,172,vertical(41,213,steel,'#dce8de','#556570'))
      line(x,41,x,214,ink,3);c.restore()
    }
    box(141,13,78,24,ink);label('▲  '+(age>0?'11':'10'),180,25,18,gold)
    if(t<=5.94){
      transform(-42+222*run,233+6*sin(t*13),1.13,.28)
      pin(0,0,1,'shock')
      line(12,-48,49,-83,ink,5);oval(49,-83,9,9,white,ink,2)
      end()
    }
    if(t>3.8&&t<5.94){
      box(0,0,360,270,vertical(0,270,'#748592',ink))
      ball(85,130,72,0,'#642046','smug')
      box(192,23,141,220,steel)
      for(let j=0;j<4;j++)oval(229+j%2*66,57+57*Math.floor(j/2),24,24,ink,white,1)
      box(209,155,107,60,sin(t*25)>0?red:ink)
      label('▶|◀',262,185,28,gold)
      line(116,181,218+23*sin(t*25),187,ink,18)
      oval(218+23*sin(t*25),187,22,18,white,ink,3)
    }
    if(age>=0){blast(180,130,8.24/14,white,27);card('GOING UP',119)}
  }
  function chair(){
    const shock=t>=8.25&&t<9.29
    if(t>9.29){
      city(true)
      box(0,0,360,270,t>11.6?'#04081a52':'#04081add')
      oval(180,175,145,67,'#13172a',steel,5)
      for(const d of [-1,1]){
        line(180+130*d,76,180+115*d,153,ink,8)
        box(150+130*d,59,60,28,ink)
        if(t>11.6)glow(180+130*d,73,54,white)
      }
      card('POWER FAILURE',82,red)
      return
    }
    set('#101628','#284746','#192a35',180)
    path('M86 0 H155 L240 227 H-5Z','#f7eead25')
    box(64,60,105,158,'#6a3723')
    for(let i=0;i<5;i++)box(68+20*i,64,15,146,'#ae7040')
    pin(115+Number(shock)*5*sin(t*123),208,1.14,shock?'dead':'shock')
    box(63,163,106,15,ink);box(105,165,21,11,steel)
    oval(115,82,32,14,steel,ink,3)
    path('M115 77 Q117 27 220 29 L299 29 V105',null,ink,6)
    box(277,74,60,92,steel);hazard(277,74,60)
    line(305,126,273,99+60*at(7.69,.57),ink,9)
    oval(273,99+60*at(7.69,.57),13,13,red,ink,2)
    ball(233,167-10*arc(at(6.2,.76)),39,0,'#232235','look')
    if(t>2.4&&t<6.22){
      box(0,0,360,270,'#0a1326f5')
      box(82,60,196,116,gold)
      for(let i=0;i<39;i++)oval(94+i*37%167,69+i*29%97,5,4,'#d28f15')
      card('SPONGE  /  STILL DRY',210)
    }
    if(shock){
      for(let j=0;j<12;j++){
        const a=j*2.4+t*17
        line(115,122,115+129*cos(a),122+114*sin(a),ice,3)
      }
      glow(115,127,115,ice)
    }
  }
  function caseFile(){
    set('#271432','#e79b50','#804336',154)
    for(let j=0;j<9;j++)box(j*46,28,6,121,ink)
    box(0,40,360,47,ink)
    label('CUSTOMS   •   LANE 10',180,62,21,gold,294,mono)
    pin(62,191,.88,age>=0?'dead':'shock',at(8.25,.58)*1.5)
    function cop(x:number,y:number,k:number){
      transform(x,y,k)
      ball(0,0,38,0,'#174b7a','angry')
      shades(0,-3,1.28)
      box(-32,-44,64,17,ink);oval(0,-37,8,8,gold);end()
    }
    cop(301,149,1.2)
    box(0,180,360,90,'#34435c')
    const z=at(2.85,1.49)-at(7.54,.64)
    camera(180,135+19*z,1+1.1*z)
    function suitcase(k:number,open:number){
      transform(180,183,k)
      box(-72,-12,144,33,'#87382b');box(-15,1,30,10,gold)
      box(-72,-38-open*61,144,25+61*open,'#532338')
      box(-64,-32-open*61,128,15+61*open,'#200e27')
      for(const d of [-1,1])box(d*51-4,-13,8,33,gold)
      end()
    }
    suitcase(1,at(2.43,1.11))
    if(t>3.47){
      cop(180,173-42*at(3.47,1.08),.77)
      suitcase(.46,at(5.52,1.02))
    }
    if(t>6.46){
      cop(180,171-18*at(6.46,.59),.33)
      if(t>7.26)line(170,153,146,144,ink,5)
    }
    end()
    if(t>4.95&&t<6.38)card('SECONDARY INSPECTION')
    if(age>=0){blast(64,131,8.23/14,white);card('NOTHING TO DECLARE',230)}
  }
  const scene=[freeway,heist,beam,harbor,heaven,sedan,supper,cannon,flock,asteroid,sale,coin,elevator,chair,caseFile][index]
  scene()
  if(age>=0&&age<.12)box(0,0,360,270,'rgba(255,253,222,'+(1-age/.12)+')')
  if(t>9.52)card(matinee[index].cue==='raid'?'SPARE   /':'STRIKE   X',40,gold)
}
