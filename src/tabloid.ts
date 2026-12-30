import {broadcastArt, sat, ease, mix, white, gold} from './broadcastArt'

// Channel 07 after dark: sixteen four-second cartoons about people who should not be on television.
// Same contract as the court pack. t runs 0..1, the host slams the title at t=.63 around y=213.

type Cue='clear'|'foul'|'death'|'homer'|'out'|'safe'|'split'|'dive'|'turkey'|'cleanExit'|'fielderDown'|'miss'|'whiff'
type Sound='crash'|'zap'|'splash'|'bell'|'saw'|'boom'|'ghost'|'pop'|'cash'|'bounce'|'glass'|'whoosh'

export const tabloid=[
  {title:'TOP STORY',cue:'miss',sound:'pop'},
  {title:'DEAD AIR',cue:'death',sound:'crash'},
  {title:'OVEREXPOSED',cue:'out',sound:'zap'},
  {title:'DOOR PRIZE',cue:'out',sound:'crash'},
  {title:'MISS CONDUCT',cue:'foul',sound:'bell'},
  {title:'WASHED UP',cue:'whiff',sound:'splash'},
  {title:'CANNED LAUGHTER',cue:'miss',sound:'pop'},
  {title:'HOMEWRECKER',cue:'clear',sound:'crash'},
  {title:'POP QUIZ',cue:'foul',sound:'bell'},
  {title:'SPIN DOCTOR',cue:'safe',sound:'whoosh'},
  {title:'FACELIFT',cue:'whiff',sound:'bounce'},
  {title:'STAGE DIVE',cue:'dive',sound:'crash'},
  {title:'MIC DROP',cue:'fielderDown',sound:'boom'},
  {title:'CLIFFHANGER',cue:'safe',sound:'bell'},
  {title:'PHOTOBOMB',cue:'homer',sound:'boom'},
  {title:'VOTED OFF',cue:'out',sound:'whoosh'},
] as const satisfies readonly {title:string;cue:Cue;sound:Sound}[]

type Ink=string|CanvasGradient
type Mood='ok'|'flat'|'happy'|'joy'|'panic'|'smug'|'sad'|'angry'|'dead'|'none'
type Hands=[number,number,number,number]
interface Look {
  a?:number; mood?:Mood; look?:number; up?:number; hands?:Hands|null; walk?:number
  sx?:number; sy?:number; legs?:boolean; suit?:string; tie?:string; tone?:string[]; front?:()=>void
}

const {sin,cos,PI,abs,floor,max,min}=Math
const ink='#0d1020'
const red='#e8392f'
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
    if(mood==='none')return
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
      shape('M-11 -63 Q0 -59 11 -63 L11 -59 Q0 -55 -11 -59Z',o.tone?'#7a3036':red)
      shape('M-13 -54 Q0 -49 13 -54 L15 -50 Q0 -45 -15 -50Z',o.tone?'#7a3036':red)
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
  function stache(s:number,col:string){
    at(0,0,s,0,()=>shape('M0 -3 Q-9 -10 -20 -3 Q-28 3 -34 -5 Q-33 13 -17 11 Q-5 10 0 3 Q5 10 17 11 Q33 13 34 -5 Q28 3 20 -3 Q9 -10 0 -3Z',col,ink,2))
  }
  /** Short sitcom hairdo, in pin-local space. */
  function bob(col='#a8432c'){
    shape('M-19 -84 Q-24 -66 -29 -65 Q-42 -109 -8 -116 Q31 -121 35 -90 Q36 -73 27 -65 Q24 -82 17 -92 Q-1 -101 -19 -84Z',col,ink,2.5)
  }
  function confetti(t:number,n:number){
    for(let i=0;i<n;i++){
      const f=(noise(i)+t*(1.2+noise(i+6)))%1
      at(noise(i+20)*360+sin(f*11+i)*9,mix(-10,184,f),1,f*13+i,()=>box(-3,-2,6,4,['#ff5a9b',gold,'#4ff0d0','#8d6bff',white][i%5]))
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
  return {c,transform,box,oval,line,vertical,radial,label,mono,paint,shape,at,clip,fade,curve,glove,arm,face,pin,ball,
    fedora,stache,bob,dust,chips,confetti,burst,star,shake,flash,back,ground}
}
type Kit=ReturnType<typeof kit>
type Scene=(k:Kit,t:number)=>void

// 1. The hair has been carrying the broadcast for years.
const topStory:Scene=(k,t)=>{
  const {box,oval,line,shape,at,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,HIT,4)
  k.back('#0d1c52','#2349a0','#4a86cf')
  for(let i=0;i<9;i++)line(-20+i*48,0,-20+i*48,180,'#ffffff14',2)
  for(let i=0;i<5;i++)line(-20,20+i*36,380,20+i*36,'#ffffff14',2)
  oval(180,78,104,68,'#17357c','#6db6f2',4)
  for(const s of [-1,0,1])oval(180,78,34+abs(s)*36,68,null,'#6db6f255',2)
  box(284,34,62,24,red); k.label('LIVE',315,47,16,white,52)
  const wake=u(.2,.27),out=t>=HIT,land=u(HIT,.53),shove=u(.5,.58)
  const wig=(x:number,y:number,s:number,a:number,eyes:number,mood:Mood)=>at(x,y,s,a,()=>{
    shape('M-50 17 C-62 -8 -50 -38 -18 -40 C-4 -58 41 -53 50 -25 C63 -20 63 4 49 18 C40 5 29 0 14 2 C-6 7 -28 1 -50 17Z',k.vertical(-50,18,'#e0924a','#9c4f22','#5f2c17'),ink,3)
    for(let i=0;i<5;i++)k.curve(-40+i*17,2-i,-31+i*15,-32-i*2,-6+i*13,-39+i*3,'#f3bb74aa',2.5)
    if(eyes>.05){ k.c.save(); k.c.translate(4,-19); k.c.scale(1.5,1.5*eyes); k.face(mood,0,0,'#c8763a'); k.c.restore() }
  })
  const ax=mix(180,53,shove),ay=mix(94,140,shove)
  // The former face of the network
  ball(ax,ay,41,{tone:ember,suit:'#27305c',tie:red,a:-shove*.18,mood:t<.2?'happy':t<HIT?'ok':t<.62?'panic':'sad',look:out?.6:0,up:t>.24&&t<.5?-1:0,
    hands:t<HIT?[-60,26,60,26]:[-22,-49,22,-49]})
  if(out&&t<.62)k.star(ax-15,ay-37,17*abs(sin(t*40)),white)
  if(!out)wig(180,67+sin(t*75)*wake*2.5,1.02,wake*sin(t*60)*.05,wake,t<.36?'flat':'smug')
  // Desk
  shape('M66 139 L294 139 L279 187 L81 187Z',k.vertical(139,187,'#e9eef8','#7a8bb0'),ink,3.5); box(57,131,246,11,'#bb2c35')
  shape('M57 131 L303 131 L303 142 L57 142Z',null,ink,3); k.label('CHANNEL 07',180,164,21,'#26366c',160)
  if(out){
    const y=mix(66,100,land)-sin(land*PI)*56,nod=t>.6?sin(t*48)*2:0
    if(land>.8){
      shape('M-1 0',null)
      at(180,126,1,0,()=>{ shape('M-7 -9 L7 -9 L4 -2 L11 22 L0 32 L-11 22 L-4 -2Z',red,ink,2) })
      k.arm(144,112,118,121+nod,'#9c4f22',7); k.arm(216,112,241,121-nod,'#9c4f22',7)
      at(180,136,1,0,()=>{ box(33,-23,36,25,ink); box(35,-21,32,21,white); for(let i=0;i<3;i++)line(39,-16+i*6,62,-16+i*6,'#8b98b5',2) })
    }
    wig(180,y+nod,mix(1.02,1.22,land),land<1?land*PI*2:sin(t*15)*.03,1,t<.55?'joy':abs(sin(t*30))>.45?'happy':'smug')
  }
  if(t>.6)for(let i=0;i<3;i++)k.star(116+i*66,29+i%2*12,6+4*sin(t*25+i),gold)
  k.flash(t,HIT)
}

// 2. The show must go on. The host need not.
const deadAir:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,HIT,9)
  k.back('#25184f','#64346f','#b0565e')
  for(let i=0;i<12;i++)if(noise(i)>.2)box(i*32-10,112-noise(i+3)*54,27,80,'#1a123d')
  for(let i=0;i<26;i++)box(noise(i)*350,72+noise(i+9)*80,4,5,'#ffd66a88')
  k.ground(180,'#5b3357','#1f1430')
  // Ratings, the only vital sign that matters
  const alive=u(.56,.9)
  box(278,48,74,81,ink); box(282,52,66,73,'#0c2b33'); k.label('RATINGS',315,62,12,'#8dffc0',58)
  for(let i=0;i<5;i++){ const h=t<HIT?5+3*sin(t*20+i):t<.56?2:mix(2,12+i*9,sat(alive*3-i*.35)); box(287+i*12,120-h,9,h,t<HIT?gold:t<.56?red:'#51ed95') }
  const drop=span(t,.39,HIT),hit=t>=HIT,work=u(.52,.6)
  // Couch guest, a ficus
  shape('M34 180 L39 147 L73 147 L78 180Z','#d6703e',ink,3); for(let i=0;i<7;i++)at(56,148,1,-1.1+i*.36,()=>shape('M0 0 Q-15 -31 0 -57 Q15 -31 0 0Z',i%2?'#3a9b58':'#2a7b48',ink,2))
  const jig=work*sin(t*46)
  const hx=158,hy=hit?mix(182,174,work)-abs(jig)*7:182
  if(hit&&work<.05){
    oval(hx,176,58,8,'#f8efd3',ink,3); for(const s of [-1,1]){ line(hx+s*13-4,171,hx+s*13+4,179,ink,3); line(hx+s*13+4,171,hx+s*13-4,179,ink,3) }
  } else pin(hx,hy,mix(1.02,1.02,work),{suit:'#c93f52',tie:gold,a:jig*.11,sy:hit?mix(.15,1,work):1,sx:hit?mix(1.6,1,work):1,mood:hit?'dead':t<.33?(abs(sin(t*34))>.5?'happy':'smug'):t<.39?'ok':'panic',up:t>.33?-1:0,
    walk:hit?t*46:undefined,hands:hit?[-39,-61-jig*22,39,-61+jig*22]:[-34,-24+sin(t*31)*8,22,-52]})
  if(!hit){ line(hx+22,118,hx+15,108,ink,9); oval(hx+14,105,7,7,'#aeb9d0',ink,2) }
  // Lamp, improperly insured
  const lampY=hit?151:mix(23,132,drop*drop)
  if(!hit){ line(hx,-20,hx,t<.39?10:lampY-24,ink,3) }
  if(t<.52)at(hx+(t>.3&&t<.39?sin(t*170)*3:0),lampY,1.35,hit?.1:0,()=>{ shape('M-15 -18 L15 -18 L28 12 L-28 12Z','#3c4968',ink,3); oval(0,12,28,7,'#fff5bf',ink,2.5); box(-20,-22,40,6,'#76849f') })
  if(!hit&&t<.39)k.fade(.22,()=>shape(`M${hx-32} 40 L${hx+32} 40 L${hx+84} 181 L${hx-84} 181Z`,'#fff4b8'))
  if(work>0){
    // Producer discovers puppetry
    const by=mix(-40,30,work)
    ball(232,mix(-60,31,work),29,{tone:teal,mood:'joy',look:-1,up:.7,hands:[-69,mix(20,7,work)+jig*6,53,19],front:()=>{ k.curve(-40,-24,0,-73,40,-24,ink,7); oval(43,-5,9,15,ink); line(38,7,14,24,ink,4); oval(12,24,5,4,red) }})
    at(hx,by,1,jig*.17,()=>{ line(-47,0,47,0,ink,10); line(-47,0,47,0,'#b9793c',6); line(0,-12,0,12,ink,10); line(0,-12,0,12,'#b9793c',6) })
    for(const s of [-1,1]){
      const a=jig*.11,dx=s*40,dy=-76.5+s*jig*22.5
      line(hx+s*45*cos(jig*.17),by+s*45*sin(jig*.17),hx+dx*cos(a)-dy*sin(a),hy+dx*sin(a)+dy*cos(a),'#ffffffdd',1.8)
    }
    ; line(hx,by,hx,hy-116,'#ffffffdd',1.8)
  }
  if(t>.6)for(let i=0;i<8;i++){ const f=(t*2.4+noise(i))%1; at(28+noise(i+3)*230,35+f*150,1,f*8,()=>{ oval(0,0,5,4,'#ff6f91',ink,1); line(0,3,0,13,'#46a85c',2) }) }
  k.chips(hx,150,span(t,HIT,.62),20,115,['#dff7ff',gold,'#3c4968']); k.dust(hx,180,span(t,HIT,.57),75,'#d9bfcf')
  k.flash(t,HIT)
}

