import {broadcastArt, sat, ease, mix, white, gold} from './broadcastArt'

// Channel 07 institutional shorts. Fourteen four-second cartoons, t runs 0..1.
// The host slams the title at t=.63 around y=213, so action lives above y=180 by then.

type Cue='clear'|'foul'|'death'|'homer'|'out'|'safe'|'split'|'dive'|'turkey'|'cleanExit'|'fielderDown'|'miss'|'whiff'
type Sound='crash'|'zap'|'splash'|'bell'|'saw'|'boom'|'ghost'|'pop'|'cash'|'bounce'|'glass'|'whoosh'

export const court=[
  {title:'UMBRELLA POLICY',cue:'out',sound:'crash'},
  {title:'HALF OFF',cue:'out',sound:'saw'},
  {title:'HUNG JURY',cue:'clear',sound:'whoosh'},
  {title:'CONCRETE ALIBI',cue:'safe',sound:'bounce'},
  {title:'TIE GAME',cue:'safe',sound:'zap'},
  {title:'ROOT CAUSE',cue:'clear',sound:'crash'},
  {title:'DEATH BENEFITS',cue:'death',sound:'ghost'},
  {title:'KICKBACK',cue:'foul',sound:'cash'},
  {title:'SPLIT CUSTODY',cue:'split',sound:'crash'},
  {title:'CONTRACT HIT',cue:'homer',sound:'glass'},
  {title:'TUNNEL VISION',cue:'whiff',sound:'boom'},
  {title:'COLD CASE',cue:'miss',sound:'pop'},
  {title:'FOWL PLAY',cue:'turkey',sound:'bell'},
  {title:'GOLDEN PARACHUTE',cue:'cleanExit',sound:'crash'},
] as const satisfies readonly {title:string;cue:Cue;sound:Sound}[]

type Ink=string|CanvasGradient
type Mood='ok'|'flat'|'happy'|'joy'|'panic'|'smug'|'sad'|'angry'|'dead'
type Hands=[number,number,number,number]
interface Look {
  a?:number; mood?:Mood; look?:number; up?:number; hands?:Hands|null; walk?:number
  sx?:number; sy?:number; legs?:boolean; suit?:string; tie?:string; tone?:string[]; front?:()=>void
}

const {sin,cos,PI,abs,floor,max,min}=Math
const ink='#0d1020'
const red='#e8392f'
const wood=['#c98a4b','#8b4f28','#4b2718']
const ivory=['#ffffff','#f8efd3','#b7a585']
const teal=['#e6fff6','#3fd9c0','#12708f','#0a2450']
const crimson=['#ffd9c4','#ee4a3c','#8f1630','#3a0a24']
const violet=['#f3dcff','#a45be0','#50249a','#1c0d4c']
const coal=['#c3cbe0','#5a6484','#272c48','#0c0f20']
const ember=['#fff2b8','#ffb12f','#cf521b','#5e1b22']

const noise=(n:number)=>{ const v=sin(n*127.1+3.7)*43758.5453; return v-floor(v) }
const span=(t:number,a:number,b:number)=>sat((t-a)/(b-a))
/** One-off jolt that starts at `at` and dies away over `len`. */
const jolt=(t:number,at:number,len:number)=>t<at?0:max(0,1-(t-at)/len)

// Tiny absolute-coordinate path reader, so renders never need a Path2D global.
const parsed=new Map<string,[string,number[]][]>()
function commands(d:string){
  let list=parsed.get(d)
  if(!list){
    list=[...d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)].map(m=>[m[1],(m[2].match(/-?[\d.]+/g)??[]).map(Number)])
    parsed.set(d,list)
  }
  return list
}

function kit(c:CanvasRenderingContext2D){
  const {transform,box,oval,line,vertical,radial,label,mono,paint}=broadcastArt(c)

  function shape(d:string,fill:Ink|null,stroke?:Ink,width=2){
    c.beginPath()
    for(const [op,n] of commands(d)){
      if(op==='M')c.moveTo(n[0],n[1])
      else if(op==='L')for(let i=0;i<n.length;i+=2)c.lineTo(n[i],n[i+1])
      else if(op==='Q')for(let i=0;i<n.length;i+=4)c.quadraticCurveTo(n[i],n[i+1],n[i+2],n[i+3])
      else if(op==='C')for(let i=0;i<n.length;i+=6)c.bezierCurveTo(n[i],n[i+1],n[i+2],n[i+3],n[i+4],n[i+5])
      else c.closePath()
    }
    paint(fill,stroke,width)
  }
  function at(x:number,y:number,s:number,a:number,draw:()=>void){
    transform(x,y,s,a)
    draw()
    c.restore()
  }
  function clip(x:number,y:number,w:number,h:number,draw:()=>void){
    c.save()
    c.beginPath()
    c.rect(x,y,w,h)
    c.clip()
    draw()
    c.restore()
  }
  function fade(alpha:number,draw:()=>void){
    if(alpha<=0)return
    c.save()
    c.globalAlpha*=sat(alpha)
    draw()
    c.restore()
  }
  function curve(x:number,y:number,qx:number,qy:number,u:number,v:number,col:Ink,w:number){
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(qx,qy,u,v)
    paint(null,col,w)
  }
  function glove(x:number,y:number,r=6){
    oval(x,y,r,r,white,ink,1.8)
    line(x-r*.35,y-r*.5,x-r*.35,y+r*.1,ink,1)
    line(x+r*.3,y-r*.5,x+r*.3,y+r*.1,ink,1)
  }
  function arm(x:number,y:number,u:number,v:number,col:string,w=5){
    const mx=(x+u)/2+(x<0?-5:5),my=(y+v)/2+7
    curve(x,y,mx,my,u,v,ink,w+3)
    curve(x,y,mx,my,u,v,col,w)
    glove(u,v)
  }
  function face(mood:Mood,look=0,up=0,skin='#e9dcb9'){
    const wide=mood==='panic'?7.4:6
    for(const s of [-1,1]){
      const x=s*7
      if(mood==='dead'){
        line(x-4,-4,x+4,4,ink,2.4); line(x+4,-4,x-4,4,ink,2.4)
        continue
      }
      if(mood==='joy')shape(`M${x-5} 2 Q${x} -8 ${x+5} 2`,null,ink,2.6)
      else {
        oval(x,0,wide*.88,wide,white,ink,1.5)
        const p=mood==='panic'?1.9:3
        oval(x+look*2.6,up*2.8+.4,p,p*1.15,ink)
        oval(x+look*2.6-.9,up*2.8-.8,.9,.9,white)
        if(mood==='flat'||mood==='smug')
          shape(`M${x-5.6} .4 Q${x-5.6} -6.6 ${x} -6.6 Q${x+5.6} -6.6 ${x+5.6} .4Z`,skin,ink,1.5)
      }
      if(mood==='angry')line(x-s*5,-4.5,x+s*6,-10.5,ink,3)
      if(mood==='sad'||mood==='panic')line(x-s*4,-12,x+s*6,-8.5,ink,2.4)
      if(mood==='smug')line(x-5,-9-(s>0?3:0),x+5,-9-(s>0?4.5:0),ink,2.4)
    }
    if(mood==='happy'||mood==='joy'){
      shape('M-7 9 Q0 23 7 9Z','#7d1230',ink,1.6)
      shape('M-5 10 L5 10 L4 12 L-4 12Z',white)
    } else if(mood==='panic'){
      oval(0,14,4.6,6,'#5b0c28',ink,1.6)
      oval(0,17,2.6,2,'#ee6a6a')
    } else if(mood==='angry'){
      shape('M-7 15 Q0 7 7 15 L6 17 L-6 17Z',white,ink,1.7)
      line(-2,12,-2,17,ink,1); line(2,12,2,17,ink,1)
    } else if(mood==='dead'){
      shape('M-6 12 Q-3 9 0 12 Q3 15 6 12',null,ink,2)
      shape('M1 13 Q2 21 6 19 Q8 16 5 12Z','#ef6f74',ink,1.3)
    } else shape(mood==='sad'?'M-5 15 Q0 9 5 15':mood==='smug'?'M-5 13 Q3 16 7 8':mood==='flat'?'M-5 12 L5 12':'M-6 10 Q0 17 6 10',null,ink,2.2)
  }

  /** Bowling pin actor. (x,y) is the ground under its shoes; about 117 units tall at s=1. */
  function pin(x:number,y:number,s:number,o:Look={}){
    transform(x,y,s,o.a??0)
    c.scale(o.sx??1,o.sy??1)
    const stride=o.walk===undefined?0:sin(o.walk)
    if(o.legs!==false)for(const k of [-1,1]){
      const lift=max(0,k*stride)*7,fx=k*9+stride*k*3
      line(k*7,-16,fx,-3-lift,ink,5)
      oval(fx+3,-2-lift,8,4,o.suit?'#1b1b28':red,ink,1.6)
    }
    c.translate(0,-14-abs(stride)*2)
    const hands=o.hands===undefined?[-33,-16,33,-16] as Hands:o.hands
    if(hands){
      const sleeve=o.suit??'#f8efd3'
      arm(-20,-40,hands[0],hands[1],sleeve)
      arm(20,-40,hands[2],hands[3],sleeve)
    }
    shape('M0 -104 C-23 -104 -21 -80 -13 -67 C-8 -57 -25 -46 -25 -28 C-25 -12 -18 -4 -14 0 L14 0 C18 -4 25 -12 25 -28 C25 -46 8 -57 13 -67 C21 -80 23 -104 0 -104Z',
      radial(-9,-62,86,...(o.tone??ivory)),ink,2.6)
    if(o.suit){
      shape('M-11 -60 C-10 -55 -25 -46 -25 -28 C-25 -12 -18 -4 -14 0 L14 0 C18 -4 25 -12 25 -28 C25 -46 10 -55 11 -60 L0 -40Z',o.suit,ink,2)
      shape('M-11 -60 L-17 -46 L0 -31 L17 -46 L11 -60 L0 -40Z','#ffffff2e',ink,1.2)
      shape('M-12 -62 L0 -56 L12 -62 L9 -52 L0 -57 L-9 -52Z',white,ink,1.6)
      if(o.tie)shape('M-3 -57 L3 -57 L2 -51 L6 -28 L0 -20 L-6 -28 L-2 -51Z',o.tie,ink,1.3)
    } else {
      shape('M-11 -63 Q0 -59 11 -63 L11 -59 Q0 -55 -11 -59Z',red)
      shape('M-13 -54 Q0 -49 13 -54 L15 -50 Q0 -45 -15 -50Z',red)
    }
    shape('M-14 -92 Q-13 -99 -5 -100',null,'#ffffffcc',3)
    at(0,-86,.98,0,()=>face(o.mood??'ok',o.look,o.up))
    o.front?.()
    c.restore()
  }

  /** Bowling ball actor. (x,y) is the center, r the radius; local space is 50 units. */
  function ball(x:number,y:number,r:number,o:Look={}){
    transform(x,y,r/50,o.a??0)
    c.scale(o.sx??1,o.sy??1)
    const tone=o.tone??teal
    if(o.legs)for(const k of [-1,1]){
      const lift=o.walk===undefined?0:max(0,k*sin(o.walk))*8
      line(k*17,40,k*19,60-lift,ink,8)
      oval(k*21+2,63-lift,13,6,'#1b1b28',ink,2)
    }
    if(o.hands){
      arm(-43,14,o.hands[0],o.hands[1],o.suit??tone[2],8)
      arm(43,14,o.hands[2],o.hands[3],o.suit??tone[2],8)
    }
    oval(0,0,50,50,radial(-18,-24,84,...tone),ink,3.4)
    if(o.suit){
      shape('M-48 13 Q0 30 48 13 Q40 50 0 50 Q-40 50 -48 13Z',o.suit,ink,2.4)
      shape('M-15 21 L0 42 L15 21 Q0 25 -15 21Z',white,ink,1.6)
      if(o.tie)shape('M-4 24 L4 24 L3 29 L7 42 L0 49 L-7 42 L-3 29Z',o.tie,ink,1.6)
    }
    for(const [hx,hy] of [[-8,-38],[8,-38],[0,-27]])oval(hx,hy,4.6,4.2,ink,'#ffffff55',1.2)
    curve(-38,-17,-32,-36,-15,-41,'#ffffffb5',5)
    at(0,-6,1.62,0,()=>face(o.mood??'ok',o.look,o.up,tone[1]))
    o.front?.()
    c.restore()
  }

  function fedora(y:number,s:number,col:string,band:string){
    at(0,y,s,0,()=>{
      shape('M-19 0 Q-20 -20 -9 -22 Q0 -17 9 -22 Q20 -20 19 0Z',col,ink,2)
      shape('M-20 -7 Q0 -2 20 -7 L20 0 Q0 5 -20 0Z',band,ink,1.2)
      oval(0,0,34,5.5,col,ink,2)
    })
  }
  function topHat(y:number,s:number,band=red){
    at(0,y,s,0,()=>{
      shape('M-17 0 L-20 -35 Q0 -40 20 -35 L17 0Z','#1c2038',ink,2)
      shape('M-18 -11 Q0 -7 18 -11 L17 0 Q0 4 -17 0Z',band)
      oval(0,0,30,5.5,'#282d4b',ink,2)
      line(-13,-31,-11,-14,'#ffffff45',3)
    })
  }
  function wig(y:number,s:number){
    at(0,y,s,0,()=>{
      for(const k of [-1,1])for(let i=0;i<4;i++)oval(k*(23-i*.7),5+i*9,8,6,'#eee9dd','#8d8778',1.5)
      shape('M-28 6 Q-28 -18 0 -19 Q28 -18 28 6 Q14 -6 0 -7 Q-14 -6 -28 6Z','#fbf7ea','#8d8778',2)
      for(let i=-2;i<3;i++)oval(i*9,-11+abs(i)*2,6,5,'#eee9dd','#aaa392',1.2)
    })
  }
  function bill(x:number,y:number,a:number,s=1){
    at(x,y,s,a,()=>{
      box(-10,-5.5,20,11,'#153f2b')
      box(-9,-4.5,18,9,'#8fdc8b')
      oval(0,0,3,3.4,'#2d7a4b')
    })
  }
  function money(u:number,n:number,x:number,w:number,top:number,bottom:number){
    for(let i=0;i<n;i++){
      const f=(noise(i)+u*(1+noise(i+40)))%1
      bill(x+noise(i+9)*w+sin(u*18+i)*9,mix(top,bottom,f),sin(u*22+i*2)*.9,.75+noise(i+3)*.4)
    }
  }
  /** Dust ring that blooms from a ground point. u runs 0..1. */
  function dust(x:number,y:number,u:number,size:number,col='#efe0bd'){
    if(u<=0||u>=1)return
    const puff=1-u*u
    fade(min(1,(1-u)*3),()=>{
      for(let i=0;i<14;i++){
        const k=i/13*2-1,reach=size*(.4+u)
        oval(x+k*reach,y-(1-k*k)*size*.45*u-3,size*(.17+.13*noise(i))*puff,size*(.14+.12*noise(i+5))*puff,col)
      }
    })
  }
  /** Splinters on ballistic arcs. */
  function chips(x:number,y:number,u:number,n:number,reach:number,inks:string[]){
    if(u<=0||u>=1)return
    for(let i=0;i<n;i++){
      const a=-PI*(.08+.84*noise(i*3)),v=reach*(.45+noise(i+17))
      const px=x+cos(a)*v*u,py=y+sin(a)*v*u*1.3+reach*1.5*u*u
      at(px,py,1,u*14*(noise(i)-.5)+i,()=>box(-5,-2,6+7*noise(i+2),4,inks[i%inks.length]))
    }
  }
  function burst(x:number,y:number,r:number,col:string,a=0){
    at(x,y,1,a,()=>{
      c.beginPath()
      for(let i=0;i<20;i++){
        const q=i%2?r*.58:r*(.88+.2*noise(i)),b=i/20*PI*2
        c.lineTo(cos(b)*q,sin(b)*q)
      }
      c.closePath()
      paint(col,ink,2.5)
    })
  }
  function star(x:number,y:number,r:number,col:string){
    shape(`M${x} ${y-r} L${x+r*.22} ${y-r*.22} L${x+r} ${y} L${x+r*.22} ${y+r*.22} L${x} ${y+r} L${x-r*.22} ${y+r*.22} L${x-r} ${y} L${x-r*.22} ${y-r*.22}Z`,col)
  }
  function shake(t:number,when:number,force:number){
    const j=jolt(t,when,.13)
    c.translate(sin(t*410)*force*j,cos(t*530)*force*j)
  }
  function flash(t:number,when:number,col='#fff7d8'){
    const j=jolt(t,when,.035)
    if(j>0)fade(j*.48,()=>box(-60,-60,480,390,col))
  }
  const back=(...inks:string[])=>box(-60,-60,480,390,vertical(0,270,...inks))
  function ground(y:number,...inks:string[]){
    box(-60,y,480,330-y,vertical(y,270,...inks))
    line(-60,y,420,y,ink,3)
  }
  /** Oak courtroom with columns; shared by the legal shorts under different paint. */
  function courtroom(top:string,bottom:string,trim:string){
    back(top,bottom)
    for(let i=0;i<6;i++){
      const x=8+i*69
      box(x-12,20,24,162,vertical(20,182,trim,bottom))
      line(x-5,28,x-5,176,'#ffffff24',4); line(x+6,28,x+6,176,'#00000030',4)
      box(x-17,14,34,9,trim)
    }
    box(-60,-60,480,72,trim)
    line(-60,13,420,13,ink,3)
  }
  function panel(x:number,y:number,w:number,h:number,n=3){
    box(x,y,w,h,vertical(y,y+h,...wood))
    c.strokeStyle=ink; c.lineWidth=3; c.strokeRect(x,y,w,h)
    box(x-5,y-7,w+10,9,'#dfa363')
    c.strokeRect(x-5,y-7,w+10,9)
    for(let i=0;i<n;i++){
      c.lineWidth=2
      c.strokeStyle='#3c1e12'
      c.strokeRect(x+7+i*(w-6)/n,y+9,(w-6)/n-8,h-18)
    }
  }
  /** Tall maple with a boardroom face, crown out of frame. Root line sits at y=0. */
  function maple(mood:Mood,look:number,glow:number){
    shape('M-46 6 C-34 -30 -38 -80 -45 -124 L45 -124 C38 -80 34 -30 46 6 Q24 -5 14 7 Q0 -4 -14 7 Q-26 -5 -46 6Z',vertical(-150,6,'#5b3421','#a9683a','#5f321d'),ink,3)
    for(let i=0;i<7;i++)curve(-33+i*11,-117,-25+i*8+sin(i*3)*8,-70,-31+i*10,-4,'#3a1c1277',2.5)
    for(const s of [-1,1])oval(s*17,-82,20,17,`rgba(255,190,60,${.3*glow})`)
    at(0,-82,2.15,0,()=>face(mood,look,.2,'#9a5c34'))
  }
  function leaf(x:number,y:number,s:number,a:number,col:string){
    at(x,y,s,a,()=>shape('M0 -14 L3 -7 L8 -10 L7 -3 L13 -2 L8 3 L9 7 L2 6 L1 13 L-1 13 L-2 6 L-9 7 L-8 3 L-13 -2 L-7 -3 L-8 -10 L-3 -7Z',col,ink,1.2))
  }
  return {c,transform,box,oval,line,vertical,radial,label,mono,paint,shape,at,clip,fade,curve,glove,arm,face,pin,ball,
    fedora,topHat,wig,bill,money,dust,chips,burst,star,shake,flash,back,ground,courtroom,panel,maple,leaf}
}
type Kit=ReturnType<typeof kit>
type Scene=(k:Kit,t:number)=>void

