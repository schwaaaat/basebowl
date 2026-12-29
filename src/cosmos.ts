import { broadcastArt, ease, mix, sat, dark, white, gold, mint } from './broadcastArt'

export type CosmosCue =
  | 'clear'
  | 'foul'
  | 'death'
  | 'homer'
  | 'out'
  | 'safe'
  | 'split'
  | 'dive'
  | 'turkey'
  | 'cleanExit'
  | 'fielderDown'
  | 'miss'
  | 'whiff'

export type CosmosSound =
  | 'crash'
  | 'zap'
  | 'splash'
  | 'bell'
  | 'saw'
  | 'boom'
  | 'ghost'
  | 'pop'
  | 'cash'
  | 'bounce'
  | 'glass'
  | 'whoosh'

export const cosmos = [
  { title: 'EXTINCT!', cue: 'clear', sound: 'boom' },
  { title: 'REJECTED', cue: 'foul', sound: 'zap' },
  { title: 'AIRLOCKED', cue: 'death', sound: 'whoosh' },
  { title: 'SPACE JUNK', cue: 'cleanExit', sound: 'glass' },
  { title: 'STONED!', cue: 'out', sound: 'zap' },
  { title: 'KAIJU!', cue: 'homer', sound: 'boom' },
  { title: 'BLACK HOLE', cue: 'whiff', sound: 'whoosh' },
  { title: 'SPLIT ATOM', cue: 'split', sound: 'boom' },
  { title: 'ATLAS KO', cue: 'fielderDown', sound: 'crash' },
  { title: 'DEEP DIVE', cue: 'dive', sound: 'splash' },
  { title: 'ARK SAFE', cue: 'safe', sound: 'bell' },
  { title: 'T-REX ARMS', cue: 'miss', sound: 'pop' },
  { title: 'SPACE TURKEY', cue: 'turkey', sound: 'bell' },
  { title: 'DOOMSDAY', cue: 'clear', sound: 'boom' },
] as const satisfies readonly { title: string; cue: CosmosCue; sound: CosmosSound }[]

const { sin, cos, abs, min, max, PI } = Math
const W = 360
const H = 270
const INK = '#09101d'
const RED = '#eb2f3c'

function hash(n: number): number {
  const x = Math.imul(n ^ 0x9e3779b1, 0x85ebca6b) >>> 0
  return ((x ^ (x >>> 13)) >>> 0) / 4294967296
}

function ramp(t: number, start: number, len: number): number {
  return ease((t - start) / len)
}

function back(u: number): number {
  const c = sat(u)
  const s = 1.7
  return 1 + (s + 1) * (c - 1) ** 3 + s * (c - 1) ** 2
}

function shake(t: number, at: number, dur: number, amp: number): [number, number] {
  if (t < at || t > at + dur) return [0, 0]
  const u = 1 - (t - at) / dur
  const k = amp * u * u
  return [sin(t * 210) * k, cos(t * 173) * k]
}

type PinMood = 'happy' | 'panic' | 'smug' | 'ko' | 'frozen' | 'stone' | 'dizzy' | 'skull' | 'blink'

type BallOpts = {
  colors?: [string, string, string, string]
  spin?: number
  face?: 'holes' | 'grin' | 'angry' | 'hal' | 'cool' | 'reptile' | 'medusa' | 'smug' | 'shock'
  flame?: boolean
  crown?: boolean
}

type PinOpts = {
  rot?: number
  mood?: PinMood
  arm?: number
  leg?: number
  helmet?: boolean
  goggles?: boolean
  crest?: boolean
  diver?: boolean
  dino?: boolean
  stone?: boolean
  frozen?: boolean
  charred?: boolean
  skeleton?: boolean
  alpha?: number
  sx?: number
  sy?: number
}

