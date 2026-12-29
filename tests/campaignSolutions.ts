// One exact, replayable answer to each campaign challenge, in the inputs the game itself records.
import type {Swing} from '../src/contracts'
import {arrowTickFor,contactTickFor,powerAtTick,weightForSeed} from '../src/engine'
import {CHALLENGES,challengeSeed,type Challenge,type ChallengeId} from '../src/challenges'

export type Move=
  /** Deliver, hold `lock` ticks off the arrows, release `at` ticks off the plate. Never letting go is `at:null`. */
  |{at:number|null,lock?:number}
  /** Skip the arrows and tap a band: a 65% swing. */
  |{tap:number}
  /** Press the field from the start and hold: the classic swing, with no lock. */
  |{field:number|null}
  |'bail'
/** Ticks late to the arrows: 100% power down to 85%. A little less power can change a leave, so test between the ends. */
export const LOCKS=[0,8,12,16,20]
export const challenge=(id:ChallengeId):Challenge=>CHALLENGES.find(c=>c.id===id)!

/** The `Swing` main.ts builds for a move, field for field. */
export function toInput(c:Challenge,pitch:number,move:Move):Swing{
  const seed=challengeSeed(c,pitch), weight=weightForSeed(seed), contact=contactTickFor(weight)
  const base:Swing={seed,weight,shift:c.shift,deadFans:[],holdTick:Infinity,releaseTick:null}
  if(move==='bail') return {...base,bailTick:contact-20}
  if('tap' in move){
    const tick=contact+move.tap-1
    return {...base,holdTick:tick,powerTick:tick,power:.65,releaseTick:tick+1}
  }
  if('field' in move) return {...base,holdTick:0,releaseTick:move.field===null?null:contact+move.field}
  const tick=arrowTickFor(contact)+(move.lock??0)
  return {...base,holdTick:tick,powerTick:tick,power:powerAtTick(tick,contact),releaseTick:move.at===null?null:contact+move.at}
}

/** `moves` wins as written. Any `window` release wins too, at every lock in `LOCKS`. */
export const SOLUTIONS:readonly {id:ChallengeId,moves:readonly Move[],window?:readonly [number,number]}[]=[
  {id:'any-hit',moves:[{at:18}],window:[15,24]},
  {id:'standing-room',moves:[{at:16}],window:[12,19]},
  {id:'right-at-them',moves:[{at:-1}],window:[-3,1]},
  {id:'first-alive',moves:[{tap:16}],window:[12,20]},
  {id:'team-player',moves:[{at:null}]},
  {id:'three-weights',moves:[{at:18},{at:18},{at:18}],window:[16,22]},
  {id:'last-standing',moves:[{at:-18}],window:[-20,-17]},
]
