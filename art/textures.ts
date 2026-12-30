import * as T from 'three'
import type { BoardState } from '../src/contracts'
import { createMarbledBallTexture } from './balls'
import { BAND_STOPS } from '../src/laneTiming'

export type ScoreboardSurface = {
  texture?: T.CanvasTexture
  draw: (board: BoardState, standingMask?: number) => void
}

export class ArtRegistry {
  private readonly geometries = new Set<T.BufferGeometry>()
  private readonly materials = new Set<T.Material>()
  private readonly textures = new Set<T.Texture>()

  geo<G extends T.BufferGeometry>(g: G): G {
    this.geometries.add(g)
    return g
  }

  mat<M extends T.Material>(m: M): M {
    this.materials.add(m)
    return m
  }

  tex<X extends T.Texture>(t: X): X {
    this.textures.add(t)
    return t
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose()
    for (const m of this.materials) m.dispose()
    for (const t of this.textures) t.dispose()
    this.geometries.clear()
    this.materials.clear()
    this.textures.clear()
  }
}

export type ParkTextures = {
  falloff: T.Texture
  shadow: T.Texture
  turf?: T.Texture
  clay?: T.Texture
  oil?: T.Texture
  lane?: T.Texture
  timing?: T.Texture
  /** The plate bands alone, and their callouts for the outer edge of the lane. */
  bands?: T.Texture
  tabs?: T.Texture
  /** The same signs for a pitch that cannot leave the yard. */
  plainTabs?: T.Texture
  flyer?: T.Texture
  anvil?: T.Texture
  maple?: T.Texture
  trim?: T.Texture
  pin?: T.Texture
  ball?: T.Texture
  wall?: T.Texture
  scoreboard?: T.Texture
  scoreboardSurface?: ScoreboardSurface
  sky?: T.Texture
  sunset?: T.Texture
  canopy?: T.Texture
  /** Soft multi-exponent radial light halo for floodlight blooms & scoreboard spill. */
  glow?: T.Texture
  /** Illuminated stadium LED ribbon fascia for upper concourse & side stands. */
  ribbon?: T.Texture
  /** Lit stadium press-box / upper concourse architectural glass windows. */
  windows?: T.Texture
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  return [canvas, ctx]
}

function finishCanvasTexture(
  reg: ArtRegistry,
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true,
  anisotropy = 4,
): T.CanvasTexture {
  const tex = new T.CanvasTexture(canvas)
  if (srgb) tex.colorSpace = T.SRGBColorSpace
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = T.RepeatWrapping
    tex.wrapT = T.RepeatWrapping
    tex.repeat.set(repeatX, repeatY)
  }
  tex.anisotropy = anisotropy
  tex.needsUpdate = true
  return reg.tex(tex)
}

/** Smooth radial contact-shadow alpha map using DataTexture so it works in browser and headless Node. */
function createContactShadowTexture(reg: ArtRegistry, size = 64, mask = false): T.DataTexture {
  const data = new Uint8Array(size * size * 4)
  const half = (size - 1) * 0.5
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half
      const dy = (y - half) / half
      const r2 = dx * dx + dy * dy
      const falloff = r2 >= 1 ? 0 : Math.pow(1 - r2, 1.9)
      const alpha = Math.round(Math.min(1, falloff * 0.88) * 255)
      const i = (y * size + x) * 4
      data[i] = 10
      data[i + 1] = mask ? alpha : 18
      data[i + 2] = 24
      data[i + 3] = alpha
    }
  }
  const tex = new T.DataTexture(data, size, size, T.RGBAFormat)
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  return reg.tex(tex)
}

/** Photographic soft luminous bloom kernel (hot core + wide smooth atmospheric falloff, zero edge ring). */
function createSoftGlowTexture(reg: ArtRegistry, size = 128): T.DataTexture {
  const data = new Uint8Array(size * size * 4)
  const half = (size - 1) * 0.5
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half
      const dy = (y - half) / half
      const r = Math.hypot(dx, dy)
      let intensity = 0
      if (r < 1) {
        const edge = 1 - r
        const core = Math.exp(-r * r * 11.5) * 0.72
        const halo = Math.pow(edge, 2.35) * 0.42
        intensity = Math.min(1, (core + halo) * edge / Math.max(0.08, edge + 0.08) * 1.15)
        // Guarantee strictly 0 at r = 1 so additive quads never show box boundaries
        intensity *= Math.min(1, edge * 4.5)
      }
      const v = Math.round(intensity * 255)
      const i = (y * size + x) * 4
      data[i] = 255
      data[i + 1] = 255
      data[i + 2] = 255
      data[i + 3] = v
    }
  }
  const tex = new T.DataTexture(data, size, size, T.RGBAFormat)
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  return reg.tex(tex)
}

function randomStream(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

/** Deep forest-emerald ballpark turf with crisp alternating mow bands, cross-cut diamond sheen & fine grass blades. */
function createTurfTexture(reg: ArtRegistry, low: boolean): T.CanvasTexture | undefined {
  const size = low ? 256 : 512
  const pair = makeCanvas(size, size)
  if (!pair) return undefined
  const [canvas, ctx] = pair
  const s = size / 512
  ctx.scale(s, s)

  // Rich night-stadium deep forest & jewel-emerald alternating mowed lanes (4 stripes per 12m tile = 3m mow width)
  const bands = 4
  const bw = 512 / bands
  for (let i = 0; i < bands; i++) {
    const grad = ctx.createLinearGradient(i * bw, 0, (i + 1) * bw, 0)
    if (i % 2 === 0) {
      grad.addColorStop(0, '#0c432b')
      grad.addColorStop(0.14, '#115436')
      grad.addColorStop(0.86, '#12593a')
      grad.addColorStop(1, '#0b3e28')
    } else {
      grad.addColorStop(0, '#186a42')
      grad.addColorStop(0.14, '#217e4e')
      grad.addColorStop(0.86, '#238452')
      grad.addColorStop(1, '#16633d')
    }
    ctx.fillStyle = grad
    ctx.fillRect(i * bw, 0, bw, 512)
  }

  // Subtle perpendicular cross-mow plaid (gives rich Major League ballpark checkerboard texture!)
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(135, 224, 152, 0.085)' : 'rgba(4, 24, 16, 0.11)'
    ctx.fillRect(0, i * bw, 512, bw)
  }

  // Crisp mower-roller edge seams along stripe transitions
  ctx.fillStyle = 'rgba(5, 26, 17, 0.18)'
  for (let i = 0; i < bands; i++) {
    ctx.fillRect(i * bw, 0, 2, 512)
  }

  // Fine directional grass-blade weave
  const rand = randomStream(1337)
  const blades = low ? 8000 : 24000
  for (let i = 0; i < blades; i++) {
    const x = rand() * 512
    const y = rand() * 512
    const bright = rand()
    ctx.fillStyle =
      bright > 0.62
        ? 'rgba(165, 245, 178, 0.095)'
        : bright > 0.25
          ? 'rgba(7, 36, 22, 0.125)'
          : 'rgba(215, 255, 200, 0.065)'
    ctx.fillRect(x, y, 1.1, 2.8 + rand() * 2.2)
  }

  // Subtle repeating curved mowing arc whisper
  ctx.strokeStyle = 'rgba(5, 32, 20, 0.075)'
  ctx.lineWidth = 22
  for (let r = 56; r < 350; r += 64) {
    ctx.beginPath()
    ctx.arc(256, 256, r, 0, Math.PI * 2)
    ctx.stroke()
  }

  return finishCanvasTexture(reg, canvas, 1 / 12, 1 / 12, true, low ? 2 : 8)
}

