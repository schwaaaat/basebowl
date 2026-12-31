import {center,HZ,type Base,type Frame} from './contracts'

/** The bag sits at the home end of the pin deck. The close-up foreshortens the
 * distant approach to keep the runner visible without shrinking the target.
 * The last three metres, and all colliders, are drawn to scale. */
export function deck(base:Base){
  const c=center(base),yaw=Math.atan2(-c.x,-c.z)
  const x=c.x+1.98*Math.sin(yaw),z=c.z+1.98*Math.cos(yaw)
  const last=base===1?{x:0,z:0}:center(base===2?1:2)
  const heading=Math.atan2(x-last.x,z-last.z)
  return {c,yaw,x,z,heading}
}

export function approach(f:Frame,base:Base){
  const {x,z,heading}=deck(base)
  const left=Math.max(0,((f.arrivalTick??f.tick)-f.tick)*5/HZ)
  const far=Math.max(0,left-3)
  const d=Math.min(3,left)+4*far/(4+far)
  return {x:x-d*Math.sin(heading),z:z-d*Math.cos(heading),heading}
}

/** Fixed framing points. Never re-aim the camera when a pin tips over. */
export function landmarks(f:Frame,base:Base){
  const {c,yaw}=deck(base),sin=Math.sin(yaw),cos=Math.cos(yaw)
  const points=[approach(f,base)]
  for(const x of [-2.3,2.3])for(const z of [-2.8,2.2]){
    points.push({x:c.x+cos*x+sin*z,z:c.z-sin*x+cos*z,heading:yaw})
  }
  return points
}
