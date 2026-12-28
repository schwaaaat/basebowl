import * as T from 'three'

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

function createScoreboardTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(512, 256)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  // Deep ballpark forest-navy steel housing
  ctx.fillStyle = '#13242b'
  ctx.fillRect(0, 0, 512, 256)

  // Cream/gold architectural bezel
  ctx.strokeStyle = '#e5c167'
  ctx.lineWidth = 8
  ctx.strokeRect(10, 10, 492, 236)

  // Top marquee header
  ctx.fillStyle = '#1c3b36'
  ctx.fillRect(22, 22, 468, 66)
  ctx.fillStyle = '#f8efd4'
  ctx.textAlign = 'center'
  ctx.font = 'bold 38px Georgia, serif'
  ctx.fillText('BASEBOWL PARK', 256, 67)

  // Sub-banner
  ctx.fillStyle = '#992228'
  ctx.fillRect(68, 96, 376, 30)
  ctx.fillStyle = '#ffe9aa'
  ctx.font = 'bold 16px system-ui, sans-serif'
  ctx.fillText('DEAD BALL LEAGUE  •  OFFICIAL BROADCAST', 256, 117)

  // Decorative pin-triangle graphic on left & right wings
  const drawRackBadge = (cx: number, cy: number) => {
    ctx.fillStyle = '#f6eedb'
    for (let row = 0; row < 4; row++) {
      for (let j = 0; j <= row; j++) {
        const px = cx + (j - row / 2) * 14
        const py = cy + row * 12
        ctx.beginPath()
        ctx.arc(px, py, 4.2, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  drawRackBadge(88, 152)
  drawRackBadge(424, 152)

  // Center stadium legend panel
  ctx.fillStyle = '#0c161b'
  ctx.fillRect(148, 142, 216, 86)
  ctx.strokeStyle = '#476b66'
  ctx.lineWidth = 2
  ctx.strokeRect(148, 142, 216, 86)

  ctx.fillStyle = '#ffd562'
  ctx.font = 'bold 20px "Courier New", monospace'
  ctx.fillText('EARLY • 3B', 256, 168)
  ctx.fillStyle = '#e8f5ee'
  ctx.fillText('CENTER • 2B', 256, 193)
  ctx.fillStyle = '#ff9c6e'
  ctx.fillText('LATE • 1B', 256, 218)

  return finishCanvasTexture(reg, canvas, 1, 1)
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
  if (low) {
    return { shadow, maple:createMapleLaneTexture(reg), wall:createWallTexture(reg),
      scoreboard:createScoreboardTexture(reg), turf:createTurfTexture(reg) }
  }
  return {
    shadow,
    turf: createTurfTexture(reg),
    clay: createClayTexture(reg),
    maple: createMapleLaneTexture(reg),
    pin: createPinTexture(reg),
    ball: createBallTexture(reg),
    wall: createWallTexture(reg),
    scoreboard: createScoreboardTexture(reg),
    sky: createSkyDomeTexture(reg),
  }
}