// 1. The policy covers the umbrella.
const umbrella:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,HIT,9)
  k.back('#4fb7e8','#bfeaf0','#ffe9b4')
  for(let i=0;i<4;i++){
    const x=((i*117+t*50)%470)-50
    for(const [dx,dy,r] of [[0,0,17],[17,-7,20],[37,1,15]])oval(x+dx,47+i%2*25+dy,r,r*.66,'#ffffffc9')
  }
  for(let i=0;i<9;i++)box(-20+i*46,112-noise(i)*46,42,90,['#7fa6b8','#91b8c4','#6d95aa'][i%3])
  k.ground(176,'#9a8d86','#4a4550')
  for(let i=0;i<7;i++)line(-20+i*70,176,-70+i*90,270,'#00000028',2)
  const drop=span(t,.385,HIT),fallen=t>=HIT
  // Shadow of something without a policy number.
  if(t>.2)oval(222,186,mix(12,76,u(.2,HIT)),mix(3,11,u(.2,HIT)),'#0a0c1c88')
  // Booth
  box(8,34,132,20,'#a92c2c'); box(8,34,132,4,'#e9685c')
  k.label('BIG MAPLE INSURANCE',74,45,12,white,122)
  for(const x of [13,135])box(x-3,54,6,124,'#7b4527')
  const give=u(.09,.22),flat=fallen?1:0
  const landed=u(HIT+.02,.6)
  const clear=u(.46,.52)
  if(!flat){
    const dread=t>.31
    pin(222,180,.98,{mood:dread?'panic':give>.8?'happy':'ok',look:dread?0:-.8,up:dread?-1:0,
      hands:[-32,-16,give>.6?25:33,give>.6?-72:-16],a:dread?sin(t*190)*.025:0})
  }
  // Agent slides out of the blast radius before the shadow finishes.
  const sneak=u(.3,.4)
  ball(mix(92,68,sneak),134,34,{tone:crimson,legs:true,walk:sneak>0&&sneak<1?t*120:undefined,suit:'#2d3560',tie:gold,
    mood:t<.3?'happy':t<HIT?'smug':'joy',look:.9,hands:[-62,20,give>.05&&give<.95&&t<.3?74:62,t>.62?-28:12],
    front:()=>k.fedora(-41,1,'#3a4270',gold)})
  const parasol=(x:number,y:number,a:number,s:number)=>at(x,y,s,a,()=>{
    line(0,0,0,42,ink,4); line(0,0,0,41,'#e7c890',2)
    for(let i=0;i<6;i++)shape(`M0 -13 Q${-28+i*9} -9 ${-30+i*10} 6 Q${-25+i*10} 1 ${-20+i*10} 6 Q${-18+i*9} -8 0 -13Z`,['#ff5e8a','#fff0b0'][i%2],ink,1.4)
    oval(0,-14,2.4,2.4,gold,ink,1)
  })
  if(!fallen)parasol(mix(129,247,give),mix(120,69,give)-sin(give*PI)*22,sin(t*18)*.08,1)
  const y=fallen?124:mix(-90,124,drop*drop)
  if(drop>0||fallen){
    if(!fallen)for(let i=0;i<5;i++)line(182+i*20,y-70,182+i*20,y-125,'#ffffffaa',3)
    oval(222,y,54,54,k.radial(204,y-23,92,...violet),ink,4)
    for(const [x,h] of [[210,-29],[230,-32],[222,-15]])oval(x,y+h,6,5,ink,'#ffffff55',1.5)
    k.curve(181,y-18,188,y-40,206,y-45,'#ffffffaa',6)
    k.label('16 LB',222,y+16,21,'#ffffffcc',80)
  }
  if(fallen){
    // The insured, itemised.
    oval(222,181,82,6,'#f8efd3',ink,2.5)
    oval(222,180,52,3,red)
    k.arm(150,177,139,mix(177,154,u(.56,.62))+sin(t*60)*3,'#f8efd3',5)
    k.dust(222,178,span(t,HIT,.62),92)
    k.chips(222,172,span(t,HIT,.66),18,120,['#fff4d4','#e6d6ab',red])
    parasol(222+sin(t*26)*22*(1-landed),mix(-60,31,landed),sin(t*26)*.45*(1-landed)+.06*sin(t*15),1.1)
    // Claim result, in pictures only.
    if(clear>0)at(68,77,mix(.2,1,clear),-.08,()=>{
      box(-26,-20,53,44,ink); box(-24,-18,49,40,white)
      shape('M-19 -5 Q-10 -16 -1 -5Z','#ff5e8a',ink,1); line(-10,-5,-10,3,ink,1.5)
      line(7,-8,11,-3,'#24a254',4); line(11,-3,20,-14,'#24a254',4)
      pin(-10,20,.15,{hands:null,legs:false})
      line(8,7,18,17,red,4); line(18,7,8,17,red,4)
    })
    const next=u(.55,.62)
    pin(mix(400,326,next),181,.66,{mood:'panic',look:-1,walk:next<1?t*110:undefined,hands:[-15,-76,15,-76]})
  }
  k.flash(t,HIT)
}

