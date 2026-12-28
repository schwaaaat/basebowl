import type {Inning, Play, Race} from './contracts'

const ROSTER = 9
export function fresh():Inning{return {runs:0,outs:0,strikes:0,deaths:[],batter:1,bases:[null,null,null],over:false}}

/** Next living batter after `current`. Someone already on base is passed over while anyone else can bat. */
function nextBatter(current:number,deaths:number[],bases:Inning['bases']):number{
  const living=Array.from({length:ROSTER},(_,i)=>(current+i)%ROSTER+1).filter(id=>!deaths.includes(id))
  // Fallback: too few survivors. A runner bats again and their base entry stays put as a ghost runner.
  return living.find(id=>!bases.includes(id))??living[0]??current
}

/** Pure. Apply each finished play exactly once: a Play has no id, so a repeat cannot be recognised here. */
export function apply(s:Inning,p:Play):Inning{
  if(s.over) return s
  let {runs,outs,strikes}=s, atBatOver=true
  const deaths=[...s.deaths]
  let bases=[...s.bases]
  switch(p.result){
    case 'whiff': case 'taken': case 'foul':
      strikes++
      if(strikes>=3) outs++
      else atBatOver=false
      break
    case 'miss': case 'out':
      outs++
      break
    case 'safe': case 'clear': {
      const n=p.base
      if(!n) throw new Error(`${p.result} play needs a base`)
      const next:Inning['bases']=[null,null,null]
      bases.forEach((id,i)=>{
        if(id===null) return
        if(i+n>2) runs++
        else next[i+n]=id
      })
      next[n-1]=s.batter
      bases=next
      break
    }
    case 'homer':
      runs+=1+bases.filter(id=>id!==null).length
      bases=[null,null,null]
      break
    case 'death': {
      deaths.push(s.batter)
      // Push the award up the bases only as far as the unbroken chain of occupied ones.
      let moving:number|null=s.batter
      for(let i=0;i<3&&moving!==null;i++) [bases[i],moving]=[moving,bases[i]]
      if(moving!==null) runs++
      break
    }
  }
  const over=outs>=3||deaths.length>=ROSTER
  if(atBatOver) strikes=0
  const batter=atBatOver&&!over?nextBatter(s.batter,deaths,bases):s.batter
  return {runs,outs,strikes,deaths,batter,bases,over}
}

/** The last pin must fall strictly before the runner arrives. A tie is safe. */
export function resolve(r:Race):Play{
  const beaten=r.clearTick!==undefined&&r.clearTick<r.arrivalTick
  return {result:beaten?'out':'safe',base:r.base,down:r.down,tick:r.tick}
}
