import {BALL_RADIUS,HZ,center,type Decide,type Pickup,type Pin,type Throw,type Vec} from './contracts'

export const THROW_SPEED=24
/** Ticks from pickup to release, calm to hurried. The calmest one that still beats the runner is used. */
export const WINDUPS=[30,20,12]
// Measured from the engine: pin radius, ball/pin mass, bounce between ball and pin, shared speed loss per second.
const PIN_RADIUS=.235, MASS_RATIO=4, DAMPING=.5
/** Planning guesses with no engine equivalent, fitted to real throws in reports/balance-review.md. The solver alone decides what falls. */
export const MODEL={
  bounce:.1,
  sweep:.3,      // reach of a tumbling pin, metres
  drag:12,       // how fast a struck pin gives up, m/s^2
  fall:45,       // ticks from contact to counted down
  wobble:.07,    // metres either side of a line that it should survive
}
const LOOKAHEAD=1.9                  // seconds of undamped travel; the ball has all but stopped by then

type Flat={x:number,z:number}
type Mover=Flat&{vx:number,vz:number,r:number,mass:number,from:number,until:number}
type Hit={pin:Pin,time:number}

/** Rough top-down guess at which upright pins a line would reach, in time order.
 * Ball and pins lose speed at nearly the same rate, so paths are solved undamped and the clock is stretched at the end. */
export function estimate(ball:Flat,dir:Flat,standing:Pin[]):Hit[]{
  const left=[...standing], hits:Hit[]=[]
  const movers:Mover[]=[{x:ball.x,z:ball.z,vx:dir.x*THROW_SPEED,vz:dir.z*THROW_SPEED,r:BALL_RADIUS,mass:MASS_RATIO,from:0,until:LOOKAHEAD}]
  while(left.length){
    let time=Infinity, who:Mover|undefined, index=-1
    for(const m of movers) for(let i=0;i<left.length;i++){
      const dx=left[i].pos.x-m.x, dz=left[i].pos.z-m.z, reach=m.r+PIN_RADIUS
      const a=m.vx*m.vx+m.vz*m.vz, b=dx*m.vx+dz*m.vz, c=dx*dx+dz*dz-reach*reach
      const disc=b*b-a*c
      if(b<=0||disc<0||a<1e-6) continue
      const t=m.from+Math.max(0,(b-Math.sqrt(disc))/a)
      if(t<=m.until&&t<time){time=t;who=m;index=i}
    }
    if(!who) break
    const pin=left.splice(index,1)[0], m=who, dt=time-m.from
    m.x+=m.vx*dt; m.z+=m.vz*dt; m.from=time
    let nx=pin.pos.x-m.x, nz=pin.pos.z-m.z
    const gap=Math.hypot(nx,nz), speed=Math.hypot(m.vx,m.vz)
    if(gap>1e-6){nx/=gap;nz/=gap}else{nx=m.vx/speed;nz=m.vz/speed}
    const push=(1+MODEL.bounce)*Math.max(0,m.vx*nx+m.vz*nz)/(m.mass+1)
    m.vx-=push*nx; m.vz-=push*nz
    const pinSpeed=push*m.mass
    movers.push({x:pin.pos.x,z:pin.pos.z,vx:pinSpeed*nx,vz:pinSpeed*nz,r:MODEL.sweep,mass:1,from:time,until:time+pinSpeed/(2*MODEL.drag)})
    hits.push({pin,time:-Math.log(1-DAMPING*time)/DAMPING})
  }
  return hits
}

export type Plan=Throw&{expected:number,targets:number,finishTick:number|null}

/** Pick a line from where the ball really is. `expected` is the fielder's opinion, for logs only. */
export function plan(p:Pickup):Plan{
  const from=p.ball, up=p.standing.filter(pin=>!pin.down)
  const targets=up.filter(pin=>pin.base===p.base), start=Math.ceil(p.tick)
  const toward=(x:number,z:number):Flat|null=>{
    const dx=x-from.x, dz=z-from.z, d=Math.hypot(dx,dz)
    return d>1e-6?{x:dx/d,z:dz/d}:null
  }
  const asVelocity=(d:Flat):Vec=>({x:d.x*THROW_SPEED,y:0,z:d.z*THROW_SPEED})
  // Upright pins from other racks stay in the estimate as obstacles but earn nothing.
  const targetTimes=(d:Flat)=>estimate(from,d,up).filter(h=>h.pin.base===p.base).map(h=>Math.ceil(h.time*HZ)+MODEL.fall)

  const lines:{dir:Flat,looks:number[][]}[]=[]
  for(const pin of targets){
    const straight=toward(pin.pos.x,pin.pos.z)
    if(!straight) continue
    const aim=(offset:number)=>toward(pin.pos.x-straight.z*offset,pin.pos.z+straight.x*offset)!
    for(let i=0;i<=22;i++){
      // Centre first, then alternating sides, so equal lines resolve to the plainest one.
      const offset=Math.ceil(i/2)*.05*(i%2?1:-1), dir=aim(offset)
      lines.push({dir,looks:[0,-1,1,-2,2].map(n=>aim(offset+n*MODEL.wobble)).map(targetTimes)})
    }
  }
  if(!lines.length){
    const c=center(p.base), dir=toward(c.x,c.z)??{x:0,z:-1}
    return {releaseTick:start+WINDUPS[0],velocity:asVelocity(dir),expected:0,targets:targets.length,finishTick:null}
  }

  const best=(windup:number)=>{
    const time=p.arrivalTick-start-windup
    let pick=lines[0], score:number[]=[]
    for(const line of lines){
      const inTime=line.looks.map(l=>l.filter(t=>t<time).length)
      const sum=(ns:number[])=>ns.reduce((a,b)=>a+b,0)
      const next=[
        inTime[0]===targets.length?1:0,
        inTime.filter(n=>n===targets.length).length,
        sum(inTime),
        sum(line.looks.map(l=>l.length)),
        -(line.looks[0].at(-1)??Infinity),
      ]
      const diff=next.findIndex((n,i)=>n!==score[i])
      if(!score.length||(diff>=0&&next[diff]>score[diff])){pick=line;score=next}
    }
    return {pick,clears:score[0]>0,windup}
  }
  let choice=best(WINDUPS[0])
  for(const windup of WINDUPS.slice(1)){
    if(choice.clears) break
    choice=best(windup)
  }
  const releaseTick=start+choice.windup, look=choice.pick.looks[0]
  return {releaseTick,velocity:asVelocity(choice.pick.dir),expected:look.length,targets:targets.length,
    finishTick:look.length===targets.length?releaseTick+look.at(-1)!:null}
}

export const decide:Decide=p=>{
  const {releaseTick,velocity}=plan(p)
  return {releaseTick,velocity}
}