// 2. Counsel negotiates the sentence down. All of him goes down with it.
const halfOff:Scene=(k,t)=>{
  const {c,box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,CUT=-41
  k.shake(t,HIT,6)
  k.courtroom('#5a2444','#9c4a4c','#3a1734')
  k.ground(178,'#5c2c32','#26111f')
  // Bench
  ball(275,88,33,{tone:coal,mood:t<.25?'angry':t<.6?'flat':'smug',look:-.8,up:.3,suit:'#15172b',
    hands:[-60,t<.18?mix(-35,20,abs(sin(t*46))):16,60,18],front:()=>k.wig(-34,1.25)})
  k.panel(214,122,124,62,3)
  // The sentence, plus one aggressive discount
  const mark=u(.24,.29)
  at(163,56+sin(t*9)*1.5,1,sin(t*9)*.02,()=>{
    line(-28,-70,-28,-20,ink,2); line(28,-70,28,-20,ink,2)
    box(-47,-22,94,43,ink); box(-44,-19,88,37,'#fff0c4')
    k.label('SENTENCE',0,-10,10,'#74352c',80,k.mono)
    k.label('LIFE',0,7,24,ink,80)
    if(mark>0){
      line(-32,7,mix(-32,32,mark),5,red,4)
      at(40,-17,mix(3,1,mark),.2,()=>{ k.burst(0,0,22,gold); k.label('-50%',0,1,14,'#a01420',38) })
    }
  })
  const chopped=t>=HIT,slide=u(HIT+.03,.55)
  const x=103,y=181,s=1.02
  const cheer=t>.29&&t<.4
  const hop=chopped?abs(sin((t-.55)*30))*9*u(.55,.6):0
  const mood:Mood=t<.27?'sad':t<.41?'joy':t<HIT+.05?'panic':t<.6?'flat':'smug'
  const slab=(part:number)=>pin(0,0,1,{mood,look:chopped?.7:.4,up:chopped&&t<.6?1:0,
    hands:part>0?null:cheer?[-28,-82-sin(t*90)*5,28,-82+sin(t*90)*5]:chopped?[-33,-62,34,-66]:[-13,-28,13,-28],
    walk:part>0&&t>.56?t*85:undefined})
  if(!chopped)at(x,y,s,0,()=>slab(0))
  else {
    // Lower half goes about its own rehabilitation.
    const run=t>.58?sin((t-.58)*17)*16:0
    at(x-4*slide+run,y,s,0,()=>{
      k.clip(-60,CUT-1,120,80,()=>slab(1))
      oval(0,CUT,23,6,'#e6bd7b',ink,2.2); oval(0,CUT,14,3.4,null,'#a9743c',1.6); oval(0,CUT,6,1.4,null,'#a9743c',1.4)
    })
    at(x+63*slide,y+mix(0,-CUT,slide*slide)*s-hop,s,sin(slide*PI)*.38,()=>k.clip(-70,-135,140,135+CUT,()=>slab(0)))
  }
  // Pendulum of justice
  const swing=t<.38?-1:t<.52?mix(-1,1,span(t,.38,.52)):1
  if(t>.36&&t<.6){
    const a=swing*1.25
    at(x,-85,1,-a,()=>{
      line(0,0,0,205,ink,8); line(0,0,0,205,'#96a4bd',4)
      shape('M-47 203 Q0 258 47 203 Q0 224 -47 203Z',k.vertical(200,240,'#73839c','#f8ffff'),ink,3)
    })
    if(abs(swing)<.8)k.curve(x-95,118,x,170,x+95,118,'#ffffff99',5)
  }
  k.chips(x,138,span(t,HIT,.62),14,75,['#e6bd7b','#fff4d4','#b77c42'])
  // Counsel bills for the whole hour.
  const lawyer=u(.18,.26)
  ball(mix(-50,33,lawyer),144,25,{tone:ember,suit:'#283a6b',tie:red,legs:true,walk:lawyer<1&&t>.18?t*90:undefined,
    mood:t<HIT?'smug':'joy',look:.9,hands:[-58,22,62,t>.6?-34:4]})
  if(t>.6)at(68,117,.95,-.1,()=>{ box(-15,-15,30,30,ink); box(-13,-13,26,26,white); k.label('BILL',0,-5,9,ink,24); k.label('$$$',0,6,11,red,24) })
  if(t>.62)for(let i=0;i<8;i++){
    const f=(noise(i)+t*2.6)%1
    c.fillStyle=['#ffce42','#beff91','#ff7aa0'][i%3]
    c.fillRect(65+noise(i+7)*110,20+f*150,4,6)
  }
  k.flash(t,HIT)
}

// 3. The pinsetter has reached a verdict.
const hungJury:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,HIT,6)
  k.courtroom('#1d5a62','#5da08a','#0f3543')
  k.ground(184,'#6d4630','#2b1a1d')
  const grab=ease(span(t,.36,HIT)),lift=u(.5,.6)
  const rig=mix(-90,54,grab)
  const rise=19*lift+sin(t*16)*2*lift
  // Judge at stage right of nobody in particular
  ball(43,112,29,{tone:coal,suit:'#15172b',mood:t<.38?'flat':t<.6?'panic':'flat',look:.9,up:t>.4?-.7:0,
    hands:[-58,20,56,t<.2||t>.6?20-(t<.14||t>.64?abs(sin(t*46))*29:0):20],front:()=>k.wig(-34,1.25)})
  k.panel(5,140,78,50,2)
  const bang=t<.14||t>.64?abs(sin(t*46)):0
  if(t<.2||t>.6)at(76,124-bang*17,1,-.2-bang*.5,()=>{ line(0,0,23,0,ink,7); line(0,0,23,0,'#a66b38',4); box(18,-12,14,24,ink); box(20,-10,10,20,'#8b4f28') })
  const moods:Mood[]=['flat','angry','ok','sad','smug']
  const hang=(i:number,x:number,base:number,s:number)=>{
    const caught=t>=HIT,pull=caught?lift:0
    const kick=pull*sin(t*46+i*1.7),gripe=t<.36?abs(sin(t*26+i*2.1))*5:0
    at(x,base-rise-gripe-112*s,1,pull*sin(t*11+i*.8)*.13,()=>{
      pin(0,112*s,s,{mood:caught?(i%3===0?'angry':'panic'):moods[i%5],look:t<.36?sin(t*19+i*2):i%2?-.7:.7,up:!caught&&t>.38?-1:0,
        walk:pull>.1?t*62+i:undefined,
        hands:pull>.2?[-36,-48+kick*16,36,-48-kick*16]:[-30,-18,30,-18]})
    })
  }
  const front=[138,188,238,288,338],rear=[113,163,213,263,313]
  rear.forEach((x,i)=>hang(i+5,x,161,.58))
  front.forEach((x,i)=>hang(i,x,187,.72))
  // Machine: clamps by the head, professionally.
  if(grab>0){
    const y=rig-rise
    for(const x of [165,295]){ box(x-8,-60,16,y+20,'#68748f'); box(x-4,-60,4,y+20,'#b8c4d8') }
    box(92,y-31,272,28,k.vertical(y-31,y-3,'#ffdb63','#d8841f'))
    k.c.strokeStyle=ink; k.c.lineWidth=3; k.c.strokeRect(92,y-31,272,28)
    for(let i=0;i<14;i++)shape(`M${98+i*19} ${y-10} L${107+i*19} ${y-10} L${103+i*19} ${y-4} L${98+i*19} ${y-4}Z`,ink)
    k.label('AUTO-JUSTICE 3000',222,y-20,13,ink,150)
    for(const [list,s,rod] of [[rear,.8,25],[front,1,31]] as const)for(const x of list){
      const close=t<HIT?6:0
      const g=y+rod*u(.41,HIT)
      line(x,y-3,x,g+8,ink,7); line(x,y-3,x,g+6,'#8d9ab3',3)
      for(const q of [-1,1])shape(`M${x} ${g+3} L${x+q*(14*s+close)} ${g+10} L${x+q*(12*s+close*.5)} ${g+26*s} L${x+q*(9*s+close)} ${g+14}Z`,'#c9d3e6',ink,1.6)
    }
    oval(341,y-17,5,5,sin(t*50)>0?red:'#5c0f16',ink,1.5)
  }
  // Box front stays put; so does the coffee.
  k.panel(92,mix(163,189,u(.52,.6)),272,48,6)
  // Ballots: a perfect tie in perpetuity
  const vote=t<.5?u(.04,.1)*(1-u(.36,.4)):u(.56,.62)
  if(vote>0)for(const [i,x,txt,col] of [[0,163,'YES','#1f9d58'],[4,313,'NO',red]] as const)
    at(x,(t<.5?146:132)+sin(t*44+i)*7,vote,sin(t*40+i)*.2,()=>{
      line(0,0,0,24,'#6b3a20',4); oval(0,0,15,13,col,ink,2); k.label(txt,0,1,13,white,26)
    })
  if(t>HIT&&t<.55)for(const x of front)k.star(x+12,rig+48,9*(1-span(t,HIT,.55)),white)
}

// 4. Cement shoes: excellent lateral stability.
const concrete:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,HIT,8)
  k.back('#0d1442','#38316f','#b25a77')
  oval(275,52,27,27,'#fff3c4'); oval(266,46,5,4,'#e3d3a0'); oval(283,60,7,5,'#e3d3a0')
  for(let i=0;i<22;i++)k.star(noise(i)*350,28+noise(i+30)*70,1.5+noise(i+8)*2+sin(t*20+i),'#ffffffaa')
  for(let i=0;i<8;i++)box(i*48-9,128-noise(i+3)*36,40,70,'#1b1d47')
  for(let i=0;i<20;i++)if(noise(i)>.3)box(3+noise(i+2)*340,116+noise(i+6)*28,3,4,'#ffd66a')
  // Harbor
  box(-60,156,480,200,k.vertical(156,270,'#2b5d8d','#0a1a3d'))
  for(let i=0;i<16;i++){
    const x=((i*53+t*55)%420)-30
    line(x,164+i%6*17,x+22,164+i%6*17,'#8fc8e27a',2)
  }
  // Pier
  for(const x of [20,120,220])box(x,180,15,110,'#3a2230')
  box(-60,176,325,13,k.vertical(176,189,'#b97a4a','#6b3c2c'))
  line(-60,176,265,176,ink,3); line(265,176,265,189,ink,3); line(-60,189,265,189,ink,3)
  for(let i=0;i<8;i++)line(i*38-14,177,i*38-14,188,'#3f2321',2)
  const pour=u(.07,.23),set=t>.25
  const wobble=jolt(t,HIT,.22)*sin((t-HIT)*120)*.16
  // Mixer
  const mixer=u(.24,.33)
  at(159,mix(92,-60,mixer),1,0,()=>{
    if(t<.24&&t>.04)shape(`M22 6 Q34 8 34 30 L30 ${mix(20,82,sat(pour*3))} L41 ${mix(20,82,sat(pour*3))} L42 26 Q41 0 24 -4Z`,'#a8adb5',ink,1.8)
    at(0,0,1,-.25,()=>{
      shape('M-28 -17 L6 -26 L29 -10 L29 8 L6 24 L-28 15Z','#ffb12f',ink,3)
      for(let i=0;i<3;i++){ const q=((t*7+i/3)%1)*44-24; line(q,-19,q+8,18,'#9c5b14',4) }
    })
  })
  const caught=t>=HIT
  pin(222,mix(178,161,pour),.96,{a:wobble,mood:t<.36?'sad':t<HIT+.07?'panic':t<.58?'ok':'smug',look:t<HIT?-.9:t<.62?.8:0,
    up:caught&&t<.52?-1:0,hands:caught&&t>.56?[-30,-27,24,-58]:t>.35&&!caught?[-14,-73,14,-73]:[-15,-28,15,-28]})
  shape(`M192 178 L${mix(196,197,pour)} ${mix(174,143,pour)} Q222 ${mix(170,137,pour)} 247 ${mix(174,143,pour)} L252 178Z`,k.vertical(140,178,'#ced2d6','#7e858f'),ink,3)
  if(pour>.8){ oval(210,161,2.5,2,'#6d737c'); oval(233,168,3,2,'#6d737c'); line(203,150,211,157,'#f3f4f5',2) }
  if(caught){
    const crack=u(HIT,.5)
    shape('M197 152 L204 156 L201 162',null,`rgba(50,54,64,${crack})`,2)
  }
  // The Don winds up, arrives, and leaves by water.
  const wind=u(.25,.36),dash=span(t,.375,HIT),fly=span(t,HIT,.575)
  let x=mix(82,43,wind),y=141
  if(dash>0)x=mix(43,164,dash*dash)
  if(caught){ x=mix(164,315,fly); y=141-sin(fly*PI)*112+fly*48 }
  if(t<.575){
    if(dash>0&&!caught)for(let i=0;i<4;i++)line(x-44-i*7,118+i*13,x-75-i*10,118+i*13,'#ffffffaa',3)
    ball(x,y,33,{tone:crimson,a:caught?fly*9:dash*.3,mood:caught?'dead':t<.24?'smug':'angry',look:.9,suit:'#21243d',tie:white,
      hands:caught?null:[-60,18,60,t<.24?-2:22],sx:caught&&fly<.12?.72:1,
      front:()=>{ if(!caught)k.fedora(-39,1.15,'#262a48',red); if(!caught){ line(18,18,39,13,ink,7); line(18,18,38,13,'#8b4a26',4); oval(39,13,3,3,'#ff8b3d') } }})
  }
  // Two associates who saw nothing
  if(t<.3||t>.5){
    const peek=t<.3?1-u(.2,.3):u(.52,.6)
    pin(18,178,.62,{suit:'#30365c',tie:red,mood:t>.5?'panic':'flat',look:.9,front:()=>k.fedora(-100,.62,'#20243f',red),a:-.25*(1-peek)})
  }
  const wet=span(t,.57,.69)
  if(wet>0&&wet<1)for(let i=0;i<18;i++){
    const a=-PI*(.15+.7*noise(i)),v=60+noise(i+4)*85
    oval(315+cos(a)*v*wet,181+sin(a)*v*wet*1.5+wet*wet*150,mix(6,2,wet),mix(8,3,wet),'#c8f2ff',"#4c8dbb",1.2)
  }
  if(t>.57){
    for(let i=0;i<3;i++){ const f=(t*3+i/3)%1; k.fade(1-f,()=>oval(315,185,10+f*38,2+f*7,null,'#d9f6ff',2)) }
    at(315,mix(205,181,u(.6,.67))+sin(t*24)*2,1,sin(t*20)*.12,()=>k.fedora(0,1,'#262a48',red))
    for(let i=0;i<4;i++){ const f=(t*4+i*.27)%1; k.fade(1-f,()=>oval(304+i*7,178-f*31,3+f*3,3+f*3,null,white,1.5)) }
  }
  if(t>=HIT&&t<.54){ k.burst(190,128,34*(1-span(t,HIT,.54)),gold,t*9); k.dust(195,176,span(t,HIT,.54),45,'#d9dbe0') }
  k.flash(t,HIT)
}