/** Rich warm night-lit ballpark clay with fine groomed rake arcs and organic mineral grain. */
function createClayTexture(reg: ArtRegistry, low: boolean): T.CanvasTexture | undefined {
  const size = low ? 256 : 512
  const pair = makeCanvas(size, size)
  if (!pair) return undefined
  const [canvas, ctx] = pair
  const s = size / 256
  ctx.scale(s, s)

  ctx.fillStyle = '#9e502f'
  ctx.fillRect(0, 0, 256, 256)

  // Deep damp infield drag-mat rake grooves
  ctx.strokeStyle = 'rgba(56, 21, 9, 0.22)'
  ctx.lineWidth = 1.8
  for (let y = 3; y < 256; y += 5.5) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(85, y + 10, 171, y - 10, 256, y)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(232, 168, 118, 0.11)'
  ctx.lineWidth = 1.1
  for (let y = 5.5; y < 256; y += 5.5) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(85, y + 10, 171, y - 10, 256, y)
    ctx.stroke()
  }

  const rand = randomStream(4201)
  const grains = low ? 5500 : 12500
  for (let i = 0; i < grains; i++) {
    const x = rand() * 256
    const y = rand() * 256
    const p = rand()
    ctx.fillStyle =
      p > 0.56
        ? 'rgba(236, 184, 134, 0.15)'
        : p > 0.2
          ? 'rgba(66, 28, 12, 0.18)'
          : 'rgba(255, 224, 186, 0.1)'
    ctx.fillRect(x, y, 1.6, 1.6)
  }
  return finishCanvasTexture(reg, canvas, 1 / 4, 1 / 4, true, low ? 2 : 6)
}

/**
 * Rich warm honey-amber bowling alley maple with 32 laminated planks, staggered finger-joints,
 * organic wood-grain cathedrals, oiled center glow, ball-track wear and realistic scratches.
 */
