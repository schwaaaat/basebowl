import {RELAY_DRAW,RELAY_SPEED,type Level,type Pickup} from './contracts'
import {plan} from './defense'

/** The pins still up, as the fielder sees them. `u` runs 0 to 1 across the picture, `size` shrinks with distance. */
export type Leave={ref:number,lo:number,hi:number,flip:boolean,pins:{u:number,size:number}[]}

const turn=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
export function leaveView(p:Pickup):Leave{
  const seen=p.standing.filter(pin=>!pin.down).map(({pos})=>{
    const x=pos.x-p.ball.x,z=pos.z-p.ball.z
    return {angle:Math.atan2(x,z),far:Math.max(.55,Math.hypot(x,z))}
  })
  const ref=seen[0]?.angle??0,near=Math.min(...seen.map(s=>s.far),50),room=Math.max(.12,Math.asin(Math.min(.95,.55/near)))
  const rel=seen.map(s=>turn(s.angle-ref)),middle=(Math.min(...rel)+Math.max(...rel))/2
  // Standing in the wreckage he can have pins all round him. A full turn is as wide as it gets.
  const half=Math.min(3.1,Math.max(.24,(Math.max(...rel)-Math.min(...rel))/2+room))
  // Throwing back towards the plate he faces the camera. Keep his left on the left of the screen.
  const flip=Math.cos(ref+middle)>.35
  const leave:Leave={ref,lo:middle-half,hi:middle+half,flip,pins:[]}
  leave.pins=seen.map((s,i)=>({u:uOf(leave,ref+rel[i]),size:Math.min(1,.45+.55*near/s.far)})).sort((a,b)=>a.size-b.size)
  return leave
}
export function uOf(l:Leave,angle:number){
  const u=(turn(angle-l.ref-(l.lo+l.hi)/2)+(l.hi-l.lo)/2)/(l.hi-l.lo)
  return l.flip?u:1-u
}
export const angleOf=(l:Leave,u:number)=>l.ref+l.lo+(l.flip?u:1-u)*(l.hi-l.lo)

/** Half the gold line, as a share of the picture. Better opposition leaves less of it, and less time. */
export const lineHalf=(level:Level)=>.1-.01*level
export const secondsToThrow=(level:Level)=>1.15-.1*level

export type Line={angle:number,speed:number}
/** On the gold the throw is the one that was seen to work. Anywhere else, or with no gold to aim at, it goes where the player pointed. */
export function callThrow(l:Leave,u:number,line:Line|undefined,level:Level):Line&{locked:boolean}{
  if(line && Math.abs(u-uOf(l,line.angle))<=lineHalf(level))return {...line,locked:true}
  return {angle:angleOf(l,Math.max(0,Math.min(1,u))),speed:RELAY_SPEED,locked:false}
}

/** Harder is not always better. Some racks want a firm push. */
const SPEEDS=[RELAY_SPEED,80,50]
/** Throws worth trying: the line the fielder believes in, then either side of it, each at every speed he has. */
export function* linesToTry(p:Pickup):Generator<Line>{
  const {velocity:v}=plan(p,{speed:RELAY_SPEED,windup:RELAY_DRAW}),best=Math.atan2(v.x,v.z)
  for(let i=0;i<17;i++)for(const speed of SPEEDS)yield {angle:best+(i%2?1:-1)*Math.ceil(i/2)*.02,speed}
}