// 5. Evidence and executive destroyed in one pass.
const tieGame:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball,curve}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  const sucked=span(t,HIT,.52)
  k.shake(t,HIT,5)
  k.back('#26406a','#597da1')
  for(let i=0;i<12;i++)line(i*34-10,0,i*34-10,178,'#ffffff12',12)
  // Window with visitors arriving
  box(207,28,135,74,ink); box(211,32,127,66,'#0a1230')
  const police=.5+.5*sin(t*27)
  k.clip(211,32,127,66,()=>{
  k.fade(.75*police,()=>oval(243,99,65,48,k.radial(243,99,62,'#ff3a3a','#ff3a3a00')))
  k.fade(.75*(1-police),()=>oval(307,99,65,48,k.radial(307,99,62,'#3f7dff','#3f7dff00')))
  for(let i=0;i<5;i++)box(211+i*27,78-noise(i+2)*24,23,50,'#060a1d')
  })
  for(let i=0;i<9;i++)line(211,36+i*7,338,36+i*7,'#c9d8e866',2)
  box(16,34,68,44,ink); box(19,37,62,38,'#f6e4b2')
  k.label('LEAGUE ETHICS',50,47,10,ink,56); k.label('0 DAYS',50,62,17,red,56)
  k.ground(179,'#4a3b55','#1c1830')
  // Ledger mountain
  for(let i=0;i<6;i++){ box(20+sin(i*5)*4,166-i*11,49,11,ink); box(21.5+sin(i*5)*4,167.5-i*11,46,8,['#c94a3f','#3f8f82','#d9a441'][i%3]) }
  k.label('REAL BOOKS',44,173,8,white,42)
  const sx=196,buzz=t>.1&&t<.62?sin(t*330)*(t>=HIT&&t<.56?3:1):0
  const mood:Mood=t<.27?'smug':t<.36?'flat':'panic'
  const pull=u(.3,HIT)
  if(t<.52){
    const feed=(t*7)%1
    if(t<.32)at(mix(134,sx,feed),mix(98,112,feed)-sin(feed*PI)*24,1,feed*1.2,()=>{ box(-11,-14,22,28,ink); box(-10,-13,20,26,white); for(let i=0;i<4;i++)line(-6,-8+i*5,6,-8+i*5,'#8c98ab',1.3) })
    const lean=mix(0,.33,pull)
    at(mix(125,sx-4,ease(sucked)),mix(182,117,ease(sucked)),1,mix(lean,PI*.82,sucked),()=>{
      pin(0,0,mix(1.02,.72,sucked),{mood,look:.9,up:pull>.1?.8:0,suit:'#242a52',sx:mix(1,.36,sucked),sy:mix(1,1.25,sucked),
        hands:t<.32?[-32,-18,mix(20,44,feed),-60]:[-30,-79+sin(t*170)*7,34,-81-sin(t*170)*7]})
    })
    if(sucked<=0){
      // The tie: always a long man's downfall.
      const nx=125+sin(lean)*68,ny=182-cos(lean)*74
      const dangle=u(.18,.3)
      curve(nx,ny,mix(nx+4,172,dangle),mix(135,140-pull*32,dangle),mix(nx+8,sx,dangle),mix(158,115,dangle),ink,12)
      curve(nx,ny,mix(nx+4,172,dangle),mix(135,140-pull*32,dangle),mix(nx+8,sx,dangle),mix(158,115,dangle),red,8)
    }
  }
  // Shredder
  at(sx+buzz,0,1,0,()=>{
    for(let i=0;i<5;i++){
      const out=t<.12?0:1
      if(out&&t<.62)line(-22+i*11,136,-22+i*11+sin(t*130+i)*4,150+noise(i)*7,'#f4f0e2',4)
    }
    box(-39,108,78,34,ink); box(-36,111,72,28,k.vertical(111,139,'#8f9db5','#465067'))
    box(-29,107,58,6,'#05070e')
    for(let i=0;i<9;i++)shape(`M${-27+i*6} 108 L${-24+i*6} 113 L${-21+i*6} 108Z`,'#d8e2f2')
    k.label('OOPS-O-MATIC',0,125,11,gold,58)
    oval(29,133,3,3,t<HIT?'#59f28a':red)
    shape('M-31 142 L31 142 L35 183 L-35 183Z','#28304799',ink,3)
  })
  // What the auditors will find
  const heap=u(.5,.6)
  if(heap>0){
    const cx=sx+3,wig=sin(t*23)
    for(let i=0;i<34;i++){
      const a=noise(i)*2-1,tall=mix(4,(1-a*a)*43+16*noise(i+3),heap)
      const px=cx+a*52+wig*2
      curve(px,184,px+sin(i*4+t*17)*9,180-tall*.6,px+sin(i*7)*13+wig*3,181-tall,ink,6)
      curve(px,184,px+sin(i*4+t*17)*9,180-tall*.6,px+sin(i*7)*13+wig*3,181-tall,['#fff8e2','#242a52','#f2e6c6',red,'#fff8e2'][i%5],4)
    }
    oval(cx+wig*2,155,25*heap,20*heap,'#fff8e2',ink,2.4)
    at(cx+wig*2,151,1.35*heap,wig*.05,()=>k.face(t>.66&&t<.77?'joy':'flat',.9,-.1))
    curve(cx+38,163,cx+58,150,cx+57,132+sin(t*34)*4,ink,8); curve(cx+38,163,cx+58,150,cx+57,132+sin(t*34)*4,'#fff8e2',5)
    k.glove(cx+57,130+sin(t*34)*4,7)
  }
  if(t>.52)at(sx,mix(103,95,u(.52,.56)),1,0,()=>{
    // Necktie: not a scratch.
    const up=u(.52,.6)
    shape('M-7 9 L7 9 L4 -4 L10 -34 L0 -47 L-10 -34 L-4 -4Z',red,ink,2)
    for(let i=0;i<4;i++)line(-6,-6-i*9,6,-11-i*9,gold,2.4)
    k.star(13,-35,8*up*(.6+.4*sin(t*35)),white)
  })
  const cop=u(.55,.63)
  if(cop>0)ball(mix(405,308,cop),143,31,{tone:teal,legs:true,walk:cop<1?t*110:undefined,suit:'#17275c',mood:'flat',look:-1,
    hands:[-61,t>.66?-10:16,60,19],front:()=>{
      shape('M-31 -33 Q-34 -54 0 -57 Q34 -54 31 -33 Q0 -41 -31 -33Z','#17275c',ink,3); shape('M-33 -34 Q0 -45 33 -34 Q17 -25 0 -26 Q-17 -25 -33 -34Z',ink); k.star(0,-46,9,gold)
    }})
  if(t>.64)for(let i=0;i<6;i++){ const f=(noise(i)+t*2)%1; box(110+noise(i+4)*170+sin(t*18+i)*8,30+f*140,3,13,'#fff8e2aa') }
  k.flash(t,HIT,'#ffe2cf')
}

// 6. Follow the string far enough and it follows you.
const rootCause:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,curve}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,HIT,8)
  const fall=ease(span(t,HIT,.53))
  // Behind the board: the boardroom
  k.back('#3b0f16','#9c2f1d','#f08a32')
  k.fade(.5+.12*sin(t*14),()=>oval(205,82,180,125,k.radial(205,82,170,'#ffd768','#ff8a2c00')))
  if(t>HIT){
    const grow=u(HIT,.56)
    at(205,176,mix(.85,1.06,grow),sin(t*9)*.012,()=>{
      k.maple(t<.58?'angry':'smug',mix(-.2,.7,u(.58,.64)),.7+.3*sin(t*22))
      k.topHat(-119,1.7,gold)
      line(20,-52,43,-56,ink,8); line(20,-52,42,-56,'#8b4a26',5); oval(44,-56,4,4,'#ff8b3d')
    })
    for(let i=0;i<5;i++){ const f=(t*2+i/5)%1; k.fade(.6*(1-f),()=>oval(253+sin(f*8+i)*8,112-f*75,5+f*10,4+f*8,'#ead9d2')) }
    for(const s of [-1,1])for(let i=0;i<8;i++)k.leaf(205+s*(68+noise(i+20)*88),24+noise(i+s*5+40)*64+sin(t*12+i)*3,.9+noise(i)*.6,i+sin(t*8+i)*.2,['#ff5c30','#ffb02e','#d7331f'][i%3])
  }
  k.ground(178,'#3f2630','#150f1d')
  // The evidence wall
  const notes:[number,number][]=[[145,49],[202,40],[261,51],[318,44],[132,99],[318,101],[152,145],[218,151],[290,147]]
  if(fall<1)at(222,178,1,0,()=>{
    k.c.transform(1,0,fall*.35,1-fall*.94,0,0)
    k.c.translate(-222,-178)
    box(105,19,241,155,ink); box(110,24,231,145,'#c78d55')
    for(let i=0;i<60;i++)oval(112+noise(i)*226,26+noise(i+80)*140,1.4,1,'#8c5530')
    const strung=span(t,.04,.36)*notes.length
    notes.forEach(([x,y],i)=>{
      at(x,y,1,sin(i*7)*.14,()=>{
        box(-16,-13,33,28,'#00000055'); box(-17,-15,33,28,i%3===1?'#ffe976':white)
        if(i%3===0)pin(0,11,.19,{hands:null,legs:false,mood:'flat'})
        else if(i%3===1)k.label('?',0,0,20,ink)
        else { for(let j=0;j<4;j++)line(-11,-8+j*5,j===3?1:11,-8+j*5,'#5d6474',1.6) }
      })
      const q=sat(strung-i)
      if(q>0){ line(x,y-10,mix(x,226,q),mix(y-10,96,q),'#5e0d16',4); line(x,y-10,mix(x,226,q),mix(y-10,96,q),red,2.3); oval(x,y-10,3,3,red,ink,1) }
    })
    const reveal=u(.27,.35)
    if(reveal>0){ oval(226,96,28*reveal,28*reveal,white,red,4); k.leaf(226,96,1.7*reveal,sin(t*20)*.05,'#d7331f') }
  })
  if(t>HIT){
    // Roots arrive for a brief meeting
    const reach=u(.47,.55)
    for(const [i,y,to] of [[0,183,52],[1,195,92],[2,190,338]] as const){
      const x=mix(205,to,reach)
      curve(205,177,(205+x)/2,y+15,x,y-4+sin(t*20+i)*2,ink,15); curve(205,177,(205+x)/2,y+15,x,y-4+sin(t*20+i)*2,'#8a4f2b',10)
    }
  }
  const foil=()=>{ shape('M-20 -91 Q-17 -112 1 -132 Q15 -111 21 -91 Q0 -100 -20 -91Z',k.vertical(-132,-90,'#ffffff','#8c9bb4','#dbe5f2'),ink,2); line(-5,-116,-12,-97,'#66738b',1.5); line(3,-121,9,-98,'#66738b',1.5) }
  const lift=u(.55,.61)
  if(lift>0){
    // Filed under: closed.
    at(66,42,1,sin(t*13)*.05,()=>{
      box(-35,-4,71,132,'#00000066'); box(-38,-8,71,132,ink); box(-35,-5,65,126,white)
      box(-31,-1,57,110,'#bcd5cf')
      pin(-3,113-(1-lift)*20,.78,{mood:'dead',hands:[-28,-10+sin(t*30)*3,28,-10-sin(t*30)*3],front:foil})
      oval(-3,8,9,9,red,ink,2.2); oval(-6,5,3,2.5,'#ffb0a6')
    })
    line(65,50,mix(65,157,lift),mix(50,91,lift),'#5e0d16',4); line(65,50,mix(65,157,lift),mix(50,91,lift),red,2.4)
  } else {
    const yank=u(.37,.43)
    const seized=u(.5,.55)
    const x=mix(68,75,yank)-seized*15
    pin(x,181-seized*24,1.03,{a:-yank*.12*(1-seized)+seized*sin(t*90)*.1,mood:t<.28?'angry':t<HIT?'happy':'panic',look:.95,up:-.2,walk:t<.3?t*30:undefined,
      hands:t<.34?[-32,-16,38,-60+sin(t*50)*12]:t<HIT+.02?[-6,-52,mix(38,22,yank),-60]:[-20,-87,20,-87],front:foil})
    if(t>.33&&t<HIT)line(x+mix(40,24,yank),104,226,96,red,2.8)
    if(seized>0){ curve(x-30,178,x+4,120,x+30,142,ink,14); curve(x-30,178,x+4,120,x+30,142,'#8a4f2b',9) }
  }
  k.dust(222,178,span(t,.5,.64),120,'#d9b48c')
  k.chips(222,120,span(t,HIT,.66),24,140,[white,'#ffe976','#c78d55'])
}