// 3. The camera adds ten pounds and four thousand degrees.
const overexposed:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,burnt=t>=HIT,fall=u(.54,.6)
  k.shake(t,HIT,4)
  k.back('#1b1247','#452772','#7c3b7a')
  for(let i=0;i<7;i++)box(60+i*40,22,34,60,i%2?'#ffffff0f':'#ffffff1c')
  for(let i=0;i<6;i++)k.star(80+i*40,50,11,'#ffd76b77')
  k.ground(178,'#30204d','#130c25')
  shape('M145 178 L215 178 L278 280 L82 280Z','#c42a42'); line(145,178,82,280,gold,3); line(215,178,278,280,gold,3)
  for(const x of [122,238]){ line(x,180,x,132,ink,7); line(x,180,x,132,gold,4); oval(x,130,6,6,gold,ink,2) }
  if(!burnt||t<.485)k.curve(-10,154,60,175,122,139,'#d32f55',6),k.curve(370,154,300,175,238,139,'#d32f55',6)
  // The star
  const pose=sin(t*24)
  const shades=(y:number)=>shape(`M-24 ${y-7} L24 ${y-7} L21 ${y+7} Q9 ${y+13} 3 ${y} L-3 ${y} Q-9 ${y+13} -21 ${y+7}Z`,'#11152a',ink,2)
  const mane=(col:string)=>shape('M-18 -84 C-33 -70 -33 -47 -28 -40 C-46 -51 -43 -108 -13 -117 C16 -128 43 -104 38 -66 C38 -53 34 -45 27 -40 C33 -61 29 -82 17 -91 Q-1 -103 -18 -84Z',col,ink,2.6)
  if(!burnt)pin(180,182,1.12,{a:pose*.05,mood:t<.38?'smug':'happy',hands:[-39,-73,mix(26,40,sat(pose)),-24-pose*14],front:()=>{
    mane('#ffd55b'); shades(-87); line(-15,-90,-9,-84,'#ff7ac0',2.4); line(5,-90,11,-84,'#ff7ac0',2.4)
    for(let i=0;i<11;i++){ const q=i/10*PI; oval(-cos(q)*27,-46+sin(q)*18,7,7,i%2?'#ff5a9b':'#ff8fbd',ink,1.2) }
  }})
  else if(fall<1){
    // Well done
    k.clip(60,mix(0,185,fall),240,300,()=>pin(180,182,1.12,{tone:['#4b434f','#2a2430','#120f18'],mood:'none',hands:[-39,-73,40,-24],front:()=>{ mane('#1d1822'); for(const s of [-1,1])oval(s*8,-85,6,t>.5?6:1,white); if(t>.5)for(const s of [-1,1])oval(s*8,-85,2,2,ink) }}))
  }
  if(burnt){
    const h=mix(0,1,fall)
    if(h>0){
      shape(`M126 184 Q148 ${184-15*h} 160 ${184-31*h} Q180 ${184-59*h} 202 ${184-29*h} Q217 ${184-13*h} 236 184Z`,k.vertical(130,184,'#7c7482','#352e3b'),ink,3)
      for(let i=0;i<12;i++)oval(144+noise(i)*74,181-noise(i+5)*18*h,3,2,i%2?'#a29aa7':'#1d1822')
      for(const s of [-1,1])shape(`M${180+s*52} 190 l0 0`.replace(/ l0 0/,'')+` L${180+s*52+14} 190 L${180+s*52+12} 181 L${180+s*52+2} 176Z`,red,ink,2)
    }
    at(180,mix(84,137,fall*fall)+(fall===1?sin(t*18)*1.2:0),1.25,fall*.1,()=>{ shades(0); if(t>.6)k.star(-12,-3,9*abs(sin(t*30)),white) })
    for(let i=0;i<5;i++){ const f=(t*3+i/5)%1; k.fade(.55*(1-f),()=>oval(160+i*10+sin(f*7+i)*8,mix(120,40,f),7+f*12,6+f*10,'#c6bccb')) }
  }
  // Freelance journalism
  const crew:[number,number,number][]=[[20,186,.82],[66,197,.95],[340,186,.82],[294,197,.95]]
  crew.forEach(([x,y,s],i)=>{
    const side=x<180?1:-1,lean=side*(.08+.1*u(.3,.42)),lens=s*105
    pin(x,y,s,{suit:['#4f5f88','#6b5140'][i%2],a:lean,mood:burnt?(t<.6?'panic':'joy'):'none',look:side,hands:burnt&&t>.6?[-31,-83+sin(t*50+i)*7,31,-83-sin(t*50+i)*7]:[-12,-78,12,-78],front:()=>{
      if(!burnt||t<.5){ box(-21,-101,42,27,ink); box(-18,-98,36,21,'#59657f'); oval(side*3,-87,12,12,'#1a2236',white,2.5); oval(side*3,-87,5,5,'#8dd5ff'); box(6*side-6,-109,12,8,'#dbe7f5') }
    }})
    if(!burnt){ const j=jolt(t,.1+i*.075,.05); if(j>0){ k.burst(x+side*14,y-lens-5,25*j,white,i); k.fade(j*.18,()=>shape(`M${x} ${y-lens} L180 60 L180 180Z`,white)) } }
  })
  const j=jolt(t,HIT,.09); if(j>0)k.fade(j*.86,()=>box(-60,-60,480,390,'#fffdf2'))
}

