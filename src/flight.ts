import {broadcastArt, sat, ease, mix, dark, white, gold} from './broadcastArt'

export const FLIGHT_MS=8000
const IMPACT=5.61
const {sin,cos,PI}=Math
const ink='#0a171e'
const phosphor='#e5ffdf'
const red='#ff4335'

export function renderFlight(c:CanvasRenderingContext2D,normalized:number,w:number,h:number,drawStrike:(progress:number)=>void){
  const t=normalized*FLIGHT_MS/1000
  const ramp=(start:number,length:number)=>ease((t-start)/length)
  const {transform,box,oval,line,path,vertical,radial,label,mono}=broadcastArt(c)
  c.save()
  c.scale(w/360,h/270)
  c.lineJoin=c.lineCap='round'

  function ball(x:number,y:number,r:number,angle:number,pilot=0){
    transform(x,y,r/50,angle)
    const shade=pilot===-1?['#fff4bc','#ffc239','#d34b1c','#762331']:['#edfff7','#4ce9cb','#127897','#092755']
    oval(0,0,50,50,radial(-19,-26,83,...shade),dark,3)
    for(const s of [-1,1]){
      transform(0,0)
      c.scale(s,1)
      path('M17 -46 Q53 0 17 46',null,dark,3)
      for(let j=-4;j<=4;j++){
        const u=j/5
        const x=35-18*u*u
        line(x-4,46*u-3,x+4,46*u+2,red,2.5)
      }
      c.restore()
    }
    for(const [xx,yy] of [[-13,-5],[13,-5],[0,20]]){
      oval(xx,yy,9,11,ink,'#ffffff99',2)
      if(yy<0&&pilot)oval(xx-pilot*2,yy+2,3.5,4,white)
    }
    path('M-27 -29 Q-16 -39 -1 -39',null,'#ffffffae',5)
    if(pilot){
      // Comms helmet, oxygen line and the pilot's own lane number.
      path('M-51 2 Q-60 -52 -5 -57 Q53 -59 53 -2 L41 -12 Q0 -26 -51 2Z',
        vertical(-55,0,'#64859d','#253c5d','#0b1429'),dark,3)
      path('M-14 -55 L-9 -21 H8 L12 -55Z',gold,dark)
      path('M-45 -6 Q0 -24 42 -10',null,'#bedef5',3)
      label(pilot===-1?'1':'2',0,-36,16,dark)
      for(const s of [-1,1]){
        oval(s*48,1,10,20,dark)
        oval(s*49,-1,7,16,'#425b7e')
        oval(s*50,-1,4,9,ink)
      }
      path('M-46 11 Q-42 39 -9 28',null,dark,5)
      oval(-9,27,9,6,ink,'#798499',2)
      line(-8,25,-5,25,red,2)
    }
    c.restore()
  }

  function cockpit(){
    const release=ramp(3.13,.13)
    const jolt=sin(PI*ramp(3.19,.31))
    transform(180,135+jolt*4,1.04+.045*ramp(1.92,1.5),sin(t*4)*.018)
    c.translate(-180,-135)
    box(-10,-20,390,310,vertical(0,162,'#11224d','#5359a6','#fd9060','#ffd584'))
    oval(180,100,114,114,radial(180,100,113,'#fff6c9','#ff9e5e88','#ffccb000'))
    oval(180,102,39,39,'#fff5b8')
    for(let j=0;j<28;j++){
      const x=((j*133+65*t)%510)-72
      oval(x,105+sin(j*9)*33,28+12*cos(j),4+sin(j)*2,'#fff7e260')
    }
    for(const s of [-1,1]){
      transform(180,0)
      c.scale(s,1)
      path('M24 -18 L83 -7 Q135 47 196 76 L196 105 Q96 47 75 0 L34 0 L26 117 L9 118Z',dark)
      path('M25 3 L19 91 M96 17 L160 68',null,'#7088ad',3)
      box(31,47,100,133,dark)
      box(37,50,86,120,'#3c5073')
      box(43,58,74,120,ink)
      for(let j=0;j<6;j++)box(47,67+j*15,66,6,'#324570')
      c.restore()
      ball(180+s*79,112+sin(6*t+s)*2,54,-s*(.11+.14*ramp(2.58,.41)),s)
    }
    path('M-9 145 L75 159 L180 145 L285 159 L369 145 V296 H-9Z','#1d2c45',dark,5)
    for(const s of [-1,1]){
      const x=180+s*107
      box(x-43,177,86,60,'#020f21')
      for(let j=0;j<4;j++){
        oval(x-29+19*j,192,7,7,'#113748','#9bc4d7',1)
        line(x-29+j*19,192,x-29+j*19+sin(j+t)*5,188,white,1)
        for(let k=0;k<3;k++)box(x-35+19*j,207+8*k,13,4,(j+k)%3===0?gold:'#4df8ce')
      }
    }
    box(125,156,110,96,dark)
    box(129,160,102,88,'#39496a')
    oval(180,205,38,15,ink)
    oval(180,200+release*6,27,11,'#8e1728',dark)
    oval(180,192+release*6,27,11,release?gold:red,dark)
    label('DROP',180,194+release*6,14,white)
    const hand=ramp(2.57,.57)
    const hx=88+92*hand,hy=155+36*hand+release*6
    line(59,157,hx-14,hy+14,dark,21)
    line(59,157,hx-14,hy+14,'#284674',15)
    transform(hx,hy,.96)
    path('M-26 17 Q-22 -6 -9 -6 Q-7 -16 2 -11 Q17 -13 16 3 L7 4 L7 -2 L5 5 L-7 19Z',white,dark,2)
    path('M-41 18 L-21 4 L-9 21 L-38 29Z','#29497a',dark,3)
    c.restore()
    label(release?'BAY OPEN':'B-21   •   LANE 03',180,237,14,release?gold:phosphor,214,mono,ink)
    c.restore()
  }

  function drop(){
    const u=sat((t-3.32)/.89)
    box(0,0,360,270,vertical(0,240,'#101838','#475d96','#f2b681'))
    for(let j=0;j<28;j++){
      const x=((j*77+120*t)%500)-70
      oval(x,190+sin(j*8)*49-u*63,56,5,'#fff3df30')
    }
    // Belly view. The third ball falls toward the lens as the flying wing recedes.
    transform(180,112-u*59,1.13-.67*u,-.17)
    path('M0 -82 L194 52 L66 37 L52 25 L21 43 L0 32 L-21 43 L-52 25 L-66 37 L-194 52Z',
      vertical(-80,44,'#526e98','#182539','#0a1325'),ink,3)
    for(const s of [-1,1]){
      line(s*14,-62,s*158,41,'#8193ad',2)
      line(s*22,-42,s*54,24,'#112036',6)
      line(s*32,14,s*77,27,'#ff8761',2)
      line(s*8,-12,s*8,26,'#b8662a',3)
    }
    box(-12,-15,24,45,ink)
    c.restore()
    ball(180+u*17,115+u*u*156,10+87*u*u,u*6)
    label('BALL AWAY',180,236,19,white,195,mono,dark)
  }

  function pin(i:number,x:number,y:number){
    const scatter=ramp(4.85+(i%4)*.037,.74)
    const dx=(x-180)/92+sin(15*i)*.36
    const dy=(y-133)/65
    const stride=sin(i*13+t*28)*ramp(4.85+(i%4)*.037,.18)
    const px=x+dx*scatter*55
    const py=y+dy*scatter*36
    oval(px+7,py+16,15,6,'#07101795')
    transform(px,py-Math.abs(stride)*5-5*scatter,1+.07*dy,dx*scatter*.55)
    for(const s of [-1,1]){
      const foot=s*(6+9*scatter), heel=19+scatter*3-9*s*stride
      line(4*s,11,foot,heel,ink,3)
      oval(foot,heel,4,2,ink)
      const handX=s*(10+scatter*7),handY=8-scatter*16+stride*6*s
      line(s*7,3,handX,handY,ink,3)
      if(scatter>.06)oval(handX,handY,3,3,white,ink,1)
    }
    path('M-5 -11 Q-3 -6 -8 1 Q-14 11 -7 15 Q0 18 7 15 Q14 11 8 1 Q3 -6 5 -11Z',
      vertical(-8,16,'#cef3bb','#ffffe3','#a3caa0'),ink,1.5)
    box(-5,-6,10,2,'#d75732')
    box(-6,-3,12,2,'#c62e29')
    oval(0,-15,10,10,'#101a20','#02080c',1.5)
    path('M-8 -16 Q0 -19 8 -16 L7 -12 H-7Z',white)
    for(const s of [-1,1])oval(s*3,-14,1.4,2,ink)
    oval(0,-9,2,1,'#849885')
    if(i===4&&t>4.81){
      label('!',0,-36,19,gold,15,'Impact',ink)
    }
    c.restore()
  }

  function field(){
    const dt=t-IMPACT
    const punch=sin(PI*ramp(IMPACT,.53))
    const sweep=t<2?1-ramp(0,1.19):0
    transform(180+sweep*26+3*sin(t*4),135-sweep*21+sin(t*69)*8*punch,1-.21*sweep+.06*sin(t*2.4)+.15*punch,.017*sin(t*5))
    c.translate(-180,-135)
    box(-190,-135,740,540,radial(165,127,301,'#789465','#385743','#071b20'))
    for(let j=-6;j<26;j++)line(-125,j*21,540,j*21-137,'#14282423',10)
    for(let i=0;i<320;i++){
      const x=(i*193)%512-76,y=(i*317)%411-78
      line(x,y,x+5*sin(i),y-2,'#c6d79544')
    }
    // Worn chalk boundaries, tire course, sandbags and traffic cones.
    path('M82 41 H278 L330 219 H30Z',null,'#edf7b468',2)
    for(const s of [-1,1]){
      for(let i=0;i<8;i++){
        const x=180+s*(145-3*i)
        oval(x,48+13*i,12,7,null,ink,5)
        oval(x,47+13*i,10,5,null,'#768871',1)
      }
      for(let j=0;j<8;j++){
        transform(180+s*(22+j*28),14+j%2*4,1,sin(j)*.15)
        box(-13,-6,26,14,'#263725')
        box(-12,-7,24,12,'#93a273')
        box(-9,-6,18,2,'#c6bf83')
        c.restore()
      }
      for(const y of [65,130,198]){
        transform(180+s*(82+.24*y),y)
        box(-6,3,12,4,ink)
        path('M-5 3 L0 -10 L5 3Z','#ec8845',ink,1)
        box(-2,-3,4,2,white)
        c.restore()
      }
    }
    if(dt<0){
      const fall=ramp(4.21,1.4)
      oval(180+fall*5,133,8+64*fall,4+38*fall,'#0b191a70')
      let k=0
      for(let j=0;j<4;j++)for(let i=0;i<=j;i++)
        pin(k++,180+(i-j*.5)*52,64+43*j)
      if(t>=4.21) {
        const u=(t-4.21)/1.4
        ball(279-99*u,428-295*u,98*(1-u)**2+9,4*u*PI)
      }
    }else{
      oval(180,133,115,70,radial(180,133,115,'#0a100d','#211509','#32382c','#32382c00'))
      for(let j=0;j<25;j++){
        const a=j*2.4
        const spread=48+40*sin(j*16)**2
        line(180+cos(a)*16,133+sin(a)*15,180+cos(a)*spread,133+sin(a)*spread*.72,'#0e1517',5)
      }
      // Ten empty masks and stripes arc away from the rack.
      for(let j=0;j<10;j++){
        const a=j*PI/5+.2
        const life=sat(dt/(.72+j*.05))
        const x=180+cos(a)*life*141,y=133+sin(a)*life*85-55*sin(PI*life)
        transform(x,y,1,life*(j+3))
        oval(0,0,11,6,ink)
        box(-6,-2,12,2,white)
        box(-7,8,12,3,red)
        c.restore()
      }
      const shock=ramp(IMPACT,.47)
      oval(180,133,shock*250,shock*172,null,'rgba(255,224,129,'+(1-shock)+')',6)
      for(let j=0;j<54;j++){
        const a=j*2.4
        const u=1-(1-sat(dt*2))**3
        const x=180+cos(a)*u*(53+30*sin(j*14))
        const y=133+sin(a)*u*50-dt*(27+j%6*13)
        const r=(21+sin(j*7)*10+u*11)*(1-.33*ramp(6.3,.9))
        const heat=dt<.46+(j%6)*.075
        oval(x,y,r,r,radial(x,y,r,...(heat?['#ffde77','#ff9729ee','#a83817aa','#6d271600']:['#716653','#484436ef','#272b26b0','#26231c00'])))
      }
      const fire=1-ramp(6.01,.52)
      if(fire>0){
        c.save()
        c.globalAlpha=fire
        oval(180,121,175,152,radial(180,121,150,'#fffff1','#fffe9d','#ff8014ac','#ff300000'))
        for(let i=0;i<46;i++){
          const a=i*2.4
          const r=(74+42*sin(i*135))*shock
          transform(180,125,fire,a)
          path('M-12 -19 L0 -'+r+' L12 -19Z',vertical(-r,-19,'#ff5b1800','#ff9d1c','#ffffbf'))
          c.restore()
        }
        oval(180,125,58,58,radial(180,125,58,'#ffffff','#ffffdc','#fffca000'))
        c.restore()
      }
      for(let i=0;i<44;i++){
        const x=180+cos(i*2.4)*dt*(130+i%8*17)
        const y=133+sin(i*2.4)*dt*124+84*dt*dt
        line(x,y,x+cos(i*2.4)*9,y+sin(i*2.4)*9,gold,2)
      }
    }
    c.restore()
    // Stabilized overlay tracks above the moving sensor feed.
    box(0,0,360,270,radial(180,135,225,'#03141400','#03141400','#031414cd'))
    label('B-21  /  BALL CAM',270,16,12,phosphor,156,mono,ink)
    for(const s of [-1,1]){
      for(let i=-5;i<=5;i++)line(180+s*156,135+i*14,180+s*(i%2?161:166),135+i*14,phosphor)
      for(const j of [-1,1]){
        const x=180+s*(103+sweep*38),y=135+j*(90+sweep*10)
        line(x,y,x-s*18,y,phosphor,2)
        line(x,y,x,y-j*16,phosphor,2)
      }
      line(180+s*8,135,180+s*20,135,red,2)
      line(180,135+s*8,180,135+s*20,red,2)
    }
    oval(180,135,8,8,null,red,1.3)
    if(dt<0)label(t<2?'TRAINING FIELD    •    10 PINS':'INBOUND',180,247,14,phosphor,300,mono,ink)
    if(dt>=0){
      const bloom=(1-ramp(IMPACT+.07,.39))*ramp(IMPACT,.056)
      box(0,0,360,270,'rgba(255,255,228,'+bloom+')')
      if(t>=6.32){
        transform(180,134,1,-.05)
        drawStrike((t-6.32)/.32)
        c.restore()
      }
    }
  }
  if(t<1.93||t>=4.21)field()
  else if(t<3.32)cockpit()
  else drop()
  for(let i=0;i<270;i+=2)box(0,i,360,.6,'#040b2440')
  c.restore()
}
