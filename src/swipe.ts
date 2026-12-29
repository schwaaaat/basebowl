import type { BallWeight, PitchDelivery, Vec } from './contracts'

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

/**
 * Converts a bowling swipe gesture (finger or mouse drag upward down the lane)
 * into a deterministic PitchDelivery { aimX, spin, speed, weight }.
 * From behind the pitcher looking toward home plate (+Z):
 * swiping right goes toward batter's box (-X in world space, lethal inside brushback!).
 */
export function decodeSwipe(
  samples: readonly SwipeSample[],
  viewportWidth: number,
  viewportHeight: number,
  weight: BallWeight = 12,
): PitchDelivery | null {
  if (samples.length < 2) return null
  const first = samples[0]!
  const last = samples[samples.length - 1]!
  const dy = first.y - last.y // positive when swiping UP toward home plate
  if (dy < Math.max(24, viewportHeight * 0.04)) return null

  const dx = last.x - first.x
  const dt = Math.max(35, last.t - first.t)
  const normW = Math.max(260, viewportWidth)
  const normH = Math.max(320, viewportHeight)

  // Aim across plate: swiping right aims toward -X (inside batter's box at x=-0.61)
  const aimX = clamp((-dx / (normW * 0.34)) * 0.72, -0.78, 0.52)

  // Spin from gesture curvature (signed deviation of midpoint/late path from chord)
  let curveSum = 0
  const len = Math.hypot(dx, -dy) || 1
  const nx = dy / len
  const ny = dx / len
  for (let i = 1; i < samples.length - 1; i++) {
    const s = samples[i]!
    const px = s.x - first.x
    const py = s.y - first.y
    curveSum += px * nx + py * ny
  }
  const avgDev = samples.length > 2 ? curveSum / (samples.length - 2) : 0
  // Late flick velocity near release adds extra wrist spin
  const tail = samples[Math.max(0, samples.length - 3)]!
  const tailDx = last.x - tail.x
  const rawSpin = (-avgDev / (normW * 0.075)) * 0.65 + (-tailDx / (normW * 0.14)) * 0.35
  const spin = clamp(rawSpin, -1, 1)

  const pxPerSec = (dy / normH) / (dt / 1000)
  const speed = clamp(0.84 + pxPerSec * 0.28, 0.82, 1.22)

  return { aimX, spin, speed, weight }
}

/** Samples world-space maple-lane coordinates from pitcher (z=-14) to home plate (z=0) for visual bowling preview. */
export function sampleLaneCurve(delivery: PitchDelivery, steps = 18): Vec[] {
  const pts: Vec[] = []
  const spinScale = delivery.weight === 12 ? 0.55 : delivery.weight === 8 ? 0.44 : 0.36
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const z = -14 * (1 - u)
    const x = delivery.aimX * u + delivery.spin * spinScale * u * u
    pts.push({ x, y: 0.04, z })
  }
  return pts
}
