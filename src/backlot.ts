import { broadcastArt, dark, white, gold, sat, ease, mix } from './broadcastArt'

const {sin,cos,PI}=Math
export const red='#f03639',blue='#1983ca',mint='#4df8ba'
export {sin,cos,PI,dark,white,gold,sat,ease,mix}

// Common cel art. All actor coordinates are in broadcast pixels with the origin
// on the ground between the feet. Animated layers are local to each scene.
export function lot(c:CanvasRenderingContext2D,t:number){
  const a=broadcastArt(c)
  const {transform,box,oval,line,vertical,radial,path,label,mono}=a
  const end=()=>c.restore()
  const go=(at:number,d=.13)=>ease((t-at)/d)
  const arc=(u:number)=>4*sat(u)*(1-sat(u))
  const tick=(at:number,d=.12)=>arc((t-at)/d)
  function set(top:string,mid:string,floor:string,y=161){
    box(0,0,360,y,vertical(0,y,top,mid))
    box(0,y,360,270-y,vertical(y,270,floor,dark))
    for(let i=-5;i<=5;i++)line(180+33*i,y,180+87*i,270,'#060b2440',2)
    for(const h of [7,20,41,74])line(0,y+h,360,y+h,'#ffe59b26',1)
    box(0,y-4,360,5,dark)
  }
  function city(night=false){
    set(night?'#121030':'#1985ad',night?'#a64655':'#ffe2a0','#576178')
    oval(264,67,32,32,night?'#ffe6a8':'#fff4ad')
    for(let i=0;i<18;i++){
      const h=25+31*(1+sin(24*i))
      box(21*i,161-h,20,h,'#202643')
      for(let j=0;j<8&&j*11<h-9;j++)for(let k=0;k<2;k++){
        if(sin(i*51+j*3+k)>.12)box(i*21+3+8*k,166-h+j*11,4,6,'#ffdf89')
      }
    }
    line(0,181,360,181,'#ffdc60',3)
  }
  function meadow(){
    box(0,0,360,270,vertical(0,170,'#2098c9','#f6f5b8'))
    oval(284,58,25,25,'#fff9c2')
    for(let i=0;i<4;i++)for(let j=0;j<4;j++)oval(60+104*i-50*t+j*12,51+19*cos(i*3)-6*sin(j),17,8,'#ffffffac')
    for(let i=0;i<=5;i++)oval(72*i,173,80,42+32*sin(i*7),'#227259')
    box(0,158,360,112,vertical(158,250,'#99d03e','#125548'))
    for(let i=0;i<40;i++){
      const x=181+168*sin(73*i),y=199+41*cos(i*53)
      line(x,y,x+2,y-5,'#326432',1.5)
    }
  }
  function sign(x:number,y:number,s:string,size=18,width=144,col=gold){
    transform(x,y)
    box(-width/2-3,-size*.75-2,width+6,size*1.5+6,dark)
    box(-width/2,-size*.75,width,size*1.5,col)
    label(s,0,1,size,dark,width-8)
    end()
  }
  function face(x:number,y:number,state:string,light=false,speech=0){
    transform(x,y)
    const ink=light?white:dark
    for(const side of [-1,1]){
      const dx=side*9
      if(state==='dead'){
        line(dx-4,-4,dx+4,4,ink,3)
        line(dx+4,-4,dx-4,4,ink,3)
      }else{
        oval(dx,0,7,8,white,dark,1.5)
        oval(dx+(state==='look'?3:0),1,3,state==='shock'?2:5,dark)
        if(state==='angry'||state==='smug')line(16*side,-10,3*side,-5,ink,3)
      }
    }
    if(state==='shock')oval(0,14,5,6,dark,ink,1)
    else if(speech>0){
      transform(0,11)
      c.scale(1,1+speech*1.8)
      path('M-8 0 Q0 9 8 0Z','#441332',dark,1)
      path('M-7 0 Q0 2.3 7 0Z',white)
      if(speech>.35)oval(0,3,3,1,'#fa6854')
      end()
    }
    else if(state==='smug')path('M-8 11 Q0 20 8 11Z',white,dark,1.6)
    else line(-5,13,5,13,ink,1.8)
    end()
  }
  function pin(x:number,y:number,s=1,state='look',ang=0,hat='',squash=1){
    transform(x,y,s,ang)
    c.scale(1/Math.sqrt(squash),squash)
    path('M-21 0 C-46 -40 -9 -48 -15 -75 C-39 -119 39 -119 15 -75 C9 -48 46 -40 21 0Q0 6 -21 0Z',radial(-14,-54,69,'#fff','#fff9db','#a4b6c6','#5b7091'),dark,3)
    path('M-15 -65 Q0 -60 15 -65 L16 -59 Q0 -54 -16 -59Z M-17 -55 Q0 -50 17 -55 L20 -49 Q0 -44 -20 -49Z',red,dark,1)
    oval(-15,-29,5,10,'#fff9')
    face(0,-89,state)
    if(hat==='hard'){
      path('M-24 -99 Q-24 -125 0 -125 Q24 -125 24 -99Z',gold,dark,2)
      line(0,-124,0,-101,'#e48212',6)
      line(-25,-99,27,-99,dark,9)
      line(-25,-99,27,-99,gold,5)
    }else if(hat==='cap'){
      path('M-21 -100 Q-16 -126 12 -115 Q23 -111 22 -100Z',red,dark,2)
      line(-19,-100,36,-100,dark,5)
      label('B',4,-107,12,white)
    }else if(hat==='crown')path('M-17 -99 L-26 -124 L-7 -114 L0 -131 L10 -113 L24 -124 L18 -99Z',gold,dark)
    else if(hat==='bow')path('M-15 -65 L0 -59 L15 -65 V-49 L0 -56 L-15 -49Z',dark)
    end()
  }
  function ball(x:number,y:number,r:number,a=0,shade=blue,state='',speech=0){
    transform(x,y,r/36,a)
    oval(0,0,36,36,radial(-13,-19,57,'#edffff',shade,'#101638','#39253b'),dark,2.5)
    for(const d of [-1,1]){
      transform(0,0)
      c.scale(d,1)
      path('M13 -32 Q37 0 13 32',null,dark,2)
      for(let i=-3;i<=3;i++)line(22-i*i*.78,i*8-3,27-i*i*.78,i*8+1,'#ff6451',2)
      end()
    }
    if(state)face(0,-5,state,true,speech)
    else for(const [u,v] of [[-9,-8],[9,-8],[0,10]])oval(u,v,6,7,dark,'#c8edfb',1)
    path('M-17 -21 Q-9 -28 0 -27',null,'#fff9',4)
    end()
  }
  function blast(x:number,y:number,at=.44,col=gold,pieces=22){
    const u=sat((t-at)/.26)
    if(u<=0||u>=1)return
    transform(x,y)
    for(let i=0;i<pieces;i++){
      const angle=i*2.4
      transform(cos(angle)*u*(130+60*sin(i*28)),sin(angle)*u*119+170*u*u-90*u,1-u*.75,u*25+i)
      box(-5,-3,11,5,i%3?col:white)
      end()
    }
    transform(0,0,Math.max(.001,1-ease(u*2)),u*2)
    for(let j=0;j<12;j++){
      c.rotate(PI/6)
      path('M-14 -20 L0 -78 L14 -20Z',col)
    }
    oval(0,0,36,36,white)
    end()
    end()
  }
  function hazard(x:number,y:number,w:number,h=13){
    box(x,y,w,h,dark)
    for(let i=0;i<w-14;i+=16)line(x+i+4,y+h-3,x+i+11,y+3,gold,6)
  }
  function crowd(y:number){
    for(let i=0;i<14;i++)pin(26*i+11,y+4*sin(t*30+i*4),.44,'shock',sin(i*42)*.12)
    hazard(0,y-10,360)
  }
  return {...a,end,go,tick,arc,set,city,meadow,sign,pin,ball,blast,hazard,crowd,face,mono}
}
