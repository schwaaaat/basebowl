import * as T from 'three'
import type { BallWeight } from '../src/contracts'
import type { ArtRegistry } from './textures'

/**
 * Procedural spherical marbled-resin bowling ball textures with 3D-exact curved red baseball stitches:
 * - 8 lb  : Ivory / Gold luminous pearl marbled resin
 * - 12 lb : Emerald Storm deep forest-jade marbled resin with gold lightning veins
 * - 16 lb : Obsidian / Red volcanic marbled resin with sharp crimson magma veins
 *
 * The baseball figure-8 seam is oriented so its wide open cheek frames the 3 finger sockets
 * near (0, 0.41, 0.91), keeping curved red stitches crisp and unobstructed from every roll angle.
 */

const GRID = 32
const MASK = GRID - 1

function buildNoiseVolume(seed: number): Float32Array {
  const vol = new Float32Array(GRID * GRID * GRID)
  let s = seed >>> 0
  for (let i = 0; i < vol.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    vol[i] = (s >>> 8) / 16777216
  }
  return vol
}

const NOISE_VOL = buildNoiseVolume(51791)

function sampleNoise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const fx = x - xi
  const fy = y - yi
  const fz = z - zi
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const uz = fz * fz * (3 - 2 * fz)

  const x0 = xi & MASK
  const y0 = yi & MASK
  const z0 = zi & MASK
  const x1 = (x0 + 1) & MASK
  const y1 = (y0 + 1) & MASK
  const z1 = (z0 + 1) & MASK

  const y0s = y0 << 5
  const y1s = y1 << 5
  const z0s = z0 << 10
  const z1s = z1 << 10

  const c000 = NOISE_VOL[z0s + y0s + x0]
  const c100 = NOISE_VOL[z0s + y0s + x1]
  const c010 = NOISE_VOL[z0s + y1s + x0]
  const c110 = NOISE_VOL[z0s + y1s + x1]
  const c001 = NOISE_VOL[z1s + y0s + x0]
  const c101 = NOISE_VOL[z1s + y0s + x1]
  const c011 = NOISE_VOL[z1s + y1s + x0]
  const c111 = NOISE_VOL[z1s + y1s + x1]

  const x00 = c000 + (c100 - c000) * ux
  const x10 = c010 + (c110 - c010) * ux
  const x01 = c001 + (c101 - c001) * ux
  const x11 = c011 + (c111 - c011) * ux
  const y0v = x00 + (x10 - x00) * uy
  const y1v = x01 + (x11 - x01) * uy
  return y0v + (y1v - y0v) * uz
}

function fbm3(x: number, y: number, z: number, octaves: number): number {
  let n = 0
  let amp = 0.56
  let qx = x
  let qy = y
  let qz = z
  for (let o = 0; o < octaves; o++) {
    n += sampleNoise3(qx, qy, qz) * amp
    const nx = qz * 2.08 + 3.7
    const ny = qx * 2.08 + 7.1
    const nz = qy * 2.08 + 11.3
    qx = nx
    qy = ny
    qz = nz
    amp *= 0.45
  }
  return n
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : v | 0
}

type StitchField = {
  w: number
  h: number
  across: Float32Array
  phase: Float32Array
}

const stitchCache = new Map<string, StitchField>()

