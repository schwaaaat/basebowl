import {approach,deck,landmarks} from './throwDeck'
import {BALL_RADIUS,BASES,CONTACT,FENCE,center,deadBodyPose,hittable,type AimShot,type BoardState,type Frame,type Inning,type PitcherLook,type PitchPreview,type Stakes} from './contracts'
import {deadGapColor,timingColors} from '../art/textures'
import {BAND_STOPS,computeReleaseVisual,platePaint,ARROW_PLATEAU_TICKS} from './laneTiming'
import {allBleacherSeats} from './bleachers'
import {sampleLaneCurve} from './swipe'

// Both lenses follow the live ball through the pickup, then let a missed spare
// roll away. Latch the closest pass so a rebound can't drag us off the bag.
export function followPlay(){
  let contact=Infinity,release=Infinity,nearest=Infinity,passed=false
  return {
    get contactTick(){return contact},
    update(f:Frame){
      if(!f.tick){
        contact=release=nearest=Infinity
        passed=false
      }
      for(const e of f.events){
        if(e.kind==='contact')contact=e.tick
        if(e.kind==='return')release=e.tick
      }
      if(f.base && f.tick>=release){
        const c=center(f.base)
        const d=Math.hypot(f.ball.x-c.x,f.ball.z-c.z)
        nearest=Math.min(nearest,d)
        if(d>nearest+1.1)passed=true
      }
    },
    // Extents along the screen's right and near axes in metres. Bring in
    // the runner on the final leg, including the park's inset bag and slide.
    race(f:Frame,yaw:number){
      const c=center(f.base!),sin=Math.sin(yaw),cos=Math.cos(yaw)
      let left=-2.25,right=2.25,far=-2.25,near=2.25
      function include(x:number,z:number,pad:number){
        const u=(x-c.x)*cos-(z-c.z)*sin,v=(x-c.x)*sin+(z-c.z)*cos
        left=Math.min(left,u-pad);right=Math.max(right,u+pad)
        far=Math.min(far,v-pad);near=Math.max(near,v+pad)
      }
      for(const p of f.pins){
        if(p.base===f.base && !p.down)include(p.pos.x,p.pos.z,.5)
      }
      if(!passed && !f.play)include(f.ball.x,f.ball.z,f.tick<release?1.65:1)
      const dx=f.runner.x-c.x,dz=f.runner.z-c.z
      const gap=Math.hypot(dx,dz)
      const enter=Math.max(0,Math.min(1,(10-gap)/4))
      const len=Math.hypot(c.x,c.z)
      const inset=1.98*Math.max(0,1-gap/(f.base===1?12:8))
      const runnerX=f.runner.x-c.x/len*inset,runnerZ=f.runner.z-c.z/len*inset
      const t=enter*enter*(3-2*enter)
      include(c.x+(runnerX-c.x)*t,c.z+(runnerZ-c.z)*t,f.dive?2.45:1.1)
      const u=(left+right)/2,v=(far+near)/2
      return {x:c.x+u*cos+v*sin,z:c.z-u*sin+v*cos,width:right-left,depth:near-far,runnerX,runnerZ}
    }
  }
}