function makeKit(c: CanvasRenderingContext2D) {
  const art = broadcastArt(c)
  const { transform, box, oval, line, vertical, radial, label, mono, paint } = art

  function poly(pts: readonly [number, number][], fill: string | CanvasGradient | null, stroke?: string, lw = 2) {
    if (!pts.length) return
    c.beginPath()
    c.moveTo(pts[0][0], pts[0][1])
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1])
    c.closePath()
    paint(fill, stroke, lw)
  }

  function rrect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string | CanvasGradient | null,
    stroke?: string,
    lw = 2,
  ) {
    const cr = min(r, w * 0.5, h * 0.5)
    c.beginPath()
    c.moveTo(x + cr, y)
    c.lineTo(x + w - cr, y)
    c.quadraticCurveTo(x + w, y, x + w, y + cr)
    c.lineTo(x + w, y + h - cr)
    c.quadraticCurveTo(x + w, y + h, x + w - cr, y + h)
    c.lineTo(x + cr, y + h)
    c.quadraticCurveTo(x, y + h, x, y + h - cr)
    c.lineTo(x, y + cr)
    c.quadraticCurveTo(x, y, x + cr, y)
    c.closePath()
    paint(fill, stroke, lw)
  }

  function star(x: number, y: number, rOut: number, rIn: number, pts: number, rot: number, fill: string, stroke?: string, lw = 1.6) {
    c.beginPath()
    for (let i = 0; i < pts * 2; i++) {
      const r = i % 2 === 0 ? rOut : rIn
      const a = rot + (i * PI) / pts - PI * 0.5
      if (i === 0) c.moveTo(x + cos(a) * r, y + sin(a) * r)
      else c.lineTo(x + cos(a) * r, y + sin(a) * r)
    }
    c.closePath()
    paint(fill, stroke, lw)
  }

  function stars(seed: number, count: number, t: number, maxY = H, driftX = 0) {
    for (let i = 0; i < count; i++) {
      const sx = ((hash(seed + i * 17) * W + driftX * t) % W + W) % W
      const sy = hash(seed + i * 31 + 7) * maxY
      const tw = 0.45 + 0.55 * sin(t * 14 + i * 2.3)
      const r = 0.7 + hash(seed + i * 43) * 1.4
      c.save()
      c.globalAlpha = tw
      oval(sx, sy, r, r, i % 5 === 0 ? '#ffe799' : i % 7 === 0 ? '#9ff6ff' : white)
      c.restore()
    }
  }

  function burst(x: number, y: number, r: number, rot: number, outer = '#ff7b1c', inner = '#fff9c4') {
    if (r <= 1) return
    oval(x, y, r * 1.45, r * 1.45, radial(x, y, r * 1.45, inner, outer + 'aa', outer + '00'))
    star(x, y, r, r * 0.44, 11, rot, outer, INK, 1.8)
    star(x, y, r * 0.62, r * 0.28, 11, rot + 0.14, inner)
  }

  function ring(x: number, y: number, rx: number, ry: number, col: string, lw = 3, alpha = 1) {
    if (rx <= 0.5 || alpha <= 0.01) return
    c.save()
    c.globalAlpha = sat(alpha)
    oval(x, y, rx, ry, null, col, lw)
    c.restore()
  }

  function ball(x: number, y: number, r: number, opts?: BallOpts) {
    const cols = opts?.colors ?? ['#e6f8ff', '#45a8ff', '#163f94', '#08153d']
    const spin = opts?.spin ?? 0
    const face = opts?.face ?? 'holes'
    c.save()
    c.translate(x, y)

    if (opts?.flame) {
      for (let i = 0; i < 3; i++) {
        const fr = r * (1.7 - i * 0.26)
        oval(
          -r * 0.35,
          -r * 0.2,
          fr * 1.35,
          fr * 0.85,
          radial(-r * 0.2, 0, fr * 1.3, '#fff9b0', '#ff8c1a99', '#ff2a0000'),
        )
      }
    }

    oval(0, 0, r, r, radial(-r * 0.34, -r * 0.36, r * 1.35, ...cols), INK, max(1.6, r * 0.08))

    // Specular curved crescent highlight
    c.save()
    c.globalAlpha = 0.72
    oval(-r * 0.34, -r * 0.36, r * 0.24, r * 0.13, white)
    c.restore()

    if (face === 'holes') {
      const hx = sin(spin) * r * 0.28
      const hy = cos(spin) * r * 0.1
      for (const [ox, oy, hr] of [
        [-r * 0.2, -r * 0.12, r * 0.12],
        [r * 0.2, -r * 0.12, r * 0.12],
        [0, r * 0.18, r * 0.14],
      ]) {
        oval(hx + ox, hy + oy, hr, hr, '#050812', 'rgba(255,255,255,.45)', 1)
      }
    } else if (face === 'hal') {
      // Menacing rogue AI bowling ball lens
      oval(0, 0, r * 0.56, r * 0.56, '#141a26', '#9ab2cc', 2)
      oval(0, 0, r * 0.42, r * 0.42, radial(0, 0, r * 0.44, '#ffffc4', '#ff2a2a', '#6b0000'))
      oval(-r * 0.12, -r * 0.14, r * 0.11, r * 0.08, white)
    } else if (face === 'grin' || face === 'angry' || face === 'smug' || face === 'shock') {
      for (const s of [-1, 1]) {
        oval(s * r * 0.28, -r * 0.14, r * 0.18, r * 0.2, white, INK, 1.5)
        oval(s * r * 0.26, -r * 0.12, r * 0.08, r * 0.09, INK)
        if (face === 'angry' || face === 'grin') {
          line(s * r * 0.48, -r * 0.36, s * r * 0.1, -r * 0.22, INK, max(2, r * 0.1))
        } else if (face === 'smug') {
          line(s * r * 0.46, -r * 0.32, s * r * 0.12, -r * 0.32, INK, max(1.8, r * 0.09))
        }
      }
      if (face === 'grin') {
        c.beginPath()
        c.arc(0, r * 0.12, r * 0.38, 0.08, PI - 0.08)
        c.closePath()
        paint('#2c0510', INK, 1.6)
        box(-r * 0.28, r * 0.14, r * 0.56, r * 0.12, white)
      } else if (face === 'angry') {
        c.beginPath()
        c.arc(0, r * 0.34, r * 0.26, PI + 0.2, -0.2)
        paint(null, INK, max(2, r * 0.09))
      } else if (face === 'shock') {
        oval(0, r * 0.24, r * 0.2, r * 0.24, '#1a060e', INK, 1.5)
      } else {
        c.beginPath()
        c.arc(r * 0.06, r * 0.14, r * 0.24, 0.15, PI * 0.72)
        paint(null, INK, max(2, r * 0.09))
      }
    } else if (face === 'cool' || face === 'medusa') {
      // Shades or glowing hypnotic eyes
      if (face === 'cool') {
        for (const s of [-1, 1]) {
          rrect(s > 0 ? r * 0.06 : -r * 0.56, -r * 0.28, r * 0.5, r * 0.3, 4, '#0c1020', gold, 1.8)
          line(s > 0 ? r * 0.14 : -r * 0.48, -r * 0.2, s > 0 ? r * 0.36 : -r * 0.26, -r * 0.06, '#5cf6ff', 2)
        }
        line(-r * 0.08, -r * 0.16, r * 0.08, -r * 0.16, gold, 2)
      } else {
        for (const s of [-1, 1]) {
          oval(s * r * 0.28, -r * 0.12, r * 0.19, r * 0.14, '#8eff61', INK, 1.6)
          oval(s * r * 0.28, -r * 0.12, r * 0.05, r * 0.12, INK)
        }
      }
      c.beginPath()
      c.arc(0, r * 0.18, r * 0.24, 0.2, PI - 0.2)
      paint(null, INK, max(2, r * 0.08))
    } else if (face === 'reptile') {
      for (const s of [-1, 1]) {
        oval(s * r * 0.3, -r * 0.16, r * 0.2, r * 0.15, '#ffe84d', INK, 1.8)
        oval(s * r * 0.3, -r * 0.16, r * 0.06, r * 0.14, INK)
        line(s * r * 0.52, -r * 0.35, s * r * 0.08, -r * 0.22, INK, max(2.2, r * 0.11))
      }
      // Three nostrils as glowing holes
      for (const [nx, ny] of [
        [-r * 0.1, r * 0.06],
        [r * 0.1, r * 0.06],
      ]) {
        oval(nx, ny, r * 0.06, r * 0.08, '#102612')
      }
    }

    if (opts?.crown) {
      poly(
        [
          [-r * 0.55, -r * 0.78],
          [-r * 0.42, -r * 1.18],
          [-r * 0.15, -r * 0.92],
          [0, -r * 1.24],
          [r * 0.15, -r * 0.92],
          [r * 0.42, -r * 1.18],
          [r * 0.55, -r * 0.78],
        ],
        gold,
        INK,
        1.8,
      )
    }

    c.restore()
  }

  function pinBodyPath() {
    c.beginPath()
    c.moveTo(0, -30)
    c.bezierCurveTo(9, -30, 10, -21, 7, -14)
    c.bezierCurveTo(5.5, -10, 6.5, -7, 10.5, -2)
    c.bezierCurveTo(16.5, 5, 16.5, 18, 10.5, 25)
    c.lineTo(-10.5, 25)
    c.bezierCurveTo(-16.5, 18, -16.5, 5, -10.5, -2)
    c.bezierCurveTo(-6.5, -7, -5.5, -10, -7, -14)
    c.bezierCurveTo(-10, -21, -9, -30, 0, -30)
    c.closePath()
  }

  function pin(x: number, y: number, scale: number, opts?: PinOpts) {
    const rot = opts?.rot ?? 0
    const mood = opts?.mood ?? 'happy'
    const arm = opts?.arm ?? 0
    const leg = opts?.leg ?? 0
    c.save()
    c.globalAlpha = opts?.alpha ?? 1
    c.translate(x, y)
    c.rotate(rot)
    c.scale(scale * (opts?.sx ?? 1), scale * (opts?.sy ?? 1))

    // Legs
    if (leg !== 0) {
      for (const s of [-1, 1]) {
        const sw = sin(leg + (s > 0 ? PI : 0)) * 9
        line(s * 5, 22, s * 7 + sw, 33, INK, 3.2)
        oval(s * 7 + sw + 2, 34, 5.5, 2.8, '#283654', INK, 1.2)
      }
    }

    // Arms
    if (arm !== 0 || mood === 'panic' || mood === 'smug') {
      const aL = sin(arm) * 10
      const aR = cos(arm) * 10
      const armCol = opts?.stone ? '#6d7580' : opts?.charred ? '#1e2128' : INK
      line(-10, 2, -22, mood === 'panic' ? -14 + aL * 0.45 : -2 + aL * 0.5, armCol, 3)
      line(10, 2, 22, mood === 'panic' ? -14 - aL * 0.45 : -2 + aR * 0.5, armCol, 3)
    }

    // Optional dino dorsal spikes
    if (opts?.dino) {
      for (let i = 0; i < 4; i++) {
        const dy = -18 + i * 10
        poly(
          [
            [-10, dy],
            [-19, dy - 4],
            [-12, dy + 6],
          ],
          '#ff9b38',
          INK,
          1.4,
        )
      }
    }

    // Body shading
    if (opts?.skeleton) {
      pinBodyPath()
      paint('#1d242e', '#d8e0d0', 1.8)
      // Skull & ribs inside silhouette
      oval(0, -21, 7.5, 7.5, '#f2f0de', INK, 1.4)
      oval(-2.8, -21.5, 2, 2.2, INK)
      oval(2.8, -21.5, 2, 2.2, INK)
      line(0, -13, 0, 20, '#f2f0de', 3)
      for (let r = 0; r < 4; r++) {
        const ry = -4 + r * 6
        const rw = 6 + (r === 1 || r === 2 ? 4 : 1)
        line(-rw, ry, rw, ry, '#f2f0de', 2.4)
      }
    } else {
      const g = c.createLinearGradient(-15, 0, 15, 0)
      if (opts?.stone) {
        g.addColorStop(0, '#7c838c')
        g.addColorStop(0.35, '#bcc3cc')
        g.addColorStop(0.75, '#8c949e')
        g.addColorStop(1, '#525861')
      } else if (opts?.frozen) {
        g.addColorStop(0, '#7de0ff')
        g.addColorStop(0.35, '#e8fbff')
        g.addColorStop(0.75, '#9be8ff')
        g.addColorStop(1, '#4ca6d8')
      } else if (opts?.charred) {
        g.addColorStop(0, '#3a3b42')
        g.addColorStop(0.4, '#545660')
        g.addColorStop(1, '#181a20')
      } else if (opts?.dino) {
        g.addColorStop(0, '#6bbf59')
        g.addColorStop(0.35, '#b8f285')
        g.addColorStop(0.75, '#6ec95a')
        g.addColorStop(1, '#316e34')
      } else {
        g.addColorStop(0, '#c8d1e3')
        g.addColorStop(0.3, '#ffffff')
        g.addColorStop(0.68, '#f5eedc')
        g.addColorStop(1, '#8c96ae')
      }
      pinBodyPath()
      paint(g)

      // Neck stripes clipped to pin
      c.save()
      pinBodyPath()
      c.clip()
      const sCol = opts?.stone ? '#5b616a' : opts?.frozen ? '#2f82b8' : opts?.charred ? '#2b2424' : RED
      box(-14, -13.5, 28, 3.3, sCol)
      box(-14, -8.4, 28, 3.3, sCol)
      c.fillStyle = 'rgba(255,255,255,.45)'
      oval(-4.8, 3, 2.3, 20, 'rgba(255,255,255,.42)')
      c.restore()

      pinBodyPath()
      paint(null, INK, 1.8)
    }

    // Face on head (around y = -21)
    if (!opts?.skeleton) {
      if (mood === 'ko' || mood === 'frozen' || mood === 'skull') {
        for (const sx of [-3.4, 3.4]) {
          line(sx - 2, -23.5, sx + 2, -19.5, INK, 1.8)
          line(sx + 2, -23.5, sx - 2, -19.5, INK, 1.8)
        }
        oval(0, -15.5, 2.5, 2.2, '#1d2230')
      } else if (mood === 'dizzy') {
        for (const sx of [-3.4, 3.4]) {
          oval(sx, -21.5, 2.8, 2.8, white, INK, 1.4)
          oval(sx + (sx > 0 ? -0.9 : 0.9), -21.5, 1.1, 1.1, INK)
        }
        line(-3, -15.5, 3, -16.5, INK, 1.6)
      } else if (mood === 'blink') {
        for (const sx of [-3.4, 3.4]) line(sx - 2.3, -21.5, sx + 2.3, -21.5, INK, 1.8)
        line(-2.2, -16, 2.2, -16, INK, 1.5)
      } else {
        const er = mood === 'panic' ? 3.2 : 2.3
        for (const sx of [-3.5, 3.5]) {
          oval(sx, -21.5, er, er * 1.1, white, INK, 1.2)
          oval(sx, -21.2, mood === 'panic' ? 1 : 1.2, mood === 'panic' ? 1 : 1.3, INK)
        }
        if (mood === 'panic') {
          oval(0, -15.2, 3.1, 4, '#420914', INK, 1.2)
        } else if (mood === 'smug') {
          line(-6, -25, -1, -24, INK, 1.6)
          line(1, -24, 6, -25, INK, 1.6)
          c.beginPath()
          c.arc(1, -17.5, 3.2, 0.1, PI * 0.8)
          paint(null, INK, 1.5)
        } else {
          c.beginPath()
          c.arc(0, -17.5, 3.4, 0.15, PI - 0.15)
          paint(null, INK, 1.5)
        }
      }
    }

    // Accessories
    if (opts?.helmet) {
      oval(0, -21, 13, 12.5, 'rgba(180,242,255,.28)', '#d9f8ff', 1.8)
      oval(-5, -26, 3.2, 1.8, 'rgba(255,255,255,.78)')
      box(-10, -11, 20, 3.2, '#7c8ca8')
    }
    if (opts?.goggles) {
      for (const sx of [-4, 4]) oval(sx, -21.5, 4, 3.8, 'rgba(155,255,200,.45)', '#283848', 1.8)
      line(-10, -21.5, -8, -21.5, '#283848', 2)
      line(8, -21.5, 10, -21.5, '#283848', 2)
    }
    if (opts?.crest) {
      poly(
        [
          [-3, -29],
          [-11, -39],
          [0, -43],
          [11, -37],
          [4, -29],
        ],
        RED,
        INK,
        1.5,
      )
      box(-9, -29, 18, 4.5, '#d49a3a')
    }
    if (opts?.diver) {
      oval(0, -21, 12.5, 12.5, '#d49a3a', INK, 1.8)
      oval(0, -21, 7.2, 7.2, '#8cf5ff', '#7a4d12', 2)
      line(-7, -21, 7, -21, '#7a4d12', 1.3)
      line(0, -28, 0, -14, '#7a4d12', 1.3)
    }
    if (opts?.frozen) {
      // Translucent ice cube casing
      rrect(-17, -34, 34, 62, 5, 'rgba(170,242,255,.32)', '#d6fbff', 1.8)
      line(-11, -26, -3, -14, 'rgba(255,255,255,.7)', 2)
      line(4, -2, 12, 12, 'rgba(255,255,255,.55)', 1.8)
    }

    c.restore()
  }

  return { ...art, poly, rrect, star, stars, burst, ring, ball, pin }
}

type Kit = ReturnType<typeof makeKit>