function getStitchField(w: number, h: number): StitchField {
  const key = `${w}x${h}`
  const cached = stitchCache.get(key)
  if (cached) return cached

  const count = w * h
  const across = new Float32Array(count)
  const phase = new Float32Array(count)
  across.fill(10)

  const e1Len = Math.hypot(0.41, 0.91)
  const e1y = 0.41 / e1Len
  const e1z = 0.91 / e1Len

  const samples = 896
  const tau = Math.PI * 2
  const px = new Float32Array(samples + 1)
  const py = new Float32Array(samples + 1)
  const pz = new Float32Array(samples + 1)
  const arc = new Float32Array(samples + 1)
  const rt34 = Math.sqrt(0.75)

  for (let i = 0; i <= samples; i++) {
    const t = (tau * i) / samples
    const sx = 0.75 * Math.cos(t) + 0.25 * Math.cos(3 * t)
    const sy = 0.75 * Math.sin(t) - 0.25 * Math.sin(3 * t)
    const sz = rt34 * Math.sin(2 * t)
    const c1 = (sx - sy) * Math.SQRT1_2
    const c2 = (sx + sy) * Math.SQRT1_2
    const c3 = sz
    px[i] = c2
    py[i] = c1 * e1y + c3 * e1z
    pz[i] = c1 * e1z - c3 * e1y
    if (i > 0) {
      arc[i] = arc[i - 1] + Math.hypot(px[i] - px[i - 1], py[i] - py[i - 1], pz[i] - pz[i - 1])
    }
  }

  const totalArc = arc[samples]
  const stitchCount = 64
  const phasePerUnit = stitchCount / totalArc
  const halfBand = 0.105
  const lateralSteps = 30

  const cosPhi = new Float32Array(w)
  const sinPhi = new Float32Array(w)
  for (let i = 0; i < w; i++) {
    const phi = ((i + 0.5) / w) * tau
    cosPhi[i] = Math.cos(phi)
    sinPhi[i] = Math.sin(phi)
  }
  const cosTheta = new Float32Array(h)
  const sinTheta = new Float32Array(h)
  for (let j = 0; j < h; j++) {
    const theta = ((j + 0.5) / h) * Math.PI
    cosTheta[j] = Math.cos(theta)
    sinTheta[j] = Math.sin(theta)
  }

  for (let s = 0; s < samples; s++) {
    const x0 = px[s]
    const y0 = py[s]
    const z0 = pz[s]
    const segLen = arc[s + 1] - arc[s]
    if (segLen < 1e-6) continue
    const invL = 1 / segLen
    const tx = (px[s + 1] - x0) * invL
    const ty = (py[s + 1] - y0) * invL
    const tz = (pz[s + 1] - z0) * invL
    const bx = y0 * tz - z0 * ty
    const by = z0 * tx - x0 * tz
    const bz = x0 * ty - y0 * tx

    const basePhase = arc[s] * phasePerUnit
    const segHalf = segLen * 1.45

    for (let ls = 0; ls <= lateralSteps; ls++) {
      const d = ((ls / lateralSteps) * 2 - 1) * halfBand
      let qx = x0 + d * bx
      let qy = y0 + d * by
      let qz = z0 + d * bz
      const ql = 1 / Math.hypot(qx, qy, qz)
      qx *= ql
      qy *= ql
      qz *= ql

      const theta = Math.acos(Math.max(-1, Math.min(1, qy)))
      let phi = Math.atan2(qz, -qx)
      if (phi < 0) phi += tau
      const cx = Math.floor((phi / tau) * w)
      const cy = Math.max(0, Math.min(h - 1, Math.floor((theta / Math.PI) * h)))

      const sT = Math.max(0.15, Math.sin(theta))
      const rx = Math.min(7, Math.max(1, Math.ceil(1.2 / sT)))

      for (let dy = -1; dy <= 1; dy++) {
        const iy = cy + dy
        if (iy < 0 || iy >= h) continue
        const st = sinTheta[iy]
        const ct = cosTheta[iy]
        const rowOff = iy * w
        for (let dx = -rx; dx <= rx; dx++) {
          let ix = cx + dx
          if (ix < 0) ix += w
          else if (ix >= w) ix -= w

          const nx = -cosPhi[ix] * st
          const ny = ct
          const nz = sinPhi[ix] * st
          const vx = nx - x0
          const vy = ny - y0
          const vz = nz - z0

          const along = vx * tx + vy * ty + vz * tz
          if (along < -segHalf || along > segLen + segHalf) continue
          const acc = vx * bx + vy * by + vz * bz
          const absAcc = Math.abs(acc)
          const idx = rowOff + ix
          if (absAcc < Math.abs(across[idx])) {
            across[idx] = acc
            phase[idx] = basePhase + along * phasePerUnit
          }
        }
      }
    }
  }

  const field: StitchField = { w, h, across, phase }
  stitchCache.set(key, field)
  return field
}