// 7. The beneficiary and the benefit disagree.
const benefits:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,HIT,6)
  k.back('#1c2946','#55688a','#93a1ac')
  oval(300,45,21,21,'#d9e2dc'); oval(292,40,20,20,'#3a4a6a')
  shape('M20 178 L26 92 L8 62 M26 104 L48 74 L45 54 M48 74 L66 66 M28 120 L6 98',null,'#141a30',7)
  for(let i=0;i<7;i++){ const x=18+i*57; shape(`M${x-11} 176 L${x-11} 152 Q${x} 137 ${x+11} 152 L${x+11} 176Z`,'#6c7b92','#2b3652',2) }
  k.ground(174,'#3f6b4b','#152a29')
  const rich=t>.27
  // Rain, until the money clears
  k.fade(1-u(.24,.31),()=>{ for(let i=0;i<46;i++){ const f=(noise(i)+t*7)%1; line(noise(i+50)*380,f*280-10,noise(i+50)*380-5,f*280+6,'#cfe2f877',1.5) } })
  if(rich)k.fade(u(.27,.33)*.38,()=>{ for(let i=0;i<9;i++)at(190,-20,1,-.9+i*.225+sin(t*3)*.05,()=>shape('M0 0 L-13 340 L13 340Z','#ffe58a')) })
  // Plot
  shape('M176 173 L176 98 Q214 58 252 98 L252 173Z',k.vertical(76,173,'#c3cbd6','#737f93'),ink,3.5)
  shape('M183 169 L183 102 Q214 70 245 102 L245 169',null,'#ffffff4d',2)
  k.label('HERE LIES',214,103,12,'#2e384d',54); k.label('SPARE',214,121,20,'#2e384d',58); k.label('DIED OWING',214,139,9,'#2e384d',54)
  oval(214,183,58,11,'#5a3a2a',ink,2.5); oval(207,180,36,5,'#7a5038')
  const come=u(.08,.24)
  const out=u(HIT-.005,.49),tug=t>.53?sin(t*42)*7:0
  const gone=u(.5,.56)
  // Agent from Big Maple Life
  ball(mix(395,311,come),138,31,{tone:crimson,suit:'#1d2440',tie:gold,legs:true,walk:come<1?t*80:undefined,
    mood:t<.24?'sad':t<HIT?'happy':t<.56?'panic':'flat',look:-1,hands:[-59,t<.3?6:20,t>.62?38:59,t>.62?mix(4,-6,abs(sin(t*25))):20],front:()=>{
      k.topHat(-40,1.05,'#39415f')
      if(t>.61){ shape('M26 6 L50 6 L46 34 L30 34Z',white,ink,2); line(33,8,34,33,red,3); line(42,8,41,33,red,3); for(let i=0;i<5;i++)oval(28+i*5,5-(i%2)*4,5,4,'#fff2b6','#a9843b',1) }
    }})
  // Widow, briefly
  const lean=t>.53?-.27+tug*.012:0
  const wx=mix(98,107,gone)+tug*.5
  pin(wx,181,1,{a:lean,mood:t<.2?'sad':t<HIT+.02?'joy':t<.56?'panic':'angry',look:.9,suit:'#241c38',
    hands:t<.24?[-14,-60,12,-62]:t<HIT?[-31,-88+sin(t*90)*5,38,-64]:[29,-42,38,-52],front:()=>{
      if(!rich){
        shape('M-26 -74 Q-31 -112 0 -115 Q31 -112 26 -74 Q0 -62 -26 -74Z','#12101fa6','#12101f',1.5)
        for(let i=-2;i<3;i++)line(i*9,-112,i*11,-70,'#0c0a1688',1)
        oval(0,-104,24,6,'#171427',ink,2)
        if(t>.05){ const f=(t*9)%1; oval(-11,-78+f*28,2.4,3.6,'#8fd8ff') }
      } else {
        shape('M-18 -92 L18 -92 L16 -82 Q9 -77 3 -86 L-3 -86 Q-9 -77 -16 -82Z','#14162b',ink,2); line(-13,-89,-8,-85,'#ff7ac0',2); line(5,-89,10,-85,'#ff7ac0',2)
      }
    }})
  const veil=span(t,.26,.42)
  if(veil>0&&veil<1)at(100-veil*85,62-sin(veil*PI)*50+veil*20,1,-veil*4,()=>shape('M-25 12 Q-29 -19 0 -22 Q29 -19 25 12 Q0 22 -25 12Z','#171427cc',ink,2))
  // The cheque
  const cx=t<HIT?mix(mix(362,250,come),168,u(.22,.31)):mix(168,180,gone)+tug,cy=t<HIT?mix(122,98,u(.22,.31)):mix(98,131,gone)
  at(cx,cy,1,t<HIT?sin(t*20)*.04:-.1+tug*.012,()=>{
    box(-50,-21,100,43,ink); box(-47,-18,94,37,'#d6f7cf'); box(-47,-18,94,8,'#47a866')
    k.label('BIG MAPLE LIFE',0,-14,8,white,85); k.label('$1,000,000',0,2,18,'#154d31',86); line(5,14,40,14,'#154d31',1.2)
    if(gone>.4)shape('M-3 -21 L4 -9 L-4 -1 L3 10',null,'#154d31',2)
  })
  // The policyholder
  if(out>0){
    const hx=cx+47,hy=cy+10
    const bx=231
    k.curve(bx,184,bx+17,157,hx,hy+4,ink,22); k.curve(bx,184,bx+17,157,hx,hy+4,'#242a52',16)
    line(bx+2,170,bx+12,161,'#48528a',3)
    at(hx,hy,1.1,-.35,()=>{
      shape('M-10 12 Q-14 -4 -9 -8 L-15 -9 Q-19 -14 -13 -17 L4 -17 Q12 -13 11 0 L8 13Z','#b9f0d2',ink,2.4)
      for(let i=0;i<3;i++)line(-12,-12+i*5,-2,-12+i*5,ink,1.6)
      box(-10,10,20,6,gold)
    })
    k.dust(228,181,span(t,HIT,.6),58,'#8c6048'); k.chips(228,176,span(t,HIT,.64),20,95,['#5a3a2a','#7a5038','#4d8a57'])
  }
  if(t>.6){
    // The other hand wants the adjuster's pen
    const w=u(.6,.66)
    k.curve(196,186,190,172,193,mix(188,164,w),ink,14); k.curve(196,186,190,172,193,mix(188,164,w),'#242a52',9)
    at(193,mix(188,160,w),.9,sin(t*30)*.18,()=>{ for(const q of [-1,0,1]){ line(q*6,-3,q*9,-15,ink,7); line(q*6,-3,q*9,-15,'#b9f0d2',4) } oval(0,0,10,8,'#b9f0d2',ink,2) })
  }
}

// 8. The league's compliance incentive.
const kickback:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,HIT,10)
  k.back('#3a1a52','#803a63','#a84d57')
  for(let i=0;i<13;i++)for(let j=0;j<6;j++)shape(`M${i*31-6} ${j*31+4} L${i*31+2} ${j*31+13} L${i*31-6} ${j*31+22} L${i*31-14} ${j*31+13}Z`,'#ffffff0d')
  k.ground(180,'#3b1f3a','#170d1f')
  // Exit wound in the wallpaper, dignified silhouette
  const gone=t>=.49
  if(gone){
    at(327,124,.86,.16,()=>{
      shape('M0 -110 L-24 -101 L-22 -79 L-14 -67 L-39 -73 L-43 -61 L-24 -47 L-28 -25 L-17 0 L16 3 L29 -26 L24 -46 L44 -59 L39 -71 L14 -66 L23 -83 L20 -102Z','#0b1033',ink,4)
      for(let i=0;i<9;i++)k.star(-15+noise(i)*32,-95+noise(i+6)*82,2+sin(t*30+i),white)
    })
    const far=u(.49,.62)
    if(far<1)pin(mix(322,326,far),mix(142,58,far),mix(.6,.05,far),{a:far*13,mood:'panic',hands:[-36,-70,36,-70]})
    else k.star(326,52,9*(.5+.5*sin(t*28)),gold)
  }
  // Low-hanging lamp, lower-hanging fruit
  line(180,-10,180,31,ink,3); shape('M150 46 Q157 26 180 26 Q203 26 210 46Z','#2e8b67',ink,3)
  k.fade(.25,()=>shape('M152 47 L208 47 L290 178 L70 178Z','#ffe8a0'))
  oval(180,47,13,6,'#fff6c5')
  const push=u(.1,.27),open=u(.36,.43),kick=t<HIT?0:t<.49?ease(span(t,HIT,.48)):mix(1,.27,u(.5,.58))
  const bob=t>.55?sin(t*32)*4:0
  // Commissioner
  ball(63,121,38,{tone:violet,suit:'#1c1f3c',tie:gold,mood:t<.4?'smug':t<.5?'joy':'smug',look:.9,hands:[-58,23,t<.29?mix(50,92,push):t>.62?48:56,t>.62?-17+abs(sin(t*50))*6:21],
    front:()=>{ k.topHat(-41,1.15,gold); line(17,18,43,20,ink,8); line(17,18,42,20,'#8b4a26',5); oval(43,20,4,4,'#ff8b3d') }})
  if(t>.62)for(let i=0;i<4;i++)k.bill(98+i*3,99-i*5,-.5+i*.2,1.05)
  // First umpire
  const cap=(col:string)=>()=>{ shape('M-20 -92 Q-19 -113 1 -112 Q20 -111 19 -92Z',col,ink,2); shape('M-20 -92 L-33 -88 Q-22 -98 2 -97 L19 -92Z',col,ink,2); k.label('UMP',0,-34,13,white,30) }
  if(!gone){
    const hitU=span(t,.465,.49)
    pin(mix(278,322,hitU),181-hitU*38,mix(1,.65,hitU),{a:hitU*.8,sx:hitU>0?.8:1,suit:'#20253a',mood:t<.3?'flat':t<.43?'joy':'panic',look:t<.12?sin(t*110):-.9,up:open>.2?.6:0,
      hands:t>.32&&hitU===0?[mix(-32,-50,open),-46,mix(33,6,open),mix(-16,-50,open)]:[-32,-18,32,-18],front:cap('#20253a')})
  }
  // Replacement umpire has not been briefed
  const walkIn=u(.56,.63)
  if(walkIn>0)pin(mix(410,300,walkIn),182,.95,{suit:'#20253a',mood:walkIn<1?'ok':'happy',look:-.8,walk:walkIn<1?t*100:undefined,hands:walkIn<1?undefined:[-41,-49+sin(t*30)*4,29,-22],front:cap('#7c2230')})
  // Table and case
  oval(177,147,83,14,'#6b2f33',ink,3); oval(177,144,83,14,'#2f8f68',ink,3); shape('M166 158 L188 158 L196 197 L158 197Z','#5a2a26',ink,3)
  const bx=mix(118,205,push)
  at(bx,139,1,0,()=>{
    if(open>0){
      shape(`M-27 -16 L27 -16 L${27+4*open} ${-16-31*open} L${-27+4*open} ${-16-31*open}Z`,'#74401f',ink,3)
      k.fade(open*(kick>0?.25:.75),()=>oval(0,-20,42,31,k.radial(0,-20,40,'#d9ff8e','#beff9100')))
    }
    box(-29,-18,58,24,ink); box(-26,-15,52,18,k.vertical(-15,3,'#b36c34','#74401f'))
    if(open===0){ shape('M-9 -18 L-9 -25 L9 -25 L9 -18',null,ink,4) }
    box(-18,-11,5,6,gold); box(13,-11,5,6,gold)
  })
  if(kick>0){
    const x0=bx,y0=122,x1=mix(bx,bx+82,kick),y1=mix(y0,83,kick)+bob
    for(const [ink1,w] of [[ink,8],['#cbd6ea',4.5]] as const){
      k.c.beginPath(); k.c.moveTo(x0,y0)
      for(let i=1;i<=16;i++){ const f=i/16,q=(i%2?1:-1)*10; k.c.lineTo(mix(x0,x1,f)+q*.45,mix(y0,y1,f)+q) }
      k.paint(null,ink1,w)
    }
    at(x1,y1,1.35,-.22,()=>{
      shape('M-13 -26 L9 -26 L10 -5 Q28 -4 31 6 L31 14 L-14 14Z','#9c4a22',ink,2.6)
      box(-14,12,46,6,'#2c1720'); box(-14,-29,25,7,'#d98342')
      for(let i=0;i<3;i++)line(1,-17+i*6,10,-18+i*6,'#ffe5a8',2)
    })
  }
  if(t>HIT&&t<.52)k.burst(mix(282,318,span(t,HIT,.5)),102,43*(1-span(t,HIT,.52)),gold,t*10)
  if(t>HIT)k.fade(u(HIT,.5),()=>k.money(t*1.1,20,95,205,-15,184))
  k.chips(318,110,span(t,.49,.67),20,90,['#803a63','#e9b3a5','#3a1a52'])
  k.flash(t,HIT)
}

// 9. Everyone gets half. Everyone.
const custody:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.back('#070720','#1b1346','#4a1d5d')
  for(let i=0;i<34;i++)k.star(noise(i)*360,noise(i+20)*270,1.4+noise(i+3)*2.6*abs(sin(t*9+i)),'#ffffffcc')
  k.shake(t,HIT,8)
  const part=ease(span(t,.48,.6))*47+(t>.6?sin(t*8)*2.5:0)
  const cleft=t>=HIT
  const raise=u(.3,.41),chop=span(t,.425,HIT)
  const room=(side:number)=>{
    k.courtroom('#d7a25a','#f2d08a','#7c4524')
    k.ground(180,'#9a5b35','#3d1f22')
    for(let i=0;i<8;i++)line(180+(i-3.5)*42,180,180+(i-3.5)*92,270,'#00000026',2)
    const tense=t<HIT?sin(t*70)*3:0
    const freeMood:Mood=t<.52?'panic':t<.62?'sad':'angry'
    // Exhibits seven and ten
    pin(63+tense,184,1,{a:t<HIT?-.1:0,suit:'#345d9d',tie:gold,mood:t<HIT?'angry':freeMood,look:t<HIT?.9:t>.62?1:.4,hands:t<HIT?[-23,-52,70,-33]:t>.62?[-31,-20,40,-66+sin(t*46)*9]:[-20,-76,32,-52]})
    pin(297+tense,184,1,{a:t<HIT?.1:0,suit:'#a43d5e',mood:t<HIT?'angry':freeMood,look:t<HIT?-.9:t>.62?-1:-.4,hands:t<HIT?[-70,-33,23,-52]:t>.62?[-40,-66-sin(t*46)*9,31,-20]:[-32,-52,20,-76],
      front:()=>{ shape('M-19 -88 Q-25 -112 0 -112 Q25 -112 20 -87 Q10 -103 -4 -101 Q-15 -99 -19 -88Z','#5a2b22',ink,2); oval(0,-115,9,7,'#5a2b22',ink,2) }})
    k.label('7',63,157,17,white); k.label('10',297,157,17,white)
    // His Honor, evenly distributed
    ball(180,76,39,{tone:coal,suit:'#17192f',mood:t<.28?'flat':t<HIT?'angry':t<.62?'panic':'flat',look:t<.62?0:side,up:t<HIT?.6:0,hands:null,front:()=>k.wig(-32,1.35)})
    k.panel(127,109,106,35,4)
    if(cleft){
      // Cut faces along the seam
      const x=180-side*2.5
      line(x,40,x,112,'#f5dfa4',5); line(x,112,x,270,'#5b2d20',5)
      for(let i=0;i<9;i++)shape(`M${180} ${104+i*19} L${180-side*(4+noise(i)*8)} ${112+i*19} L180 ${120+i*19}Z`,'#2b1424')
    }
  }
  if(!cleft)room(0)
  else for(const s of [-1,1])at(s*part,0,1,s*part*.0011,()=>k.clip(s<0?-120:180,-70,300,420,()=>room(-s)))
  if(cleft){
    const j=jolt(t,HIT,.11)
    if(j>0){ line(180,-10,180,280,`rgba(255,246,200,${j})`,17*j); k.chips(180,120,span(t,HIT,.62),24,130,['#dfa363','#8b4f28','#f2d08a']) }
  }
  // The child, sole surviving asset
  const settle=u(.5,.6),kx=180+(t<HIT?sin(t*70)*7:0)
  if(t>.48){
    shape(`M161 ${mix(190,172,settle)} L199 ${mix(190,172,settle)} L192 192 L186 280 L174 280 L168 192Z`,k.vertical(170,250,'#b97a4a','#4b2527'),ink,3)
  }
  ball(kx,mix(147,146,settle)+(t>.6?-abs(sin(t*28))*7:0),25,{tone:ember,mood:t<HIT?'sad':t<.54?'panic':'joy',hands:t<HIT?[-88,2,88,2]:t<.56?[-45,-35,45,-35]:[-57,-26+sin(t*50)*7,57,-30],
    front:()=>{
      if(t<.5){ line(0,-49,0,-62,ink,3); at(0,-63,1,0,()=>shape('M0 0 L-13 -8 L-13 8Z M0 0 L13 -8 L13 8Z','#ff6f96',ink,2)) }
      else { shape('M-18 -45 L0 -87 L18 -45 Q0 -39 -18 -45Z','#ff6f96',ink,2.5); oval(0,-88,6,6,gold,ink,1.5); line(-9,-55,9,-62,white,4) }
    }})
  if(t>.56)at(kx+31,125+(t>.6?-abs(sin(t*28))*7:0),1.15*u(.56,.62),.12,()=>{ shape('M-8 0 L8 0 L0 23Z','#d9964b',ink,2); oval(0,-4,11,9,'#ffb3d1',ink,2); oval(0,-15,9,8,'#fff3c9',ink,2); oval(0,-24,7,6,'#a6ebc5',ink,2); oval(1,-31,3,3,red,ink,1) })
  // Axe of equity
  if(t>.26&&t<.56){
    const y=t<.425?mix(-65,28,raise):mix(28,111,chop*chop)
    k.fade(1-u(.465,.5),()=>at(180,y,1,t<.425?sin(t*80)*.03:0,()=>{
      box(-4,-120,8,135,'#8b4f28'); line(-4,-120,-4,14,ink,2); line(4,-120,4,14,ink,2)
      shape('M-9 -21 L9 -21 L13 2 Q39 7 43 19 Q0 45 -43 19 Q-39 7 -13 2Z',k.vertical(-20,34,'#5d6b88','#f9ffff'),ink,3)
    }))
  }
  k.flash(t,HIT)
}