// ============================================================================
// 0: EXTINCT! (clear / boom) — Dinosaurs & KT Asteroid
// ============================================================================
function sceneExtinct(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, burst, ring, ball, pin, stars } = k
  const impact = 0.45
  const [sx, sy] = shake(t, impact, 0.2, 7)

  c.save()
  c.translate(sx, sy)

  if (t < 0.56) {
    // Act 1-2: Lush prehistoric Cretaceous jungle + incoming meteor
    const skyHeat = ramp(t, 0.22, 0.26)
    box(0, 0, W, H, vertical(0, 180, skyHeat > 0.5 ? '#3a0c26' : '#12224d', '#d9534f', '#ffb85c'))
    stars(11, 24, t, 105)

    // Distant volcano
    poly(
      [
        [205, 165],
        [262, 72],
        [292, 72],
        [350, 165],
      ],
      vertical(72, 165, '#4b2a4a', '#241430'),
      INK,
      2,
    )
    oval(277, 72, 15, 5, '#ff6824')
    for (let i = 0; i < 4; i++) {
      const pu = (t * 1.4 + i * 0.25) % 1
      oval(277 + sin(pu * 5 + i) * 12, 65 - pu * 45, 7 + pu * 11, 5 + pu * 7, `rgba(90,70,95,${0.65 * (1 - pu)})`)
    }

    // Lush ground & palm ferns
    box(0, 158, W, 115, vertical(158, 270, '#2e8c4b', '#174f32', '#0b261b'))
    for (const [px, py, flip] of [
      [34, 158, 1],
      [325, 162, -1],
    ] as const) {
      line(px, py, px + flip * 8, py - 56, '#5c3822', 7)
      for (let f = -2; f <= 2; f++) {
        const a = f * 0.48 - 0.5
        oval(px + flip * 8 + cos(a) * 20, py - 56 + sin(a) * 14, 18, 5, '#2da84f', INK, 1.4)
      }
    }

    // Stone age date marker (safe of top-left stamp)
    rrect(284, 162, 58, 24, 5, '#8a8f96', INK, 1.8)
    label('66M BC', 313, 175, 11, '#1a2029', 50, mono)

    // Three cheerful dino-pins vibing before noticing the sky
    const notice = t > 0.24
    const bob = abs(sin(t * 12)) * (notice ? 6 : 3)
    const panic = notice ? 'panic' : 'happy'
    pin(118, 148 - bob, 0.95, { dino: true, mood: panic, arm: notice ? t * 28 : 0, leg: notice ? t * 18 : 0 })
    pin(172, 142 - bob * 0.8, 1.12, { dino: true, mood: panic, arm: notice ? t * 32 + 1 : 0 })
    pin(228, 152 - bob, 0.9, { dino: true, mood: panic, arm: notice ? t * 26 + 2 : 0 })

    // Flaming bowling-ball asteroid streaking down!
    const fall = sat(t / impact)
    const mx = mix(-35, 172, fall * fall)
    const my = mix(-40, 146, fall * fall)
    const mr = mix(10, 42, fall)
    if (t < impact + 0.06) {
      for (let kIdx = 1; kIdx <= 5; kIdx++) {
        const u = sat(fall - kIdx * 0.05)
        oval(
          mix(-35, 172, u * u),
          mix(-40, 146, u * u),
          mr * (1.2 - kIdx * 0.16),
          mr * (1.2 - kIdx * 0.16),
          kIdx < 3 ? '#fff39e' : '#ff6b1c88',
        )
      }
      ball(mx, my, mr, {
        colors: ['#fff7bf', '#ff982b', '#9e2112', '#26080a'],
        face: 'grin',
        flame: true,
      })
    }

    // Impact detonation
    if (t >= impact) {
      const u = sat((t - impact) / 0.11)
      burst(172, 145, 25 + u * 135, u * 2.5, '#ff6814', '#ffffe0')
      ring(172, 145, u * 210, u * 130, '#fff7b0', 7, 1 - u)
      box(0, 0, W, H, `rgba(255,250,210,${max(0, 1 - u * 1.4)})`)
    }
  } else {
    // Act 3 (0.56..1.0): Deadpan smoking crater + fossilized pins embedded in upper cliff!
    const u = sat((t - 0.56) / 0.44)
    box(0, 0, W, H, vertical(0, 270, '#2a222c', '#4c393c', '#291f22'))
    // Stratigraphic fossil rock wall across upper 175px
    poly(
      [
        [0, 38],
        [75, 28],
        [180, 36],
        [290, 26],
        [360, 40],
        [360, 182],
        [0, 182],
      ],
      vertical(28, 182, '#8b735b', '#6b533e', '#463529'),
      INK,
      2,
    )
    // Sedimentary rock strata lines
    for (let y = 58; y < 176; y += 22) {
      line(0, y, W, y + sin(y) * 5, 'rgba(35,22,15,.32)', 2)
    }
    // Three fossilized pin skeletons neatly embedded in the upper cliff (y=98..136)
    for (const [fx, fy, fr] of [
      [84, 108, -0.35],
      [182, 92, 0.14],
      [278, 112, 0.42],
    ] as const) {
      oval(fx, fy, 32, 36, '#3a2b20', '#a88d70', 2)
      pin(fx, fy, 0.84, { rot: fr, skeleton: true })
    }

    // Smoking crater + smug meteor ball sitting right below center
    box(0, 172, W, 100, vertical(172, 270, '#3d3330', '#1c1716'))
    oval(180, 176, 78, 18, '#171110', '#634f42', 2)
    ball(180, 152, 28, {
      colors: ['#d9c2a8', '#876352', '#3d2822', '#170d0c'],
      face: 'smug',
    })
    // Rising smoke wisps
    for (let i = 0; i < 4; i++) {
      const su = (u * 2.1 + i * 0.25) % 1
      oval(162 + i * 12 + sin(su * 7 + i) * 10, 126 - su * 65, 8 + su * 14, 6 + su * 10, `rgba(180,170,165,${0.48 * (1 - su)})`)
    }
    // Single charred palm leaf drifting lazily
    const lx = 220 + sin(u * 9) * 18
    const ly = 36 + u * 85
    oval(lx, ly, 12, 4, '#473d32', INK, 1.3)

    // Brief white fade-in from explosion
    const flash = max(0, 1 - (t - 0.56) * 12)
    if (flash > 0) box(0, 0, W, H, `rgba(255,248,220,${flash})`)
  }
  c.restore()
}

// ============================================================================
// 1: REJECTED (foul / zap) — Aliens beam up pin, recoil in disgust, chuck in gutter
// ============================================================================
function sceneRejected(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, ring, ball, pin, stars } = k
  // Starry desert night
  box(0, 0, W, H, vertical(0, 178, '#05081a', '#121842', '#381e54'))
  stars(22, 38, t, 165)

  // Desert mesa & highway floor
  poly(
    [
      [0, 168],
      [48, 122],
      [112, 122],
      [148, 168],
      [255, 168],
      [292, 130],
      [340, 130],
      [360, 168],
    ],
    '#241436',
    INK,
    2,
  )
  box(0, 166, W, 108, vertical(166, 270, '#462652', '#261433', '#12091c'))
  // Glowing neon gutter trench on right
  poly(
    [
      [230, 166],
      [325, 166],
      [360, 270],
      [205, 270],
    ],
    vertical(166, 270, '#101424', '#05070e'),
    '#ff4791',
    2,
  )

  // Saguaro cactus silhouette on left
  rrect(36, 118, 12, 54, 5, '#193b36', INK, 1.8)
  rrect(22, 132, 16, 8, 4, '#193b36', INK, 1.5)
  rrect(22, 118, 8, 22, 4, '#193b36', INK, 1.5)

  // UFO motion: hovers center 0..0.54, zooms away right-up 0.56..0.78
  const flee = ramp(t, 0.58, 0.24)
  const ufoX = mix(176, 440, flee * flee)
  const ufoY = mix(64 + sin(t * 14) * 3, 28, flee)

  // Tractor beam (green pull 0..0.38, red REJECT blast 0.40..0.56)
  const rejectPhase = t >= 0.39 && t < 0.58
  if (t < 0.57) {
    const beamCol = rejectPhase ? '#ff3855' : '#4dff9a'
    poly(
      [
        [ufoX - 24, ufoY + 14],
        [ufoX + 24, ufoY + 14],
        [ufoX + 58, 182],
        [ufoX - 58, 182],
      ],
      vertical(ufoY + 14, 182, beamCol + 'aa', beamCol + '11'),
    )
    // Tractor rings
    for (let i = 0; i < 4; i++) {
      const ru = rejectPhase ? ((t * 5 + i * 0.25) % 1) : 1 - ((t * 3 + i * 0.25) % 1)
      ring(ufoX, mix(ufoY + 24, 174, ru), mix(18, 44, ru), 6, beamCol, 2, 0.8)
    }
  }

  // UFO saucer body + horrified green alien ball pilots in glass dome
  if (ufoX < 430) {
    c.save()
    c.translate(ufoX, ufoY)
    c.rotate(flee * -0.25)
    // Dome
    oval(0, -14, 34, 24, 'rgba(130,255,220,.32)', '#a8ffe6', 2)
    // Two alien balls inside dome
    ball(-11, -13, 10, { colors: ['#d8ffab', '#4ee658', '#15752a', '#072e11'], face: rejectPhase ? 'shock' : 'smug' })
    ball(12, -13, 10, { colors: ['#d8ffab', '#4ee658', '#15752a', '#072e11'], face: rejectPhase ? 'shock' : 'smug' })
    // Metallic saucer hull
    oval(0, 4, 62, 16, vertical(-10, 20, '#d8e6f5', '#687b99', '#253047'), INK, 2.2)
    for (let i = -3; i <= 3; i++) {
      const lit = Math.floor(t * 20 + i) % 2 === 0
      oval(i * 15, 5, 3.8, 2.6, rejectPhase ? '#ff334b' : lit ? '#ffe852' : '#4dffb8', INK, 1)
    }
    if (rejectPhase) {
      rrect(-26, -54, 52, 18, 4, '#ff2640', white, 1.5)
      label('EW!!', 0, -45, 12, white, 46)
    }
    c.restore()
  }

  // Pin trajectory: sucked up 0..0.38, hurled into gutter 0.40..0.56, slumped & stamped 0.56..1
  if (t < 0.39) {
    const up = ramp(t, 0.04, 0.34)
    pin(176 + sin(t * 32) * 4, mix(162, 108, up), 0.92, {
      rot: sin(t * 26) * 0.25,
      mood: 'panic',
      arm: t * 38,
      leg: t * 32,
    })
  } else if (t < 0.57) {
    const yeet = sat((t - 0.39) / 0.18)
    const px = mix(176, 266, yeet)
    const py = mix(106, 152, yeet) - sin(yeet * PI) * 28
    pin(px, py, 0.95, { rot: yeet * 7.5, mood: 'panic', arm: t * 40 })
  } else {
    // Act 3: Pin slumped miserably in upper-mid gutter area (y=105..165) + giant red REJECTED stamp!
    const u = sat((t - 0.57) / 0.43)
    const bounce = sin(u * 18) * Math.exp(-u * 6) * 6
    // Neon exhaust puff from fleeing UFO in upper-left/center sky
    rrect(112, 42, 118, 26, 12, 'rgba(120,255,190,.2)', '#6bffb8', 1.6)
    label('NO THANKS', 171, 56, 13, '#b8ffe0', 106, mono)

    // Pin sitting dazed in the gutter ledge, visible in upper 175px
    pin(244, 140 + bounce, 1.0, { rot: -0.78, mood: 'dizzy', arm: 0 })
    // Floating dizzy stars
    for (let s = 0; s < 3; s++) {
      const a = t * 8 + (s * PI * 2) / 3
      k.star(224 + cos(a) * 16, 110 + sin(a) * 6, 5.5, 2.3, 5, a, gold, INK, 1)
    }

    // Slammed rubber stamp on left-center (y=86..136)
    const st = back((t - 0.6) / 0.1)
    c.save()
    c.translate(122, 118)
    c.rotate(-0.18)
    c.scale(st, st)
    rrect(-56, -20, 112, 40, 5, 'rgba(255,35,65,.18)', '#ff3855', 3.5)
    label('PASS', 0, 1, 22, '#ff4d6a', 96)
    c.restore()
  }
}

