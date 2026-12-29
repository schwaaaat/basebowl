import {HZ, type Base, type Frame, type Inning, type Play, type Swing} from './contracts'
import {closeFinishCall, diveCall, obituary, ruling} from './copy'

export type HighlightKind = 'homer'|'clear'|'dive'|'split'|'close'|'death'
export type HighlightEntry = {
  /** Feed a copy of this to `createSimulation`, or pass it to `replay`, to see the play again. */
  input:Swing,
  /** The inning before the play: the bases, caps and count the replay should show. */
  before:Inning,
  play:Play,
  kind:HighlightKind,
  score:number,
  title:string,
  caption:string,
  batter:number,
  runsScored:number,
  /** Seconds between the last pin and the runner. Absent when no last pin fell, so there was nothing to measure. */
  marginSeconds?:number,
  /** Pin IDs: the split if one was survived, otherwise what stood when the fielder threw. */
  leave?:number[]
}
/** Best first. `top` is `entries[0]`. */
export type HighlightReel = {entries:HighlightEntry[],top:HighlightEntry|null}

export type DramaContext = {
  play:Play,before:Inning,after:Inning,dive?:Frame['dive'],
  /** Final arrival, after any dive. */
  arrivalTick?:number,
  /** Pin IDs, not a count. */
  leaveAtThrow?:number[],
  /** Pin IDs still up when the play was ruled. Most real splits only appear here: the throw itself makes them. */
  leaveAtRuling?:number[],
  turkeysBefore?:number,turkeysAfter?:number
}
export type HighlightParams = DramaContext&{input:Swing,seed:number}
export type Drama = {kind:HighlightKind,score:number,title:string}

const REEL_SIZE = 3
const ROSTER = 9
/** Same threshold main.ts uses to call an out close. */
const CLOSE_SECONDS = .15
const NAMES:Record<Base,string> = {1:'1st',2:'2nd',3:'3rd'}
const FAMOUS_SPLITS:Record<string,number> = {'7–10':80,'2–10':78,'3–7':78}
const TURKEY_BONUS = 45

const pick = (lines:string[],seed:number)=>lines[Math.abs(seed|0)%lines.length]
const at = (base?:Base)=>base?` at ${NAMES[base]}`:''
const pinIds = (leave:number[]=[])=>[...new Set(leave)].sort((a,b)=>a-b)
/** The better of the two leaves, or undefined when neither is a famous split. */
const splitOf = ({leaveAtThrow,leaveAtRuling}:DramaContext)=>
  [pinIds(leaveAtThrow),pinIds(leaveAtRuling)].filter(ids=>FAMOUS_SPLITS[ids.join('–')])
    .sort((a,b)=>FAMOUS_SPLITS[b.join('–')]-FAMOUS_SPLITS[a.join('–')])[0]
const isTurkey = ({play,turkeysBefore,turkeysAfter}:DramaContext)=>
  (play.result==='clear'||play.result==='homer')
  &&turkeysBefore!==undefined&&turkeysAfter!==undefined&&turkeysAfter>turkeysBefore
/** The engine rules every safe on the arrival tick. Only a full rack makes that a tie. */
const isDeadHeat = (play:Play)=>play.result==='safe'&&play.down===10
/** A very late dive is still called perfect, but may gain nothing. */
const isClutch = ({play,dive}:DramaContext)=>
  play.result==='safe'&&dive?.quality==='perfect'&&dive.deltaTicks<0

function marginOf({play,arrivalTick}:DramaContext):number|undefined{
  if(isDeadHeat(play)) return 0
  if(play.result==='out'&&arrivalTick!==undefined) return Math.max(0,arrivalTick-play.tick)/HZ
}

/** Rank one play. Null means nobody needs to see it twice.
 *
 * The bands do not overlap, so runs and extras only reorder plays inside their own band:
 * turkeys and multi-run homers 107+, solo homers 100, dives, ties and splits 78 to 96,
 * clears and the tragic deaths 62 to 75, then close outs, plain safes and ordinary deaths below 60. */