function createMapleLaneTexture(reg: ArtRegistry, deck = true, low = false): T.CanvasTexture | undefined {
  const w = low ? 512 : 768
  const h = low ? 1024 : 1536
  const pair = makeCanvas(w, h)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  // Coordinate space normalized to 256 x 512 for crisp scaling across LODs
  ctx.scale(w / 256, h / 512)

  const boards = 32
  const bw = 256 / boards
  const rand = randomStream(deck ? 7919 : 8423)

  for (let i = 0; i < boards; i++) {
    // Rich warm amber-maple plank palette (honey, golden amber, toasted caramel, blonde sapwood)
    const plankShift = (rand() - 0.5) * 34
    const warmBoost = (rand() - 0.42) * 14
    const baseR = Math.min(250, Math.max(152, Math.round(222 + plankShift + warmBoost)))
    const baseG = Math.min(210, Math.max(96, Math.round(150 + plankShift * 0.82 + warmBoost * 0.4)))
    const baseB = Math.min(132, Math.max(40, Math.round(68 + plankShift * 0.52)))
    ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`
    ctx.fillRect(i * bw, 0, bw + 0.4, 512)

    // Staggered plank butt-joints (3-4 segments per plank with subtle tonal step across each splice)
    const splices = 3 + Math.floor(rand() * 2)
    let prevY = 0
    for (let s = 0; s < splices; s++) {
      const nextY = Math.min(512, prevY + 78 + rand() * 140)
      if (s > 0) {
        const delta = Math.round((rand() - 0.5) * 18)
        ctx.fillStyle = `rgb(${Math.min(252, Math.max(145, baseR + delta))},${Math.min(212, Math.max(92, baseG + Math.round(delta * 0.8)))},${Math.min(136, Math.max(38, baseB + Math.round(delta * 0.52)))})`
        ctx.fillRect(i * bw, prevY, bw + 0.35, nextY - prevY)
        // Finger-joint dark glue seam + crisp specular bevel edge
        ctx.fillStyle = 'rgba(72, 34, 10, 0.46)'
        ctx.fillRect(i * bw, prevY, bw, 0.75)
        ctx.fillStyle = 'rgba(255, 224, 166, 0.2)'
        ctx.fillRect(i * bw, prevY + 0.75, bw, 0.45)
      }
      prevY = nextY
    }

    // Crisp longitudinal board lamination seam
    ctx.fillStyle = 'rgba(78, 36, 10, 0.34)'
    ctx.fillRect(i * bw, 0, 0.62, 512)
    ctx.fillStyle = 'rgba(255, 232, 180, 0.14)'
    ctx.fillRect(i * bw + 0.62, 0, 0.35, 512)

    // Organic longitudinal maple wood grain & cathedral figure
    const grainLines = low ? 14 : 26
    for (let j = 0; j < grainLines; j++) {
      const x = (i + 0.12 + 0.76 * rand()) * bw
      const y = rand() * 540 - 48
      const len = 48 + rand() * 98
      const sway = (rand() - 0.5) * 2.1
      ctx.strokeStyle =
        j % 3 === 0
          ? 'rgba(255, 236, 184, 0.22)'
          : j % 3 === 1
            ? 'rgba(116, 52, 14, 0.24)'
            : 'rgba(162, 86, 26, 0.18)'
      ctx.lineWidth = 0.16 + rand() * 0.34
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + sway, y + len * 0.5, x + sway * 0.2, y + len)
      ctx.stroke()
    }
  }

  // Warm varnished lacquer vignette (rich amber-walnut shoulders, luminous golden oiled center)
  const sheen = ctx.createLinearGradient(0, 0, 256, 0)
  sheen.addColorStop(0, 'rgba(66, 28, 7, 0.30)')
  sheen.addColorStop(0.14, 'rgba(104, 48, 12, 0.12)')
  sheen.addColorStop(0.32, 'rgba(255, 224, 152, 0.14)')
  sheen.addColorStop(0.5, 'rgba(255, 238, 188, 0.24)')
  sheen.addColorStop(0.68, 'rgba(255, 224, 152, 0.14)')
  sheen.addColorStop(0.86, 'rgba(104, 48, 12, 0.12)')
  sheen.addColorStop(1, 'rgba(66, 28, 7, 0.30)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, 256, 512)

  // Subtle longitudinal ball-track oil burnish & realistic lane scratches
  const scratchRand = randomStream(deck ? 31415 : 27182)
  // Soft darker ball-roll groove wear tracks along the pocket boards
  for (const trackX of [86, 128, 170]) {
    const tr = ctx.createLinearGradient(trackX - 18, 0, trackX + 18, 0)
    tr.addColorStop(0, 'rgba(72, 34, 8, 0)')
    tr.addColorStop(0.5, 'rgba(72, 34, 8, 0.085)')
    tr.addColorStop(1, 'rgba(72, 34, 8, 0)')
    ctx.fillStyle = tr
    ctx.fillRect(trackX - 18, 0, 36, 512)
  }

  // Fine pale urethane micro-scratches & dark bowling-ball scuff trails
  const scratchCount = low ? 110 : 280
  for (let i = 0; i < scratchCount; i++) {
    const centerBias = (scratchRand() + scratchRand()) * 0.5
    const sx = 24 + centerBias * 208
    const sy = scratchRand() * 512
    const slen = 10 + scratchRand() * 48
    const drift = (scratchRand() - 0.5) * 3.4
    const pale = scratchRand() > 0.38
    ctx.strokeStyle = pale ? 'rgba(255, 240, 204, 0.24)' : 'rgba(68, 32, 10, 0.24)'
    ctx.lineWidth = pale ? 0.22 + scratchRand() * 0.28 : 0.28 + scratchRand() * 0.38
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.quadraticCurveTo(sx + drift * 0.6, sy + slen * 0.5, sx + drift, sy + slen)
    ctx.stroke()
  }

  if (deck) {
    // Extra pin-deck impact scuffs & short arcuate pin-skid scratches around the 10-pin rack zone
    const deckScuffs = low ? 65 : 165
    for (let i = 0; i < deckScuffs; i++) {
      const sx = 32 + scratchRand() * 192
      const sy = 52 + scratchRand() * 250
      const ang = (scratchRand() - 0.5) * 1.4
      const len = 4 + scratchRand() * 16
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 244, 214, 0.26)' : 'rgba(62, 28, 8, 0.26)'
      ctx.lineWidth = 0.26 + scratchRand() * 0.35
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(sx + Math.sin(ang) * len, sy + Math.cos(ang) * len)
      ctx.stroke()
    }
  }

  if (!deck) return finishCanvasTexture(reg, canvas, 1, 1, true, low ? 2 : 8)

  // Classic inlaid walnut bowling arrows (7-arrow chevron pointing toward pins)
  const cx = 128
  for (let k = -3; k <= 3; k++) {
    const ax = cx + k * 28
    const ay = 348 + Math.abs(k) * 14
    ctx.fillStyle = '#2d1608'
    ctx.beginPath()
    ctx.moveTo(ax, ay - 22)
    ctx.lineTo(ax - 5.5, ay + 6)
    ctx.lineTo(ax + 5.5, ay + 6)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 224, 152, 0.32)'
    ctx.lineWidth = 0.65
    ctx.stroke()
  }

  // Range-finder approach dots inlaid into the maple
  ctx.fillStyle = '#2d1608'
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath()
    ctx.arc(cx + k * 34, 444, 3.6, 0, Math.PI * 2)
    ctx.fill()
  }

  return finishCanvasTexture(reg, canvas, 1, 1, true, low ? 2 : 8)
}

/**
 * Authentic bowling house-shot oil pattern + plank roughness modulation + ball-track & scratch map.
 * Dark = mirror-slick wet oil (catches floodlights & real-time reflections); lighter = drier/scuffed urethane.
 */
function createOil(reg: ArtRegistry) {
  const pair = makeCanvas(512, 1024)
  if (!pair) return
  const [canvas, ctx] = pair

  // Base lateral oil profile: slick wet center corridor, drier outer gutter boards
  const sheen = ctx.createLinearGradient(0, 0, 512, 0)
  sheen.addColorStop(0, '#8e8e8e')
  sheen.addColorStop(0.14, '#5a5a5a')
  sheen.addColorStop(0.28, '#262626')
  sheen.addColorStop(0.5, '#191919')
  sheen.addColorStop(0.72, '#282828')
  sheen.addColorStop(0.86, '#5c5c5c')
  sheen.addColorStop(1, '#8a8a8a')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, 512, 1024)

  // Longitudinal oil tapering (oil heaviest through heads/midlane, dries gently toward pin deck & approach)
  const taper = ctx.createLinearGradient(0, 0, 0, 1024)
  taper.addColorStop(0, 'rgba(135, 135, 135, 0.24)')
  taper.addColorStop(0.24, 'rgba(16, 16, 16, 0.28)')
  taper.addColorStop(0.68, 'rgba(14, 14, 14, 0.34)')
  taper.addColorStop(1, 'rgba(110, 110, 110, 0.22)')
  ctx.fillStyle = taper
  ctx.fillRect(0, 0, 512, 1024)

  // Subtle plank-to-plank gloss modulation so reflections shimmer naturally across individual maple boards
  const rand = randomStream(812)
  const boards = 32
  const bw = 512 / boards
  for (let i = 0; i < boards; i++) {
    const v = rand() > 0.5 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.09)'
    ctx.fillStyle = v
    ctx.fillRect(i * bw, 0, bw, 1024)
    // Plank joint groove slightly rougher
    ctx.fillStyle = 'rgba(210,210,210,0.16)'
    ctx.fillRect(i * bw, 0, 1.2, 1024)
  }

  // Glossy oil carrydown streaks along the main ball tracks
  for (let i = 0; i < 420; i++) {
    const x = 68 + ((rand() + rand()) * 0.5) * 376
    const y = rand() * 1024
    const len = 35 + rand() * 175
    ctx.fillStyle = i % 3 === 0 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.12)'
    ctx.fillRect(x, y, 1 + rand() * 1.6, len)
  }

  // Crisp micro-scratches & pin-skid marks (brighter = rougher hairline scratches breaking up specular glints)
  ctx.lineWidth = 1.1
  for (let i = 0; i < 620; i++) {
    const x = 24 + rand() * 464
    const y = rand() * 1024
    const len = 10 + rand() * 72
    const drift = (rand() - 0.5) * 14
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(255,255,255,0.26)' : 'rgba(235,235,235,0.14)'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + drift, y + len)
    ctx.stroke()
  }

  return finishCanvasTexture(reg, canvas, 1, 1, false, 8)
}

function createGoldMask(reg: ArtRegistry) {
  const pair = makeCanvas(4, 256)
  if (!pair) return
  const [canvas, ctx] = pair
  ctx.fillStyle = '#090909'
  ctx.fillRect(0, 0, 4, 256)
  ctx.fillStyle = '#ddd'
  ctx.fillRect(0, 66, 4, 3)
  ctx.fillRect(0, 87, 4, 2)
  return finishCanvasTexture(reg, canvas, 1, 1, false)
}

function createPinTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(256, 256)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.28, '#fcf9f0')
  grad.addColorStop(0.72, '#f5eedc')
  grad.addColorStop(1, '#dfd5be')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)

  ctx.fillStyle = 'rgba(120, 96, 68, 0.18)'
  ctx.fillRect(0, 240, 256, 16)

  ctx.fillStyle = '#cf1f2d'
  ctx.fillRect(0, 56, 256, 10)
  ctx.fillRect(0, 74, 256, 13)

  ctx.fillStyle = '#eab64a'
  ctx.fillRect(0, 66, 256, 3)
  ctx.fillRect(0, 87, 256, 2)
  const rand = randomStream(375)
  ctx.fillStyle = 'rgba(99,55,24,.12)'
  for (let i = 0; i < 160; i++) {
    ctx.fillRect(rand() * 256, (i % 2 ? 196 : 235) + rand() * 14, rand() * 13, 0.75)
  }

  ctx.fillStyle = '#1f2b3a'
  ctx.font = 'bold 18px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText('DBL', 64, 176)
  ctx.fillText('DBL', 192, 176)

  return finishCanvasTexture(reg, canvas, 1, 1)
}

// The camera sees the plate at a shallow angle. Stretch lettering along the
// boards and repeat on each shoulder so the ball never covers both labels.
export const timingStops = [-1.9, -0.9, -0.45, 0.45, 0.9, 1.9]
/** Between the bases on a pitch that cannot leave the yard. */
export const deadGapColor = 0x93a1b0
export const timingColors = [0x12dbff, 0xffcd32, 0x19ec91, 0xffcd32, 0xff6652]
const timingNames = ['3B', '◆ HR', '2B', '◆ HR', '1B']
const css = (hex: number) => '#' + hex.toString(16).padStart(6, '0')
function platePaint(reg: ArtRegistry, labels = true) {
  const pair = makeCanvas(720, 1230)
  if (!pair) return
  const [canvas, c] = pair
  c.scale(300, 300)
  c.translate(1.2, 2.2)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (let i = 0; i < 5; i++) {
    const start = timingStops[i],
      end = timingStops[i + 1]
    const mid = (start + end) / 2
    const gold = i % 2 === 1
    const ink = css(timingColors[i])
    c.fillStyle = ink
    c.globalAlpha = labels ? (gold ? 0.62 : 0.48) : gold ? 0.8 : 0.66
    c.fillRect(-1.17, start + 0.02, 2.34, end - start - 0.04)
    c.globalAlpha = 1
    c.fillRect(-1.17, mid - 0.036, 2.34, 0.072)
    if (labels)
      for (const side of [-1, 1]) {
        c.save()
        c.translate(side * 0.851, mid)
        c.fillStyle = '#092139'
        c.beginPath()
        c.roundRect(-0.311, gold ? -0.193 : -0.3, 0.622, gold ? 0.386 : 0.6, 0.068)
        c.fill()
        c.strokeStyle = ink
        c.lineWidth = 0.026
        c.stroke()
        c.scale(1, 1.22)
        c.fillStyle = ink
        c.font = '900 32px Arial'
        c.scale(0.01, 0.01)
        c.fillText(timingNames[i], 0, 1, gold ? 54 : 48)
        c.restore()
      }
  }
  return finishCanvasTexture(reg, canvas)
}

// Callouts for the clay beside the lane, each pointing back at its own band.
export const tabWidth = 0.96
function plateTabs(reg: ArtRegistry, dead = false) {
  const stops = BAND_STOPS
  const pair = makeCanvas(384, 1640)
  if (!pair) return
  const [canvas, c] = pair
  c.scale(400, 400)
  c.translate(0, 2.2)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  for (let i = 0; i < 5; i++) {
    const start = stops[i],
      end = stops[i + 1]
    const out = dead && i % 2 === 1
    const mid = (start + end) / 2,
      half = Math.min(0.36, (end - start) / 2 - 0.022)
    c.beginPath()
    c.moveTo(0.03, mid)
    c.lineTo(0.19, mid - half)
    c.lineTo(tabWidth - 0.03, mid - half)
    c.lineTo(tabWidth - 0.03, mid + half)
    c.lineTo(0.19, mid + half)
    c.closePath()
    c.fillStyle = '#071a2e'
    c.fill()
    c.strokeStyle = c.fillStyle = css(out ? deadGapColor : timingColors[i])
    c.lineWidth = 0.035
    c.stroke()
    c.save()
    c.translate(0.55, mid + 0.012)
    c.scale(0.01, i % 2 ? 0.0118 : 0.0142)
    c.font = '900 ' + (i % 2 ? 31 : 41) + 'px Arial'
    c.fillText(out ? 'OUT' : timingNames[i], 0, 0, 68)
    c.restore()
  }
  return finishCanvasTexture(reg, canvas)
}

/** Deep forest architectural dugout roof & backstop marquee with warm gold night trim. */
function createCanopy(reg: ArtRegistry) {
  const pair = makeCanvas(1024, 320)
  if (!pair) return
  const [canvas, ctx] = pair

  // Deep night-forest ribbed architectural steel roof
  const bg = ctx.createLinearGradient(0, 0, 0, 320)
  bg.addColorStop(0, '#071d24')
  bg.addColorStop(0.5, '#0d3138')
  bg.addColorStop(1, '#071d24')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 1024, 320)

  for (let x = 0; x < 1024; x += 40) {
    ctx.fillStyle = 'rgba(62, 130, 134, 0.22)'
    ctx.fillRect(x, 0, 2.5, 320)
    ctx.fillStyle = 'rgba(2, 10, 16, 0.55)'
    ctx.fillRect(x + 2.5, 0, 3.5, 320)
  }

  // Soft stadium overhead light pool across center of canopy
  const wash = ctx.createRadialGradient(512, 160, 40, 512, 160, 440)
  wash.addColorStop(0, 'rgba(255, 224, 150, 0.14)')
  wash.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, 1024, 320)

  // Double vintage brass-gold pinstripe border
  ctx.strokeStyle = '#f2c968'
  ctx.lineWidth = 5
  ctx.strokeRect(18, 18, 988, 284)
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.35)'
  ctx.lineWidth = 2
  ctx.strokeRect(28, 28, 968, 264)

  ctx.save()
  ctx.shadowColor = 'rgba(255, 206, 102, 0.45)'
  ctx.shadowBlur = 14
  ctx.fillStyle = '#ffe59c'
  ctx.textAlign = 'center'
  ctx.font = 'bold 126px Impact, sans-serif'
  ctx.fillText('BASEBOWL', 512, 200, 680)
  ctx.restore()

  for (const x of [36, 839]) {
    ctx.fillStyle = '#d93836'
    ctx.fillRect(x, 148, 149, 24)
    ctx.fillStyle = '#ffd670'
    ctx.fillRect(x, 126, 149, 8)
    ctx.fillRect(x, 185, 149, 8)
  }
  return finishCanvasTexture(reg, canvas)
}

/** Cool inky night ballpark sky dome with subtle backlit clouds, zenith stars, and misty stadium horizon glow. */
function createNightSky(reg: ArtRegistry, low: boolean) {
  const w = low ? 512 : 1024
  const h = low ? 256 : 512
  const pair = makeCanvas(w, h)
  if (!pair) return
  const [canvas, ctx] = pair
  ctx.scale(w / 1024, h / 512)

  const sky = ctx.createLinearGradient(0, 0, 0, 512)
  sky.addColorStop(0.0, '#02060e')
  sky.addColorStop(0.24, '#051020')
  sky.addColorStop(0.39, '#0a1e33')
  sky.addColorStop(0.475, '#133148')
  sky.addColorStop(0.515, '#1b3e52')
  sky.addColorStop(0.555, '#0b1c26')
  sky.addColorStop(1.0, '#040b12')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 1024, 512)

  // Soft stadium light-dome glow rising gently along the outfield (x=768 -> -Z) & infield (x=256 -> +Z) horizon
  for (const [cx, r, col] of [
    [768, 255, 'rgba(255, 214, 148, 0.14)'],
    [768, 195, 'rgba(92, 184, 214, 0.22)'],
    [640, 210, 'rgba(56, 134, 178, 0.18)'],
    [896, 210, 'rgba(56, 134, 178, 0.18)'],
    [256, 190, 'rgba(72, 138, 172, 0.14)'],
  ] as const) {
    const g = ctx.createRadialGradient(cx, 258, 12, cx, 258, r)
    g.addColorStop(0, col)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(cx - r, 258 - r, r * 2, r * 1.4)
  }

  // Crisp subtle starfield in the deep upper sky
  const rand = randomStream(9341)
  const stars = low ? 95 : 220
  for (let i = 0; i < stars; i++) {
    const x = rand() * 1024
    const y = 8 + Math.pow(rand(), 1.45) * 192
    const bright = 0.25 + Math.pow(rand(), 2.2) * 0.72
    const radius = 0.55 + rand() * 1.05
    const tint = rand() > 0.72 ? `rgba(255, 238, 200, ${bright})` : `rgba(195, 228, 255, ${bright})`
    ctx.fillStyle = tint
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }

  // Wispy high-altitude night clouds dimly rim-lit from below by the ballpark lights
  const clouds = low ? 18 : 34
  for (let i = 0; i < clouds; i++) {
    const x = rand() * 960 + 32
    const y = 118 + rand() * 108
    const cw = 26 + rand() * 68
    const ch = 4.5 + rand() * 8
    const cloud = ctx.createLinearGradient(0, y - ch, 0, y + ch)
    cloud.addColorStop(0, 'rgba(8, 20, 36, 0.0)')
    cloud.addColorStop(0.55, 'rgba(18, 42, 66, 0.34)')
    cloud.addColorStop(0.88, 'rgba(92, 152, 186, 0.20)')
    cloud.addColorStop(1, 'rgba(190, 214, 216, 0.03)')
    ctx.fillStyle = cloud
    ctx.beginPath()
    ctx.ellipse(x, y, cw, ch, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const texture=finishCanvasTexture(reg, canvas, 1, 1, true, 2)
  texture.name='Night sky'
  return texture
}

/** Deep forest night-lit padded outfield wall with illuminated vintage Dead Ball League ad boards & uplight wash. */
function createWallTexture(reg: ArtRegistry, low: boolean): T.CanvasTexture | undefined {
  const w = low ? 1024 : 1536
  const h = low ? 128 : 192
  const pair = makeCanvas(w, h)
  if (!pair) return undefined
  const [canvas, ctx] = pair
  ctx.scale(w / 1024, h / 128)

  // Deep forest padded outfield wall with subtle vertical bolster shading
  ctx.fillStyle = '#0c3525'
  ctx.fillRect(0, 0, 1024, 128)

  for (let x = 0; x < 1024; x += 64) {
    const pad = ctx.createLinearGradient(x, 0, x + 64, 0)
    pad.addColorStop(0, 'rgba(3, 14, 10, 0.55)')
    pad.addColorStop(0.12, 'rgba(38, 114, 78, 0.14)')
    pad.addColorStop(0.5, 'rgba(54, 140, 96, 0.16)')
    pad.addColorStop(0.88, 'rgba(26, 86, 58, 0.10)')
    pad.addColorStop(1, 'rgba(3, 14, 10, 0.58)')
    ctx.fillStyle = pad
    ctx.fillRect(x, 0, 64, 128)
    ctx.fillStyle = 'rgba(3, 12, 9, 0.65)'
    ctx.fillRect(x, 0, 2.5, 128)
  }

  // Subtle clay scuff band along lower wall edge
  const scuff = ctx.createLinearGradient(0, 98, 0, 128)
  scuff.addColorStop(0, 'rgba(140, 82, 42, 0)')
  scuff.addColorStop(1, 'rgba(130, 74, 38, 0.28)')
  ctx.fillStyle = scuff
  ctx.fillRect(0, 98, 1024, 30)

  // Luminous golden-yellow homerun rail stripe along the top crest
  ctx.fillStyle = '#ffd54a'
  ctx.fillRect(0, 0, 1024, 13)
  ctx.fillStyle = '#9c6e0e'
  ctx.fillRect(0, 13, 1024, 3.5)

  // 6 vintage backlit ballpark ads (deadpan Dead Ball League humor, warm illuminated borders & overhead lamp wash)
  const panels: {
    x: number
    w: number
    bg: string
    accent: string
    fg: string
    title: string
    sub: string
    tag?: string
  }[] = [
    {
      x: 18,
      w: 142,
      bg: '#0c2238',
      accent: '#f5cb54',
      fg: '#fff3d4',
      title: '37M',
      sub: 'FOUL GUTTERS = STRIKE',
    },
    {
      x: 178,
      w: 162,
      bg: '#68141c',
      accent: '#ffcf66',
      fg: '#fff4dc',
      title: 'HEAVY CONTACT',
      sub: '16 LB ANVIL APPROVED',
    },
    {
      x: 358,
      w: 156,
      bg: '#0d3629',
      accent: '#68f0b4',
      fg: '#fff7de',
      title: 'CLEAN SWEEP',
      sub: 'ALL TEN SECURE THE BASE',
    },
    {
      x: 532,
      w: 168,
      bg: '#112536',
      accent: '#ffd863',
      fg: '#ffe27a',
      title: 'DEAD BALL LEAGUE',
      sub: 'UNDER THE LIGHTS · 37M',
    },
    {
      x: 718,
      w: 146,
      bg: '#551624',
      accent: '#ff9c6e',
      fg: '#fff1d8',
      title: 'SUDDEN DEATH',
      sub: 'DEAD ON 1ST COVERED',
    },
    {
      x: 882,
      w: 126,
      bg: '#0f2336',
      accent: '#ffd44f',
      fg: '#fff6de',
      title: '37M',
      sub: 'NO SAFETY NET',
    },
  ]

  for (const p of panels) {
    // Soft warm downlight scallop pool cast onto wall around each ad board
    const spot = ctx.createRadialGradient(p.x + p.w * 0.5, 22, 8, p.x + p.w * 0.5, 64, p.w * 0.72)
    spot.addColorStop(0, 'rgba(255, 236, 176, 0.28)')
    spot.addColorStop(0.55, 'rgba(255, 218, 148, 0.10)')
    spot.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = spot
    ctx.fillRect(p.x - 14, 16, p.w + 28, 102)

    // Backlit sign housing
    ctx.fillStyle = p.bg
    ctx.fillRect(p.x, 26, p.w, 74)

    // Subtle top spotlight sheen inside the board
    const sheen = ctx.createLinearGradient(0, 26, 0, 100)
    sheen.addColorStop(0, 'rgba(255, 240, 192, 0.22)')
    sheen.addColorStop(0.45, 'rgba(255, 240, 192, 0.04)')
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.22)')
    ctx.fillStyle = sheen
    ctx.fillRect(p.x, 26, p.w, 74)

    // Illuminated double vintage trim
    ctx.strokeStyle = p.accent
    ctx.lineWidth = 2.4
    ctx.strokeRect(p.x + 2, 28, p.w - 4, 70)
    ctx.strokeStyle = 'rgba(255, 248, 220, 0.35)'
    ctx.lineWidth = 1
    ctx.strokeRect(p.x + 6, 32, p.w - 12, 62)

    ctx.fillStyle = p.fg
    ctx.textAlign = 'center'
    ctx.font = 'bold 22px Impact, "Arial Narrow", sans-serif'
    ctx.fillText(p.title, p.x + p.w * 0.5, 61, p.w - 14)

    ctx.font = 'bold 9.5px system-ui, sans-serif'
    ctx.fillStyle = p.accent
    ctx.fillText(p.sub, p.x + p.w * 0.5, 84, p.w - 12)
  }

  return finishCanvasTexture(reg, canvas, 1, 1, true, low ? 2 : 6)
}

/** Illuminated stadium upper-concourse & side-stand LED ribbon board texture. */
function createRibbonTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(1024, 64)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  ctx.fillStyle = '#071824'
  ctx.fillRect(0, 0, 1024, 64)

  // Glowing gold top/bottom LED runner lines
  ctx.fillStyle = '#f5cb52'
  ctx.fillRect(0, 2, 1024, 4)
  ctx.fillRect(0, 58, 1024, 4)

  // Alternating illuminated stadium ad ribbon blocks
  const blocks: { text: string; color: string; bg: string }[] = [
    { text: 'UNDER THE LIGHTS', color: '#ffe585', bg: '#0c2a3a' },
    { text: 'HEAVY CONTACT', color: '#ff8a6b', bg: '#38121b' },
    { text: 'DEAD BALL LEAGUE', color: '#78f5c0', bg: '#0b2d26' },
    { text: 'SUDDEN DEATH', color: '#ffe278', bg: '#15243c' },
  ]
  const bw = 1024 / blocks.length
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '900 26px Impact, "Arial Narrow", sans-serif'

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]
    const x = i * bw
    ctx.fillStyle = b.bg
    ctx.fillRect(x + 6, 9, bw - 12, 46)
    ctx.strokeStyle = 'rgba(255, 224, 130, 0.38)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(x + 7, 10, bw - 14, 44)
    ctx.fillStyle = b.color
    ctx.fillText(b.text, x + bw * 0.5, 34, bw - 28)
    // Bright diamond divider pip
    ctx.fillStyle = '#ffd54f'
    ctx.fillRect(x - 2, 26, 4, 12)
  }

  // Subtle horizontal LED scanline texture
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)'
  for (let y = 0; y < 64; y += 4) ctx.fillRect(0, y, 1024, 1)

  return finishCanvasTexture(reg, canvas, 2, 1, true, 4)
}

/** Realistic backlit stadium press-box & luxury-suite glass window strip with warm/cool interior gradients & steel mullions. */
function createSuiteWindowsTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(1024, 128)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  // Dark midnight architectural steel facade backing
  ctx.fillStyle = '#091522'
  ctx.fillRect(0, 0, 1024, 128)

  // Architectural cornice shadow & subtle brass top/bottom mullion channels
  ctx.fillStyle = '#15293b'
  ctx.fillRect(0, 0, 1024, 14)
  ctx.fillRect(0, 114, 1024, 14)
  ctx.fillStyle = 'rgba(235, 198, 118, 0.28)'
  ctx.fillRect(0, 13, 1024, 2)
  ctx.fillRect(0, 113, 1024, 2)

  const suites = 16
  const sw = 1024 / suites
  const rand = randomStream(6283)

  for (let i = 0; i < suites; i++) {
    const x = i * sw + 5
    const w = sw - 10
    const y = 20
    const h = 88
    const mood = rand()

    // Window recess shadow
    ctx.fillStyle = '#040b12'
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4)

    if (mood < 0.16) {
      // Dim unlit dark-glass suite catching subtle cool night sky reflection
      const g = ctx.createLinearGradient(0, y, 0, y + h)
      g.addColorStop(0, '#132a3e')
      g.addColorStop(0.4, '#0c1d2c')
      g.addColorStop(1, '#08131e')
      ctx.fillStyle = g
      ctx.fillRect(x, y, w, h)
    } else if (mood < 0.34) {
      // Cool broadcast control booth (teal-blue monitor glow inside dark glass)
      const g = ctx.createLinearGradient(0, y, 0, y + h)
      g.addColorStop(0, '#5ec4ce')
      g.addColorStop(0.28, '#2d7686')
      g.addColorStop(0.76, '#143846')
      g.addColorStop(1, '#0b1e29')
      ctx.fillStyle = g
      ctx.fillRect(x, y, w, h)
    } else {
      // Warm amber-gold lit stadium suite with ceiling sconces & shaded lower interior
      const g = ctx.createLinearGradient(0, y, 0, y + h)
      g.addColorStop(0, mood > 0.72 ? '#fff0bd' : '#ffdb8a')
      g.addColorStop(0.24, mood > 0.72 ? '#f5c063' : '#e09e48')
      g.addColorStop(0.68, '#7a4a24')
      g.addColorStop(1, '#261814')
      ctx.fillStyle = g
      ctx.fillRect(x, y, w, h)

      // Subtle overhead interior downlight cone inside glass
      const cone = ctx.createRadialGradient(x + w * 0.5, y + 6, 2, x + w * 0.5, y + 26, w * 0.6)
      cone.addColorStop(0, 'rgba(255, 250, 224, 0.52)')
      cone.addColorStop(1, 'rgba(255, 214, 130, 0)')
      ctx.fillStyle = cone
      ctx.fillRect(x, y, w, h)
    }

    // Diagonal glass reflection highlight & interior silhouette table/railing line
    ctx.fillStyle = 'rgba(180, 224, 255, 0.10)'
    ctx.beginPath()
    ctx.moveTo(x + w * 0.15, y)
    ctx.lineTo(x + w * 0.42, y)
    ctx.lineTo(x + w * 0.18, y + h)
    ctx.lineTo(x, y + h)
    ctx.closePath()
    ctx.fill()

    // Crisp dark architectural window mullions & lower suite railing
    ctx.fillStyle = '#091522'
    ctx.fillRect(x + w * 0.5 - 1.5, y, 3, h)
    ctx.fillRect(x, y + h * 0.74, w, 3.5)
    ctx.strokeStyle = '#1f374b'
    ctx.lineWidth = 1.5
    ctx.strokeRect(x, y, w, h)
  }

  return finishCanvasTexture(reg, canvas, 2, 1, true, 4)
}

const DEFAULT_BOARD: BoardState = {
  runs: 0,
  outs: 0,
  strikes: 0,
  deaths: 0,
  batter: 1,
}

function createScoreboardSurface(reg: ArtRegistry): ScoreboardSurface {
  const pair = makeCanvas(512, 256)
  if (!pair) {
    return { draw: () => {} }
  }
  const [canvas, ctx] = pair
  const texture = finishCanvasTexture(reg, canvas, 1, 1)

  const draw = (board: BoardState, standingMask = 0x3ff): void => {
    // Deep midnight-forest LED steel cabinet
    ctx.fillStyle = '#08151d'
    ctx.fillRect(0, 0, 512, 256)

    // Luminous antique-brass double architectural bezel
    ctx.strokeStyle = '#f2cc6c'
    ctx.lineWidth = 6
    ctx.strokeRect(8, 8, 496, 240)
    ctx.strokeStyle = '#3c6e68'
    ctx.lineWidth = 1.6
    ctx.strokeRect(15, 15, 482, 226)

    // Top marquee header bar with subtle warm interior wash
    const hdr = ctx.createLinearGradient(20, 20, 492, 62)
    hdr.addColorStop(0, '#0f2f2b')
    hdr.addColorStop(0.5, '#17443d')
    hdr.addColorStop(1, '#0f2f2b')
    ctx.fillStyle = hdr
    ctx.fillRect(20, 20, 472, 42)
    ctx.fillStyle = '#fff5d6'
    ctx.textAlign = 'left'
    ctx.font = 'bold 26px Georgia, serif'
    if (board.fanKills != null || board.fanBonus != null || board.weight != null) {
      ctx.font = 'bold 19px "Courier New", monospace'
      const load = board.weight == null ? '' : board.weight + ' LB   '
      const fans = board.fanKills == null ? '' : 'FANS ' + board.fanKills + '   '
      const bonus = board.fanBonus == null ? '' : '+' + board.fanBonus + ' BONUS'
      ctx.fillText(load + fans + bonus, 31, 47, 315)
    } else ctx.fillText('BASEBOWL PARK', 32, 50)

    // Top-right live batter counter
    const batterLabel = 'BATTER #' + String(Math.max(1, board.batter)).padStart(2, '0')
    ctx.textAlign = 'right'
    ctx.font = 'bold 17px "Courier New", monospace'
    ctx.fillStyle = '#ffe58a'
    ctx.fillText(batterLabel, 478, 47)

    // Left wing: live 10-pin rack status LED matrix
    ctx.fillStyle = '#050e14'
    ctx.fillRect(22, 68, 92, 118)
    ctx.strokeStyle = '#386360'
    ctx.lineWidth = 2
    ctx.strokeRect(22, 68, 92, 118)

    let pinIdx = 0
    for (let row = 0; row < 4; row++) {
      for (let j = 0; j <= row; j++) {
        const up = (standingMask & (1 << pinIdx)) !== 0
        const px = 68 + (j - row / 2) * 19
        const py = 160 - row * 21
        ctx.beginPath()
        ctx.arc(px, py, up ? 6.4 : 4.3, 0, Math.PI * 2)
        ctx.fillStyle = up ? '#fff9e6' : '#223340'
        ctx.fill()
        if (up) {
          ctx.strokeStyle = '#e62a38'
          ctx.lineWidth = 1.9
          ctx.stroke()
        }
        pinIdx++
      }
    }
    ctx.fillStyle = '#9ec6be'
    ctx.textAlign = 'center'
    ctx.font = 'bold 11px system-ui, sans-serif'
    ctx.fillText('PIN DECK', 68, 180)

    // Center illuminated broadcast marquee screen
    ctx.fillStyle = '#050f16'
    ctx.fillRect(122, 68, 276, 118)
    ctx.strokeStyle = '#4a7a74'
    ctx.lineWidth = 2
    ctx.strokeRect(122, 68, 276, 118)

    const headline = board.headline?.trim()
    if (headline) {
      const upper = headline.toUpperCase()
      const isNegative =
        upper.includes('OUT') ||
        upper.includes('KILLED BY PITCH') ||
        upper.includes('DEAD ON 1ST') ||
        upper.includes('DEAD') ||
        upper.includes('STRIKEOUT') ||
        upper.includes('WHIFF') ||
        upper.includes('FOUL')
      const isWin =
        upper.includes('HOME RUN') ||
        upper.includes('ALL TEN') ||
        upper.includes('SAFE') ||
        upper.includes('TURKEY') ||
        upper.includes('CLUTCH') ||
        upper.includes('CLEAN')

      ctx.fillStyle = isNegative ? '#a32028' : isWin ? '#177549' : '#1b4a5e'
      ctx.fillRect(126, 72, 268, 26)
      ctx.fillStyle = '#ffefba'
      ctx.textAlign = 'center'
      ctx.font = 'bold 13px system-ui, sans-serif'
      ctx.fillText('DEAD BALL LEAGUE  •  OFFICIAL CALL', 260, 90)

      ctx.save()
      const fontSize = upper.length > 14 ? 25 : upper.length > 10 ? 31 : 36
      ctx.font = `bold ${fontSize}px Impact, "Arial Narrow", sans-serif`
      const textCol = isWin ? '#8affbe' : isNegative ? '#ff9b87' : '#ffe675'
      ctx.shadowColor = textCol
      ctx.shadowBlur = 10
      ctx.fillStyle = textCol
      ctx.fillText(upper, 260, board.detail ? 142 : 150, 258)
      ctx.restore()

      if (board.detail) {
        ctx.font = 'bold 15px "Courier New", monospace'
        ctx.fillStyle = '#e2f4f8'
        ctx.fillText(board.detail.toUpperCase(), 260, 173, 258)
      }
    } else {
      ctx.fillStyle = '#a3222a'
      ctx.fillRect(126, 72, 268, 26)
      ctx.fillStyle = '#ffefba'
      ctx.textAlign = 'center'
      ctx.font = 'bold 13px system-ui, sans-serif'
      ctx.fillText('DEAD BALL LEAGUE  •  NIGHT GAME', 260, 90)

      ctx.save()
      ctx.shadowColor = 'rgba(255, 224, 118, 0.45)'
      ctx.shadowBlur = 8
      ctx.font = 'bold 20px "Courier New", monospace'
      ctx.fillStyle = '#ffe06e'
      ctx.fillText('EARLY • 3B', 260, 124)
      ctx.fillStyle = '#8ef5c4'
      ctx.fillText('CENTER • 2B', 260, 150)
      ctx.fillStyle = '#ff9c6e'
      ctx.fillText('LATE • 1B', 260, 175)
      ctx.restore()
    }

    // Right wing: Luminous Jumbo RUNS LED panel
    ctx.fillStyle = '#050e14'
    ctx.fillRect(406, 68, 84, 118)
    ctx.strokeStyle = '#f2cc6c'
    ctx.lineWidth = 2
    ctx.strokeRect(406, 68, 84, 118)
    ctx.fillStyle = '#ffd54a'
    ctx.fillRect(406, 68, 84, 28)
    ctx.fillStyle = '#091820'
    ctx.textAlign = 'center'
    ctx.font = 'bold 16px system-ui, sans-serif'
    ctx.fillText('RUNS', 448, 88)
    ctx.save()
    ctx.shadowColor = 'rgba(255, 234, 154, 0.6)'
    ctx.shadowBlur = 12
    ctx.fillStyle = '#fffce6'
    ctx.font = 'bold 58px Impact, "Arial Narrow", sans-serif'
    ctx.fillText(String(board.runs), 448, 163, 76)
    ctx.restore()

    // Bottom live status strip: OUTS | STRIKES | DEAD
    ctx.fillStyle = '#0e222b'
    ctx.fillRect(22, 194, 468, 42)
    ctx.strokeStyle = '#335d60'
    ctx.lineWidth = 1.5
    ctx.strokeRect(22, 194, 468, 42)

    const drawDots = (label: string, count: number, startX: number, litColor: string) => {
      ctx.textAlign = 'left'
      ctx.fillStyle = '#d4eaeb'
      ctx.font = 'bold 16px system-ui, sans-serif'
      ctx.fillText(label, startX, 221)
      const dotBase = startX + (label.length > 4 ? 76 : 54)
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.arc(dotBase + i * 24, 215, 7.6, 0, Math.PI * 2)
        ctx.fillStyle = i < count ? litColor : '#243a46'
        ctx.fill()
      }
    }
    drawDots('OUTS', board.outs, 34, '#ff5242')
    drawDots('STRIKES', board.strikes, 184, '#ffe04d')

    ctx.textAlign = 'right'
    ctx.font = 'bold 17px "Courier New", monospace'
    ctx.fillStyle = board.deaths > 0 ? '#ff8b78' : '#c0dada'
    ctx.fillText(`DEAD ${board.deaths}/9`, 476, 221)

    // Subtle LED matrix scanline micro-texture across board face
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)'
    for (let y = 20; y < 238; y += 4) ctx.fillRect(20, y, 472, 1)

    texture.needsUpdate = true
  }

  draw(DEFAULT_BOARD, 0x3ff)
  return { texture, draw }
}

/**
 * Linear HDR night-stadium radiance panorama prefiltered by Three.js for all glossy surfaces
 * (oiled maple, bowling balls, pins, chrome gutters, enamel hoods, batter helmets).
 * Cool inky night sky + dark forest ground + blazing warm-white floodlight banks + centerfield scoreboard glow.
 */
function stadiumSky(reg: ArtRegistry) {
  const w = 512,
    h = w / 2
  const pixels = new Uint16Array(w * h * 4)
  const color = new T.Color()
  const horizon = new T.Color(0x163854)
  const zenith = new T.Color(0x030a18)
  const ground = new T.Color(0x0b1f1a)
  const half = T.DataUtils.toHalfFloat

  // Outfield (-Z -> az = -PI/2) & side-infield stadium floodlight banks in equirectangular (az, el) space
  const banks: [number, number, number, number, number][] = [
    // [az, el, halfW, halfH, intensity]
    [-Math.PI * 0.5 - 0.3, 0.36, 0.085, 0.038, 24],
    [-Math.PI * 0.5 + 0.3, 0.36, 0.085, 0.038, 24],
    [-Math.PI * 0.5 - 0.76, 0.35, 0.085, 0.038, 22],
    [-Math.PI * 0.5 + 0.76, 0.35, 0.085, 0.038, 22],
    [-0.4, 0.38, 0.075, 0.035, 17],
    [-2.74, 0.38, 0.075, 0.035, 17],
    [1.12, 0.34, 0.075, 0.034, 14],
    [2.02, 0.34, 0.075, 0.034, 14],
  ]

  for (let j = 0; j < h; j++) {
    const el = Math.PI * ((j + 0.5) / h - 0.5)
    for (let i = 0; i < w; i++) {
      const az = Math.PI * 2 * ((i + 0.5) / w - 0.5)
      if (el < 0.08) {
        // Dark deep-forest turf & cool shadowed stands bounce
        const bowl = el < 0 ? 0.55 : 0.48 + 0.22 * Math.sin(az * 42)
        color.copy(ground).multiplyScalar(bowl)
      } else {
        color.copy(horizon).lerp(zenith, 1 - Math.exp(-3.4 * (el - 0.08)))
      }

      let lr = color.r
      let lg = color.g
      let lb = color.b

      // Stadium floodlight arrays (intense warm-white halide cores + soft misty halos)
      for (let b = 0; b < banks.length; b++) {
        const [baz, bel, bw, bh, power] = banks[b]
        let daz = az - baz
        if (daz > Math.PI) daz -= Math.PI * 2
        else if (daz < -Math.PI) daz += Math.PI * 2
        const del = el - bel
        const r2 = daz * daz + del * del
        // Soft atmospheric corona around each bank
        const halo = 1.65 * Math.exp(-r2 * 18)
        lr += halo * 1.0
        lg += halo * 0.94
        lb += halo * 0.88
        // Crisp halide multi-bulb core
        if (Math.abs(daz) < bw && Math.abs(del) < bh) {
          const grid = i % 2 === 0 && j % 2 === 0 ? 1.0 : 0.45
          const core = power * grid
          lr += core * 1.06
          lg += core * 0.98
          lb += core * 0.86
        }
      }

      // Subtle luminous centerfield scoreboard (-Z -> az = -PI/2) & stadium ribbon bounce
      let ds = az + Math.PI * 0.5
      if (ds > Math.PI) ds -= Math.PI * 2
      else if (ds < -Math.PI) ds += Math.PI * 2
      const sb = Math.exp(-(ds * ds * 24 + (el - 0.19) * (el - 0.19) * 140)) * 2.8
      lr += sb * 0.92
      lg += sb * 0.98
      lb += sb * 0.78

      const k = (j * w + i) * 4
      pixels[k] = half(lr)
      pixels[k + 1] = half(lg)
      pixels[k + 2] = half(lb)
      pixels[k + 3] = half(1)
    }
  }
  const sky = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.HalfFloatType)
  sky.mapping = T.EquirectangularReflectionMapping
  sky.minFilter = sky.magFilter = T.LinearFilter
  sky.needsUpdate = true
  return reg.tex(sky)
}

export function createParkTextures(reg: ArtRegistry, low: boolean): ParkTextures {
  const shadow = createContactShadowTexture(reg, low ? 32 : 64)
  const scoreboardSurface = createScoreboardSurface(reg)
  return {
    shadow,
    falloff: createContactShadowTexture(reg, 64, true),
    glow: createSoftGlowTexture(reg, low ? 64 : 128),
    oil: low ? undefined : createOil(reg),
    trim: low ? undefined : createGoldMask(reg),
    turf: createTurfTexture(reg, low),
    clay: createClayTexture(reg, low),
    maple: createMapleLaneTexture(reg, true, low),
    lane: createMapleLaneTexture(reg, false, low),
    timing: platePaint(reg),
    bands: platePaint(reg, false),
    tabs: plateTabs(reg),
    plainTabs: plateTabs(reg, true),
    flyer: createMarbledBallTexture(reg, 8, low),
    anvil: createMarbledBallTexture(reg, 16, low),
    pin: createPinTexture(reg),
    ball: createMarbledBallTexture(reg, 12, low),
    wall: createWallTexture(reg, low),
    ribbon: createRibbonTexture(reg),
    windows: createSuiteWindowsTexture(reg),
    scoreboard: scoreboardSurface.texture,
    scoreboardSurface,
    sunset: createNightSky(reg, low),
    canopy: createCanopy(reg),
    sky: low ? undefined : stadiumSky(reg),
  }
}
