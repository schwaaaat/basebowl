import { CONTACT, type Base } from './contracts'

export const RELEASE_WINDOW = 24
export const RACK_SPACING = 18
// Six ticks either way, plus the one-tick glancing edge on the inside.
export const RACK_HALF_BAND = 7
export const ARROW_BASE_TICK = 115
export const ARROW_PLATEAU_TICKS = 4
export const ARROW_TARGET_Z = -5.05

export type TimingStrip = 0 | 1 | 2 | 3 | 4

export type ReleaseVisual = {
  /** Signed ticks from contact if released on this frame: f.tick + 1 - (f.contactTick ?? 180). */
  releaseOffset: number
  /** True iff releasing on this frame makes contact (|releaseOffset| <= 24). */
  inWindow: boolean
  /** Exact target band for a release on this frame: 0=3B, 1=HR-L, 2=2B, 3=HR-R, 4=1B. */
  strip: TimingStrip
  /** Target base rack (3, 2, 1) when on a rack band inside the window, else null. */
  targetBase: Base | null
  /** True when inside the window on either HR gap (-10..-8 or +8..+10). */
  isHomerGap: boolean
  /** Visual lane Z mapped onto timingStops [-1.9, -0.9, -0.45, 0.45, 0.9, 1.9]. */
  plateZ: number
  /** Exact aim fan yaw in radians (+PI/4 = 3B, +PI/8 = HR-L, 0 = 2B, -PI/8 = HR-R, -PI/4 = 1B). */
  fanYaw: number
  /** Current-tick arrow lock center: round(contactTick * 115 / 180). */
  arrowTick: number
  /** Signed ticks from arrow lock center at current tick: f.tick - arrowTick. */
  arrowDelta: number
  /** Visual lane Z around ARROW_TARGET_Z (-5.05) for current-tick arrow lock cues. */
  arrowZ: number
  /** Value passed into art/geometry.ts lane.update so arrows (current tick) and plate/tag (release tick) stay synced. */
  hudZ: number
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** Show the gold diamond only when the swing can lift the ball for a homer. */
export function stripForReleaseOffset(releaseOffset: number): TimingStrip {
  if (releaseOffset <= -RACK_SPACING + RACK_HALF_BAND) return 0
  if (releaseOffset < -RACK_HALF_BAND) return 1
  if (releaseOffset <= RACK_HALF_BAND) return 2
  if (releaseOffset < RACK_SPACING - RACK_HALF_BAND) return 3
  return 4
}

/**
 * Maps a release tick offset monotonically onto the painted plate bands
 * timingStops = [-1.9, -0.9, -0.45, 0.45, 0.9, 1.9] so every tick inside [-24, +24]
 * lands strictly inside its exact engine band and centers (-18, -9, 0, +9, +18) align
 * with the painted band midpoints (-1.40, -0.675, 0, +0.675, +1.40).
 */
export function plateZForReleaseOffset(releaseOffset: number): number {
  const stepZ = 14 / CONTACT
  if (releaseOffset < -RELEASE_WINDOW) {
    return -1.92 + (releaseOffset + RELEASE_WINDOW) * stepZ
  }
  if (releaseOffset > RELEASE_WINDOW) {
    return 1.92 + (releaseOffset - RELEASE_WINDOW) * stepZ
  }
  const d=Math.abs(releaseOffset)
  const z=d<=7 ? .41*d/7 : d<=10 ? lerp(.5,.85,(d-8)/2)
    : d<=18 ? lerp(.94,1.4,(d-11)/7) : lerp(1.4,1.86,(d-18)/6)
  return Math.sign(releaseOffset)*z
}

/**
 * Computes exact tick-locked visual targets for both batting phases:
 * - Step 1 (arrows): locks at current tick `tick` against `round(contactTick * 115 / 180)`.
 * - Step 2 (plate glow, tabs, aim fan, rack/fence highlight): locks to the exact release outcome
 *   tick `releaseOffset = tick + 1 - (contactTick ?? 180)`.
 */
export function computeReleaseVisual(tick: number, contactTick?: number): ReleaseVisual {
  const ct = contactTick ?? CONTACT
  const releaseOffset = tick + 1 - ct
  const inWindow = Math.abs(releaseOffset) <= RELEASE_WINDOW
  const strip = stripForReleaseOffset(releaseOffset)
  const isHomerGap = inWindow && (strip === 1 || strip === 3)
  const targetBase: Base | null =
    !inWindow || isHomerGap ? null : strip === 0 ? 3 : strip === 2 ? 2 : 1
  const plateZ = plateZForReleaseOffset(releaseOffset)
  const fanYaw = -(Math.PI / 4) * clamp(releaseOffset / RACK_SPACING, -1.34, 1.34)
  const arrowTick = Math.round((ct * ARROW_BASE_TICK) / CONTACT)
  const arrowDelta = tick - arrowTick
  const arrowZ = ARROW_TARGET_Z + arrowDelta * (14 / CONTACT)
  const hudZ = releaseOffset >= -30 ? plateZ : arrowZ

  return {
    releaseOffset,
    inWindow,
    strip,
    targetBase,
    isHomerGap,
    plateZ,
    fanYaw,
    arrowTick,
    arrowDelta,
    arrowZ,
    hudZ,
  }
}
