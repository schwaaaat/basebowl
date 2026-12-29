import { CONTACT, type Inning, type PitchDelivery, type Swing } from './contracts'

function hash01(seed: number, salt: number): number {
  let h = Math.imul((seed ^ salt) >>> 0, 0x9e3779b1) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0
  return (h >>> 0) / 4294967296
}

/**
 * Deterministic AI Batter brain for Pitch Mode.
 * Reacts to pitcher's ball weight, speed, horizontal aim, and lateral curve spin.
 */
export function decideAiSwing(delivery: PitchDelivery, seed: number, inning: Inning): Swing {
  const r1 = hash01(seed, 101 + inning.batter * 17 + inning.strikes * 7)
  const r2 = hash01(seed, 211 + inning.batter * 31)
  const r3 = hash01(seed, 307 + inning.outs * 13)

  const spinScale = delivery.weight === 12 ? 0.55 : delivery.weight === 8 ? 0.44 : 0.36
  const finalX = delivery.aimX + delivery.spin * spinScale
  const contactTick = Math.max(120, Math.round(CONTACT / Math.max(0.75, Math.min(1.3, delivery.speed))))
  const inside = finalX < -0.45

  // Tight inside brushbacks: AI may bail, freeze and die (posthumous 1st!), or panic-swing early
  if (inside) {
    if (r1 < 0.42) {
      return { seed, holdTick: 0, releaseTick: null, bailTick: Math.round(contactTick * 0.58), pitch: delivery, weight: delivery.weight }
    }
    if (r1 < 0.72) {
      // Frozen leaning in -> takes fatal inside pitch!
      return { seed, holdTick: 0, releaseTick: null, pitch: delivery, weight: delivery.weight }
    }
    // Early defensive hack
    return { seed, holdTick: 0, releaseTick: contactTick - 22 - Math.floor(r2 * 14), pitch: delivery, weight: delivery.weight }
  }

  // Sharp spin + high speed induce timing errors / whiffs; slow meatballs get crushed
  const difficulty = Math.abs(delivery.spin) * 10 + Math.abs(delivery.speed - 1.0) * 18 + (Math.abs(finalX) > 0.25 ? 4 : 0)
  const targets = [-18, 0, 18]
  const targetOffset = targets[Math.floor(r2 * 3)]!
  const missJitter = Math.round((r3 * 2 - 1) * (4 + difficulty))
  const releaseTick = contactTick + targetOffset + missJitter
  const power = Math.max(0.5, Math.min(1, 0.92 - Math.abs(delivery.spin) * 0.18 + (delivery.weight === 8 ? 0.05 : 0)))

  return {
    seed,
    holdTick: 0,
    releaseTick,
    power,
    pitch: delivery,
    weight: delivery.weight,
  }
}