// ============================================================================
// 2: AIRLOCKED (death / whoosh) — Space station decompression & popsicle pin
// ============================================================================
function sceneAirlocked(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, ball, pin, stars } = k
  const eject = 0.41

  if (t < 0.56) {
    // Inside retro sci-fi space station airlock bay
    const [sx, sy] = shake(t, eject, 0.14, 5)
    c.save()
    c.translate(sx, sy)

    // Metallic corridor walls
    box(0, 0, W, H, vertical(0, 270, '#1f2b42', '#131b2e', '#0c111f'))
    for (let i = 0; i < 6; i++) {
      box(i * 64, 0, 6, 185, '#0b101d')
      box(i * 64 + 6, 0, 2, 185, '#3b4e73')
    }
    // Hazard floor stripe
    box(0, 182, W, 88, vertical(182, 270, '#2a354d', '#111726'))
    for (let i = -2; i < 14; i++) {
      poly(
        [
          [i * 34, 182],
          [i * 34 + 16, 182],
          [i * 34 + 4, 198],
          [i * 34 - 12, 198],
        ],
        '#f2c230',
      )
    }

    // Airlock door on right (opens at eject)
    const open = ramp(t, eject, 0.08)
    rrect(198, 36, 126, 146, 8, '#040712', '#5b7196', 4)
    if (open > 0.02) {
      c.save()
      c.beginPath()
      c.moveTo(200, 38)
      c.lineTo(322, 38)
      c.lineTo(322, 180)
      c.lineTo(200, 180)
      c.closePath()
      c.clip()
      box(200, 38, 122, 142, '#030612')
      stars(33, 22, t, 180, -90)
      // Suction wind streaks
      for (let i = 0; i < 8; i++) {
        const wy = 48 + i * 17
        const wx = mix(60, 320, ((t * 6 + i * 0.19) % 1))
        line(wx, wy, wx + 42, wy, 'rgba(180,238,255,.65)', 2.4)
      }
      c.restore()
    }
    // Sliding steel door panels
    const gap = open * 60
    box(200, 38, max(0, 61 - gap), 142, '#475a7a')
    box(261 + gap, 38, max(0, 61 - gap), 142, '#475a7a')
    if (open < 0.15) {
      label('AIRLOCK', 261, 86, 14, '#ffe169', 100, mono, INK)
      label('BAY 09', 261, 108, 11, '#a9c0e6', 80, mono)
    }

    // Red emergency light pulsing
    const alarm = t >= eject - 0.1 ? 0.55 + 0.45 * sin(t * 48) : 0.25
    oval(261, 22, 14, 8, `rgba(255,40,60,${alarm})`, INK, 1.5)

    // Control pedestal + big red EJECT button on left
    rrect(52, 122, 48, 66, 6, '#334361', INK, 2)
    const press = ramp(t, eject - 0.05, 0.05)
    oval(76, 120 + press * 5, 16, 7, RED, INK, 1.8)

    // Smug Captain Ball pressing button
    const lean = ramp(t, eject - 0.1, 0.08)
    ball(56 + lean * 18, 86 + press * 6, 26, {
      colors: ['#95f5ff', '#2688e0', '#11337a', '#071436'],
      face: 'smug',
    })
    // Captain cap
    poly(
      [
        [34 + lean * 18, 64 + press * 6],
        [78 + lean * 18, 64 + press * 6],
        [86 + lean * 18, 54 + press * 6],
        [30 + lean * 18, 54 + press * 6],
      ],
      '#13254a',
      gold,
      1.6,
    )

    // Pin crewmate getting blasted out the airlock!
    if (t < eject) {
      const tremble = sin(t * 58) * 2
      pin(160 + tremble, 148, 1.0, { mood: 'panic', helmet: true, arm: t * 22 })
    } else {
      const fly = sat((t - eject) / 0.15)
      pin(mix(160, 348, fly), mix(148, 92, fly), mix(1.0, 0.55, fly), {
        rot: fly * 5.2,
        mood: 'panic',
        helmet: true,
        arm: t * 50,
      })
    }
    c.restore()
  } else {
    // Act 3 (0.56..1.0): Quiet starry deep space. Frozen popsicle-pin drifts past porthole where Captain sips coffee!
    const u = sat((t - 0.56) / 0.44)
    box(0, 0, W, H, vertical(0, 270, '#02040d', '#080e24', '#030612'))
    stars(37, 56, t, H, -10)

    // Space station steel hull & round glowing porthole on left (y=36..170)
    poly(
      [
        [0, 26],
        [128, 26],
        [148, 180],
        [0, 180],
      ],
      vertical(26, 180, '#455778', '#232f47', '#131b2c'),
      INK,
      2.5,
    )
    oval(74, 108, 44, 44, '#1b2c4d', '#8da4c9', 5)
    c.save()
    c.beginPath()
    c.arc(74, 108, 39, 0, PI * 2)
    c.clip()
    box(32, 66, 84, 84, '#14233d')
    ball(70, 114, 24, { colors: ['#95f5ff', '#2688e0', '#11337a', '#071436'], face: 'smug' })
    // Tiny steaming coffee mug held calmly inside the window
    rrect(86, 114, 14, 14, 3, white, INK, 1.5)
    line(93, 111, 93 + sin(t * 14) * 2, 104, 'rgba(255,255,255,.65)', 1.6)
    c.restore()

    // Frozen popsicle-pin drifting silently across upper-right space (y=46..158)
    const px = mix(186, 294, u)
    const py = 104 + sin(u * 5) * 8
    pin(px, py, 1.12, { rot: 0.35 + u * 2.1, mood: 'frozen', helmet: true, frozen: true })
    // Delicate floating frost sparkles
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1 + u * 3
      k.star(px + cos(a) * 34, py + sin(a) * 28, 4, 1.5, 4, a, '#d6fbff')
    }
  }
}

// ============================================================================
// 3: SPACE JUNK (cleanExit / glass) — Home run smashes proud satellite in orbit
// ============================================================================
function sceneSpaceJunk(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, burst, ring, ball, pin, stars } = k
  const hit = 0.44
  const [sx, sy] = shake(t, hit, 0.16, 7)

  c.save()
  c.translate(sx, sy)
  box(0, 0, W, H, vertical(0, 270, '#02030a', '#070e26', '#0c1c42'))
  stars(44, 52, t, 220)

  // Glowing curved Earth horizon at bottom
  oval(180, 326, 248, 134, radial(180, 210, 180, '#72e3ff', '#1c78d4', '#0b2d6e'), '#9ef6ff', 3)
  // Green continents on Earth curve
  oval(118, 228, 46, 18, '#38b566')
  oval(240, 238, 56, 22, '#34a85c')

  // Distant Moon upper-right (gets chipped after t=0.56!)
  const moonHit = t > 0.57
  oval(304, 54, 24, 24, radial(296, 46, 28, '#fffce0', '#d6d0b4', '#8f8973'), INK, 1.6)
  oval(296, 50, 5, 5, '#b8b298')
  oval(312, 62, 4, 4, '#a8a28a')
  if (moonHit) {
    // Chip missing from moon edge
    oval(283, 46, 9, 9, '#040819')
  }

  const satX = 186
  const satY = 104 + sin(t * 7) * 4

  if (t < hit) {
    // Act 1: Proud Pin-Satellite unfolding solar panels & beaming happy radio pings
    for (const s of [-1, 1]) {
      const px = satX + s * 22
      rrect(s > 0 ? px : px - 68, satY - 14, 68, 28, 3, '#1748a8', '#8ad2ff', 2)
      for (let g = 1; g < 4; g++) line(s > 0 ? px + g * 17 : px - g * 17, satY - 14, s > 0 ? px + g * 17 : px - g * 17, satY + 14, '#5eb7ff', 1)
      line(s > 0 ? px : px - 68, satY, s > 0 ? px + 68 : px, satY, '#5eb7ff', 1)
    }
    // Gold foil satellite torso + happy pin head
    rrect(satX - 18, satY - 16, 36, 34, 5, vertical(satY - 16, satY + 18, '#fff199', '#e3a624', '#8c560d'), INK, 2)
    pin(satX, satY - 6, 0.72, { mood: 'smug', helmet: true })
    label('PIN-9', satX, satY + 10, 8, INK, 30, mono)
    // Gentle green radio waves down to Earth
    for (let i = 0; i < 3; i++) {
      const ru = (t * 2.5 + i * 0.33) % 1
      ring(satX, satY + 26 + ru * 42, 10 + ru * 28, 4 + ru * 8, '#66ffaa', 2, 1 - ru)
    }
  } else {
    // Act 2-3: Shattered solar glass shards + tangled dizzy pin-astronaut in upper 175px!
    const dt = sat((t - hit) / 0.56)
    // Spinning shattered blue glass solar shards
    for (let i = 0; i < 14; i++) {
      const a = hash(i * 19 + 3) * PI * 2
      const spd = 45 + hash(i * 31) * 95
      const gx = satX + cos(a) * dt * spd
      const gy = satY + sin(a) * dt * spd * 0.72
      c.save()
      c.translate(gx, gy)
      c.rotate(dt * (i % 2 ? 9 : -8) + i)
      poly(
        [
          [-8, -4],
          [7, -6],
          [10, 5],
          [-5, 6],
        ],
        i % 3 === 0 ? '#9be8ff' : '#266de0',
        white,
        1.2,
      )
      c.restore()
    }
    // Bent dish & spinning pin tangled in glowing wire (right in upper 175px!)
    const px = satX - dt * 18
    const py = satY + sin(dt * 8) * 6
    pin(px, py, 0.96, { rot: dt * 5.2, mood: 'dizzy', helmet: true, arm: dt * 14 })
    // Tangled antenna coil around him
    ring(px, py, 24, 14, '#ffd35c', 2.2, 0.9)
    // Floating cracked "404" telemetry bubble
    if (t > 0.58) {
      rrect(px + 28, py - 38, 48, 20, 5, '#12203d', '#ff5268', 1.6)
      label('NO SIG', px + 52, py - 28, 10, '#ff7385', 44, mono)
    }
  }

  // Blazing home-run chrome ball rocketing from Earth through satellite toward the Moon!
  if (t > 0.24 && t < 0.72) {
    const bu = sat((t - 0.24) / 0.44)
    const bx = mix(24, 345, bu)
    const by = mix(230, 32, bu)
    for (let j = 1; j <= 5; j++) {
      const pu = sat(bu - j * 0.03)
      oval(mix(24, 345, pu), mix(230, 32, pu), 18 - j * 2.5, 18 - j * 2.5, j < 3 ? '#fff7b0' : '#ff7b2488')
    }
    ball(bx, by, 17, { colors: ['#ffffff', '#ffe673', '#d46317', '#3b1008'], face: 'grin', flame: true })
  }

  if (t >= hit && t < hit + 0.18) {
    const u = (t - hit) / 0.18
    burst(satX, satY, 18 + u * 64, u * 3, '#4ef2ff', '#ffffff')
    ring(satX, satY, u * 115, u * 80, '#a8f8ff', 4, 1 - u)
  }

  c.restore()
}

