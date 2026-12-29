import type { BallWeight, PitchDelivery, PitchZone, Vec } from './contracts'

export type SwipeSample = {
  /** Client/viewport X in pixels. */
  x: number
  /** Client/viewport Y in pixels (smaller Y is further up the screen toward home plate). */
  y: number
  /** Timestamp in milliseconds. */
  t: number
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}
/** Zero inside the zone, then growing from zero rather than jumping. */
function deadzone(v: number, zone: number): number {
  return Math.sign(v) * Math.max(0, Math.abs(v) - zone)
}

/** Metres a full hook moves the ball by the time it reaches the plate. */
const HOOK: Record<BallWeight, number> = { 8: 0.44, 12: 0.55, 16: 0.36 }
/** Where the ball crosses the plate. The batter's box is at -0.61. */
export function plateX(delivery: PitchDelivery): number {
  return delivery.aimX + delivery.spin * HOOK[delivery.weight]
}

/** Evenly spaced along the path, then smoothed, so neither the sample rate nor a jittery finger bends the shape. */
function resample(points: readonly SwipeSample[], steps: number): { x: number; y: number }[] {
  const at = [0]
  for (let i = 1; i < points.length; i++)
    at.push(at[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y))
  const total = at[at.length - 1]!
  const even: { x: number; y: number }[] = []
  for (let k = 0, i = 1; k <= steps; k++) {
    const want = (total * k) / steps
    while (i < points.length - 1 && at[i]! < want) i++
    const a = points[i - 1]!
    const b = points[i]!
    const u = clamp((want - at[i - 1]!) / (at[i]! - at[i - 1]! || 1), 0, 1)
    even.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u })
  }
  return even.map((p, i) => {
    const a = even[i - 1]
    const b = even[i + 1]
    return a && b ? { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 } : p
  })
}

/**
 * Converts a bowling swipe gesture (finger or mouse drag upward down the lane)
 * into a deterministic PitchDelivery { aimX, spin, speed, weight }.
 * From behind the pitcher looking toward home plate (+Z):
 * swiping right goes toward batter's box (-X in world space, lethal inside brushback!).
 *
 * The ball bends the way the stroke bends: curl left and it hooks left, which is positive spin.
 * Only the upward stroke counts. A backswing, a pause before it and a hold after it are ignored.
 * Null means no pitch: too short, not upward, or pulled back down to cancel.
 */
export function decodeSwipe(
  samples: readonly SwipeSample[],
  viewportWidth: number,
  viewportHeight: number,
  weight: BallWeight = 12,
): PitchDelivery | null {
  const clean = samples.filter(s => Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.t))
  if (clean.length < 2) return null
  const normH = Math.max(320, viewportHeight || 0)
  // On a wide screen the lane does not get wider, so neither does the gesture.
  const normW = Math.max(260, Math.min(viewportWidth || 0, normH * 0.9))
  const minRise = Math.max(24, normH * 0.04)
  const still = 3

  // Release is the first sample at the top; the stroke starts at the last sample still at the bottom before it.
  const top = Math.min(...clean.map(s => s.y))
  const end = clean.findIndex(s => s.y <= top + still)
  const bottom = Math.max(...clean.slice(0, end + 1).map(s => s.y))
  const rise = bottom - top
  if (rise < minRise) return null
  if (clean[clean.length - 1]!.y - top > rise * 0.5) return null
  let start = end
  while (start > 0 && clean[start]!.y < bottom - still) start--
  const stroke = clean.slice(start, end + 1)
  if (stroke.length < 2) return null

  const first = stroke[0]!
  const last = stroke[stroke.length - 1]!
  const dx = last.x - first.x
  const dy = first.y - last.y
  const len = Math.hypot(dx, dy)
  if (dy < Math.abs(dx) * 0.35) return null

  const aimX = clamp((-dx / (normW * 0.34)) * 0.72, -0.78, 0.52)

  let spin = 0
  if (stroke.length > 2) {
    const steps = 16
    const path = resample(stroke, steps)
    // Mid-stroke arc: how far the path bows right of the straight line, as a share of its length.
    let bow = 0
    for (const p of path) bow += ((p.x - first.x) * dy + (p.y - first.y) * dx) / len
    const arc = deadzone(bow / path.length / len, 0.014 + 1.2 / len)
    // Late wrist flick: how far the last quarter turns left of the rest.
    const heading = (a: number, b: number) =>
      Math.atan2(path[b]!.x - path[a]!.x, Math.max(1e-6, path[a]!.y - path[b]!.y))
    const flick = deadzone(heading(0, 12) - heading(12, steps), 0.12 + 6 / len)
    spin = clamp(arc / 0.13 + flick * 0.75, -1, 1)
  }

  // Screen heights a second. A bowler is judged on the release, so the second half counts for more.
  const pace = (from: SwipeSample) => (from.y - last.y) / normH / (Math.max(16, last.t - from.t) / 1000)
  const half = stroke.find(s => s.y <= first.y - dy / 2)!
  const late = half === last ? pace(first) : pace(half)
  const v = Math.max(0, 0.45 * pace(first) + 0.55 * Math.min(late, 3 * pace(first))) ** 1.5
  const speed = clamp(0.82 + (0.43 * v) / (v + 1.5), 0.82, 1.22)

  return { aimX: aimX || 0, spin: spin || 0, speed, weight }
}

/** Zones match the engine. Labels are for the HUD. */
export function classifyPitch(delivery: PitchDelivery): { zone: PitchZone; label: string } {
  const { spin, speed, weight } = delivery
  const x = plateX(delivery)
  const zone: PitchZone = x < -0.45 ? 'inside' : x > 0.18 ? 'outside' : 'middle'
  const breaking = Math.abs(spin) > 0.35
  let label: string
  if (zone === 'inside') label = breaking ? 'Inside Hook' : speed >= 1.08 ? 'Inside Heater' : 'Inside Brushback'
  else if (zone === 'outside') label = breaking ? 'Outside Slider' : 'Outside Corner'
  else if (breaking) label = 'Center Curve'
  else if (weight === 16) label = 'Heavy Anvil'
  else if (speed >= 1.08) label = 'Fast Flyer'
  else label = speed < 0.98 ? 'Slow Meatball' : 'Center Cut'
  return { zone, label }
}

/** Samples world-space maple-lane coordinates from pitcher (z=-14) to home plate (z=0) for visual bowling preview. */
export function sampleLaneCurve(delivery: PitchDelivery, steps = 18): Vec[] {
  const pts: Vec[] = []
  const hook = delivery.spin * HOOK[delivery.weight]
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    pts.push({ x: delivery.aimX * u + hook * u * u, y: 0.04, z: -14 * (1 - u) })
  }
  return pts
}
