import {lot,PI,sat,cos,sin,ease} from './backlot'

// A worn 16 mm public-safety print. The actors move on twos, the projector
// weave and loose dust move independently. The title is still Channel 07 chrome.
export const transit=[
  {title:'ROADKILL',cue:'death',sound:'crash'},
  {title:'GUTTER OIL',cue:'foul',sound:'splash'},
  {title:'FARE EVASION',cue:'safe',sound:'bell'},
  {title:'TOW AWAY',cue:'out',sound:'saw'},
  {title:'HIT RUN',cue:'homer',sound:'glass'},
  {title:'SPARE TIRE',cue:'out',sound:'bounce'},
  {title:'LOOSE CARGO',cue:'cleanExit',sound:'whoosh'},
  {title:'NO BRAKES',cue:'clear',sound:'crash'},
  {title:'LOW CLEARANCE',cue:'fielderDown',sound:'bell'},
  {title:'LAST STOP',cue:'miss',sound:'ghost'},
  {title:'EMERGENCY EXIT',cue:'dive',sound:'whoosh'},
  {title:'DOUBLE PARKED',cue:'split',sound:'crash'},
  {title:'FLIGHT RISK',cue:'whiff',sound:'pop'},
  {title:'TOLL FREE',cue:'safe',sound:'cash'},
  {title:'SPEED TRAP',cue:'out',sound:'zap'},
  {title:'ONE WAY',cue:'clear',sound:'boom'},
] as const