// ============================================================================
// 4: STONED! (out / zap) — Medusa bowling ball petrifies smug Spartan pin
// ============================================================================
function sceneStoned(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, burst, ball, pin } = k
  const zap = 0.42
  const [sx, sy] = shake(t, zap, 0.15, 5)

  c.save()
  c.translate(sx, sy)

  // Greek Olympus golden-blue temple sky
  box(0, 0, W, H, vertical(0, 178, '#2868c7', '#7ac7f5', '#ffefc4'))
  // Marble temple pediment & columns in background
  poly(
    [
      [42, 46],
      [180, 14],
      [318, 46],
    ],
    '#f2ebd9',
    INK,
    2,
  )
  box(48, 46, 264, 10, '#e3dac3')
  for (const cx of [64, 118, 242, 296]) {
    box(cx - 10, 56, 20, 118, vertical(56, 174, '#faf4e6', '#d6cbb4'))
    line(cx - 4, 56, cx - 4, 174, '#b8ac95', 1)
    line(cx + 4, 56, cx + 4, 174, '#b8ac95', 1)
  }
  // Marble temple floor
  box(0, 172, W, 100, vertical(172, 270, '#e8dfc8', '#bdb299', '#8a806b'))
  for (let i = -4; i <= 4; i++) line(180 + i * 28, 172, 180 + i * 74, 270, '#9e937c', 1.4)

  // Medusa bowling ball on right (writhing green snake hair!)
  const mx = 264
  const my = 114 + sin(t * 6) * 3
  for (let s = 0; s < 7; s++) {
    const baseA = -PI * 0.92 + (s / 6) * PI * 0.84
    const wag = sin(t * 18 + s * 1.4) * 10
    const sx1 = mx + cos(baseA) * 28
    const sy1 = my + sin(baseA) * 28
    const sx2 = mx + cos(baseA) * 52 + wag * 0.5
    const sy2 = my + sin(baseA) * 48 - abs(wag) * 0.4
    line(sx1, sy1, sx2, sy2, INK, 8)
    line(sx1, sy1, sx2, sy2, '#4ad954', 5)
    oval(sx2, sy2, 4.5, 3.5, '#76ff6b', INK, 1.3)
    oval(sx2 + (baseA > -PI * 0.5 ? 2 : -2), sy2 - 1, 1.2, 1.2, RED)
  }
  const medusaCool = t > 0.62
  ball(mx, my, 32, {
    colors: ['#baffb0', '#3ec464', '#166e3c', '#092e1d'],
    face: medusaCool ? 'cool' : 'medusa',
  })

  // Spartan Pin Hero on left: marches in smugly 0..0.41, turns to solid stone at 0.42..0.58!
  const walk = ramp(t, 0.0, 0.36)
  const px = mix(54, 118, walk)
  const py = 128
  const stoned = t >= zap + 0.05

  // Marble pedestal appears underneath once petrified
  if (stoned) {
    rrect(px - 24, py + 24, 48, 22, 3, '#c7bfb0', INK, 1.8)
    // Museum velvet rope posts
    box(px - 44, py + 12, 5, 34, gold)
    box(px + 39, py + 12, 5, 34, gold)
    c.beginPath()
    c.moveTo(px - 42, py + 20)
    c.quadraticCurveTo(px, py + 36, px + 42, py + 20)
    c.strokeStyle = '#c41d34'
    c.lineWidth = 3.5
    c.stroke()
  }

  pin(px, py, 1.15, {
    mood: stoned ? 'panic' : t > 0.36 ? 'panic' : 'smug',
    crest: true,
    stone: stoned,
    arm: stoned ? 1.1 : t * 14,
    leg: stoned ? 0 : t * 20,
    rot: stoned ? -0.14 : 0,
  })

  // Twin emerald petrifying laser beams at t = 0.41..0.58
  if (t >= zap - 0.02 && t < 0.58) {
    const beamU = 1 - sat((t - (zap + 0.08)) / 0.1)
    for (const ex of [mx - 9, mx + 9]) {
      line(ex, my - 4, px, py - 18, `rgba(115,255,90,${beamU})`, 9)
      line(ex, my - 4, px, py - 18, `rgba(240,255,220,${beamU})`, 3)
    }
    burst(px, py - 12, 26 * beamU, t * 16, '#59ff4d', '#f2ffe8')
  }

  // Act 3 gag: A tiny deadpan pigeon lands calmly on the stone pin's head!
  if (t > 0.62) {
    const land = ramp(t, 0.62, 0.12)
    const bx = mix(20, px + 3, land)
    const by = mix(30, py - 54, land) - sin(land * PI) * 18
    oval(bx, by, 9, 6, '#909eb0', INK, 1.4)
    oval(bx + 7, by - 4, 4.5, 4.5, '#a8b7c9', INK, 1.3)
    poly(
      [
        [bx + 10, by - 4],
        [bx + 15, by - 3],
        [bx + 10, by - 1],
      ],
      gold,
      INK,
      1,
    )
    oval(bx + 8, by - 5, 1.1, 1.1, INK)
  }

  c.restore()
}

// ============================================================================
// 5: KAIJU! (homer / boom) — Giant bowling-ball Kaiju atomic-bats pin skyline
// ============================================================================
function sceneKaiju(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, burst, ring, ball, pin } = k
  const blast = 0.44
  const [sx, sy] = shake(t, blast, 0.22, 8)

  c.save()
  c.translate(sx, sy)

  // Electric sunset neon skyline
  box(0, 0, W, H, vertical(0, 185, '#160830', '#631454', '#ff5b3b', '#ffbe55'))
  // Giant glowing sunset sun disc
  oval(245, 92, 54, 54, radial(245, 92, 54, '#fff8c4', '#ff9b3d', '#ff475a00'))

  // City bay water at bottom
  box(0, 178, W, 94, vertical(178, 270, '#10254a', '#060d20'))

  // Colossal bowling-ball Kaiju rising on left-center!
  const rise = ramp(t, 0.0, 0.25)
  const kx = 104
  const ky = mix(220, 110, rise) + sin(t * 9) * 3
  const charge = ramp(t, 0.24, 0.18)

  // Glowing dorsal energy fins behind Kaiju
  for (let i = 0; i < 5; i++) {
    const fy = ky - 46 + i * 18
    const finCol = charge > 0.2 ? '#42f6ff' : '#2ea853'
    poly(
      [
        [kx - 34, fy],
        [kx - 60 - (i === 2 ? 12 : 0), fy - 8],
        [kx - 40, fy + 12],
      ],
      finCol,
      INK,
      2,
    )
  }

  // Kaiju massive spiked body & head (expressive giant bowling ball!)
  oval(kx - 4, ky + 48, 52, 42, '#1d6938', INK, 2.6)
  ball(kx, ky, 46, {
    colors: ['#90ff94', '#2eb854', '#12592c', '#062113'],
    face: 'reptile',
  })

  // Kaiju roaring atomic mouth
  const roar = t >= 0.34 && t < 0.64 ? 1 : 0.3
  oval(kx + 22, ky + 16, 18, 12 * roar, '#1b0818', INK, 2)
  if (charge > 0.2 && t < 0.62) {
    oval(kx + 26, ky + 16, 11 * charge, 8 * charge, '#8cfaff')
  }

  // Pin-skyscrapers on right: intact 0..0.44, blasted sky-high 0.44..1.0!
  const bldgs: readonly [number, number, number][] = [
    [208, 148, 0.95],
    [252, 134, 1.12],
    [298, 146, 0.98],
    [336, 156, 0.82],
  ]
  if (t < blast) {
    for (const [bx, by, bs] of bldgs) {
      pin(bx, by, bs, { mood: t > 0.26 ? 'panic' : 'happy', arm: t > 0.26 ? t * 34 : 0 })
    }
  } else {
    const dt = sat((t - blast) / 0.56)
    // Smoking rubble island in background
    poly(
      [
        [182, 182],
        [220, 154],
        [278, 162],
        [345, 148],
        [360, 182],
      ],
      '#281d33',
      INK,
      2,
    )
    // Pin-skyscrapers blasting wildly into orbit!
    for (let i = 0; i < bldgs.length; i++) {
      const [bx, by, bs] = bldgs[i]
      const fx = bx + (i * 22 + 45) * dt * 1.4
      const fy = by - dt * (150 + i * 24) + dt * dt * 40
      pin(fx, fy, bs * (1 - dt * 0.35), { rot: dt * (8 + i * 3), mood: 'ko' })
    }
  }

  // Massive atomic cyan plasma bowling-beam at t=0.43..0.60!
  if (t >= blast - 0.02 && t < 0.62) {
    const bu = 1 - sat((t - (blast + 0.08)) / 0.1)
    poly(
      [
        [kx + 28, ky + 10],
        [370, 52],
        [370, 168],
        [kx + 28, ky + 24],
      ],
      `rgba(62,245,255,${bu * 0.82})`,
    )
    line(kx + 28, ky + 16, 370, 110, `rgba(255,255,255,${bu})`, 14 * bu)
    burst(256, 126, 72 * bu, t * 14, '#ff48b0', '#e3ffff')
    ring(256, 126, (1 - bu) * 140 + 25, (1 - bu) * 90 + 18, '#6ef7ff', 5, bu)
  }

  // Act 3 gag (0.62..1.0): Victorious Kaiju flexing & chewing a bent radio tower while tiny choppers flee!
  if (t > 0.6) {
    // Bent radio tower toothpick sticking out of Kaiju's grin
    line(kx + 24, ky + 16, kx + 76, ky + 4, '#dfe8f5', 3)
    line(kx + 58, ky + 8, kx + 66, ky - 4, '#ff4252', 2.4)
    // Two tiny fleeing neon helicopters in upper-right sky (y=36..86)
    const hu = sat((t - 0.6) / 0.4)
    for (let hIdx = 0; hIdx < 2; hIdx++) {
      const hx = mix(205 + hIdx * 36, 380, hu)
      const hy = 46 + hIdx * 28 + sin(t * 22 + hIdx) * 3
      oval(hx, hy, 11, 5.5, '#ff4d61', INK, 1.4)
      line(hx - 14, hy - 7, hx + 14, hy - 7, white, 1.8)
      line(hx - 10, hy, hx - 20, hy - 2, '#ff4d61', 2.4)
    }
  }

  c.restore()
}

// ============================================================================
// 6: BLACK HOLE (whiff / whoosh) — Pin whiffs & spaghettifies into singularity
// ============================================================================
function sceneBlackHole(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, rrect, vertical, radial, label, mono, ring, ball, pin, stars } = k
  const suck = 0.44

  box(0, 0, W, H, vertical(0, 270, '#070214', '#160736', '#06020f'))
  stars(66, 55, t, H)

  const hx = 180
  const hy = 104

  // Accretion disk glow behind event horizon
  for (let i = 4; i >= 1; i--) {
    const rad = 26 + i * 16 + sin(t * 10 + i) * 2
    oval(
      hx,
      hy,
      rad * 1.45,
      rad * 0.42,
      null,
      i % 2 === 0 ? `rgba(255,148,46,${0.65 - i * 0.1})` : `rgba(182,76,255,${0.7 - i * 0.1})`,
      6 - i,
    )
  }
  // Swirling orange-violet event horizon core
  oval(hx, hy, 44, 44, radial(hx, hy, 44, '#000000', '#000000', '#ff8c24', '#8f2bff00'))
  oval(hx, hy, 25, 25, '#000000', '#ffc966', 2.2)

  // Incoming chrome pitch zooms cleanly past the pin!
  if (t < 0.56) {
    const pu = sat(t / 0.52)
    const bx = mix(24, 345, pu)
    const by = mix(172, 134, pu)
    ball(bx, by, 14, { colors: ['#e8fcff', '#45d0ff', '#1a429e', '#081236'], spin: t * 28 })
  }

  // Pin swings wildly at t=0.25..0.38, whiffs, and SPAGHETTIFIES into the black hole at t=0.38..0.60!
  if (t < 0.38) {
    const swing = ramp(t, 0.24, 0.12)
    const px = 114
    const py = 148
    pin(px, py, 0.96, { mood: swing > 0.2 ? 'panic' : 'smug', rot: swing * 0.55, arm: swing * 5 })
    // Miniature glowing bat swinging through empty air
    c.save()
    c.translate(px + 10, py - 2)
    c.rotate(-1.2 + swing * 3.1)
    rrect(0, -3.5, 34, 7, 3, '#e8b668', INK, 1.5)
    c.restore()
  } else if (t < 0.62) {
    const u = sat((t - 0.38) / 0.24)
    const px = mix(114, hx, u * u)
    const py = mix(148, hy, u * u)
    const stretch = 1 + sin(u * PI) * 2.6
    const thin = max(0.15, 1 - u * 0.85)
    pin(px, py, 0.95, {
      rot: -0.7 + u * 6.5,
      mood: 'panic',
      sx: thin,
      sy: stretch,
      alpha: 1 - max(0, (u - 0.72) / 0.28),
    })
    ring(hx, hy, 28 + u * 55, 14 + u * 26, '#ffad42', 3, 1 - u)
  } else {
    // Act 3 (0.62..1.0): Black hole burps out a tiny floating red neck-stripe ribbon & "0-1" hologram!
    const u = sat((t - 0.62) / 0.38)
    const burp = back(u / 0.25)
    // Tiny burp bubble
    oval(hx + 44, hy - 34, 24 * burp, 14 * burp, 'rgba(255,235,170,.2)', '#ffd270', 1.8)
    label('BURP', hx + 44, hy - 33, 10, '#ffe89e', 42, mono)

    // Floating red neck-stripe ring drifting slowly away in upper space
    c.save()
    c.translate(hx - 48 - u * 26, hy - 22 - sin(u * 6) * 8)
    c.rotate(u * 3.2)
    rrect(-14, -4, 28, 8, 3, RED, INK, 1.5)
    c.restore()

    // Glowing "STRIKE 1" / "0-1" hologram on right
    rrect(246, 86, 70, 32, 6, 'rgba(40,14,72,.78)', '#4ef2ff', 1.8)
    label('WHIFF', 281, 102, 14, '#8ffaff', 62, mono)
  }

  // Front lip of accretion disk crossing in front of black core
  c.beginPath()
  c.ellipse(hx, hy, 56, 15, 0, 0.1, PI - 0.1)
  c.strokeStyle = '#ffbe55'
  c.lineWidth = 4
  c.stroke()
}