export function scoreDrama(ctx:DramaContext):Drama|null{
  const {play,before,after}=ctx
  if(before.over) return null
  const runs=after.runs-before.runs, base=play.base??0, where=at(play.base)
  const scored=runs>0?`, ${runs} ${runs===1?'Scores':'Score'}`:''
  const turkey=isTurkey(ctx)

  switch(play.result){
    case 'homer': {
      const title=runs>=4?'Grand Slam':runs>1?`${runs}-Run Home Run`:'Solo Home Run'
      return {kind:'homer',score:80+20*Math.max(1,runs)+(turkey?TURKEY_BONUS:0),title:turkey?`Turkey: ${title}`:title}
    }
    case 'clear':
      return {kind:'clear',score:60+2*base+3*runs+(turkey?TURKEY_BONUS:0),
        title:turkey?`Turkey${where}${scored}`:`All Ten${where}${scored}`}
    case 'death':
      if(after.deaths.length>=ROSTER) return {kind:'death',score:74,title:'Ninth and Final Death'}
      if(runs>0) return {kind:'death',score:70,title:'Posthumous Forced Run'}
      return {kind:'death',score:45,title:'First Base, Posthumously'}
    case 'safe': {
      const split=splitOf(ctx)?.join('–')
      const feats:Drama[]=[]
      if(isClutch(ctx)) feats.push({kind:'dive',score:84,title:`Clutch Dive${where}`})
      if(isDeadHeat(play)) feats.push({kind:'close',score:82,title:`Dead Heat${where}`})
      // A dead heat felled the split, only too late. Nothing survived it.
      else if(split) feats.push({kind:'split',score:FAMOUS_SPLITS[split],title:`${split} Split Survived`})
      // Feats are listed best first. The headline goes to the best, and each other one adds a little.
      if(feats.length) return {...feats[0],score:feats[0].score+3*(feats.length-1)+2*runs}
      return {kind:'close',score:20+3*base+9*runs,title:`Safe${where}${scored}`}
    }
    case 'out': {
      const margin=marginOf(ctx)
      if(margin===undefined||margin>CLOSE_SECONDS) return null
      return {kind:'close',score:50+Math.round((CLOSE_SECONDS-margin)*50),title:`Out by ${margin.toFixed(2)}s${where}`}
    }
    default: return null
  }
}

function captionFor(ctx:DramaContext,{kind}:Drama,seed:number):string{
  const {play,before,after}=ctx
  if(isTurkey(ctx)) return pick([
    'Three consecutive successes. The bird is ceremonial.',
    'A turkey. The league does not provide one.',
    'Three in a row. The pinsetter has filed a complaint.',
  ],seed)
  if(kind==='split') return pick([
    'The spare was attempted. Geometry testified for the runner.',
    'Two pins, two addresses. The runner needed one.',
    'The pins kept their distance. The runner did not.',
    'An unhelpful leave, depending on who is asking.',
  ],seed)
  if(kind==='death'){
    if(after.deaths.length>=ROSTER) return pick([
      'The roster is complete, in a sense.',
      'No further batters are available. The inning is closed.',
      'All nine are accounted for. Caps are off.',
    ],seed)
    if(after.runs>before.runs) return pick([
      'The bases were full. The batter was not consulted.',
      'One batter down, one run in. The book balances.',
      'A run is credited. Condolences are filed separately.',
    ],seed)
    return obituary(before.batter,after.deaths.length,seed)
  }
  // The ordinary dive lines say the pin finished second. In a tie it did not.
  if(kind==='dive'&&!isDeadHeat(play)) return diveCall(true,true,seed)
  if(kind==='close'&&play.result==='out') return closeFinishCall(false,marginOf(ctx)??0,seed)
  return ruling(play,seed)
}

export const freshReel = ():HighlightReel=>({entries:[],top:null})

/** Pure. Call once per finished play, with the inning on both sides of `apply`. Keeps the best three.
 * On equal scores the later play ranks higher. */
export function recordHighlight(reel:HighlightReel,params:HighlightParams):HighlightReel{
  const {input,before,after,play,seed}=params
  const drama=scoreDrama(params)
  if(!drama) return reel
  const marginSeconds=marginOf(params)
  const leave=(play.result==='safe'&&play.down<10&&splitOf(params))||pinIds(params.leaveAtThrow)
  const entry:HighlightEntry={
    input:structuredClone(input),before:structuredClone(before),play:structuredClone(play),
    ...drama,caption:captionFor(params,drama,seed),
    batter:before.batter,runsScored:after.runs-before.runs,
    ...(marginSeconds!==undefined&&{marginSeconds}),
    ...(leave.length&&{leave}),
  }
  // The sort is stable, so putting the new play first settles ties in its favor.
  const entries=[entry,...reel.entries].sort((a,b)=>b.score-a.score).slice(0,REEL_SIZE)
  return {entries,top:entries[0]??null}
}

/** Plain text for the end-of-inning card. Null when the inning had nothing worth showing. */
export function formatReelSummary(reel:HighlightReel):{badge:string,title:string,caption:string}|null{
  const {top}=reel
  if(!top) return null
  // Most obituaries already name the batter, as #04.
  const named=top.caption.includes(`#${String(top.batter).padStart(2,'0')}`)
  return {badge:'Play of the Game',title:top.title,caption:named?top.caption:`Batter ${top.batter}. ${top.caption}`}
}