// 4. He won the door.
const doorPrize:Scene=(k,t)=>{
  const {c,box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,down=span(t,.395,HIT),slammed=t>=HIT
  k.shake(t,HIT,10)
  k.back('#7b1fa0','#e0408f','#ff9a5c')
  for(let i=0;i<13;i++)at(180,95,1,i*PI/6.5+t*.6,()=>shape('M0 0 L-24 -330 L24 -330Z','#ffffff12'))
  k.ground(176,'#5a2387','#1f0d3d')
  const cols=['#23a6a0','#f2b632','#3c78d8']
  const door=(x:number,n:number)=>{ box(-39,-126,78,126,ink); box(-35,-122,70,122,k.vertical(-122,0,cols[n],'#2f2260')); for(const y of [-116,-58])shape(`M-26 ${y} L26 ${y} L26 ${y+47} L-26 ${y+47}Z`,null,'#ffffff55',2.5); oval(0,-68,20,20,white,ink,3); k.label(String(n+1),0,-67,28,ink); oval(27,-48,4,4,gold,ink,1.5) }
  for(const [n,x] of [[0,91],[1,190],[2,289]] as const){
    box(x-46,42,92,138,'#ffe28a'); shape(`M${x-46} 42 L${x+46} 42 L${x+46} 180 L${x-46} 180Z`,null,ink,3)
    for(let i=0;i<9;i++)oval(x-42,48+i*16,2.8,2.8,(i+floor(t*24))%2?white:red),oval(x+42,48+i*16,2.8,2.8,(i+floor(t*24))%2?white:red)
    if(n!==1)at(x,180,1,0,()=>door(x,n))
  }
  box(151,54,78,126,'#1a0d33')
  if(t>.39){
    k.fade(u(.4,.5),()=>{ box(151,54,78,126,'#fff3b0'); for(let i=0;i<10;i++)at(190,125,1,i*PI/5+t*2,()=>k.clip(-39,-71,78,126,()=>shape('M0 0 L-10 -95 L10 -95Z','#ffcf4a'))) })
  }
  const drive=u(.53,.6),bounce=t>.6?abs(sin(t*44))*3:0
  if(t>.41){
    at(mix(190,190,drive),mix(150,162,drive)-bounce,mix(.55,1.12,drive),0,()=>{
      // First prize, for staff
      if(drive>.55)ball(6,-43,26,{tone:teal,suit:'#f7f0ff',mood:'joy',hands:[-68,14,58,-42+sin(t*44)*12],front:()=>{ shape('M-14 24 L0 31 L14 24 L14 40 L0 33 L-14 40Z',red,ink,2) }})
      shape('M-66 -9 Q-65 -27 -40 -29 L-25 -30 L-17 -48 L-10 -48 L-5 -29 L41 -31 Q67 -28 67 -7Z',k.vertical(-48,-6,'#ff8f7d','#e0263c','#85143a'),ink,3)
      shape('M-23 -30 L-15 -46 L-11 -46 L-8 -30Z','#bff1ff',ink,1.5); line(-60,-17,63,-17,'#ffffff99',2.5)
      for(const x of [-41,41]){ oval(x,-5,14,14,'#1b1b2b',ink,3); oval(x,-5,6,6,'#dbe3ee') }
      oval(-62,-19,4,5,'#fff7b0',ink,1.5)
    })
  }
  const dx=190
  if(!slammed){
    const pick=t<.25?sin(t*45):0
    pin(dx+3,187,.88,{mood:t<.25?'ok':t<.39?'joy':'panic',look:pick,up:t>.39?-1:0,a:t>.39?-.05:0,hands:t<.25?[-14,-60,32,-18]:t<.39?[-31,-85+sin(t*80)*4,31,-85-sin(t*80)*4]:[-36,-70,36,-70],front:()=>{ box(-13,-40,26,15,'#ffe57a'); k.label('PAT',0,-32,11,ink,23) }})
    c.save(); c.translate(dx,180+down*7); c.scale(1+down*.18,1-down*.55)
    if(down>0||t<.395){ if(t>=.395)door(dx,1) }
    c.restore()
    if(t<.395){ k.clip(151,54,78,126,()=>{ at(dx,180,1,0,()=>door(dx,1)) }); pin(dx+3,187,.88,{mood:t<.25?'ok':'joy',look:pick,hands:t<.25?[-14,-60,32,-18]:[-31,-85+sin(t*80)*4,31,-85-sin(t*80)*4],front:()=>{ box(-13,-40,26,15,'#ffe57a'); k.label('PAT',0,-32,11,ink,23) }}) }
  } else {
    // Gift-wrapped where it lies
    shape('M137 171 L244 171 L268 194 L112 194Z',cols[1],ink,3.5); shape('M112 194 L268 194 L268 201 L112 201Z','#8f6414',ink,2.5)
    shape('M184 171 L197 171 L200 201 L180 201Z',red); k.arm(116,193,94,mix(188,158,u(.54,.6))+sin(t*38)*3,'#f8efd3',6); oval(277,195,9,5,red,ink,2); oval(291,196,9,5,red,ink,2)
    if(t>.55){ for(const s of [-1,1])shape(`M190 177 L${190+s*24} 167 L${190+s*22} 185Z`,red,ink,2.5); oval(190,177,6,6,'#ff8d78',ink,2) }
    if(drive>.5)at(190,162-bounce,1.12,0,()=>{ shape('M-66 -9 Q-65 -27 -40 -29 L41 -31 Q67 -28 67 -7Z',k.vertical(-31,-6,'#ff6b61','#c21d3b','#85143a'),ink,3); line(-60,-17,63,-17,'#ffffff99',2.5); for(const x of [-41,41]){ oval(x,-5,14,14,'#1b1b2b',ink,3); oval(x,-5,6,6,'#dbe3ee') } oval(-62,-19,5,6,'#fff7b0',ink,1.5) })
  }
  const leave=u(.47,.54)
  if(leave<1)ball(mix(48,185,leave),mix(142,120,leave)-sin(leave*PI)*70,33,{tone:teal,suit:'#f7f0ff',legs:true,mood:t<HIT?'happy':'joy',look:.8,hands:[-59,20,52,t<HIT?2:-40],front:()=>{ shape('M-14 24 L0 31 L14 24 L14 40 L0 33 L-14 40Z',red,ink,2); if(t<HIT){ line(52,2,43,-8,ink,9); oval(41,-11,8,8,'#b8c4d8',ink,2) } }})
  k.dust(190,192,span(t,HIT,.6),120,'#ffd9ef'); k.chips(190,185,span(t,HIT,.64),18,110,['#f2b632',white,red])
  if(t>.52)k.confetti(t,30)
  k.flash(t,HIT)
}

// 5. The judge has scored himself very highly.
const missConduct:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,won=t>=HIT,rise=u(HIT,.55)
  k.shake(t,HIT,4)
  k.back('#5a164f','#b2386e','#f08a79')
  for(let i=0;i<10;i++)box(i*42-24,-20,21,205,i%2?'#7f1f5b88':'#d04d7a55')
  k.curve(-20,8,90,58,180,16,gold,5); k.curve(180,16,270,58,380,8,gold,5)
  k.ground(181,'#7b2b5b','#250f2e')
  for(let i=0;i<14;i++)oval(i*28,188,5,5,(i+floor(t*26))%2?'#fff3b8':'#d78a34',ink,1.5)
  const beam=won?mix(300,276,rise):t<.36?125+sin(t*30)*92:mix(125+sin(.36*30)*92,125,u(.36,.41))
  const hairs=['#ffd55b','#8c3b22','#2c2440'],gowns=['#38a5a0','#e8b23c','#7a59d1']
  ;[45,117,189].forEach((x,i)=>{
    const mad=t>.56
    pin(x-(won?rise*7:0),183,.93,{suit:gowns[i],mood:t<HIT?(['happy','ok','joy'] as const)[i]:mad?'angry':'panic',look:won?1:.2,a:mad?sin(t*50+i)*.05:0,hands:mad?[-31,-22,34,-88+sin(t*52+i*2)*11]:t<.3?[-31,-20,31,-82+sin(t*42+i)*5]:[-12,-52,12,-52],front:()=>{
      if(i===0)shape('M-19 -80 C-40 -58 -38 -40 -31 -34 C-49 -46 -43 -110 -9 -115 C24 -122 42 -91 33 -35 C26 -52 32 -80 18 -92 Q-3 -101 -19 -80Z',hairs[0],ink,2.4)
      if(i===1){ shape('M-20 -84 Q-26 -112 0 -113 Q26 -112 21 -84 Q10 -99 -20 -84Z',hairs[1],ink,2.4); oval(0,-123,15,14,hairs[1],ink,2.4) }
      if(i===2){ for(const s of [-1,1])oval(s*24,-92,11,16,hairs[2],ink,2.4); shape('M-20 -88 Q-22 -114 0 -114 Q22 -114 20 -88 Q0 -105 -20 -88Z',hairs[2],ink,2.4) }
      shape('M-19 -46 L-11 -52 L25 -17 L20 -8Z',white,ink,1.8)
      if(mad){ line(34,-88+sin(t*52+i*2)*11,42,-108+sin(t*52+i*2)*11,'#3ba65e',4); for(let q=0;q<3;q++)oval(35+q*7,-111+sin(t*52+i*2)*11-(q%2)*5,6,6,['#ff6f91',gold,'#ff9f5c'][q],ink,1.3) }
    }})
  })
  k.fade(.36,()=>shape(`M${beam-13} -20 L${beam+13} -20 L${beam+52} 186 L${beam-52} 186Z`,'#fff7c2')); k.fade(.36,()=>oval(beam,186,52,9,'#fff7c2'))
  // The panel, chaired by its winner
  const jx=mix(303,280,rise),jy=mix(124,112,rise)-(won?sin(rise*PI)*45:0)-(t>.6?abs(sin(t*26))*4:0)
  ball(jx,jy,mix(34,43,rise),{tone:violet,suit:won?'#ff77aa':'#2a294b',legs:won,mood:t<HIT?(t<.32?'flat':'smug'):'joy',look:-.8,
    hands:won?[-38,34,55,t>.6?-37+sin(t*36)*9:-28]:[-57,18,57,18],front:()=>{
      if(won){
        shape('M-39 -23 C-73 1 -62 36 -51 43 C-88 30 -80 -57 -26 -64 C34 -77 85 -46 66 43 C55 17 65 -10 40 -26 Q0 -43 -39 -23Z','#ffd55b',ink,3.4)
        shape('M-25 -56 L-30 -82 L-13 -69 L0 -92 L13 -69 L30 -82 L25 -56Z',gold,ink,3); for(const q of [-14,0,14])oval(q,-62,3.5,3.5,['#59d4e8',red,'#59d4e8'][(q+14)/14],ink,1)
        shape('M-46 7 L-35 -1 L38 39 L28 47Z',white,ink,2.4); k.curve(21,2,26,15,21,25,'#8fe3ff',4)
        for(let i=0;i<5;i++)oval(-54+i*8,27-(i%2)*8,8,8,['#ff5d78',gold,white][i%3],ink,1.7)
      }
      at(0,10,1,0,()=>k.stache(1,'#38202c'))
    }})
  if(!won||rise<.5){ box(258,139,90,47,ink); box(261,142,84,41,'#f6d3dc'); k.label('JUDGE',303,163,19,'#7f1f5b',74) }
  if(t>.17&&t<HIT)at(259,123,u(.17,.23),-.08,()=>{ box(-17,-20,34,29,ink); box(-15,-18,30,25,white); k.label(t<.33?'2':'ME',0,-5,t<.33?22:18,red,28) })
  if(won)k.confetti(t,34)
  k.flash(t,HIT)
}

// 6. The tide brought back a star. The press came for the crab.
const washedUp:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,stomp=t>=HIT
  k.shake(t,HIT,6)
  k.back('#54bfe0','#bfe9dd','#ffe3a8')
  oval(286,40,24,24,'#fff5b5'); oval(286,40,36,36,'#fff5b544')
  box(-60,102,480,60,k.vertical(102,162,'#1f86b5','#4fc7c2')); for(let i=0;i<14;i++)line((i*57+t*40)%420-30,108+i%5*9,(i*57+t*40)%420-8,108+i%5*9,'#ffffff77',2)
  const wave=t<.12?u(0,.12):1-u(.12,.27)
  k.ground(147,'#f0cf87','#a9743f')
  shape(`M-60 147 Q60 ${152+wave*36} 180 ${149+wave*40} Q300 ${152+wave*42} 420 147Z`,'#5fd0cc',white,4)
  for(let i=0;i<20;i++)oval(noise(i)*360,166+noise(i+4)*90,2,1.3,'#a9743f77')
  const crabHop=t>.56?abs(sin(t*34))*5:0
  // Local talent
  at(64,171-crabHop,1.35,0,()=>{
    for(const s of [-1,1]){ for(let i=0;i<3;i++)k.curve(s*17,-6+i*3,s*(31+i*2),-13+i*5,s*(33+i),4+i*2,ink,4.5); k.curve(s*20,-14,s*38,-20,s*33,-35-(t>.56?sin(t*34+s)*4:0),ink,8); k.curve(s*20,-14,s*38,-20,s*33,-35-(t>.56?sin(t*34+s)*4:0),'#ef5a37',4.5); shape(`M${s*33} -34 Q${s*18} -48 ${s*29} -58 L${s*33} -46 L${s*42} -57 Q${s*50} -43 ${s*33} -34Z`,'#ef5a37',ink,2.4) }
    oval(0,-9,26,17,k.radial(-8,-16,34,'#ff9a68','#ef5a37','#a72b26'),ink,2.8)
    at(0,-15,.95,0,()=>k.face(t<HIT?'flat':t<.58?'ok':'smug',t<.55?.8:0,0,'#ef7047'))
    if(t>.58)shape('M-17 -21 L17 -21 L14 -11 Q7 -7 2 -15 L-2 -15 Q-7 -7 -14 -11Z',ink)
  })
  // Regional mascot, 1987 to 1988
  const x=mix(425,288,u(.01,.14)),pose=u(.25,.31)*(stomp?0:1)
  at(x,stomp?168:mix(170,136,pose),1,stomp?0:mix(-1.35,0,pose),()=>{
    if(stomp)k.c.scale(1.15,mix(.35,.78,u(.49,.58)))
    at(0,0,1,0,()=>{ k.c.beginPath(); for(let i=0;i<10;i++){ const r=i%2?38:62,a=-PI/2+i*PI/5; k.c.lineTo(cos(a)*r,sin(a)*r) } k.c.closePath(); k.paint(k.radial(0,0,62,'#ffe898','#dba448'),ink,3.5) })
    ball(0,2,31,{tone:crimson,mood:t<.24?'dead':stomp?'sad':'joy',look:stomp?-.9:.8,hands:stomp?[-70,30,68,30]:pose>.5?[-72,-38+sin(t*70)*11,72,-38-sin(t*70)*11]:[-66,22,66,22]})
    k.curve(-35,-29,-9,-52,18,-35,'#2d8b58',7); k.curve(18,-35,36,-24,31,2,'#2d8b58',7)
    if(stomp)at(4,-13,1,.15,()=>{ oval(0,0,10,15,'#6b482d77'); oval(1,21,8,7,'#6b482d77') })
  })
  if(t>.62)at(295,mix(80,136,u(.62,.67)),1.2,0,()=>{ oval(0,-10,18,11,white,ink,2.3); oval(-15,-22,9,9,white,ink,2.3); shape('M-23 -23 L-37 -18 L-22 -16Z','#ff9e35',ink,1.8); oval(-17,-24,1.8,1.8,ink); shape('M1 -14 Q20 -20 27 -7 Q11 -2 1 -14Z','#a9b5c4',ink,2); line(-3,0,-3,8,'#ff9e35',3); line(5,0,5,8,'#ff9e35',3) })
  // News crew hurries toward him, then onward
  const run=span(t,.29,.56)
  if(run>0){
    const go=(d:number,end:number)=>mix(410+d,end,sat(run*1.06))
    const mv=run<.95,hop=(px:number)=>abs(px-288)<48?30*(1-abs(px-288)/48):0
    const a=go(0,146),b=go(62,205)
    pin(a,184-hop(a),.86,{suit:'#cc4359',tie:gold,mood:'happy',look:-1,a:mv?-.13:0,walk:mv?t*125:undefined,hands:[-45,-46,31,-21],front:()=>{ line(-45,-46,-54,-49,ink,9); oval(-57,-50,8,8,'#aeb9d0',ink,2); shape('M-20 -88 Q-24 -114 2 -114 Q26 -111 20 -90 Q8 -101 -20 -88Z','#5b3426',ink,2) }})
    pin(b,186-hop(b),.92,{suit:'#4b5a80',mood:'smug',look:-1,a:mv?-.13:0,walk:mv?t*125+2:undefined,hands:[-24,-70,12,-72],front:()=>{ box(-41,-103,46,27,ink); box(-38,-100,40,21,'#66738f'); shape('M-41 -96 L-55 -103 L-55 -75 L-41 -82Z','#2b3550',ink,2); oval(-27,-109,9,9,'#3b4766',ink,2); oval(-8,-109,9,9,'#3b4766',ink,2); if(t>.56)oval(-1,-90,3,3,red) }})
  }
  if(t>.56)k.fade(.2,()=>shape('M160 98 L16 112 L18 184 L118 184Z','#fffbd0'))
  if(t>.6){ const j=jolt((t*1)%1,.7,.05); if(j>0)k.burst(95,104,18*j,white) }
  k.dust(288,186,span(t,HIT,.6),64,'#f7dfa6')
}

