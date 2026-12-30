import {BALL_RADIUS,HZ,center,rack,type Base,type Decide,type Inning,type Pickup,type Pin,type Play,type Shift,type Throw,type Vec} from './contracts'

export const THROW_SPEED=24
/** Live-game throw speed (m/s). Showcase/challenge seeds (<= 1000) keep THROW_SPEED for deterministic puzzles. */
export const LIVE_THROW_SPEED=15
/** Ticks from pickup to release, calm to hurried. The calmest one that still beats the runner is used. */
export const WINDUPS=[30,20,12]
/** Live-game windup ticks, giving fielders a readable delivery and runners a fairer spare race. */
export const LIVE_WINDUPS=[42,32,24]
/** Live-game human throw aim spread (radians, triangular [-1,1] max): calmer on single pins, wider when hurried or threading clusters. */
const HUMAN_AIM={calm:.06,hurried:.12,perPin:.02}
// Measured from the engine: pin radius, ball/pin mass, bounce between ball and pin, shared speed loss per second.
const PIN_RADIUS=.235, MASS_RATIO=4, DAMPING=.5
/** Planning guesses with no engine equivalent, fitted to real throws in reports/balance-pass4.md. The solver alone decides what falls. */
export const MODEL={
  bounce:0,
  sweep:.29,     // reach of a tumbling pin, metres
  drag:24,       // how fast a struck pin gives up, m/s^2
  carry:.52,     // how far a struck pin is dragged along with whatever hit it, from 0 (straight off the contact) to 1
  slide:2.4,     // how fast a moving pin loses speed, per second. Measured, with Pin.vel
  drift:.25,     // without Pin.vel: how far a pin touching the ball slides before release, metres
  fade:.4,       // and how quickly that dies away with distance, metres
  dead:.9,       // how solidly a fallen pin turns the ball, from 0 (ignored) to 1 (like an upright one)
  log:.55,       // reach of a fallen pin once the ball sends it rolling, metres. It is lying lengthways.
  fall:45,       // ticks from contact to counted down
  wobble:.18,    // metres of error a line should survive: pins drift during the windup and the estimate is rough
  partial:.5,    // worth of a line that leaves pins up, against one that clears
}
const FAN=160, SPACING=.03           // most lines tried across the rack, and the gap wanted between them in metres
const LOOKAHEAD=1.9                  // seconds of undamped travel; the ball has all but stopped by then

type Flat={x:number,z:number}
type Hit={pin:Pin,time:number}

// One estimate runs at a time, so the working arrays are shared instead of rebuilt for every line.
// Mover 0 is the ball and every later one is a struck pin. `nextTime` and `nextPin` cache its next collision.
const MOST=64
const buffer=()=>new Float64Array(MOST)
const pinX=buffer(), pinZ=buffer(), x=buffer(), z=buffer(), vx=buffer(), vz=buffer(), from=buffer(), until=buffer(), nextTime=buffer(), wide=buffer()
const nextPin=new Int32Array(MOST), standingUp=new Uint8Array(MOST)
/** Results of the last trace: which pins were reached, in order, and when. */
const hitPin=new Int32Array(MOST), hitTime=buffer()
let pinCount=0
/** Fallen pins follow the upright ones in the pin arrays, three circles along each. Only the ball can hit them. */
let solidCount=0
const owner=new Int32Array(MOST)