// Draw the same two physical targets as the park, using the actual ball
// position. The arrows and bands stay put when the ball weight changes.
function paintLane(g:CanvasRenderingContext2D,f:Frame,scale:number){
  const timing=computeReleaseVisual(f.tick,f.contactTick,f.plate,f.arrowTick)
  const paint=platePaint(f.contactTick??CONTACT,f.plate),at=(z:number)=>paint.shift+z*paint.scale
  const z=timing.plateZ,aim=f.powerLocked!==undefined || timing.arrowDelta>12
  g.save()
  g.globalAlpha=aim?.46:1
  g.fillStyle=Math.abs(timing.arrowDelta)<=ARROW_PLATEAU_TICKS?'#fff':'#ffdb41'
  for(let i=-3;i<=3;i++){
    const x=i*.32,y=-5.05-.12*Math.abs(i)
    g.beginPath();g.moveTo(x,y+.24);g.lineTo(x-.15,y-.23);g.lineTo(x+.15,y-.23);g.closePath()
    g.lineWidth=.055;g.strokeStyle='#442116';g.stroke();g.fill()
  }
  g.fillRect(-1.2,-5.05,2.4,.065)
  g.globalAlpha=aim?1:.42
  const gap=f.plate?.grounded?'OUT':'HR',labels=['3B',gap,'2B',gap,'1B'],stops=BAND_STOPS
  for(const [i,label] of labels.entries()){
    const start=stops[i],end=stops[i+1]
    const dead=label==='OUT',color='#'+(dead?deadGapColor:timingColors[i]).toString(16).padStart(6,'0')
    const hot=z>=start && z<end
    g.fillStyle=dead?'#0d1826':color
    g.fillRect(-1.2,at(start),2.4,at(end)-at(start))
    g.fillStyle=color
    const tabH=Math.max(.61,12/scale),cy=(i-2)*tabH
    if(!hot)g.fillStyle='#101f32'
    g.fillRect(1.42,cy-tabH/2,1.45,tabH)
    g.fillStyle=hot?'#101f32':color
    g.font='900 '+tabH*.86+'px "Barlow Condensed",sans-serif'
    g.fillText(label,2.14,cy,1.35)
  }
  if(aim){
    g.fillStyle='#101f32';g.fillRect(-1.24,at(z)-.09,2.58,.18)
    g.fillStyle='#fff';g.fillRect(-1.24,at(z)-.045,2.58,.09)
  }
  g.restore()
}

// Use the simulation's seats so a bonk lands on the same spectator in both views.
function paintStands(g:CanvasRenderingContext2D,cx:number,cz:number,span:number,dead:ReadonlySet<number>,frame:Frame,reduced:boolean){
  g.strokeStyle='#152d45';g.lineWidth=14
  g.beginPath();g.arc(0,0,46,-Math.PI/2-.9,-Math.PI/2+.9);g.stroke()
  for(const {pos,seat,tier} of allBleacherSeats()){
    if(Math.abs(pos.x-cx)>span || Math.abs(pos.z-cz)>span)continue
    const x=pos.x,z=pos.z-pos.y*.16
    const hit=frame.fanHits?.find(h=>h.seat===seat)
    if(hit || dead.has(seat)){
      const age=hit && !reduced ? ((frame.coastTick??frame.tick)-hit.tick)/120 : 1
      const u=Math.min(1,age/.57),arc=4*u*(1-u)
      g.fillStyle='#aa192e'
      g.beginPath();g.ellipse(x,z,u*.58,u*.38,seat,0,Math.PI*2);g.fill()
      g.save();g.translate(x,z-arc*.76);g.rotate(u*(seat%2?1:-1)*(1.1+seat%5*.26))
      g.fillStyle='#ffe6b0';g.fillRect(-.48,-.08,.96,.16)
      g.fillStyle=tier%2?'#2e81c0':'#be4236'
      g.fillRect(-.2,-.17,.4,.52)
      g.fillStyle='#ffc88c';g.beginPath();g.arc(0,-.24,.21,0,Math.PI*2);g.fill()
      g.fillStyle='#382e44';g.fillRect(-.21,.31,.42,.16)
      g.restore()
      continue
    }
    g.fillStyle=seat%3?'#efba7c':'#ef795d'
    g.beginPath();g.arc(x,z,.246,0,Math.PI*2);g.fill()
    g.fillStyle=tier%2?'#2e81c0':'#be4236'
    g.fillRect(x-.18,z-.23,.36,.16)
  }
}