// 7. Studio audience sourced from aisle six.
const canned:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  if(t<HIT){
    k.shake(t,.36,8)
    k.back('#f0b95c','#e98f5b'); for(let i=0;i<14;i++)box(i*28-10,0,12,180,'#ffffff1c')
    k.ground(178,'#8b4f36','#3d221f')
    box(238,48,72,54,ink); box(243,53,62,44,'#8ad2ee'); oval(290,65,8,8,'#fff3a0'); line(274,53,274,97,ink,3)
    shape('M176 178 L176 126 Q178 108 197 108 L322 108 Q341 108 342 126 L342 178Z','#3c8d86',ink,3.5); box(192,141,135,28,'#55b3a7'); line(260,142,260,168,ink,2); shape('M166 178 L166 139 Q180 128 192 141 L192 178Z','#2f746f',ink,3); shape('M328 178 L328 141 Q341 128 353 139 L353 178Z','#2f746f',ink,3)
    // Father knows gravity
    const walk=u(.02,.2),slip=span(t,.23,.36),down=t>=.36
    oval(141,176,10,10,k.radial(138,172,14,'#fff','#ef5a47','#8f1630'),ink,2.5)
    const x=mix(30,120,walk)+slip*18,y=182-sin(slip*PI)*62
    pin(x,down?181:y,.98,{a:down?-1.42:-slip*1.42-slip*0,suit:'#b9483f',tie:gold,mood:down?'dead':slip>0?'panic':'joy',look:.8,walk:walk<1?t*105:slip>0&&!down?t*140:undefined,hands:slip>0?[-38,-68,38,-68]:[-31,-16,37,-51]})
    // Roast, airborne
    const cx=slip>0?mix(155,46,slip):x+38,cy=slip>0?120-sin(slip*PI)*88+slip*40:123
    at(cx,down?160:cy,1,down?-.2:slip*6,()=>{ if(down)shape('M-24 7 Q-27 -21 0 -23 Q27 -21 24 7Z','#ffe6f0',ink,2.5); else { oval(0,7,29,6,'#dfe7ef',ink,2.5); box(-20,-17,40,24,'#ffb2cf'); shape('M-20 -17 L20 -17 L20 7 L-20 7Z',null,ink,2.5); shape('M-20 -17 Q-13 -7 -7 -15 Q0 -4 7 -15 Q14 -7 20 -17Z',white); for(const q of [-9,0,9])line(q,-17,q,-27,gold,3) } })
    if(t>.36)for(let i=0;i<5;i++)at(125+i*46,54+sin(i*8)*17,u(.36+i*.012,.4+i*.012),-.25+i*.12,()=>k.label('HA',0,0,29+i%2*9,white,60,'Impact, sans-serif',ink))
    k.dust(135,180,span(t,.36,.45),65,'#ffe1bd')
    return
  }
  // Reverse angle
  k.shake(t,HIT,4)
  k.back('#120d2b','#30204d','#513156')
  k.fade(.25,()=>{ shape('M20 -20 L60 -20 L340 360 L130 360Z','#ffe7a0'); shape('M300 -20 L340 -20 L230 360 L20 360Z','#ffe7a0') })
  const can=(x:number,y:number,s:number,n:number,open=0)=>{
    const laugh=sin(t*52+n*1.9)
    at(x,y-abs(laugh)*4,s,laugh*.07,()=>{
      shape('M-25 -62 L25 -62 L25 0 Q0 9 -25 0Z',k.c&&['#e2514a','#3a9f93','#eda73d','#7c5fd0'][n%4],ink,3)
      shape('M-25 -52 L-25 -62 L25 -62 L25 -52 Q0 -44 -25 -52Z','#d8e2ee',ink,2); shape('M-25 -8 Q0 1 25 -8 L25 0 Q0 9 -25 0Z','#aab7ca',ink,2)
      line(-18,-45,-18,-10,'#ffffff77',4)
      if(open===0){ oval(0,-62-max(0,laugh)*3,25,7,'#edf4fb',ink,2.5); oval(3,-64-max(0,laugh)*3,6,2.5,null,ink,1.8) } else oval(0,-62,25,7,'#1a1426',ink,2.5)
      at(0,-34,1.25,0,()=>k.face('joy'))
    })
  }
  for(const [row,y,s,n] of [[0,80,.78,7],[1,125,.96,6]] as const){
    for(let i=0;i<n;i++)can(180+(i-(n-1)/2)*(row?61:52),y,s,i+row*3)
    box(-60,y+2,480,17,'#74344e'); line(-60,y+2,420,y+2,ink,3)
  }
  const pop=u(.53,.61)
  for(const x of [48,312])can(x,184,1.24,x)
  for(const x of [113,247])can(x,186,1.24,x+1)
  // Fresh batch
  if(pop>0)k.clip(100,-30,160,140,()=>pin(180,mix(178,140,pop),.76,{mood:'joy',hands:[-32,-73+sin(t*50)*8,32,-73-sin(t*50)*8]}))
  can(180,187,1.42,2,pop>0?1:0)
  at(180+mix(0,54,pop),mix(97,88,pop),1,mix(0,1.15,pop),()=>{ if(pop>0)oval(0,0,35,8,'#edf4fb',ink,3) })
  const op=t<.55?u(.47,.52):1-u(.55,.6)
  if(op>0)at(mix(330,216,op),94+sin(t*110)*3,1.2,-.3,()=>{ line(0,0,57,-17,ink,15); line(0,0,57,-17,red,10); line(0,3,57,13,ink,15); line(0,3,57,13,red,10); oval(-3,0,11,11,'#cbd6e6',ink,3); oval(-3,0,3,3,ink) })
  for(let i=0;i<4;i++){ const f=(t*2.7+i/4)%1; k.fade(sin(f*PI),()=>at(138+i*58+sin(i*9)*10,43-f*22,.7+f*.4,sin(i*4)*.25,()=>k.label('HA',0,0,27,gold,60,'Impact, sans-serif',ink))) }
}