// ============================================================================
// 7: SPLIT ATOM (split / boom) — Nuclear lab cleaves 1 pin into glowing 7-10 split
// ============================================================================
function sceneSplitAtom(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, burst, ring, ball, pin } = k
  const fission = 0.45
  const [sx, sy] = shake(t, fission, 0.18, 7)

  c.save()
  c.translate(sx, sy)

  // Retro 1950s atomic laboratory backdrop
  box(0, 0, W, H, vertical(0, 185, '#0b1e1b', '#14382f', '#0a1f1b'))
  for (let x = 24; x < W; x += 48) line(x, 0, x, 185, 'rgba(80,255,170,.08)', 1)
  for (let y = 24; y < 185; y += 36) line(0, y, W, y, 'rgba(80,255,170,.08)', 1)

  // Glowing green oscilloscope panel upper right
  rrect(254, 24, 86, 44, 5, '#05140e', '#48ff9c', 1.8)
  c.beginPath()
  for (let i = 0; i <= 24; i++) {
    const ox = 260 + i * 3.1
    const amp = t >= fission ? 13 : 5
    const oy = 46 + sin(i * 0.9 + t * 38) * amp
    if (i === 0) c.moveTo(ox, oy)
    else c.lineTo(ox, oy)
  }
  c.strokeStyle = t >= fission ? '#ff5566' : '#5cff9d'
  c.lineWidth = 2
  c.stroke()

  // Lab steel bench floor
  box(0, 178, W, 94, vertical(178, 270, '#36454a', '#1b2429'))
  // Twin chrome particle-collider magnet coils on far left & right
  for (const s of [-1, 1]) {
    const cx = s < 0 ? 22 : 338
    rrect(cx - 18, 72, 36, 98, 6, vertical(72, 170, '#c2d4e0', '#546978', '#23303b'), INK, 2)
    for (let r = 0; r < 4; r++) box(cx - 14, 84 + r * 20, 28, 7, '#f5c238')
  }

  if (t < fission) {
    // Act 1: Nerdy pin scientist smiling proudly in center while glowing ball accelerates!
    const bob = sin(t * 10) * 2
    // Orbiting electron rings around the center pin
    for (const ang of [-0.5, 0.5]) {
      c.save()
      c.translate(180, 128)
      c.rotate(ang + t * 3)
      oval(0, 0, 48, 16, null, 'rgba(100,255,220,.55)', 1.8)
      oval(cos(t * 18) * 48, sin(t * 18) * 16, 4, 4, '#a6ffe8')
      c.restore()
    }
    pin(180, 134 + bob, 1.08, { mood: t > 0.34 ? 'panic' : 'happy', goggles: true, arm: t > 0.34 ? t * 30 : 0 })

    // Subatomic glowing bowling ball shooting from left coil right at him!
    if (t > 0.22) {
      const bu = sat((t - 0.22) / (fission - 0.22))
      const bx = mix(36, 178, bu * bu)
      line(36, 128, bx, 128, '#72fff2', 6)
      ball(bx, 128, 13, { colors: ['#ffffff', '#72fff2', '#1794b8', '#072a45'], face: 'holes', spin: t * 40 })
    }
  } else {
    // Act 2-3: Miniature glowing mushroom cloud in center + two frazzled split pins blasted to opposite coils!
    const dt = sat((t - fission) / 0.55)
    const fly = ease(dt * 3.2)

    // Glowing nuclear fission mushroom cloud dead center (upper 175px)
    const stemH = mix(10, 82, ease(dt * 2.4))
    rrect(164, 166 - stemH, 32, stemH, 10, vertical(166 - stemH, 166, '#fff399', '#ff9830', '#5a4438'), INK, 1.8)
    oval(180, 166 - stemH, 54 * ease(dt * 2.8) + 12, 30 * ease(dt * 2.8) + 8, radial(180, 158 - stemH, 58, '#ffffde', '#a6ff78', '#33c464'), INK, 2)
    ring(180, 132 - stemH * 0.3, 42 + sin(dt * 10) * 6, 10, '#d8ff99', 2.5, 0.85)

    // Two charred, frazzled pins slammed onto far left (7) and far right (10) magnet walls!
    const lx = mix(172, 64, fly)
    const rx = mix(188, 296, fly)
    pin(lx, 130 + sin(dt * 18) * (1 - fly) * 6, 0.96, { rot: -0.22, mood: 'dizzy', goggles: true, charred: true })
    pin(rx, 130 + sin(dt * 18) * (1 - fly) * 6, 0.96, { rot: 0.22, mood: 'dizzy', goggles: true, charred: true })
    // Label "7" and "10" floating above the split pins
    if (t > 0.56) {
      label('7', 64, 72, 22, '#9eff78', 30, 'Impact, sans-serif', INK)
      label('10', 296, 72, 22, '#9eff78', 36, 'Impact, sans-serif', INK)
    }

    // Flash at fission moment
    if (dt < 0.22) {
      const f = 1 - dt / 0.22
      burst(180, 128, 30 + (1 - f) * 110, dt * 6, '#7dff6b', '#ffffff')
      box(0, 0, W, H, `rgba(220,255,220,${f * 0.85})`)
    }
  }
  c.restore()
}

// ============================================================================
// 8: ATLAS KO (fielderDown / crash) — Titan Atlas drops the Earth on himself!
// ============================================================================
function sceneAtlasKO(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, burst, ring, ball, pin, star } = k
  const bonk = 0.44
  const [sx, sy] = shake(t, bonk + 0.06, 0.22, 8)

  c.save()
  c.translate(sx, sy)

  // Classical Greek starry twilight temple summit
  box(0, 0, W, H, vertical(0, 185, '#111b47', '#354894', '#e88b5a'))
  k.stars(88, 30, t, 120)
  // Marble mountain cliff plinth
  poly(
    [
      [0, 270],
      [62, 168],
      [298, 168],
      [360, 270],
    ],
    vertical(168, 270, '#cfc4ad', '#877c66', '#4a4236'),
    INK,
    2.4,
  )

  const dropU = ramp(t, bonk + 0.03, 0.13)
  const bounce = t > bonk + 0.16 ? abs(sin((t - bonk - 0.16) * 20)) * Math.exp(-(t - bonk - 0.16) * 7) * 12 : 0
  const globeY = mix(68, 132, dropU * dropU) - bounce

  // Atlas pin: proudly holding up Earth 0..0.44, flattened underneath Earth 0.47..1.0!
  if (t < bonk + 0.09) {
    const strain = sin(t * 24) * 1.5
    // Raised muscular stick arms supporting the Earth
    line(166, 134, 146, 98, INK, 5)
    line(194, 134, 214, 98, INK, 5)
    pin(180 + strain, 146, 1.15, { mood: t > bonk - 0.04 ? 'ko' : 'smug', crest: true })
  } else {
    // Only Atlas's comical flattened shoes & dizzy white gloves sticking out from under the Earth!
    oval(122, 168, 15, 7, '#283654', INK, 1.8)
    oval(238, 168, 15, 7, '#283654', INK, 1.8)
    oval(134, 154, 9, 6, white, INK, 1.5)
    oval(226, 154, 9, 6, white, INK, 1.5)
  }

  // Giant glossy Earth globe!
  c.save()
  c.translate(180, globeY)
  c.rotate(t > bonk + 0.14 ? sin((t - bonk) * 12) * Math.exp(-(t - bonk) * 3) * 0.25 : 0)
  oval(0, 0, 44, 44, radial(-14, -16, 62, '#99f5ff', '#268fe0', '#10448f', '#071b47'), INK, 2.5)
  // Continents
  oval(-14, -8, 16, 12, '#45c763', '#236e36', 1.2)
  oval(16, 6, 15, 13, '#45c763', '#236e36', 1.2)
  oval(2, -24, 14, 7, '#52d670')
  oval(-12, -16, 10, 5, 'rgba(255,255,255,.55)')
  c.restore()

  // Line-drive flaming chrome ball nails Atlas right in the face at t=0.44!
  if (t > 0.24 && t < 0.62) {
    const bu = sat((t - 0.24) / 0.36)
    const bx = mix(-24, 388, bu)
    const by = mix(142, 108, bu)
    ball(bx, by, 15, { colors: ['#fff4c4', '#ff7038', '#a11d1d', '#2b070a'], face: 'angry', flame: true })
  }

  if (t >= bonk && t < bonk + 0.18) {
    const u = (t - bonk) / 0.18
    burst(180, 126, 18 + u * 55, u * 4, '#ffd942', '#ffffff')
  }
  if (t >= bonk + 0.14 && t < bonk + 0.34) {
    const u = (t - bonk - 0.14) / 0.2
    ring(180, 168, 30 + u * 105, 8 + u * 20, '#fff2b0', 4, 1 - u)
  }

  // Act 3 gag: Orbiting cartoon golden dizzy stars circling the whole Earth!
  if (t > 0.56) {
    for (let s = 0; s < 5; s++) {
      const a = t * 7.5 + (s * PI * 2) / 5
      star(180 + cos(a) * 58, globeY - 34 + sin(a) * 14, 7.5, 3.2, 5, a, gold, INK, 1.4)
    }
  }

  c.restore()
}