// Canvas mode for browsers where WebGL2 cannot start.
export function overhead(canvas:HTMLCanvasElement){
  const g=canvas.getContext('2d')!
  const follow=followPlay()
  let inning:Inning|null=null,pitching=false,preview:PitchPreview|null=null
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches
  let dead:ReadonlySet<number>=new Set()
  let w=0,h=0,scale=0,cx=0,cz=0
  function resize(){
    const ratio=Math.min(2,devicePixelRatio)
    w=canvas.clientWidth;h=canvas.clientHeight
    canvas.width=w*ratio;canvas.height=h*ratio
    g.setTransform(ratio,0,0,ratio,0,0)
    scale=0
  }
  resize()
  window.addEventListener('resize',resize)
  let aim:AimShot|null=null
  /** Where the throwing picture sits: the point in the middle, and pixels to the metre. The pins are always up the screen. */
  const shot={x:0,z:0,zoom:40,angle:0,reach:0}
  let framed:AimShot|null=null,frameW=0,frameH=0
  function frameUp(f:Frame,a:AimShot){
    const sin=Math.sin(a.middle),cos=Math.cos(a.middle)
    framed=a;frameW=w;frameH=h;shot.reach=0
    let l=-1.3,r=1.3,b=-1.5,t=1.3
    for(const p of landmarks(f,a.base,a.run)){
      const x=p.x-a.from.x,z=p.z-a.from.z,across=z*sin-x*cos,ahead=x*sin+z*cos
      l=Math.min(l,across-.5);r=Math.max(r,across+.5);b=Math.min(b,ahead-.5);t=Math.max(t,ahead+.5)
    }
    for(const p of f.pins)if(p.base===a.base && !p.down){
      const x=p.pos.x-a.from.x,z=p.pos.z-a.from.z,across=z*sin-x*cos,ahead=x*sin+z*cos
      shot.reach=Math.max(shot.reach,Math.hypot(x,z))
      l=Math.min(l,across-.6);r=Math.max(r,across+.6);b=Math.min(b,ahead-.6);t=Math.max(t,ahead+.6)
    }
    if(a.body){
      const {pos}=deadBodyPose(a.base),x=pos.x-a.from.x,z=pos.z-a.from.z,across=z*sin-x*cos,ahead=x*sin+z*cos
      l=Math.min(l,across-1);r=Math.max(r,across+1);b=Math.min(b,ahead-1);t=Math.max(t,ahead+1)
    }
    const across=(l+r)/2,ahead=(b+t)/2
    shot.angle=a.middle
    shot.x=a.from.x+ahead*sin-across*cos;shot.z=a.from.z+ahead*cos+across*sin
    shot.zoom=Math.min(110,w*.84/(r-l),h*.8/(t-b))
  }
  function paintAim(f:Frame,a:AimShot){
    if(framed!==a || frameW!==w || frameH!==h)frameUp(f,a)
    const {zoom}=shot,glow=g.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.max(w,h)*.7)
    glow.addColorStop(0,'#205153');glow.addColorStop(1,'#081420')
    g.fillStyle=glow;g.fillRect(0,0,w,h)
    g.save()
    g.translate(w/2,h/2);g.scale(zoom,zoom)
    // Turn the field until the way to the pins is up.
    g.rotate(shot.angle+Math.PI);g.translate(-shot.x,-shot.z)
    const disk=(x:number,z:number,r:number,color:string)=>{g.fillStyle=color;g.beginPath();g.arc(x,z,r,0,Math.PI*2);g.fill()}
    const bag=deck(a.base),run=approach(f,a.base,a.run)
    g.save();g.translate(bag.x,bag.z);g.rotate(-bag.heading)
    g.fillStyle='#526057';g.fillRect(-.8,-24,1.6,24)
    g.fillStyle='#93aa9e';for(const x of [-.8,.75])g.fillRect(x,-24,.05,24)
    g.restore()
    g.save();g.translate(bag.x,bag.z);g.rotate(-bag.yaw)
    g.fillStyle='#a47a52';g.fillRect(-2.32,-4.8,4.64,4.94)
    g.fillStyle='#664c39';g.fillRect(-2.26,-4.74,4.52,4.82)
    g.fillStyle='#71543d';for(let i=-2;i<2;i++)g.fillRect(i+.1,-4.74,.5,4.82)
    g.fillStyle='#cfd8cf';g.fillRect(-.42,-.42,.84,.84)
    g.restore()
    g.save();g.translate(run.x,run.z);g.rotate(-run.heading)
    const step=Math.sin(f.tick*.106)*.34
    disk(-.32,step,.13,'#eebd8c');disk(.32,-step,.13,'#eebd8c')
    disk(0,0,.36,'#42d7e6');disk(0,.08,.22,'#18394c')
    g.restore()
    const mine=f.pins.filter(p=>p.base===a.base)
    // Project the cap and foot from the same blended rotation as the 3D pin.
    const ends=mine.map(p=>{
      const {x,y,z,w}=p.rot
      return {p,dx:.78*(x*y-z*w),dz:.78*(y*z+x*w)}
    })
    for(const {p,dx,dz} of ends)if(p.down){
      disk(p.pos.x-dx,p.pos.z-dz,.2,'#4c5b68')
      disk(p.pos.x+dx,p.pos.z+dz,.13,'#4c5b68')
      disk(p.pos.x,p.pos.z,.21,'#4c5b68')
    }
    if(a.body){
      const {pos,yaw,halfExtents:{x,z}}=deadBodyPose(a.base)
      g.save();g.translate(pos.x,pos.z);g.rotate(-yaw)
      g.fillStyle='#d9803f';g.fillRect(-x,-z,x*2,z*2)
      g.fillStyle='#ffc88c';g.beginPath();g.arc(0,z+.1,.2,0,Math.PI*2);g.fill()
      g.restore()
    }
    const sin=Math.sin(a.angle),cos=Math.cos(a.angle),far=3.2+shot.reach
    if(!a.thrown){
      const strip=(half:number,to:number,color:string)=>{
        g.fillStyle=color;g.beginPath()
        for(const [ahead,side] of [[0,-half],[to,-half],[to,half],[0,half]] as const)g.lineTo(a.from.x+ahead*sin+side*cos,a.from.z+ahead*cos-side*sin)
        g.closePath();g.fill()
      }
      const color=a.left<.3?'#ff6536':'#ffca22'
      strip(BALL_RADIUS,far,color+'55')
      strip(.08,far,color+'b0')
      strip(.08,(shot.reach+.8)*a.left,'#ffffb2')
    }
    for(const {p,dx,dz} of ends)if(!p.down){
      disk(p.pos.x,p.pos.z,.3,'#0a1826');disk(p.pos.x,p.pos.z,.25,'#fff7e6')
      disk(p.pos.x+dx,p.pos.z+dz,.14,'#ed4735');disk(p.pos.x+dx,p.pos.z+dz,.08,'#fff')
    }
    const draw=.76+.12*a.left
    const x=a.from.x-sin*draw,z=a.from.z-cos*draw
    disk(x,z,.62,'#ff6550');disk(x,z,.5,'#0c2841')
    const ball=a.thrown && f.ballVel?f.ball:a.from
    disk(ball.x,ball.z,BALL_RADIUS+.04,'#fff9e5');disk(ball.x,ball.z,BALL_RADIUS,'#231946')
    g.restore()
  }
  function ground(px:number,py:number){
    const box=canvas.getBoundingClientRect(),u=(px-box.left-w/2)/shot.zoom,v=(py-box.top-h/2)/shot.zoom
    const turn=-(shot.angle+Math.PI),sin=Math.sin(turn),cos=Math.cos(turn)
    return {x:shot.x+u*cos-v*sin,z:shot.z+u*sin+v*cos}
  }
  function draw(f:Frame,dt:number,review=false){
    if(w!==canvas.clientWidth || h!==canvas.clientHeight)resize()
    if(!w || !h)return
    if(aim && !review)return paintAim(f,aim)
    const travel=!preview && f.tick>follow.contactTick
    const box=travel && f.base?follow.race(f,0):null
    const portrait=w<h,behind=pitching && !travel
    const air=preview?0:Math.max(0,Math.min(1,f.ball.y/10))
    const laneScale=Math.min(w*.098,h*(portrait?.034:.038))
    let size=laneScale,x=portrait?.36:0,z=-(portrait?.212:.19)*h/size
    if(box){
      size=Math.min(w/(box.width+(review?.55:1.25)),h*(portrait?.52:review?.82:.7)/(box.depth+1))
      x=box.x;z=box.z
    }else if(travel){
      const lead=f.play?0:.1
      size=f.coastTick?Math.min(w/6,h/8):Math.min(w/11,h/15)
      x=f.ball.x+(f.ballVel?.x??0)*lead
      z=f.ball.z+(f.ballVel?.z??0)*lead-air*1.6
    }else if(behind){
      size=h*.029
      x=0;z=-6
    }
    const anchor=box && portrait?(f.play?.41:Math.min(.69,.435+148/h)):.5
    z-=(anchor-.5)*h/size
    const k=!travel || !scale?1:1-Math.exp(-dt*13)
    scale+=(size-scale)*k
    cx+=(x-cx)*k;cz+=(z-cz)*k
    g.fillStyle='#0d6958';g.fillRect(0,0,w,h)
    g.save()
    g.translate(w/2,h/2)
    if(behind)g.rotate(Math.PI)
    g.scale(scale,scale)
    g.translate(-cx,-cz)
    const disk=(x:number,z:number,r:number,color:string)=>{
      g.fillStyle=color;g.beginPath();g.arc(x,z,r,0,Math.PI*2);g.fill()
    }
    g.strokeStyle='#ffffff09';g.lineWidth=2.5
    for(let x=-40;x<=40;x+=5){
      g.beginPath();g.moveTo(x-20,6);g.lineTo(x+20,-40);g.stroke()
    }
    const halfSpan=Math.max(w,h)/scale/2+2
    if(Math.hypot(cx,cz)+halfSpan*1.42>FENCE)paintStands(g,cx,cz,halfSpan,dead,f,reduced)
    g.strokeStyle='#fff8d6';g.lineWidth=.12
    g.beginPath();g.arc(0,0,FENCE,-Math.PI*.77,-Math.PI*.23);g.stroke()
    g.lineWidth=5;g.strokeStyle='#cc8856';g.beginPath();g.moveTo(0,0)
    for(const base of BASES){const c=center(base);g.lineTo(c.x,c.z)}
    g.closePath();g.stroke();g.lineWidth=.14;g.strokeStyle='#fff8d6';g.stroke()
    g.font='bold 1.2px sans-serif';g.textAlign='center';g.textBaseline='middle'
    g.fillStyle='#633927';g.fillRect(-1.32,-14.15,2.64,16.2)
    g.fillStyle='#e7b47a';g.fillRect(-1.2,-14,2.4,15.9)
    g.fillStyle='#b6754c55'
    for(let i=-5;i<6;i++)g.fillRect(i*.21,-14,.03,15.9)
    if(!travel && !pitching && !f.play)paintLane(g,f,scale)
    if(preview){
      const pts=sampleLaneCurve(preview)
      for(const p of pts)disk(p.x,p.z,.145,'#101f32')
      for(const p of pts)disk(p.x,p.z,.09,'#45ffee')
    }
    for(const base of BASES){
      const c=center(base)
      disk(c.x,c.z,3,'#e7b47a')
      g.save()
      g.translate(c.x,c.z)
      g.rotate(Math.atan2(c.x,-c.z))
      g.fillStyle='#ae7347';g.fillRect(-1.96,-1.45,3.92,3.26)
      g.fillStyle='#ffd98b';g.fillRect(-1.88,-1.37,3.76,3.1)
      if(f.base===base)disk(0,1.98,.68,'#00ddffab')
      g.fillStyle='#fff9e5';g.fillRect(-.38,1.6,.76,.76)
      g.restore()
      const occ=inning?.bases[base-1]
      if(!behind && occ!==undefined && occ!==null){
        const dead=inning!.deaths.includes(occ)
        const x=c.x+Math.sign(c.x||1)*3.4,z=c.z+1
        disk(x,z,.75,'#101f32')
        disk(x,z,.65,dead?'#ff8066':'#89edb0')
        g.fillStyle='#101f32';g.fillText(String(occ),x,z)
      }
    }
    for(const p of f.pins){
      const {x,z}=p.pos
      const live=f.base===p.base && !p.down
      if(live)disk(x,z,.47,'#ffca17')
      disk(x,z,.37,p.down?'#94563577':'#552412')
      if(!p.down){
        disk(x,z,.32,'#fff7e6');disk(x,z,.18,'#ed4735');disk(x,z,.1,'white')
      }
    }
    if(f.windup){
      g.save()
      g.setLineDash([.26,.15]);g.strokeStyle='#fff';g.lineWidth=.08
      g.beginPath();g.moveTo(f.fielder.x,f.fielder.z);g.lineTo(f.windup.target.x,f.windup.target.z);g.stroke()
      g.restore()
    }
    const {x:fx,z:fz}=f.fielder
    disk(fx,fz,.74,'#ff6550')
    disk(fx,fz,.61,'#0c2841')
    g.fillStyle='#fff8d6'
    if(!behind)g.fillText(f.shift==='left'?'◀':f.shift==='right'?'▶':'F',fx,fz)
    g.save()
    g.translate(box?.runnerX??(travel?f.runner.x:-1.75),box?.runnerZ??f.runner.z)
    if(!travel){
      const hit=!preview && f.tick===follow.contactTick
      const angle=hit?Math.atan2(f.ball.z,f.ball.x+1.75):f.lean*.6-.9
      const reach=hit?Math.hypot(f.ball.x+1.75,f.ball.z):1.95
      g.rotate(angle)
      g.fillStyle='#673220';g.fillRect(0,-.13,reach,.26)
      g.fillStyle='#fff4db';g.fillRect(.6,-.09,reach-.6,.18)
    }
    if(f.dive && f.base){
      const from=f.base===1?{x:0,z:0}:center(f.base===2?1:2)
      const to=center(f.base)
      g.rotate(Math.atan2(to.z-from.z,to.x-from.x))
      const good=f.dive.quality==='perfect'
      g.fillStyle=good?'#35e8ff80':'#ff947f80'
      g.fillRect(-3.2,-.58,3.2,1.16)
      g.fillStyle='#fff9e5'
      g.fillRect(-1.7,-.45,1.7,.9)
      for(const y of [-.65,.45])g.fillRect(-.65,y,1.75,.2)
    }
    disk(0,0,.61,'#101f32')
    disk(0,0,.51,travel?'#3fe1ff':'#ffdb41')
    disk(-.08,-.08,.32,'#153858')
    g.restore()
    const ball=preview?{x:0,z:-14}:f.ball,by=ball.z-air*1.6,r=.39+air*.24
    disk(ball.x,ball.z,.42,'#04162855')
    if(travel && f.ballVel){
      const v=f.ballVel
      g.strokeStyle='#ffe779bb';g.lineWidth=.16
      g.beginPath();g.moveTo(ball.x,by);g.lineTo(ball.x-v.x*.055,by-v.z*.055);g.stroke()
    }
    disk(ball.x,by,r+.05,'#fff9e5')
    disk(ball.x,by,r,'#231946')
    disk(ball.x-.12,by-.1,.085,'#c9b8fe')
    disk(ball.x+.08,by-.14,.07,'#c9b8fe')
    disk(ball.x+.04,by+.09,.07,'#c9b8fe')
    if(!pitching && f.tick>0 && !f.play && (f.ballVel?.z??0)>=0 && hittable(f)){
      g.beginPath()
      for(const [x,z] of [[0,-.95],[.95,0],[0,.95],[-.95,0]])g.lineTo(ball.x+x!,by+z!)
      g.closePath()
      g.lineWidth=.26;g.strokeStyle='#2a1703';g.stroke()
      g.lineWidth=.14;g.strokeStyle='#ffd83d';g.stroke()
    }
    g.restore()
  }
  return {
    setPlayMode(mode:'bat'|'pitch'){pitching=mode==='pitch'},
    setPitchPreview(p:PitchPreview|null){preview=p},
    setDeadFans(seats:ReadonlySet<number>){dead=seats},
    setBrokenLights(_lights:ReadonlySet<number>){},
    setInning(next:Inning){inning=next},
    setBoard(_board:BoardState){},
    setPitcher(_look:PitcherLook){},
    setAim(next:AimShot|null){if(aim && !next)scale=0;aim=next},
    ground,
    setDelivery(_windup:number|null){},
    setStakes(_stakes:Stakes){},
    update:follow.update,
    draw
  }
}
