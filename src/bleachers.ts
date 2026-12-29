import { BALL_RADIUS, HZ, type BallWeight, type FanHit, type Vec } from './contracts'

export const BLEACHER_TIERS = 5
export const SEATS_PER_TIER = 224
export const BLEACHER_SEAT_COUNT = BLEACHER_TIERS * SEATS_PER_TIER
export const FAN_HEAD_RADIUS = 0.28

export type BleacherSeat = {
  seat: number
  tier: number
  row: number
  section: number
  theta: number
  radius: number
  baseY: number
  pos: Vec
  headPos: Vec
}

/** Canonical spectator seat coordinates matching art/geometry.ts bit-for-bit. */
export function bleacherSeat(seat: number): BleacherSeat {
  const tier = Math.floor(seat / SEATS_PER_TIER)
  const inTier = seat % SEATS_PER_TIER
  const row = seat % 2
  const sectionIdx = Math.floor(inTier / 28)
  const radius = 39.8 + tier * 2.5 + row
  const theta = Math.PI - 0.88 + sectionIdx * 0.22 + 0.022 + Math.floor((inTier % 28) / 2) * 0.0135
  const x = Math.sin(theta) * radius
  const baseY = 2.20 + tier * 1.25
  const z = Math.cos(theta) * radius
  return {
    seat,
    tier,
    row,
    section: 101 + sectionIdx,
    theta,
    radius,
    baseY,
    pos: { x, y: baseY, z },
    headPos: { x, y: baseY + 0.49, z },
  }
}

let cachedSeats: readonly BleacherSeat[] | null = null
export function allBleacherSeats(): readonly BleacherSeat[] {
  if (!cachedSeats) {
    cachedSeats = Array.from({ length: BLEACHER_SEAT_COUNT }, (_, i) => bleacherSeat(i))
  }
  return cachedSeats
}

export type PachinkoState = {
  pos: Vec
  vel: Vec
  weight: BallWeight
  seed: number
  combo: number
  dead: Set<number>
  lastHitTick: number
  controlled?: boolean
}

/** Where the stands begin, how deep each tier is, and the net behind the top row. */
const FRONT = 39.2
const TIER_DEPTH = 2.5
const BACKSTOP = 52.8
const FIRST_ROW = 39.8
/** Half the grandstand's arc, just past the last seat. */
const HALF_ARC = 0.9
const GRAVITY = 9.81
const COOLDOWN = 9
/** Slower than this and the fan catches it. It is also what ends every cascade. */
const LETHAL_SPEED = 2.6

type Feel = {
  /** Upward speed off a skull. */ pop: number
  /** Sideways kick off a skull. */ kick: number
  /** Share of horizontal speed kept through a skull. */ keep: number
  /** Bounce off concrete. */ rest: number
  /** Ball-to-head distance that counts. Wider than life: fans lean in. */ reach: number
  /** Pop and kick shrink by this with every hit. Sized so real homers settle inside the engine's 600-tick coast. */ fade: number
}
const FEEL: Record<BallWeight, Feel> = {
  8: { pop: 6.8, kick: 5.6, keep: 0.5, rest: 0.5, reach: .78, fade: 0.45 },
  12: { pop: 4.6, kick: 3.6, keep: 0.6, rest: 0.45, reach: .8, fade: 0.6 },
  16: { pop: 3.6, kick: 1.7, keep: 0.8, rest: 0.4, reach: .84, fade: 0.55 },
}

const deckHeight = (tier: number) => 1.9 + tier * 1.25 + BALL_RADIUS
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const tierAt = (r: number) => Math.max(0, Math.min(BLEACHER_TIERS - 1, Math.floor((r - FRONT) / TIER_DEPTH)))

