import type {Frame,Vec} from './contracts'

// The renderer owns both ends of the interval. Rapier reuses the live frame and its pins.
function copy(f:Frame):Frame{
  return {...f,events:[],ball:{...f.ball},fielder:{...f.fielder},runner:{...f.runner},
    pins:f.pins.map(p=>({...p,pos:{...p.pos},rot:{...p.rot}}))}
}

const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function between(out:Vec,a:Vec,b:Vec,t:number){
  out.x=mix(a.x,b.x,t);out.y=mix(a.y,b.y,t);out.z=mix(a.z,b.z,t)
}

/** One simulation tick ahead at most, sampled at the screen's refresh rate. */
export function throwFrames(first:Frame){
  let a=copy(first),b=a
  const out=copy(first)
  return {
    push(f:Frame){a=b;b=copy(f)},
    sample(tick:number){
      const t=Math.max(0,Math.min(1,tick-a.tick))
      out.tick=mix(a.tick,b.tick,t)
      between(out.ball,a.ball,b.ball,t)
      between(out.runner,a.runner,b.runner,t)
      between(out.fielder,a.fielder,b.fielder,t)
      for(let i=0;i<out.pins.length;i++){
        const pin=out.pins[i],p=a.pins[i],q=b.pins[i]
        between(pin.pos,p.pos,q.pos,t)
        pin.down=t<1?p.down:q.down
        // Normalized short arc, including rotations that cross the quaternion sign boundary.
        const r=p.rot,s=q.rot,v=pin.rot
        const k=r.x*s.x+r.y*s.y+r.z*s.z+r.w*s.w<0?-t:t
        v.x=r.x*(1-t)+s.x*k;v.y=r.y*(1-t)+s.y*k
        v.z=r.z*(1-t)+s.z*k;v.w=r.w*(1-t)+s.w*k
        const length=Math.hypot(v.x,v.y,v.z,v.w)||1
        v.x/=length;v.y/=length;v.z/=length;v.w/=length
      }
      return out
    }
  }
}