// 8. The other man is six tons and load-bearing.
const homewrecker:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,gone=t>=.475
  k.shake(t,HIT,11)
  k.back('#ff9b6b','#ffd29a','#fff0c8'); oval(292,52,25,25,'#fff8cf')
  for(let i=0;i<5;i++){ const x=i*88-20; shape(`M${x} 178 L${x} 143 L${x+27} 119 L${x+54} 143 L${x+54} 178Z`,'#c97e68') }
  k.ground(180,'#79a85a','#2f4a38')
  const reveal=u(.33,.38),swing=t<HIT-.045?0:ease(span(t,HIT-.045,.5))
  if(!gone){
    box(-60,180,480,150,k.vertical(180,270,'#9a6242','#3d221f')); line(-60,180,420,180,ink,3)
    box(10,14,340,166,ink); box(14,18,332,160,k.vertical(18,178,'#f7d0c5','#dc9890')); for(let i=0;i<16;i++)for(let j=0;j<6;j++)oval(24+i*21,32+j*27,2.6,2.6,'#c86f7d66')
    box(14,168,332,12,'#8b4f36')
    box(24,68,57,111,ink); box(28,72,49,107,'#6fc0d8'); oval(65,125,3,3,gold)
    // Wardrobe with a structural issue
    const rattle=t<.33&&t>.14?sin(t*180)*3:0
    at(286+rattle,179,1,0,()=>{ box(-47,-139,94,139,ink); box(-43,-135,86,132,reveal>0?'#2b1420':'#8b4f28'); if(reveal===0){ line(0,-134,0,-4,ink,3); for(const s of [-1,1]){ oval(s*7,-66,3.5,3.5,gold,ink,1); shape(`M${s*13} -125 L${s*36} -125 L${s*36} -82 L${s*13} -82Z`,null,'#4b2718',2.5) } k.curve(0,-3,11,5,19,-3,'#444b61',5) } else for(const s of [-1,1])shape(`M${s*43} -135 L${s*(43+27*reveal)} -145 L${s*(43+27*reveal)} 6 L${s*43} -3Z`,'#a3602f',ink,3) })
  }
  const lover=(x:number,y:number,a:number,mood:Mood)=>{
    k.c.setLineDash([9,6]); line(x-sin(a)*8,y-40,180+(x-180)*.42,-30,ink,8); line(x-sin(a)*8,y-40,180+(x-180)*.42,-30,'#aab5c9',4.5); k.c.setLineDash([])
    box(x-9,y-52,18,14,'#7d899f'); ball(x,y,43,{tone:coal,a,mood,look:-.7,hands:[-61,11,61,11],front:()=>{
      shape('M-48 15 Q0 29 48 15 Q38 50 0 50 Q-38 50 -48 15Z',white,ink,2.6); for(const [q,v] of [[-25,31],[0,37],[25,31]])shape(`M${q} ${v+7} Q${q-13} ${v-3} ${q-5} ${v-7} Q${q} ${v-7} ${q} ${v-2} Q${q} ${v-7} ${q+5} ${v-7} Q${q+13} ${v-3} ${q} ${v+7}Z`,red)
      for(const [q,v,b] of [[32,-20,.4],[-37,1,-.3]])at(q,v,1,b,()=>shape('M-8 0 Q-3 -6 0 -3 Q3 -6 8 0 Q0 7 -8 0Z','#ff4f7f'))
    }})
  }
  const dist=u(.5,.6)
  if(gone){
    // One doorframe survives
    shape('M51 184 L51 60 L123 60 L123 184 L113 184 L113 70 L61 70 L61 184Z','#f5e2c6',ink,3)
    for(let i=0;i<17;i++)at(144+i*13,181-noise(i)*17*dist,1,i*1.3,()=>{ box(-13,-8,26,16,ink); box(-11,-6,22,12,['#dc9890','#8b4f36','#f7d0c5','#a94b41'][i%4]) })
  }
  // Head of a formerly standing household
  const hat=()=>{ k.fedora(-100,.72,'#7a5640','#3b2922') }
  const hx=mix(-25,86,u(.03,.16))
  pin(hx,183,.93,{suit:'#60708f',tie:red,walk:t<.16?t*95:undefined,mood:t<.32?'joy':t<HIT?'flat':t<.58?'panic':'flat',look:.9,hands:[-33,-15,34,t<.32?-55:t<.6?-45:-26],front:()=>{ hat(); const y=t<.32?-55:t<.6?-45:-26; at(35,y,1,t>.6?1.8:.2,()=>{ for(const q of [-1,0,1]){ line(0,8,q*8,-12,'#3c9150',3); if(t<.5||q===0)oval(q*9,-15,7,7,['#ff6f91',gold,'#ff6f91'][q+1],ink,1.5) } }) }})
  if(!gone){ const x=mix(286,152,swing); if(reveal>0)lover(x,mix(116,111,swing),swing*.35,t<.41?'smug':'happy') }
  if(!gone){ const nerv=t>.12; pin(195,183,.93,{a:swing*-.1,mood:t>.4?'joy':nerv?'panic':'ok',look:t<.33?(sin(t*42)>0?1:-1):.9,hands:t>.33?[-14,-58,14,-58]:[-32,-20,32,-20],front:()=>k.bob()}) }
  else {
    const a=sin((t-.5)*13)*.23*(1),x=238+a*150,y=134-abs(a)*27
    lover(x,y,-a*.8,'joy')
    at(x-3,y-36,.72,-a,()=>pin(0,10,.92,{mood:'joy',look:-.6,legs:true,walk:t*20,hands:[-36,-84+sin(t*48)*9,23,-28],front:()=>k.bob()}))
    for(let i=0;i<4;i++){ const f=(t*2+i/4)%1; k.fade(1-f,()=>at(x+44+i*11,y-50-f*35,.8+f*.5,0,()=>shape('M0 9 Q-17 -4 -7 -9 Q0 -10 0 -3 Q0 -10 7 -9 Q17 -4 0 9Z','#ff4f7f',ink,1.5))) }
  }
  k.dust(190,181,span(t,HIT,.61),180,'#f3dbc4'); k.chips(190,130,span(t,HIT,.68),32,170,['#dc9890','#8b4f36','#f7d0c5','#a94b41'])
  k.flash(t,HIT)
}

// 9. The host hopes it was a rhetorical question.
const popQuiz:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,shown=t>=HIT,flee=u(.52,.58)
  k.shake(t,.555,8)
  k.back('#0f4b67','#1f8b94','#7fd0b0')
  for(let i=0;i<10;i++)for(let j=0;j<5;j++)oval(i*42-5+j%2*21,24+j*35,9,9,'#ffffff14')
  k.ground(180,'#24526b','#0c1f36')
  k.label('WHO DAD?',232,37,31,gold,190,'Impact, sans-serif',ink)
  const lit=floor(t*26)%3
  ;[170,239,308].forEach((x,i)=>{
    const on=!shown&&lit===i
    if(on)k.fade(.35,()=>shape(`M${x-10} 45 L${x+10} 45 L${x+34} 182 L${x-34} 182Z`,'#fff4b0'))
    pin(x,158,.76,{suit:['#b3473f','#4b63a8','#7a5b9e'][i],mood:shown?(t<.55?'ok':'joy'):on?'panic':'sad',look:shown?-1:-.4,hands:t>.55?[-32,-86+sin(t*46+i)*7,32,-86-sin(t*46+i)*7]:shown?undefined:[-17,-76,17,-76],front:()=>{ if(i===1)shape('M-20 -88 Q-19 -113 0 -113 Q19 -113 20 -88 Q0 -98 -20 -88Z','#d9893c',ink,2); if(i===2)k.fedora(-101,.62,'#403754',gold); if(!shown){ const f=(t*7+i/3)%1; oval(-18,-91+f*24,2.6,4,'#9fe8ff',ink,.8) } }})
    shape(`M${x-29} 137 L${x+29} 137 L${x+23} 186 L${x-23} 186Z`,on?gold:'#e9f3f2',ink,3); k.label(String(i+1),x,162,28,on?red:'#24526b')
  })
  // Exit, unscripted
  if(flee>.72)at(8,132,1,0,()=>{ k.c.beginPath(); for(let i=0;i<18;i++){ const r=i%2?37:48; k.c.lineTo(cos(i*PI/9)*r,sin(i*PI/9)*r) } k.c.closePath(); k.paint('#ffd29a',ink,4) })
  const hx=mix(49,-65,flee)
  if(flee<1)ball(hx,130,37,{tone:violet,suit:'#292c55',tie:gold,legs:true,walk:flee>0?t*130:undefined,mood:t<HIT?'happy':t<.475?'ok':'panic',look:shown?.9:.8,hands:t<.52?[-59,20,57,shown?20:-8]:[-50,-40,54,-38],front:()=>{ at(0,9,1,0,()=>k.stache(1.35,'#3c2415')) }})
  if(flee>.4)at(49+sin(t*22)*8,mix(118,140,u(.54,.75)),1,sin(t*22)*.25,()=>k.stache(.98,'#3c2415'))
  // Exhibit A, eight pounds even
  const by=t>.58?-abs(sin(t*32))*5:0
  shape('M87 163 L133 163 L127 192 L93 192Z','#f4b8cf',ink,3)
  if(shown){
    ball(110,mix(156,138,u(HIT,.5))+by,28,{tone:violet,mood:t<.52?'ok':t<.6?'joy':'happy',look:-1,hands:t>.52?[-63,-20+sin(t*42)*10,48,8]:[-50,10,50,10],front:()=>{ at(0,9,1,0,()=>k.stache(1.45,'#3c2415')); k.curve(0,-48,14,-64,2,-68,ink,5) }})
    shape('M82 156 Q110 175 138 156 L134 178 Q110 186 86 178Z','#fff2c4',ink,3)
  } else at(110,150+sin(t*40)*1.5,1,0,()=>{ shape('M-31 13 Q-33 -26 0 -29 Q33 -26 31 13 Q0 25 -31 13Z','#fff2c4',ink,3); k.curve(-17,-8,0,3,18,-9,'#d9b780',2.5); k.label('?',0,-5,25,red) })
  const off=span(t,HIT,.58); if(off>0&&off<1)at(110+off*30,120-sin(off*PI*.8)*88,1,off*5,()=>shape('M-28 10 Q-16 -24 5 -13 Q29 -21 26 12 Q3 2 -28 10Z','#fff2c4',ink,2.5))
  k.chips(8,132,span(t,.555,.72),16,90,['#1f8b94','#7fd0b0',white]); if(t>.57)k.confetti(t,20)
  k.flash(t,HIT)
}

// 10. Side effects may include journalism.
const spinDoctor:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.back('#d7f2ee','#91cfc9','#5a9fa6')
  for(let i=0;i<11;i++)line(i*36,0,i*36,180,'#ffffff66',2); for(let i=0;i<6;i++)line(-60,i*32,420,i*32,'#ffffff66',2)
  k.ground(180,'#4c7f88','#19343f')
  k.shake(t,HIT,4)
  const spin=span(t,.19,.55),fast=t>.24&&t<.545,done=t>=.545
  const turns=spin<1?spin*spin*(3-2*spin)*PI*24:0
  const cx=164,cy=100
  // Reputation centrifuge
  shape('M137 184 L152 104 L176 104 L191 184Z','#72818f',ink,3.5); oval(cx,cy,66,66,'#edf5f5',ink,4); oval(cx,cy,58,58,done?'#fff2ad':'#b4c9cf',ink,2)
  at(cx,cy,1,turns,()=>{ for(let i=0;i<8;i++){ const a=i*PI/4; oval(cos(a)*61,sin(a)*61,3.5,3.5,i%2?red:gold,ink,1) } })
  const glow=u(.54,.6)
  if(done)for(let i=0;i<12;i++)at(cx,cy,1,i*PI/6+t*1.5,()=>shape(`M-7 -68 L7 -68 L0 ${-77-9*glow}Z`,gold))
  const bob=done?sin(t*24)*2:0
  ball(cx,cy+bob,45,{a:fast||!done?turns:0,tone:done?ember:['#c9b190','#87684a','#4c3426','#21150f'],mood:t<.19?'sad':done?(t<.6?'happy':'joy'):'panic',look:0,hands:done?[-34,31,34,31]:[-52,-24,52,-24],front:()=>{
    if(!done){ const m=1-span(t,.3,.52); for(const [x,y,r] of [[-28,-30,15],[27,23,17],[-25,27,13],[34,-20,11],[1,40,12]])oval(x,y,r*m,r*.8*m,'#553521',ink,1.5) }
    else { oval(0,-66,28,8,null,ink,9); oval(0,-66,28,8,null,'#fff0a0',5) }
  }})
  if(fast)for(let i=0;i<5;i++){ k.c.beginPath(); k.c.arc(cx,cy,23+i*9,turns+i,turns+i+2.2); k.paint(null,i%2?'#ffffffbb':'#55352199',5) }
  else if(!done)for(const y of [79,121]){ line(cx-48,y,cx+48,y,ink,9); line(cx-48,y,cx+48,y,'#c65445',5) }
  // The practitioner
  const crank=t*70*(fast||t>.17&&!done?1:0)
  line(83,122,107,113,ink,8); line(83,122,107,113,'#aab7c5',4); const gx=83+cos(crank)*11,gy=122+sin(crank)*11; line(83,122,gx,gy,ink,7); oval(gx,gy,5,5,red,ink,2)
  pin(43,184,1,{suit:'#ffffff',mood:t<.2?'smug':done?'smug':'happy',look:.9,hands:done?[-33,-20,40,-70]:[-31,-15,gx-43,gy-170],front:()=>{ shape('M-20 -98 Q0 -106 20 -98 L20 -92 Q0 -100 -20 -92Z','#4b5770',ink,1.5); oval(3,-107,10,10,'#d9edf6',ink,2.4); oval(3,-107,3,3,ink); k.curve(-14,-51,0,-22,14,-51,'#39495d',3.5); oval(0,-32,5,5,'#c7d4df',ink,2) }})
  // The press, thoroughly briefed
  const muck=u(.42,.52)
  ;[252,297,338].forEach((x,i)=>{
    pin(x,184+i%2*5,.8,{suit:['#8a4453','#46639a','#7c6a45'][i],mood:muck<.2?'ok':t<.6?'panic':'flat',look:-1,hands:[-28,-45,5,-47],front:()=>{
      box(-33,-60,22,26,ink); box(-31,-58,18,22,white); line(-28,-52,-17,-52,'#7e8ba0',2); line(-28,-46,-17,-46,'#7e8ba0',2)
      if(muck>0){
        for(const [q,y,r] of [[-14,-101,17],[9,-104,16],[-17,-37,15],[9,-23,19],[14,-58,13],[-9,-67,10],[-22,-49,9]])oval(q,y,r*muck,r*.78*muck,'#6b432a',null as unknown as undefined)
        for(let q=0;q<3;q++){ const h=(t*1.7+q*.37+i*.2)%1; oval(-14+q*13,-91+h*70,3.5*muck,7*muck,'#553521') }
      }
    }})
  })
  for(let i=0;i<34;i++){ const s=.29+noise(i)*.2,f=span(t,s,s+.075); if(f>0&&f<1){ const tx=240+noise(i+7)*115,ty=80+noise(i+12)*95; oval(mix(cx+44,tx,f),mix(cy-20+noise(i+2)*50,ty,f)-sin(f*PI)*28,5+noise(i+3)*6,4+noise(i+5)*4,'#6b432a',ink,1.2) } }
  if(done)for(let i=0;i<4;i++)k.star([101,222,115,214][i],[39,35,158,158][i],10*abs(sin(t*21+i)),white)
}

