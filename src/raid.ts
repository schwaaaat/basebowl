/** Channel 07, in 360 × 270 broadcast coordinates. One deterministic clock for
 * the scoreboard, the motion-reduced freeze frame and offline video exports. */
export const RAID_MS = 11000
const PRESS = 4.30
const STRIKE = PRESS+4.11

type Ink = string | CanvasGradient
const sat = (n:number) => Math.min(1, Math.max(0,n))
function ease(n:number) {
  const u = sat(n)
  return u*u*(3-2*u)
}
const mix = (a:number,b:number,t:number) => a+(b-a)*t
const dark = '#081129'
const white = '#fffae2'
const gold = '#ffce42'
const mint = '#beff91'
const black = '#031a19'

export function renderRaid(c:CanvasRenderingContext2D, normalized:number, w:number, h:number, drawStrike:(progress:number)=>void) {
  const t = normalized*RAID_MS/1000
  const ramp = (start:number, length:number) => ease((t-start)/length)
  const sin = Math.sin
  c.save()
  c.scale(w/360,h/270)
  c.lineCap = c.lineJoin = 'round'
  function transform(x:number,y:number,s=1,a=0) {
    c.save()
    c.translate(x,y)
    c.rotate(a)
    c.scale(s,s)
  }
  function box(x:number,y:number,w:number,h:number,fill:Ink) {
    c.fillStyle=fill
    c.fillRect(x,y,w,h)
  }
  function paint(fill:Ink|null,stroke?:Ink,width=2) {
    if(fill) { c.fillStyle=fill; c.fill() }
    if(stroke) { c.lineWidth=width; c.strokeStyle=stroke; c.stroke() }
  }
  function oval(x:number,y:number,rx:number,ry:number,fill:Ink|null,stroke?:Ink,width=2) {
    c.beginPath()
    c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
    paint(fill,stroke,width)
  }
  function path(d:string, fill:Ink|null,stroke?:Ink,width=2) {
    const p = new Path2D(d)
    if(fill) { c.fillStyle=fill; c.fill(p) }
    if(stroke) { c.lineWidth=width; c.strokeStyle=stroke; c.stroke(p) }
  }
  function line(x:number,y:number,u:number,v:number,ink:Ink,width=1) {
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    paint(null,ink,width)
  }
  function blend(g:CanvasGradient,colors:string[]) {
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
    return g
  }
  const vertical = (a:number,b:number,...inks:string[]) => blend(c.createLinearGradient(0,a,0,b),inks)
  const radial = (x:number,y:number,r:number,...inks:string[]) => blend(c.createRadialGradient(x,y,0,x,y,r),inks)
  function label(s:string,x:number,y:number,size:number,col:string,max=340,font='Impact, sans-serif',stroke?:string) {
    c.font=(font.startsWith('Impact')?'normal ':'900 ')+size+'px '+font
    c.textAlign='center'
    c.textBaseline='middle'
    if(stroke) { c.strokeStyle=stroke; c.lineWidth=size*.135; c.strokeText(s,x,y,max) }
    c.fillStyle=col
    c.fillText(s,x,y,max)
  }
  const mono = 'Consolas, monospace'

  function turban() {
    // Sculpted cloth coils and a brass pin brooch.
    path('M-29 -22 C-53 -57 -24 -63 -13 -66 C20 -81 53 -49 29 -22 Q-2 -36 -29 -22Z',
      vertical(-72,-26,'#feffb8','#9edc83','#467856'),black,3)
    path('M-33 -39 Q-9 -66 16 -64 M-36 -49 Q-15 -66 0 -64 M-30 -30 Q-6 -54 29 -55',null,'#3c7752',2)
    path('M-37 -43 Q-4 -36 31 -58 Q44 -45 31 -31 Q-23 -19 -37 -43Z','#ccf398',black)
    path('M35 -49 Q8 -35 -21 -36 M5 -30 Q22 -35 32 -41',null,'#649260',2)
    path('M-33 -56 Q-16 -38 33 -33 Q29 -20 21 -20 Q-39 -29 -33 -56Z','#edffc2',black)
    path('M-34 -38 Q-16 -31 3 -29 L-28 -17 Q-39 -26 -34 -38Z','#adce81',black)
    path('M-29 -46 Q-6 -34 24 -28',null,'#6c9358',1.6)
    oval(0,-29,6,7,gold,black)
    oval(0,-30,2.5,4,'#e34933')
  }

  function pin() {
    // The red neck stripes stay visible below the beard.
    path('M-18 -33 C-29 -12 -7 -9 -12 9 C-16 26 -40 42 -21 77 Q0 84 21 77 C40 42 16 26 12 9 C7 -9 29 -12 18 -33Z',
      radial(-10,32,49,'#ffffdc','#cdffac','#63ae78','#285655'),black,3)
    path('M-17 19 Q0 25 17 19 L20 25 Q0 32 -20 25Z M-23 30 Q0 37 23 30 L26 37 Q0 44 -26 37Z','#e34c35',black,1)
    oval(-16,52,5,10,'#ffffd9')
    turban()
    // Side-eye, then panic.
    for(const s of [-1,1]) {
      const x=9*s
      oval(x,-14,8.5,9,'#ffffde',black,1.5)
      oval(x+sin(t*7)*3,-13,3,4,black)
      line(s*3,-24,s*17,-22-ramp(1,1)*4,black,3)
    }
    transform(0,-1,1,.1*sin(10*t))
    path('M-22 -15 Q-19 -4 -6 -5 L6 -5 Q19 -4 22 -15 Q30 7 18 16 L19 11 Q17 23 6 26 Q0 31 9 34 Q-8 38 -13 18 L-15 22 Q-30 11 -22 -15Z',black,black)
    path('M-20 1 Q-18 13 -11 15 M-9 11 Q-7 25 -2 26 M19 2 Q18 11 12 13',null,'#356152',2)
    oval(0,5,5,2+5*ramp(1.7,.3),'#e96d52')
    for(const s of [-1,1]) {
      transform(0,0)
      c.scale(s,1)
      path('M0 -5 Q5 -10 14 -4 Q23 0 25 -7 Q23 8 5 0 L0 1Z','#264338',black,1.6)
      c.restore()
    }
    c.restore()
    oval(0,-6,4,3,'#c7e493',black,1)
  }

  function commando(x:number,y:number,size:number,side:number) {
    const sway = sin(t*6+side)*.09
    transform(x,y,size,sway-.14*side)
    oval(0,0,44,44,radial(-13,-22,63,'#7ca88c','#244d40','#031817','#133f35'),black,3)
    path('M-42 -8 Q-44 -49 0 -50 Q41 -49 43 -8 Q0 -20 -42 -8Z',
      vertical(-50,-15,'#8ca876','#395d45','#162f25'),black,3)
    path('M-11 -49 L-7 -20 H8 L12 -49Z','#1a362a',black)
    path('M-35 -23 Q-26 -43 -15 -43 M17 -39 L31 -25',null,'#bfec96',2)
    box(-47,-15,94,13,black)
    for(const s of [-1,1]) {
      box(40*s-6,-10,12,24,'#122d25')
      box(40*s-4,-7,8,17,'#537960')
    }
    label('6',0,-32,15,mint)
    c.translate(side*6,-1)
    for(const [lx,ly] of [[-15,-7],[15,-7],[0,17]]) {
      oval(lx,ly,15,15,'#729179',black,3)
      oval(lx+side,ly,12,12,black)
      oval(lx+side,ly,9,9,radial(lx,ly,10,'#ffffbe','#95ff55','#39d530','#025532'))
      oval(lx-2,ly-3,3,2,'white')
      oval(lx,ly,24,24,radial(lx,ly,24,'#caff6555','#aaff4000'))
    }
    c.restore()
  }

  // Each burst is local to the prop. Keep the rest of the feed dark,
  // including during the synchronized pair of flashbangs.
  function burst(x:number,y:number,r:number,angle:number,cold=false) {
    if(r<=0)return
    transform(x,y,r,angle)
    oval(0,0,1.9,1.9,radial(0,0,1.9,cold?'#e1fff7':'#ffcd61',cold?'#a8fff48a':'#ff6a1277','#ffe69100'))
    for(const i of [1,.62]) {
      c.beginPath()
      for(let j=0;j<26;j++){
        const a=j*Math.PI/13
        const rad=(j%2?.39:1+.23*sin(j*71))*i
        c.lineTo(Math.cos(a)*rad,sin(a)*rad)
      }
      c.closePath()
      paint(i<1?'#ffffeb':cold?'#b2fff5':'#ffac18',i<1?undefined:cold?'#e7ffff':'#f4360b',.05)
    }
    c.restore()
  }

  // Roll-up doors tear loose as individual spinning slats.
  function doorway(s:number) {
    const dt=t-.66
    const x=180+132*s
    transform(x,0)
    box(-36,29,72,148,black)
    if(dt<0) {
      for(let j=0;j<16;j++) {
        box(-34,31+j*9,68,8,'#2c5141')
        box(-34,31+j*9,68,1,'#82a377')
      }
      label('06',0,77,38,'#99c28b')
      box(-13,124,26,12,black)
      oval(0,130,3,3,'#ff5433')
    } else {
      box(-34,31,68,146,vertical(31,177,black,'#03332a','#cd7035'))
      for(let j=0;j<12;j++){
        const u=dt/(1+j%3*.17)
        const px=sin(j*23+s)*27-u*52*s
        const py=155-u*(90+j*9)
        oval(px,py,18+u*28,18+u*23,radial(px,py,19+u*24,'#71856cff','#45665300'))
      }
      burst(0,113,87*(1-ramp(.7,.47)),s*dt)
      for(let j=0;j<19;j++) {
        const vx=sin(j*19+s)*128
        const vy=200+sin(j*48)*165
        const y=138-vy*dt+525*dt*dt
        if(y>300)continue
        transform(vx*dt,y,1,dt*(j-9)*2)
        box(-14,-3,28,6,j%2?'#c37b3f':'#495947')
        box(-14,-3,28,1,'#ffcc78')
        c.restore()
      }
    }
    c.restore()
  }

  function fire(s:number) {
    const age=t-2.04-(s===1?.055:0)
    const tick=Math.floor(age/.108)
    const active=age>=0 && tick<13
    const phase=active?1-(age/.108-tick):0
    const x=180+s*(119+phase*4)
    const y=149+sin(t*6+s)*2
    oval(x,202,48,7,'#021d17c0')
    commando(x,y,.96,-s)
    transform(x,y+35,1,-s*(-.38+.31*ramp(1.92,1.38)-.08*phase))
    c.scale(-s,1)
    // Oversized arcade blasters, drums, ejected brass and recoil.
    path('M-15 -9 H31 L38 -6 H60 V6 H23 L16 17 H4 L6 6 H-15Z','#294945',black,3)
    box(29,-5,35,9,black)
    box(58,-7,9,14,'#70806b')
    box(59,-6,7,5,'#aeb49b')
    box(-9,-14,26,5,black)
    box(-4,-16,15,5,'#50705c')
    for(let i=0;i<4;i++)box(32+6*i,-4,3,6,'#758671')
    oval(10,9,12,12,'#50634e',black,3)
    oval(10,9,6,6,black)
    if(active) {
      line(70,0,117,-4+sin(tick*4)*16,'#ff9d25',3)
      line(70,0,117,-4+sin(tick*4)*16,white,1)
      burst(72,0,10+phase*12,tick*2)
    }
    c.restore()
    for(let i=0;i<13;i++){
      const u=age-i*.108
      if(u<=0)continue
      const floor=202+sin(i*49)*10
      const v=Math.min(.6,u)
      const py=181-v*(141+sin(i*18)*50)+445*v*v
      transform(x+s*(v*85-19+sin(i*3)*12),py>floor?floor-8*Math.abs(sin(16*u))*(1-ease((u-.48)/.38)):py,1,Math.min(u,.92)*19+i)
      box(-4,-1.7,8,3.4,'#ce7922')
      box(-4,-1.7,8,1.5,gold)
      c.restore()
    }
  }

  function raid() {
    const shot=ramp(2.03,.06)*(1-ramp(3.37,.1))
    const shake=5*ramp(.65,.04)*(1-ramp(.7,.35))+shot*1.7
    transform(180+sin(71*t)*shake,135+sin(t*88)*shake,1.045+.09*ramp(.65,.24)-.11*ramp(1.34,.56),.009*sin(t*4))
    c.translate(-180,-135)
    box(-40,-40,440,340,vertical(0,200,black,'#375c46','#132f2a'))
    for(let i=-2;i<19;i++)box(i*24,-10,21,190,'#000f1540')
    box(0,75,360,6,black)
    box(-20,176,400,130,vertical(176,290,'#79a86c','#345f47',black))
    for(let i=-9;i<=9;i++)line(180+i*14,176,180+i*36,290,'#0b372f',1)
    for(const x of [55,305]) {
      line(x,176,x+(x-180),282,black,17)
      line(x,176,x+(x-180),282,'#8aa969',2)
    }
    path('M144 21 H216 L315 192 H45Z',vertical(21,200,'#b5ff897d','#b5ff8909'))
    box(139,12,82,10,black)
    box(145,21,70,4,mint)
    oval(180,29,125,58,radial(180,26,72,'#acfe9577','#acfe9500'))
    oval(180,199,95,13,'#c5ff8c3c')
    oval(180,201,38,7,'#06221ab6')
    for(const side of [-1,1]){
      doorway(side)
      const u=sat((t-.94)/.50)
      const x=180+side*(130-u*78)
      if(u>0 && u<1){
        transform(x,123+67*u-72*sin(u*Math.PI),1,u*side*9)
        box(-7,-11,14,24,black)
        box(-6,-7,12,5,gold)
        box(-6,5,12,3,gold)
        oval(0,-14,5,4,null,white,2)
        c.restore()
      }
      if(t>=1.44) {
        const energy=1-ramp(1.44,.39)
        burst(x,183,energy*48,side*1.1,true)
        oval(x,183,82-70*energy,82-70*energy,null,'rgba(210,255,225,'+energy+')',2)
      }
    }
    // The first volley drills out the shell. The second keeps firing
    // into the pile while the turban is still in the air.
    if(t<2.99){
      transform(180+shot*7*sin(t*61),128-shot*13*Math.abs(sin(t*31)),.89,.04*sin(t*5)+shot*.22*sin(t*54))
      pin()
      for(let i=0;i<12;i++){
        if(t<2.04+i*.08)break
        const x=sin(i*73)*15,y=60-i*10
        oval(x,y,5,5,black,'#ffe29b',1)
      }
      c.restore()
      if(shot)burst(180+sin(t*58)*21,91+76*Math.abs(sin(t*29)),11+sin(t*70)*4,t*17)
    }else{
      const u=t-2.99
      for(let j=0;j<37;j++){
        const dt=Math.min(u,1.14)
        const floor=207+sin(j*34)*18
        const vy=68+Math.abs(sin(j*63))*194
        const bounce=124-vy*dt+423*dt*dt
        const y=bounce<floor?bounce:floor-18*Math.abs(sin((bounce-floor)*.023))*(1-ease((dt-.68)/.4))
        transform(180+dt*sin(65*j)*123,y,.45+(j%5)*.17,dt*(j%2?10:-7)+j)
        path('M-10 -3 L-4 -7 L12 -2 L3 1 L6 5 L-11 3Z',j%5===0?'#dc4031':j%3?'#fff6d7':'#d48a48',black,1)
        c.restore()
      }
      burst(180,133,84*(1-ramp(2.99,.35)),t)
      const dt=sat(u/1.02)
      transform(180+26*dt,89-55*4*dt*(1-dt)+100*dt*dt,.85,dt*6.46)
      c.translate(0,46)
      turban()
      c.restore()
    }
    for(const s of [-1,1]){
      const u=ramp(1.15,.69)
      if(u>0){
        transform(180+s*(122-3*u),128+28*u,.35+.65*u,s*(1-u)*2.9)
        c.translate(-180-s*119,-156)
        fire(s)
        c.restore()
      }
    }
    c.restore()
    box(0,0,360,270,radial(180,128,212,'#00140300','#00140300','#02241b55','#00120ebe'))
    for(const x of [14,346])for(const y of [31,249]){
      line(x,y,x+(180-x)*.1,y,mint,2)
      line(x,y,x,y+(135-y)*.13,mint,2)
    }
    label('SEAL TEAM 6   ● REC',267,16,12,mint,151,mono)
    if(t<1.96) {
      label('OPERATION',180,214,12,mint,130,mono,black)
      label('PIN LADEN',180,236,32,white,225,'Impact',black)
    }
  }

  function seal(x:number,y:number,r:number) {
    transform(x,y,r/40)
    oval(0,0,40,40,dark,gold,2)
    oval(0,0,34,34,null,gold,1)
    for(let i=0;i<16;i++) {
      c.rotate(Math.PI/8)
      oval(0,29,1.2,1.2,gold)
    }
    for(const s of [-1,1]) {
      transform(0,0,1,s*.75)
      path('M-3 -12 C-8 -25 8 -25 3 -12 C-1 -5 11 9 6 20 H-6 C-11 9 1 -5 -3 -12Z',white,dark,1)
      box(-3,-10,6,3,'#d33143')
      c.restore()
    }
    oval(0,2,9,9,gold,dark)
    for(const [x,y] of [[-3,-1],[3,-1],[0,5]])oval(x,y,2,2,dark)
    c.restore()
  }

  function glove(x:number,y:number,a:number) {
    transform(x,y,1,a)
    path('M-9 7 Q-17 -2 -9 -8 Q-5 -16 0 -10 Q8 -13 9 -6 Q17 -5 11 6 Q4 14 -9 7Z',white,dark,2)
    path('M-6 -6 L-5 -1 M2 -7 L3 -2',null,'#8789ad',1.3)
    c.restore()
  }

  function podium() {
    const dab = ramp(STRIKE+.29,.20)
    const snap = sin(Math.PI*ramp(STRIKE+.37,.38))
    // Vowel peaks measured against the dry take, relative to the cut.
    let jaw=0
    for(const peak of [.26,.57,1.55,1.91,2.26,2.64,2.88,3.09,3.22,3.46,3.62,4.49]){
      jaw=Math.max(jaw,1-ease(Math.abs(t-PRESS-peak)/(peak>4?.23:.16)))
    }
    const nod = 3*sin(t*7)*jaw+snap*4
    box(0,0,360,270,vertical(0,240,'#0c1a4c','#134ca4','#071234'))
    for(let i=0;i<13;i++){
      const x=i*31-22
      box(x,0,31,270,blend(c.createLinearGradient(x,0,x+31,0),['#00102c99','#1958ae47','#03092588']))
    }
    // Mirrored league standards behind the press lectern.
    for(const s of [-1,1]){
      transform(180+s*125,0)
      c.scale(s,1)
      box(-21,-5,4,210,gold)
      path('M-15 0 L50 0 L63 230 L-34 230Z','#ac192f',dark,3)
      path('M-15 0 L-5 0 L-19 230 L-34 230Z M6 0 L16 0 L20 230 L-1 230Z M30 0 H40 L59 230 H40Z',white)
      path('M-16 0 H50 L54 115 L-23 133Z','#122653',gold,2)
      seal(13,75,28)
      path('M-7 0 H23 L13 226 H-25Z',vertical(0,225,'#21337900','#170634a9'))
      c.restore()
    }
    oval(180,101,91,82,'#123c7c',gold,4)
    oval(180,101,85,76,null,white,1)
    for(let i=-3;i<=3;i++){
      transform(180,101,1,i*.28)
      label('★',0,-65,14,gold,16,'Arial')
      c.restore()
    }
    const zoom = 1+.1*ramp(PRESS,3.75)-.15*dab+.07*snap
    transform(180,135,zoom)
    c.translate(-180,-135)
    const shoulder=180-10*dab
    path('M117 203 Q109 148 153 139 L207 139 Q254 149 243 203Z','#12224c',dark,4)
    path('M141 147 L180 191 L219 147Z',white,dark)
    path('M168 151 H192 L184 161 L189 190 H171 L176 161Z','#ea273a',dark,1.5)
    // The president is a glossy resin ball. His thumb hole doubles as a mouth.
    transform(180-24*dab,101+nod+17*dab,1,-.035*sin(5*t)+dab*.67+snap*.18)
    oval(0,0,57,57,radial(-21,-29,89,'#83f9ff','#20aafa','#1745ad','#081c59','#67bffa'),dark,3)
    c.save()
    c.clip(new Path2D('M-56 0 A56 56 0 1 1 56 0 A56 56 0 1 1 -56 0'))
    for(const s of [-1,1]) {
      transform(0,0)
      c.scale(s,1)
      path('M17 -54 Q66 -5 28 53',null,'#04164e',3)
      for(let i=0;i<=11;i++){
        const u=i/11
        const x=(1-u)**2*17+2*u*(1-u)*66+u*u*28
        const y=-54+u*107
        line(x-4,y-4,x+4,y+1,'#ff4644',2.6)
      }
      c.restore()
    }
    c.restore()
    path('M-33 -32 Q-22 -47 -4 -46',null,'#dcffff',6)
    oval(6,-45,3,2,'#dfffff')
    for(const s of [-1,1]){
      const x=s*15
      oval(x,-8,12,14,'#041331','#7ddfff',2)
      if(dab<.5){
        oval(x+1,-9,4,6,white)
        oval(x-3,-4,1.5,1.5,'#588ccd')
      }else line(x-5,-8,x+5,-8,white,2)
      line(x-9,-26-s*3,x+9,-26+s*3,dark,4.5)
    }
    oval(0,21,12+jaw*3,9+jaw*7,dark,'#65c8ff',2)
    if(jaw>0)oval(0,25+jaw*4,8,2+jaw*2,'#fe7064')
    else line(-5,21,5,21,'#bbc2e8',1.5)
    c.restore()
    // Elbows lead the snap, then the left cuff catches the face.
    for(const s of [-1,1]){
      const left=s===-1
      const arm = ramp(STRIKE+(left?.29:.32),.18)
      const ex=mix(180+s*64,left?89:258,arm)
      const ey=mix(180,left?146:106,arm)-5*snap
      const hx=mix(180+s*57,left?196:329,arm)
      const hy=mix(176,left?98:56,arm)-snap*7
      for(const [ink,width] of [[dark,27],['#294c94',21]] as const) {
        line(shoulder+s*38,158,ex,ey,ink,width)
        line(ex,ey,hx,hy,ink,width)
      }
      line(ex,ey-6,hx,hy-6,'#6283cc',3)
      line(mix(ex,hx,.79),mix(ey,hy,.79),hx,hy,white,18)
      glove(hx,hy,.3*s)
    }
    box(95,180,170,72,vertical(180,234,'#ae5a37','#572431'))
    box(88,176,184,11,dark)
    box(91,177,178,4,gold)
    seal(180,207,21)
    for(const s of [-1,1]) {
      line(180+s*49,177,180+s*43,153,dark,5)
      line(180+s*48,177,180+s*42,153,'#adb7ce',1.5)
      transform(180+s*40,150,1,-s*.52)
      oval(0,0,8,12,vertical(-9,9,'#7c9bc6','#192751',dark),dark,2)
      line(-6,2,6,2,white,1.5)
      c.restore()
    }
    c.restore()
    if(t>STRIKE) {
      for(let i=0;i<19;i++){
        const a=i*2.4
        const u=ramp(STRIKE+i%4*.034,1.12)
        const x=180+Math.cos(a)*(95+110*u)
        const y=125+sin(a)*(58+65*u)
        transform(x,y,.26+sin(u*Math.PI)*.84,a+u*4)
        path('M0 -13 L3 -3 L10 0 L3 3 L0 13 L-3 3 L-10 0 L-3 -3Z',i%2?gold:white,dark,1)
        c.restore()
      }
    }
    // News graphics stay anchored during the lens punch.
    box(287,9,62,18,'#e12739')
    label('● LIVE',318,19,13,white,56,'Arial')
    if(t<STRIKE) {
      transform(0,31*(1-ramp(PRESS,.16)))
      box(15,195,155,18,'#ce1937')
      label('BARRACK BOWLBAMA',92,205,15,white,144)
      box(15,213,330,35,white)
      box(15,248,330,4,gold)
      const words=t<PRESS+1.4?'LAST NIGHT,':t<PRESS+2.52?'SEAL TEAM SIX':'CONDUCTED A COVERT…'
      label(words,180,232,25,dark,317)
      c.restore()
    } else {
      transform(180,201+3*snap,1,-.035*dab)
      drawStrike((t-STRIKE)/.32)
      c.restore()
    }
  }
  c.save()
  if(t<PRESS)raid()
  else podium()
  c.restore()
  for(let i=0;i<270;i+=2)box(0,i,360,.6,'#040b2440')
  c.restore()
}
