import type { BallWeight, FanHit, Vec } from './contracts'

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
}

/**
 * Steps one 120 Hz tick of home-run bleacher pachinko physics.
 * Returns any newly struck FanHit on this tick (mutating state.pos, state.vel, state.dead, state.combo).
 */
export function stepBleacherPachinko(state: PachinkoState, tick: number, dt: number): FanHit | null {
  const g = 9.81
  state.vel.y -= g * dt
  state.pos.x += state.vel.x * dt
  state.pos.y += state.vel.y * dt
  state.pos.z += state.vel.z * dt

  const r = Math.hypot(state.pos.x, state.pos.z)
  if (r < 38.6 || r > 53.5) return null

  // Concrete tier floor bounce so the ball stays bouncing across the grandstands
  const tierEst = Math.max(0, Math.min(BLEACHER_TIERS - 1, Math.floor((r - 39.2) / 2.5)))
  const deckY = 1.9 + tierEst * 1.25 + 0.39
  if (state.pos.y < deckY && state.vel.y < 0) {
    state.pos.y = deckY
    const rest = state.weight === 8 ? 0.68 : state.weight === 16 ? 0.44 : 0.56
    state.vel.y = Math.abs(state.vel.y) * rest
    state.vel.x *= 0.84
    state.vel.z *= 0.84
  }

  if (tick - state.lastHitTick < 5) return null

  // Check nearest alive fan head within effective collision envelope
  const seats = allBleacherSeats()
  const hitR = state.weight === 16 ? 1.15 : state.weight === 8 ? 0.95 : 1.05
  const hitR2 = hitR * hitR
  let best: BleacherSeat | null = null
  let bestD2 = hitR2

  for (let i = 0; i < seats.length; i++) {
    if (state.dead.has(i)) continue
    const s = seats[i]!
    const dx = state.pos.x - s.headPos.x
    const dy = state.pos.y - s.headPos.y
    const dz = state.pos.z - s.headPos.z
    const d2 = dx * dx + dy * dy + dz * dz
    if (d2 < bestD2) {
      bestD2 = d2
      best = s
    }
  }

  if (!best) return null

  state.dead.add(best.seat)
  state.combo += 1
  state.lastHitTick = tick

  // Deterministic pachinko pop bounce off the skull toward adjacent tiers/sections
  const h = Math.imul((state.seed ^ (best.seat * 2654435761) ^ (tick * 374761393)) >>> 0, 0x9e3779b1) >>> 0
  const u = (h / 4294967296) * 2 - 1
  const bounceY = state.weight === 8 ? 7.8 : state.weight === 16 ? 5.2 : 6.5
  const lateral = (state.weight === 8 ? 6.5 : 4.8) * (u >= 0 ? 0.55 + u * 0.45 : -0.55 + u * 0.45)
  const radScale = state.weight === 16 ? 0.72 : 0.58
  state.vel.x = state.vel.x * radScale + Math.cos(best.theta) * lateral
  state.vel.z = state.vel.z * radScale - Math.sin(best.theta) * lateral
  state.vel.y = Math.max(bounceY, Math.abs(state.vel.y) * 0.62 + 3.2)

  return {
    seat: best.seat,
    section: best.section,
    tier: best.tier,
    pos: { ...best.headPos },
    tick,
    combo: state.combo,
  }
}
