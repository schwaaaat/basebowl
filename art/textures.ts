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
function createContactShadowTexture(reg: ArtRegistry, size = 64, mask = false): T.DataTexture {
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

function randomStream(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

function createTurfTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(512, 512)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  // Sunlit emerald mowed ballpark stripes (alternating 64px bands)
  const bands = 4
  const bw = canvas.width / bands
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#197549' : '#2a9053'
    ctx.fillRect(i * bw, 0, bw, canvas.height)
  }
  // Subtle perpendicular cross-mow sheen
  ctx.fillStyle = 'rgba(215, 245, 113, 0.105)'
  for (let i = 0; i < bands; i += 2) {
    ctx.fillRect(0, i * bw, canvas.width, bw)
  }
  // Fine deterministic grass-blade speckle
  let seed = 1337
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  for (let i = 0; i < 18500; i++) {
    const x = rand() * canvas.width
    const y = rand() * canvas.height
    ctx.fillStyle = rand() > 0.5 ? 'rgba(220,255,190,0.09)' : 'rgba(12,56,28,0.11)'
    ctx.fillRect(x, y, 1, 3)
  }
  // Quarter circles meet across repeat boundaries.
  ctx.strokeStyle = 'rgba(8,52,29,.068)'
  ctx.lineWidth = 26
  for (let r = 54; r < 355; r += 64) {
    ctx.beginPath()
    ctx.arc(256, 256, r, 0, 2 * Math.PI)
    ctx.stroke()
  }
  return finishCanvasTexture(reg, canvas, 1 / 12, 1 / 12)
}

function createClayTexture(reg: ArtRegistry): T.CanvasTexture | undefined {
  const pair = makeCanvas(256, 256)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  ctx.fillStyle = '#bf6941'
  ctx.fillRect(0, 0, 256, 256)

  // Raked infield groom lines
  ctx.strokeStyle = 'rgba(114, 47, 24, 0.17)'
  ctx.lineWidth = 2
  for (let y = 4; y < 256; y += 6) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(96, y + 12, 160, y - 12, 256, y)
    ctx.stroke()
  }

  let seed = 4201
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  for (let i = 0; i < 8200; i++) {
    const x = rand() * 256
    const y = rand() * 256
    ctx.fillStyle = rand() > 0.45 ? 'rgba(245,212,170,0.14)' : 'rgba(110,64,30,0.15)'
    ctx.fillRect(x, y, 2, 2)
  }
  return finishCanvasTexture(reg, canvas, 1 / 4, 1 / 4)
}

function createMapleLaneTexture(reg: ArtRegistry, deck = true): T.CanvasTexture | undefined {
  const pair = makeCanvas(768, 1536)
  if (!pair) return undefined
  const [canvas, ctx] = pair

  ctx.scale(3, 3)
  // Classic maple bowling alley boards across width
  const boards = 24
  const bw = 256 / boards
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
    const spliceY = rand() * 512
    ctx.fillRect(i * bw, spliceY, bw, .6)
    for (let j = 0; j < 25; j++) {
      const x = (i + .1 + .8 * rand()) * bw
      const y = rand() * 550 - 60
      ctx.strokeStyle = j % 2 ? 'rgba(255,248,197,.21)' : 'rgba(122,54,12,.18)'
      ctx.lineWidth = .15 + rand() * .32
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + rand() * 2 - 1, y + 43, x, y + 55 + rand() * 83)
      ctx.stroke()
    }
  }

  // Subtle longitudinal wood grain & glossy oil-pattern sheen down center
  const sheen = ctx.createLinearGradient(0, 0, 256, 0)
  sheen.addColorStop(0, 'rgba(90, 50, 15, 0.14)')
  sheen.addColorStop(0.25, 'rgba(255, 246, 220, 0.14)')
  sheen.addColorStop(0.5, 'rgba(255, 252, 238, 0.22)')
  sheen.addColorStop(0.75, 'rgba(255, 246, 220, 0.14)')
  sheen.addColorStop(1, 'rgba(90, 50, 15, 0.14)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  if (!deck) return finishCanvasTexture(reg,canvas)
  // Classic walnut bowling arrows (7-arrow V pattern pointing toward pins / home)
  ctx.fillStyle = '#3a2210'
  const cx = 128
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

function createOil(reg: ArtRegistry) {
  const pair = makeCanvas(384, 512)
  if (!pair) return
  const [canvas, ctx] = pair
  const sheen = ctx.createLinearGradient(0, 0, 384, 0)
  sheen.addColorStop(0, '#777')
  sheen.addColorStop(.25, '#383838')
  sheen.addColorStop(.64, '#282828')
  sheen.addColorStop(1, '#666')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, 384, 512)
  const rand = randomStream(812)
  ctx.fillStyle = 'rgba(255,255,255,.11)'
  for (let i = 0; i < 500; i++) ctx.fillRect(rand() * 384, rand() * 512, 1, rand() * 90)
  return finishCanvasTexture(reg, canvas, 1, 1, false)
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
  ctx.fillRect(0, 66, 256, 3)
  ctx.fillRect(0, 87, 256, 2)
  const rand = randomStream(375)
  ctx.fillStyle = 'rgba(99,55,24,.12)'
  for (let i = 0; i < 160; i++) {
    ctx.fillRect(rand() * 256, (i % 2 ? 196 : 235) + rand() * 14, rand() * 13, .75)
  }

  // Tiny authentic league crest on the belly (front & back so visible from all sides)
  ctx.fillStyle = '#1f2b3a'
  ctx.font = 'bold 18px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText('DBL', 64, 176)
  ctx.fillText('DBL', 192, 176)

  return finishCanvasTexture(reg, canvas, 1, 1)
}

