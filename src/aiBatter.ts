import { CONTACT, type Inning, type Level, type PitchDelivery, type PitchPlan, type Swing } from './contracts'
import { contactTickFor, plateForWeight } from './engine'
import { releaseTickFor } from './laneTiming'
import { plateX } from './swipe'

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** 0..1. The delivery is left out on purpose: a slightly better pitch meets the same batter, not a new dice roll. */
function roller(seed: number, inning: Inning) {
  const at = Math.imul(inning.batter, 0x85ebca6b) ^ Math.imul(inning.strikes * 4 + inning.outs + 1, 0xc2b2ae35)
  return (salt: number) => {
    let h = Math.imul(seed ^ 0x3a71, 0x9e3779b1) ^ at ^ Math.imul(salt, 0x27d4eb2f)
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296
  }
}

/** Rookie to Legend. Timing error in effective ticks, one standard deviation. A rack is about two ticks either side. */
const SIGMA = [1.7,1.3,1.27,1.24,1.2] as const
/** How often a good pitch to hit is swung at for the fence. */
const GREED = [.08,.14,.2,.25,.3] as const
/** How much of a hard pitch still fools him. Better bats have seen a curve before. */
const FOOLED = [.9,.6,.4,.2,.05] as const
/** How often he looks before he swings, and leaves a base with a body on it alone. */
const LOOKS = [.2,.45,.7,.85,.95] as const

/**
 * How well the batter knows what is coming, 0..1, from the pitches already thrown this half, latest last.
 * One pitch thrown over and over is a batting practice machine. Two that take turns are not much better,
 * and somebody who sees nothing but breaking balls stops looking for anything else.
 */
export function familiarity(delivery: PitchDelivery, thrown: readonly PitchDelivery[]): number {
  const like = (p: PitchDelivery) => (p.weight === delivery.weight ? .25 : 0)
    + .3 * clamp(1 - Math.abs(plateX(p) - plateX(delivery)) / .35, 0, 1)
    + .3 * clamp(1 - Math.abs(p.spin - delivery.spin) / .5, 0, 1)
    + .15 * clamp(1 - Math.abs(p.speed - delivery.speed) / .15, 0, 1)
  // The last pitch counts for the most.
  const weigh = (of: (p: PitchDelivery) => number) => thrown.slice(-4).reverse().reduce((sum, p, i) => sum + of(p) * [.4,.3,.2,.1][i]!, 0)
  const bends = (p: PitchDelivery) => clamp((Math.abs(p.spin) - .3) / .3, 0, 1)
  return Math.max(weigh(p => clamp((like(p) - .45) / .55, 0, 1)), .85 * bends(delivery) * weigh(bends))
}

/**
 * Deterministic AI Batter brain for Pitch Mode.
 * Reacts to pitcher's ball weight, speed, horizontal aim, and lateral curve spin.
 *
 * Release offsets are from the engine's contact tick: 0 and ±18 are the three racks, ±9 is home-run lift,
 * past ±24 the bat misses.
 */