// ============================================================================
// 9: DEEP DIVE (dive / splash) — Diver pin slips past giant Kraken to touch 1B chest!
// ============================================================================
function sceneDeepDive(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, burst, ring, ball, pin } = k
  const slam = 0.45
  const [sx, sy] = shake(t, slam, 0.15, 6)

  c.save()
  c.translate(sx, sy)

  // Bioluminescent abyssal ocean depths
  box(0, 0, W, H, vertical(0, 270, '#04253d', '#084c6b', '#041d2e'))
  // Underwater caustic light shafts from surface
  for (let i = 0; i < 4; i++) {
    const rx = 55 + i * 85 + sin(t * 5 + i) * 8
    poly(
      [
        [rx - 12, 0],
        [rx + 14, 0],
        [rx + 42, 190],
        [rx - 22, 190],
      ],
      'rgba(120,248,255,.07)',
    )
  }
  // Sandy seafloor
  box(0, 168, W, 105, vertical(168, 270, '#1e4a52', '#0d262e'))

  // Glowing golden Treasure Base ("1B") on right seafloor!
  rrect(254, 138, 56, 36, 5, vertical(138, 174, '#ffdc5c', '#c97b18'), INK, 2.2)
  box(254, 152, 56, 5, '#7a440a')
  label('1B', 282, 166, 12, INK, 40, mono)

  // Colossal Crimson Kraken Bowling-Ball Monster hovering upper-center!
  const tangled = t >= 0.56
  const kx = 178
  const ky = 72 + sin(t * 6) * 4

  // Giant tentacles! Reaching & slamming 0..0.52, hilariously tied in a pretzel knot 0.56..1.0!
  if (!tangled) {
    const reach = ramp(t, 0.2, 0.24)
    for (const s of [-1, 1]) {
      const tx = mix(kx + s * 64, 245 + s * 22, reach)
      const ty = mix(118, 146, reach)
      c.beginPath()
      c.moveTo(kx + s * 24, ky + 18)
      c.quadraticCurveTo(kx + s * 58, 138, tx, ty)
      c.strokeStyle = INK
      c.lineWidth = 17
      c.stroke()
      c.strokeStyle = '#cf274e'
      c.lineWidth = 12
      c.stroke()
      oval(tx, ty, 6, 6, '#ff85a2', INK, 1.3)
    }
  } else {
    // Tied in an absurd pretzel knot right below its angry cross-eyed face!
    for (const [ox, oy] of [
      [-26, 46],
      [26, 46],
      [0, 56],
    ]) {
      oval(kx + ox, ky + oy, 22, 13, '#cf274e', INK, 2.2)
      oval(kx + ox, ky + oy, 8, 5, '#073c57', INK, 1.5)
    }
  }

  // Kraken giant bowling-ball head
  ball(kx, ky, 34, {
    colors: ['#ff8aa8', '#d9234e', '#780b29', '#2b0310'],
    face: tangled ? 'shock' : 'angry',
  })

  // Diver Pin: dives headfirst 0..0.44, slips out like soap 0.45..0.58, victory pose on 1B chest 0.58..1!
  if (t < slam) {
    const du = sat(t / slam)
    const px = mix(38, 224, du)
    const py = mix(132, 146, du) - sin(du * PI) * 26
    pin(px, py, 0.92, { rot: 1.32, mood: 'happy', diver: true, leg: t * 28 })
  } else if (t < 0.58) {
    const pop = sat((t - slam) / 0.13)
    const px = mix(224, 282, pop)
    const py = mix(146, 112, pop) - sin(pop * PI) * 28
    pin(px, py, 0.95, { rot: mix(1.32, 0, pop), mood: 'smug', diver: true })
  } else {
    // Victory pose atop the gleaming 1B chest (y=80..146, clear in upper 175px!)
    const bob = abs(sin(t * 12)) * 4
    pin(282, 112 - bob, 0.96, { mood: 'smug', diver: true, arm: t * 18 })
    // Smug bubbles rising from diver helmet
    for (let b = 0; b < 4; b++) {
      const bu = ((t * 1.8 + b * 0.25) % 1)
      oval(282 + sin(bu * 10 + b) * 7, 86 - bu * 56, 3 + bu * 3, 3 + bu * 3, 'rgba(190,250,255,.35)', '#c8fbff', 1.2)
    }
  }

  // Splash bubble explosion at t=0.45!
  if (t >= slam && t < slam + 0.2) {
    const u = (t - slam) / 0.2
    burst(238, 146, 18 + u * 52, u * 3, '#4ef2ff', '#ffffff')
    ring(238, 146, 20 + u * 75, 16 + u * 55, '#bdfaff', 3.5, 1 - u)
  }

  c.restore()
}

// ============================================================================
// 10: ARK SAFE (safe / bell) — Pin beats giant wave-ball onto the Ark!
// ============================================================================
function sceneArkSafe(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, ball, pin } = k
  const clear = ramp(t, 0.52, 0.14)

  // Sky shifts from apocalyptic storm indigo to bright golden-blue rainbow sky!
  box(
    0,
    0,
    W,
    180,
    vertical(
      0,
      180,
      clear > 0.5 ? '#1e66c7' : '#0f1629',
      clear > 0.5 ? '#5cb8ff' : '#263659',
      clear > 0.5 ? '#ffe7a3' : '#3a506b',
    ),
  )

  // Retro rainbow arching across upper sky in Act 3!
  if (clear > 0.1) {
    c.save()
    c.globalAlpha = clear * 0.85
    const rCols = ['#ff4252', '#ff9e2c', '#ffe44d', '#4ce06b', '#42c4ff', '#9c5cff']
    for (let i = 0; i < rCols.length; i++) {
      c.beginPath()
      c.arc(210, 178, 145 - i * 6.5, PI, 0)
      c.strokeStyle = rCols[i]
      c.lineWidth = 6.5
      c.stroke()
    }
    c.restore()
  }

  // Torrential rain streaks in Act 1-2
  if (clear < 0.8) {
    c.save()
    c.globalAlpha = (1 - clear) * 0.6
    for (let i = 0; i < 28; i++) {
      const rx = ((hash(i * 17) * W - t * 180) % W + W) % W
      const ry = ((hash(i * 29) * 180 + t * 420) % 180)
      line(rx, ry, rx - 6, ry + 14, '#a6d8ff', 1.4)
    }
    c.restore()
  }

  // Flood ocean waves
  box(0, 172, W, 100, vertical(172, 270, '#166685', '#0b3852', '#061d2e'))

  // Grand wooden Ark on right (bobbing gently)
  const bob = sin(t * 7) * 3
  const arkX = 248
  const arkY = 148 + bob
  poly(
    [
      [arkX - 82, arkY - 12],
      [arkX + 86, arkY - 12],
      [arkX + 64, arkY + 30],
      [arkX - 66, arkY + 30],
    ],
    vertical(arkY - 12, arkY + 30, '#a8602c', '#693616'),
    INK,
    2.4,
  )
  // Ark cabin house
  rrect(arkX - 42, arkY - 46, 86, 36, 4, '#c4793c', INK, 2)
  poly(
    [
      [arkX - 50, arkY - 44],
      [arkX + 1, arkY - 64],
      [arkX + 52, arkY - 44],
    ],
    '#7d3d18',
    INK,
    2,
  )
  label('ARK', arkX, arkY - 26, 13, '#ffe7a3', 55, mono, INK)

  // Gangplank ramp (open 0..0.44, slams shut at 0.45..0.52!)
  const shut = ramp(t, 0.45, 0.08)
  c.save()
  c.translate(arkX - 78, arkY - 8)
  c.rotate(mix(-0.28, -1.45, shut))
  rrect(-56, -4, 58, 9, 2, '#d48d48', INK, 1.8)
  c.restore()

  // Furious giant wave bowling-ball chasing the pin!
  const waveU = ramp(t, 0.0, 0.48)
  const wx = mix(-20, 128, waveU) - clear * 38
  const wy = 144 + sin(t * 14) * 4
  // Foaming wave crest behind ball
  oval(wx - 12, wy + 18, 42, 24, '#3ab5d9', INK, 2)
  ball(wx, wy, 28, {
    colors: ['#d4fbff', '#3ac4eb', '#126499', '#072445'],
    face: clear > 0.3 ? 'angry' : 'grin',
  })

  // Pin sprints for his life 0..0.44, dives aboard 0.44..0.54, lounges safely on deck 0.54..1!
  if (t < 0.45) {
    const run = sat(t / 0.45)
    pin(mix(56, 182, run), mix(154, 126, run) - abs(sin(t * 32)) * 6, 0.85, {
      mood: 'panic',
      leg: t * 36,
      arm: t * 36,
    })
  } else {
    const u = sat((t - 0.45) / 0.55)
    const hop = u < 0.18 ? sin((u / 0.18) * PI) * 18 : 0
    pin(mix(182, 206, sat(u * 4)), arkY - 26 - hop, 0.88, {
      mood: u > 0.2 ? 'smug' : 'happy',
      arm: u > 0.2 ? sin(t * 14) * 2 : 0,
    })
    // Little white dove flying overhead with olive leaf!
    const dx = mix(360, 224, ramp(t, 0.54, 0.22))
    const dy = 66 + sin(t * 16) * 5
    oval(dx, dy, 10, 5.5, white, INK, 1.4)
    poly(
      [
        [dx - 2, dy - 3],
        [dx + 6, dy - 14 - sin(t * 28) * 5],
        [dx + 10, dy - 2],
      ],
      white,
      INK,
      1.3,
    )
    oval(dx - 13, dy + 2, 5, 2.5, '#5ce064', INK, 1)
  }
}

// ============================================================================
// 11: T-REX ARMS (miss / pop) — Fearsome T-Rex ball whiffs with tiny 4-inch arms!
// ============================================================================
function sceneTRexArms(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, burst, ball, pin } = k
  const flop = 0.46
  const [sx, sy] = shake(t, flop, 0.14, 6)

  c.save()
  c.translate(sx, sy)

  // Fiery sunset Cretaceous mesa canyon
  box(0, 0, W, 178, vertical(0, 178, '#2b0d38', '#9e2b45', '#ff9b42'))
  poly(
    [
      [0, 175],
      [35, 118],
      [96, 118],
      [124, 175],
      [256, 175],
      [286, 126],
      [342, 126],
      [360, 175],
    ],
    '#5e1d36',
    INK,
    2,
  )
  box(0, 170, W, 102, vertical(170, 270, '#c4633b', '#7d3420', '#421910'))

  // Three unharmed bowling pins standing on right!
  const mock = t > 0.56
  for (let i = 0; i < 3; i++) {
    const px = 262 + i * 28
    const py = 148 + (i === 1 ? 6 : 0)
    const laugh = mock ? abs(sin(t * 18 + i)) * 5 : 0
    pin(px, py - laugh, 0.88, {
      mood: mock ? 'smug' : t > 0.25 ? 'panic' : 'happy',
      arm: mock ? t * 24 + i : 0,
    })
  }

  // Judge "0.0" scorecard held up by laughing pins in Act 3!
  if (mock) {
    const pop = back((t - 0.56) / 0.12)
    c.save()
    c.translate(290, 82)
    c.scale(pop, pop)
    rrect(-28, -20, 56, 36, 5, white, INK, 2.2)
    label('0.0', 0, -1, 22, RED, 48)
    c.restore()
  }

  // Massive terrifying T-Rex bowling-ball monster on left!
  const lunge = ramp(t, 0.22, 0.2)
  const faceplant = ramp(t, flop - 0.04, 0.1)
  const rx = mix(98, 152, lunge)
  const ry = mix(116, 142, faceplant)
  const rRot = mix(-0.08, 0.62, faceplant)

  c.save()
  c.translate(rx, ry)
  c.rotate(rRot)
  // Giant scaly T-Rex tail & legs
  poly(
    [
      [-34, 10],
      [-92, -6],
      [-74, 24],
      [-28, 30],
    ],
    '#b83324',
    INK,
    2.4,
  )
  // Big bowling-ball T-Rex head & body
  ball(0, 0, 44, {
    colors: ['#ffad66', '#e04224', '#851812', '#2e0608'],
    face: faceplant > 0.5 ? 'shock' : 'reptile',
  })
  // Huge fanged jaw
  poly(
    [
      [14, 18],
      [48, 22],
      [44, 34],
      [12, 32],
    ],
    '#8f1c14',
    INK,
    2,
  )
  for (let f = 0; f < 4; f++) {
    poly(
      [
        [18 + f * 7, 19],
        [21 + f * 7, 27],
        [24 + f * 7, 19],
      ],
      white,
      INK,
      1,
    )
  }

  // THE PUNCHLINE: Hilariously microscopic 4-inch stubby T-Rex arms frantically wiggling!
  const wiggle = sin(t * 44) * 5
  for (const dy of [-2, 8]) {
    line(36, 4 + dy, 48, 2 + dy + wiggle, INK, 5.5)
    line(36, 4 + dy, 48, 2 + dy + wiggle, '#f06438', 3)
    // Two microscopic claws
    line(48, 2 + dy + wiggle, 52, dy + wiggle, INK, 1.8)
    line(48, 2 + dy + wiggle, 52, 4 + dy + wiggle, INK, 1.8)
  }
  c.restore()

  // Dust poof when snout hits dirt at t=0.46!
  if (t >= flop && t < flop + 0.24) {
    const u = (t - flop) / 0.24
    for (let i = 0; i < 6; i++) {
      const a = -PI + (i / 5) * PI
      oval(184 + cos(a) * u * 44, 168 + sin(a) * u * 26, 14 * (1 - u * 0.5), 11 * (1 - u * 0.5), `rgba(245,212,170,${1 - u})`)
    }
    if (u < 0.5) burst(184, 164, 24 * (1 - u * 2), u * 3, '#ffe066', '#ffffff')
  }

  c.restore()
}

