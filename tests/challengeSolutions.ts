// How each of the original eight is won with every way there is to swing.
import type {ChallengeId} from '../src/challenges'
import type {Move} from './campaignSolutions'

/** Releases are ticks from the plate, as in campaignSolutions.ts. */
export type Solution={id:ChallengeId,
  /** Pitches to get through first. */
  lead?:readonly Move[],
  /** The middle of the band the hint names. It has to be inside a window: a perfect swing must never lose. */
  center?:number,
  /** Every release in here wins, at every lock listed. The default is `LOCKS`, 100% down to 85%. */
  windows:readonly (readonly [number,number])[],locks?:readonly number[],
  /** One quick swing that wins, or null where 65% power cannot. */
  tap:number|null,
  /** One press-and-hold from the start that wins. */
  classic:number,
  /** Ticks before arrival to dive. All of them work. */
  dives?:readonly number[]}

export const ORIGINAL_SOLUTIONS:readonly Solution[]=[
  {id:'clean-sweep',center:-18,windows:[[-19,-16]],tap:-18,classic:-19},
  // This one and split-survivor miss the middle on purpose. All ten leaves no throw to beat.
  {id:'clutch-slide',windows:[[12,15]],tap:13,classic:13,dives:[50,30,10]},
  {id:'beat-the-shift',center:-18,windows:[[-20,-17]],tap:-20,classic:-19},
  {id:'split-survivor',windows:[[-6,-3]],tap:-5,classic:-4},
  {id:'bases-loaded-two-outs',center:0,windows:[[-1,2]],tap:0,classic:-1},
  {id:'inside-survivor',lead:['bail','bail'],center:0,windows:[[-2,1]],tap:0,classic:0},
  {id:'ghost-rally',center:0,windows:[[-1,2]],tap:0,classic:0},
  // The diamonds are three ticks wide by design, and a 12 lb ball needs 88% power to leave the park.
  {id:'yard-work',windows:[[-10,-8],[8,10]],locks:[0,8,12,16],tap:null,classic:-9},
]
