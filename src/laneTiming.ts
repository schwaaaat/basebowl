import { CONTACT, type Base, type Plate } from './contracts'

export const RELEASE_WINDOW = 24
export const RACK_SPACING = 18
// Six ticks either way, plus the one-tick glancing edge on the inside.
export const RACK_HALF_BAND = 7
export const ARROW_BASE_TICK = 115
export const ARROW_PLATEAU_TICKS = 4
export const ARROW_TARGET_Z = -5.05

export type TimingStrip = 0 | 1 | 2 | 3 | 4

export type ReleaseVisual = {
  /** Effective ticks from the sweet spot if released on the next simulation step. */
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
  /** Current-tick arrow lock center, including any change of pace. */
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

export function effectiveOffset(offset: number, plate?: Plate) {
  return plate ? (offset - plate.shift) / plate.scale : offset
}

/** Nearest playable absolute tick at a given effective offset. */
export function releaseTickFor(contactTick: number, offset: number, plate?: Plate) {
  return Math.round(contactTick + (plate ? plate.shift + offset * plate.scale : offset))
}

/** Show the gold diamond only when the swing can lift the ball for a homer. */
export function stripForReleaseOffset(offset: number, plate?: Plate): TimingStrip {
  const releaseOffset = effectiveOffset(offset, plate)
  // Split the same way the engine picks a rack.
  if (plate?.grounded) return releaseOffset < -RACK_SPACING / 2 ? 0 : releaseOffset < RACK_SPACING / 2 ? 2 : 4
  if (plate) {
    const d = Math.abs(releaseOffset), half = plate.diamond ?? 1
    return d < 9 - half ? 2 : d <= 9 + half ? (releaseOffset < 0 ? 1 : 3) : releaseOffset < 0 ? 0 : 4
  }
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
export function plateZForReleaseOffset(offset: number, plate?: Plate): number {
  const releaseOffset = effectiveOffset(offset, plate)
  const stepZ = 14 / CONTACT
  if (releaseOffset < -RELEASE_WINDOW) {
    return -1.92 + (releaseOffset + RELEASE_WINDOW) * stepZ
  }
  if (releaseOffset > RELEASE_WINDOW) {
    return 1.92 + (releaseOffset - RELEASE_WINDOW) * stepZ
  }
  const d=Math.abs(releaseOffset)
  if (plate?.grounded) {
    const z = d <= 9 ? .675 * d / 9 : d <= 18 ? lerp(.675, 1.4, (d - 9) / 9) : lerp(1.4, 1.86, (d - 18) / 6)
    return Math.sign(releaseOffset) * z
  }
  if (plate?.diamond) {
    const inner = 9 - plate.diamond, outer = 9 + plate.diamond
    const z = d < inner ? .44 * d / inner : d <= outer ? lerp(.46, .89, (d - inner) / (outer - inner))
      : d <= 18 ? lerp(.91, 1.4, (d - outer) / (18 - outer)) : lerp(1.4, 1.86, (d - 18) / 6)
    return Math.sign(releaseOffset) * z
  }
  // A fractional tick can fall between two of the old integer stops.
  if (plate && d > 7 && d < 8) return Math.sign(releaseOffset) * .41
  if (plate && d > 10 && d < 11) return Math.sign(releaseOffset) * .94
  const z=d<=7 ? .41*d/7 : d<=10 ? lerp(.5,.85,(d-8)/2)
    : d<=18 ? lerp(.94,1.4,(d-11)/7) : lerp(1.4,1.86,(d-18)/6)
  return Math.sign(releaseOffset)*z
}

/** The edges of the five painted strips. A pitch that cannot leave the yard gives its gold to the bases on either side. */
const STOPS = [-1.9, -.9, -.45, .45, .9, 1.9], GROUNDED = [-1.9, -.675, -.675, .675, .675, 1.9]
export const bandStops = (plate?: Plate): readonly number[] => plate?.grounded ? GROUNDED : STOPS

/**
 * Where the painted plate goes for this pitch, in metres. The paint was drawn for the house ball, which rolls 14 m in
 * CONTACT ticks. A quicker ball covers more lane per tick, so its bands spread by the same amount and stay under it.
 */
export function platePaint(contactTick: number, plate?: Plate): { shift: number; scale: number } {
  return plate
    ? { shift: clamp(plate.shift * 14 / contactTick, -2.4, 2.4), scale: clamp(plate.scale * CONTACT / contactTick, .45, 1.6) }
    : { shift: 0, scale: 1 }
}

/** The lock uses the current tick. Release takes effect on the next tick. */
export function computeReleaseVisual(tick: number, contactTick?: number, plate?: Plate, crossingTick?: number): ReleaseVisual {
  const ct = contactTick ?? CONTACT
  const raw = tick + 1 - ct
  const releaseOffset = effectiveOffset(raw, plate)
  const inWindow = Math.abs(releaseOffset) <= RELEASE_WINDOW
  const strip = stripForReleaseOffset(raw, plate)
  const isHomerGap = inWindow && (strip === 1 || strip === 3)
  const targetBase: Base | null =
    !inWindow || isHomerGap ? null : strip === 0 ? 3 : strip === 2 ? 2 : 1
  const plateZ = plateZForReleaseOffset(raw, plate)
  // Off a real pitcher a whole band goes to its rack, so the arrow holds on that rack instead of sweeping past it.
  const fanYaw = (plate?.diamond || plate?.grounded) && !(strip === 1 || strip === 3)
    ? (strip === 0 ? 1 : strip === 2 ? 0 : -1) * Math.PI / 4
    : -(Math.PI / 4) * clamp(releaseOffset / RACK_SPACING, -1.34, 1.34)
  const arrowTick = crossingTick ?? Math.round((ct * ARROW_BASE_TICK) / CONTACT)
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
