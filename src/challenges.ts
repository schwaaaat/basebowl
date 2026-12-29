import type {Frame,Inning,Play,Shift} from './contracts'
import {fresh} from './rules'
import {CAMPAIGN,campaignAchieved,type CampaignId} from './campaign'

export type ChallengeId='clean-sweep'|'clutch-slide'|'beat-the-shift'|'split-survivor'
  |'bases-loaded-two-outs'|'inside-survivor'|'ghost-rally'|'yard-work'|CampaignId
export type Challenge={
  readonly id:ChallengeId
  readonly title:string
  /** The goal, in one line. */
  readonly brief:string
  /** What to try after a loss. */
  readonly hint:string
  /** Pitches in order, repeating from the top. Use `challengeSeed`, not seed+1: only these are proven winnable.
   * Seeds up to SHOWCASE_MAX keep their flight and fielder when the live game is tuned. Two of the first eight and the
   * whole campaign need the live fielder, so rerun their tests after changing contact or defense. */
  readonly seeds:readonly number[]
  /** Set this on the `Swing`, and pass it to `checkChallenge`. */
  readonly shift?:Shift
  /** Whatever differs from a fresh inning. */
  readonly start?:Readonly<Partial<Pick<Inning,'outs'|'strikes'|'batter'>>>
    &{readonly bases?:readonly (number|null)[],readonly deaths?:readonly number[]}
}
/** Where the attempt stands after a play. */
export type ChallengeProgress='won'|'lost'|'continue'
export type ChallengeContext={
  before:Inning,after:Inning,play:Play,
  /** `sim.frame.dive` when the play ended. */
  dive?:Frame['dive'],
  /** A split stood at some point between the windup and the ruling: the game's own split call.
   * It is often what the throw leaves behind, not what the bat did. No goal reads it today: splits are too fickle to aim for. */
  splitSeen?:boolean,
  shift?:Shift
}

/** The original eight, then the campaign. Append only: the menu numbers them and saves are kept in this order. */
export const CHALLENGES:readonly Challenge[]=[
  {id:'clean-sweep',title:'Clean Sweep Clinic',brief:'Drop all ten pins on one swing.',
    hint:'Lock at the arrows. Release early, for third.',seeds:[22]},
  {id:'clutch-slide',title:'Beat the Throw',brief:'Dive into first and arrive before the last pin falls.',
    hint:'Release just early of first. Dive on the cue, not before.',seeds:[1041]},
  {id:'beat-the-shift',title:'Hit Away From the Shift',brief:'The fielder is shaded right. Reach second or third.',
    hint:'First is covered. Release early, for third.',seeds:[24],shift:'right'},
  {id:'split-survivor',title:'Spare Me',brief:'Reach second with pins still standing.',
    hint:'Release just early of second. All ten is too tidy.',seeds:[1007],shift:'center'},
  {id:'bases-loaded-two-outs',title:'Full House, Two Down',brief:'Bases loaded, two outs. Plate two before the third.',
    hint:'A single scores one. A double scores two.',seeds:[6],
    start:{outs:2,bases:[3,2,1],batter:4}},
  {id:'inside-survivor',title:'Brushback Discipline',brief:'Every pitch is inside. Take two strikes, then get a hit.',
    hint:'Bail twice. Then swing early enough to enjoy it.',seeds:[235]},
  {id:'ghost-rally',title:'Dead Man Scoring',brief:'Batter 1 is deceased and on second. Drive them home.',
    hint:'A double brings them in. So do two singles.',seeds:[294],
    start:{outs:1,bases:[null,1,null],deaths:[1],batter:2}},
  {id:'yard-work',title:'Clear the 37m Fence',brief:'Hit a fair ball over the outfield wall.',
    hint:'Lock near 100%. Release on a gold diamond.',seeds:[1]},
  ...CAMPAIGN,
]

/** `pitch` counts from zero within the attempt, strikes included. */
export function challengeSeed(challenge:Challenge,pitch:number):number{
  return challenge.seeds[pitch%challenge.seeds.length]
}

/** A new inning every call. */
export function createChallengeInning({start}:Challenge):Inning{
  const inning=fresh()
  return {...inning,...start,bases:[...start?.bases??inning.bases],deaths:[...start?.deaths??inning.deaths]}
}

function achieved(challenge:Challenge,ctx:ChallengeContext):boolean{
  const {before,after,play,dive,shift}=ctx
  const {result,base}=play
  switch(challenge.id){
    case 'clean-sweep': return result==='clear'
    // Whether the dive was needed cannot be seen from here. On the listed pitch, a ball already safe also counts.
    case 'clutch-slide': return result==='safe'&&base===1&&dive?.quality==='perfect'&&dive.deltaTicks<0
    case 'beat-the-shift': return shift===challenge.shift
      &&(result==='homer'||((result==='safe'||result==='clear')&&(base===2||base===3)))
    // Safe means the throw came and went with pins still up. All ten is a clear, and clears do not count.
    case 'split-survivor': return result==='safe'&&base===2
    case 'bases-loaded-two-outs': return after.runs>=2
    // The hit must come on the last strike. Swinging at the first one is not discipline, and nor is striking out.
    case 'inside-survivor': return before.strikes===2&&(result==='safe'||result==='clear'||result==='homer')
    // A runner only ever leaves the bases by scoring.
    case 'ghost-rally': return before.bases.some(id=>id!==null&&before.deaths.includes(id)&&!after.bases.includes(id))
    case 'yard-work': return result==='homer'
    default: return campaignAchieved(challenge.id,ctx)
  }
}

/** Pure. Call once per play, with the inning on both sides of `apply`. A strike never ends an attempt unless it is strike three. */
export function checkChallenge(challenge:Challenge,ctx:ChallengeContext):ChallengeProgress{
  if(ctx.before.over) return 'lost'
  if(achieved(challenge,ctx)) return 'won'
  if(ctx.after.over) return 'lost'
  // These three run until the inning ends. The rest are one at-bat.
  if(challenge.id==='bases-loaded-two-outs'||challenge.id==='ghost-rally'||challenge.id==='three-weights') return 'continue'
  return ctx.after.strikes>0?'continue':'lost'
}

/** What to offer after a win: the next one not yet done, wrapping past the end. Undefined once everything is. */
export function nextChallenge(current:ChallengeId|undefined,completed:readonly ChallengeId[]):Challenge|undefined{
  const from=CHALLENGES.findIndex(c=>c.id===current)+1
  return [...CHALLENGES.slice(from),...CHALLENGES.slice(0,from)].find(c=>c.id!==current&&!completed.includes(c.id))
}

const KEY='dbl.challenges'

/** Never throws. Omit storage for localStorage, or pass null for none. In `CHALLENGES` order. */
export function loadCompletedChallenges(storage?:Pick<Storage,'getItem'>|null):ChallengeId[]{
  try{
    const saved:unknown=JSON.parse((storage===undefined?globalThis.localStorage:storage)?.getItem(KEY)??'[]')
    return Array.isArray(saved)?CHALLENGES.filter(c=>saved.includes(c.id)).map(c=>c.id):[]
  }catch{return []}
}

/** Returns the new list and saves it. Never throws, and leaves `completed` alone. */
export function markChallengeComplete(id:ChallengeId,completed:readonly ChallengeId[],
  storage?:Pick<Storage,'setItem'>|null):ChallengeId[]{
  const next=CHALLENGES.filter(c=>c.id===id||completed.includes(c.id)).map(c=>c.id)
  try{(storage===undefined?globalThis.localStorage:storage)?.setItem(KEY,JSON.stringify(next))}catch{}
  return next
}