export function decideAiSwing(delivery: PitchDelivery, seed: number, inning: Inning, level?:Level, seen = 0): Swing {
  const roll = roller(seed, inning)
  const { aimX, spin, speed, weight } = delivery
  const finalX = plateX(delivery)
  // Full games opt in on both sides of the inning. Preserve the original
  // pitch-only Swing for exhibitions, showcase seeds and old replays.
  const plan:PitchPlan|undefined = level!=null && seed>1000 ? {
    level,aimX,breakX:finalX-aimX,speed,bowled:true,
    stuff:Math.abs(spin)>.2?'curve':speed<.95?'changeup':'fastball',
  } : undefined
  const plate = plan && plateForWeight(plan,weight)
  const skill = plan ? plan.level-2 : 0
  const contactTick = plan ? contactTickFor(weight,speed) : Math.max(120, Math.round(CONTACT / clamp(speed, 0.78, 1.25)))
  const base = { seed, holdTick: 0, pitch: delivery, weight, ...(plan && {plan}) }
  // The pitch is over 25 ticks after contact. A later release would be ruled a take, not a miss.
  const swing = (offset: number, power: number): Swing =>
    ({ ...base, releaseTick: plate ? releaseTickFor(contactTick,Math.min(25,offset),plate)
      : contactTick + Math.min(25, Math.round(offset)), power: clamp(power+.055*skill, 0.25, 1) })

  if (finalX < -0.45) {
    // Speed gives no time to read it. A hook that starts over the plate looks like a strike until it is not.
    const surprise = clamp(0.55 * clamp((speed - 0.82) / 0.4, 0, 1) + 0.6 * clamp((aimX - finalX) / 0.5, 0, 1), 0, 1)
    const protect = inning.strikes >= 2 ? 0.2 : 0
    // He has watched where the last few went, and what became of the others.
    const wary = plan ? .5*seen + .07*Math.min(5,inning.deaths.length) : 0
    const bail = 0.68 - 0.42 * surprise - protect + .09*skill + wary
    const freeze = (0.1 + 0.38 * surprise) * Math.max(.15,1-wary)
    const r = roll(1)
    if (r < bail) return { ...base, releaseTick: null, bailTick: plan ? contactTick-14 : Math.round(contactTick * 0.58) }
    // Leaning in with no swing. The engine does the rest.
    if (r < bail + freeze) return { ...base, releaseTick: null }
    return swing(-20 - roll(2) * 11, 0.4 + roll(3) * 0.3)
  }

  const breaking = clamp((Math.abs(spin) - 0.2) / 0.8, 0, 1)
  if (plan) {
    const pace = clamp((speed - 1) / 0.22, -1, 1), corner = clamp((Math.abs(finalX) - 0.18) / 0.4, 0, 1)
    // Everything that makes a pitch hard widens the miss. Seeing it again takes nearly all of that back.
    const hard = (.6 * breaking + .22 * Math.abs(pace) + .22 * corner + (weight === 16 ? .08 : 0)) * (1 - .9 * seen) * FOOLED[plan.level]
    if (breaking > .4 && roll(4) < breaking * (.2 - .03 * plan.level) * (1 - seen)) return { ...base, releaseTick: null, bailTick: contactTick - 20 }
    const error = (roll(7) + roll(8) + roll(10) - 1.5) * 2 * SIGMA[plan.level] * (1 + hard) * (1 - .3 * seen)
      + pace * (1 - seen) * 1.2 * FOOLED[plan.level]
    const fence = roll(5) < GREED[plan.level] * (1 + seen) * (1 - Math.min(.8, hard))
    const open = [-18, 0, 18].filter((_, i) => {const id = inning.bases[2 - i]; return id == null || !inning.deaths.includes(id)})
    const lanes = open.length && open.length < 3 && roll(12) < LOOKS[plan.level] ? open : [-18, 0, 18]
    const target = fence ? (roll(6) < .5 ? -9 : 9) : lanes[Math.floor(roll(6) * lanes.length)]!
    const power = fence ? .92 + roll(9) * .08 : .95 - (.2 * breaking + .08 * corner) * (1 - .8 * seen) - roll(9) * .2 + .015 * skill
    return { ...base, releaseTick: releaseTickFor(contactTick, Math.max(-31, Math.min(25, target + error)), plate), power: clamp(power, .25, 1) }
  }
  // A big hook is sometimes admired all the way in.
  if (breaking > 0.4 && roll(4) < breaking * 0.18) return { ...base, releaseTick: null, bailTick: contactTick - 20 }

  const lane = [-18, 0, 18][Math.floor(roll(5) * 3)]!
  if (Math.abs(finalX) < 0.18 && Math.abs(spin) < 0.25 && speed < 1) {
    const lift = weight === 8 ? 0.32 : weight === 12 ? 0.17 : 0.07
    if (roll(6) < lift) return swing(roll(7) < 0.5 ? -9 : 9, 1)
    return swing(lane + (roll(7) + roll(8) - 1)  * 3, 0.92 + roll(9) * 0.08)
  }

  // Heat gets him late, a change-up early. Break, pace and the corners all widen the miss.
  const pace = clamp((speed - 1) / 0.22, -1, 1)
  const corner = clamp((Math.abs(finalX) - 0.18) / 0.4, 0, 1)
  const heavy = weight === 16 ? 1 : 0
  const spread = 3 + 16 * breaking + 5 * Math.abs(pace) + 4 * corner + 2 * heavy
  const offset = lane + pace * 5 + heavy * 1.5 + (roll(7) + roll(8) - 1) * spread
  const power = 0.95 - 0.42 * breaking - 0.15 * corner - 0.1 * heavy - 0.05 * Math.abs(pace) - roll(9) * 0.2
  return swing(offset, power)
}
