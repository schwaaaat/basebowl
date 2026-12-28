import * as T from 'three'
import type { BoardState } from '../src/contracts'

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
  shadow: T.Texture
  turf?: T.Texture
  clay?: T.Texture
  maple?: T.Texture
  pin?: T.Texture
  ball?: T.Texture
  wall?: T.Texture
  scoreboard?: T.Texture
  scoreboardSurface?: ScoreboardSurface
  sky?: T.Texture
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
): T.CanvasTexture {
  const tex = new T.CanvasTexture(canvas)
  if (srgb) tex.colorSpace = T.SRGBColorSpace
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = T.RepeatWrapping
    tex.wrapT = T.RepeatWrapping
    tex.repeat.set(repeatX, repeatY)
  }
  tex.anisotropy = 4
  tex.needsUpdate = true
  return reg.tex(tex)
}

/** Smooth radial contact-shadow alpha map using DataTexture so it works in browser and headless Node. */
function createContactShadowTexture(reg: ArtRegistry, size = 64): T.DataTexture {
  const data = new Uint8Array(size * size * 4)
  const half = (size - 1) * 0.5
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half
      const dy = (y - half) / half
      const r2 = dx * dx + dy * dy
      // Soft grounded umbra core + smooth penumbra falloff reaching 0 at r = 1
      const falloff = r2 >= 1 ? 0 : Math.pow(1 - r2, 1.9)
      const alpha = Math.round(Math.min(1, falloff * 0.88) * 255)
      const i = (y * size + x) * 4
      data[i] = 10
      data[i + 1] = 18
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

function createTurfTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(512, 512)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  // Sunlit emerald mowed ballpark stripes (alternating 64px bands)
  const bands = 8
  const bw = canvas.width / bands
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2b8648' : '#349852'
    ctx.fillRect(i * bw, 0, bw, canvas.height)
  }
  // Subtle perpendicular cross-mow sheen
  ctx.fillStyle = 'rgba(255, 255, 220, 0.045)'
  for (let i = 0; i < bands; i += 2) {
    ctx.fillRect(0, i * bw, canvas.width, bw)
  }
  // Fine deterministic grass-blade speckle
  let seed = 1337
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  for (let i = 0; i < 4200; i++) {
    const x = rand() * canvas.width
    const y = rand() * canvas.height
    ctx.fillStyle = rand() > 0.5 ? 'rgba(220,255,190,0.09)' : 'rgba(12,56,28,0.11)'
    ctx.fillRect(x, y, 2, 5)
  }
  return finishCanvasTexture(reg, canvas, 10, 10)
}

function createClayTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(256, 256)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  ctx.fillStyle = '#c88c56'
  ctx.fillRect(0, 0, 256, 256)

  // Raked infield groom lines
  ctx.strokeStyle = 'rgba(148, 92, 46, 0.18)'
  ctx.lineWidth = 2
  for (let y = 4; y < 256; y += 8) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(256, y)
    ctx.stroke()
  }

  let seed = 4201
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  for (let i = 0; i < 2400; i++) {
    const x = rand() * 256
    const y = rand() * 256
    ctx.fillStyle = rand() > 0.45 ? 'rgba(245,212,170,0.14)' : 'rgba(110,64,30,0.15)'
    ctx.fillRect(x, y, 2, 2)
  }
  return finishCanvasTexture(reg, canvas, 6, 6)
}

function createMapleLaneTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(256, 512)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  // 39 classic maple bowling alley boards across width
  const boards = 24
  const bw = canvas.width / boards
  let seed = 7919
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

  for (let i = 0; i < boards; i++) {
    const tone = Math.floor((rand() - 0.5) * 20)
    const r = Math.min(255, Math.max(0, 224 + tone))
    const g = Math.min(255, Math.max(0, 178 + Math.round(tone * 0.85)))
    const b = Math.min(255, Math.max(0, 114 + Math.round(tone * 0.65)))
    ctx.fillStyle = `rgb(${r},${g},${b})`
    ctx.fillRect(i * bw, 0, bw + 0.5, canvas.height)

    // Board splice joints
    ctx.fillStyle = 'rgba(120, 74, 30, 0.22)'
    ctx.fillRect(i * bw, 0, 1, canvas.height)
    const spliceY = rand() * canvas.height
    ctx.fillRect(i * bw, spliceY, bw, 1.5)
  }

  // Subtle longitudinal wood grain & glossy oil-pattern sheen down center
  const sheen = ctx.createLinearGradient(0, 0, canvas.width, 0)
  sheen.addColorStop(0, 'rgba(90, 50, 15, 0.14)')
  sheen.addColorStop(0.25, 'rgba(255, 246, 220, 0.14)')
  sheen.addColorStop(0.5, 'rgba(255, 252, 238, 0.22)')
  sheen.addColorStop(0.75, 'rgba(255, 246, 220, 0.14)')
  sheen.addColorStop(1, 'rgba(90, 50, 15, 0.14)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Classic walnut bowling arrows (7-arrow V pattern pointing toward pins / home)
  ctx.fillStyle = '#3a2210'
  const cx = canvas.width * 0.5
  for (let k = -3; k <= 3; k++) {
    const ax = cx + k * 28
    const ay = 348 + Math.abs(k) * 14
    ctx.beginPath()
    ctx.moveTo(ax, ay - 22)
    ctx.lineTo(ax - 5.5, ay + 6)
    ctx.lineTo(ax + 5.5, ay + 6)
    ctx.closePath()
    ctx.fill()
  }

  // Range-finder dots closer to release
  for (let k = -2; k <= 2; k++) {
    ctx.beginPath()
    ctx.arc(cx + k * 34, 444, 3.6, 0, Math.PI * 2)
    ctx.fill()
  }

  return finishCanvasTexture(reg, canvas, 1, 1)
}

function createPinTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(256, 256)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  // Gleaming maple-ivory pin lacquer (vertical UV v=0 is bottom, canvas y=256 is bottom!)
  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.28, '#fcf9f0')
  grad.addColorStop(0.72, '#f5eedc')
  grad.addColorStop(1, '#dfd5be')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)

  // Subtle scuff/base ring near bottom
  ctx.fillStyle = 'rgba(120, 96, 68, 0.18)'
  ctx.fillRect(0, 240, 256, 16)

  // Iconic twin crimson neck stripes (UV v = 0.65..0.77 -> canvas y = (1 - v) * 256)
  // Narrow neck sits at y = +0.20..+0.34 => v = (y + 0.56) / 1.12 = 0.678..0.803
  // Canvas y for v = 0.68..0.72 => y = 72..82, and v = 0.745..0.775 => y = 57..65
  ctx.fillStyle = '#cf1f2d'
  ctx.fillRect(0, 56, 256, 10)
  ctx.fillRect(0, 74, 256, 13)

  // Thin gold hairline accent on upper stripe
  ctx.fillStyle = '#eab64a'
  ctx.fillRect(0, 66, 256, 2.5)

  // Tiny authentic league crest on the belly (front & back so visible from all sides)
  ctx.fillStyle = '#1f2b3a'
  ctx.font = 'bold 18px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText('DBL', 64, 176)
  ctx.fillText('DBL', 192, 176)

  return finishCanvasTexture(reg, canvas, 1, 1)
}

function createBallTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(256, 128)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  // Deep glossy crimson-obsidian swirl so the ball pops against both maple and emerald turf
  const bg = ctx.createLinearGradient(0, 0, 256, 128)
  bg.addColorStop(0, '#141926')
  bg.addColorStop(0.35, '#26142e')
  bg.addColorStop(0.7, '#1a243b')
  bg.addColorStop(1, '#141926')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 256, 128)

  // High-contrast gold-amber spin-tracking bands (makes roll speed & spin instantly legible)
  ctx.strokeStyle = '#ff9e2c'
  ctx.lineWidth = 7
  ctx.beginPath()
  ctx.moveTo(0, 64)
  ctx.bezierCurveTo(64, 34, 192, 94, 256, 64)
  ctx.stroke()

  ctx.strokeStyle = '#ffdf7a'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, 64)
  ctx.bezierCurveTo(64, 34, 192, 94, 256, 64)
  ctx.stroke()

  // Three authentic bowling finger holes
  const holes: [number, number, number][] = [
    [120, 32, 6.5],
    [138, 32, 6.5],
    [129, 52, 8],
  ]
  for (const [hx, hy, hr] of holes) {
    ctx.fillStyle = '#06070c'
    ctx.beginPath()
    ctx.arc(hx, hy, hr, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 224, 160, 0.35)'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }

  return finishCanvasTexture(reg, canvas, 1, 1)
}

function createWallTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(1024, 128)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  // Classic ballpark padded green outfield wall
  ctx.fillStyle = '#174c36'
  ctx.fillRect(0, 0, 1024, 128)

  // Vertical padding panel seams
  ctx.fillStyle = 'rgba(8, 28, 19, 0.42)'
  for (let x = 0; x < 1024; x += 64) {
    ctx.fillRect(x, 0, 3, 128)
  }
  // Subtle lower scuff band
  ctx.fillStyle = 'rgba(180, 125, 74, 0.16)'
  ctx.fillRect(0, 108, 1024, 20)

  // High-visibility yellow homerun rail stripe along the top edge
  ctx.fillStyle = '#f4c83c'
  ctx.fillRect(0, 0, 1024, 14)
  ctx.fillStyle = '#b98916'
  ctx.fillRect(0, 14, 1024, 3)

  // Crisp vintage ballpark outfield sign panels (deadpan league humor, zero external assets)
  const panels: { x: number; w: number; bg: string; fg: string; title: string; sub: string }[] = [
    { x: 40, w: 170, bg: '#10293d', fg: '#f8eed6', title: '37M', sub: 'FOUL GUTTERS = STRIKE' },
    { x: 256, w: 204, bg: '#7f1d24', fg: '#fcf3dd', title: 'CLEAN SWEEP', sub: 'ALL TEN SECURE THE BASE' },
    { x: 512, w: 204, bg: '#113328', fg: '#f6d159', title: 'DEAD BALL LEAGUE', sub: 'EST. REGULATION 37M' },
    { x: 768, w: 210, bg: '#1d2d44', fg: '#f8eed6', title: '37M', sub: 'KEEP YOUR HEAD UP' },
  ]
  for (const p of panels) {
    ctx.fillStyle = p.bg
    ctx.fillRect(p.x, 28, p.w, 72)
    ctx.strokeStyle = '#e7d5a8'
    ctx.lineWidth = 2.5
    ctx.strokeRect(p.x + 2, 30, p.w - 4, 68)

    ctx.fillStyle = p.fg
    ctx.textAlign = 'center'
    ctx.font = 'bold 24px Impact, "Arial Narrow", sans-serif'
    ctx.fillText(p.title, p.x + p.w / 2, 62)
    ctx.font = 'bold 11px system-ui, sans-serif'
    ctx.fillStyle = '#e7d5a8'
    ctx.fillText(p.sub, p.x + p.w / 2, 84)
  }

  return finishCanvasTexture(reg, canvas, 1, 1)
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
    // Deep ballpark forest-navy steel housing
    ctx.fillStyle = '#102027'
    ctx.fillRect(0, 0, 512, 256)

    // Vintage brass-gold double architectural bezel
    ctx.strokeStyle = '#e5c167'
    ctx.lineWidth = 6
    ctx.strokeRect(8, 8, 496, 240)
    ctx.strokeStyle = '#3b5957'
    ctx.lineWidth = 1.5
    ctx.strokeRect(15, 15, 482, 226)

    // Top marquee header bar
    ctx.fillStyle = '#1a3833'
    ctx.fillRect(20, 20, 472, 42)
    ctx.fillStyle = '#f8efd4'
    ctx.textAlign = 'left'
    ctx.font = 'bold 26px Georgia, serif'
    ctx.fillText('BASEBOWL PARK', 32, 50)

    // Top-right live batter & dead counters
    const batterLabel = 'BATTER #' + String(Math.max(1, board.batter)).padStart(2, '0')
    ctx.textAlign = 'right'
    ctx.font = 'bold 17px "Courier New", monospace'
    ctx.fillStyle = '#ffe184'
    ctx.fillText(batterLabel, 478, 47)

    // Left wing: live 10-pin rack status graphic (row 0 headpin at bottom, row 3 back row at top)
    ctx.fillStyle = '#0b161c'
    ctx.fillRect(22, 68, 92, 118)
    ctx.strokeStyle = '#3c5b58'
    ctx.lineWidth = 2
    ctx.strokeRect(22, 68, 92, 118)

    let pinIdx = 0
    for (let row = 0; row < 4; row++) {
      for (let j = 0; j <= row; j++) {
        const up = (standingMask & (1 << pinIdx)) !== 0
        const px = 68 + (j - row / 2) * 19
        const py = 160 - row * 21
        ctx.beginPath()
        ctx.arc(px, py, up ? 6.2 : 4.4, 0, Math.PI * 2)
        ctx.fillStyle = up ? '#fcf7e3' : '#2a3a45'
        ctx.fill()
        if (up) {
          ctx.strokeStyle = '#cf2430'
          ctx.lineWidth = 1.8
          ctx.stroke()
        }
        pinIdx++
      }
    }
    ctx.fillStyle = '#9bb5b0'
    ctx.textAlign = 'center'
    ctx.font = 'bold 11px system-ui, sans-serif'
    ctx.fillText('PIN DECK', 68, 180)

    // Center broadcast marquee screen
    ctx.fillStyle = '#0b161c'
    ctx.fillRect(122, 68, 276, 118)
    ctx.strokeStyle = '#476b66'
    ctx.lineWidth = 2
    ctx.strokeRect(122, 68, 276, 118)

    const headline = board.headline?.trim()
    if (headline) {
      const upper = headline.toUpperCase()
      const isNegative =
        upper.includes('OUT') ||
        upper.includes('POSTHUMOUS') ||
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

      // Vintage colored marquee header stripe
      ctx.fillStyle = isNegative ? '#962028' : isWin ? '#1b6d47' : '#204554'
      ctx.fillRect(126, 72, 268, 26)
      ctx.fillStyle = '#ffe9aa'
      ctx.textAlign = 'center'
      ctx.font = 'bold 13px system-ui, sans-serif'
      ctx.fillText('DEAD BALL LEAGUE  •  OFFICIAL CALL', 260, 90)

      // Auto-sized bold headline
      const fontSize = upper.length > 14 ? 25 : upper.length > 10 ? 31 : 36
      ctx.font = `bold ${fontSize}px Impact, "Arial Narrow", sans-serif`
      ctx.fillStyle = isWin ? '#89f5b5' : isNegative ? '#ff9b87' : '#ffe373'
      ctx.fillText(upper, 260, board.detail ? 142 : 150, 258)

      if (board.detail) {
        ctx.font = 'bold 15px "Courier New", monospace'
        ctx.fillStyle = '#dceef2'
        ctx.fillText(board.detail.toUpperCase(), 260, 173, 258)
      }
    } else {
      // Idle / pitching classic broadcast legend
      ctx.fillStyle = '#992228'
      ctx.fillRect(126, 72, 268, 26)
      ctx.fillStyle = '#ffe9aa'
      ctx.textAlign = 'center'
      ctx.font = 'bold 13px system-ui, sans-serif'
      ctx.fillText('DEAD BALL LEAGUE  •  LIVE BROADCAST', 260, 90)

      ctx.font = 'bold 20px "Courier New", monospace'
      ctx.fillStyle = '#ffd562'
      ctx.fillText('EARLY • 3B', 260, 124)
      ctx.fillStyle = '#e8f5ee'
      ctx.fillText('CENTER • 2B', 260, 150)
      ctx.fillStyle = '#ff9c6e'
      ctx.fillText('LATE • 1B', 260, 175)
    }

    // Right wing: Jumbo RUNS panel
    ctx.fillStyle = '#0b161c'
    ctx.fillRect(406, 68, 84, 118)
    ctx.strokeStyle = '#e5c167'
    ctx.lineWidth = 2
    ctx.strokeRect(406, 68, 84, 118)
    ctx.fillStyle = '#f5cb42'
    ctx.fillRect(406, 68, 84, 28)
    ctx.fillStyle = '#102027'
    ctx.textAlign = 'center'
    ctx.font = 'bold 16px system-ui, sans-serif'
    ctx.fillText('RUNS', 448, 88)
    ctx.fillStyle = '#fff9e2'
    ctx.font = 'bold 58px Impact, "Arial Narrow", sans-serif'
    ctx.fillText(String(board.runs), 448, 163, 76)

    // Bottom live status strip: OUTS | STRIKES | DEAD
    ctx.fillStyle = '#152b33'
    ctx.fillRect(22, 194, 468, 42)
    ctx.strokeStyle = '#335254'
    ctx.lineWidth = 1.5
    ctx.strokeRect(22, 194, 468, 42)

    const drawDots = (label: string, count: number, startX: number, litColor: string) => {
      ctx.textAlign = 'left'
      ctx.fillStyle = '#c8dede'
      ctx.font = 'bold 16px system-ui, sans-serif'
      ctx.fillText(label, startX, 221)
      const dotBase = startX + (label.length > 4 ? 76 : 54)
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.arc(dotBase + i * 24, 215, 7.5, 0, Math.PI * 2)
        ctx.fillStyle = i < count ? litColor : '#2c424d'
        ctx.fill()
      }
    }
    drawDots('OUTS', board.outs, 34, '#ff5242')
    drawDots('STRIKES', board.strikes, 184, '#ffda45')

    ctx.textAlign = 'right'
    ctx.font = 'bold 17px "Courier New", monospace'
    ctx.fillStyle = board.deaths > 0 ? '#ff8b78' : '#b8cfcf'
    ctx.fillText(`DEAD ${board.deaths}/9`, 476, 221)

    texture.needsUpdate = true
  }

  draw(DEFAULT_BOARD, 0x3ff)
  return { texture, draw }
}

function createSkyDomeTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(64, 256)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  const grad = ctx.createLinearGradient(0, 0, 0, 256)
  grad.addColorStop(0.0, '#1e64b8')
  grad.addColorStop(0.28, '#4a98dc')
  grad.addColorStop(0.46, '#9fd4f5')
  grad.addColorStop(0.52, '#e4eff4')
  grad.addColorStop(0.58, '#c5d6cc')
  grad.addColorStop(1.0, '#4f6c56')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 256)

  return finishCanvasTexture(reg, canvas, 1, 1)
}

export function createParkTextures(reg: ArtRegistry, low: boolean): ParkTextures {
  const shadow = createContactShadowTexture(reg, low ? 32 : 64)
  const scoreboardSurface = createScoreboardSurface(reg)
  if (low) {
    return {
      shadow,
      maple: createMapleLaneTexture(reg),
      wall: createWallTexture(reg),
      scoreboard: scoreboardSurface.texture,
      scoreboardSurface,
      turf: createTurfTexture(reg),
    }
  }
  return {
    shadow,
    turf: createTurfTexture(reg),
    clay: createClayTexture(reg),
    maple: createMapleLaneTexture(reg),
    pin: createPinTexture(reg),
    ball: createBallTexture(reg),
    wall: createWallTexture(reg),
    scoreboard: scoreboardSurface.texture,
    scoreboardSurface,
    sky: createSkyDomeTexture(reg),
  }
}