// The camera sees the plate at a shallow angle. Stretch lettering along the
// boards and repeat on each shoulder so the ball never covers both labels.
export const timingStops = [-1.9,-.9,-.45,.45,.9,1.9]
export const timingColors = [0x12dbff,0xffcd32,0x19ec91,0xffcd32,0xff6652]
const timingNames = ['3B','◆ HR','2B','◆ HR','1B']
const css = (hex:number) => '#'+hex.toString(16).padStart(6,'0')
function platePaint(reg: ArtRegistry, labels = true) {
  const pair = makeCanvas(720,1230)
  if (!pair) return
  const [canvas,c] = pair
  c.scale(300,300)
  c.translate(1.2,2.2)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  for (let i=0;i<5;i++) {
    const start = timingStops[i], end = timingStops[i+1]
    const mid = (start+end)/2
    const gold = i%2 === 1
    const ink = css(timingColors[i])
    c.fillStyle = ink
    c.globalAlpha = labels ? gold ? .62 : .48 : gold ? .8 : .66
    c.fillRect(-1.17,start+.02,2.34,end-start-.04)
    c.globalAlpha = 1
    c.fillRect(-1.17,mid-.036,2.34,.072)
    if (labels) for (const side of [-1,1]) {
      c.save()
      c.translate(side*.851,mid)
      c.fillStyle = '#092139'
      c.beginPath()
      c.roundRect(-.311,gold ? -.193 : -.30,.622,gold ? .386 : .60,.068)
      c.fill()
      c.strokeStyle = ink
      c.lineWidth = .026
      c.stroke()
      c.scale(1,1.22)
      c.fillStyle = ink
      c.font = '900 32px Arial'
      c.scale(.01,.01)
      c.fillText(timingNames[i],0,1,gold ? 54 : 48)
      c.restore()
    }
  }
  return finishCanvasTexture(reg,canvas)
}

// Callouts for the clay beside the lane, each pointing back at its own band.
// Nobody stands there, so one set is enough.
export const tabWidth = .96
function plateTabs(reg: ArtRegistry) {
  const pair = makeCanvas(384,1640)
  if (!pair) return
  const [canvas,c] = pair
  c.scale(400,400)
  c.translate(0,2.2)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  for (let i=0;i<5;i++) {
    const start = timingStops[i], end = timingStops[i+1]
    const mid = (start+end)/2, half = Math.min(.36,(end-start)/2-.022)
    c.beginPath()
    c.moveTo(.03,mid)
    c.lineTo(.19,mid-half)
    c.lineTo(tabWidth-.03,mid-half)
    c.lineTo(tabWidth-.03,mid+half)
    c.lineTo(.19,mid+half)
    c.closePath()
    c.fillStyle = '#071a2e'
    c.fill()
    c.strokeStyle = c.fillStyle = css(timingColors[i])
    c.lineWidth = .035
    c.stroke()
    c.save()
    c.translate(.55,mid+.012)
    c.scale(.01,i%2 ? .0118 : .0142)
    c.font = '900 '+(i%2 ? 31 : 41)+'px Arial'
    c.fillText(timingNames[i],0,0,68)
    c.restore()
  }
  return finishCanvasTexture(reg,canvas)
}