const coal='#19171b',paper='#f8ebce',stone='#867f73',cream='#dbccb0',rust='#4d443e'
export function renderTransit(c:CanvasRenderingContext2D,index:number,time:number){
  const n=Math.floor(time*48),t=n/48
  const {go,oval,path,line,transform,end,arc,label,box,vertical,radial}=lot(c,t)
  const drive=go(.07,.37),hit=go(.375,.09),settle=go(.44,.18),hop=arc(settle)
  function plate(x:number,y:number,str:string,width=113){
    box(x-width/2-2,y-16,width+4,34,coal)
    box(x-width/2+1,y-13,width-2,28,paper)
    label(str,x,y+2,20,coal,width-8,'Impact')
  }
  function star(x:number,y:number,at=.42){
    const u=sat((t-at)/.27)
    if(!u||u>=1)return
    transform(x,y)
    for(let j=0;j<15;j++){
      c.rotate(2*PI/15)
      const d=35+sin(45*j)*18
      line(0,-d*u,0,-(d+112)*u,paper,(1-u)*6)
    }
    const size=1-ease(u*1.7)
    if(size){
      transform(0,0,size)
      for(let j=0;j<9;j++){
        c.rotate(PI*2/9)
        path('M-21 -22 L0 -72 L19 -19Z',paper)
      }
      oval(0,0,37,37,paper)
      end()
    }
    end()
  }
  function wheel(x:number,y:number,r=18,angle=0){
    transform(x,y,r/18,angle)
    oval(0,0,18,18,coal,paper,1.3)
    oval(0,0,12,12,stone,cream)
    for(let j=0;j<6;j++){
      c.rotate(PI/3)
      line(0,1,0,11,coal,2)
    }
    oval(0,0,5,5,paper,coal)
    end()
  }
  function ball(x:number,y:number,r:number,spin=0){
    transform(x,y,r/33,spin)
    oval(0,0,34,34,radial(-18,-20,54,stone,coal,'#0d0b0b',rust),paper,1.5)
    path('M-23 -14 Q-18 -26 -5 -26',null,paper,4)
    for(const [i,j] of [[-9,-5],[9,-5],[0,13]]){
      oval(i,j,6,7,'#060605',cream,1.25)
    }
    for(let s=-1;s<=1;s+=2)for(let k=-2;k<=2;k++){
      const u=s*(25-k*k)
      line(u-2,k*8-2,u+2,k*8+2,cream,1.2)
    }
    end()
  }
  function man(x:number,y:number,angle=0,s=1,panic=false,flat=1){
    transform(x,y,s,angle)
    c.scale(1/Math.sqrt(flat),flat)
    path('M-17 0 Q-31 -16 -17 -40 Q-7 -56 -15 -69 C-46 -119 45 -119 15 -69 Q7 -56 17 -40 Q31 -16 17 0Z',paper,coal,3)
    path('M-14 -57 Q0 -51 14 -57 L15 -48 Q0 -42 -15 -48Z',coal)
    for(const s of [-1,1]){
      oval(8*s,-81,4,9,coal)
      oval(8*s+1,-84,1.5,2,paper)
      path('M0 -70 Q'+(s*9)+' -78 '+(s*18)+' -67 Q'+(s*9)+' -63 0 -70Z',coal)
      const y=panic?-88:-27
      line(16*s,-37,32*s,-46,coal,4)
      line(32*s,-46,40*s,y,coal,4)
      oval(40*s,y,6,7,paper,coal)
    }
    if(panic)oval(0,-63,5,6,coal)
    transform(0,-98-(panic?18:0),1,panic?-.4:0)
    path('M-15 0 Q-18 -24 0 -22 Q19 -22 15 0Z',coal,paper,1)
    box(-16,-8,32,6,stone)
    oval(0,0,23,4,coal,paper,1)
    end()
    end()
  }
  function car(x:number,y:number,dir=1,rot=0){
    transform(x,y,1,rot)
    c.scale(dir,1)
    path('M-74 -14 L-77 -53 L-60 -57 L-40 -97 H23 L42 -55 H69 L80 -17Z',coal,paper,2)
    path('M-54 -58 L-36 -89 H-12 V-58Z M-6 -89 H17 L34 -58 H-6Z',cream)
    box(-77,-51,147,5,stone)
    oval(73,-38,7,10,paper,coal)
    ball(10,-70,15,0)
    for(const i of [-49,49])wheel(i,-13,21,t*38)
    end()
  }
  function road(){
    box(-8,-8,380,279,vertical(0,180,'#4f5258','#c1b69b',paper))
    oval(284,69,29,29,paper)
    for(let i=0;i<15;i++){
      const h=27+Math.abs(sin(i*14))*52
      box(i*29-9,144-h,31,h,stone)
      for(let j=0;j<3;j++)box(i*29-4+j*7,154-h,4,8,cream)
    }
    box(0,142,360,132,vertical(142,262,rust,coal))
    for(let j=0;j<9;j++)box(j*51-31,179,35,4,cream)
    for(const x of [31,325]){
      box(x-2,39,4,110,coal)
      line(x-21,43,x+21,43,coal,4)
    }
    path('M-6 44 Q180 74 366 44',null,coal,1.6)
  }
  function stopSign(x:number,word='STOP'){
    box(x-3,72,6,109,coal)
    plate(x,70,word,83)
  }
  transform(180+sin(74*n)*.65,135+cos(n*63),1.02)
  c.translate(-180,-135)
  road()
  switch(index){
    case 0:{
      stopSign(287)
      for(let i=0;i<5;i++)box(124+i*23,149,15,38,cream)
      man(177,176,0,.88,drive>.32,1-hit*.89)
      car(-101+618*sat((t-.12)/.68),168)
      star(179,144)
      break
    }
    case 1:{
      oval(179,174,76,9,coal)
      oval(158,167,20,2,paper)
      const x=69+110*drive+38*settle
      car(x,172-95*settle-52*hop,1,settle*PI)
      for(let i=0;i<7;i++)if(hit)oval(173+sin(i*4)*hit*55,166-hop*(45+7*i),4,8,coal)
      star(176,165,.39)
      break
    }
    case 2:{
      stopSign(65,'5¢')
      box(194,68,16,104,coal)
      const swing=PI*.48*hit
      for(let j=0;j<3;j++){
        const a=j*2*PI/3+swing
        line(202,111,202+cos(a)*73,111+sin(a)*53,coal,9)
      }
      oval(202,111,15,15,paper,coal)
      man(76+126*drive+118*settle,166-44*hop,.35*drive+2*PI*settle,.78,t>.4)
      star(197,125)
      break
    }
    case 3:{
      stopSign(64,'NO PARK')
      const y=171-114*settle
      car(184,171)
      line(178,-12,178,y-80,coal,5)
      path('M163 '+(y-88)+' q0 23 15 8',null,coal,5)
      man(177,y,.18*settle,.7,true)
      ball(185,122,22)
      break
    }
    case 4:{
      const x=66+105*drive+321*settle
      man(238,168,1.42*hit,.88,t>.31)
      car(x,166-26*hop,1,-.28*hop)
      if(t>.45)plate(135,54,'NO WITNESSES',166)
      star(227,121,.395)
      break
    }
    case 5:{
      car(125,154-11*hit)
      const x=174+106*settle
      wheel(x,141-81*hop,23,t*24)
      man(280,176,0,.85,t>.32,1-settle*.82)
      ball(174,268-117*hit,26,t*9)
      star(172,145)
      break
    }
    case 6:{
      for(let j=0;j<7;j++){
        const u=go(.22+j*.033,.16)
        const x=56+j*43
        man(x,164,0,.41,true,1-u*.79)
        ball(x,-34+161*u,22,t*7+j)
      }
      plate(182,57,'FRAGILE',98)
      star(185,136)
      break
    }
    case 7:{
      for(let i=0;i<10;i++){
        const u=go(.28+i*.027,.21)
        man(66+i*25+75*u,178-174*arc(u)-98*u,5*u,.37,true)
      }
      const x=-87+563*sat((t-.13)/.58)
      car(x,158)
      plate(x-21,91,'BRAKES',75)
      if(hit)line(x-63,103,x+20,77,coal,5)
      star(x+69,136,.36)
      break
    }
    case 8:{
      const x=32+180*drive+127*settle
      box(213,10,112,70,coal)
      plate(269,61,'6 FT',91)
      man(x-137*settle,162,-settle*1.62,.92,t>.33)
      wheel(x,159,19,t*24)
      star(209,71,.363)
      break
    }
    case 9:{
      stopSign(73,'BUS')
      man(173,165,0,.9,true)
      if(t>.54){
        // The route is so late he has grown a beard waiting.
        transform(173,103,1)
        c.scale(1,go(.54,.12))
        path('M-14 -4 Q0 5 14 -4 Q26 32 4 59 L2 46 L-6 56 Q-21 33 -14 -4Z',paper,coal)
        path('M-8 8 L-3 35 M7 13 L4 31',null,stone)
        end()
      }
      const x=-248+428*drive+450*settle
      box(x-119,52,238,104,coal)
      for(let i=0;i<5;i++)box(x-111+i*45,71,38,43,stone)
      for(const d of [-1,1])wheel(x+d*77,157)
      plate(x,97,'OUT OF SERVICE',178)
      if(t>.61){
        line(263,86,237,80,coal,3)
        label('?',288,71,44,paper,60,'Impact',coal)
      }
      break
    }
    case 10:{
      const u=go(.34,.26)
      car(102,164)
      const x=105+165*u, y=134-75*arc(u)+25*u
      man(x,y,u*PI*2,.6,true)
      if(t>.41){
        const py=y-78
        line(x,y-23,x-40,py,coal,2)
        line(x,y-23,x+40,py,coal,2)
        path('M'+(x-46)+' '+py+' q46 -53 92 0Z',paper,coal,2)
        ball(x,py-15,19,0)
      }
      break
    }
    case 11:{
      car(180,179)
      car(179,-28+106*hit-12*hop,-1)
      star(177,75)
      man(58,159,.08,.65,true)
      man(309,159,-.08,.65,true)
      break
    }
    case 12:{
      const lift=go(.2,.49)
      const x=153+114*lift,y=168-221*lift
      man(x,y,lift*.57,.69,true)
      for(let i=-1;i<=1;i++){
        line(x,y-52,x+44*i,y-103,coal)
        ball(x+44*i,y-110+11*Math.abs(i),23,t*4)
      }
      const u=go(.35,.19)
      transform(49+143*u,158-64*arc(u),1,PI*4*u)
      path('M-15 0 Q-18 -24 0 -22 Q19 -22 15 0Z',coal,paper,1)
      oval(0,0,23,4,coal,paper,1)
      end()
      break
    }
    case 13:{
      box(56,76,60,99,coal)
      plate(84,59,'TOLL',86)
      man(84,155,0,.51,true)
      box(212,69,10,104,coal)
      const rot=-PI*.51*hit
      line(217,88,217-143*cos(rot),88+143*sin(rot),cream,9)
      ball(331-377*go(.24,.48),148,31,t*19)
      star(216,141)
      break
    }
    case 14:{
      man(68,170,0,.81,false)
      box(87,99,51,27,coal)
      oval(131,111,9,9,paper)
      ball(390-483*sat((t-.19)/.44),145,30,-t*31)
      if(t>.42){
        transform(238,101,.06+.93*settle,-.12)
        box(-73,-69,146,140,paper)
        box(-66,-62,132,99,coal)
        ball(0,-11,41,.2)
        label('16 MPH',0,55,26,coal)
        end()
      }
      star(128,109,.39)
      break
    }
    case 15:{
      plate(179,46,'ONE WAY   →',157)
      car(24+89*drive,165,1,-settle*.7)
      car(336-89*drive,165,-1,settle*.7)
      ball(180,142-hop*84-19*settle,26+hit*17,t*18)
      star(179,139,.4)
      if(t>.5)for(let j=0;j<8;j++){
        const u=go(.5+j*.015,.27)
        oval(176+45*sin(19*j),130-122*u,9+18*u,8+13*u,'#211c1a77')
      }
      break
    }
  }
  end()
  // Projector artifacts in screen space. Avoid frame-wide luminance pulses.
  box(0,0,360,270,radial(180,129,227,'#23191200','#23191200','#110e0bcc'))
  for(let i=0;i<35;i++)oval(180+180*cos(73*i+n*17),135+135*sin(38*i+23*n),.9,.6,'#fff2db85')
  if(n%6<4)line(37+n%7,0,35+n%7,270,'#fff9e845')
  for(let i=0;i<13;i++)for(const x of [1,351])box(x,24*i+n%3*6-17,7,11,coal)
}