/** Put every pin where it should be when a throw released `wait` seconds from now gets to it. */
function load(ball:Flat,standing:Pin[],fallen:Pin[]=[],wait=0,throwSpeed=THROW_SPEED){
  const place=(pin:Pin,i:number,along=0,ax=0,az=0)=>{
    const {pos,vel}=pin, dx=pos.x-ball.x, dz=pos.z-ball.z, d=Math.hypot(dx,dz)||1, gap=Math.max(0,d-BALL_RADIUS-PIN_RADIUS)
    let sx=0, sz=0
    if(vel){
      const time=(1-Math.exp(-MODEL.slide*(wait+gap/throwSpeed)))/MODEL.slide
      sx=vel.x*time; sz=vel.z*time
    }else if(!pin.down){
      // No velocity given. Pins beside the ball were usually just hit, so expect them a little further out.
      const slide=MODEL.drift*Math.exp(-gap/MODEL.fade)/d
      sx=dx*slide; sz=dz*slide
    }
    pinX[i]=pos.x+sx+along*ax; pinZ[i]=pos.z+sz+along*az
  }
  pinCount=solidCount=Math.min(standing.length,30)
  for(let i=0;i<pinCount;i++) place(standing[i],i)
  if(MODEL.dead) for(const pin of fallen){
    if(solidCount+3>MOST) break
    // The pin's own up axis, laid flat.
    const {x:qx,y:qy,z:qz,w}=pin.rot, ax=2*(qx*qy-w*qz), az=2*(qy*qz+w*qx)
    for(const along of [0,-.33,.33]){owner[solidCount]=pin.id;place(pin,solidCount++,along,ax,az)}
  }
}
function seek(m:number){
  const mx=x[m], mz=z[m], ux=vx[m], uz=vz[m], a=ux*ux+uz*uz, reach=wide[m]+PIN_RADIUS
  let time=Infinity, pin=-1
  // Tumbling pins mostly clear the ones lying down.
  if(a>=1e-6) for(let i=0;i<(m?pinCount:solidCount);i++){
    if(!standingUp[i]) continue
    const dx=pinX[i]-mx, dz=pinZ[i]-mz, b=dx*ux+dz*uz
    if(b<=0) continue
    const disc=b*b-a*(dx*dx+dz*dz-reach*reach)
    if(disc<0) continue
    const t=from[m]+Math.max(0,(b-Math.sqrt(disc))/a)
    if(t<=until[m]&&t<time){time=t;pin=i}
  }
  nextTime[m]=time; nextPin[m]=pin
}
/** Rough top-down guess at which loaded pins a line would reach. Returns how many.
 * Ball and pins lose speed at nearly the same rate, so paths are solved undamped and the clock is stretched at the end. */
function trace(ballX:number,ballZ:number,dirX:number,dirZ:number,throwSpeed=THROW_SPEED):number{
  standingUp.fill(1,0,solidCount)
  x[0]=ballX; z[0]=ballZ; vx[0]=dirX*throwSpeed; vz[0]=dirZ*throwSpeed; from[0]=0; until[0]=LOOKAHEAD; wide[0]=BALL_RADIUS
  let movers=1, hits=0
  seek(0)
  while(hits<pinCount){
    let m=-1, time=Infinity
    for(let i=0;i<movers;i++) if(nextTime[i]<time){time=nextTime[i];m=i}
    if(m<0) break
    const pin=nextPin[m], dt=time-from[m], lying=pin>=pinCount
    standingUp[pin]=0
    if(lying) for(let i=pinCount;i<solidCount;i++) if(owner[i]===owner[pin]) standingUp[i]=0
    x[m]+=vx[m]*dt; z[m]+=vz[m]*dt; from[m]=time
    let nx=pinX[pin]-x[m], nz=pinZ[pin]-z[m]
    const gap=Math.sqrt(nx*nx+nz*nz)
    if(gap>1e-6){nx/=gap;nz/=gap}else{const speed=Math.sqrt(vx[m]*vx[m]+vz[m]*vz[m]);nx=vx[m]/speed;nz=vz[m]/speed}
    const mass=m?1:MASS_RATIO, push=(lying?MODEL.dead:1)*(1+MODEL.bounce)*Math.max(0,vx[m]*nx+vz[m]*nz)/(mass+1), speed=push*mass
    const before=Math.sqrt(vx[m]*vx[m]+vz[m]*vz[m])||1, off=1-MODEL.carry
    let ux=off*nx+MODEL.carry*vx[m]/before, uz=off*nz+MODEL.carry*vz[m]/before
    const length=Math.sqrt(ux*ux+uz*uz)||1
    ux/=length; uz/=length
    vx[m]-=push*nx; vz[m]-=push*nz
    const struck=movers++
    wide[struck]=lying?MODEL.log:MODEL.sweep
    x[struck]=pinX[pin]; z[struck]=pinZ[pin]; vx[struck]=speed*ux; vz[struck]=speed*uz
    from[struck]=time; until[struck]=time+speed/(2*MODEL.drag)
    if(!lying){hitPin[hits]=pin;hitTime[hits++]=-Math.log(1-DAMPING*time)/DAMPING}
    for(let i=0;i<movers;i++) if(i===m||i===struck||nextPin[i]===pin) seek(i)
  }
  return hits
}
/** The same guess for one line, as a list in time order. */
export function estimate(ball:Flat,dir:Flat,standing:Pin[],fallen:Pin[]=[],wait=0):Hit[]{
  load(ball,standing,fallen,wait)
  return Array.from({length:trace(ball.x,ball.z,dir.x,dir.z)},(_,i)=>({pin:standing[hitPin[i]],time:hitTime[i]}))
}

