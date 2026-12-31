import {center,HZ,type Base,type Frame} from './contracts'

/** The bag sits at the home end of the pin deck. */
export function deck(base:Base){
  const c=center(base),yaw=Math.atan2(-c.x,-c.z)
  const x=c.x+1.98*Math.sin(yaw),z=c.z+1.98*Math.cos(yaw)
  const last=base===1?{x:0,z:0}:center(base===2?1:2)
  const heading=Math.atan2(x-last.x,z-last.z)
  return {c,yaw,x,z,heading}
}

const METRES=5/HZ
/**
 * A runner a long way off is drawn nearer, so he stays in the picture without shrinking the pins. The scale holds for the whole throw:
 * he covers the ground at an even pace and touches the bag exactly when he really does.
 */
export function runScale({arrivalTick,tick}:{arrivalTick:number,tick:number}){
  const left=(arrivalTick-tick)*METRES,far=left-3
  return far>0?(3+4*far/(4+far))/left:1
}
export function approach(f:Frame,base:Base,run:number){
  const {x,z,heading}=deck(base)
  const d=Math.max(0,((f.arrivalTick??f.tick)-f.tick)*METRES)*run
  return {x:x-d*Math.sin(heading),z:z-d*Math.cos(heading),heading}
}

/** Fixed framing points. Never re-aim the camera when a pin tips over. */
export function landmarks(f:Frame,base:Base,run:number){
  const {c,yaw}=deck(base),sin=Math.sin(yaw),cos=Math.cos(yaw)
  const points=[approach(f,base,run)]
  for(const x of [-2.3,2.3])for(const z of [-2.8,2.2]){
    points.push({x:c.x+cos*x+sin*z,z:c.z-sin*x+cos*z,heading:yaw})
  }
  return points
}