// 10. Never throw a fastball at a batter from a rooftop.
const contract:Scene=(k,t)=>{
  const {c,box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  const baseball=(x:number,y:number,r:number,a:number)=>at(x,y,r/20,a,()=>{
    oval(0,0,20,20,k.radial(-6,-7,32,'#ffffff','#f3ead6','#b7ab95'),ink,2)
    for(const s of [-1,1]){ k.curve(s*13,-14,s*3,0,s*13,14,red,2); for(let i=-2;i<3;i++)line(s*(6+i*i*1.1),i*5,s*(11+i*i*.8),i*5-1,red,1.5) }
  })
  const bat=(x:number,y:number,a:number)=>at(x,y,1,a,()=>shape('M-3 6 L-3 -18 Q-7 -36 -6 -58 Q0 -66 6 -58 Q7 -36 3 -18 L3 6 Q0 9 -3 6Z','#d99a4e',ink,2))
  const helmet=()=>{ shape('M-21 -88 Q-22 -114 1 -114 Q23 -113 21 -88 Q8 -96 -21 -88Z','#2359b8',ink,2.4); shape('M-19 -91 L-36 -87 Q-25 -97 -8 -97Z','#2359b8',ink,2) }
  if(t<.535){
    // Through the scope
    const back1=span(t,.45,.53)
    k.back('#7cc6ea','#d7edc8')
    const sway=t<.35?1:1-u(.35,.4)
    c.save()
    c.translate(sin(t*23)*13*sway,cos(t*31)*8*sway)
    for(let i=0;i<13;i++)for(let j=0;j<4;j++)oval(-20+i*33+j%2*16,55+j*17,11,11,['#d95b52','#efc75a','#587fbd','#efe7d3'][(i+j*3)%4])
    box(-60,107,480,38,'#1f5f55'); k.label('EAT AT THE SNACK BAR',180,127,15,'#fff1bd',220)
    box(-60,142,480,170,k.vertical(142,270,'#69b85d','#2c7345')); oval(180,212,110,27,'#c98751')
    const swing=ease(span(t,.42,.465)),load=u(.36,.42)
    pin(190,216,1.12,{suit:'#eef0e8',mood:t<.3?'joy':t<.38?'ok':'angry',look:t<.3?0:-.9,up:t<.3?0:-.2,a:swing*-.22,
      hands:t<.36?[-26,-57,29,-28]:[mix(26,-34,swing),-58,mix(32,-27,swing),-52],front:()=>{ helmet(); k.label('9',0,-25,20,'#2359b8') }})
    if(t<.36){ bat(222,185,.24); at(158,136+sin(t*70)*3,1.1,-.2,()=>{ box(-9,-3,20,8,'#d18b43'); line(-11,0,13,0,'#d53c2c',5); line(-9,3,11,3,'#f8d44b',2) }) }
    else bat(mix(224,150,swing),mix(136,142,swing),mix(.6+load*.3,-1.75,swing))
    c.restore()
    if(t>.355&&t<HIT){ const f=span(t,.355,HIT); baseball(mix(180,139,f),mix(270,133,f),mix(74,6,ease(f)),f*18) }
    if(t>=HIT)baseball(mix(139,182,back1),mix(133,132,back1),mix(6,150,back1*back1),-back1*16)
    if(t>=HIT&&t<.5)k.burst(139,133,34*(1-span(t,HIT,.5)),gold,t*10)
    // Tube, reticle, range data
    c.beginPath(); c.rect(-60,-60,480,390); c.arc(180,132,113,0,PI*2,true); c.fillStyle='#04060d'; c.fill()
    oval(180,132,114,114,null,'#39445c',7); oval(180,132,109,109,null,'#00000088',4)
    line(68,132,292,132,'#0a0d18',1.6); line(180,20,180,244,'#0a0d18',1.6)
    for(let i=-4;i<5;i++){ line(180+i*20,128,180+i*20,136,'#0a0d18',1.4); line(176,132+i*20,184,132+i*20,'#0a0d18',1.4) }
    oval(180,132,4,4,null,red,2)
    k.label(t<.35?'WIND 0':t<HIT?'SENT':'UH OH',329,239,14,t<HIT?'#6dff9d':red,52,k.mono)
    if(back1>.85)k.flash(t,.52)
    return
  }
  // Rooftop, one frame later
  k.shake(t,.535,9)
  k.back('#151341','#6b2c6e','#ff8660')
  for(let i=0;i<9;i++){ const h=45+noise(i+2)*62; box(i*44-14,180-h,40,h,'#241d4c'); for(let j=0;j<5;j++)if(noise(i*7+j)>.35)box(i*44-8+j%2*17,187-h+j*11,7,5,'#ffd16b') }
  for(let i=0;i<3;i++){
    const f=(t*3.2+i/3)%1,x=245+i*41,y=65+i%2*31
    k.fade(1-f,()=>{ for(let j=0;j<12;j++)line(x+cos(j*PI/6)*f*18,y+sin(j*PI/6)*f*18,x+cos(j*PI/6)*f*31,y+sin(j*PI/6)*f*31,[gold,'#ff6fa3','#8bf4d1'][i],3) })
  }
  // Target takes his bases, along the horizon
  const jog=span(t,.56,.95)
  pin(mix(355,222,jog),154,.53,{suit:'#eef0e8',mood:'joy',walk:t*75,hands:[-28,-87,28,-87],front:helmet})
  k.ground(178,'#6f3a46','#27142d')
  box(-60,152,480,27,'#8e4c50'); line(-60,152,420,152,ink,3)
  for(let i=0;i<13;i++)line(i*31,153,i*31,178,'#4d2636',2)
  const reel=u(.535,.6)
  at(115,125,1,mix(0,-.27,reel)+sin(t*15)*.025,()=>{
    ball(0,0,46,{tone:crimson,mood:'dead',hands:[-61,-20+sin(t*34)*6,63,4],front:()=>{
      shape('M-49 -13 Q-46 -50 0 -51 Q46 -50 49 -13 Q0 -31 -49 -13Z','#11131f',ink,3)
      shape('M-46 -18 L-70 -27 L-64 -12 L-47 -10Z','#11131f',ink,2)
      oval(12,-6,19,19,null,'#05060c',7)
    }})
    at(41,-6,1,0,()=>{
      shape('M-20 -10 L22 -13 L22 13 L-20 9Z','#414c68',ink,3)
      baseball(27,0,22,.4); line(22,-20,15,-30,ink,2); line(36,-21,43,-31,ink,2); line(47,3,57,4,ink,2)
    })
  })
  // Rifle, revised
  at(178,164,1,.12+sin(t*20)*.03,()=>{ shape('M-59 -4 L20 -7 L20 6 L-28 8 L-37 22 L-49 21 L-44 7 L-62 13Z','#2b3046',ink,3); shape('M20 -5 Q46 -8 48 -28 Q50 -39 61 -34',null,ink,9); shape('M20 -5 Q46 -8 48 -28 Q50 -39 61 -34',null,'#596684',4) })
  for(let i=0;i<4;i++){ const a=t*18+i*PI/2; k.star(118+cos(a)*51,64+sin(a)*11,7,gold) }
  k.chips(158,117,span(t,.535,.72),18,100,['#dff7ff','#a9dbea',white])
}

// 11. There is a light. It has a timetable.
const tunnel:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,curve}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,HIT,8)
  k.back('#11183f','#2b3569')
  oval(306,27,13,13,'#fff1bc')
  for(let i=0;i<14;i++)k.star(noise(i)*360,noise(i+9)*42,2,'#ffffffaa')
  box(-60,51,480,300,k.vertical(51,270,'#8a5434','#5b3230','#2a1828'))
  box(-60,47,480,9,'#4fa35a'); line(-60,47,420,47,ink,2.5)
  for(let i=0;i<26;i++)oval(noise(i)*370,62+noise(i+33)*190,4+noise(i+2)*8,3+noise(i+7)*4,i%2?'#a5694244':'#3b202a66')
  // Prison above, freedom sign, geography
  box(-10,13,105,36,'#6d7690'); for(let i=0;i<6;i++)box(-10+i*18,7,10,8,'#6d7690'); line(-10,48,95,48,ink,2); k.label('COUNTY LANES',58,36,10,'#e8ecf6',64)
  line(207,48,207,24,'#5a321f',4); shape('M184 14 L228 14 L238 21 L228 28 L184 28Z','#f4d28a',ink,2); k.label('FREEDOM',206,21,10,ink,38)
  const dig=span(t,.03,.36)
  const px=mix(108,226,dig)
  const breach=u(.38,HIT)
  const face1=t<HIT?mix(px+31,380,breach):400
  // Bore
  box(-60,72,155,108,'#565f7a')
  for(let i=0;i<5;i++)for(let j=0;j<4;j++)box(-8+i*24-(j%2)*11,75+j*26,21,23,'#69738f')
  box(93,81,face1-93,99,'#1c111f')
  shape(`M${face1-1} 81 Q${face1+15} 96 ${face1+4} 112 Q${face1+17} 136 ${face1+4} 154 L${face1-1} 180Z`,'#1c111f')
  for(let i=0;i<7;i++)if(110+i*43<face1){ line(110+i*43,82,110+i*43,180,'#6c432e',5); line(100+i*43,84,121+i*43,84,'#6c432e',5) }
  line(-60,180,420,180,ink,3)
  if(t>.36){ line(95,176,face1,176,'#a5b0c7',3); for(let i=0;i<16;i++)if(100+i*20<face1)line(100+i*20,179,107+i*20,179,'#6c432e',4) }
  const stripes=()=>{ for(let i=0;i<4;i++){ const y=-44+i*12,w=[19,24,25,20][i]; shape(`M${-w} ${y} Q0 ${y+5} ${w} ${y} L${w} ${y+6} Q0 ${y+11} ${-w} ${y+6}Z`,'#272b48') } }
  const lamp=()=>{ stripes(); shape('M-20 -92 Q-18 -112 0 -112 Q18 -112 20 -92Z','#f1b832',ink,2); oval(2,-101,6,6,'#fffbd0',ink,2) }
  const ram=span(t,HIT,.565),nose=t<HIT?mix(430,286,u(.41,HIT)):mix(286,99,ease(ram))
  if(t<HIT+.012){
    // Light at the end
    const glow=u(.3,.42)
    if(glow>0)k.fade(glow,()=>{ oval(face1,128,150*glow,65*glow,k.radial(face1,128,148,'#fffbd4','#ffe27a99','#ffe27a00')); if(t>.38)oval(face1+3,128,15+glow*10,20+glow*12,'#fffef0') })
    k.fade(.6,()=>shape(`M${px+3} 93 L${face1+3} 82 L${face1+3} 151Z`,'#fff3a077'))
    pin(px,182,.86,{a:t<.34?.1+sin(t*85)*.06:-.04,mood:t<.29?'angry':t<.42?'joy':'panic',look:.95,walk:t<.36?t*52:undefined,
      hands:t<.36?[-8,-32,38,-46+sin(t*85)*12]:t<.42?[-29,-83,29,-83]:[-26,-60,26,-60],front:lamp})
    if(t<.36){ at(px+36,131+sin(t*85)*10,1,.8,()=>{ line(-9,0,9,0,'#d4dded',4); oval(13,0,7,5,'#eef4ff',ink,1.6) }); for(let i=0;i<7;i++){ const f=(t*9+i/7)%1; oval(face1-f*34,120-sin(f*PI)*24*noise(i+2)+f*54,3,3,'#a56942') } }
  }
  if(t>.41){
    // The 4:15 bowling special
    const lift=t<.565?sin(t*160)*1.5:0
    at(nose,lift,1,0,()=>{
      for(let i=0;i<3;i++){
        const x=106+i*112
        box(x,99,104,65,ink); box(x+3,102,98,59,k.vertical(102,161,['#e0503e','#3e9d8a','#e0a53b'][i],'#54233a'))
        for(let j=0;j<3;j++){ box(x+10+j*31,109,23,23,ink); box(x+12+j*31,111,19,19,'#ffe9a0'); pin(x+21+j*31,141,.25,{hands:null,legs:false,mood:'flat',look:-1}) }
        oval(x+21,169,11,11,'#5c6680',ink,3); oval(x+82,169,11,11,'#5c6680',ink,3)
      }
      box(68,88,36,76,'#80263a'); line(68,88,104,88,ink,4)
      box(60,64,17,25,ink)
      k.ball(47,128,44,{tone:crimson,mood:t<.57?'angry':'smug',look:-1,front:()=>{ shape('M-37 -34 Q-35 -60 0 -62 Q36 -60 37 -34 Q0 -48 -37 -34Z','#2c4d9b',ink,3); shape('M-39 -34 Q0 -50 39 -34 Q19 -24 0 -26 Q-19 -24 -39 -34Z',ink) }})
      oval(25,169,10,10,'#5c6680',ink,3); oval(60,169,10,10,'#5c6680',ink,3)
      shape('M9 151 L-10 176 L23 176Z','#9da9c0',ink,3)
    })
    for(let i=0;i<5;i++){ const f=(t*4+i/5)%1; k.fade(.7*(1-f),()=>oval(nose+69+f*75,77-f*19,6+f*14,5+f*10,'#e6e8ee')) }
    if(t>=HIT+.012)pin(nose+1,172,.86,{a:t<.57?-.05:.02*sin(t*30),sx:.62,sy:1.04,mood:t<.6?'panic':'flat',look:t<.6?-.6:.9,hands:[-54,-62+sin(t*40)*5,-40,-15],front:lamp})
  }
  // Home, sweet home
  const door=u(.57,.61)
  if(door>0){
    for(let i=0;i<5;i++){ const x=5+i*27; line(x,69,x,mix(69,179,door),ink,8); line(x,69,x,mix(69,179,door),'#b9c4d8',4) }
    box(-10,66,130,8,'#8290aa'); if(door===1)box(-10,122,130,7,'#8290aa')
    if(t>.62){ at(22,141,.95,0,()=>{ for(let i=0;i<4;i++)line(-8+i*5,-8,-8+i*5,8,white,2); line(-11,5,mix(-11,11,u(.66,.72)),-5,white,2) }) }
  }
  k.dust(280,178,span(t,HIT,.6),75,'#a57352'); k.chips(290,140,span(t,HIT,.62),24,115,['#8a5434','#5b3230','#a56942'])
  if(t<.41&&t>.05)curve(px-20,86,px-14,80,px-8,86,'#a5694255',2)
}