// 11. The procedure went up beautifully.
const facelift:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,off=t>=HIT
  k.shake(t,HIT,5)
  k.back('#ffd6da','#f3a4b5','#b96a91')
  for(let i=0;i<7;i++)box(i*56-16,24,3,156,'#ffffff55')
  at(0,68,1,0,()=>{ box(252,38,84,68,ink); box(256,42,76,60,'#fff6e8'); pin(277,96,.38,{hands:null,legs:false,mood:'sad'}); shape('M291 73 L303 73 L303 67 L312 76 L303 85 L303 79 L291 79Z',red,ink,1.5); pin(322,96,.38,{hands:null,legs:false,mood:'joy'}) })
  k.ground(181,'#7d4a74','#2c1a3a')
  const tug=u(.23,HIT),x=185
  const visage=(mood:Mood,droop:number)=>{
    oval(0,1,21,23,'#fff1d6',ink,2.5)
    at(0,-3+droop*3,1.08,0,()=>k.face(mood))
    for(const s of [-1,1]){ line(s*13,-6,s*19,-11,ink,2); line(s*12,-9,s*16,-14,ink,2); if(droop>0){ k.curve(s*3,5+droop*3,s*9,9+droop*3,s*13,4+droop*3,'#9b7c68',2.2); k.curve(s*12,13,s*18,18,s*11,22,'#9b7c68',2.2) } }
    shape('M-7 11 Q-3 7 0 10 Q3 7 7 11 Q0 17 -7 11Z','#e53d68',ink,1.4)
  }
  // The patient, resting
  const pat=t>.5?sin(t*52)*5:0
  pin(x,184,1.13,{mood:'none',hands:off?[-22,-82+pat,22,-82-pat]:[-34,-18,34,-18],a:off?sin(t*30)*.03:0,front:()=>{
    if(!off)at(0,-80-tug*13,1,0,()=>{ k.c.scale(1-tug*.18,1+tug*.42); visage(t<.23?'sad':'panic',1-tug) })
    shape('M-21 -84 C-39 -75 -35 -50 -30 -44 C-50 -55 -43 -109 -12 -116 C21 -124 45 -94 33 -45 C26 -57 33 -77 19 -91 Q0 -106 -21 -84Z','#d9dbe8',ink,2.6)
    if(off&&t>.63)at(0,-83,u(.63,.67),-.07,()=>{ box(-15,-15,30,30,ink); box(-13.5,-13.5,27,27,'#ffe45c'); line(-5,-5,-5,-1,ink,3.5); line(5,-5,5,-1,ink,3.5); k.curve(-7,4,0,10,7,4,ink,2.5) })
    for(let i=0;i<7;i++)oval(-18+i*6,-49+sin(i/6*PI)*8,4.3,4.3,white,ink,1.4)
  }})
  // Pulley and the attending surgeon
  line(120,-10,120,24,ink,4); line(x,-10,x,18,ink,4); for(const q of [120,x])oval(q,22,10,10,'#9caac0',ink,3)
  const pull=off?0:sin(t*60)*tug*3,dx=mix(74,58,tug)-(off?u(HIT,.5)*15:0)
  const free=u(HIT,.62),fx=x+free*106+sin(t*11)*6*free,fy=mix(74,56,free)+sin(t*17)*5*free
  if(!off){ line(x,24,x,58-tug*12,ink,3.5); line(120,14,x,14,ink,3.5); line(114,25,dx+34,126+pull,ink,3.5); shape(`M${x} ${51-tug*12} Q${x+12} ${58-tug*12} ${x} ${64-tug*12} Q${x-7} ${63-tug*12} ${x-6} ${57-tug*12}`,null,'#7d8ba3',4) }
  const fell=off&&t<.6
  ball(dx,fell?151:139,33,{tone:teal,suit:'#e8fbff',legs:!fell,a:fell?-1.1:-.17*tug*(off?0:1),mood:t<.23?'smug':!off?'angry':t<.6?'panic':'flat',look:.9,up:t>.6?-.4:0,hands:off?[-56,-12,56,t>.6?-22:-34]:[45,-4+pull,55,-18+pull],front:()=>{ shape('M-37 -33 Q-30 -57 0 -57 Q30 -57 37 -33 Q0 -45 -37 -33Z','#75d2c7',ink,3); if(t>.63){ line(56,-22,64,-45,ink,7); line(56,-22,64,-45,red,4) } }})
  if(off){
    // Free at last
    at(fx,fy,mix(1.1,1.6,free),sin(t*14)*.09*free,()=>{
      for(const s of [-1,1])at(s*20,2,1,s*(.25+sin(t*70)*.38),()=>shape(`M0 0 Q${s*13} -20 ${s*31} -14 Q${s*28} -7 ${s*25} -4 Q${s*24} 3 ${s*17} 5 Q${s*11} 10 0 7Z`,white,ink,1.8))
      visage(t<.49?'ok':'joy',0)
    })
    for(let i=0;i<4;i++)k.star(fx-55+i*37,fy-38+i%2*76,6+4*sin(t*27+i),'#fff7c0')
  }
  if(off&&t<.52)k.burst(x,70,36*(1-span(t,HIT,.52)),gold,t*8)
  k.flash(t,HIT)
}

// 12. The fans caught him, medically speaking.
const stageDive:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,hit=t>=HIT
  k.shake(t,HIT,12)
  k.back('#150a35','#4b1766','#b1286e')
  for(let i=0;i<6;i++)k.fade(.24,()=>at(20+i*66,-15,1,sin(t*13+i*1.7)*.42,()=>shape('M-7 0 L7 0 L42 235 L-42 235Z',['#ff4f9a','#4ff0d0',gold][i%3])))
  box(-20,54,42,86,ink); for(const y of [76,113])oval(3,y,15,15,'#3b3858','#8d88b5',3)
  k.ground(184,'#2a1546','#0e071f')
  box(-60,134,172,80,ink); box(-60,138,168,76,k.vertical(138,210,'#6b347c','#2a1546')); line(-60,136,110,136,'#ffcf5c',4)
  // Ten devoted fans
  const fans:[number,number,number][]=[[158,164,.6],[199,164,.6],[240,164,.6],[281,164,.6],[322,164,.6],[139,190,.78],[186,190,.78],[233,190,.78],[280,190,.78],[327,190,.78]]
  fans.forEach(([x,y,s],i)=>{
    const f=span(t,HIT+noise(i)*.012,.565+noise(i)*.03),side=x<232?-1:1
    const jump=!hit?abs(sin(t*42+i*1.3))*7:0,arms=sin(t*42+i)*6
    const a=side*(1.45+noise(i+5)*.25)*ease(sat(f*1.3))+(f<1&&f>0?side*sin(f*PI)*3:0)
    const px=x+side*f*(9+noise(i+2)*13),py=y-jump-sin(f*PI)*(60+noise(i+8)*68)+(f>0?f*(i<5?4:-3):0)
    pin(px,py,s,{a,suit:i%3===1?'#3f7dbb':undefined,mood:!hit?(t>.4?'panic':'joy'):f<1?'panic':'dead',up:t>.33&&!hit?-.8:0,look:-.7,hands:f>=1?[-34,-60,32,-14]:[-28,-88+arms,28,-88-arms],walk:f>0&&f<1?t*90:undefined})
  })
  const leap=span(t,.29,HIT),jam=t<.29?sin(t*75):0
  const x=hit?232:leap>0?mix(70,232,leap):70,y=hit?mix(154,137,u(.52,.58)):leap>0?mix(96,154,leap)-sin(leap*PI)*98:96
  if(hit)oval(232,190,61,11,'#080412',ink,3)
  ball(x,y,37,{tone:crimson,a:leap>0&&!hit?leap*PI*2:hit?0:jam*.08,legs:!hit&&leap===0,mood:t<.29?'angry':!hit?'joy':t<.55?'ok':'joy',look:hit?sin(t*13):.5,hands:leap===0?[-37,30,42,8+jam*12]:hit&&t>.55?[-52,-42+sin(t*44)*6,52,-42-sin(t*44)*6]:[-62,-18,62,-18],front:()=>{
    for(let i=0;i<6;i++)at(0,0,1,-.68+i*.27,()=>shape('M-8 -45 L0 -78 L8 -45Z',i%2?'#4ff0d0':'#beff5a',ink,2.4))
    if(leap===0)at(0,24,1,-.25,()=>{ line(9,0,72,-14,ink,11); line(9,0,72,-14,'#8b4f28',6); shape('M-37 -14 L-15 -5 L-3 -17 L13 -4 L8 11 L-9 9 L-31 25 L-25 6Z',gold,ink,3); for(const q of [-2,2])line(-15,q,69,-13+q,white,1) })
  }})
  if(t<.29)for(let i=0;i<3;i++){ const f=(t*6+i/3)%1; k.fade(1-f,()=>at(117+f*38,72-i*13-f*20,1,.2,()=>{ oval(0,0,5,4,gold,ink,1); line(4,0,4,-16,gold,2.5) })) }
  if(t>.6)for(let i=0;i<8;i++)k.star(125+i*31,42+noise(i)*34,5+4*sin(t*31+i),i%2?gold:white)
  k.dust(232,190,span(t,HIT,.6),125,'#dda3c8'); k.chips(232,175,span(t,HIT,.65),24,150,['#fff4d4',red,'#6b347c'])
  k.flash(t,HIT)
}