export type Plan=Throw&{expected:number,targets:number,finishTick:number|null}

const share=new Float64Array(FAN), clearTicks=new Float64Array(FAN)
const kernel=new Float64Array(FAN)
/** Which loaded pins belong to the rack being cleared. */
const wanted=new Uint8Array(MOST)
let reached=0, ticks=Infinity

// The two busy loops stand alone and touch only the arrays above. Inside plan(), V8 recompiled them on the first real pickup.
/** Trace one line. Leaves the wanted pins it reaches in `reached`, and the ticks until the last one counts in `ticks`. */
function look(ball:Flat,angle:number,total:number,throwSpeed=THROW_SPEED){
  const hits=trace(ball.x,ball.z,Math.sin(angle),Math.cos(angle),throwSpeed)
  let last=0
  reached=0
  for(let i=0;i<hits;i++) if(wanted[hitPin[i]]){reached++;last=hitTime[i]}
  ticks=reached===total?Math.ceil(last*HZ)+MODEL.fall:Infinity
}
/** What entry `i` of a run of lines is worth: its neighbours' worth, weighted by how likely the throw is to become them. */
function rate(part:Float64Array,clear:Float64Array,count:number,i:number,width:number,time:number):number{
  let score=0
  for(let j=Math.max(0,i-width);j<=Math.min(count-1,i+width);j++) score+=kernel[Math.abs(i-j)]*((clear[j]<time?1:0)+MODEL.partial*part[j])
  return score
}

/** Lines a plain sweep can step over: ball into one pin so that it carries into another, and the gap between two pins. */
export function bridges(ball:Flat,pins:Pin[]):number[]{
  const angles:number[]=[]
  for(const a of pins) for(const b of pins){
    if(a===b) continue
    const dx=b.pos.x-a.pos.x, dz=b.pos.z-a.pos.z, gap=Math.hypot(dx,dz)
    const ax=a.pos.x-ball.x, az=a.pos.z-ball.z, away=Math.hypot(ax,az)
    if(gap<1e-6||away<1e-6) continue
    // Undo the carry to find the contact that sends pin a at pin b, then where the ball has to be to make it.
    // The carry follows the ball's own line, which is what we are looking for, so start at pin a and refine.
    const ux=dx/gap, uz=dz/gap, c=MODEL.carry, off=1-c, reach=BALL_RADIUS+PIN_RADIUS
    let fx=ax/away, fz=az/away, found=true
    for(let pass=0;pass<4&&found;pass++){
      const along=c*(ux*fx+uz*fz), disc=along*along-c*c+off*off, pull=along+Math.sqrt(Math.max(0,disc))
      const nx=(pull*ux-c*fx)/off, nz=(pull*uz-c*fz)/off, tx=ax-nx*reach, tz=az-nz*reach, d=Math.hypot(tx,tz)
      found=disc>=0&&pull>0&&tx*nx+tz*nz>0&&d>1e-6
      if(found){fx=tx/d;fz=tz/d}
    }
    if(found) angles.push(Math.atan2(fx,fz))
    if(a.id<b.id) angles.push(Math.atan2((a.pos.x+b.pos.x)/2-ball.x,(a.pos.z+b.pos.z)/2-ball.z))
  }
  return angles
}

