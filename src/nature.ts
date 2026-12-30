import {lot,white,dark,red,gold,cos,sin,ease,sat} from './backlot'

export const nature=[
  {title:'RIVER CROSSING',cue:'out',sound:'migration'},
  {title:'ICE BREAKER',cue:'clear',sound:'orca'},
] as const

export function renderNature(c:CanvasRenderingContext2D,index:number,n:number){
  const t=n*(index?10:16)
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
  function orca(x:number,y:number,r:number,look:number,bite=0){
    transform(x,y,r/50)
    path('M-32 -27 Q-47 -72 -20 -74 L0 -21Z',ink,ink,2)
    ball(0,0,50,0,'#061937')
    path('M-47 11 Q-3 51 48 -1 Q44 42 7 49 Q-33 50 -47 11Z',snow)
    oval(-19,-24,17,9,white)
    oval(21,-11,17,15,white,ink,2)
    oval(19+11*look,-12,6,9,ink)
    if(bite){
      transform(0,16)
      c.scale(1,bite)
      oval(0,0,38,24,'#71142d',ink,3)
      for(let i=0;i<7;i++){
        transform(-30+10*i,-17+Math.abs(i-3)*2)
        path('M-5 0 L0 11 L5 0Z',white);end()
      }
      end()
    }
    end()
  }
  if(t<4.03){
    polar()
    const u=at(.48,1.56),zoom=at(1.73,.87)
    transform(180,135,1+.32*zoom)
    c.translate(-180,-135)
    path('M165 161 L278 136 L334 151 L315 187 L181 197Z',snow,ink,2)
    seal(225,153,.62,t>2.47)
    orca(101,246-121*u+106*at(3.41,.61),52,at(2.27,.22))
    sea(171,true)
    end()
  }else if(t<6.32){
    sea(0,true)
    path('M90 0 H340 L301 66 L154 57Z',snow)
    for(let j=0;j<6;j++){
      const p=at(4.03+j*.095,1.72)
      transform(-55+278*p+j%3*43,191+32*sin(j)-123*p,.55,1.57-.19*p-1.21*p**6)
      pin(0,0,1,'angry')
      path('M-14 0 L-41 25 H33 L13 0Z','#141e37')
      end()
    }
    for(let j=0;j<5;j++)splash(173+j*33,44,at(5.69+j*.07,.59),.54)
  }else{
    polar()
    const p=at(6.32,.87)
    for(const d of [-1,1]){
      transform(208+d*(40+115*p),152+18*p,1,d*.72*p)
      path('M-45 -10 L36 -17 L44 7 L-32 18Z',snow,ink,2)
      end()
    }
    const bite=arch(6.62,.71)
    orca(184,234-108*arch(6.32,1.2),64,1,bite)
    if(t<7.12)seal(211-31*p,139-66*arch(6.32,.75)+21*p,.61*(1-at(6.94,.18)),true)
    splash(184,172,at(6.55,1.1))
    sea(177,true)
    if(t>7.51)orca(180,247-129*at(7.51,.47),56,1)
  }
}