export function createMarbledBallTexture(
  reg: ArtRegistry,
  weight: BallWeight,
  low: boolean,
): T.CanvasTexture | undefined {
  if (typeof document === 'undefined') return undefined
  // Crisp 512x256 on desktop (~5x faster startup than 768x384, full texel density on 39cm ball), 384x192 on low
  const w = low ? 384 : 512
  const h = low ? 192 : 256
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return undefined

  const img = ctx.createImageData(w, h)
  const data = img.data
  const oct = low ? 2 : 3
  const stitch = getStitchField(w, h)
  const tau = Math.PI * 2

  const offX = weight === 8 ? 1.4 : weight === 16 ? 7.8 : 4.2
  const offY = weight === 8 ? 5.1 : weight === 16 ? 2.6 : 9.3
  const offZ = weight === 8 ? 8.3 : weight === 16 ? 6.1 : 1.7

  const cosPhi = new Float32Array(w)
  const sinPhi = new Float32Array(w)
  for (let i = 0; i < w; i++) {
    const phi = ((i + 0.5) / w) * tau
    cosPhi[i] = Math.cos(phi)
    sinPhi[i] = Math.sin(phi)
  }

  for (let j = 0; j < h; j++) {
    const theta = ((j + 0.5) / h) * Math.PI
    const st = Math.sin(theta)
    const ct = Math.cos(theta)
    const rowOff = j * w

    for (let i = 0; i < w; i++) {
      const x = -cosPhi[i] * st
      const y = ct
      const z = sinPhi[i] * st

      // Fast double domain-warped 3D marbled resin
      const qx = x * 2.55 + offX
      const qy = y * 2.55 + offY
      const qz = z * 2.55 + offZ

      const wx = sampleNoise3(qx, qy, qz)
      const wy = sampleNoise3(qy + 5.2, qz + 1.3, qx + 8.7)
      const wz = sampleNoise3(qz + 9.4, qx + 4.1, qy + 2.8)

      const f = fbm3(qx * 1.15 + wx * 3.1, qy * 1.15 + wy * 3.1, qz * 1.15 + wz * 3.1, oct)
      const s = fbm3(qx * 1.55 + f * 3.2 + wx * 2.2, qy * 1.55 + f * 3.2 + wy * 2.2, qz * 1.55 + f * 3.2 + wz * 2.2, oct)

      const layer = 0.5 + 0.5 * Math.sin(22 * f + 10.5 * s + y * 2.2)
      const pearl = smoothstep(0.22, 0.78, s + 0.22 * (layer - 0.5))
      const veinSharp = Math.pow(layer, 15) * smoothstep(0.42, 0.72, f)
      const ribbon = smoothstep(0.54, 0.88, Math.sin(10.5 * f + 6.5 * s) * 0.5 + 0.5)

      const hsh = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
      const spark = Math.pow(hsh - Math.floor(hsh), 18)

      let r = 0
      let g = 0
      let b = 0

      if (weight === 8) {
        // 8 lb: Silky luminous Ivory / Gold pearl marbled resin (bright, fast silhouette!)
        const cream = smoothstep(0.16, 0.84, f * 0.62 + s * 0.38)
        r = 230 + 24 * cream + 8 * pearl
        g = 212 + 30 * cream + 8 * pearl
        b = 178 + 42 * cream + 10 * pearl

        // Flowing translucent champagne-gold silk ribbons
        const goldWave = Math.sin(14 * f + 8 * s + x * 1.8) * 0.5 + 0.5
        const silkGold = smoothstep(0.56, 0.90, goldWave) * 0.58
        r = r * (1 - silkGold) + 232 * silkGold
        g = g * (1 - silkGold) + 174 * silkGold
        b = b * (1 - silkGold) + 64 * silkGold

        // Sharp gleaming burnished-gold resin veins + fine pearl mica
        const fineGold = Math.min(1, veinSharp * 1.45 + Math.pow(goldWave, 9) * 0.35)
        r = r * (1 - fineGold) + 206 * fineGold + spark * 44
        g = g * (1 - fineGold) + 138 * fineGold + spark * 36
        b = b * (1 - fineGold) + 24 * fineGold + spark * 20
      } else if (weight === 16) {
        // 16 lb: Deep Obsidian / Red marbled resin — dominant glossy obsidian-onyx cut by sharp crimson magma veins!
        const obsidian = pearl * pearl
        r = 16 + 24 * obsidian
        g = 15 + 22 * obsidian
        b = 22 + 30 * obsidian

        // Swirling smoky charcoal-ruby mid-currents (keeps obsidian dominant ~65% while showing organic flow)
        const swirl = smoothstep(0.56, 0.90, ribbon) * smoothstep(0.36, 0.72, f)
        r += 96 * swirl
        g += 10 * swirl
        b += 16 * swirl

        // Dramatic molten crimson-scarlet marbled veins + thin glowing ruby-ember filaments
        const vein = Math.min(1, veinSharp * 2.1 + Math.pow(swirl, 2.4) * 0.88)
        r = r * (1 - vein * 0.86) + 238 * vein + spark * 26
        g = g * (1 - vein * 0.86) + 32 * vein + spark * 14
        b = b * (1 - vein * 0.86) + 28 * vein + spark * 12

        // Fine hot-ember core inside only the sharpest veins
        const ember = Math.pow(veinSharp, 1.6) * 0.65
        r += 55 * ember
        g += 68 * ember
        b += 18 * ember
      } else {
        // 12 lb: Emerald Storm marbled resin (deep forest-teal currents + vivid emerald + gold lightning veins)
        const p2 = pearl * pearl
        r = 7 + 28 * p2 + 32 * Math.pow(pearl, 4)
        g = 34 + 128 * p2 + 68 * Math.pow(pearl, 4)
        b = 34 + 104 * p2 + 54 * Math.pow(pearl, 4)

        const storm = smoothstep(0.48, 0.88, ribbon) * 0.45
        r += 24 * storm
        g += 74 * storm
        b += 62 * storm

        const goldVein = Math.min(1, veinSharp * 1.6)
        r += 242 * goldVein + spark * 45
        g += 188 * goldVein + spark * 52
        b += 80 * goldVein + spark * 44
      }

      // Overlay exact 3D curved red baseball stitches along the figure-8 geodesic seam
      const idx = rowOff + i
      const acc = stitch.across[idx]
      const absD = Math.abs(acc)
      if (absD < 0.096) {
        const ph = stitch.phase[idx]

        // Recessed shadow seam channel (extra dark buffer on 16 lb so crimson stitches always pop over red veins!)
        const seamDark = weight === 16 ? 0.24 : 0.40
        const seamSpan = weight === 16 ? 0.072 : 0.024
        const crease = seamDark + (1 - seamDark) * smoothstep(0.0, seamSpan, absD)
        r *= crease
        g *= crease
        b *= crease

        const shifted = ph - absD * 6.4
        const frac = shifted - Math.floor(shifted) - 0.5
        const alongD = Math.abs(frac) * 0.094 - 0.0175
        const acrossD = absD - 0.068
        const stD = Math.max(alongD, acrossD)

        const holeHalo = (weight === 16 ? 0.28 : 0.50) + (weight === 16 ? 0.72 : 0.50) * smoothstep(-0.002, 0.018, stD)
        r *= holeHalo
        g *= holeHalo
        b *= holeHalo

        const thread = 1 - smoothstep(-0.004, 0.0045, stD)
        if (thread > 0.001) {
          const spine = Math.max(0, 1 - Math.abs(frac) / 0.19)
          const twist = 0.88 + 0.12 * Math.sin(absD * 220 + frac * 18)
          const tr = (weight === 16 ? 252 : weight === 8 ? 204 : 230) * twist + spine * (weight === 16 ? 38 : 26)
          const tg = (weight === 16 ? 46 : weight === 8 ? 20 : 28) * twist + spine * (weight === 16 ? 56 : 26)
          const tb = (weight === 16 ? 48 : weight === 8 ? 28 : 34) * twist + spine * (weight === 16 ? 46 : 22)
          r = r * (1 - thread) + tr * thread
          g = g * (1 - thread) + tg * thread
          b = b * (1 - thread) + tb * thread
        }
      }

      const k = idx * 4
      data[k] = clampByte(r)
      data[k + 1] = clampByte(g)
      data[k + 2] = clampByte(b)
      data[k + 3] = 255
    }
  }

  ctx.putImageData(img, 0, 0)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = low ? 2 : 6
  tex.needsUpdate = true
  return reg.tex(tex)
}
