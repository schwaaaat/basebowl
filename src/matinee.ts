import {lot,white,dark,gold,mint,red,sin,cos,PI,ease,sat} from './backlot'

export const matinee=[
  {title:'FINAL DESTINATION',cue:'clear',sound:'freeway'},
  {title:"OCEAN'S TEN",cue:'clear',sound:'heist'},
  {title:'WRECKING CREW',cue:'clear',sound:'beam'},
  {title:'PEARL HARBOWL',cue:'clear',sound:'harbor'},
  {title:'THE RAPTURE',cue:'clear',sound:'heaven'},
  {title:'WITNESS PROTECTION',cue:'raid',sound:'sedan'},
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
      box(105,83,150,104*(1-at(4.8,1.61)),vertical(83,187,'#315064','#94c3cd'))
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
  const scene=[freeway,heist,beam,harbor,heaven,sedan][index]
  scene()
  if(age>=0&&age<.12)box(0,0,360,270,'rgba(255,253,222,'+(1-age/.12)+')')
  if(t>9.52)card(matinee[index].cue==='raid'?'SPARE   /':'STRIKE   X',40,gold)
}