// 13. Always check which end is attached.
const micDrop:Scene=(k,t)=>{
  const {c,box,oval,line,shape,at,pin,ball,curve}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  k.shake(t,.365,6); k.shake(t,.53,9)
  k.back('#5b2430','#7b3539'); for(let j=0;j<9;j++)for(let i=0;i<11;i++)box(i*38-20-(j%2)*19,j*21,35,18,noise(i+j*13)>.5?'#93453f':'#83393a')
  box(210,31,119,40,ink); box(214,35,111,32,'#1d1433'); k.label('COMEDY',270,52,28,sin(t*50)>-.8?'#ff6fa3':'#7d3155',102)
  k.fade(.24,()=>shape('M158 -20 L202 -20 L268 186 L92 186Z','#fff4b8'))
  k.ground(177,'#8b5637','#321b1f'); for(let i=0;i<8;i++)line(180+(i-3.5)*52,178,180+(i-3.5)*120,280,'#00000033',2); oval(180,184,90,13,'#ffeeb044')
  // Stool
  line(272,148,262,181,ink,6); line(286,148,297,181,ink,6); oval(279,146,24,7,'#c84b4b',ink,3); box(272,123,13,20,'#c7ecf4'); shape('M272 123 L285 123 L284 143 L273 143Z',null,ink,2)
  const drop=span(t,.29,.365),holed=t>=.365,yank=span(t,HIT,.525),hx=213
  if(holed){ oval(hx,186,33,9,'#09050f',ink,3.5); for(let i=0;i<7;i++){ const a=i*PI/3.5; line(hx+cos(a)*33,186+sin(a)*9,hx+cos(a)*46,186+sin(a)*14,ink,3) } }
  const px=mix(158,hx,ease(sat(yank*1.6))),sink=ease(sat((yank-.45)/.55))
  const mic=(x:number,y:number,a:number)=>at(x,y,1.25,a,()=>{ line(0,4,0,24,ink,10); line(0,5,0,22,'#46506c',6); oval(0,-3,10,11,'#c5d0e2',ink,2.5); line(-7,-3,7,-3,'#69758c',1.8); line(0,-11,0,6,'#69758c',1.8) })
  if(yank<1){
    // Cable: a detail
    const mx=mix(201,hx,drop),my=mix(116,192,drop*drop)
    if(!holed){ curve(mx,my+27,mx+20,205,177,190,ink,4.5); curve(177,190,118,202,146,177,ink,4.5) }
    else { const tight=u(.38,HIT); curve(px-10,177-sink*20,mix(130,hx-20,tight),mix(214,184,tight),hx,188,ink,4.5) }
    c.save(); c.beginPath(); c.rect(-60,-60,480,holed?248:400); c.clip()
    pin(px,184+sink*145,1.08,{a:yank>0?-1.1*sin(sat(yank*1.4)*PI*.5)*(1-sink):0,suit:'#25264a',mood:t<.13?'happy':t<.25?'smug':t<.41?'smug':'panic',look:t<.41?.2:.8,up:t>.41?.9:0,sy:1+sink*.3,sx:1-sink*.25,
      hands:t<.24?[-34,-20,31,-61]:t<.41?(t<.31?[-34,-20,43,-50]:[14,-37,-14,-32]):[-37,-82,37,-82],front:()=>{ if(t>.31&&t<.5){ shape('M-20 -93 L20 -93 L17 -81 Q9 -76 3 -86 L-3 -86 Q-9 -76 -17 -81Z',ink) } }})
    c.restore()
    for(const q of [0,1])if(t<.44)k.curve(px-16,175+q*3,px-9,179+q*3,px-1,175+q*3,ink,4)
    if(!holed)mic(mx,my,drop*2.7)
  }
  if(t<.22)for(let i=0;i<3;i++){ const f=(t*8+i/3)%1; k.fade(1-f,()=>curve(218+f*20,85+i*6,224+f*20,91+i*3,218+f*20,97+i*3,white,3)) }
  if(t>.5){
    // Mic returns. Comic does not.
    const up=u(.53,.61),jan=u(.53,.61),bow=t>.65?max(0,sin((t-.65)*17)):0
    if(up<1)mic(mix(hx,157,up),mix(190,117,up)-sin(up*PI)*110,up*9)
    ball(mix(-50,116,jan),139+bow*5,38,{tone:teal,suit:'#5f7ea3',legs:true,walk:jan<1?t*100:undefined,a:bow*.28,mood:t<.62?'ok':'joy',look:.7,hands:[-61,3,54,-17],front:()=>{
      shape('M-37 -31 Q-35 -58 0 -58 Q35 -58 37 -31 Q0 -44 -37 -31Z','#48658c',ink,3); shape('M12 -39 L58 -37 Q45 -26 14 -29Z','#48658c',ink,3)
      line(-61,-55,-61,62,ink,8); line(-61,-55,-61,62,'#c68b4f',4); shape('M-76 55 L-46 55 L-40 72 L-82 72Z','#e6c45e',ink,3)
      if(up>=1)at(54,-32,.95,.2,()=>{ line(0,4,0,24,ink,10); oval(0,-3,10,11,'#c5d0e2',ink,2.5) })
    }})
    const paw=u(.6,.66); if(paw>0){ k.clip(150,60,130,127,()=>k.arm(hx+3,193,hx+8,mix(196,157,paw)+sin(t*33)*2,'#25264a',7)); at(hx+8,mix(190,143,paw)+sin(t*33)*2,1,.2,()=>shape('M-16 -5 L16 -5 L13 5 Q7 8 2 0 L-2 0 Q-7 8 -13 5Z',ink,white,1)) }
    if(t>.62)for(let i=0;i<9;i++){ const f=(t*2.2+noise(i))%1; at(mix(noise(i)*360,120+noise(i+4)*60,f),182-sin(f*PI)*(80+noise(i+2)*45),1,f*7,()=>{ line(0,0,0,16,'#46a85c',3); oval(0,-2,6,6,'#ff5575',ink,1.5) }) }
  }
  k.dust(hx,187,span(t,.365,.47),50,'#dfb58d'); k.chips(hx,184,span(t,.365,.52),15,75,['#8b5637','#c98a5a']); k.dust(hx,187,span(t,.53,.64),45,'#dfb58d')
}

// 14. Renewal remains up in the air.
const cliffhanger:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,night=t>=HIT,age=u(.52,.6)
  k.shake(t,HIT,3)
  k.back(...(night?['#0a1130','#1c2b57','#445a80']:['#ff7a45','#ffb45e','#ffe6a0']))
  oval(286,57,27,27,night?'#e6ecf5':'#fff5bd'); if(night)oval(276,51,23,23,'#1a2650')
  for(let i=0;i<5;i++)shape(`M${i*92-50} 210 L${i*92+10} ${116-noise(i)*24} L${i*92+75} 210Z`,night?'#17213f':'#c5674f',night?'#0d142b':'#8d443f',2)
  box(-60,196,480,140,night?'#0d1732':'#a94f4a')
  shape('M-60 96 L159 96 L171 104 L162 124 L143 137 L150 165 L122 190 L130 290 L-60 290Z',k.vertical(96,270,night?'#4d5a78':'#a9673f',night?'#1a223a':'#54302d'),ink,4)
  box(-60,91,220,9,night?'#cbd8ea':'#6fa856'); line(-60,90,160,90,ink,3)
  for(let i=0;i<9;i++)line(10+noise(i)*110,115+noise(i+3)*110,25+noise(i)*110,121+noise(i+3)*110,'#00000044',3)
  // Our hero, contractually suspended
  const sway=sin(t*(night?9:25))*.07,strain=night?0:sin(t*100)*1.5
  at(175,104,1,sway,()=>pin(21,mix(119,119,age)+strain,1.03,{mood:!night?(t<.23?'angry':t<.36?'panic':'happy'):t<.57?'panic':'flat',look:t<HIT?-.8:0,up:t<HIT?-.7:0,walk:night?t*18:t*70,hands:[-20,-103,t>.25&&!night?20:33,t>.25&&!night?-104:-20],front:()=>{
    shape('M-19 -98 Q0 -105 19 -98 L19 -91 Q0 -98 -19 -91Z','#d83d38',ink,1.8); shape('M18 -96 L34 -104 L31 -92Z M18 -94 L36 -91 L27 -84Z','#d83d38',ink,1.5)
    if(age>0){
      shape(`M-15 -76 Q0 -69 15 -76 Q23 ${mix(-66,-30,age)} 5 ${mix(-66,-3,age)} Q3 ${mix(-66,7,age)} -3 ${mix(-66,-5,age)} Q-23 ${mix(-66,-29,age)} -15 -76Z`,'#eef1f6',ink,2.2); for(const q of [-6,1,7])line(q,-67,q*.8,mix(-65,-20,age),'#aab5c7',1.8)
      at(0,-109,age,0,()=>{ shape('M-23 -3 Q0 15 23 -3 L18 11 Q0 18 -18 11Z','#8b5a33',ink,2.2); for(const q of [-9,6])oval(q,-5,8,8,'#74c3de',ink,2); for(const q of [-9,6]){ oval(q-3,-7,1.8,1.8,ink); shape(`M${q-7} -5 L${q-15} ${-3-3*abs(sin(t*28+q))} L${q-7} -1Z`,gold,ink,1.2) } })
    }
  }}))
  // Director, whose hand was for the light switch
  const reach=u(.26,.35),exit=u(.5,.6),dx=mix(mix(48,94,reach),-55,exit)
  if(exit<1)ball(dx,58,31,{tone:violet,legs:true,walk:exit>0||reach>0&&reach<1?t*95:undefined,mood:t<.36?'ok':t<.5?'smug':'flat',look:exit>0?-1:.9,up:t<HIT?.5:0,hands:[-60,18,t>.32&&t<HIT?82:59,t>.32&&t<HIT?37:t<.5?-18:17],front:()=>{ shape('M-39 -29 Q-30 -56 5 -52 Q41 -48 37 -28 Q0 -40 -39 -29Z','#2a254c',ink,3); if(t<.3){ line(59,18,71,3,ink,5); shape('M65 9 L85 -8 L91 10 L71 18Z',red,ink,2.5) } }})
  if(t>.41&&t<.58){
    const s=mix(2.1,1,u(.41,HIT)); at(254,143,s,-.14,()=>{ box(-68,-21,136,42,red); box(-63,-16,126,32,'#fff2d2'); k.label('CANCELED',0,1,30,red,116) })
  }
  if(age>0){
    k.fade(age,()=>{ for(let i=0;i<5;i++)line(143,137,154+i*7,111+i*9,'#dce5f0aa',1.5); for(let i=1;i<4;i++)k.curve(143+i*3,137-i*8,151+i*5,137-i*3,146+i*10,137+i*3,'#dce5f0aa',1.5) })
    for(let i=0;i<38;i++){ const f=(noise(i)+t*(1+noise(i+5)))%1; oval((noise(i+9)*400+sin(f*9+i)*13)-20,f*290-15,2+noise(i)*2,2+noise(i)*2,'#ffffffdd') }
    // Craft services was never struck
    at(65,90,1,0,()=>{ shape('M-27 0 L-21 -38 M27 0 L21 -38',null,ink,5); box(-29,-46,58,28,ink); box(-26,-43,52,22,'#38466c'); k.label('CREW',0,-31,15,'#d9e5f5',46); shape('M-31 -46 Q0 -65 31 -46Z',white,ink,2) })
  }
}