/** The aisles between sections are empty. Their stairs throw a bouncing ball sideways into the nearest seats. */
function aisleKick(theta: number, bounce: number): number {
  if (bounce < 0.8) return 0
  const along = (theta - Math.PI + 0.88) / 0.22
  const section = Math.floor(along)
  const across = along - section
  if (section < 0) return 2.4
  if (section > 7) return -2.4
  if (across > 0.1 && across < 0.9) return 0
  return across <= 0.1 ? 2.4 : -2.4
}

/** 0..1. Uses the combo, not the tick, so a cascade does not depend on when the clock started. */
function roll(seed: number, seat: number, combo: number, salt: number): number {
  let h = Math.imul(seed ^ 0x51ac, 0x9e3779b1) ^ Math.imul(seat + 1, 0x85ebca6b) ^ Math.imul(combo * 8 + salt, 0xc2b2ae35)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}

/** Free flight beyond the fence, before any stand or spectator contact. */
export function stepFlight(pos: Vec, vel: Vec, dt: number) {
  vel.y -= GRAVITY * dt
  pos.x += vel.x * dt
  pos.y += vel.y * dt
  pos.z += vel.z * dt
}

/**
 * Steps one 120 Hz tick of home-run bleacher pachinko physics.
 * Returns any newly struck FanHit on this tick (mutating state.pos, state.vel, state.dead, state.combo).
 * Seats in `state.dead` are never touched: the ball only meets their concrete.
 */
