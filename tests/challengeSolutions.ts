// How each of the original eight is won with every way there is to swing.
import type {ChallengeId} from '../src/challenges'

/** Releases are ticks from the plate, as in campaignSolutions.ts. */
export type Solution={id:ChallengeId,
  /** Every release in here wins, at every lock listed. The default is `LOCKS`, 100% down to 85%. */
  windows:readonly (readonly [number,number])[],locks?:readonly number[],
  /** One quick swing that wins, or null where 65% power cannot. */
  tap:number|null,
  /** One press-and-hold from the start that wins. */
  classic:number,
  /** Ticks before arrival to dive. All of them work. */
  dives?:readonly number[]}

export const ORIGINAL_SOLUTIONS:readonly Solution[]=[
  {id:'clean-sweep',windows:[[-19,-16]],tap:-17,classic:-19},
  {id:'clutch-slide',windows:[[12,15]],tap:13,classic:13,dives:[50,30,10]},
  {id:'beat-the-shift',windows:[[-20,-17]],tap:-20,classic:-19},
  {id:'split-survivor',windows:[[-6,-3]],tap:-5,classic:-4},
  {id:'bases-loaded-two-outs',windows:[[-1,2]],tap:1,classic:-1},
  {id:'inside-survivor',windows:[[-2,1]],tap:-1,classic:0},
  {id:'ghost-rally',windows:[[1,4]],tap:-2,classic:1},
  // The diamonds are three ticks wide by design, and a 12 lb ball needs 88% power to leave the park.
  {id:'yard-work',windows:[[-10,-8],[8,10]],locks:[0,8,12,16],tap:null,classic:-9},
]