// 12. The victim is chilling.
const coldCase:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,HIT,4)
  const open=ease(span(t,HIT-.015,.51)),party=u(.5,.58)
  k.back('#16343c','#2c5f66')
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const x=i*93-7,y=j*62-7
    box(x,y,88,57,ink); box(x+2,y+2,84,53,k.vertical(y,y+55,'#90b4b5','#4d797f')); box(x+2,y+2,84,3,'#d3ebe744')
    box(x+34,y+27,22,6,ink); box(x+35,y+27,20,3,'#e2f1ef'); box(x+30,y+9,29,10,'#f4ead0')
    line(x+34,y+14,x+54,y+14,'#6d7474',1.5)
  }
  k.ground(181,'#365259','#101e27')
  if(party>0){
    // House lights
    const cols=['#ff4f9a','#ffcf40','#4ff0d0','#8d6bff']
    for(let i=0;i<8;i++)k.fade(.3*party,()=>at(270,27,1,i*PI/4*.55-.75+sin(t*8+i)*.13,()=>shape('M0 0 L-20 260 L20 260Z',cols[i%4])))
    for(let i=0;i<24;i++){ const a=noise(i)*360,b=35+noise(i+4)*140; k.fade(party*.55,()=>oval((a+t*120)%380-10,b,5,3,cols[i%4])) }
    line(270,-20,270,mix(-40,15,party),ink,2); oval(270,mix(-40,27,party),15,15,'#d9e6f5',ink,2.5)
    for(let i=0;i<9;i++)box(259+i%3*8,mix(-49,18,party)+floor(i/3)*7,6,5,cols[(i+floor(t*28))%4])
  }
  // Lone bulb for the sad part
  k.fade((1-party)*.33,()=>shape('M170 -10 L190 -10 L290 181 L70 181Z','#e9fff2'))
  k.fade((1-party)*.3,()=>box(-60,-60,480,400,'#02101c'))
  // Drawer 9
  const cx=184
  if(open===0){
    box(118,86,132,84,ink); box(121,89,126,78,k.vertical(89,167,'#bfdcd8','#5e8a8e'))
    box(160,130,48,11,ink); box(162,131,44,5,white)
    box(154,99,60,20,'#f4ead0'); k.label('JOHN DOUGH',cx,110,13,ink,55)
    for(let i=0;i<5;i++){ const f=(t*3+i/5)%1; k.fade(.45*(1-f),()=>oval(130+i*27,171+f*11,17,5,'#dff6ff')) }
  } else {
    box(116,82,136,86,ink); box(121,87,126,78,k.vertical(87,165,'#fff7b8','#ffb64a'))
    for(let i=0;i<9;i++)at(cx,126,1,i*.7+t*2,()=>shape('M0 0 L-9 -65 L9 -65Z','#ffffff44'))
    const pop=u(.47,.55)
    // Residents
    const hat=(col:string)=>()=>{ shape('M-14 -99 L0 -130 L14 -99 Q0 -93 -14 -99Z',col,ink,2.3); oval(0,-131,4,4,gold,ink,1.3) }
    const groove=sin(t*48)
    k.clip(60,-30,250,201,()=>{
      pin(147,mix(235,194,pop),.72,{a:-.1+groove*.07,mood:'joy',hands:[-32,-80+groove*8,30,-46],front:hat('#8d6bff')})
      pin(223,mix(235,194,pop),.72,{a:.1-groove*.07,mood:'happy',look:-.7,hands:[-30,-46,32,-80-groove*8],front:hat('#ff4f9a')})
      pin(cx,mix(250,178,pop)-abs(groove)*4,1.02,{tone:['#ffffff','#d8f3f0','#87b7c1'],mood:pop<.8?'flat':'joy',hands:[-32,-72-groove*4,37,-88+groove*4],front:()=>{ hat('#3fd9c0')(); line(-3,-7,-13,-18,ink,1); at(-18,-23,1,-.2+groove*.1,()=>{ box(-9,-6,18,11,ink); box(-8,-5,16,9,'#f4ead0'); k.label('9',0,0,8,red) }) }})
    })
    const bottle=(x:number,y:number,a:number,s=1)=>at(x,y,s,a,()=>{ shape('M-5 14 L-5 -3 Q-5 -8 -2 -11 L-2 -20 L2 -20 L2 -11 Q5 -8 5 -3 L5 14Z','#8b4a1d',ink,1.7); box(-5,0,10,8,'#ffe58a'); box(-3,-22,6,3,'#dce6ee') })
    if(pop>.4){ bottle(cx+39,68+groove*4,.2,1.15); bottle(118,mix(170,122,pop)+groove*5,-.2); bottle(250,mix(170,122,pop)-groove*5,.2) }
    // Tray of ice slides over the sill
    const tray=mix(150,177,open)
    shape(`M119 157 L249 157 L${mix(249,267,open)} ${tray+7} L${mix(119,101,open)} ${tray+7}Z`,'#cfe1e4',ink,3)
    for(let i=0;i<22;i++){ const x=112+(i%11)*14.5,y=mix(150,161,open)+floor(i/11)*9; at(x,y,1,i,()=>{ box(-6,-5,12,10,'#7fbfd3'); box(-5,-4,9,7,'#e9fbff') }) }
    for(let i=0;i<4;i++)bottle(128+i*36,161,(i%2?.25:-.25),.8)
    box(mix(118,97,open),tray+4,mix(132,174,open),15,'#90b4b5'); line(97,tray+4,271,tray+4,ink,2.5)
    for(let i=0;i<8;i++){ const f=(t*2.2+i/8)%1; k.fade(.45*(1-f),()=>oval(105+i*23,177+f*14,20,6,'#e9fbff')) }
  }
  // Detective: thirty years on the force, ten on the couch
  const shock=t>HIT&&t<.57
  ball(54,136,37,{tone:ember,suit:'#8a6a45',tie:'#39415f',legs:true,mood:t<HIT?'sad':shock?'panic':'joy',look:.9,a:t>.6?sin(t*48)*.08:0,
    hands:[-59,t>.6?-24:22,t>.33&&t<HIT?79:59,t<HIT?2:t>.6?-30:-26],front:()=>{ const off=u(.08,.14)*(1-u(.33,.39)); if(off>0){ const f=(t*8)%1; oval(-13,2+f*22,3,5,'#9fe2ff',ink,1) } at(off*8,-40+off*68-(shock?15:0),1,-off*.12,()=>k.fedora(0,mix(1.25,.95,off),'#80613c','#39281f')) }})
  if(t>.62){ line(98,118,107,102,ink,2); at(101,108,1,.2,()=>{ box(-7,-10,14,20,ink); box(-5,-8,10,16,'#f7b733'); oval(0,-10,8,4,white,ink,1.3); shape('M7 -5 Q14 0 7 6',null,ink,2) }) }
  // Coroner checks the clipboard, then the vibe
  pin(319,183,.94,{suit:'#dff0ee',mood:t<HIT?'flat':shock?'panic':'smug',look:-.9,a:t>.6?-sin(t*48)*.1:0,hands:t<.6?[-28,-40,16,-38]:[-34,-77+sin(t*48)*9,30,-64-sin(t*48)*9],
    front:()=>{ if(t<.57){ box(-29,-58,25,31,ink); box(-27,-55,21,26,white); for(let i=0;i<4;i++)line(-24,-50+i*5,-10,-50+i*5,'#738191',1.3) } else { shape('M-18 -92 L18 -92 L15 -82 Q8 -78 3 -86 L-3 -86 Q-8 -78 -15 -82Z',ink) } }})
  if(t>HIT)for(let i=0;i<30;i++){
    const f=span(t,HIT,.95),v=noise(i+3)
    box(184+(noise(i)-.5)*(90+340*f),120-sin(min(1,f*3.2)*PI/2)*(70+v*70)+f*(60+130*noise(i+8)),4,6,['#ff4f9a',gold,'#4ff0d0','#8d6bff'][i%4])
  }
  k.flash(t,HIT)
}

