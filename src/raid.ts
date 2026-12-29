/** Channel 07, in 360 × 270 broadcast coordinates. One deterministic clock for
 * the scoreboard, the motion-reduced freeze frame and offline video exports. */
export const RAID_MS = 9000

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

export function renderRaid(c:CanvasRenderingContext2D, normalized:number, w:number, h:number) {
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

  function pin() {
    // The red neck stripes stay visible below the beard.
    path('M-18 -33 C-29 -12 -7 -9 -12 9 C-16 26 -40 42 -21 77 Q0 84 21 77 C40 42 16 26 12 9 C7 -9 29 -12 18 -33Z',
      radial(-10,32,49,'#ffffdc','#cdffac','#63ae78','#285655'),black,3)
    path('M-17 19 Q0 25 17 19 L20 25 Q0 32 -20 25Z M-23 30 Q0 37 23 30 L26 37 Q0 44 -26 37Z','#e34c35',black,1)
    oval(-16,52,5,10,'#ffffd9')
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
    line(x-15*side,-50,x,y,black,3)
    line(x-14*side,-50,x,y,'#658a67',.7)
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

  function raid() {
    // Slatted pinsetter, maple lane and swinging overhead pool of light.
    const lift = ramp(2.58,.97)
    const snare = ramp(1.96,.21)
    const settle = sin(sat((t-2.16)/.48)*Math.PI*2)*5
    const y = 128-lift*276+settle
    transform(180,135,1+.14*ramp(0,1.2)-.14*ramp(1.36,.6),.012*sin(t*4))
    c.translate(-180,-135)
    box(-40,-40,440,340,vertical(0,200,black,'#375c46','#132f2a'))
    for(let i=-2;i<19;i++)box(i*24,-10,21,190,'#000f1540')
    for(const x of [40,320]) {
      box(x-29,-10,58,188,'#041b16')
      for(let j=0;j<20;j++)box(x-27,j*9,54,2,'#285044')
      label('06',x,58,38,'#70976c')
    }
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
    for(const side of [-1,1]) {
      const a = ramp(.44+(side+1)*.18,.78)
      const x=180+side*(181-75*a)
      const drop = -85+a*(231+9*side)+sin(7*t+side)*4-lift*69
      if(a>.65 && t<2.18) {
        line(x,drop,180,128+sin(t*14)*6,'#f03e35',1)
        oval(180,128+sin(t*14)*6,2,2,'#ffbc59')
      }
      oval(x,205,42,6,'#021d17b0')
      commando(x,drop,.96,-side)
    }
    transform(180,y,.89+.06*snare,.03*sin(t*5)+snare*.09*sin(t*16))
    pin()
    c.restore()
    // A spring-loaded cargo net drops over the last pin and winches it out.
    if(t>1.70) {
      transform(180,y-227*(1-ramp(1.7,.46)),1-.28*snare)
      line(0,-230,0,-96,'#000e10',5)
      line(1,-230,1,-96,mint,1)
      const bag='M0 -98 Q-77 -51 -44 84 Q0 108 44 84 Q77 -51 0 -98Z'
      c.save()
      c.clip(new Path2D(bag))
      for(let i=-6;i<=6;i++)for(const s of [-1,1]){
        line(i*27-96*s,-96,i*27+96*s,96,'#051c16c9',3)
        line(i*27-95*s,-96,i*27+97*s,96,'#d0ff9cbc',1)
      }
      c.restore()
      path(bag,null,black,5)
      path(bag,null,'#bbdb8c',2)
      box(-9,-103,18,9,black)
      c.restore()
    }
    c.restore()
    box(0,0,360,270,radial(180,128,212,'#00140300','#00140300','#02241b55','#00120ebe'))
    for(const x of [14,346])for(const y of [31,249]){
      line(x,y,x+(180-x)*.1,y,mint,2)
      line(x,y,x,y+(135-y)*.13,mint,2)
    }
    label('SEAL TEAM 6   ● REC',267,16,12,mint,151,mono)
    if(t<2.25) {
      label('OPERATION',180,214,12,mint,130,mono,black)
      label('PIN LADEN',180,236,32,white,225,'Impact',black)
    } else {
      const scale=1+.55*(1-ramp(2.25,.16))
      transform(180,207-80*ramp(2.64,.65),scale,-.095)
      box(-112,-21,224,42,black)
      box(-110,-19,220,38,mint)
      box(-107,-16,214,32,black)
      label('TARGET BAGGED',0,2,27,mint,203)
      c.restore()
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
    const dab = ramp(6.99,.20)
    const snap = sin(Math.PI*ramp(7.08,.38))
    const talk = (t>4 && t<5.66) || (t>5.96 && t<6.72)
    const jaw = talk ? .3+.7*Math.abs(sin(t*16)*sin(t*11)) : 0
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
    const zoom = 1+.1*ramp(3.65,3.1)-.15*dab+.07*snap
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
      const arm = ramp(left?6.99:7.02,.18)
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
    if(t>7.04) {
      for(let i=0;i<19;i++){
        const a=i*2.4
        const u=ramp(7.04+i%4*.034,.71)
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
    if(t<5.86) {
      transform(0,31*(1-ramp(3.65,.21)))
      box(15,195,155,18,'#ce1937')
      label('BARRACK BOWLBAMA',92,205,15,white,144)
      box(15,213,330,35,white)
      box(15,248,330,4,gold)
      label('LADIES AND GENTLEPINS,',180,232,25,dark,317)
      c.restore()
    } else {
      transform(180,222,1+.15*sin(Math.PI*ramp(5.87,.22))+.1*snap,-.055*dab)
      label('WE GOTTEM.',0,6,55,'#d3272a',315,'Impact',dark)
      label('WE GOTTEM.',0,0,55,gold,315,'Impact',dark)
      c.restore()
    }
  }
  c.save()
  if(t<3.65)raid()
  else podium()
  c.restore()
  for(let i=0;i<270;i+=2)box(0,i,360,.6,'#040b2440')
  c.restore()
}
