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

export type Obituary = { batter: number, forcedRuns: number }
export type BoxScore = {
  pitches: number, hits: number, clears: number, homers: number,
  /** Partial hits where the runner beat the spare, and where the spare was made. */
  sparesSurvived: number, sparesLost: number,
  strikeouts: number, fairMisses: number,
  /** Every foul, including one that completes a strikeout. */
  fouls: number, bails: number,
  /** Sum of Play.down, so it includes pins the fielder's return knocked over. */
  pinsFelled: number,
  /** Batters reaching safely in a row. See recordPlay for what ends it. */
  currentStreak: number, bestStreak: number,
  obituaries: Obituary[]
}
export function freshBox(): BoxScore {
  return {pitches:0,hits:0,clears:0,homers:0,sparesSurvived:0,sparesLost:0,strikeouts:0,fairMisses:0,fouls:0,bails:0,
    pinsFelled:0,currentStreak:0,bestStreak:0,obituaries:[]}
}
/** Pure. Pass the inning on both sides of `apply` for the same play, once per play.
 *
 * Streak: safe, clear and homer add one. Any out resets it, including a third strike.
 * A strike that is not an out, and a death, leave it alone: neither is a hit and neither is an out.
 *
 * `apply` ignores plays after the inning is over, so this does too. */
export function recordPlay(box: BoxScore, before: Inning, play: Play, after: Inning, bailed = false): BoxScore {
  const next={...box,obituaries:[...box.obituaries]}
  if(before.over) return next
  const out=after.outs>before.outs
  next.pitches++
  next.pinsFelled+=play.down
  switch(play.result){
    case 'safe': next.hits++; next.sparesSurvived++; break
    case 'clear': next.hits++; next.clears++; break
    case 'homer': next.hits++; next.homers++; break
    case 'out': next.sparesLost++; break
    case 'miss': next.fairMisses++; break
    case 'death': next.obituaries.push({batter:before.batter,forcedRuns:after.runs-before.runs}); break
    case 'foul': next.fouls++; if(out) next.strikeouts++; break
    case 'taken': if(bailed) next.bails++; if(out) next.strikeouts++; break
    case 'whiff': if(out) next.strikeouts++; break
  }
  if(out) next.currentStreak=0
  else if(next.hits>box.hits) next.currentStreak++
  next.bestStreak=Math.max(next.bestStreak,next.currentStreak)
  return next
}
