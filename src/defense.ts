import {BALL_RADIUS,HZ,center,rack,type Decide,type Pickup,type Pin,type Throw,type Vec} from './contracts'

export const THROW_SPEED=24
/** Ticks from pickup to release, calm to hurried. The calmest one that still beats the runner is used. */
export const WINDUPS=[30,20,12]
// Measured from the engine: pin radius, ball/pin mass, bounce between ball and pin, shared speed loss per second.
const PIN_RADIUS=.235, MASS_RATIO=4, DAMPING=.5
/** Planning guesses with no engine equivalent, fitted to real throws in reports/balance-pass3.md. The solver alone decides what falls. */
export const MODEL={
  bounce:.1,
  sweep:.285,    // reach of a tumbling pin, metres
  drag:20,       // how fast a struck pin gives up, m/s^2
  carry:.55,     // how far a struck pin is dragged along with whatever hit it, from 0 (straight off the contact) to 1
  drift:.25,     // how far a pin touching the ball slides before release, metres
  fade:.4,       // and how quickly that dies away with distance, metres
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
const MOST=31
const buffer=()=>new Float64Array(MOST)
const pinX=buffer(), pinZ=buffer(), x=buffer(), z=buffer(), vx=buffer(), vz=buffer(), from=buffer(), until=buffer(), nextTime=buffer()
const nextPin=new Int32Array(MOST), standingUp=new Uint8Array(MOST)
/** Results of the last trace: which pins were reached, in order, and when. */
const hitPin=new Int32Array(MOST), hitTime=buffer()
let pinCount=0

/** Pins beside the ball were usually just hit and are still sliding, so expect them a little further out by release. */
function load(ball:Flat,standing:Pin[]){
  pinCount=Math.min(standing.length,MOST-1)
  for(let i=0;i<pinCount;i++){
    const {x:px,z:pz}=standing[i].pos, dx=px-ball.x, dz=pz-ball.z, d=Math.hypot(dx,dz)||1
    const slide=MODEL.drift*Math.exp(-Math.max(0,d-BALL_RADIUS-PIN_RADIUS)/MODEL.fade)/d
    pinX[i]=px+dx*slide; pinZ[i]=pz+dz*slide
  }
}
function seek(m:number){
  const mx=x[m], mz=z[m], ux=vx[m], uz=vz[m], a=ux*ux+uz*uz, reach=(m?MODEL.sweep:BALL_RADIUS)+PIN_RADIUS
  let time=Infinity, pin=-1
  if(a>=1e-6) for(let i=0;i<pinCount;i++){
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
function trace(ballX:number,ballZ:number,dirX:number,dirZ:number):number{
  standingUp.fill(1,0,pinCount)
  x[0]=ballX; z[0]=ballZ; vx[0]=dirX*THROW_SPEED; vz[0]=dirZ*THROW_SPEED; from[0]=0; until[0]=LOOKAHEAD
  let movers=1, hits=0
  seek(0)
  while(hits<pinCount){
    let m=-1, time=Infinity
    for(let i=0;i<movers;i++) if(nextTime[i]<time){time=nextTime[i];m=i}
    if(m<0) break
    const pin=nextPin[m], dt=time-from[m]
    standingUp[pin]=0
    x[m]+=vx[m]*dt; z[m]+=vz[m]*dt; from[m]=time
    let nx=pinX[pin]-x[m], nz=pinZ[pin]-z[m]
    const gap=Math.sqrt(nx*nx+nz*nz)
    if(gap>1e-6){nx/=gap;nz/=gap}else{const speed=Math.sqrt(vx[m]*vx[m]+vz[m]*vz[m]);nx=vx[m]/speed;nz=vz[m]/speed}
    const mass=m?1:MASS_RATIO, push=(1+MODEL.bounce)*Math.max(0,vx[m]*nx+vz[m]*nz)/(mass+1), speed=push*mass
    const before=Math.sqrt(vx[m]*vx[m]+vz[m]*vz[m])||1, off=1-MODEL.carry
    let ux=off*nx+MODEL.carry*vx[m]/before, uz=off*nz+MODEL.carry*vz[m]/before
    const length=Math.sqrt(ux*ux+uz*uz)||1
    ux/=length; uz/=length
    vx[m]-=push*nx; vz[m]-=push*nz
    const struck=movers++
    x[struck]=pinX[pin]; z[struck]=pinZ[pin]; vx[struck]=speed*ux; vz[struck]=speed*uz
    from[struck]=time; until[struck]=time+speed/(2*MODEL.drag)
    hitPin[hits]=pin; hitTime[hits++]=-Math.log(1-DAMPING*time)/DAMPING
    for(let i=0;i<movers;i++) if(i===m||i===struck||nextPin[i]===pin) seek(i)
  }
  return hits
}
/** The same guess for one line, as a list in time order. */
export function estimate(ball:Flat,dir:Flat,standing:Pin[]):Hit[]{
  load(ball,standing)
  return Array.from({length:trace(ball.x,ball.z,dir.x,dir.z)},(_,i)=>({pin:standing[hitPin[i]],time:hitTime[i]}))
}

export type Plan=Throw&{expected:number,targets:number,finishTick:number|null}

const share=new Float64Array(FAN), clearTicks=new Float64Array(FAN)
const kernel=new Float64Array(FAN)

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
export function plan(p:Pickup):Plan{
  const ball=p.ball, start=Math.ceil(p.tick)
  // Upright pins from other racks stay in the estimate as obstacles but earn nothing.
  const up=p.standing.filter(pin=>!pin.down), targets=up.filter(pin=>pin.base===p.base), total=targets.length
  const finish=(angle:number,windup:number,expected:number,ticks:number):Plan=>({
    releaseTick:start+windup,velocity:{x:Math.sin(angle)*THROW_SPEED,y:0,z:Math.cos(angle)*THROW_SPEED},
    expected,targets:total,finishTick:ticks<Infinity?start+windup+ticks:null})

  // Every line starts at the ball, so a line is just an angle. Measure them from one pin to avoid the wrap at 180 degrees.
  let middle=0, low=Infinity, high=-Infinity, near=Infinity, far=0
  for(const {pos} of targets){
    const dx=pos.x-ball.x, dz=pos.z-ball.z, d=Math.hypot(dx,dz)
    if(d<1e-6) continue
    let angle=Math.atan2(dx,dz)
    if(low===Infinity) middle=angle
    angle-=middle
    if(angle>Math.PI) angle-=2*Math.PI
    if(angle<-Math.PI) angle+=2*Math.PI
    low=Math.min(low,angle); high=Math.max(high,angle); near=Math.min(near,d); far+=d/total
  }
  if(low===Infinity){
    const c=center(p.base), dx=c.x-ball.x, dz=c.z-ball.z
    return finish(Math.hypot(dx,dz)>1e-6?Math.atan2(dx,dz):Math.PI,WINDUPS[0],0,Infinity)
  }
  const pad=Math.min(.9,.65/Math.max(.65,near))
  low+=middle-pad; high+=middle+pad
  const count=Math.min(FAN,Math.ceil((high-low)*far/SPACING)), step=(high-low)/count

  load(ball,up)
  let reached=0, ticks=Infinity
  const look=(dirX:number,dirZ:number)=>{
    const hits=trace(ball.x,ball.z,dirX,dirZ)
    let last=0
    reached=0
    for(let i=0;i<hits;i++) if(up[hitPin[i]].base===p.base){reached++;last=hitTime[i]}
    ticks=reached===total?Math.ceil(last*HZ)+MODEL.fall:Infinity
  }
  for(let i=0;i<count;i++){
    const angle=low+(i+.5)*step
    look(Math.sin(angle),Math.cos(angle))
    share[i]=reached/total; clearTicks[i]=ticks
  }
  // A line is worth what its neighbours are worth, weighted by how likely the throw is to become them.
  const spread=Math.max(.5,MODEL.wobble/far/step), width=Math.min(count-1,Math.ceil(2.5*spread))
  for(let k=0;k<=width;k++) kernel[k]=Math.exp(-k*k/(2*spread*spread))
  const worth=(cleared:number,part:number,time:number)=>(cleared<time?1:0)+MODEL.partial*part

  // Small leaves also get their exact bridge lines, each with its own neighbours.
  const extra=total===2||total===3?bridges(ball,targets).map(angle=>{
    const near:{share:number,ticks:number}[]=[]
    for(let k=-width;k<=width;k++){
      look(Math.sin(angle+k*step),Math.cos(angle+k*step))
      near.push({share:reached/total,ticks})
    }
    return {angle,near}
  }):[]

  let result:Plan|undefined
  for(const windup of WINDUPS){
    const time=p.arrivalTick-start-windup
    let best=-1, angle=0, part=0, cleared=Infinity
    for(let i=0;i<count;i++){
      let score=0
      for(let j=Math.max(0,i-width);j<=Math.min(count-1,i+width);j++) score+=kernel[Math.abs(i-j)]*worth(clearTicks[j],share[j],time)
      if(score>best+1e-9){best=score;angle=low+(i+.5)*step;part=share[i];cleared=clearTicks[i]}
    }
    for(const line of extra){
      let score=0
      for(let k=-width;k<=width;k++) score+=kernel[Math.abs(k)]*worth(line.near[k+width].ticks,line.near[k+width].share,time)
      if(score>best+1e-9){best=score;angle=line.angle;part=line.near[width].share;cleared=line.near[width].ticks}
    }
    result=finish(angle,windup,Math.round(part*total),cleared)
    if(cleared<time) break
  }
  return result!
}

export const decide:Decide=p=>{
  const {releaseTick,velocity}=plan(p)
  return {releaseTick,velocity}
}

// Run the planner a few times while the page loads. The first calls are several times slower, and that would land on a pickup.
{
  const ball={x:.4,y:BALL_RADIUS,z:-20}, standing=rack(2)
  for(let i=0;i<4;i++) plan({tick:0,ball,standing:standing.slice(i),arrivalTick:4*HZ,base:2,seed:0})
}