// 13. A clean pardon and a full stomach.
const fowl:Scene=(k,t)=>{
  const {box,oval,line,shape,at,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  function turkey(x:number,y:number,s:number,mood:Mood,look:number,o:{bib?:boolean;chef?:boolean;wing?:number}={}){
    at(x,y,s,0,()=>{
      for(let i=0;i<9;i++)at(0,-34,1,-1.35+i*.3375,()=>{ shape('M-7 0 Q-15 -52 0 -61 Q15 -52 7 0Z',i%2?'#c4552b':'#8a3a24',ink,2); shape('M-7 -48 Q0 -63 7 -48 Q0 -42 -7 -48Z','#ffd78a') })
      line(-10,-8,-12,0,'#e89b32',4); line(10,-8,12,0,'#e89b32',4)
      oval(0,-30,28,26,k.radial(-8,-40,45,'#c98352','#87472c','#4d2520'),ink,2.6)
      const w=o.wing??0
      k.curve(-22,-36,-36,-28,-37,-28-w,ink,13); k.curve(-22,-36,-36,-28,-37,-28-w,'#a4603a',9)
      k.curve(22,-36,36,-28,37,-28-w,ink,13); k.curve(22,-36,36,-28,37,-28-w,'#a4603a',9)
      if(o.bib)shape('M-17 -48 Q0 -39 17 -48 L13 -21 Q0 -14 -13 -21Z',white,ink,2)
      shape('M-9 -48 Q-13 -67 -12 -76 Q-10 -91 2 -91 Q15 -91 14 -76 Q13 -65 9 -48Z','#8fb8cf',ink,2.4)
      at(1,-77,.92,0,()=>{ k.face(mood,look,0,'#8fb8cf') })
      shape('M-4 -71 L13 -68 L-1 -63Z',gold,ink,1.6); shape('M1 -64 Q10 -59 5 -49 Q-2 -51 1 -64Z',red,ink,1.6)
      if(o.chef){ shape('M-12 -88 L-13 -99 Q-24 -108 -11 -114 Q0 -123 11 -114 Q25 -108 14 -99 L13 -88Z',white,ink,2.2) }
    })
  }
  if(t<.44){
    k.back('#6fc4ea','#d9f0d2')
    // Capitol lanes
    box(80,76,210,80,'#e9e4d6'); shape('M70 78 L185 42 L300 78Z','#f7f2e5','#9d988c',2); for(let i=0;i<8;i++)box(90+i*26,80,11,75,'#c9c3b4')
    k.leaf(185,65,.9,0,'#c8472e')
    box(-60,158,480,24,'#4b9b57')
    for(let i=0;i<9;i++)oval(i*47-5,161,31,19,'#4b9b57')
    k.ground(177,'#6cbd62','#286a44')
    const give=u(.11,.23)
    turkey(250,181,1.02,t<.2?'sad':t<.33?'joy':'smug',-.8,{wing:t>.22?30+sin(t*70)*7:0})
    ball(104,131,38,{tone:violet,suit:'#1c2550',tie:red,legs:true,mood:t<.32?'happy':'ok',look:.9,hands:[-60,20,60+give*13,mix(20,-8,give)],front:()=>k.topHat(-40,1.15)})
    at(mix(150,207,give),mix(144,116,give),1.12,-.12,()=>{
      box(-24,-17,48,34,ink); box(-22,-15,44,30,'#fff0c4'); k.label('PARDON',0,-6,12,ink,38); line(-14,3,13,3,'#9b8759',1.5); line(-14,8,5,8,'#9b8759',1.5)
      oval(15,9,7,7,red,ink,1.5)
    })
    for(const [x,w] of [[24,.15],[330,.25]]as const){
      k.pin(x,230,.72,{suit:'#4a4a62',mood:'flat',look:x<100?1:-1,hands:[-10,-72,10,-72],front:()=>{ box(-17,-94,34,22,ink); oval(0,-83,8,8,'#7ba3c0',white,2) }})
      const j=jolt(t,w,.045); if(j>0)k.burst(x,162,27*j,white)
    }
    // Turkey notices how round he is
    if(t>.32){ const v=u(.32,.37); at(294,72,v,0,()=>{ oval(0,0,32,24,white,ink,2.4); oval(-25,31,6,5,white,ink,2); oval(-32,43,3.5,3,white,ink,1.8); oval(0,9,22,5,'#b9c4d5',ink,1.6); oval(0,-3,12,12,'#a45be0',ink,2); oval(0,-8,3,2,red); for(const q of [-6,0,6])line(q,-16,q+2,-21,'#8895a8',1.5) }) }
  } else {
    k.back('#481b32','#8f3939','#c87043')
    for(let i=0;i<9;i++)box(i*45-12,0,19,180,'#ffffff0c')
    // Portrait of the late commissioner
    box(142,10,76,48,'#e0ac45'); box(147,15,66,38,'#263b52'); ball(180,39,14,{tone:violet,mood:'smug',front:()=>k.topHat(-40,1)})
    for(const x of [52,308]){ line(x,92,x,63,'#e8c56d',4); box(x-4,42,8,23,'#fff5d3'); const f=sin(t*50+x)*1.5; shape(`M${x-5} 40 Q${x+f} 21 ${x+5} 40 Q${x} 45 ${x-5} 40Z`,'#ffbc3b') }
    const chew=t>.6?abs(sin(t*42))*12:0
    turkey(72,162,.98,'happy',.9,{bib:true,wing:18+chew}); turkey(288,162,.98,'joy',-.9,{bib:true,wing:18+chew,chef:true})
    for(const [x,s] of [[34,1],[326,-1]] as const){
      const y=126-chew
      line(x,y+20,x,y-10,'#e2ebf5',4)
      if(s>0)for(let i=-1;i<2;i++)line(x+i*4,y-9,x+i*4,y-22,'#e2ebf5',2.4); else shape(`M${x-4} ${y-7} Q${x-7} ${y-29} ${x+3} ${y-35} L${x+3} ${y-7}Z`,'#e2ebf5',ink,1.4)
    }
    box(-60,153,480,190,k.vertical(153,270,'#fff6dd','#cdaa8d')); line(-60,153,420,153,ink,3)
    for(let i=0;i<9;i++)shape(`M${i*46-15} 154 L${i*46+8} 178 L${i*46+31} 154Z`,'#d9534a')
    // Main course
    oval(180,158,78,14,'#7f8ca4',ink,3); oval(180,154,72,11,'#edf4fb')
    for(let i=0;i<11;i++)oval(119+i*12.2,156+sin(i*8)*4,11,6,i%2?'#56a84f':'#79c75c',ink,1.4)
    const roast=t<.56?'panic':t<.66?'sad':'flat'
    ball(180,116,40,{tone:['#ffe2a0','#d67b2d','#8a3517','#4a1a14'],mood:roast,look:sin(t*18),front:()=>{
      oval(0,20,13,12,red,ink,2.6); line(0,8,3,1,'#5a321f',3); oval(8,3,6,3,'#64b84c',ink,1.4); oval(-4,16,3,3,'#ffc0ae')
      for(const s of [-1,1]){ line(s*43,18,s*61,3,'#f0d0a0',9); shape(`M${s*56} 0 L${s*70} -12 L${s*73} 3 L${s*64} 10Z`,white,ink,2) }
    }})
    for(const x of [130,231]){ oval(x,151,9,8,'#ff9a3c',ink,2); line(x,143,x+2,137,'#4c9b48',3) }
    for(let i=0;i<3;i++){ const f=(t*2.4+i/3)%1; k.fade(.55*(1-f)*u(.5,.56),()=>shape(`M${151+i*29} ${76-f*24} Q${143+i*29} ${67-f*24} ${151+i*29} ${59-f*24} Q${159+i*29} ${51-f*24} ${151+i*29} ${43-f*24}`,null,white,4)) }
    // Cloche
    const reveal=ease(span(t,.485,.58))
    if(reveal<1)at(180+reveal*95,152-reveal*230,mix(1.22,1.05,reveal),reveal*.7,()=>{
      shape('M-72 0 Q-70 -86 0 -88 Q70 -86 72 0Z',k.vertical(-88,0,'#ffffff','#9caac0','#dbe6f2','#707e98'),ink,3.5); oval(0,-94,9,8,'#dbe6f2',ink,3); box(-77,-3,154,8,'#aab7cb'); shape('M-49 -18 Q-46 -58 -18 -70',null,'#ffffffc9',7)
    })
    if(reveal>.2&&reveal<1)k.star(143,72,38*sin(reveal*PI),'#fff7ca')
  }
  // Curtain between courtesies
  const shut=t<HIT?u(.39,.435):1-u(.45,.5)
  if(shut>0)for(const s of [-1,1])at(180,0,1,0,()=>{
    for(let i=0;i<7;i++)box(s<0?-180-60+shut*60+(i-1)*shut*36-22:240-shut*60-(i-1)*shut*36-18,-60,42,390,i%2?'#a51f34':'#7c1530')
  })
}

// 14. Compensation package, eighteen karats, no lift.
const parachute:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.47
  k.shake(t,HIT,11)
  k.back('#ff9a56','#ffd18a','#fff0c0')
  const scroll=ease(span(t,.2,.32))*70+span(t,.415,HIT)*150
  for(let i=0;i<5;i++){ const y=((i*83-scroll*1.5)%330+330)%330-35,x=160+noise(i)*190; k.fade(.8,()=>{ for(const [q,r] of [[0,13],[18,18],[38,12]])oval(x+q,y,r,r*.55,'#fff7e6') }) }
  // Headquarters, performing as forecast
  const land=u(.415,HIT)
  at(0,-scroll*.55+land*121,1,0,()=>{
    box(-20,28,126,450,ink); box(-20,32,122,450,k.vertical(32,300,'#4d6388','#28324f'))
    box(-20,25,136,10,'#8193b4'); line(-20,25,116,25,ink,3)
    for(let j=0;j<13;j++)for(let i=0;i<4;i++){ box(3+i*25,71+j*25,16,16,ink); box(4+i*25,72+j*25,14,14,noise(i*9+j)>.45?'#ff9d2e':'#93c7de') }
    box(-20,122,150,9,ink); box(-20,124,148,5,'#8193b4')
    box(3,40,93,22,'#a92c2c'); k.label('BIG MAPLE',50,52,15,white,82)
    for(let i=0;i<7;i++){ const x=8+i*15,h=20+noise(i)*20+sin(t*45+i*2)*7; shape(`M${x-10} 25 Q${x-12} ${25-h*.6} ${x} ${25-h} Q${x+12} ${25-h*.5} ${x+10} 25Z`,'#f04b2a',ink,1.5); shape(`M${x-5} 25 Q${x-5} ${25-h*.35} ${x} ${25-h*.6} Q${x+6} ${25-h*.3} ${x+5} 25Z`,'#ffd34a') }
  })
  // Quarterly outlook
  if(t<.42)at(303,60-scroll*.25,1,.03*sin(t*12),()=>{ box(-39,-29,78,58,ink); box(-36,-26,72,52,'#0c2f38'); const q=u(.02,.17); shape('M-30 -15 L-15 -4 L-5 -10',null,'#61f29a',3); line(-5,-10,mix(-5,24,q),mix(-10,19,q),red,4); if(q>.9)shape('M27 22 L15 19 L24 10Z',red) })
  const gy=179
  // Street arrives at 9.8 executives per second squared
  const gtop=t<.4?420:mix(420,gy,land)
  if(t>.4){ box(-60,gtop,480,300,k.vertical(gtop,270,'#7d7480','#322c42')); line(-60,gtop,420,gtop,ink,3); for(let i=0;i<6;i++)box(i*75-20,gtop+42,42,5,'#ffe08a88') }
  const jump=span(t,.2,.32),pop=u(.32,.36),fell=span(t,.415,HIT)
  let x=mix(82,205,ease(jump)),y=mix(82,125,jump)-sin(jump*PI)*51
  if(t<.2){ x=mix(48,82,u(.04,.17)); y=82 }
  // Rooftop footing scrolls with the tower only after he leaves it
  if(t>.32)y=125+sin(t*26)*3*(1-fell)
  if(fell>0)y=mix(125,149,fell*fell)
  const down=t>=HIT
  const canopy=(cx:number,cy:number,s:number,a:number)=>at(cx,cy,s,a,()=>{
    shape('M-76 0 Q-74 -62 0 -65 Q74 -62 76 0 Q63 -12 50 0 Q38 -12 25 0 Q12 -12 0 0 Q-12 -12 -25 0 Q-38 -12 -50 0 Q-63 -12 -76 0Z',k.radial(-26,-48,125,'#fffde0','#ffd541','#d28a13','#7b4210'),ink,3.5)
    for(const q of [-50,-25,0,25,50])k.curve(q,0,q*.8,-46,0,-65,'#93591588',2.5)
    k.curve(-60,-20,-52,-49,-23,-56,'#fffbe0',6); k.label('18K',0,-27,22,'#8d5210',54)
  })
  if(!down){
    if(pop>0){ for(const q of [-68,-30,30,68])line(x+q*pop,y-61,x+q*.3,y-19,ink,2); canopy(x,y-60,mix(.1,1,pop),sin(t*22)*.05) }
    if(fell>0)for(let i=0;i<9;i++)line(118+i*22,y-20-noise(i)*50,118+i*22,y-85,'#ffffffcc',3)
    ball(x,y,30,{tone:crimson,suit:'#1c2440',tie:gold,legs:true,walk:t<.2?t*95:undefined,a:jump>0&&jump<1?jump*.4:0,mood:t<.14?'panic':t<.405?'smug':'panic',look:t<.14?-.8:.3,up:t>.4?1:0,
      hands:t<.32?[-60,16,60,8]:pop>0&&t<.405?[-34,-55,58,22]:[-52,-55,52,-55],front:()=>{ k.topHat(-41-(fell>0?fell*32:0),1.1,gold); if(t<.33){ box(-61,-8,15,33,'#d6a32a') } }})
    at(x+42,y+17,1,sin(t*30)*.1,()=>{ box(-13,-7,26,18,ink); box(-11,-5,22,14,'#8b4a26'); if(t>.2)k.bill(3,-9,.4,.7) })
    if(pop>0&&t<.41)k.star(x-39,y-103,16*abs(sin(t*28)),white)
  } else {
    // Impairment charge
    oval(205,gy+7,103,14,'#1a1528',ink,3); for(let i=0;i<8;i++){ const a=i/7*PI; line(205+cos(a)*88,gy+7+sin(a)*9,205+cos(a)*126,gy+7+sin(a)*24,ink,3) }
    const ring=jolt(t,HIT,.25)*sin(t*150)*.035
    k.clip(60,-60,300,gy+68,()=>canopy(205,gy+8,1.22,-.07+ring))
    // A hand, still holding the briefcase out of the rubble
    k.arm(296,gy+8,302,mix(gy,143,u(.53,.59))+sin(t*28)*2,'#1c2440',7)
    k.bill(302,mix(gy,134,u(.53,.59))+sin(t*28)*2,sin(t*28)*.3,1.2)
    const hat=u(.49,.61); at(205,mix(-80,103,hat*hat),1,mix(-2,-.08,hat),()=>k.topHat(0,1.05,gold))
    // Severance collection
    const staff=u(.54,.62),hack=t>.62?sin(t*48):-.4
    const helmet=()=>{ shape('M-22 -91 Q-20 -114 0 -114 Q20 -114 22 -91Z','#3e9d8a',ink,2.4); box(-25,-94,50,5,'#3e9d8a') }
    pin(mix(-50,91,staff),183,.8,{mood:staff<1?'happy':'joy',look:.9,walk:staff<1?t*105:undefined,hands:[13,-60-hack*13,31,-52-hack*13],front:helmet})
    at(mix(-20,121,staff),125-hack*9,1,.35+hack*.55,()=>{ line(0,16,0,-20,'#8b4f28',5); shape('M-20 -12 Q0 -31 21 -13 Q0 -22 -20 -12Z','#cbd6ea',ink,2) })
    if(t>.62&&hack>.2){ k.star(138,113,17*hack,white); for(let i=0;i<4;i++)box(134-i*8,108-hack*(8+i*6),5,5,gold) }
    pin(mix(415,333,staff),183,.72,{mood:'joy',look:-.9,walk:staff<1?t*105:undefined,hands:[-28,-85+sin(t*44)*6,28,-85-sin(t*44)*6],front:helmet})
    k.dust(205,gy+5,span(t,HIT,.64),130,'#e6d2bb'); k.chips(205,gy,span(t,HIT,.69),28,150,['#7d7480','#ffd541','#322c42'])
  }
  k.flash(t,HIT)
}

const scenes:readonly Scene[]=[umbrella,halfOff,hungJury,concrete,tieGame,rootCause,benefits,kickback,custody,contract,tunnel,coldCase,fowl,parachute]

export function renderCourt(c:CanvasRenderingContext2D,index:number,t:number):void {
  const time=Number.isFinite(t)?sat(t):0
  const n=scenes.length
  const scene=scenes[((Math.trunc(index)%n)+n)%n]
  c.save()
  c.lineCap=c.lineJoin='round'
  const k=kit(c)
  k.box(0,0,360,270,ink)
  // Overscan keeps edges covered while the camera shakes.
  c.save()
  c.translate(180,135)
  c.scale(1.02,1.02)
  c.translate(-180,-135)
  scene(k,time)
  c.restore()
  // Quiet the lower third for the host's title.
  k.fade(ease(span(time,.57,.64)),()=>k.box(0,160,360,110,k.vertical(160,270,'#070a1c00','#070a1c99','#070a1ccc')))
  k.box(0,0,360,270,k.radial(180,125,265,'#00000000','#00000000','#04061766'))
  c.restore()
}