export function stepBleacherPachinko(state: PachinkoState, tick: number, dt: number): FanHit | null {
  const { pos, vel } = state
  const feel = FEEL[state.weight]
  const before = Math.hypot(pos.x, pos.z)
  stepFlight(pos, vel, dt)

  // Work in the grandstand's own axes: outward (radial) and along the rows.
  let r = Math.hypot(pos.x, pos.z) || 1e-6
  let ox = pos.x / r
  let oz = pos.z / r
  let out = vel.x * ox + vel.z * oz
  let along = vel.x * oz - vel.z * ox

  // Homers clear the fence dropping steeply. One that would fall short hops off the wall and into the front rows.
  if (state.combo === 0 && r < FRONT && out > 0 && pos.y < 2.5) {
    out = Math.max(out, 4)
    const time = Math.max(0.05, (FRONT - r) / out)
    const needed = Math.min(9, (2.7 - pos.y) / time + (GRAVITY * time) / 2)
    if (vel.y < needed) vel.y = Math.max(needed, Math.min(6, -vel.y * 0.5))
  }

  if (r > BACKSTOP) {
    r = BACKSTOP
    if (out > 0) {
      // A net, not a wall: it takes most of the pace and drops the ball back into the stands.
      out = -clamp(out * 0.3, 1.4, 3)
      along *= 0.6
      vel.y *= 0.5
    }
  }
  if (r >= FRONT) {
    // Side rails keep a wild ball in front of the paying public.
    const arc = Math.atan2(-pos.x, -pos.z)
    if (Math.abs(arc) > HALF_ARC) {
      const edge = Math.PI + Math.sign(arc) * HALF_ARC
      ox = Math.sin(edge)
      oz = Math.cos(edge)
      if (along * Math.sign(arc) > 0) along *= -0.6
    }
    const tier = tierAt(r)
    const sunk = deckHeight(tier) - pos.y
    if (sunk > 0.35 && out > 0 && before < r && tier > tierAt(before)) {
      // Into the face of the next step up.
      r = FRONT + tier * TIER_DEPTH - 0.01
      out *= -0.2
    }
  }
  const floor = r < FRONT ? BALL_RADIUS : deckHeight(tierAt(r))
  if (pos.y < floor) {
    pos.y = floor
    if (vel.y < 0) {
      vel.y = vel.y < -0.8 ? -vel.y * feel.rest * feel.fade ** (state.combo / 2) : 0
      const grip = vel.y ? 0.86 : 0.97
      out *= grip
      along *= grip
      if (r >= FRONT) along += aisleKick(Math.PI + Math.atan2(-ox, -oz), vel.y)
    }
  }
  pos.x = ox * r
  pos.z = oz * r
  vel.x = ox * out + oz * along
  vel.z = oz * out - ox * along

  if (r < FRONT - 1 || tick - state.lastHitTick < COOLDOWN) return null
  // A ball on its way up off one skull is not yet looking for another. The 16 does not go up, it goes through.
  if (tick - state.lastHitTick < 30 && vel.y > (state.weight === 16 ? 2.6 : 0.5)) return null
  if (Math.hypot(vel.x, vel.y, vel.z) < LETHAL_SPEED) return null

  // Fans lean farther into a reachable line drive through the middle tiers.
  const reach = feel.reach + (state.controlled ? .12 : 0)
  let best: BleacherSeat | null = null
  let nearest = reach * reach
  for (const s of allBleacherSeats()) {
    const dy = pos.y - s.headPos.y
    if (dy > reach || dy < -reach || state.dead.has(s.seat)) continue
    const dx = pos.x - s.headPos.x
    const dz = pos.z - s.headPos.z
    const d2 = dx * dx + dy * dy + dz * dz
    if (d2 < nearest) {
      nearest = d2
      best = s
    }
  }
  if (!best) return null

  const fade = (feel.fade + (state.controlled ? .1 : 0)) ** state.combo
  state.dead.add(best.seat)
  state.combo += 1
  state.lastHitTick = tick

  // Resolve the glancing component in the row's tangent plane. A hit on the
  // other side of the same head should send the ball in the opposite direction.
  const dx = pos.x - best.headPos.x, dz = pos.z - best.headPos.z
  const skim = clamp((dx*oz - dz*ox) / (BALL_RADIUS + FAN_HEAD_RADIUS), -1, 1)
  const normal = clamp((dx*ox + dz*oz) / reach, -1, 1)
  const jitter = roll(state.seed, best.seat, state.combo, 1) * 2 - 1
  const depth = roll(state.seed, best.seat, state.combo, 2)
  const lift = roll(state.seed, best.seat, state.combo, 3)
  const side = clamp(skim * 1.65 + jitter * .36, -1, 1)
  along = along * feel.keep + feel.kick * fade * (Math.sign(side) * 0.45 + side * 0.55)
  // Kicked back toward the field more often than up the stairs.
  out = clamp(out * feel.keep, -3, state.weight === 16 ? 9 : 6) + fade * (normal * 1.35 + feel.kick * (depth - 0.6) * 0.54)
  vel.y = feel.pop * fade * (0.96 + 0.21 * lift - .2 * Math.abs(skim))
  // Keep the next landing between the front row and the back one, not on the field or in the walkway.
  const air = (2 * vel.y) / GRAVITY + 0.15
  out = clamp(out, (FRONT + 0.4 - r) / air, (FIRST_ROW + (BLEACHER_TIERS - 1) * TIER_DEPTH + 1 - r) / air)
  vel.x = ox * out + oz * along
  vel.z = oz * out - ox * along

  return {
    seat: best.seat,
    section: best.section,
    tier: best.tier,
    pos: { ...best.headPos },
    tick,
    combo: state.combo,
  }
}

/** Pure. Runs a whole cascade from the fence and leaves the arguments alone. `state.dead` is the updated toll. */
export function simulateBleacherPachinko(
  startPos: Vec,
  startVel: Vec,
  weight: BallWeight = 12,
  seed = 1,
  alreadyDead: Iterable<number> = [],
  maxTicks = 480,
): { hits: FanHit[]; state: PachinkoState } {
  const state: PachinkoState = {
    pos: { ...startPos }, vel: { ...startVel }, weight, seed, combo: 0, dead: new Set(alreadyDead), lastHitTick: -Infinity,
  }
  const hits: FanHit[] = []
  for (let tick = 1; tick <= maxTicks; tick++) {
    const hit = stepBleacherPachinko(state, tick, 1 / HZ)
    if (hit) hits.push(hit)
  }
  return { hits, state }
}