function createBallTexture(reg: ArtRegistry, weight: 8|12|16 = 12): T.CanvasTexture | undefined {
  const pair = makeCanvas(512, 256)
  if (!pair) return
  const [canvas, ctx] = pair
  // Stir the resin on a sphere so both the seam and poles close.
  const image = ctx.createImageData(512, 256)
  const rand = randomStream(216)
  for (let j = 0; j < 256; j++) {
    const t = Math.PI * j / 255
    const y = Math.cos(t)
    for (let i = 0; i < 512; i++) {
      const a = Math.PI * 2 * i / 511
      const x = Math.sin(t) * Math.cos(a), z = Math.sin(t) * Math.sin(a)
      const wave = y * 6 + 2 * Math.sin(4 * x + 2 * z + Math.sin(5 * y)) + .5 * Math.cos(7 * z)
      const gold = Math.pow(Math.max(0, Math.cos(wave)), 46)
      const red = Math.pow(Math.max(0, Math.cos(wave - .77)), 5)
      const pearl = 8 * Math.sin(wave * 5) + Math.pow(rand(), 12) * 68
      const k = (j * 512 + i) * 4
      if (weight === 8) {
        const coral = Math.pow(Math.max(0,Math.cos(wave-.62)),3)
        image.data[k] = 6+pearl+240*coral+145*gold
        image.data[k+1] = 202+pearl-147*coral+98*gold
        image.data[k+2] = 247+pearl-155*coral+75*gold
      } else if (weight === 16) {
        const ring = Math.abs(Math.abs(y+.25*x)-.28)
        const fleck = rand()*23
        const band = ring < .085 || (ring > .123 && ring < .146)
        image.data[k] = band ? 235+fleck : 15+fleck
        image.data[k+1] = band ? 145+fleck : 17+fleck
        image.data[k+2] = band ? 33+fleck : 22+fleck
      } else {
        image.data[k] = 16 + pearl + 242 * gold + 169 * red
        image.data[k+1] = 22 + pearl + 171 * gold
        image.data[k+2] = 71 + pearl + 32 * gold + 13 * red
      }
      image.data[k + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return finishCanvasTexture(reg, canvas)
}

function createCanopy(reg: ArtRegistry) {
  const pair = makeCanvas(1024, 320)
  if (!pair) return
  const [canvas, ctx] = pair
  ctx.fillStyle = '#103544'
  ctx.fillRect(0,0,1024,320)
  for(let x=0;x<1024;x+=42) {
    ctx.fillStyle = '#204654'
    ctx.fillRect(x,0,3,320)
    ctx.fillStyle = '#092938'
    ctx.fillRect(x+3,0,3,320)
  }
  ctx.strokeStyle = '#e6bf68'
  ctx.lineWidth = 5
  ctx.strokeRect(19,19,986,282)
  ctx.fillStyle = '#f3d88e'
  ctx.textAlign = 'center'
  ctx.font = 'bold 128px Impact, sans-serif'
  ctx.fillText('BASEBOWL',512,199,696)
  for (const x of [34,841]) {
    ctx.fillStyle = '#d44438'
    ctx.fillRect(x,148,149,24)
    ctx.fillStyle = '#ffcd7a'
    ctx.fillRect(x,126,149,9)
    ctx.fillRect(x,185,149,9)
  }
  return finishCanvasTexture(reg,canvas)
}

function createSunset(reg: ArtRegistry) {
  const pair = makeCanvas(1024,512)
  if (!pair) return
  const [canvas, ctx] = pair
  const sky = ctx.createLinearGradient(0,0,0,512)
  sky.addColorStop(0,'#325a91')
  sky.addColorStop(.31,'#82b2cd')
  sky.addColorStop(.43,'#f9ac7e')
  sky.addColorStop(.5,'#ffe4aa')
  sky.addColorStop(1,'#b36642')
  ctx.fillStyle = sky
  ctx.fillRect(0,0,1024,512)
  const rand = randomStream(934)
  for(let i=0;i<36;i++) {
    const x = rand()*940+42, y = 144+rand()*83
    const w = 12+rand()*31
    const cloud = ctx.createLinearGradient(0,y-6,0,y+6)
    cloud.addColorStop(0,'rgba(255,250,211,0)')
    cloud.addColorStop(.63,'rgba(255,245,210,.33)')
    cloud.addColorStop(1,'rgba(255,196,157,.04)')
    ctx.fillStyle = cloud
    ctx.beginPath()
    ctx.ellipse(x,y,w,5,0,0,Math.PI*2)
    ctx.fill()
  }
  return finishCanvasTexture(reg,canvas)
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
    ctx.fillText(p.title, p.x + p.w / 2, 62, p.w-10)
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
    if (board.fanKills != null || board.fanBonus != null || board.weight != null) {
      ctx.font = 'bold 19px "Courier New", monospace'
      const load = board.weight == null ? '' : board.weight+' LB   '
      const fans = board.fanKills == null ? '' : 'FANS '+board.fanKills+'   '
      const bonus = board.fanBonus == null ? '' : '+'+board.fanBonus+' BONUS'
      ctx.fillText(load+fans+bonus,31,47,315)
    } else ctx.fillText('BASEBOWL PARK',32,50)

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

/** Linear radiance panorama. Three prefilters this once for all glossy surfaces. */
function stadiumSky(reg: ArtRegistry) {
  const w = 512, h = w / 2
  const pixels = new Uint16Array(w * h * 4)
  const color = new T.Color()
  const horizon = new T.Color(0xffc890), zenith = new T.Color(0x4482bd)
  const ground = new T.Color(0x594532)
  const half = T.DataUtils.toHalfFloat
  for (let j = 0; j < h; j++) {
    const el = Math.PI * ((j + .5) / h - .5)
    for (let i = 0; i < w; i++) {
      const az = Math.PI * 2 * ((i + .5) / w - .5)
      if (el < .11) {
        color.copy(ground).multiplyScalar(el < 0 ? .8 : .45 + .24 * Math.sin(az * 58))
      } else {
        color.copy(horizon).lerp(zenith, 1 - Math.exp(-2.7 * (el - .11)))
      }
      const dx = az + 2.87, dy = el - .48
      const r2 = dx * dx + dy * dy
      const sun = 2.5 * Math.exp(-r2 * 9) + 42 * Math.exp(-r2 * 1250)
      const u = Math.abs(az * 8 / Math.PI - Math.round(az * 8 / Math.PI))
      const bank = u < .16 && Math.abs(el - .405) < .035 ? (j % 3 && i % 3 ? 14 : 3) : 0
      const k = (j * w + i) * 4
      pixels[k] = half(color.r + sun + bank)
      pixels[k + 1] = half(color.g + .64 * sun + bank)
      pixels[k + 2] = half(color.b + .26 * sun + 1.15 * bank)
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
    falloff: createContactShadowTexture(reg,64,true),
    oil: low ? undefined : createOil(reg),
    trim: low ? undefined : createGoldMask(reg),
    turf: createTurfTexture(reg),
    clay: createClayTexture(reg),
    maple: createMapleLaneTexture(reg),
    lane: createMapleLaneTexture(reg,false),
    timing: platePaint(reg),
    bands: platePaint(reg,false),
    tabs: plateTabs(reg),
    flyer: createBallTexture(reg,8),
    anvil: createBallTexture(reg,16),
    pin: createPinTexture(reg),
    ball: createBallTexture(reg),
    wall: createWallTexture(reg),
    scoreboard: scoreboardSurface.texture,
    scoreboardSurface,
    sunset: low ? undefined : createSunset(reg),
    canopy: createCanopy(reg),
    sky: low ? undefined : stadiumSky(reg),
  }
}