// 15. Third wheel, short fuse.
const photobomb:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45
  const bomb=(x:number,y:number,r:number,mood:Mood,hands:Hands,lit=1)=>ball(x,y,r,{tone:coal,mood,look:0,hands,front:()=>{ box(-13,-62,26,17,'#59647e'); shape('M-13 -62 L13 -62 L13 -45 L-13 -45Z',null,ink,3); k.curve(0,-62,5,-85,24,-77,ink,7); k.curve(0,-62,5,-85,24,-77,'#e8c98a',4); if(lit){ k.burst(27,-77,17+4*sin(t*150),'#ff8b2e',t*30); k.star(27,-77,12,'#fff6b0') } }})
  if(t<.5){
    k.shake(t,HIT,14)
    k.back('#79c9ec','#cfeee0','#ffe7b0'); oval(294,45,21,21,'#fff8cc')
    box(-60,120,480,40,'#4da0bd'); k.ground(158,'#edcf8c','#ad7d49')
    for(const x of [22,338]){ k.curve(x,184,x+6,120,x+(x<100?11:-11),66,ink,13); k.curve(x,184,x+6,120,x+(x<100?11:-11),66,'#9c6338',8); for(let i=0;i<6;i++)at(x+(x<100?11:-11),66,1,i*1.05,()=>shape('M0 0 Q19 -23 45 -5 Q21 -9 0 0Z','#3b9a59',ink,2)) }
    const creep=u(.13,.27),near=u(.3,.4),worry=t>.37
    if(t<HIT){
      if(creep>0)bomb(mix(-50,180,creep),mix(119,89,near)-abs(sin(creep*PI*4))*9,mix(28,38,near),t<.3?'smug':'joy',near>.4?[-63,-36,63,-36]:[-58,8,58,8])
      // Beloved couple, eleven days
      pin(125,190,1.08,{suit:'#f6f0ff',tie:'#8d6bff',mood:worry?'panic':t<.2?'smug':'happy',look:worry?.8:0,up:worry?-.4:0,hands:[-34,-19,28,-28],front:()=>shape('M-20 -84 Q-27 -115 5 -116 Q28 -113 21 -88 Q8 -103 -20 -84Z','#4c2b22',ink,2.5)})
      pin(235,190,1.08,{suit:'#ff6b91',mood:worry?'panic':'joy',look:worry?-.8:0,up:worry?-.4:0,hands:[-28,-28,34,t<.36?-87:-60],front:()=>shape('M-19 -82 C-37 -66 -35 -48 -31 -40 C-48 -54 -44 -111 -10 -117 C26 -122 44 -88 33 -40 C27 -57 31 -80 18 -92 Q-2 -104 -19 -82Z','#ffd55b',ink,2.5)})
    } else {
      const f=span(t,HIT,.5); k.burst(180,125,mix(65,330,f),'#ff7b32',t*4); k.burst(180,125,mix(42,250,f),gold,-t*5); k.burst(180,125,mix(20,165,f),'#fff8d8',t*7)
    }
    // Viewfinder
    if(t<HIT){ for(const [x,y,a] of [[112,34,1],[344,34,2],[344,178,3],[16,178,4]])line(x,y,x+(a===1||a===4?24:-24),y,white,4),line(x,y,x,y+(a<3?20:-20),white,4); if(sin(t*70)>0)oval(330,48,4.5,4.5,red) }
    return
  }
  // Exclusive
  k.back('#4a2a63','#8a3d74','#d46d68'); for(let i=0;i<16;i++)for(let j=0;j<9;j++)oval(i*25,j*31,2+j*.8,2+j*.8,'#ffffff12')
  const zoom=u(.5,.58),dev=u(.54,.62)
  at(180,mix(-45,93,zoom),.98,mix(-1.3,-.055,zoom)+sin(t*10)*.012,()=>{
    box(-103,-84,212,176,'#00000055'); box(-108,-90,212,176,ink); box(-104,-86,204,168,'#fffaf0'); box(-94,-76,184,128,ink)
    k.clip(-92,-74,180,124,()=>{
      box(-92,-74,180,124,k.vertical(-74,50,'#e5a26d','#844b50','#3a2a42')); for(let i=0;i<9;i++)oval(-85+i*22,-46+noise(i)*62,18+noise(i+3)*12,14+noise(i+4)*8,'#4b3c4e99')
      for(const s of [-1,1])pin(s*61,58,.86,{tone:['#6a5c62','#3a3139','#18131c'],mood:'none',hands:[-31,-20,31,-20],a:s*.07,front:()=>{ for(const q of [-1,1]){ oval(q*8,-86,7,7,white); oval(q*8,-86,2.2,2.2,ink) } k.curve(-6,-72,0,-76,6,-72,white,2.5); for(let i=0;i<7;i++)at(0,-91,1,-1+i*.33,()=>line(0,-9,sin(i*4)*5,-31,ink,4)) }})
      bomb(0,8,37,'joy',[-59,-24+sin(t*36)*3,59,-24-sin(t*36)*3],0)
      if(dev<1)k.fade(1-dev,()=>box(-92,-74,180,124,'#241b30'))
    })
  })
  if(t>.62)for(const [x,y] of [[52,60],[309,42],[316,138],[45,142]])k.star(x,y,11*abs(sin(t*23+x)),gold)
  k.flash(t,.5)
}

// 16. The house always leaves.
const votedOff:Scene=(k,t)=>{
  const {box,oval,line,shape,at,pin,ball}=k
  const u=(a:number,b:number)=>ease(span(t,a,b))
  const HIT=.45,lift=span(t,HIT+.01,.61)
  k.shake(t,HIT,9)
  k.back('#2f7fc0','#8fd3e6','#ffe6ae')
  for(let i=0;i<4;i++)for(const [dx,r] of [[0,13],[19,18],[38,12]])oval(130+i*75+dx,32+i%2*27,r,r*.6,'#ffffffaa')
  for(let i=0;i<9;i++)oval(i*48-12,171,31,23,i%2?'#3c8f58':'#4aa463')
  k.ground(180,'#70b85c','#28603f')
  const gone=lift>=1,fly=lift*lift
  // Season finale location
  const hx=mix(244,293,fly),hy=mix(180,83,fly),hs=mix(1,.42,fly)+(gone?sin(t*13)*.012:0)
  if(lift>0){
    oval(244,184,66,9,'#30251f',ink,2.5)
    for(let i=0;i<7;i++){ const f=(t*4+i/7)%1; k.fade((1-f)*.8*(gone?.35:1),()=>oval(mix(hx,244,f)+sin(i*7)*13,mix(hy+20,180,f),9+f*20,8+f*14,'#fff2df')) }
  }
  at(hx+(t>.42&&lift<1?sin(t*300)*2:0),hy,hs,gone?.23+sin(t*13)*.05:lift*.18,()=>{
    if(lift>0)for(const q of [-43,0,43]){ const h=34+12*sin(t*170+q); shape(`M${q-15} 3 Q${q-20} ${h*.5} ${q} ${h+13} Q${q+20} ${h*.5} ${q+15} 3Z`,'#ff6a2e',ink,2.5); shape(`M${q-7} 3 Q${q-8} ${h*.4} ${q} ${h*.75} Q${q+8} ${h*.4} ${q+7} 3Z`,'#fff0a0') }
    shape('M-86 -95 L0 -145 L86 -95Z','#bb4252',ink,4); box(34,-145,17,31,'#8f3b45'); shape('M34 -145 L51 -145 L51 -114 L34 -124Z',null,ink,3)
    box(-75,-98,150,98,ink); box(-71,-95,142,91,k.vertical(-95,0,'#ffe9bf','#e7ad79')); k.label('THE HOUSE',0,-108,14,white,88)
    box(-65,-84,130,51,ink); box(-61,-80,122,43,lift>0?'#ffe07a':'#7fc6dc')
    const point=t>.13&&t<.38
    k.clip(-61,-104,122,67,()=>{ ;[-40,0,40].forEach((q,i)=>pin(q,3,.68,{suit:['#7655c6','#e09c33','#3a9d8d'][i],mood:t<HIT?(point?'angry':'smug'):gone?(['panic','dead','panic'] as const)[i]:'panic',look:t<HIT?-1:0,hands:point?[-40,-61,28,-25]:lift>0?[-24,-86,24,-86]:undefined})) })
    line(-20,-80,-20,-37,ink,2.5); line(20,-80,20,-37,ink,2.5); box(-15,-29,30,29,'#754232'); shape('M-15 -29 L15 -29 L15 0 L-15 0Z',null,ink,3)
  })
  // The rejected contestant
  const sad=t<HIT+.04,relax=u(.55,.62),x=126
  if(relax>0)at(x+5,184,relax,0,()=>{ shape('M-31 0 L-12 -37 M27 0 L-1 -34',null,ink,6); shape('M-35 -63 L-14 -34 L28 -31 L25 -23 L-19 -25 L-43 -58Z','#ff7596',ink,3) })
  pin(x-(relax*3),mix(183,175,relax),.94,{a:-.13*relax,mood:sad?(t<.13?'ok':'sad'):t<.57?'panic':'smug',look:sad?.8:t<.58?.9:.7,up:lift>0?-.7:0,hands:relax>.5?[-34,-68,34,-49]:t<.13?undefined:t<HIT?[-31,-14,17,-60]:[-32,-70,32,-70],front:()=>{ if(relax>.5){ shape('M29 -66 L43 -66 L36 -51Z','#beff91',ink,2); line(36,-51,36,-43,ink,2.5); line(39,-65,45,-76,red,2.5) } }})
  if(relax<1){ box(82,157,28,25,ink); box(85,160,22,19,'#b46d3e'); shape('M90 157 L90 151 L102 151 L102 157',null,ink,3) }
  // Host and a button nobody read
  const press=u(.41,HIT)*(1-u(.5,.54))
  ball(43,134+press*4,35,{tone:ember,suit:'#30376c',tie:red,legs:true,mood:t<.4?'happy':t<.5?'smug':'joy',look:.9,hands:[-59,t>.6?-31+sin(t*40)*8:16,48,mix(-9,20,press)],front:()=>{ shape('M-37 -24 Q-52 -59 -8 -60 Q46 -67 39 -24 Q23 -44 -37 -24Z','#7b3c25',ink,3) }})
  box(65,150,27,35,ink); box(68,153,21,30,'#8794ad'); oval(78,150,16,5,'#c5cfdd',ink,2.5); shape(`M66 149 L66 ${143+press*5} Q78 ${134+press*5} 90 ${143+press*5} L90 149 Q78 154 66 149Z`,red,ink,2.5)
  if(gone){ for(let i=0;i<5;i++)k.star(236+i*27,23+noise(i)*30,5+4*sin(t*24+i),white) }
  k.dust(244,184,span(t,HIT,.63),140,'#fff0dc')
  k.flash(t,HIT)
}

const scenes:readonly Scene[]=[topStory,deadAir,overexposed,doorPrize,missConduct,washedUp,canned,homewrecker,popQuiz,spinDoctor,facelift,stageDive,micDrop,cliffhanger,photobomb,votedOff]

export function renderTabloid(c:CanvasRenderingContext2D,index:number,t:number):void {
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
