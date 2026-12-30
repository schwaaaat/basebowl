import {extractionSeconds,extractionTitle,extractionOff} from './extraction'
import { RAID_MS, renderRaid } from './raid'
import { FLIGHT_MS, renderFlight } from './flight'
import { EPISODE_MS, episodes, type Episode } from './channel'
import type { Foley } from './foley'

export type BowlingClip =
  | 'short'
  | 'clear' // ALL TEN!
  | 'turkey' // TURKEY!
  | 'death' // KILLED BY PITCH!
  | 'foul' // GUTTER BALL!
  | 'split' // SPLIT!
  | 'twin' // two adjacent pins at the throw
  | 'homer' // DIEHARD HOMER!
  | 'out' // BOWLED OUT!
  | 'dive' // CLUTCH SAFE!
  | 'cleanExit' // LEFT THE COUNTY!!
  | 'fielderDown' // SHORTSTOP DOWN!!
  | 'lightOut' // LIGHTS OUT!!
  | 'raid' // last pin captured on the return
  | 'flight' // ten-pin aerial strike

export type BowlingScreenOpts = {
  episode?: Episode
  seed?: number
  headline?: string
  subtitle?: string
  count?: number
}

export type BowlingScreen = {
  play: (clip: BowlingClip, opts?: BowlingScreenOpts) => void
  dismiss: () => void
  isActive: () => boolean
  dispose: () => void
}

export const CLIP_DURATION_MS = 2600
const durationFor = (clip:BowlingClip,opts?:BowlingScreenOpts) => clip === 'short' ? (opts?.episode??episodes[0]).duration : clip === 'raid' ? RAID_MS : clip === 'flight' ? FLIGHT_MS : CLIP_DURATION_MS
export const BOWLING_CLIPS: readonly BowlingClip[] = [
  'clear',
  'turkey',
  'death',
  'foul',
  'split',
  'twin',
  'homer',
  'out',
  'dive',
] as const
export const EXTRA_BOWLING_CLIPS: readonly BowlingClip[] = [
  'cleanExit',
  'fielderDown',
  'lightOut',
  'raid',
  'flight',
] as const

const CANVAS_W = 360
const CANVAS_H = 270
const STYLE_ID = 'dbl-bowling-screen-style'
const REDUCED_HERO_T = 0.72

const CRT_CSS = `
.dbl-crt{
  position:absolute;
  top:94px;
  right:var(--edge,24px);
  width:clamp(260px,26vw,370px);
  z-index:5;
  pointer-events:none;
  user-select:none;
  opacity:0;
  transform:perspective(740px) rotateY(-6deg) rotateX(2deg) scale(.86) translateY(-10px);
  transition:opacity 140ms ease-out, transform 180ms cubic-bezier(.18,.89,.32,1.22);
  will-change:transform,opacity;
}
.dbl-crt.on{
  opacity:1;
  transform:perspective(740px) rotateY(-6deg) rotateX(2deg) scale(1) translateY(0);
}
.dbl-crt-shell{
  position:relative;
  background:linear-gradient(160deg,#303642 0%,#1c2028 48%,#11141a 100%);
  border:2px solid #485060;
  border-bottom-color:#0b0d12;
  border-right-color:#0e1118;
  border-radius:16px 16px 14px 14px;
  padding:10px 10px 8px;
  box-shadow:
    0 14px 32px rgba(0,8,20,.68),
    0 3px 0 #090b10,
    inset 0 1px 0 rgba(255,255,255,.18),
    inset 0 -2px 6px rgba(0,0,0,.6);
}
.dbl-crt-tube{
  position:relative;
  aspect-ratio:4/3;
  background:#04060a;
  border-radius:13px / 10px;
  overflow:hidden;
  box-shadow:
    inset 0 0 0 2px #090b10,
    inset 0 4px 14px rgba(0,0,0,.92),
    0 1px 0 rgba(255,255,255,.12);
}
.dbl-crt-tube canvas{
  display:block;
  width:100%;
  height:100%;
  image-rendering:auto;
}
.dbl-crt-glass{
  position:absolute;
  inset:0;
  border-radius:inherit;
  pointer-events:none;
  background:
    repeating-linear-gradient(
      to bottom,
      rgba(0,0,0,.22) 0px,
      rgba(0,0,0,.22) 1px,
      transparent 1px,
      transparent 3px
    ),
    radial-gradient(ellipse at 28% 18%, rgba(255,255,255,.22) 0%, rgba(255,255,255,.04) 36%, transparent 62%),
    radial-gradient(ellipse at 50% 50%, transparent 56%, rgba(0,0,0,.44) 100%);
}
.dbl-crt-chin{
  display:flex;
  align-items:center;
  justify-content:space-between;
  margin-top:7px;
  padding:0 5px;
  gap:8px;
}
.dbl-crt-badge{
  font:700 9px/1 'Courier New',monospace;
  letter-spacing:.14em;
  color:#98a4b8;
  text-transform:uppercase;
  text-shadow:0 1px 0 #07090d;
  white-space:nowrap;
}
.dbl-crt-vents{
  display:flex;
  gap:3px;
  align-items:center;
}
.dbl-crt-vents i{
  display:block;
  width:12px;
  height:3px;
  border-radius:2px;
  background:#0a0d12;
  box-shadow:0 1px 0 rgba(255,255,255,.12);
}
.dbl-crt-led{
  width:7px;
  height:7px;
  border-radius:50%;
  background:#36ff7a;
  box-shadow:0 0 6px #36ff7a, 0 0 12px rgba(54,255,122,.6), inset 0 1px 1px #d9ffe6;
}
@media(max-width:850px){
  .dbl-crt{
    top:calc(114px + max(10px,env(safe-area-inset-top)));
    left:50%;
    right:auto;
    width:min(240px,60vw,calc(49dvh - 130px));
    transform:translateX(-50%) scale(.9);
  }
  .dbl-crt.on{
    transform:translateX(-50%) scale(1);
  }
  #game:has(.dbl-crt.on) :is(#status,#impact){visibility:hidden}
  .dbl-crt-shell{
    padding:7px 7px 6px;
    border-radius:13px;
  }
}
@media(max-height:550px){
  .dbl-crt{
    top:58px;
    right:10px;
    left:auto;
    width:min(214px,29vw,47vh);
    transform:scale(.92);
  }
  .dbl-crt.on{
    transform:scale(1);
  }
}
@media(prefers-reduced-motion:reduce){
  .dbl-crt,.dbl-crt.on{
    transition:none;
    transform:none;
  }
  @media(max-width:850px) and (min-height:551px){
    .dbl-crt,.dbl-crt.on{transform:translateX(-50%);}
  }
}
`

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1)
  return 1 - Math.pow(1 - c, 3)
}

function easeOutBack(t: number): number {
  const c = clamp(t, 0, 1)
  const s = 1.70158
  return 1 + (s + 1) * Math.pow(c - 1, 3) + s * Math.pow(c - 1, 2)
}

function hash01(n: number): number {
  const x = Math.imul(n ^ 0x9e3779b1, 0x85ebca6b) >>> 0
  return ((x ^ (x >>> 13)) >>> 0) / 4294967296
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const cr = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + cr, y)
  ctx.lineTo(x + w - cr, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr)
  ctx.lineTo(x + w, y + h - cr)
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h)
  ctx.lineTo(x + cr, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr)
  ctx.lineTo(x, y + cr)
  ctx.quadraticCurveTo(x, y, x + cr, y)
  ctx.closePath()
}

// ============================================================================
// 1998 Glossy Low-Poly CGI Canvas2D Primitive Shaders
// ============================================================================

function drawSkyGradient(
  ctx: CanvasRenderingContext2D,
  w: number,
  hy: number,
  stops: readonly [number, string][],
): void {
  const g = ctx.createLinearGradient(0, 0, 0, hy)
  for (const [pos, col] of stops) g.addColorStop(pos, col)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, hy + 1)
}

function drawPerspectiveChecker(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hy: number,
  scroll: number,
  colA: string,
  colB: string,
  fogCol: string,
  cols = 12,
  rows = 11,
  gapCenter = 0,
): void {
  const floorH = h - hy
  const cx = w * 0.5
  const sOff = ((scroll % 1) + 1) % 1

  for (let r = 0; r < rows; r++) {
    const z0 = (r + sOff) / rows
    const z1 = (r + 1 + sOff) / rows
    const y0 = hy + Math.pow(z0, 1.85) * floorH
    const y1 = hy + Math.pow(clamp(z1, 0, 1.15), 1.85) * floorH
    if (y0 >= h) continue

    const halfW0 = w * (0.14 + Math.pow(z0, 1.45) * 1.15)
    const halfW1 = w * (0.14 + Math.pow(clamp(z1, 0, 1.15), 1.45) * 1.15)
    const rowIdx = Math.floor(r - Math.floor(scroll))

    for (let c = 0; c < cols; c++) {
      const u0 = c / cols - 0.5
      const u1 = (c + 1) / cols - 0.5
      const sideShift0 = gapCenter > 0 ? (u0 + u1 < 0 ? -gapCenter * (0.25 + z0) : gapCenter * (0.25 + z0)) : 0
      const sideShift1 = gapCenter > 0 ? (u0 + u1 < 0 ? -gapCenter * (0.25 + z1) : gapCenter * (0.25 + z1)) : 0

      ctx.fillStyle = (rowIdx + c) % 2 === 0 ? colA : colB
      ctx.beginPath()
      ctx.moveTo(cx + u0 * 2 * halfW0 + sideShift0, y0)
      ctx.lineTo(cx + u1 * 2 * halfW0 + sideShift0, y0)
      ctx.lineTo(cx + u1 * 2 * halfW1 + sideShift1, y1)
      ctx.lineTo(cx + u0 * 2 * halfW1 + sideShift1, y1)
      ctx.closePath()
      ctx.fill()
    }
  }

  // Horizon atmospheric glow band
  const fog = ctx.createLinearGradient(0, hy, 0, hy + floorH * 0.34)
  fog.addColorStop(0, fogCol)
  fog.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = fog
  ctx.fillRect(0, hy, w, floorH * 0.34)
}

function drawVaporLaserGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hy: number,
  scroll: number,
  lineCol = '#ff3df0',
  subCol = '#24f3ff',
): void {
  const floorH = h - hy
  const bg = ctx.createLinearGradient(0, hy, 0, h)
  bg.addColorStop(0, '#190633')
  bg.addColorStop(1, '#080115')
  ctx.fillStyle = bg
  ctx.fillRect(0, hy, w, floorH)

  ctx.save()
  ctx.lineWidth = 1.4
  const cx = w * 0.5
  for (let i = -8; i <= 8; i++) {
    ctx.strokeStyle = i % 2 === 0 ? lineCol : subCol
    ctx.globalAlpha = 0.72
    ctx.beginPath()
    ctx.moveTo(cx + i * 10, hy)
    ctx.lineTo(cx + i * 44, h)
    ctx.stroke()
  }
  const sOff = ((scroll % 1) + 1) % 1
  for (let r = 0; r < 11; r++) {
    const z = (r + sOff) / 11
    const y = hy + Math.pow(z, 2.0) * floorH
    ctx.strokeStyle = r % 2 === 0 ? subCol : lineCol
    ctx.globalAlpha = 0.25 + z * 0.7
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }
  ctx.restore()
}

function drawLensFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color = '#ffffff',
  alpha = 0.9,
): void {
  ctx.save()
  ctx.globalAlpha = clamp(alpha, 0, 1)
  ctx.translate(x, y)

  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
  glow.addColorStop(0, '#ffffff')
  glow.addColorStop(0.25, color)
  glow.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#ffffff'
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 4
    const len = i % 2 === 0 ? r * 1.45 : r * 0.95
    ctx.lineWidth = i % 2 === 0 ? 2 : 1.1
    ctx.beginPath()
    ctx.moveTo(-Math.cos(ang) * len, -Math.sin(ang) * len)
    ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len)
    ctx.stroke()
  }
  ctx.restore()
}

function drawStarburst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rOuter: number,
  rInner: number,
  spikes: number,
  fill: string,
  stroke = '#140c1c',
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner
    const a = (i * Math.PI) / spikes - Math.PI / 2
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = stroke
  ctx.stroke()
  ctx.restore()
}

type BallDecor = 'none' | 'aviators' | 'wig' | 'laughing' | 'flaming'

function drawChromeBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  opts?: {
    tint?: string
    midTint?: string
    darkTint?: string
    spin?: number
    decor?: BallDecor
  },
): void {
  const tint = opts?.tint ?? '#d8ecff'
  const mid = opts?.midTint ?? '#3b5882'
  const dark = opts?.darkTint ?? '#090e1c'
  const spin = opts?.spin ?? 0
  const decor = opts?.decor ?? 'none'

  ctx.save()
  ctx.translate(x, y)

  // Fiery reentry / comet corona behind flaming ball
  if (decor === 'flaming') {
    for (let i = 0; i < 3; i++) {
      const fr = r * (1.55 - i * 0.22)
      const fg = ctx.createRadialGradient(-r * 0.25, 0, r * 0.2, -r * 0.35, 0, fr)
      fg.addColorStop(0, i === 0 ? 'rgba(255,250,150,.9)' : 'rgba(255,145,25,.75)')
      fg.addColorStop(0.6, 'rgba(255,55,20,.45)')
      fg.addColorStop(1, 'rgba(255,20,0,0)')
      ctx.fillStyle = fg
      ctx.beginPath()
      ctx.ellipse(-r * 0.35, 0, fr * 1.25, fr * 0.85, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Glossy 1998 Phong / chrome environment sphere
  const sphere = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.08, 0, 0, r)
  sphere.addColorStop(0, '#ffffff')
  sphere.addColorStop(0.22, tint)
  sphere.addColorStop(0.56, mid)
  sphere.addColorStop(0.86, dark)
  sphere.addColorStop(1, '#263858')
  ctx.fillStyle = sphere
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()

  // Metallic horizon reflection band (signature Bryce-3D chrome look)
  ctx.save()
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2)
  ctx.clip()
  const band = ctx.createLinearGradient(0, -r * 0.22, 0, r * 0.38)
  band.addColorStop(0, 'rgba(255,255,255,.45)')
  band.addColorStop(0.42, 'rgba(130,220,255,.12)')
  band.addColorStop(0.5, 'rgba(15,10,35,.48)')
  band.addColorStop(0.7, 'rgba(255,210,110,.32)')
  band.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = band
  ctx.fillRect(-r, -r * 0.24, r * 2, r * 0.65)

  // Three beveled bowling finger holes
  if (decor !== 'laughing') {
    const hx = Math.sin(spin) * r * 0.35
    const hy = -r * 0.12 + Math.cos(spin) * r * 0.12
    ctx.fillStyle = '#05070e'
    for (const [ox, oy, hr] of [
      [-r * 0.16, -r * 0.12, r * 0.11],
      [r * 0.14, -r * 0.14, r * 0.11],
      [0, r * 0.13, r * 0.13],
    ]) {
      ctx.beginPath()
      ctx.arc(hx + ox, hy + oy, hr, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,.38)'
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }

  // Hot upper-left specular oval
  ctx.fillStyle = 'rgba(255,255,255,.82)'
  ctx.beginPath()
  ctx.ellipse(-r * 0.36, -r * 0.38, r * 0.24, r * 0.13, -0.65, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Crisp metallic rim
  ctx.strokeStyle = 'rgba(255,255,255,.35)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.stroke()

  // Optional surreal accessories
  if (decor === 'aviators') {
    // Reflective gold-rimmed aviator sunglasses
    ctx.strokeStyle = '#ffd65c'
    ctx.lineWidth = Math.max(1.5, r * 0.08)
    for (const sx of [-1, 1]) {
      const lx = sx * r * 0.34
      const lg = ctx.createLinearGradient(lx, -r * 0.2, lx, r * 0.26)
      lg.addColorStop(0, '#ff8822')
      lg.addColorStop(0.45, '#190b2e')
      lg.addColorStop(0.55, '#4ff5ff')
      lg.addColorStop(1, '#122245')
      ctx.fillStyle = lg
      ctx.beginPath()
      ctx.ellipse(lx, -r * 0.02, r * 0.3, r * 0.22, sx * 0.14, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(-r * 0.1, -r * 0.1)
    ctx.lineTo(r * 0.1, -r * 0.1)
    ctx.stroke()
  } else if (decor === 'wig') {
    // Fluffy 18th-century powdered judge's wig!
    ctx.fillStyle = '#f2f0e6'
    ctx.strokeStyle = '#a4a6b5'
    ctx.lineWidth = 1.2
    const curls: [number, number, number][] = [
      [-r * 0.72, -r * 0.45, r * 0.32],
      [-r * 0.84, -r * 0.12, r * 0.3],
      [-r * 0.82, r * 0.22, r * 0.28],
      [-r * 0.42, -r * 0.76, r * 0.34],
      [0, -r * 0.85, r * 0.36],
      [r * 0.42, -r * 0.76, r * 0.34],
      [r * 0.72, -r * 0.45, r * 0.32],
      [r * 0.84, -r * 0.12, r * 0.3],
      [r * 0.82, r * 0.22, r * 0.28],
    ]
    for (const [cx, cy, cr] of curls) {
      ctx.beginPath()
      ctx.arc(cx, cy, cr, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    // Stern judge brows
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = Math.max(2, r * 0.1)
    ctx.beginPath()
    ctx.moveTo(-r * 0.45, -r * 0.18)
    ctx.lineTo(-r * 0.1, -r * 0.04)
    ctx.moveTo(r * 0.45, -r * 0.18)
    ctx.lineTo(r * 0.1, -r * 0.04)
    ctx.stroke()
  } else if (decor === 'laughing') {
    // Expressive raised eyebrows + hysterical laughing mouth + pointing glove!
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.ellipse(sx * r * 0.28, -r * 0.2, r * 0.16, r * 0.2, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#090b12'
      ctx.beginPath()
      ctx.arc(sx * r * 0.24 - r * 0.04, -r * 0.18, r * 0.075, 0, Math.PI * 2)
      ctx.fill()
      // Raised smug brow
      ctx.strokeStyle = '#121726'
      ctx.lineWidth = Math.max(2.2, r * 0.09)
      ctx.beginPath()
      ctx.arc(sx * r * 0.28, -r * 0.38, r * 0.18, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
    }
    // Huge laughing mouth
    ctx.fillStyle = '#400611'
    ctx.beginPath()
    ctx.arc(0, r * 0.12, r * 0.36, 0, Math.PI)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#ff6b81'
    ctx.beginPath()
    ctx.ellipse(0, r * 0.34, r * 0.2, r * 0.11, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(-r * 0.28, r * 0.12, r * 0.56, r * 0.09)
  }

  ctx.restore()
}

type PinMood = 'happy' | 'panic' | 'angry' | 'cool' | 'deadpan' | 'angel' | 'cry' | 'ko'
type PinHat = 'none' | 'pilgrim' | 'dunce' | 'shades' | 'tux' | 'halo' | 'foam'

function drawGlossyPin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  opts?: {
    rot?: number
    mood?: PinMood
    hat?: PinHat
    armWave?: number
    legRun?: number
    alpha?: number
    goldGhost?: boolean
  },
): void {
  const rot = opts?.rot ?? 0
  const mood = opts?.mood ?? 'happy'
  const hat = opts?.hat ?? 'none'
  const armWave = opts?.armWave ?? 0
  const legRun = opts?.legRun ?? 0
  const alpha = opts?.alpha ?? 1
  const goldGhost = opts?.goldGhost ?? false

  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, y)
  ctx.rotate(rot)
  ctx.scale(scale, scale)

  // Cartoon running legs + cleats
  if (legRun !== 0) {
    ctx.strokeStyle = '#181c28'
    ctx.lineWidth = 3.2
    ctx.lineCap = 'round'
    for (const side of [-1, 1]) {
      const swing = Math.sin(legRun + (side > 0 ? Math.PI : 0)) * 10
      ctx.beginPath()
      ctx.moveTo(side * 6, 22)
      ctx.lineTo(side * 8 + swing, 34)
      ctx.stroke()
      ctx.fillStyle = '#1d4e89'
      ctx.beginPath()
      ctx.ellipse(side * 8 + swing + 3, 35, 6, 3.2, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Wiggly arms
  if (armWave !== 0 || hat === 'foam' || mood === 'angry' || mood === 'panic' || mood === 'cool') {
    ctx.strokeStyle = goldGhost ? '#ffe98a' : '#1b2030'
    ctx.lineWidth = 2.8
    ctx.lineCap = 'round'
    const la = Math.sin(armWave) * 14
    const ra = Math.cos(armWave) * 14
    // Left arm
    ctx.beginPath()
    ctx.moveTo(-11, 2)
    ctx.lineTo(-22, mood === 'panic' ? -14 + la * 0.4 : -2 + la * 0.5)
    ctx.stroke()
    // Right arm
    ctx.beginPath()
    ctx.moveTo(11, 2)
    ctx.lineTo(22, hat === 'foam' ? -18 + ra * 0.3 : mood === 'panic' ? -14 - la * 0.4 : -2 + ra * 0.5)
    ctx.stroke()

    if (hat === 'foam') {
      // Giant #1 Foam Finger!
      ctx.fillStyle = '#ff3b52'
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1.2
      drawRoundRect(ctx, 17, -36 + ra * 0.3, 10, 20, 4)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#fff5c4'
      ctx.font = 'bold 8px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('#1', 22, -23 + ra * 0.3)
    }
  }

  // Angel wings behind body
  if (hat === 'halo' || mood === 'angel') {
    ctx.fillStyle = 'rgba(255,250,210,.82)'
    for (const sx of [-1, 1]) {
      ctx.beginPath()
      ctx.ellipse(sx * 19, -4, 12, 6, sx * -0.45, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(sx * 16, 2, 9, 4.5, sx * -0.25, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Pin body path (centered roughly at y = 0, top = -30, bottom = +26)
  const pinPath = () => {
    ctx.beginPath()
    ctx.moveTo(0, -30)
    ctx.bezierCurveTo(9, -30, 10, -21, 7, -15)
    ctx.bezierCurveTo(6, -12, 6, -8, 10, -3)
    ctx.bezierCurveTo(16, 4, 16, 17, 10, 25)
    ctx.lineTo(-10, 25)
    ctx.bezierCurveTo(-16, 17, -16, 4, -10, -3)
    ctx.bezierCurveTo(-6, -8, -6, -12, -7, -15)
    ctx.bezierCurveTo(-10, -21, -9, -30, 0, -30)
    ctx.closePath()
  }

  // Glossy cylindrical 1998 CGI shading
  const bodyGrad = ctx.createLinearGradient(-15, 0, 15, 0)
  if (goldGhost) {
    bodyGrad.addColorStop(0, '#fff7be')
    bodyGrad.addColorStop(0.32, '#ffffff')
    bodyGrad.addColorStop(0.68, '#ffda59')
    bodyGrad.addColorStop(1, '#c9931a')
  } else {
    bodyGrad.addColorStop(0, '#c8cde0')
    bodyGrad.addColorStop(0.28, '#ffffff')
    bodyGrad.addColorStop(0.62, '#f5f0e2')
    bodyGrad.addColorStop(1, '#8c93ab')
  }
  pinPath()
  ctx.fillStyle = bodyGrad
  ctx.fill()

  // Twin glossy crimson neck bands (clipped to pin)
  ctx.save()
  pinPath()
  ctx.clip()
  const stripeGrad = ctx.createLinearGradient(-10, 0, 10, 0)
  stripeGrad.addColorStop(0, '#850b18')
  stripeGrad.addColorStop(0.35, '#ff3044')
  stripeGrad.addColorStop(1, '#780915')
  ctx.fillStyle = goldGhost ? '#ffbe30' : stripeGrad
  ctx.fillRect(-14, -13.5, 28, 3.2)
  ctx.fillRect(-14, -8.5, 28, 3.2)

  // Tuxedo suit if solemn pallbearer
  if (hat === 'tux') {
    ctx.fillStyle = '#141923'
    ctx.fillRect(-16, -2, 32, 28)
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.moveTo(-4, -2)
    ctx.lineTo(4, -2)
    ctx.lineTo(0, 12)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#d92638'
    ctx.fillRect(-3.5, -2.5, 7, 3)
  }

  // Vertical glossy specular highlight strip
  ctx.fillStyle = 'rgba(255,255,255,.55)'
  ctx.beginPath()
  ctx.ellipse(-4.5, 3, 2.4, 21, 0.04, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  pinPath()
  ctx.strokeStyle = goldGhost ? 'rgba(255,236,140,.85)' : 'rgba(25,30,48,.65)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  // Expressive 90s CGI face on the head (y ~ -22)
  if (mood === 'ko') {
    // X-eyes dizzy cartoon knock-out
    ctx.strokeStyle = '#121520'
    ctx.lineWidth = 1.8
    for (const sx of [-3.5, 3.5]) {
      ctx.beginPath()
      ctx.moveTo(sx - 2, -23)
      ctx.lineTo(sx + 2, -19)
      ctx.moveTo(sx + 2, -23)
      ctx.lineTo(sx - 2, -19)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.arc(0, -15.5, 2.4, 0, Math.PI * 2)
    ctx.stroke()
  } else if (hat === 'shades' || mood === 'cool') {
    // Reflective cool shades
    ctx.fillStyle = '#0c1224'
    ctx.fillRect(-7.5, -24.5, 6.5, 4.4)
    ctx.fillRect(1, -24.5, 6.5, 4.4)
    ctx.fillStyle = '#48f5ff'
    ctx.fillRect(-6.5, -23.8, 2.2, 1.5)
    ctx.fillRect(2, -23.8, 2.2, 1.5)
    ctx.strokeStyle = '#ffd54a'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(-1, -22.5)
    ctx.lineTo(1, -22.5)
    ctx.stroke()
    // Confident smirk
    ctx.strokeStyle = '#121520'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(1, -17.5, 3.2, 0.15, Math.PI * 0.78)
    ctx.stroke()
  } else {
    // Big glossy googly CGI eyes
    for (const sx of [-3.4, 3.4]) {
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.ellipse(sx, -22, 2.8, mood === 'panic' ? 3.8 : 3.0, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#151926'
      ctx.lineWidth = 0.8
      ctx.stroke()
      ctx.fillStyle = '#0b0d14'
      ctx.beginPath()
      ctx.arc(sx + (mood === 'angry' ? -sx * 0.12 : 0), -22, mood === 'panic' ? 1.1 : 1.5, 0, Math.PI * 2)
      ctx.fill()
    }
    if (mood === 'angry') {
      ctx.strokeStyle = '#141722'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(-6.5, -26.5)
      ctx.lineTo(-1, -24)
      ctx.moveTo(6.5, -26.5)
      ctx.lineTo(1, -24)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(0, -14.5, 3.2, Math.PI * 1.15, Math.PI * 1.85)
      ctx.stroke()
    } else if (mood === 'panic' || mood === 'cry') {
      ctx.fillStyle = '#2d0610'
      ctx.beginPath()
      ctx.ellipse(0, -16, 3.2, 4.1, 0, 0, Math.PI * 2)
      ctx.fill()
      if (mood === 'cry') {
        ctx.fillStyle = '#4ef2ff'
        ctx.beginPath()
        ctx.ellipse(-8.5, -19, 3.4, 1.4, -0.35, 0, Math.PI * 2)
        ctx.ellipse(8.5, -19, 3.4, 1.4, 0.35, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (mood === 'deadpan') {
      ctx.strokeStyle = '#151926'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(-3, -16.5)
      ctx.lineTo(3, -16.5)
      ctx.stroke()
    } else {
      ctx.strokeStyle = '#151926'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.arc(0, -18, 3.4, 0.15, Math.PI - 0.15)
      ctx.stroke()
    }
  }

  // Optional hats
  if (hat === 'pilgrim') {
    ctx.fillStyle = '#171a24'
    ctx.fillRect(-10, -31, 20, 3.5)
    ctx.fillRect(-6.5, -42, 13, 11)
    ctx.fillStyle = '#ffd54a'
    ctx.fillRect(-2.5, -34.5, 5, 3.5)
  } else if (hat === 'dunce') {
    ctx.fillStyle = '#fff5d6'
    ctx.beginPath()
    ctx.moveTo(0, -49)
    ctx.lineTo(8, -29)
    ctx.lineTo(-8, -29)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle = '#ff3870'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.fillStyle = '#ff3870'
    ctx.font = 'bold 8px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('D', 0, -33)
  } else if (hat === 'halo' || mood === 'angel') {
    ctx.strokeStyle = '#ffe96b'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.ellipse(0, -35, 8.5, 2.8, 0, 0, Math.PI * 2)
    ctx.stroke()
    // Tiny golden harp in hand
    ctx.strokeStyle = '#ffd242'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(13, -10)
    ctx.lineTo(13, 4)
    ctx.lineTo(22, 0)
    ctx.quadraticCurveTo(21, -11, 13, -10)
    ctx.stroke()
  }

  ctx.restore()
}

function drawChromeWordArt(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tIn: number,
  opts?: {
    size?: number
    hueTop?: string
    hueMid?: string
    hueBot?: string
    extrudeCol?: string
    subtitle?: string
    tilt?: number
    splitGap?: number
  },
): void {
  const prog = clamp(tIn, 0, 1)
  if (prog <= 0.001) return

  const scale = easeOutBack(prog)
  const size = opts?.size ?? 44
  const hueTop = opts?.hueTop ?? '#ffffff'
  const hueMid = opts?.hueMid ?? '#38d8ff'
  const hueBot = opts?.hueBot ?? '#ffdd55'
  const extrudeCol = opts?.extrudeCol ?? '#161038'
  const tilt = (opts?.tilt ?? -0.05) + (1 - easeOutCubic(prog)) * 0.45
  const splitGap = opts?.splitGap ?? 0

  const renderLabel = (label: string, ox: number, oy: number, rotDelta: number) => {
    ctx.save()
    ctx.translate(x + ox, y + oy)
    ctx.rotate(tilt + rotDelta)
    ctx.scale(scale, scale)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = `italic 900 ${size}px Impact, "Arial Black", sans-serif`

    // 9-layer 3D metallic extrusion stack
    const depth = 9
    for (let d = depth; d >= 1; d--) {
      ctx.fillStyle = d === depth ? '#060312' : extrudeCol
      ctx.fillText(label, d * 0.9, d * 1.15)
    }

    // Classic 1998 chrome horizon reflection face gradient
    const face = ctx.createLinearGradient(0, -size * 0.52, 0, size * 0.52)
    face.addColorStop(0, hueTop)
    face.addColorStop(0.36, hueMid)
    face.addColorStop(0.5, '#191438')
    face.addColorStop(0.62, hueBot)
    face.addColorStop(1, '#ffffff')
    ctx.fillStyle = face
    ctx.fillText(label, 0, 0)

    // Gleaming bevel outline
    ctx.lineWidth = 2.2
    ctx.strokeStyle = '#ffffff'
    ctx.strokeText(label, 0, 0)
    ctx.lineWidth = 1
    ctx.strokeStyle = '#09071a'
    ctx.strokeText(label, 0, 0)
    ctx.restore()
  }

  if (splitGap > 0.5) {
    const mid = Math.floor(text.length / 2)
    const leftText = text.slice(0, mid)
    const rightText = text.slice(mid)
    const spread = splitGap + size * 0.56
    renderLabel(leftText, -spread, 0, -0.1)
    renderLabel(rightText, spread, 0, 0.1)
  } else {
    renderLabel(text, 0, 0, 0)
  }

  // Optional 90s broadcast chrome pill subtitle
  if (opts?.subtitle && prog > 0.35) {
    ctx.save()
    ctx.globalAlpha = clamp((prog - 0.35) / 0.35, 0, 1)
    ctx.font = '900 17px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const sub = opts.subtitle.toUpperCase()
    const tw = Math.min(320, Math.max(110, sub.length * 10.5 + 22))
    ctx.fillStyle = 'rgba(8,12,26,.86)'
    ctx.strokeStyle = hueBot
    ctx.lineWidth = 1.6
    drawRoundRect(ctx, x - tw * 0.5, y + size * 0.64, tw, 26, 5)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fff9df'
    ctx.fillText(sub, x, y + size * 0.64 + 14, tw - 14)
    ctx.restore()
  }

  // Animated 8-point lens flare glinting off the WordArt
  if (prog > 0.45) {
    const glintX = x + lerp(-size * 1.4, size * 1.4, (prog - 0.45) / 0.55)
    drawLensFlare(ctx, glintX, y - size * 0.25, 22, hueBot, 0.92)
  }
}

// ============================================================================
// The 9 Unhinged Surreal 90s Bowling-Alley Mini-Movies
// ============================================================================

function renderClear(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, opts?: BowlingScreenOpts): number {
  const hy = h * 0.44
  drawSkyGradient(ctx, w, hy, [
    [0, '#1e0b54'],
    [0.52, '#a3269c'],
    [1, '#ffb35c'],
  ])
  drawPerspectiveChecker(ctx, w, h, hy, t * 0.6, '#23c464', '#168f48', 'rgba(255,195,120,.45)', 12, 10)

  const cx = w * 0.5
  const impactT = 0.52
  const boom = clamp((t - impactT) / 0.42, 0, 1)

  // Red-and-white checkered picnic blanket
  if (boom < 0.25) {
    ctx.save()
    ctx.translate(cx, h * 0.72)
    ctx.scale(1 + boom * 1.5, 0.46 + boom * 0.4)
    ctx.rotate(boom * 0.8)
    for (let r = -2; r < 2; r++) {
      for (let c = -3; c < 3; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ff3344' : '#ffffff'
        ctx.fillRect(c * 14, r * 14, 14, 14)
      }
    }
    ctx.restore()
  }

  // Ominous swelling orbital shadow before impact
  if (t > 0.2 && t < impactT + 0.08) {
    const sh = clamp((t - 0.2) / (impactT - 0.2), 0, 1)
    ctx.fillStyle = `rgba(6,4,18,${0.2 + sh * 0.62})`
    ctx.beginPath()
    ctx.ellipse(cx, h * 0.73, 18 + sh * 86, 7 + sh * 32, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // Ten picnicking pins -> radial shrapnel fireworks explosion!
  for (let i = 0; i < 10; i++) {
    const row = i < 1 ? 0 : i < 3 ? 1 : i < 6 ? 2 : 3
    const col = i - (row * (row + 1)) / 2
    const baseX = cx + (col - row * 0.5) * 28
    const baseY = h * 0.62 + row * 12
    const ang = ((i / 10) * Math.PI * 2 - Math.PI * 0.85) + 0.15
    const px = boom > 0 ? baseX + Math.cos(ang) * boom * 195 : baseX
    const py = boom > 0 ? baseY + Math.sin(ang) * boom * 145 - Math.sin(boom * Math.PI) * 58 : baseY
    const rot = boom > 0 ? boom * (i % 2 === 0 ? 11 : -11) : Math.sin(t * 14 + i) * 0.12
    const mood: PinMood = boom > 0 ? 'ko' : t > 0.3 ? 'panic' : 'happy'
    drawGlossyPin(ctx, px, py, 0.56 + row * 0.06, {
      rot,
      mood,
      armWave: t * 18 + i,
    })
  }

  // Gigantic chrome 16-lb aviator bowling ball plummeting from orbit!
  if (t > 0.38) {
    const fall = clamp((t - 0.38) / (impactT - 0.38), 0, 1)
    const by = fall < 1 ? lerp(-70, h * 0.69, fall * fall) : h * 0.69 - Math.sin(clamp((t - impactT) * 9, 0, Math.PI)) * 14
    const br = lerp(26, 52, easeOutCubic(fall))
    if (fall < 1) {
      // Orbital reentry fire cone
      const cone = ctx.createLinearGradient(cx, by - 95, cx, by)
      cone.addColorStop(0, 'rgba(255,90,0,0)')
      cone.addColorStop(1, 'rgba(255,220,90,.82)')
      ctx.fillStyle = cone
      ctx.beginPath()
      ctx.moveTo(cx - br * 0.85, by)
      ctx.lineTo(cx, by - 110)
      ctx.lineTo(cx + br * 0.85, by)
      ctx.closePath()
      ctx.fill()
    }
    drawChromeBall(ctx, cx, by, br, {
      tint: '#e8f4ff',
      midTint: '#3e548a',
      darkTint: '#090e22',
      decor: 'aviators',
    })
  }

  // Radial detonation flash & picnic fireworks
  if (boom > 0 && boom < 0.75) {
    const flashA = 1 - boom / 0.75
    drawStarburst(ctx, cx, h * 0.7, 30 + boom * 135, 16 + boom * 68, 12, `rgba(255,235,90,${flashA * 0.85})`, `rgba(255,65,45,${flashA})`)
    drawLensFlare(ctx, cx, h * 0.68, 70 * flashA, '#ffe45e', flashA)
  }

  drawChromeWordArt(ctx, opts?.headline ?? 'ALL TEN!!', cx, h * 0.23, (t - 0.46) / 0.28, {
    size: 44,
    hueTop: '#ffffff',
    hueMid: '#ffef6b',
    hueBot: '#ff5238',
    extrudeCol: '#240b42',
    subtitle: opts?.subtitle ?? 'TEN PINS. ZERO NEXT OF KIN.',
  })

  return boom > 0 && boom < 0.25 ? 1 - boom * 4 : 0
}

function renderTurkey(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, opts?: BowlingScreenOpts): number {
  const hy = h * 0.42
  drawSkyGradient(ctx, w, hy, [
    [0, '#07021c'],
    [0.6, '#260852'],
    [1, '#78146e'],
  ])
  // Retro synth stars
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#6ef7ff' : '#ffffff'
    ctx.fillRect(hash01(i * 19 + 1) * w, hash01(i * 31 + 2) * hy * 0.85, 2, 2)
  }
  drawVaporLaserGrid(ctx, w, h, hy, t * 4.2)

  // Colossal Glossy Chrome MECHA-TURKEY towering center-back (clear below top WordArt banner!)
  const tx = w * 0.5 + Math.sin(t * 9) * 8
  const ty = h * 0.61 - Math.abs(Math.sin(t * 14)) * 5

  // Fanned bowling-pin tail feathers!
  const featherCols = ['#ff3355', '#ffbe30', '#38f5ff', '#ff4df0', '#38f5ff', '#ffbe30', '#ff3355']
  for (let i = 0; i < 7; i++) {
    const ang = -1.15 + (i / 6) * 2.3
    ctx.save()
    ctx.translate(tx, ty + 6)
    ctx.rotate(ang)
    drawGlossyPin(ctx, 0, -56, 0.92, { mood: 'deadpan', goldGhost: i % 2 === 1 })
    ctx.fillStyle = featherCols[i]
    ctx.globalAlpha = 0.28
    ctx.fillRect(-10, -82, 20, 48)
    ctx.restore()
  }

  // Chrome bowling-ball torso
  drawChromeBall(ctx, tx, ty + 8, 40, { tint: '#fff2cc', midTint: '#7a4526', darkTint: '#1f0d09' })

  // Mecha-Turkey neck + terminator visor head
  ctx.fillStyle = '#b9c6db'
  ctx.fillRect(tx - 9, ty - 42, 18, 28)
  drawChromeBall(ctx, tx, ty - 42, 18, { tint: '#ffffff', midTint: '#55688a', darkTint: '#131b2e' })
  // Glowing red Terminator visor
  ctx.fillStyle = '#ff1938'
  ctx.fillRect(tx - 15, ty - 48, 30, 8)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(tx - 10 + Math.sin(t * 24) * 8, ty - 46, 8, 4)
  // Metallic beak & red wattle
  ctx.fillStyle = '#ffcf38'
  ctx.beginPath()
  ctx.moveTo(tx - 7, ty - 38)
  ctx.lineTo(tx + 7, ty - 38)
  ctx.lineTo(tx, ty - 28)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#e81e36'
  ctx.beginPath()
  ctx.ellipse(tx + 6, ty - 31, 4.5, 7, 0.2, 0, Math.PI * 2)
  ctx.fill()

  // Sweeping prismatic rainbow laser beams firing across the vaporwave grid!
  const laserOn = t > 0.26
  if (laserOn) {
    const sweep = Math.sin((t - 0.26) * 14) * w * 0.44
    const targetX = w * 0.5 + sweep
    const targetY = h * 0.88
    const colors = ['#ff2442', '#ffae24', '#fff038', '#38ff7a', '#35e8ff', '#cf42ff']
    ctx.save()
    for (let i = 0; i < colors.length; i++) {
      ctx.strokeStyle = colors[i]
      ctx.lineWidth = 4.5 - i * 0.4
      ctx.beginPath()
      ctx.moveTo(tx, ty - 44)
      ctx.lineTo(targetX + (i - 2.5) * 7, targetY)
      ctx.stroke()
    }
    ctx.restore()
    drawStarburst(ctx, targetX, targetY, 22, 9, 8, '#fff799', '#ff2442')
    drawLensFlare(ctx, tx, ty - 44, 28, '#ff2e4d', 0.95)
  }

  // Three terrified bowling pins in pilgrim hats sprinting for their lives!
  for (let i = 0; i < 3; i++) {
    const px = w * (0.22 + i * 0.28) + Math.sin(t * 16 + i * 2) * 12
    const py = h * 0.78 + Math.sin(t * 22 + i) * 4
    drawGlossyPin(ctx, px, py, 0.84, {
      mood: 'panic',
      hat: 'pilgrim',
      armWave: t * 28 + i * 2,
      legRun: t * 32 + i * 2.1,
    })
  }

  drawChromeWordArt(ctx, opts?.headline ?? 'TURKEY!!', w * 0.5, h * 0.15, (t - 0.32) / 0.3, {
    size: 40,
    hueTop: '#ffffff',
    hueMid: '#ffe252',
    hueBot: '#ff3d8b',
    extrudeCol: '#290744',
    subtitle: opts?.subtitle ?? 'THREE IN A ROW. GET STUFFED.',
  })

  return laserOn && t < 0.44 ? 0.65 : 0
}

function renderDeath(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, opts?: BowlingScreenOpts): number {
  const hy = h * 0.42
  const hitT = 0.24
  const xrayEnd = 0.42
  const inXray = t >= hitT && t < xrayEnd
  const afterHit = clamp((t - hitT) / (1 - hitT), 0, 1)
  const afterXray = clamp((t - xrayEnd) / (1 - xrayEnd), 0, 1)

  if (inXray) {
    // --- BEAT 2: HIGH-CONTRAST X-RAY IMPACT FREEZE ---
    const xt = (t - hitT) / (xrayEnd - hitT)
    const shake = (1 - xt) * 5
    const sx = Math.sin(t * 170) * shake
    const sy = Math.cos(t * 140) * shake

    ctx.save()
    ctx.translate(sx, sy)
    // Clinical X-ray dark cyan-cobalt film background
    const bg = ctx.createRadialGradient(w * 0.48, h * 0.56, 12, w * 0.48, h * 0.56, w * 0.72)
    bg.addColorStop(0, '#0c3b54')
    bg.addColorStop(0.55, '#041726')
    bg.addColorStop(1, '#01060c')
    ctx.fillStyle = bg
    ctx.fillRect(-10, -10, w + 20, h + 20)

    // Subtle film radiograph grid
    ctx.strokeStyle = 'rgba(110,235,255,.12)'
    ctx.lineWidth = 1
    for (let x = 0; x < w; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke()
    }
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke()
    }

    // X-ray impact shockwave rings
    for (let i = 0; i < 3; i++) {
      const rr = 22 + xt * (68 + i * 28)
      ctx.strokeStyle = i === 0 ? '#ffffff' : '#58f3ff'
      ctx.globalAlpha = (1 - xt) * (0.9 - i * 0.25)
      ctx.lineWidth = 3.5 - i * 0.9
      ctx.beginPath()
      ctx.arc(w * 0.46, h * 0.58, rr, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    // Incoming X-ray bowling ball core (glowing dense sphere + 3 black finger tunnels)
    const bx = lerp(w * 0.31, w * 0.41, easeOutCubic(xt))
    const by = h * 0.59
    ctx.save()
    ctx.shadowColor = '#66f7ff'
    ctx.shadowBlur = 18
    const ballG = ctx.createRadialGradient(bx - 6, by - 6, 4, bx, by, 30)
    ballG.addColorStop(0, '#ffffff')
    ballG.addColorStop(0.55, '#68f2ff')
    ballG.addColorStop(1, '#10587a')
    ctx.fillStyle = ballG
    ctx.beginPath()
    ctx.arc(bx, by, 29, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.fillStyle = '#02121f'
    for (const [ox, oy] of [[-5, -7], [5, -7], [0, 6]]) {
      ctx.beginPath(); ctx.arc(bx + ox, by + oy, 3.8, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()

    // Glowing X-ray skeleton batter pin bending violently backward on impact!
    const px = w * 0.56 + xt * 18
    const py = h * 0.61
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(0.18 + xt * 0.48)
    // Ghostly translucent tissue silhouette
    ctx.fillStyle = 'rgba(85,235,255,.16)'
    ctx.beginPath()
    ctx.ellipse(0, 14, 21, 36, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, -34, 15, 0, Math.PI * 2)
    ctx.fill()
    // Glowing white-cyan bones: skull, fractured spine & snapping ribs!
    ctx.strokeStyle = '#e8ffff'
    ctx.fillStyle = '#e8ffff'
    ctx.shadowColor = '#4cf2ff'
    ctx.shadowBlur = 12
    // Skull + rattling jaw + X eye sockets
    ctx.beginPath(); ctx.arc(0, -35, 11.5, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#031524'
    ctx.beginPath(); ctx.arc(-4.2, -36, 2.8, 0, Math.PI * 2); ctx.arc(4.2, -36, 2.8, 0, Math.PI * 2); ctx.fill()
    ctx.fillRect(-4, -27, 8, 2.5)
    // Spine vertebrae
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(0, -22)
    ctx.quadraticCurveTo(8 + xt * 12, 6, 2, 42)
    ctx.stroke()
    // 5 ribs cracking outward!
    ctx.lineWidth = 2.6
    for (let r = 0; r < 5; r++) {
      const ry = -12 + r * 8.5
      const crack = r === 2 || r === 3 ? xt * 12 : xt * 3
      ctx.beginPath()
      ctx.moveTo(-12 - crack * 0.5, ry + crack * 0.4)
      ctx.quadraticCurveTo(0, ry - 2, 13 + crack, ry + crack * 0.5)
      ctx.stroke()
    }
    // Fractured crimson bone-snap star right at the ribcage impact point
    ctx.shadowBlur = 0
    drawStarburst(ctx, -10, 6, 22, 8, 7, '#ffffff', '#ff2947')
    ctx.restore()

    // Radiograph corner metadata (below VCR OSD cleanly)
    ctx.fillStyle = '#7bf5ff'
    ctx.font = 'bold 10px monospace'
    ctx.textAlign = 'left'
    ctx.fillText('DBL MED-CAM // 16-LB IMPACT', 12, h - 14)
    ctx.textAlign = 'right'
    ctx.fillText('STAT: FATAL', w - 12, h - 14)
    ctx.restore()
    return xt < 0.35 ? 0.85 : 0.25
  }

  // --- BEAT 1 & BEAT 3: NOIR NIGHT STADIUM + EMERGENCY STROBES + CRIME SCENE ---
  drawSkyGradient(ctx, w, hy, [
    [0, '#04070f'],
    [0.55, '#0c1629'],
    [1, '#1a2334'],
  ])
  drawPerspectiveChecker(ctx, w, h, hy, 0, '#1e222e', '#141720', 'rgba(255,60,84,.22)', 10, 9)

  // Stadium rain streaks for noir atmosphere
  ctx.save()
  ctx.strokeStyle = 'rgba(185,215,245,.18)'
  ctx.lineWidth = 1
  for (let i = 0; i < 28; i++) {
    const rx = ((i * 37 + t * 220) % (w + 40)) - 20
    const ry = ((i * 53 + t * 380) % (h + 30)) - 15
    ctx.beginPath()
    ctx.moveTo(rx, ry)
    ctx.lineTo(rx - 5, ry + 16)
    ctx.stroke()
  }
  ctx.restore()

  // Alternating red/blue emergency police/ambulance strobes after impact
  if (t >= xrayEnd) {
    const strobeRed = Math.floor(t * 14) % 2 === 0
    ctx.save()
    const redGlow = ctx.createRadialGradient(w * 0.16, h * 0.26, 6, w * 0.16, h * 0.26, w * 0.56)
    redGlow.addColorStop(0, strobeRed ? 'rgba(255,34,66,.48)' : 'rgba(255,34,66,.08)')
    redGlow.addColorStop(1, 'rgba(255,34,66,0)')
    ctx.fillStyle = redGlow
    ctx.fillRect(0, 0, w, h)

    const blueGlow = ctx.createRadialGradient(w * 0.84, h * 0.26, 6, w * 0.84, h * 0.26, w * 0.56)
    blueGlow.addColorStop(0, !strobeRed ? 'rgba(42,148,255,.46)' : 'rgba(42,148,255,.08)')
    blueGlow.addColorStop(1, 'rgba(42,148,255,0)')
    ctx.fillStyle = blueGlow
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
  }

  // Glowing EKG Heartbeat -> Crimson Flatline Monitor across upper backdrop
  ctx.save()
  ctx.fillStyle = 'rgba(4,9,16,.72)'
  ctx.fillRect(0, 14, w, 34)
  ctx.strokeStyle = 'rgba(255,255,255,.08)'
  ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(0, 31); ctx.lineTo(w, 31); ctx.stroke()
  const flat = t >= xrayEnd
  const ekgCol = flat ? '#ff2947' : '#32ff8e'
  ctx.strokeStyle = ekgCol
  ctx.shadowColor = ekgCol
  ctx.shadowBlur = 8
  ctx.lineWidth = 2.2
  ctx.beginPath()
  const sweepX = flat ? w : clamp(t / hitT, 0, 1) * w * 0.92
  for (let x = 0; x <= sweepX; x += 3) {
    let y = 31
    if (!flat) {
      const ph = ((x * 0.095 - t * 22) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)
      if (ph > 2.6 && ph < 2.95) y -= 12
      else if (ph >= 2.95 && ph < 3.2) y += 8
      else if (ph >= 3.2 && ph < 3.45) y -= 4
    } else if (x < w * 0.24) {
      const ph = (x * 0.14) % (Math.PI * 2)
      if (ph > 2.6 && ph < 3.0) y -= 11 * (1 - x / (w * 0.24))
    }
    if (x === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.fillStyle = ekgCol
  ctx.font = 'bold 10px monospace'
  ctx.textAlign = 'right'
  ctx.fillText(flat ? '0 BPM // FLATLINE' : '168 BPM', w - 10, 27)
  ctx.restore()

  if (t < hitT) {
    // Menacing heavy obsidian bowling ball screaming straight in at home plate
    const bx = lerp(-36, w * 0.39, easeOutCubic(t / hitT))
    // Crimson speed-streak behind the inside pitch
    const streak = ctx.createLinearGradient(0, h * 0.68, bx, h * 0.68)
    streak.addColorStop(0, 'rgba(255,34,66,0)')
    streak.addColorStop(1, 'rgba(255,52,78,.72)')
    ctx.fillStyle = streak
    ctx.fillRect(0, h * 0.68 - 18, bx, 36)
    drawChromeBall(ctx, bx, h * 0.68, 30, { tint: '#ffd0d6', midTint: '#40101c', darkTint: '#09040a' })
    drawGlossyPin(ctx, w * 0.56, h * 0.68, 0.96, { mood: 'panic', legRun: 0.12, armWave: t * 26 })
  } else {
    // Neon "1ST BASE →" buzzing sign on the right wall in front of the hearse headlights
    ctx.save()
    ctx.translate(w * 0.83, h * 0.6)
    ctx.fillStyle = '#09111e'
    ctx.strokeStyle = '#ff3855'
    ctx.lineWidth = 2.2
    ctx.shadowColor = '#ff3855'
    ctx.shadowBlur = 10
    ctx.fillRect(-50, -13, 100, 24)
    ctx.strokeRect(-50, -13, 100, 24)
    ctx.fillStyle = '#ffe999'
    ctx.font = 'italic 900 13px Impact, "Arial Black", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('1ST BASE  \u2192', 0, 3)
    ctx.restore()

    // Glowing white chalk outline left behind on dark home plate!
    ctx.save()
    ctx.translate(w * 0.29, h * 0.78)
    ctx.scale(1, 0.48)
    ctx.strokeStyle = 'rgba(245,250,255,.82)'
    ctx.lineWidth = 2.6
    ctx.setLineDash?.([5, 3])
    ctx.beginPath()
    ctx.arc(-28, 0, 11, 0, Math.PI * 2)
    ctx.moveTo(-16, -5); ctx.lineTo(14, -14); ctx.lineTo(36, -6)
    ctx.moveTo(-16, 5); ctx.lineTo(14, 14); ctx.lineTo(34, 9)
    ctx.moveTo(-8, -7); ctx.lineTo(-2, -26)
    ctx.moveTo(-8, 7); ctx.lineTo(-1, 25)
    ctx.stroke()
    ctx.restore()

    // Matte-black stadium hearse-cart hauling the limp batter pin toward 1ST BASE!
    const cartX = lerp(w * 0.36, w * 0.86, easeOutCubic(afterXray))
    const cartY = h * 0.73
    ctx.save()
    ctx.translate(cartX, cartY)
    // Limp KO pin strapped onto the rear flatbed
    drawGlossyPin(ctx, -28, -14, 0.72, { rot: Math.PI * 0.5, mood: 'ko' })
    // Hearse-cart chassis (glossy midnight black + chrome trim)
    ctx.fillStyle = '#0e131d'
    ctx.strokeStyle = '#6c7c96'
    ctx.lineWidth = 1.6
    ctx.fillRect(-52, -10, 88, 22)
    ctx.strokeRect(-52, -10, 88, 22)
    // Cab + tinted windshield
    ctx.fillStyle = '#151c2b'
    ctx.fillRect(6, -30, 30, 22)
    ctx.fillStyle = '#38c7ff'
    ctx.globalAlpha = 0.45
    ctx.fillRect(20, -26, 13, 12)
    ctx.globalAlpha = 1
    // Spinning crimson roof beacon
    const beaconOn = Math.floor(t * 18) % 2 === 0
    ctx.fillStyle = beaconOn ? '#ff2442' : '#7a1020'
    ctx.fillRect(14, -36, 10, 6)
    if (beaconOn) drawLensFlare(ctx, 19, -34, 18, '#ff2442', 0.9)
    // Headlight beam forward
    const beam = ctx.createLinearGradient(36, -2, 92, 6)
    beam.addColorStop(0, 'rgba(255,244,186,.55)')
    beam.addColorStop(1, 'rgba(255,244,186,0)')
    ctx.fillStyle = beam
    ctx.beginPath()
    ctx.moveTo(36, -4); ctx.lineTo(94, -14); ctx.lineTo(94, 14); ctx.lineTo(36, 6)
    ctx.closePath(); ctx.fill()
    // Rolling wheels
    for (const wx of [-34, 22]) {
      ctx.fillStyle = '#06080d'
      ctx.beginPath(); ctx.arc(wx, 13, 10, 0, Math.PI * 2); ctx.fill()
      ctx.fillStyle = '#cfd9e8'
      ctx.beginPath(); ctx.arc(wx, 13, 4.2, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()

    // Yellow/black diagonal CRIME SCENE TAPE snapping across the bottom!
    const tapeIn = easeOutBack(clamp((t - 0.46) / 0.16, 0, 1))
    if (tapeIn > 0.01) {
      ctx.save()
      ctx.translate(w * 0.5, h * 0.91)
      ctx.rotate(-0.045)
      ctx.scale(tapeIn, 1)
      ctx.fillStyle = '#ffd426'
      ctx.fillRect(-w * 0.6, -10, w * 1.2, 20)
      ctx.fillStyle = '#0b0e14'
      ctx.font = '900 10px "Arial Black", Impact, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('CAUTION  //  DEAD BALL  //  TAKE YOUR BASE  //  PLAY CONTINUES  //  CAUTION', 0, 4)
      ctx.restore()
    }

    // Heavy metallic chrome-and-blood-red WordArt slamming cleanly in upper-middle band
    drawChromeWordArt(ctx, opts?.headline ?? 'KILLED BY PITCH', w * 0.5, h * 0.34, (t - 0.48) / 0.26, {
      size: 32,
      hueTop: '#ffffff',
      hueMid: '#ffd6d6',
      hueBot: '#ff2947',
      extrudeCol: '#1b050b',
      subtitle: opts?.subtitle ?? 'TAKE YOUR BASE · CORONER NOTIFIED',
      tilt: -0.025,
    })

    // Hard gritty red ink rubber stamp ("DEAD ON 1ST") slamming cleanly on left side above chalk outline
    const stampT = clamp((t - 0.64) / 0.12, 0, 1)
    if (stampT > 0) {
      ctx.save()
      const sScale = lerp(2.1, 1, easeOutCubic(stampT))
      ctx.translate(w * 0.25, h * 0.62)
      ctx.rotate(-0.14)
      ctx.scale(sScale, sScale)
      ctx.globalAlpha = clamp(stampT * 1.4, 0, 0.94)
      ctx.strokeStyle = '#ff2b47'
      ctx.fillStyle = 'rgba(20,4,9,.78)'
      ctx.lineWidth = 2.5
      ctx.fillRect(-58, -12, 116, 24)
      ctx.strokeRect(-58, -12, 116, 24)
      ctx.fillStyle = '#ff3855'
      ctx.font = '900 12px Impact, "Arial Black", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('DEAD ON 1ST', 0, 4)
      ctx.restore()
    }
  }

  return t >= hitT && t < hitT + 0.08 ? 0.75 : 0
}

function renderFoul(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, opts?: BowlingScreenOpts): number {
  // Deep acid-emerald void
  const bg = ctx.createRadialGradient(w * 0.34, h * 0.6, 10, w * 0.34, h * 0.6, w * 0.82)
  bg.addColorStop(0, '#a8ff3e')
  bg.addColorStop(0.24, '#13a84f')
  bg.addColorStop(0.62, '#093026')
  bg.addColorStop(1, '#040c12')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Swirling radioactive-green vortex drain spiral
  const vx = w * 0.34
  const vy = h * 0.62
  ctx.save()
  ctx.translate(vx, vy)
  ctx.rotate(t * 9.5)
  for (let arm = 0; arm < 6; arm++) {
    ctx.rotate(Math.PI / 3)
    ctx.strokeStyle = arm % 2 === 0 ? '#baff42' : '#26ff9a'
    ctx.lineWidth = 4
    ctx.beginPath()
    for (let s = 0; s < 24; s++) {
      const a = s * 0.25
      const r = s * 4.4
      const sx = Math.cos(a) * r
      const sy = Math.sin(a) * r * 0.65
      if (s === 0) ctx.moveTo(sx, sy)
      else ctx.lineTo(sx, sy)
    }
    ctx.stroke()
  }
  ctx.fillStyle = '#03120c'
  ctx.beginPath()
  ctx.ellipse(0, 0, 24, 15, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  // Weeping dunce-cap pin spiralling down into the shame drain!
  const drain = clamp(t * 1.15, 0, 0.94)
  const spiralAng = t * 14
  const spiralR = lerp(74, 4, drain)
  const px = vx + Math.cos(spiralAng) * spiralR
  const py = vy + Math.sin(spiralAng) * spiralR * 0.62
  drawGlossyPin(ctx, px, py, lerp(1.02, 0.24, drain), {
    rot: spiralAng * 0.9,
    mood: 'cry',
    hat: 'dunce',
    armWave: t * 30,
  })

  // Giant laughing chrome bowling ball pointing at the shame drain!
  const laughBounce = Math.abs(Math.sin(t * 24)) * 7
  const bx = w * 0.74
  const by = h * 0.62 - laughBounce
  drawChromeBall(ctx, bx, by, 44, {
    tint: '#d9ffe6',
    midTint: '#2b6b5c',
    darkTint: '#081b1a',
    decor: 'laughing',
  })
  // Pointing cartoon white glove
  ctx.save()
  ctx.translate(bx - 52, by + 6)
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#111622'
  ctx.lineWidth = 1.6
  drawRoundRect(ctx, -24, -6, 26, 10, 5)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 2, 10, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.restore()

  // The ball follows the pin down with a one-finger salute.
  if(t>.36){
    ctx.save()
    ctx.translate(bx-55,by+4)
    ctx.rotate(Math.sin(t*24)*.18)
    ctx.fillStyle='#fff9e1';ctx.strokeStyle='#122039';ctx.lineWidth=2
    drawRoundRect(ctx,-6,-38,12,34,6);ctx.fill();ctx.stroke()
    drawRoundRect(ctx,-19,-13,38,27,9);ctx.fill();ctx.stroke()
    for(const x of [-10,0,10]){
      drawRoundRect(ctx,x-5,-16,10,16,5);ctx.fill();ctx.stroke()
    }
    ctx.restore()
  }
  // Comic "HA!" bubbles
  ctx.fillStyle = '#d4ff47'
  ctx.font = 'italic 900 16px Impact, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('HA!', bx - 22, by - 50 - Math.sin(t * 18) * 5)
  ctx.fillText('HA!', bx + 26, by - 44 + Math.cos(t * 18) * 5)

  drawChromeWordArt(ctx, opts?.headline ?? 'GUTTER!!', w * 0.5, h * 0.25, (t - 0.2) / 0.3, {
    size: 46,
    hueTop: '#ffffff',
    hueMid: '#a8ff3e',
    hueBot: '#22d47b',
    extrudeCol: '#092b1a',
    subtitle: opts?.subtitle ?? 'EVEN THE TOILET SPAT IT BACK.',
    tilt: Math.sin(t * 16) * 0.08,
  })

  return 0
}

function renderSplit(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, opts?: BowlingScreenOpts): number {
  const hy = h * 0.42
  drawSkyGradient(ctx, w, hy, [
    [0, '#070a24'],
    [0.55, '#192a66'],
    [1, '#26c2e8'],
  ])

  const boltT = 0.28
  const crack = clamp((t - boltT) / 0.38, 0, 1)
  const chasm = easeOutCubic(crack) * 44

  // Bottomless neon-magenta abyss behind the cracked marble slabs
  ctx.fillStyle = '#090314'
  ctx.fillRect(0, hy, w, h - hy)
  if (chasm > 1) {
    const glow = ctx.createLinearGradient(w * 0.5 - chasm, hy, w * 0.5 + chasm, hy)
    glow.addColorStop(0, '#ff269a')
    glow.addColorStop(0.5, '#120324')
    glow.addColorStop(1, '#2cf2ff')
    ctx.fillStyle = glow
    ctx.fillRect(w * 0.5 - chasm * 1.4, hy, chasm * 2.8, h - hy)
  }

  // Glossy black-and-ivory perspective marble checkerboard splitting apart!
  drawPerspectiveChecker(ctx, w, h, hy, 0.2, '#ede8dc', '#1c2233', 'rgba(38,194,232,.4)', 10, 10, chasm)

  // Electric cyan lightning bolt slamming down the center!
  if (t > boltT - 0.04 && t < boltT + 0.32) {
    const a = 1 - Math.abs(t - (boltT + 0.08)) / 0.24
    ctx.save()
    ctx.globalAlpha = clamp(a, 0, 1)
    ctx.strokeStyle = '#38f5ff'
    ctx.lineWidth = 10
    ctx.beginPath()
    ctx.moveTo(w * 0.5, 0)
    ctx.lineTo(w * 0.46, h * 0.22)
    ctx.lineTo(w * 0.55, h * 0.44)
    ctx.lineTo(w * 0.47, h * 0.68)
    ctx.lineTo(w * 0.52, h)
    ctx.stroke()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 3.8
    ctx.stroke()
    ctx.restore()
    drawLensFlare(ctx, w * 0.5, h * 0.58, 48 * clamp(a, 0, 1), '#38f5ff', clamp(a, 0, 1))
  }

  // Two furious pins pushed violently apart shaking tiny fists!
  const sep = lerp(24, 108, easeOutCubic(crack))
  drawGlossyPin(ctx, w * 0.5 - sep, h * 0.72, 1.0, {
    rot: 0.14 * crack,
    mood: 'angry',
    armWave: t * 28,
  })
  drawGlossyPin(ctx, w * 0.5 + sep, h * 0.72, 1.0, {
    rot: -0.14 * crack,
    mood: 'angry',
    armWave: -t * 28,
  })

  if (crack > 0.3) {
    ctx.fillStyle = '#ffe45e'
    ctx.font = 'bold 13px "Courier New", monospace'
    ctx.textAlign = 'center'
    ctx.fillText('#!@%', w * 0.5 - sep, h * 0.48 + Math.sin(t * 20) * 3)
    ctx.fillText('%$#!', w * 0.5 + sep, h * 0.48 - Math.sin(t * 20) * 3)
  }

  drawChromeWordArt(ctx, opts?.headline ?? 'SPLIT!!', w * 0.5, h * 0.26, (t - 0.34) / 0.32, {
    size: 46,
    hueTop: '#ffffff',
    hueMid: '#38f5ff',
    hueBot: '#ff42b0',
    extrudeCol: '#12082e',
    subtitle: opts?.subtitle ?? 'MOM TOOK THE GOOD BALL.',
    splitGap: easeOutCubic(clamp((t - 0.48) / 0.3, 0, 1)) * 18,
  })

  return t >= boltT && t < boltT + 0.12 ? 0.9 : 0
}

function renderHomer(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, opts?: BowlingScreenOpts): number {
  const hy = h * 0.32
  drawSkyGradient(ctx, w, hy, [
    [0, '#0a1640'],
    [0.6, '#284c9c'],
    [1, '#ff9447'],
  ])

  // Tiered ballpark bleachers filled with ecstatic wide-eyed bowling-pin spectators
  const tiers = [
    { y: h * 0.42, scale: 0.48, count: 9 },
    { y: h * 0.58, scale: 0.58, count: 8 },
    { y: h * 0.74, scale: 0.68, count: 7 },
  ]
  for (let ti = 0; ti < tiers.length; ti++) {
    ctx.fillStyle = ti % 2 === 0 ? '#1b2b44' : '#263a59'
    ctx.fillRect(0, tiers[ti].y - 10, w, 46)
    ctx.fillStyle = '#3c5478'
    ctx.fillRect(0, tiers[ti].y - 10, w, 4)
  }

  // The ticket office starts reselling seats before the ball stops.
  ctx.fillStyle='#0f192e'
  ctx.fillRect(0,h*.84,w,h*.16)
  ctx.fillStyle='#ffcf39'
  ctx.fillRect(0,h*.84,w,4)
  ctx.font='900 21px Impact, sans-serif'
  ctx.textAlign='center'
  ctx.fillText(t<.28?'SOLD OUT':t<.6?'SEATS OPENING UP…':'BUY ONE, BURY ONE FREE',w*.5,h*.952,w-20)

  // Pinball ricochet waypoints through the crowd!
  const hits: [number, number, number, string][] = [
    [w * 0.24, h * 0.56, 0.28, 'THUD'],
    [w * 0.52, h * 0.43, 0.44, 'CRACK'],
    [w * 0.78, h * 0.62, 0.6, 'THUNK'],
    [w * 0.42, h * 0.72, 0.76, 'F#@!'],
  ]

  // Draw spectators (bonked ones spin upward, neighbors wave foam fingers enthusiastically!)
  for (let ti = 0; ti < tiers.length; ti++) {
    const tier = tiers[ti]
    for (let c = 0; c < tier.count; c++) {
      const sx = ((c + 0.5) / tier.count) * w
      const sy = tier.y
      let bonkedAt = -1
      for (const [hx, hyHit, ht] of hits) {
        if (Math.hypot(sx - hx, sy - hyHit) < 34 && t >= ht) {
          bonkedAt = ht
          break
        }
      }
      if (bonkedAt >= 0) {
        const dt = t - bonkedAt
        // The empty spot gets a gravestone and an immediate price tag.
        const rise=easeOutCubic(clamp(dt/.12,0,1))
        ctx.save()
        ctx.translate(sx,sy+13)
        ctx.scale(rise,rise)
        ctx.fillStyle='#c1c8cd'
        drawRoundRect(ctx,-14,-30,28,31,8)
        ctx.fill()
        ctx.fillStyle='#171926'
        ctx.font='900 14px Impact, sans-serif'
        ctx.textAlign='center'
        ctx.fillText('RIP',0,-12)
        if(dt>.17){
          ctx.rotate(-.14)
          ctx.fillStyle='#ffe438';ctx.fillRect(-19,-17,38,19)
          ctx.fillStyle='#290818';ctx.fillText('$49',0,-3)
        }
        ctx.restore()
        drawGlossyPin(ctx, sx + Math.sin(c * 3) * dt * 98, sy - dt * 730 + dt * dt * 395, tier.scale, {
          rot: dt * 15,
          mood: 'ko',
        })
      } else {
        drawGlossyPin(ctx, sx, sy, tier.scale, {
          mood: 'happy',
          hat: (c + ti) % 2 === 0 ? 'foam' : 'none',
          armWave: t * 20 + c * 1.4,
        })
      }
    }
  }

  // Flaming chrome bowling ball pinball-bouncing across the bleachers!
  let bx = lerp(-24, hits[0][0], clamp(t / 0.28, 0, 1))
  let by = lerp(h * 0.92, hits[0][1], clamp(t / 0.28, 0, 1)) - Math.sin(clamp(t / 0.28, 0, 1) * Math.PI) * 75
  for (let i = 0; i < hits.length; i++) {
    const [hx, hyHit, ht] = hits[i]
    const next = hits[i + 1]
    if (t >= ht) {
      if (next && t < next[2]) {
        const u = (t - ht) / (next[2] - ht)
        bx = lerp(hx, next[0], u)
        by = lerp(hyHit, next[1], u) - Math.sin(u * Math.PI) * 32
      } else if (!next) {
        const u = clamp((t - ht) / 0.24, 0, 1)
        bx = hx + u * 160
        by = hyHit - u * 90
      }
    }
  }
  drawChromeBall(ctx, bx, by, 21, {
    tint: '#fff4c4',
    midTint: '#b8321c',
    darkTint: '#2b0806',
    spin: t * 26,
    decor: 'flaming',
  })

  // Arcade "+1" "+2" "+3" "BONK!" starbursts popping off bonked skulls
  let impactFlash = 0
  for (const [hx, hyHit, ht, label] of hits) {
    if (t >= ht && t < ht + 0.3) {
      const u = (t - ht) / 0.3
      if (u < 0.25) impactFlash = 0.7
      drawStarburst(ctx, hx, hyHit - u * 18, 22, 11, 8, '#ffe44d', '#d61c34')
      ctx.fillStyle = '#140c22'
      ctx.font = 'italic 900 13px Impact, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(label, hx, hyHit - u * 18 + 5)
    }
  }

  const sub =
    opts?.subtitle ??
    (opts?.count && opts.count > 0 ? `+${opts.count} DIEHARD FAN BONUS` : 'OVER THE WALL • NO NETS')
  drawChromeWordArt(ctx, opts?.headline ?? 'DIEHARD!!', w * 0.5, h * 0.22, (t - 0.36) / 0.32, {
    size: 46,
    hueTop: '#ffffff',
    hueMid: '#ffdf4d',
    hueBot: '#ff4226',
    extrudeCol: '#2e0814',
    subtitle: sub,
  })

  return impactFlash
}

function renderOut(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, opts?: BowlingScreenOpts): number {
  const hy = h * 0.36
  drawSkyGradient(ctx, w, hy, [
    [0, '#14071c'],
    [0.55, '#4d1430'],
    [1, '#b83c32'],
  ])
  drawPerspectiveChecker(ctx, w, h, hy, t * 1.4, '#c78c56', '#a86f3f', 'rgba(184,60,50,.4)', 10, 10)

  // Gleaming glowing white base bag in foreground right
  const bagX = w * 0.77
  const bagY = h * 0.8
  drawLensFlare(ctx, bagX, bagY, 34, '#ffffff', 0.65)
  ctx.save()
  ctx.translate(bagX, bagY)
  ctx.scale(1, 0.45)
  ctx.rotate(Math.PI / 4)
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#9aa8bf'
  ctx.lineWidth = 2
  ctx.fillRect(-18, -18, 36, 36)
  ctx.strokeRect(-18, -18, 36, 36)
  ctx.restore()

  // Dark pit abyss on left side of the lane
  ctx.fillStyle = '#05060c'
  ctx.fillRect(0, h * 0.55, w * 0.14, h * 0.45)

  const dropT = 0.36
  const sweepT = 0.54
  const dropP = easeOutCubic(clamp((t - dropT) / (sweepT - dropT), 0, 1))
  const sweepP = easeOutCubic(clamp((t - sweepT) / 0.34, 0, 1))

  // Heroic sweating pin sprinting toward the bag -> unceremoniously bulldozer-swept into the pit!
  const pinX =
    t < sweepT
      ? lerp(w * 0.28, w * 0.63, clamp(t / sweepT, 0, 1))
      : lerp(w * 0.63, -24, sweepP)
  const pinY = h * 0.74 - (t < sweepT ? Math.abs(Math.sin(t * 22)) * 5 : 0)
  drawGlossyPin(ctx, pinX, pinY, 1.0, {
    rot: t < sweepT ? 0.22 : -0.55 - sweepP * 2.2,
    mood: t < dropT ? 'panic' : 'ko',
    armWave: t * 28,
    legRun: t < sweepT ? t * 30 : 0,
  })

  // Colossal Chrome AMF Pinsetter Sweep Bar wearing cool mirrored sunglasses!
  const barY = lerp(-44, h * 0.62, dropP)
  const barX = lerp(w * 0.67, -40, sweepP)
  const barW = 148
  const barH = 34

  // Hydraulic steel struts
  ctx.fillStyle = '#6c7a94'
  ctx.fillRect(barX - 42, 0, 9, barY)
  ctx.fillRect(barX + 33, 0, 9, barY)

  // Gleaming chrome sweep bar
  const barG = ctx.createLinearGradient(0, barY, 0, barY + barH)
  barG.addColorStop(0, '#ffffff')
  barG.addColorStop(0.35, '#9ab0cc')
  barG.addColorStop(0.55, '#222b3d')
  barG.addColorStop(0.85, '#cfdced')
  barG.addColorStop(1, '#4b5973')
  ctx.fillStyle = barG
  ctx.strokeStyle = '#0e1320'
  ctx.lineWidth = 2
  drawRoundRect(ctx, barX - barW * 0.5, barY, barW, barH, 6)
  ctx.fill()
  ctx.stroke()

  // Cool mirrored sunglasses right on the pinsetter sweep bar!
  for (const sx of [-24, 24]) {
    const sg = ctx.createLinearGradient(0, barY + 6, 0, barY + 26)
    sg.addColorStop(0, '#4ff5ff')
    sg.addColorStop(0.5, '#12182b')
    sg.addColorStop(1, '#ff6a3d')
    ctx.fillStyle = sg
    ctx.strokeStyle = '#ffd54a'
    ctx.lineWidth = 2
    drawRoundRect(ctx, barX + sx - 18, barY + 7, 36, 19, 5)
    ctx.fill()
    ctx.stroke()
  }
  ctx.strokeStyle = '#ffd54a'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(barX - 6, barY + 14)
  ctx.lineTo(barX + 6, barY + 14)
  ctx.stroke()

  drawChromeWordArt(ctx, opts?.headline ?? 'BOWLED OUT!!', w * 0.5, h * 0.25, (t - 0.48) / 0.3, {
    size: 40,
    hueTop: '#ffffff',
    hueMid: '#ff6e54',
    hueBot: '#ff2442',
    extrudeCol: '#240712',
    subtitle: opts?.subtitle ?? 'YOU SUCK. WE HAVE TAPE.',
  })

  return t >= dropT + 0.14 && t < sweepT + 0.08 ? 0.6 : 0
}

function renderDive(ctx: CanvasRenderingContext2D, t: number, w: number, h: number, opts?: BowlingScreenOpts): number {
  const hy = h * 0.38
  drawSkyGradient(ctx, w, hy, [
    [0, '#071436'],
    [0.5, '#183f8f'],
    [1, '#36f5c8'],
  ])
  drawPerspectiveChecker(ctx, w, h, hy, t * 9.0, '#1cf0ff', '#a822ff', 'rgba(54,245,200,.55)', 12, 11)

  // Supersonic horizontal anime/90s CGI speedlines
  ctx.save()
  ctx.strokeStyle = 'rgba(255,255,255,.5)'
  ctx.lineWidth = 1.5
  for (let i = 0; i < 14; i++) {
    const sy = hy + hash01(i * 17) * (h - hy)
    const sx = ((hash01(i * 29) - t * 3.2) % 1 + 1) % 1 * w
    ctx.beginPath()
    ctx.moveTo(sx, sy)
    ctx.lineTo(sx + 48, sy)
    ctx.stroke()
  }
  ctx.restore()

  const touchT = 0.52
  const slideP = clamp(t / touchT, 0, 1)

  // Glowing white base bag on the right
  const bagX = w * 0.8
  const bagY = h * 0.72
  ctx.save()
  ctx.translate(bagX, bagY)
  ctx.scale(1, 0.45)
  ctx.rotate(Math.PI / 4)
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#36f5ff'
  ctx.lineWidth = 2.5
  ctx.fillRect(-20, -20, 40, 40)
  ctx.strokeRect(-20, -20, 40, 40)
  ctx.restore()

  // Massive chrome bowling ball slamming 1mm too late right behind the bag!
  const ballU = clamp((t - 0.14) / 0.56, 0, 1)
  const ballX = lerp(-40, w * 0.85, ballU)
  const ballY = h * 0.5 + ballU * ballU * 26
  drawChromeBall(ctx, ballX, ballY, 29, {
    tint: '#e6f0ff',
    midTint: '#2b3e6b',
    darkTint: '#080c1c',
    spin: t * 24,
  })

  // Supersonic horizontal belly-sliding pin with RAINBOW FIGHTER-JET AFTERBURNERS (in foreground!)
  const px = lerp(w * 0.16, w * 0.69, easeOutCubic(slideP))
  const py = h * 0.74
  const flameColors = ['#ff2442', '#ffae24', '#fff038', '#38ff7a', '#35e8ff', '#cf42ff']
  for (let i = 0; i < flameColors.length; i++) {
    const len = 56 + Math.sin(t * 40 + i) * 14 - i * 4
    ctx.fillStyle = flameColors[i]
    ctx.beginPath()
    ctx.moveTo(px - 24, py - 8 + i * 3)
    ctx.lineTo(px - 24 - len, py - 4 + i * 2)
    ctx.lineTo(px - 24, py - 2 + i * 3)
    ctx.closePath()
    ctx.fill()
  }
  drawGlossyPin(ctx, px, py, 1.0, {
    rot: Math.PI * 0.48,
    mood: 'cool',
    hat: 'shades',
    armWave: 0.4,
  })

  // Emerald-cyan prism shockwave on bag touch!
  if (t >= touchT && t < touchT + 0.34) {
    const u = (t - touchT) / 0.34
    ctx.save()
    ctx.strokeStyle = `rgba(56,255,190,${1 - u})`
    ctx.lineWidth = 4 * (1 - u) + 1
    ctx.beginPath()
    ctx.arc(bagX, bagY, 12 + u * 86, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    drawLensFlare(ctx, bagX, bagY, 52 * (1 - u), '#38ffbe', 1 - u)
  }

  drawChromeWordArt(ctx, opts?.headline ?? 'SAFE!!', w * 0.5, h * 0.25, (t - 0.44) / 0.3, {
    size: 48,
    hueTop: '#ffffff',
    hueMid: '#36f5ff',
    hueBot: '#3ef28f',
    extrudeCol: '#092442',
    subtitle: opts?.subtitle ?? 'LEFT YOUR NUTS AT HOME PLATE.',
  })

  return t >= touchT && t < touchT + 0.1 ? 0.7 : 0
}

// ============================================================================
// Master Frame Renderer + VHS/CRT Tracking, RGB Split & Power-Off Zap
// ============================================================================

export function renderBowlingFrame(
  ctx: CanvasRenderingContext2D,
  clip: BowlingClip,
  t: number,
  w: number,
  h: number,
  opts?: BowlingScreenOpts,
): void {
  const nt = clamp(t, 0, 1)
  const seed = opts?.seed ?? 1998

  ctx.save()
  ctx.clearRect(0, 0, w, h)

  // Keep the speaker on screen through the last line and title.
  const offStart = opts?.episode?.sound==='chopper' ? extractionOff/extractionSeconds : .915
  if (nt >= offStart) {
    const z = (nt - offStart) / (1 - offStart)
    ctx.fillStyle = '#04060a'
    ctx.fillRect(0, 0, w, h)

    if (z < 0.55) {
      const u = z / 0.55
      const bandH = Math.max(2, (1 - u) * h * 0.38)
      const bandW = w * (1 - u * 0.12)
      ctx.fillStyle = '#e8faff'
      ctx.fillRect((w - bandW) * 0.5, (h - bandH) * 0.5, bandW, bandH)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect((w - bandW) * 0.5, h * 0.5 - 1.5, bandW, 3)
    } else {
      const u = (z - 0.55) / 0.45
      const lineW = Math.max(4, (1 - u) * w * 0.88)
      const dotR = Math.max(0, (1 - u) * 14)
      ctx.fillStyle = `rgba(255,255,255,${1 - u * 0.85})`
      ctx.fillRect((w - lineW) * 0.5, h * 0.5 - 1.2, lineW, 2.4)
      if (dotR > 0.5) drawLensFlare(ctx, w * 0.5, h * 0.5, dotR * 2, '#9ef5ff', 1 - u)
    }
    ctx.restore()
    return
  }

  // Slight VHS tracking skew on initial entry (t < 0.08)
  if (nt < 0.08) {
    const jitter = (1 - nt / 0.08) * (hash01(seed + Math.floor(nt * 200)) - 0.5) * 10
    ctx.translate(jitter, 0)
  }

  let impactFlash = 0
  switch (clip) {
    case 'short': {
      const ep=opts?.episode??episodes[0]
      ctx.save()
      ctx.scale(w/360,h/270)
      ctx.lineJoin=ctx.lineCap='round'
      ctx.save()
      ep.draw(ctx,nt)
      ctx.restore()
      const feature=ep.duration>EPISODE_MS
      // The choir draws its own illuminated word in sync with the vowel.
      const onset=ep.sound==='chopper' ? extractionTitle/extractionSeconds : feature ? .755 : .63
      const appear=ep.sound==='choir'?0:clamp((nt-onset)*ep.duration/300,0,1)
      if(appear>0){
        ctx.font='italic 900 64px Impact, "Arial Black", sans-serif'
        const ratio=Math.min(1,282/ctx.measureText(ep.title).width)
        ctx.translate(176,209)
        ctx.scale(ratio,1)
        drawChromeWordArt(ctx,ep.title,0,0,appear,{
          size:64, hueMid:'#ffe363', hueBot:'#ff722d', extrudeCol:'#c51b37',tilt:-.045,
        })
      }
      ctx.restore()
      break
    }
    case 'raid':
    case 'flight': {
      const render = clip === 'raid' ? renderRaid : renderFlight
      render(ctx, nt, w, h, progress => {
        // Match the existing alley-TV finish, even on machines without Impact.
        ctx.font = 'italic 900 86px Impact, "Arial Black", sans-serif'
        const width = ctx.measureText('STRIKE!').width
        ctx.scale(Math.min(1, 293/width),1)
        drawChromeWordArt(ctx,'STRIKE!',-4,-4,progress,{
          size:86, hueMid:'#ffe35b', hueBot:'#ff642e', extrudeCol:'#bc1431',
        })
      })
      break
    }
    case 'clear':
      impactFlash = renderClear(ctx, nt, w, h, opts)
      break
    case 'turkey':
      impactFlash = renderTurkey(ctx, nt, w, h, opts)
      break
    case 'death':
      impactFlash = renderDeath(ctx, nt, w, h, opts)
      break
    case 'foul':
      impactFlash = renderFoul(ctx, nt, w, h, opts)
      break
    case 'split':
      impactFlash = renderSplit(ctx, nt, w, h, opts)
      break
    case 'twin':
      renderTwin(ctx,nt,w,h)
      break
    case 'homer':
      impactFlash = renderHomer(ctx, nt, w, h, opts)
      break
    case 'out':
      impactFlash = renderOut(ctx, nt, w, h, opts)
      break
    case 'dive':
      impactFlash = renderDive(ctx, nt, w, h, opts)
      break
    case 'cleanExit':
      impactFlash = renderCleanExit(ctx, nt, w, h, opts)
      break
    case 'fielderDown':
      impactFlash = renderFielderDown(ctx, nt, w, h, opts)
      break
    case 'lightOut':
      impactFlash = renderLightOut(ctx, nt, w, h, opts)
      break
  }

  // Subtle RGB chromatic split flash on big impacts
  if (impactFlash > 0.05) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = `rgba(255,40,90,${impactFlash * 0.16})`
    ctx.fillRect(-3, 0, w, h)
    ctx.fillStyle = `rgba(40,245,255,${impactFlash * 0.16})`
    ctx.fillRect(3, 0, w, h)
    ctx.restore()
  }

  // VHS tracking fuzz bands on entry (t < 0.09)
  if (nt < 0.09) {
    const fuzz = 1 - nt / 0.09
    ctx.save()
    for (let i = 0; i < 8; i++) {
      const y = hash01(seed + i * 37 + Math.floor(nt * 120)) * h
      const bh = 2 + hash01(seed + i * 53) * 8
      ctx.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${fuzz * 0.55})` : `rgba(80,255,220,${fuzz * 0.4})`
      ctx.fillRect(0, y, w, bh)
    }
    ctx.restore()
  }

  // Authentic 1998 VCR OSD green corner stamp ("PLAY ▶  CH-07")
  ctx.save()
  ctx.font = 'bold 10px "Courier New", monospace'
  ctx.textAlign = 'left'
  ctx.fillStyle = 'rgba(0,0,0,.55)'
  ctx.fillRect(8, 7, 94, 15)
  ctx.fillStyle = '#52ff8b'
  ctx.fillText('PLAY ▶ CH-07', 13, 18)
  ctx.restore()

  ctx.restore()
}

// ============================================================================
// DOM CRT Controller (Self-Injected Scoped CSS, Headless & Reduced-Motion Safe)
// ============================================================================

function ensureCrtStyles(): void {
  if (typeof document === 'undefined' || !document.head) return
  if (document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = CRT_CSS
  document.head.appendChild(style)
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function createBowlingScreen(host: HTMLElement, playTrack?:(clip:'raid'|'flight'|Foley)=>void | (()=>void)): BowlingScreen {
  let active = false
  let stopTrack: (()=>void) | void
  let disposed = false
  let rafId: number | null = null
  let timerId: ReturnType<typeof setTimeout> | null = null

  const clearTimers = () => {
    stopTrack?.()
    stopTrack = undefined
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId)
    }
    rafId = null
    if (timerId !== null) {
      clearTimeout(timerId)
      timerId = null
    }
  }

  // Headless Node / non-DOM safe fallback
  if (typeof document === 'undefined' || !host) {
    return {
      play(_clip: BowlingClip, _opts?: BowlingScreenOpts) {
        if (disposed) return
        clearTimers()
        active = true
        timerId = setTimeout(() => {
          active = false
          timerId = null
        }, durationFor(_clip,_opts))
      },
      dismiss() {
        clearTimers()
        active = false
      },
      isActive: () => active,
      dispose() {
        clearTimers()
        active = false
        disposed = true
      },
    }
  }

  ensureCrtStyles()

  const root = document.createElement('aside')
  root.className = 'dbl-crt'
  root.setAttribute('aria-hidden', 'true')

  const shell = document.createElement('div')
  shell.className = 'dbl-crt-shell'

  const tube = document.createElement('div')
  tube.className = 'dbl-crt-tube'

  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_W
  canvas.height = CANVAS_H

  const glass = document.createElement('div')
  glass.className = 'dbl-crt-glass'

  tube.append(canvas, glass)

  const chin = document.createElement('div')
  chin.className = 'dbl-crt-chin'

  const badge = document.createElement('span')
  badge.className = 'dbl-crt-badge'
  badge.textContent = 'AMF-DBL CHANNEL 07'

  const vents = document.createElement('span')
  vents.className = 'dbl-crt-vents'
  vents.append(document.createElement('i'), document.createElement('i'), document.createElement('i'))

  const led = document.createElement('span')
  led.className = 'dbl-crt-led'

  chin.append(badge, vents, led)
  shell.append(tube, chin)
  root.append(shell)
  host.appendChild(root)

  const ctx = canvas.getContext('2d')

  const dismiss = (): void => {
    clearTimers()
    active = false
    root.classList.remove('on')
  }

  const play = (clip: BowlingClip, opts?: BowlingScreenOpts): void => {
    if (disposed) return
    clearTimers()
    active = true
    root.dataset.clip = clip
    if(opts?.episode)root.dataset.episode=opts.episode.title
    else delete root.dataset.episode
    const duration = durationFor(clip,opts)
    root.classList.add('on')

    if (prefersReducedMotion()) {
      if (ctx) renderBowlingFrame(ctx, clip, duration>EPISODE_MS ? .85 : REDUCED_HERO_T, CANVAS_W, CANVAS_H, opts)
      timerId = setTimeout(() => {
        dismiss()
      }, CLIP_DURATION_MS)
      return
    }

    const start = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (clip === 'raid' || clip === 'flight') stopTrack = playTrack?.(clip)
    if (clip === 'short' && opts?.episode) stopTrack = playTrack?.(opts.episode.sound)
    const step = (now: number) => {
      if (!active || disposed) return
      const elapsed = now - start
      const norm = elapsed / duration
      if (norm >= 1) {
        dismiss()
        return
      }
      if (ctx) renderBowlingFrame(ctx, clip, norm, CANVAS_W, CANVAS_H, opts)
      if (typeof requestAnimationFrame === 'function') {
        rafId = requestAnimationFrame(step)
      }
    }

    if (ctx) renderBowlingFrame(ctx, clip, 0, CANVAS_W, CANVAS_H, opts)
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(step)
    } else {
      timerId = setTimeout(() => {
        dismiss()
      }, duration)
    }
  }

  const dispose = (): void => {
    dismiss()
    disposed = true
    root.remove()
  }

  return {
    play,
    dismiss,
    isActive: () => active,
    dispose,
  }
}

// Rack rows are 1 / 2–3 / 4–6 / 7–10. Keep this gag out of split scoring.
export function sideBySide(ids: readonly number[]) {
  if(ids.length!==2 || Math.abs(ids[0]-ids[1])!==1)return false
  return [2,4,5,7,8,9].includes(Math.min(...ids))
}

function renderTwin(ctx:CanvasRenderingContext2D,t:number,w:number,h:number){
  drawSkyGradient(ctx,w,h,[[0,'#19357a'],[.64,'#60caed'],[1,'#ffca84']])
  const ground=h*.83
  for(let i=0;i<27;i++){
    const height=15+hash01(i+8)*62
    ctx.fillStyle=i%3?'#45668d':'#334e76'
    ctx.fillRect(i*14,ground-height,16,height)
    ctx.fillStyle='#fcdd95'
    for(let j=1;j<height/10;j++)ctx.fillRect(i*14+4,ground-j*10,5,3)
  }
  ctx.fillStyle='#172135'
  ctx.fillRect(0,ground,w,h-ground)
  ctx.fillStyle='#ffcc45'
  for(let x=-12;x<w;x+=30)ctx.fillRect(x,ground+9,18,5)
  for(const side of [-1,1]){
    const x=w*.5+side*41
    const hit=side<0?.275:.49
    const age=t-hit,fall=clamp(age/.163,0,1)
    ctx.save()
    ctx.translate(x,ground)
    // Crush each pin down its own axis, with the base planted on the lane.
    ctx.scale(1+.26*fall,1-.96*fall*fall)
    drawGlossyPin(ctx,0,-55,2.35,{mood:age>0?'ko':age>-.13?'panic':'happy',armWave:t*22})
    ctx.restore()
    if(age<0){
      const u=clamp(1+age/.225,0,1)
      ctx.save()
      ctx.translate(lerp(w*.5+side*226,x,u),lerp(h*.32,ground-91,u)+Math.sin(u*Math.PI)*9)
      ctx.scale(-side,1)
      ctx.rotate(.22)
      for(const wing of [-1,1]){
        ctx.fillStyle='#f8f3d3'
        ctx.strokeStyle='#14254b'
        ctx.lineWidth=2
        ctx.beginPath()
        ctx.moveTo(8,0);ctx.lineTo(-19,wing*32);ctx.lineTo(-31,wing*32);ctx.lineTo(-17,0)
        ctx.closePath();ctx.fill();ctx.stroke()
        ctx.fillStyle='#ef403d'
        ctx.fillRect(-29,wing*26-2,12,4)
      }
      drawChromeBall(ctx,0,0,18,{tint:'#fff',midTint:'#244f9b',darkTint:'#090b1c',spin:t*25})
      ctx.restore()
    }else{
      if(age<.09)drawStarburst(ctx,x,ground-89,38,14,12,'#ffdf4a','#e53421')
      for(let i=0;i<22;i++){
        const a=hash01(i+42)*2-1
        const u=clamp(age/.28,0,1)
        ctx.fillStyle=['#c8bfac','#9b9591','#eee2c9'][i%3]
        ctx.beginPath()
        ctx.arc(x+a*u*104,ground-5-u*(1-Math.abs(a))*66*hash01(i),u*(9+hash01(i+8)*23),0,Math.PI*2)
        ctx.fill()
      }
    }
  }
  drawChromeWordArt(ctx,'9/11 SPLIT',w*.5,h*.146,t/.12,{size:38,hueMid:'#fff',hueBot:'#ff4540'})
  if(t>.61){
    ctx.save()
    ctx.translate(w*.5,h*.57)
    ctx.rotate(-.12)
    const zoom=1+1.6*(1-clamp((t-.61)/.08,0,1))**3
    ctx.scale(zoom,zoom)
    ctx.fillStyle='#ac1121';ctx.fillRect(-145,-36,290,72)
    ctx.strokeStyle='#ffedd5';ctx.lineWidth=3;ctx.strokeRect(-140,-31,280,62)
    ctx.fillStyle='#fffbe1';ctx.font='900 44px Impact, sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText('INSIDE JOB',0,2,260)
    ctx.restore()
  }
}

function renderCleanExit(
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
  opts?: BowlingScreenOpts,
): number {
  const hy = h * 0.5
  // Dramatic twilight stadium night sky
  drawSkyGradient(ctx, w, hy, [
    [0, '#05081d'],
    [0.48, '#1a1b54'],
    [0.84, '#56296e'],
    [1, '#ff7d3b'],
  ])

  // Twinkling night stars
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#ffe98a' : '#d6f2ff'
    ctx.fillRect(hash01(i * 23 + 7) * w, hash01(i * 41 + 3) * hy * 0.72, 2, 2)
  }

  // Celebratory night-sky fireworks popping above the stadium silhouette!
  const fwBursts: readonly [number, number, number, string, string][] = [
    [w * 0.19, h * 0.24, 0.14, '#ffe44d', '#ffffff'],
    [w * 0.36, h * 0.19, 0.34, '#35e8ff', '#4dff9e'],
    [w * 0.74, h * 0.22, 0.56, '#ff457a', '#ffda59'],
    [w * 0.27, h * 0.3, 0.68, '#d45cff', '#ffffff'],
  ]
  for (const [fx, fy, startT, colA, colB] of fwBursts) {
    if (t < startT) continue
    const u = clamp((t - startT) / 0.36, 0, 1)
    if (u >= 1) continue
    const alpha = 1 - u * u
    ctx.save()
    ctx.globalAlpha = alpha
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + startT * 3
      const dist = 6 + easeOutCubic(u) * 34
      const sx = fx + Math.cos(a) * dist
      const sy = fy + Math.sin(a) * dist + u * u * 10
      ctx.strokeStyle = k % 2 === 0 ? colA : colB
      ctx.lineWidth = 2.1 * (1 - u * 0.5)
      ctx.beginPath()
      ctx.moveTo(fx + Math.cos(a) * dist * 0.55, fy + Math.sin(a) * dist * 0.55 + u * u * 5)
      ctx.lineTo(sx, sy)
      ctx.stroke()
    }
    ctx.restore()
  }

  // Stadium wall, scoreboard & floodlight towers silhouette on the left
  ctx.fillStyle = '#141c33'
  ctx.fillRect(0, hy - 36, w * 0.44, 38)
  ctx.fillStyle = '#243459'
  ctx.fillRect(10, hy - 56, 76, 26)
  ctx.fillStyle = '#ffcf48'
  ctx.fillRect(16, hy - 50, 64, 4)
  ctx.fillStyle = '#38f5ff'
  ctx.fillRect(16, hy - 42, 46, 4)
  // Twin floodlight towers gleaming above the outfield wall
  for (const tx of [w * 0.08, w * 0.36]) {
    ctx.fillStyle = '#2c3954'
    ctx.fillRect(tx - 3, hy - 82, 6, 46)
    ctx.fillStyle = '#fff9d6'
    ctx.fillRect(tx - 14, hy - 86, 28, 10)
    drawLensFlare(ctx, tx, hy - 81, 20, '#ffe896', 0.55)
  }

  // Glossy 1998 perspective asphalt parking lot with yellow painted stalls
  const lotGrad = ctx.createLinearGradient(0, hy, 0, h)
  lotGrad.addColorStop(0, '#2a3040')
  lotGrad.addColorStop(0.5, '#1d2230')
  lotGrad.addColorStop(1, '#10131c')
  ctx.fillStyle = lotGrad
  ctx.fillRect(0, hy, w, h - hy)

  // Yellow diagonal parking-lot stall lines
  ctx.strokeStyle = '#ffcf40'
  ctx.lineWidth = 3
  for (let i = 0; i < 6; i++) {
    const xTop = w * (0.12 + i * 0.18)
    ctx.beginPath()
    ctx.moveTo(xTop, hy + 8)
    ctx.lineTo(xTop - 36, h)
    ctx.stroke()
  }

  // Parking lot streetlamp on far right
  ctx.fillStyle = '#3f4b66'
  ctx.fillRect(w * 0.91, hy - 74, 5, 118)
  ctx.fillRect(w * 0.85, hy - 74, 24, 4)
  drawLensFlare(ctx, w * 0.85, hy - 70, 22, '#ffcf66', 0.65)

  // Innocent 1998 shiny teal-blue 4-door sedan parked on the right!
  const smashT = 0.48
  const hitP = clamp((t - smashT) / 0.45, 0, 1)
  const carX = w * 0.68
  const carY = h * 0.77
  const crush = easeOutCubic(clamp((t - smashT) / 0.14, 0, 1))
  const bounce = t >= smashT ? Math.sin((t - smashT) * 34) * Math.exp(-(t - smashT) * 7) * 5 : 0

  // Car ground shadow
  ctx.fillStyle = 'rgba(0,0,0,.55)'
  ctx.beginPath()
  ctx.ellipse(carX, carY + 18, 66 + crush * 8, 12, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.save()
  ctx.translate(carX, carY + bounce)

  // Sedan lower chassis (bends into a V-buckle on impact!)
  const carBody = ctx.createLinearGradient(0, -28, 0, 14)
  carBody.addColorStop(0, '#5ef2ff')
  carBody.addColorStop(0.45, '#1989a8')
  carBody.addColorStop(1, '#0c394d')
  ctx.fillStyle = carBody
  ctx.strokeStyle = '#091421'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(-58, 10)
  ctx.lineTo(-56, -8 - crush * 4)
  ctx.lineTo(-34, -12 + crush * 3)
  ctx.lineTo(-22, -32 + crush * 22)
  ctx.lineTo(0, -32 + crush * 30)
  ctx.lineTo(24, -32 + crush * 20)
  ctx.lineTo(36, -12 + crush * 3)
  ctx.lineTo(58, -8 - crush * 5)
  ctx.lineTo(60, 10)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Cracked / shattered tinted windows
  ctx.fillStyle = t >= smashT ? '#0e1929' : '#8ef7ff'
  ctx.beginPath()
  ctx.moveTo(-29, -12 + crush * 4)
  ctx.lineTo(-19, -28 + crush * 20)
  ctx.lineTo(0, -28 + crush * 26)
  ctx.lineTo(20, -28 + crush * 18)
  ctx.lineTo(30, -12 + crush * 4)
  ctx.closePath()
  ctx.fill()

  // Chrome bumpers
  ctx.fillStyle = '#e8f4ff'
  ctx.fillRect(-61, 2, 10, 7)
  ctx.fillRect(52, 2, 10, 7)

  // Wheels (pop slightly out on crush)
  for (const wx of [-36, 36]) {
    ctx.fillStyle = '#0d1018'
    ctx.beginPath()
    ctx.arc(wx, 12, 12, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#c5d4e8'
    ctx.beginPath()
    ctx.arc(wx, 12, 6, 0, Math.PI * 2)
    ctx.fill()
  }

  // Blinking car-alarm headlights & taillights + cartoon "BEEP!" bubbles!
  if (t >= smashT) {
    const alarmOn = Math.floor((t - smashT) * 14) % 2 === 0
    if (alarmOn) {
      ctx.fillStyle = '#ffe966'
      ctx.beginPath()
      ctx.arc(-56, -2, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ff2a48'
      ctx.beginPath()
      ctx.arc(57, -2, 8, 0, Math.PI * 2)
      ctx.fill()
    }
    // Flying hubcap spinning off to the left
    const hubU = clamp((t - smashT) / 0.44, 0, 1)
    ctx.save()
    ctx.translate(-36 - hubU * 115, 10 - Math.sin(hubU * Math.PI) * 52)
    ctx.rotate(hubU * 18)
    ctx.fillStyle = '#dce8f8'
    ctx.strokeStyle = '#182436'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.ellipse(0, 0, 8, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()

    // Cartoon radiator steam puffs rising from crushed hood
    for (let s = 0; s < 3; s++) {
      const su = ((t - smashT) * 2.4 + s * 0.33) % 1
      ctx.fillStyle = `rgba(235,245,255,${(1 - su) * 0.65})`
      ctx.beginPath()
      ctx.arc(-44 - su * 14, -16 - su * 44, 5 + su * 11, 0, Math.PI * 2)
      ctx.fill()
    }

    // BEEP! HONK! alarm callouts
    ctx.fillStyle = alarmOn ? '#ffe44d' : '#ff5268'
    ctx.font = 'italic 900 13px Impact, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(alarmOn ? 'BEEP! BEEP!' : 'HONK!!', -38, -36 - (alarmOn ? 4 : 0))
  }
  ctx.restore()

  // Blazing gold-white comet bowling ball soaring over the stadium into the sedan roof!
  const flyU = clamp(t / smashT, 0, 1)
  const bx = t < smashT ? lerp(w * 0.08, carX, flyU) : carX
  const by =
    t < smashT
      ? lerp(hy - 22, carY - 12, flyU) - Math.sin(flyU * Math.PI) * 118
      : carY - 12 + bounce

  // Incandescent gold-white comet tail while airborne
  if (t < smashT + 0.08) {
    ctx.save()
    const tailAlpha = t < smashT ? 0.92 : 1 - (t - smashT) / 0.08
    ctx.globalAlpha = clamp(tailAlpha, 0, 1)
    for (let k = 1; k <= 6; k++) {
      const pu = clamp(flyU - k * 0.045, 0, 1)
      const px = lerp(w * 0.08, carX, pu)
      const py = lerp(hy - 22, carY - 12, pu) - Math.sin(pu * Math.PI) * 118
      ctx.fillStyle = k <= 2 ? '#ffffff' : k <= 4 ? '#ffe966' : '#ff8c2b'
      ctx.beginPath()
      ctx.arc(px, py, Math.max(3, 17 - k * 2.2), 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  drawChromeBall(ctx, bx, by, 18, {
    tint: '#fffbe0',
    midTint: '#e6a828',
    darkTint: '#2b1406',
    spin: t * 32,
    decor: 'flaming',
  })

  // Blinding Smash starburst detonation on sedan impact!
  if (t >= smashT && t < smashT + 0.34) {
    const u = (t - smashT) / 0.34
    const a = 1 - u
    drawStarburst(
      ctx,
      carX,
      carY - 12,
      24 + u * 88,
      11 + u * 36,
      10,
      `rgba(255,250,180,${a * 0.92})`,
      `rgba(255,95,35,${a})`,
    )
    drawLensFlare(ctx, carX, carY - 12, 62 * a, '#ffe44d', a)
  }

  drawChromeWordArt(ctx, opts?.headline ?? 'LEFT THE COUNTY!!', w * 0.5, h * 0.21, (t - 0.38) / 0.3, {
    size: 32,
    hueTop: '#ffffff',
    hueMid: '#fff282',
    hueBot: '#ff8a24',
    extrudeCol: '#240b38',
    subtitle: opts?.subtitle ?? 'CHECK YOUR COMPREHENSIVE COVERAGE.',
  })

  return hitP > 0 && hitP < 0.24 ? 1 - hitP * 4 : 0
}

function renderFielderDown(
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
  opts?: BowlingScreenOpts,
): number {
  const hy = h * 0.34
  drawSkyGradient(ctx, w, hy, [
    [0, '#09152e'],
    [0.58, '#1b3564'],
    [1, '#4d7cb8'],
  ])
  // Bright night-game emerald infield checkerboard grass
  drawPerspectiveChecker(ctx, w, h, hy, 0, '#22b358', '#178c43', 'rgba(77,124,184,.4)', 12, 10)

  const cx = w * 0.5
  const cy = h * 0.67
  const hitT = 0.22

  // Impact dirt divot under the shortstop
  ctx.fillStyle = 'rgba(130,78,38,.72)'
  ctx.beginPath()
  ctx.ellipse(cx, cy + 8, 56, 22, 0, 0, Math.PI * 2)
  ctx.fill()

  // Crisp hand-drawn cartoon chalk outline of sprawled shortstop on the infield grass!
  const chalkP = easeOutCubic(clamp((t - 0.18) / 0.28, 0, 1))
  if (chalkP > 0.02) {
    ctx.save()
    ctx.translate(cx, cy + 6)
    ctx.scale(1, 0.56)
    ctx.strokeStyle = `rgba(255,255,248,${0.94 * chalkP})`
    ctx.lineWidth = 4
    ctx.lineCap = 'round'

    // Helper for dashed chalk strokes (no setLineDash needed for headless mock parity)
    const chalkSeg = (x1: number, y1: number, x2: number, y2: number, pieces = 4) => {
      for (let i = 0; i < pieces; i++) {
        const u0 = i / pieces
        const u1 = Math.min(1, u0 + 0.62 / pieces)
        ctx.beginPath()
        ctx.moveTo(lerp(x1, x2, u0), lerp(y1, y2, u0))
        ctx.lineTo(lerp(x1, x2, u1), lerp(y1, y2, u1))
        ctx.stroke()
      }
    }

    // Chalk head circle + X eyes
    ctx.beginPath()
    ctx.arc(-44, -6, 15, 0, Math.PI * 2)
    ctx.stroke()
    // Sprawled torso & spread-eagle limbs
    chalkSeg(-29, -8, 14, -14, 4)
    chalkSeg(-29, 4, 14, 12, 4)
    chalkSeg(-18, -11, -6, -42, 3) // thrown-out glove arm
    chalkSeg(-12, 8, 2, 40, 3) // other arm
    chalkSeg(14, -14, 52, -32, 4) // bent leg 1
    chalkSeg(14, 12, 54, 28, 4) // bent leg 2
    // Comic X-eyes inside chalk head
    ctx.lineWidth = 2.6
    for (const [ex, ey] of [
      [-49, -10],
      [-39, -2],
    ]) {
      ctx.beginPath()
      ctx.moveTo(ex - 3, ey - 3)
      ctx.lineTo(ex + 3, ey + 3)
      ctx.moveTo(ex + 3, ey - 3)
      ctx.lineTo(ex - 3, ey + 3)
      ctx.stroke()
    }
    ctx.restore()

    // Orbiting cartoon golden dizzy stars hovering above the chalk head!
    for (let s = 0; s < 4; s++) {
      const a = t * 7.5 + (s * Math.PI) / 2
      const sx = cx - 44 + Math.cos(a) * 20
      const sy = cy - 14 + Math.sin(a) * 8
      drawStarburst(ctx, sx, sy, 6.5, 2.8, 5, '#ffe44d', '#1b1e2c')
    }
  }

  // Crimson fielder cap tumbled onto the grass beside the chalk outline
  const capU = easeOutCubic(clamp((t - 0.1) / 0.36, 0, 1))
  const capX = lerp(cx - 28, cx + 18, capU)
  const capY = lerp(cy - 18, cy + 28, capU) - Math.sin(capU * Math.PI) * 44
  ctx.save()
  ctx.translate(capX, capY)
  ctx.rotate(capU * 5.6 + 0.4)
  ctx.fillStyle = '#c92a35'
  ctx.beginPath()
  ctx.arc(0, 0, 10, Math.PI, 0)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#8c1620'
  ctx.fillRect(-2, -1, 14, 3.5)
  ctx.restore()

  // Blazing line-drive chrome ball zipping out of frame on entry
  if (t < 0.34) {
    const bu = clamp(t / 0.34, 0, 1)
    drawChromeBall(ctx, lerp(-24, w + 34, bu), lerp(h * 0.78, h * 0.46, bu), 19, {
      tint: '#fff2cc',
      midTint: '#a63426',
      darkTint: '#1c0a0a',
      spin: t * 30,
      decor: 'flaming',
    })
  }

  // Impact flash when the line drive levels the shortstop
  if (t >= hitT - 0.05 && t < hitT + 0.16) {
    const u = (t - (hitT - 0.05)) / 0.21
    drawStarburst(ctx, cx - 10, cy, 24 + u * 44, 10 + u * 20, 9, '#fff5a6', '#ff3b30')
  }

  // Celebratory pins popping champagne bottles on left & right ("NO SPARE!!")
  const partyT = clamp((t - 0.28) / 0.72, 0, 1)
  if (partyT > 0) {
    const partyPins: readonly [number, number, number][] = [
      [w * 0.16, h * 0.76, 1],
      [w * 0.84, h * 0.76, -1],
    ]
    for (const [px, py, dir] of partyPins) {
      const hop = Math.abs(Math.sin(t * 16 + dir)) * 8
      drawGlossyPin(ctx, px, py - hop, 0.94, {
        mood: 'cool',
        hat: 'shades',
        armWave: t * 22 * dir,
      })

      // Green champagne bottle tilted toward center
      ctx.save()
      ctx.translate(px + dir * 20, py - 8 - hop)
      ctx.rotate(dir * 0.55)
      ctx.fillStyle = '#186b3a'
      ctx.strokeStyle = '#091f13'
      ctx.lineWidth = 1.4
      drawRoundRect(ctx, -6, -14, 12, 24, 4)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#ffd54a'
      ctx.fillRect(-5, -4, 10, 8)
      ctx.fillStyle = '#186b3a'
      ctx.fillRect(-3, -24, 6, 12)
      ctx.restore()

      // Popping champagne cork + fizzy golden-white spray droplets!
      const sprayX = px + dir * 34
      const sprayY = py - 30 - hop
      const corkU = clamp(partyT * 1.4, 0, 1)
      ctx.fillStyle = '#d9a05b'
      ctx.fillRect(
        sprayX + dir * corkU * 48,
        sprayY - Math.sin(corkU * Math.PI) * 58 - corkU * 20,
        6,
        8,
      )
      for (let b = 0; b < 8; b++) {
        const bu = (partyT * 2.2 + b * 0.13) % 1
        const spread = (hash01(b * 19 + (dir > 0 ? 1 : 9)) - 0.5) * 26
        ctx.fillStyle = b % 2 === 0 ? '#fffbe0' : '#ffe45c'
        ctx.beginPath()
        ctx.arc(
          sprayX + dir * (10 + bu * 64) + spread * bu,
          sprayY - bu * 42 + bu * bu * 32,
          2.2 + (1 - bu) * 3.4,
          0,
          Math.PI * 2,
        )
        ctx.fill()
      }
    }

    // Comic tilted yellow speech stamp: "NO SPARE!!"
    const pop = easeOutBack(clamp(partyT / 0.25, 0, 1))
    ctx.save()
    ctx.translate(cx, h * 0.87)
    ctx.rotate(-0.04)
    ctx.scale(pop, pop)
    ctx.fillStyle = '#ffe44d'
    ctx.strokeStyle = '#141724'
    ctx.lineWidth = 2.4
    drawRoundRect(ctx, -84, -18, 168, 34, 8)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#141724'
    ctx.font = 'italic 900 22px Impact, "Arial Black", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('NO SPARE!!', 0, 0)
    ctx.restore()
  }

  drawChromeWordArt(ctx, opts?.headline ?? 'SHORTSTOP DOWN!!', w * 0.5, h * 0.2, (t - 0.34) / 0.3, {
    size: 32,
    hueTop: '#ffffff',
    hueMid: '#ffdf4d',
    hueBot: '#ff4252',
    extrudeCol: '#24091c',
    subtitle: opts?.subtitle ?? 'NO SPARE!! • MEDIC TO INFIELD.',
  })

  return t >= hitT - 0.04 && t < hitT + 0.1 ? 0.72 : 0
}

function renderLightOut(
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
  opts?: BowlingScreenOpts,
): number {
  const hitT = 0.28
  const after = clamp((t - hitT) / (1 - hitT), 0, 1)
  const darkened = t >= hitT

  // Night stadium sky plunges from glowing blue-gold to pitch emergency blackout!
  drawSkyGradient(ctx, w, h, darkened
    ? [[0, '#02040a'], [0.65, '#080e1c'], [1, '#1a0a12']]
    : [[0, '#0a1834'], [0.6, '#1c3a6e'], [1, '#3a5d8a']])

  // Floodlight steel lattice mast & giant halide lamp head center-right
  const tx = w * 0.56
  const ty = h * 0.42
  ctx.fillStyle = '#182433'
  ctx.fillRect(tx - 10, ty + 20, 20, h - ty)
  ctx.strokeStyle = '#334861'
  ctx.lineWidth = 2.5
  for (let i = 0; i < 6; i++) {
    const yy = ty + 28 + i * 22
    ctx.beginPath()
    ctx.moveTo(tx - 10, yy)
    ctx.lineTo(tx + 10, yy + 18)
    ctx.moveTo(tx + 10, yy)
    ctx.lineTo(tx - 10, yy + 18)
    ctx.stroke()
  }

  // Lamp bank housing (tilts slightly after impact)
  ctx.save()
  ctx.translate(tx, ty)
  if (darkened) ctx.rotate(easeOutCubic(clamp(after * 2.4, 0, 1)) * 0.24)
  ctx.fillStyle = '#111924'
  ctx.strokeStyle = '#485d78'
  ctx.lineWidth = 2.5
  drawRoundRect(ctx, -64, -28, 128, 56, 6)
  ctx.fill()
  ctx.stroke()

  // 7x3 halide bulb grid: blindingly lit before impact, sparking & shattered after
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 7; c++) {
      const bx = -50 + c * 16.6
      const by = -16 + r * 16
      const sputter = darkened && after < 0.36 && hash01(c * 13 + r * 29 + Math.floor(t * 40)) > 0.68
      ctx.fillStyle = !darkened ? '#fff8dc' : sputter ? '#78f3ff' : '#1b222c'
      ctx.fillRect(bx - 5.5, by - 5, 11, 10)
    }
  }
  ctx.restore()

  // Bright volumetric glow cone before hit
  if (!darkened) {
    drawLensFlare(ctx, tx, ty, 78, '#fff2c2', 0.85)
  }

  // Flaming bowling ball rocketing straight through the lamp bank!
  const ballU = clamp(t / 0.56, 0, 1)
  const bx = lerp(-26, w + 40, ballU)
  const by = lerp(h * 0.82, h * 0.14, ballU)
  if (t < 0.58) {
    drawChromeBall(ctx, bx, by, 21, {
      tint: '#ffffff',
      midTint: '#ffbe3d',
      darkTint: '#2b1206',
      spin: t * 34,
      decor: 'flaming',
    })
  }

  // Roy Hobbs golden-cyan incandescent spark waterfall raining down!
  if (darkened) {
    if (after < 0.24) {
      const u = after / 0.24
      drawStarburst(ctx, tx, ty, 30 + u * 72, 12 + u * 28, 12, '#ffffff', '#52f0ff')
    }
    for (let i = 0; i < 36; i++) {
      const seedI = i * 37 + 19
      const vx = (hash01(seedI) - 0.5) * 190
      const vy0 = -35 - hash01(seedI + 3) * 75
      const delay = hash01(seedI + 7) * 0.14
      const age = Math.max(0, after - delay)
      if (age <= 0) continue
      const sx = tx + vx * age
      const sy = ty + vy0 * age + 260 * age * age
      const rad = Math.max(1.2, (1 - age * 0.7) * (2.5 + hash01(seedI + 11) * 3.2))
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffd84a' : '#5ef2ff'
      ctx.beginPath()
      ctx.arc(sx, sy, rad, 0, Math.PI * 2)
      ctx.fill()
    }

    // Emergency red beacon strobe in bottom corner
    const strobe = Math.sin(t * 28) > 0
    ctx.fillStyle = strobe ? 'rgba(255,36,64,.24)' : 'rgba(255,36,64,.06)'
    ctx.fillRect(0, 0, w, h)
  }

  const count = opts?.count ?? 1
  const headline = opts?.headline ?? (count >= 4 ? 'BLACKOUT!!' : 'LIGHTS OUT!!')
  const subtitle = opts?.subtitle ?? (count >= 4 ? 'ALL 4 TOWERS DESTROYED · +8 BONUS' : 'ELECTRIC BILL FORWARDED · +3 BONUS')
  drawChromeWordArt(ctx, headline, w * 0.5, h * 0.2, (t - 0.32) / 0.28, {
    size: 38,
    hueTop: '#ffffff',
    hueMid: '#7ef4ff',
    hueBot: '#ffbe33',
    extrudeCol: '#121830',
    subtitle,
  })

  return t >= hitT - 0.02 && t < hitT + 0.12 ? 0.92 : 0
}
