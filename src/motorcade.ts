import {lot,white,red,dark,gold,cos,sin,sat,ease} from './backlot'

type Point=[number,number,number]
type Ink=string|CanvasGradient
const asphalt='#505059',black='#0a1020',pearl='#fff2cf',jade='#1e4537'

// A 16 mm news camera on a car rig. Vehicle and street share the same
// pinhole projection. The passengers are painted on upright camera planes.
export function motorcade(c:CanvasRenderingContext2D,t:number){
  const {line,oval,box,vertical,radial,label,mono,path,pin,ball,transform,end}=lot(c,t/14)
  const at=(s:number,d:number)=>ease((t-s)/d)
  const bump=(s:number,d:number)=>sin(Math.PI*sat((t-s)/d))
  const chrome=vertical(125,220,'#91b0c6',white,'#748598','#e6fbff')
  function lettering(msg:string,x:number,y:number,w:number){
    box(x-w/2-4,y-10,w+8,21,'#130e0bdd')
    label(msg,x,y+1,14,pearl,w,mono)
  }
  function shot(yaw:number,lift:number,dist:number,sec:number,shift=0){
    const cy=cos(yaw),sy=sin(yaw),a=cos(lift),b=sin(lift)
    function project([x,y,z]:Point):Point{
      const front=x*sy+z*cy,h=y-1.15
      const k=412/Math.max(.12,dist-front*a-h*b)
      return [180+shift+(z*sy-x*cy)*k,136+(front*b-h*a)*k,k]
    }
    function panel(points:Point[],fill:Ink,stroke?:Ink,w=1){
      c.beginPath()
      for(const [i,v] of points.entries()){
        const [x,y]=project(v)
        if(i)c.lineTo(x,y);else c.moveTo(x,y)
      }
      c.closePath();c.fillStyle=fill;c.fill()
      if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
    }
    function rod(p:Point,q:Point,fill:Ink,w:number){
      const [x,y,k]=project(p),[l,m]=project(q)
      line(x,y,l,m,fill,w*k)
    }
    function side(x:number,z:number,y:number,len:number,h:number,ink:Ink){
      panel([[x,y,z],[x,y+h,z],[x,y+h,z+len],[x,y,z+len]],ink)
    }
    function flat(x:number,z:number,y:number,w:number,l:number,ink:Ink){
      panel([[x,y,z],[x+w,y,z],[x+w,y,z+l],[x,y,z+l]],ink)
    }
    function disk(cx:number,ty:number,z:number,r:number,plane:'side'|'front',fill:Ink){
      const pts:Point[]=[]
      for(let i=0;i<36;i++){
        const u=i*Math.PI/18
        pts.push([cx+(plane==='front'?r*cos(u):0),ty+r*sin(u),z+(plane==='side'?r*cos(u):0)])
      }
      panel(pts,fill)
    }
    box(-32,-30,430,330,vertical(0,200,'#508d9c','#ffe4a6','#dbb570'))
    flat(-36,-64,0,42,73,asphalt)
    flat(-21,-63,.01,17,72,'#687b43')
    flat(-4.81,-63,.02,1,72,'#e0c595')
    flat(-3.81,-63,.03,.13,72,pearl)
    const travel=sec*4.9
    for(let i=-9;i<5;i++)flat(2.08,i*4-travel%4,.025,.095,2.26,'#ffd678')
    // Recycle individual blocks in world space to keep parallax continuous.
    for(let i=2;i>=-7;i--){
      const z=i*6-travel%6
      const j=i+Math.floor(travel/6)
      const height=3.8+1.78*sin(j*21)
      side(-10,z,0,5.8,height,'#984f3d')
      side(-9.97,z,height,5.8,.18,pearl)
      for(let l=0;l<4;l++)for(let m=0;m<3;m++){
        if(1.3+m*1.3<height)side(-9.93,z+.3+1.43*l,.5+1.3*m,.82,.91,'#27303a')
      }
      const [x,y,k]=project([-6.8,0,z])
      if(x< -135||x>540)continue
      box(x-3,y-k*2.45,6,k*2.45,'#482e29')
      for(let f=0;f<6;f++)oval(x+k*.68*sin(24*f),y-k*(2.5+.46*cos(f*7)),.78*k,.78*k,f%2?'#405936':jade)
    }
    for(let i=-22;i<=12;i++){
      const z=i*.76-travel%.76
      const [x,y,k]=project([-4.3,0,z])
      if(x< -25||x>395)continue
      pin(x,y,k*.011,'smug',sin(8*sec+i)*.12,i%3?'':'cap')
      rod([-4.2,.56,z-.48],[-4.2,.56,z+.48],red,.057)
    }
    const lac=vertical(100,232,'#274464','#081526','#020719','#344666')
    const shadow=(h:number,w:number,ink:string)=>{
      const p:Point[]=[]
      for(let j=0;j<40;j++)p.push([w*cos(.157*j),h,3.81*sin(.157*j)])
      panel(p,ink)
    }
    shadow(.011,1.79,'#17162574')
    flat(-1.05,-2.97,.05,2.22,5.97,'#070817ba')
    function wheel(x:number,z:number){
      const side=x>0?1:-1
      for(const [j,r] of [.415,.385,.315,.22,.183,.122,.065].entries())
        disk(x+j*.007*side,.41,z,r,'side',[black,'#242434',pearl,black,'#93acbd',white,'#293449'][j])
      const u=sec*11
      rod([x+.05,.41,z],[x+.05,.41+.14*cos(u),z+.14*sin(u)],black,.032)
    }
    wheel(-.99,-2.07);wheel(-.99,2.09)
    flat(-1.08,-3,1.03,2.16,6.04,lac)
    side(-1.08,-3,.37,6.03,.79,black)
    flat(-1,-2.18,1.05,2,3.22,'#4f101d')
    for(const z of [-1.94,.08]){
      panel([[-1,.93,z],[1,.93,z],[1,1.39,z-.1],[-1,1.39,z-.1]],'#8d2328',black,2)
      rod([-1,1.39,z-.1],[1,1.39,z-.1],'#ec9a68',.035)
    }
    // The hits run on the tape's clock, so a rewind undoes them and slow motion lands them again.
    const second=ease((sec-5.74)/.26),first=ease((sec-5.05)/.29)
    for(const isWife of [true,false]){
      const [x,y,k]=project([isWife?-.47:.38,1.01,-1.46])
      transform(x,y,.0113*k)
      if(isWife){
        c.rotate(-.085-first*.16)
        pin(0,0,1,first?'shock':'smug')
        path('M-30 -120 L-4 -108 L-22 -98Z M-6 -107 L10 -120 L12 -98Z','#e73858',black,2)
        oval(-6,-107,5,5,gold,black,1)
        line(-18,-42,-33-12*sin(13*sec),-71,black,4)
        oval(-33-12*sin(13*sec),-71,8,9,pearl,black,2)
      }else{
        transform(0,second*24,1,first*.83-second*2.4)
        pin(0,0,1,second?'dead':first?'shock':'smug',0,'bow')
        path('M-26 -47 H17 L29 -14 H-29Z','#2856a3')
        label('MVP',0,-28,13,white,42,mono)
        end()
        transform(first*83,-110-94*sin(Math.PI*sat((sec-5.06)/.81))+second*173,1,first*7)
        path('M-22 7 L-29 -19 L-8 -9 L0 -32 L10 -10 L28 -20 L22 7Z',gold,black,2)
        end()
        if(!first){
          line(17,-44,40,-68,black,4)
          oval(40,-68,8,9,white,black,2)
        }
      }
      end()
    }
    const [dx,dy,k]=project([-.43,1.39,.39])
    ball(dx,dy,.32*k,0,'#632645','look')
    panel([[-1,1.09,1.16],[1,1.09,1.16],[1,1.78,.8],[-1,1.78,.8]],'#93e5fb58',chrome,3)
    rod([-1,1.78,.8],[1,1.78,.8],white,.043)
    flat(-1.08,1.16,1.12,2.16,1.88,vertical(135,182,'#49627a','#122941'))
    for(const d of [-1,1]){
      rod([d*.93,1.15,1.19],[d*.93,1.16,3],chrome,.039)
      rod([d*.95,1.14,2.42],[d*.95,1.78,2.42],white,.024)
      side(d*.95,1.91,1.42,.51,.31,d===1?red:'#124c72')
      disk(d*.96,1.57,2.14,.093,'side',white)
    }
    side(1.08,-3,.33,6.04,.79,lac)
    side(1.09,-2.99,1.09,6.03,.044,white)
    side(1.09,-2.99,.42,6.03,.038,chrome)
    side(1.09,-2.98,.86,6.03,.035,'#6090b4')
    for(const z of [-1.55,-.06,1.29]){
      side(1.1,z,.38,.019,.71,black)
      side(1.1,z,.949,.24,.042,white)
    }
    disk(1.12,.74,.15,.29,'side',gold)
    disk(1.13,.74,.15,.237,'side','#17365c')
    wheel(1.12,-2.07);wheel(1.12,2.09)
    // Nose, split grille, dual headlights and bumper.
    const nose=(w:number,y:number,h:number,z:number,ink:Ink)=>{
      panel([[-w,y,z],[w,y,z],[w,y+h,z],[-w,y+h,z]],ink)
    }
    nose(1.08,.32,.81,3.04,lac)
    nose(.62,.49,.6,3.07,white)
    nose(.59,.52,.54,3.09,black)
    for(let j=-8;j<=8;j++)rod([j*.066,.54,3.1],[j*.066,1.04,3.1],chrome,.026)
    nose(1.15,.33,.17,3.14,chrome)
    for(const x of [-.962,-.731,.731,.962]){
      disk(x,.87,3.09,.13,'front',black)
      disk(x,.87,3.105,.105,'front',white)
      disk(x,.88,3.115,.076,'front','#ffcf7b')
    }
    for(let i=0;i<45;i++){
      const z=2.66*sin(i*17+sec),x=1.61*cos(i*8+sec)
      const [u,v,k]=project([x,3.45-(sec+.68*i)%3.44,z])
      box(u,v,k*.078,1.7,i%3?gold:white)
    }
  }
  function hideout(knoll:boolean,p:number){
    box(0,0,360,270,vertical(0,230,'#719aab','#ffdb94'))
    if(knoll){
      for(let j=0;j<9;j++){
        const x=j*57-45
        box(x,19+20*sin(j*23),5,147,'#412f24')
        for(let i=0;i<4;i++)oval(x+29*sin(i*17),26+26*cos(i*15),35,32,i%2?jade:'#54753b')
      }
      for(let j=0;j<15;j++){
        const x=j*28-16
        box(x,50,27,145,vertical(46,173,'#b2976e','#554232'))
        line(x+5,51,x+6,145,'#e7b885',1)
        oval(x+12,59,2,2,dark)
      }
      box(0,71,360,8,'#624a31')
    }else{
      box(0,0,360,270,'#67312a')
      for(let j=0;j<17;j++)for(let i=0;i<12;i++)box(i*35-j%2*18,j*17,33,15,'#a74d33')
      for(let i=0;i<3;i++){
        box(i*146-48,32,112,149,pearl)
        box(i*146-42,39,100,132,black)
        for(let j=0;j<9;j++)box(i*146-37+10*j,51+9*cos(j),7,74,j%3?'#8d5337':'#426360')
        box(i*146-43,121,101,7,pearl)
      }
    }
    transform(178,114,knoll?1.14:.75)
    ball(0,0,69,.07,knoll?'#47745b':'#983934','angry')
    if(knoll){
      path('M-67 -29 Q-55 -93 18 -72 Q58 -66 63 -32Z','#10273b',black,3)
      line(-61,-32,85,-32,black,9)
      label('CIA',0,-49,26,gold,73,mono)
      for(const x of [-21,21]){
        oval(x,-12,22,14,vertical(-23,0,'#8ec1c3','#0b1a22'),black,3)
        line(x-9,-6,x-1,-18,white,2)
      }
    }
    transform(-12,45,1,knoll?-.15:.06)
    if(knoll)c.scale(-1,1)
    path('M-81 -16 H35 V8 L-50 15 L-69 35 L-90 34Z','#713722',black,5)
    box(9,-17,126,16,'#35404c')
    line(7,-15,134,-15,'#859599',2)
    box(55,-32,9,20,black)
    box(23,-41,73,13,black)
    oval(96,-34,8,10,skyGlass(),black,3)
    oval(135,-9,10,13,black,'#748087',3)
    if(!knoll&&t>4.71)oval(155,-9,29*bump(4.71,.19),15,white)
    end()
    end()
    if(knoll){
      for(let j=0;j<48;j++){
        const x=8*j
        const y=128+102*p+24*cos(j*41)-44*Math.abs(x-177)/177
        transform(x,y,1.5,.76*sin(j*4))
        path('M0 26 Q-28 5 -9 -22 Q14 -11 0 26Z',j%3?jade:'#486635','#112e28',1)
        line(-9,-22,1,20,'#83955b',1)
        end()
      }
      box(0,223,360,48,jade)
    }else{
      box(0,169,360,14,'#d09f6c')
      box(44,185,272,42,black)
      label('BOOK DEPOSITORY',180,206,24,pearl,249,mono)
    }
  }
  function skyGlass(){return radial(93,-35,10,'#c9fff7','#297579',black)}
  function flying(sec:number,d:number){
    const u=at(sec,.32)
    if(!u||u===1)return
    const x=173+d*(1-u)*211,y=44+51*u
    for(let j=0;j<5;j++)line(x+d*14,y+j*4-8,x+d*105,y-18+j*4,'#fffae7a6',1.8)
    ball(x,y,11+18*(1-u),t*18,'#bd2e29')
  }
  c.save()
  c.beginPath();c.rect(0,0,360,270);c.clip()
  const jitter=sin(177*t)*.3
  c.translate(jitter,.26*sin(123*t))
  if(t<3.14){
    const p=at(0,3.18)
    shot(.5+.82*p,.232+.095*sin(t),11.55-2.47*p,t)
    lettering('LEAGUE MVP  /  VICTORY PARADE',180,238,255)
  }else if(t<4.85){
    const p=at(3.21,1.16)
    transform(180,135,1+.36*p);c.translate(-180,-135)
    hideout(false,p);end()
    lettering('CAM 01',300,34,69)
  }else if(t<9.48){
    const reverse=t>=6.41&&t<7.41
    const sec=reverse?6.41-1.55*(t-6.41):t>=7.41?4.86+.56*(t-7.41):t
    const close=at(4.85,.46)
    const replay=t>=7.41
    const shake=6*(bump(5.04,.29)+bump(5.77,.31))
    transform(180+shake*sin(t*112),135+shake*cos(t*167),1+.15*close)
    c.translate(-180,-135)
    shot(1.36,.16,7.86-.79*close,sec,54)
    end()
    flying(replay?7.49:4.81,-1)
    flying(replay?8.64:5.48,1)
    if(reverse){
      for(let i=0;i<6;i++)box(0,(i*47-t*431+3290)%270,360,6,'#fffaec73')
      lettering('◀◀ REW',297,42,71)
    }else if(replay){
      lettering('SLOW MOTION   1/2',180,235,179)
      if(t>8.59){
        const x=330-at(8.59,.44)*165
        oval(x,93,43,43,null,red,3)
        line(x+26,59,338,32,red,3)
        lettering('02',314,50,36)
      }
    }else lettering('8 MM   /   A',278,234,126)
  }else{
    const p=at(9.48,1.38)
    transform(180,135,1+.18*p);c.translate(-180,-135)
    hideout(true,p);end()
    lettering('GRASSY KNOLL',281,33,120)
    if(t>=10.44){
      transform(77,78,.83+.19*bump(10.44,.24),-.21)
      box(-73,-17,146,35,'#831621')
      label('LONE BOWLER',0,0,18,pearl,127,mono)
      if(t>10.89)line(-65,-11,65,11,white,4)
      end()
    }
  }
  c.restore()
}