const SWEEP=.95
/** The picture, the clock and the press. Everything about where the ball goes is above. */
export function createThrowCall(root:HTMLElement,onThrow:(call:Line&{locked:boolean})=>void){
  const canvas=root.querySelector('canvas')!,label=root.querySelector('strong')!,g=canvas.getContext('2d')
  const coarse=matchMedia('(pointer:coarse)')
  let leave:Leave|undefined,line:Line|undefined,level:Level=0,elapsed=0,linger=0,open=false,keys=false,mark=0,thrown:{u:number,locked:boolean}|undefined
  const marker=()=>{const t=(elapsed/SWEEP+.1)%2;return t<1?t:2-t}
  function paint(){
    if(!g || !leave)return
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio||1)
    if(canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
    g.setTransform(dpr,0,0,dpr,0,0)
    g.clearRect(0,0,w,h)
    const floor=h*.44
    g.fillStyle='#0a1a2b';g.fillRect(0,0,w,floor)
    const wood=g.createLinearGradient(0,floor,0,h)
    wood.addColorStop(0,'#8a4f2a');wood.addColorStop(1,'#d08b4e')
    g.fillStyle=wood;g.fillRect(0,floor,w,h-floor)
    if(line){
      const at=uOf(leave,line.angle)*w,half=lineHalf(level)*w
      g.fillStyle='#ffdb41b8';g.fillRect(at-half,0,half*2,h)
      g.fillStyle='#fff9e5';g.fillRect(at-half,0,2,h);g.fillRect(at+half-2,0,2,h)
    }
    for(const {u,size} of leave.pins){
      const x=u*w,tall=h*.62*size,foot=floor+(h-floor)*(.2+.7*Math.max(0,(size-.45)/.55)),r=tall*.17
      g.fillStyle='#0004';g.beginPath();g.ellipse(x,foot,r*1.2,r*.4,0,0,Math.PI*2);g.fill()
      g.beginPath()
      g.moveTo(x-r*.62,foot)
      g.bezierCurveTo(x-r*1.5,foot-tall*.38,x-r*.42,foot-tall*.56,x-r*.5,foot-tall*.72)
      g.bezierCurveTo(x-r*.95,foot-tall*1.04,x+r*.95,foot-tall*1.04,x+r*.5,foot-tall*.72)
      g.bezierCurveTo(x+r*.42,foot-tall*.56,x+r*1.5,foot-tall*.38,x+r*.62,foot)
      g.closePath()
      g.fillStyle='#fff9ef';g.fill();g.lineWidth=1.5;g.strokeStyle='#101f32';g.stroke()
      g.fillStyle='#e5383b';g.fillRect(x-r*.48,foot-tall*.68,r*.96,tall*.055);g.fillRect(x-r*.48,foot-tall*.59,r*.96,tall*.055)
    }
    if(thrown || keys || !coarse.matches){
      const x=(thrown?.u??mark)*w
      g.fillStyle='#101f32';g.fillRect(x-4,0,8,h)
      g.fillStyle=thrown?(thrown.locked?'#89edb0':line?'#ff563b':'#fff'):'#fff';g.fillRect(x-2,0,4,h)
      g.beginPath();g.moveTo(x-9,0);g.lineTo(x+9,0);g.lineTo(x,12);g.closePath();g.fill()
    }
    const left=thrown?0:Math.max(0,1-elapsed/secondsToThrow(level))
    g.fillStyle='#101f32';g.fillRect(0,h-8,w,8)
    g.fillStyle=left<.35?'#ff563b':'#89edb0';g.fillRect(0,h-7,w*left,6)
  }
  function send(u:number){
    if(!open || !leave)return
    const call=callThrow(leave,u,line,level)
    thrown={u,locked:call.locked}
    shut(call.locked?'Locked on!':line?'Off the line!':'Let it fly!')
    onThrow(call)
  }
  /** Stay on screen for a moment, so a late tap lands here and not on whatever comes next. */
  function shut(text:string){
    open=false;linger=.5
    label.textContent=text
    paint()
  }
  root.onpointerdown=e=>{
    e.stopPropagation();e.preventDefault()
    if(e.button || !e.isPrimary)return
    const box=canvas.getBoundingClientRect()
    send((e.clientX-box.left)/box.width)
  }
  return {
    get isOpen(){return open},
    /** No line means nobody can promise an out. The throw is still the player's to make. */
    open(next:Leave,at:Line|undefined,opposition:Level){
      leave=next;line=at;level=opposition;elapsed=0;linger=0;mark=marker();thrown=undefined;open=true
      label.textContent=!line?'No sure out. Pick your spot!':coarse.matches&&!keys?'Tap the gold line!':'Throw on the gold line!'
      root.hidden=false
      paint()
    },
    /** A key or a button throws at the moving marker. */
    press(){
      if(!open)return
      keys=true
      send(mark)
    },
    update(dt:number){
      if(open){
        elapsed+=dt;mark=marker()
        if(elapsed>=secondsToThrow(level))shut('Too slow!')
        else paint()
      }else if(linger>0 && (linger-=dt)<=0)root.hidden=true
    },
    close(){open=false;linger=0;root.hidden=true},
  }
}
