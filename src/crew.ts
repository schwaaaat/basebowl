/** Pitches the electrician needs for one tower. */
export const REPAIR_PITCHES = 5

/** The grounds crew brings broken towers back one at a time, oldest first. */
export function groundsCrew(){
  let waited = 0
  const fix = (broken:Set<number>)=>{
    const [oldest] = broken
    waited = 0
    if(oldest!==undefined) broken.delete(oldest)
    return oldest
  }
  return {
    /** Before each pitch. Returns the tower that just came back on, if one did. */
    pitch(broken:Set<number>){
      if(!broken.size){waited = 0;return undefined}
      return ++waited>REPAIR_PITCHES ? fix(broken) : undefined
    },
    /** Between innings there is time for one more. */
    inning:fix,
  }
}