// ============================================================================
// 12: SPACE TURKEY (turkey / bell) — Triple starfighters form Cyborg Space Turkey!
// ============================================================================
function sceneSpaceTurkey(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, burst, ring, ball, pin, stars } = k
  const boom = 0.44
  const [sx, sy] = shake(t, boom, 0.16, 6)

  c.save()
  c.translate(sx, sy)

  // Psychedelic synthwave nebula cosmos
  box(0, 0, W, H, vertical(0, 270, '#090221', '#270a59', '#0e052b'))
  oval(180, 108, 170, 95, radial(180, 108, 170, '#ff2cc444', '#2cf2ff22', '#00000000'))
  stars(121, 58, t, H)

  if (t < boom) {
    // Act 1: Three chrome starfighter balls zooming in V-formation toward 3 alien saucers!
    const u = sat(t / boom)
    for (let i = -1; i <= 1; i++) {
      const sx2 = 180 + i * 74
      const sy2 = 66 + abs(i) * 18 + sin(t * 14 + i) * 3
      oval(sx2, sy2, 28, 9, '#9ab2cf', INK, 1.8)
      oval(sx2, sy2 - 5, 14, 9, '#72ff9f', INK, 1.5)
      // Chrome balls screaming up from bottom
      const bx = mix(180 + i * 110, sx2, u * u)
      const by = mix(252 + abs(i) * 20, sy2 + 12, u * u)
      line(bx, by, bx, by + 34, '#4cf8ff88', 5)
      ball(bx, by, 14, { colors: ['#ffffff', '#ffe666', '#d46618', '#330c06'], spin: t * 30 })
    }
  } else {
    // Act 2-3: Colossal Golden Cyborg Space Turkey with holographic rainbow tail & eye-lasers!
    const dt = sat((t - boom) / 0.56)
    const pop = back(dt / 0.22)
    const cx = 180
    const cy = 114 + sin(t * 10) * 3

    c.save()
    c.translate(cx, cy)
    c.scale(pop, pop)

    // Holographic neon rainbow tail fan (7 feathers!)
    const fCols = ['#ff365e', '#ff9624', '#ffe83d', '#42f578', '#38e8ff', '#6c6bff', '#ff42e8']
    for (let i = 0; i < 7; i++) {
      const a = -PI * 0.88 + (i / 6) * PI * 0.76
      c.save()
      c.rotate(a)
      oval(0, -56, 13, 36, fCols[i], INK, 2)
      oval(0, -68, 5, 10, white)
      c.restore()
    }

    // Jetpack twin flame thrusters
    for (const s of [-1, 1]) {
      rrect(s * 34 - 8, 6, 16, 26, 4, '#6b7d99', INK, 1.8)
      poly(
        [
          [s * 34 - 6, 32],
          [s * 34, 48 + sin(t * 50 + s) * 8],
          [s * 34 + 6, 32],
        ],
        '#4cf8ff',
      )
    }

    // Chrome-plated turkey torso with "X X X" badge
    oval(0, 12, 34, 28, radial(-10, -4, 42, '#fff9c4', '#ffba30', '#a8510c', '#3d1504'), INK, 2.4)
    rrect(-22, 4, 44, 16, 4, '#141c30', '#4cf8ff', 1.6)
    label('X X X', 0, 13, 12, '#ffe852', 40, mono)

    // Expressive turkey head + cybernetic laser visor + wattle
    oval(0, -24, 19, 17, radial(-5, -28, 22, '#fff8c4', '#f5a824', '#8c400a'), INK, 2.2)
    // Red wattle & golden beak
    oval(9, -15, 5, 8, RED, INK, 1.4)
    poly(
      [
        [-5, -20],
        [5, -20],
        [0, -10],
      ],
      gold,
      INK,
      1.5,
    )
    // Glowing cyan Robo-Visor
    rrect(-16, -32, 32, 9, 3, '#4cf8ff', INK, 1.8)

    // Celebratory twin rainbow laser beams pulsing outward from visor!
    if (dt > 0.16) {
      for (const s of [-1, 1]) {
        const ly = -28 + sin(t * 18) * 14
        line(s * 14, -28, s * 175, ly - 24, '#ff48e688', 7)
        line(s * 14, -28, s * 175, ly - 24, '#9effff', 2.5)
      }
    }
    c.restore()

    // Two tiny awestruck alien pins saluting on lower sides
    pin(52, 144, 0.72, { mood: 'happy', helmet: true, arm: t * 14 })
    pin(308, 144, 0.72, { mood: 'happy', helmet: true, arm: t * 14 + 2 })

    if (dt < 0.2) {
      const f = 1 - dt / 0.2
      burst(180, 108, 28 + (1 - f) * 120, dt * 4, '#ff42d9', '#fffbe0')
      ring(180, 108, (1 - f) * 165, (1 - f) * 115, '#5cf6ff', 5, f)
    }
  }
  c.restore()
}

// ============================================================================
// 13: DOOMSDAY (clear / boom) — Rogue AI ball hits red button & vaporizes Planet Pin
// ============================================================================
function sceneDoomsday(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, burst, ring, ball, pin, stars } = k
  const press = 0.42
  const boom = 0.5

  if (t < boom) {
    // Act 1: Cold-war retro sci-fi war room with Doomsday Clock & HAL-10 bowling ball!
    box(0, 0, W, H, vertical(0, 270, '#121824', '#1f2838', '#0c1018'))

    // Giant backlit Doomsday Clock center-top (ticks to 12:00 at t=0.42!)
    oval(180, 68, 42, 42, '#f5f2e4', '#d43542', 4)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      line(180 + cos(a) * 32, 68 + sin(a) * 32, 180 + cos(a) * 38, 68 + sin(a) * 38, INK, 2)
    }
    // Hour hand at 12, minute hand sweeping from 11:55 -> 12:00
    line(180, 68, 180, 44, INK, 3.5)
    const minAng = mix(-PI * 0.5 - 0.55, -PI * 0.5, ramp(t, 0.0, press))
    line(180, 68, 180 + cos(minAng) * 32, 68 + sin(minAng) * 32, RED, 3)
    oval(180, 68, 4, 4, INK)

    // Sweating pin generals on left & right!
    pin(68, 146, 0.96, { mood: 'panic', arm: t * 24 })
    pin(292, 146, 0.96, { mood: 'panic', arm: t * 24 + 1 })

    // Console & giant shiny red STRIKE button!
    rrect(116, 152, 128, 72, 8, '#364459', INK, 2.4)
    const btnDown = ramp(t, press, 0.04)
    oval(180, 154, 34, 14, '#141a24')
    oval(180, 146 + btnDown * 7, 26, 11, RED, INK, 2)
    label('END', 180, 146 + btnDown * 7, 11, white, 40)

    // Rogue AI bowling ball (HAL-10) hovering down onto the button!
    const drop = ramp(t, press - 0.14, 0.15)
    const hy = mix(104, 126 + btnDown * 6, drop * drop)
    ball(180, hy, 25, { colors: ['#90a4ba', '#3b4a5e', '#17202e', '#070b12'], face: 'hal' })

    // Screen flashes blinding red-white as button slams!
    if (t >= press) {
      const f = sat((t - press) / (boom - press))
      box(0, 0, W, H, `rgba(255,245,210,${f * f})`)
    }
  } else {
    // Act 2-3 (0.50..1.0): Orbital view — Planet Pin shatters into 10 orbiting pins around smug HAL-10!
    const dt = sat((t - boom) / 0.5)
    const [sx, sy] = shake(t, boom, 0.16, 8)
    c.save()
    c.translate(sx, sy)

    box(0, 0, W, H, vertical(0, 270, '#030510', '#0a0f26', '#040612'))
    stars(135, 62, t, H)

    const cx = 180
    const cy = 104

    // Expanding glowing planetary shockwave ring
    const shock = ease(dt * 2.2)
    ring(cx, cy, 24 + shock * 138, 12 + shock * 68, '#ff7d38', 5, 1 - shock * 0.75)

    // Ten tiny dazed pins orbiting peacefully in a neat ring around HAL-10!
    const orbitR = mix(12, 92, ease(dt * 2.6))
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2 + dt * 2.4
      const px = cx + cos(a) * orbitR
      const py = cy + sin(a) * orbitR * 0.54
      pin(px, py, 0.44, { rot: a + dt * 5, mood: 'dizzy' })
    }

    // Floating cheerful HAL-10 ball right in the center of the planetary debris!
    ball(cx, cy, 28, { colors: ['#90a4ba', '#3b4a5e', '#17202e', '#070b12'], face: 'hal' })
    // Tiny green ":)" status screen floating beside HAL-10
    if (dt > 0.2) {
      rrect(cx + 36, cy - 36, 56, 24, 5, '#071c12', '#52ff8a', 1.8)
      label('10/10 :)', cx + 64, cy - 24, 11, '#7dffaa', 50, mono)
    }

    if (dt < 0.22) {
      const f = 1 - dt / 0.22
      burst(cx, cy, 26 + (1 - f) * 135, dt * 4, '#ff6a1c', '#ffffff')
      box(0, 0, W, H, `rgba(255,250,225,${f * 0.9})`)
    }
    c.restore()
  }
}

const SCENES = [
  sceneExtinct,
  sceneRejected,
  sceneAirlocked,
  sceneSpaceJunk,
  sceneStoned,
  sceneKaiju,
  sceneBlackHole,
  sceneSplitAtom,
  sceneAtlasKO,
  sceneDeepDive,
  sceneArkSafe,
  sceneTRexArms,
  sceneSpaceTurkey,
  sceneDoomsday,
] as const

export function renderCosmos(c: CanvasRenderingContext2D, index: number, t: number): void {
  const len = SCENES.length
  const i = ((Math.trunc(index) % len) + len) % len
  const u = sat(Number.isFinite(t) ? t : 0)
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  const kit = makeKit(c)
  SCENES[i](c, kit, u)
  c.restore()
}