/** Pick a line from where the ball really is. `expected` is the fielder's opinion, for logs only. */
export function plan(p:Pickup,called?:{speed:number,windup:number}):Plan{
  const ball=p.ball, start=Math.ceil(p.tick)
  const live=p.seed>1000, throwSpeed=called?.speed??(live?LIVE_THROW_SPEED:THROW_SPEED), windups=called?[called.windup]:live?LIVE_WINDUPS:WINDUPS
  // Upright pins from other racks stay in the estimate as obstacles but earn nothing.
  const up=p.standing.filter(pin=>!pin.down).slice(0,30), fallen=p.fallen??[], total=up.filter(pin=>pin.base===p.base).length
  const finish=(angle:number,windup:number,expected:number,ticks:number):Plan=>({
    releaseTick:start+windup,velocity:{x:Math.sin(angle)*throwSpeed,y:0,z:Math.cos(angle)*throwSpeed},
    expected,targets:total,finishTick:ticks<Infinity?start+windup+ticks:null})

  const resting=(pin:Pin)=>!pin.vel||pin.vel.x**2+pin.vel.z**2<4e-4
  const still=up.every(resting)&&fallen.every(resting)
  up.forEach((pin,i)=>{wanted[i]=pin.base===p.base?1:0})
  let low=0, step=0, count=0, width=0
  let extra:{angle:number,share:Float64Array,ticks:Float64Array}[]=[]
  /** Try every line against the rack as it should be `windup` ticks from now. False if there is nothing to aim at. */
  const survey=(windup:number):boolean=>{
    load(ball,up,fallen,windup/HZ,throwSpeed)
    // Every line starts at the ball, so a line is just an angle. Measure them from one pin to avoid the wrap at 180 degrees.
    let middle=0, high=-Infinity, near=Infinity, far=0
    low=Infinity
    for(let i=0;i<pinCount;i++){
      if(up[i].base!==p.base) continue
      const dx=pinX[i]-ball.x, dz=pinZ[i]-ball.z, d=Math.hypot(dx,dz)
      if(d<1e-6) continue
      let angle=Math.atan2(dx,dz)
      if(low===Infinity) middle=angle
      angle-=middle
      if(angle>Math.PI) angle-=2*Math.PI
      if(angle<-Math.PI) angle+=2*Math.PI
      low=Math.min(low,angle); high=Math.max(high,angle); near=Math.min(near,d); far+=d/total
    }
    if(low===Infinity) return false
    const pad=Math.min(.9,.65/Math.max(.65,near))
    low+=middle-pad; high+=middle+pad
    count=Math.min(FAN,Math.ceil((high-low)*far/SPACING)); step=(high-low)/count
    for(let i=0;i<count;i++){look(ball,low+(i+.5)*step,total,throwSpeed);share[i]=reached/total;clearTicks[i]=ticks}
    const spread=Math.max(.5,MODEL.wobble/far/step)
    width=Math.min(count-1,Math.ceil(2.5*spread))
    for(let k=0;k<=width;k++) kernel[k]=Math.exp(-k*k/(2*spread*spread))
    // Small leaves also get their exact bridge lines, each with its own neighbours.
    const moved=total===2||total===3?up.flatMap((pin,i)=>pin.base===p.base?[{...pin,pos:{x:pinX[i],y:pin.pos.y,z:pinZ[i]}}]:[]):[]
    extra=bridges(ball,moved).map(angle=>{
      const near={angle,share:new Float64Array(2*width+1),ticks:new Float64Array(2*width+1)}
      for(let k=-width;k<=width;k++){look(ball,angle+k*step,total,throwSpeed);near.share[k+width]=reached/total;near.ticks[k+width]=ticks}
      return near
    })
    return true
  }

  let result:Plan|undefined
  for(const windup of windups){
    // A rack at rest looks the same whenever the throw goes.
    if((!result||!still)&&!survey(windup)){
      const c=center(p.base), dx=c.x-ball.x, dz=c.z-ball.z
      return finish(Math.hypot(dx,dz)>1e-6?Math.atan2(dx,dz):Math.PI,windups[0],0,Infinity)
    }
    const time=p.arrivalTick-start-windup
    let best=-1, angle=0, part=0, cleared=Infinity
    for(let i=0;i<count;i++){
      const score=rate(share,clearTicks,count,i,width,time)
      if(score>best+1e-9){best=score;angle=low+(i+.5)*step;part=share[i];cleared=clearTicks[i]}
    }
    for(const line of extra){
      const score=rate(line.share,line.ticks,2*width+1,width,width,time)
      if(score>best+1e-9){best=score;angle=line.angle;part=line.share[width];cleared=line.ticks[width]}
    }
    result=finish(angle,windup,Math.round(part*total),cleared)
    if(cleared<time) break
  }
  return result!
}

/** Deterministic triangular aim error in [-1, 1] for live throws so fielders feel human under pressure. */
function aimJitter(seed:number,tick:number,base:Base){
  const h=Math.imul((seed*0x9e3779b1)^(Math.round(tick)*0x85ebca6b)^(base*0x27d4eb2d),0x27d4eb2f)>>>0
  return (h&0xffff)/65535+(h>>>16)/65535-1
}

export const decide:Decide=p=>{
  const planned=plan(p)
  if(p.seed<=1000) return {releaseTick:planned.releaseTick,velocity:planned.velocity}
  const hurried=planned.releaseTick-Math.ceil(p.tick)<=LIVE_WINDUPS[1]
  const extra=Math.max(0,Math.min(4,planned.targets-1))*HUMAN_AIM.perPin
  const spread=(hurried?HUMAN_AIM.hurried:HUMAN_AIM.calm)+extra
  const angle=Math.atan2(planned.velocity.x,planned.velocity.z)+aimJitter(p.seed,p.tick,p.base)*spread
  return {releaseTick:planned.releaseTick,velocity:{x:Math.sin(angle)*LIVE_THROW_SPEED,y:0,z:Math.cos(angle)*LIVE_THROW_SPEED}}
}

/** Where the fielder stands for the next pitch. The player can see it, so it is a bluff they are meant to call.
 * `'right'` guards first, `'left'` guards third, `'center'` guards second.
 *
 * Shade toward the base last hit to, safe or out. Two exceptions, both from reports/balance-pass5.md:
 * a batter going back and forth between first and third gets the middle, because chasing them is always one hit late,
 * and with nothing at a side to chase, two outs and a runner on third means guarding the quick single.
 * Pitches that never reached a rack say nothing. */
export function chooseShift(history:readonly {result:Play['result'],base?:Base}[],inning:Inning):Shift{
  let last:Base|undefined, before:Base|undefined
  for(let i=history.length-1;i>=0&&!before;i--){
    const {base}=history[i]
    if(base) last?before=base:last=base
  }
  if(!last||last===2) return inning.outs===2&&inning.bases[2]!==null?'right':'center'
  if(before&&before!==2&&before!==last) return 'center'
  return last===1?'right':'left'
}

// Run the planner a few times while the page loads. The first calls are several times slower, and that would land on a pickup.
// Fractions everywhere, as from the engine: code warmed up on whole numbers is thrown away when a fraction arrives.
{
  const ball={x:.4,y:BALL_RADIUS,z:-20.1}, lying={x:.7,y:.01,z:.02,w:.7}
  const pins=rack(2).map(pin=>({...pin,pos:{x:pin.pos.x+.01,y:.51,z:pin.pos.z+.01},rot:{x:.01,y:.01,z:.01,w:.99},vel:{x:.3,y:.01,z:-.3}}))
  for(let i=0;i<12;i++){
    const down=i%4*2+i%2, fallen=pins.slice(0,down).map(pin=>({...pin,down:true,rot:{...lying}}))
    // A clock too short to win makes it look at the rack for every windup.
    plan({tick:0,ball,standing:pins.slice(down),fallen,arrivalTick:i<8?20:4*HZ,base:2,seed:i%2?1001:0})
  }
}
