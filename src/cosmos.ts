import { broadcastArt, ease, mix, sat, white, gold } from './broadcastArt'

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
  crater?: boolean
}

type PinOpts = {
  rot?: number
  mood?: PinMood
  arm?: number
  leg?: number
  helmet?: boolean
  antenna?: boolean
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
  const { box, oval, line, vertical, radial, label, mono, paint } = art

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

    if (opts?.crater) {
      // Glowing magma fissures & rocky pockmarks on asteroid ball
      line(-r * 0.62, r * 0.18, -r * 0.18, r * 0.38, '#ff731c', 2.4)
      line(r * 0.24, -r * 0.54, r * 0.58, -r * 0.18, '#ff8e2b', 2.2)
      oval(-r * 0.54, -r * 0.2, r * 0.16, r * 0.12, '#3d251e', '#1a0d0a', 1.2)
      oval(r * 0.46, r * 0.32, r * 0.18, r * 0.13, '#3d251e', '#1a0d0a', 1.2)
    }

    // Specular curved crescent highlight
    c.save()
    c.globalAlpha = opts?.crater ? 0.32 : 0.72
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
      for (const [nx, ny] of [
        [-r * 0.1, r * 0.06],
        [r * 0.1, r * 0.06],
      ]) {
        oval(nx, ny, r * 0.06, r * 0.08, '#102612')
      }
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

    if (leg !== 0) {
      for (const s of [-1, 1]) {
        const sw = sin(leg + (s > 0 ? PI : 0)) * 9
        line(s * 5, 22, s * 7 + sw, 33, INK, 3.2)
        oval(s * 7 + sw + 2, 34, 5.5, 2.8, '#283654', INK, 1.2)
      }
    }

    if (arm !== 0 || mood === 'panic' || mood === 'smug') {
      const aL = sin(arm) * 10
      const aR = cos(arm) * 10
      const armCol = opts?.stone ? '#6d7580' : opts?.charred ? '#1e2128' : INK
      line(-10, 2, -22, mood === 'panic' ? -14 + aL * 0.45 : -2 + aL * 0.5, armCol, 3)
      line(10, 2, 22, mood === 'panic' ? -14 - aL * 0.45 : -2 + aR * 0.5, armCol, 3)
    }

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

    if (opts?.skeleton) {
      pinBodyPath()
      paint('#261d17', '#c4ab8b', 1.8)
      oval(0, -21, 7.8, 7.8, '#f5f0dc', INK, 1.4)
      for (const sx of [-2.8, 2.8]) {
        line(sx - 1.6, -23, sx + 1.6, -20, INK, 1.5)
        line(sx + 1.6, -23, sx - 1.6, -20, INK, 1.5)
      }
      box(-3, -15, 6, 2, INK)
      line(0, -13, 0, 20, '#f5f0dc', 3.2)
      for (let r = 0; r < 4; r++) {
        const ry = -4 + r * 6
        const rw = 6 + (r === 1 || r === 2 ? 4.5 : 1.5)
        line(-rw, ry, rw, ry, '#f5f0dc', 2.5)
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

      c.save()
      pinBodyPath()
      c.clip()
      const sCol = opts?.stone ? '#5b616a' : opts?.frozen ? '#2f82b8' : opts?.charred ? '#2b2424' : RED
      box(-14, -13.5, 28, 3.3, sCol)
      box(-14, -8.4, 28, 3.3, sCol)
      oval(-4.8, 3, 2.3, 20, 'rgba(255,255,255,.42)')
      if (opts?.stone) {
        // Jagged granite fissure crack across stone pin
        line(-6, -2, 2, 4, '#3a404a', 1.6)
        line(2, 4, -3, 12, '#3a404a', 1.6)
        line(-3, 12, 5, 19, '#3a404a', 1.4)
      }
      c.restore()

      pinBodyPath()
      paint(null, INK, 1.8)
    }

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

    if (opts?.antenna) {
      for (const s of [-1, 1]) {
        line(s * 3, -29, s * 7, -37, '#64ff7a', 1.8)
        oval(s * 7, -38, 2.4, 2.4, '#a6ff8c', INK, 1)
      }
    }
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
      rrect(-17, -34, 34, 62, 5, 'rgba(170,242,255,.32)', '#d6fbff', 1.8)
      line(-11, -26, -3, -14, 'rgba(255,255,255,.72)', 2)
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
  const { box, oval, line, poly, rrect, vertical, label, mono, burst, ring, ball, pin, stars } = k
  const impact = 0.45
  const [sx, sy] = shake(t, impact, 0.2, 7)

  c.save()
  c.translate(sx, sy)

  if (t < 0.56) {
    const skyHeat = ramp(t, 0.2, 0.24)
    box(0, 0, W, H, vertical(0, 180, skyHeat > 0.5 ? '#3a0c26' : '#12224d', '#d9534f', '#ffb85c'))
    stars(11, 24, t, 105)

    // Distant smoking volcano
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

    // Lush prehistoric ground & palm trees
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

    rrect(284, 162, 58, 24, 5, '#8a8f96', INK, 1.8)
    label('66M BC', 313, 175, 11, '#1a2029', 50, mono)

    const notice = t > 0.2
    const bob = abs(sin(t * 12)) * (notice ? 6 : 3)
    const panic = notice ? 'panic' : 'happy'
    if (t < impact + 0.02) {
      pin(118, 148 - bob, 0.95, { dino: true, mood: panic, arm: notice ? t * 28 : 0, leg: notice ? t * 18 : 0 })
      pin(172, 142 - bob * 0.8, 1.12, { dino: true, mood: panic, arm: notice ? t * 32 + 1 : 0 })
      pin(228, 152 - bob, 0.9, { dino: true, mood: panic, arm: notice ? t * 26 + 2 : 0 })
    } else {
      const fly = sat((t - impact) / 0.12)
      pin(118 - fly * 120, 148 - fly * 95, 0.95, { rot: -fly * 8, dino: true, mood: 'ko' })
      pin(172 + fly * 18, 142 - fly * 130, 1.1, { rot: fly * 9, dino: true, mood: 'ko' })
      pin(228 + fly * 125, 152 - fly * 85, 0.9, { rot: fly * 7, dino: true, mood: 'ko' })
    }

    // Looming flaming bowling-ball asteroid visible early in upper-left sky!
    const fall = sat(t / impact)
    const mx = mix(36, 172, fall * fall)
    const my = mix(28, 146, fall * fall)
    const mr = mix(14, 42, fall)
    for (let kIdx = 1; kIdx <= 5; kIdx++) {
      const u = sat(fall - kIdx * 0.05)
      oval(
        mix(36, 172, u * u),
        mix(28, 146, u * u),
        mr * (1.2 - kIdx * 0.16),
        mr * (1.2 - kIdx * 0.16),
        kIdx < 3 ? '#fff39e' : '#ff6b1c88',
      )
    }
    ball(mx, my, mr, {
      colors: ['#fff7bf', '#ff982b', '#9e2112', '#26080a'],
      face: 'grin',
      flame: true,
      crater: true,
    })

    // Visible KT shockwave detonation (translucent flash so impact reads dramatically at t=0.45!)
    if (t >= impact - 0.01) {
      const u = sat((t - (impact - 0.01)) / 0.12)
      burst(172, 145, 36 + u * 115, u * 2.5, '#ff6814', '#ffffe0')
      ring(172, 145, 28 + u * 185, 18 + u * 115, '#fff7b0', 6, 1 - u * 0.7)
      box(0, 0, W, H, `rgba(255,244,190,${max(0, 0.48 - u * 0.5)})`)
    }
  } else {
    // Act 3: Deadpan museum rock cliff with 3 organic fossil pin skeletons + lava-cracked asteroid!
    const u = sat((t - 0.56) / 0.44)
    box(0, 0, W, H, vertical(0, 270, '#2a222c', '#4c393c', '#291f22'))
    poly(
      [
        [0, 36],
        [75, 26],
        [180, 34],
        [290, 24],
        [360, 38],
        [360, 182],
        [0, 182],
      ],
      vertical(24, 182, '#8b735b', '#6b533e', '#463529'),
      INK,
      2,
    )
    for (let y = 56; y < 176; y += 22) {
      line(0, y, W, y + sin(y) * 5, 'rgba(35,22,15,.32)', 2)
    }
    // Organic rocky fossil cavities in upper 175px
    for (const [fx, fy, fr] of [
      [84, 102, -0.35],
      [182, 86, 0.14],
      [278, 104, 0.42],
    ] as const) {
      poly(
        [
          [fx - 26, fy - 24],
          [fx + 6, fy - 34],
          [fx + 30, fy - 14],
          [fx + 24, fy + 26],
          [fx - 12, fy + 32],
          [fx - 32, fy + 8],
        ],
        '#36271d',
        '#a88d70',
        2,
      )
      pin(fx, fy, 0.86, { rot: fr, skeleton: true })
    }

    // Smoking crater + smug volcanic cratered meteor ball
    box(0, 170, W, 102, vertical(170, 270, '#3d3330', '#1c1716'))
    oval(180, 174, 82, 18, '#171110', '#705849', 2)
    ball(180, 150, 29, {
      colors: ['#ffaa66', '#9e5438', '#422019', '#170a09'],
      face: 'smug',
      crater: true,
    })
    for (let i = 0; i < 4; i++) {
      const su = (u * 2.1 + i * 0.25) % 1
      oval(162 + i * 12 + sin(su * 7 + i) * 10, 122 - su * 62, 8 + su * 13, 6 + su * 9, `rgba(180,170,165,${0.48 * (1 - su)})`)
    }
    const lx = 228 + sin(u * 9) * 18
    const ly = 34 + u * 80
    oval(lx, ly, 12, 4, '#473d32', INK, 1.3)

    const flash = max(0, 0.55 - (t - 0.56) * 8)
    if (flash > 0) box(0, 0, W, H, `rgba(255,248,220,${flash})`)
  }
  c.restore()
}

// ============================================================================
// 1: REJECTED (foul / zap) — Aliens beam up pin, recoil in disgust, chuck in gutter
// ============================================================================
function sceneRejected(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, ring, ball, pin, stars } = k
  box(0, 0, W, H, vertical(0, 178, '#05081a', '#121842', '#381e54'))
  stars(22, 38, t, 165)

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
  poly(
    [
      [226, 166],
      [325, 166],
      [360, 270],
      [202, 270],
    ],
    vertical(166, 270, '#101424', '#05070e'),
    '#ff4791',
    2,
  )

  rrect(36, 118, 12, 54, 5, '#193b36', INK, 1.8)
  rrect(22, 132, 16, 8, 4, '#193b36', INK, 1.5)
  rrect(22, 118, 8, 22, 4, '#193b36', INK, 1.5)

  // UFO zips off briskly right after rejecting pin (gone cleanly before t=0.63!)
  const flee = ramp(t, 0.54, 0.12)
  const ufoX = mix(176, 445, flee * flee)
  const ufoY = mix(64 + sin(t * 14) * 3, 24, flee)

  const rejectPhase = t >= 0.39 && t < 0.56
  if (t < 0.55) {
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
    for (let i = 0; i < 4; i++) {
      const ru = rejectPhase ? (t * 5 + i * 0.25) % 1 : 1 - ((t * 3 + i * 0.25) % 1)
      ring(ufoX, mix(ufoY + 24, 174, ru), mix(18, 44, ru), 6, beamCol, 2, 0.8)
    }
  }

  if (ufoX < 430) {
    c.save()
    c.translate(ufoX, ufoY)
    c.rotate(flee * -0.25)
    oval(0, -14, 34, 24, 'rgba(130,255,220,.32)', '#a8ffe6', 2)
    // Two little green alien balls with cute glowing antennae
    for (const ax of [-11, 12]) {
      line(ax - 3, -22, ax - 5, -30, '#64ff7a', 1.6)
      line(ax + 3, -22, ax + 5, -30, '#64ff7a', 1.6)
      oval(ax - 5, -30, 2, 2, '#d8ffab')
      oval(ax + 5, -30, 2, 2, '#d8ffab')
      ball(ax, -12, 10, { colors: ['#d8ffab', '#4ee658', '#15752a', '#072e11'], face: rejectPhase ? 'shock' : 'smug' })
    }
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

  if (t < 0.39) {
    const up = ramp(t, 0.04, 0.34)
    pin(176 + sin(t * 32) * 4, mix(162, 108, up), 0.92, {
      rot: sin(t * 26) * 0.25,
      mood: 'panic',
      arm: t * 38,
      leg: t * 32,
    })
  } else if (t < 0.56) {
    const yeet = sat((t - 0.39) / 0.17)
    const px = mix(176, 266, yeet)
    const py = mix(106, 134, yeet) - sin(yeet * PI) * 28
    pin(px, py, 0.95, { rot: yeet * 7.5, mood: 'panic', arm: t * 40 })
  } else {
    const u = sat((t - 0.56) / 0.44)
    const bounce = sin(u * 18) * Math.exp(-u * 6) * 5

    // Sleek neon exhaust streak + "NO THANKS" cloud cleanly revealed after UFO clears!
    if (t > 0.61) {
      const ex = ramp(t, 0.61, 0.08)
      line(240, 48, 355, 22, `rgba(107,255,184,${0.45 * ex})`, 3)
      rrect(122, 36, 118, 26, 12, `rgba(107,255,184,${0.22 * ex})`, '#6bffb8', 1.8)
      label('NO THANKS', 181, 50, 13, '#b8ffe0', 106, mono)
    }

    // Dazed pin dumped squarely into neon ditch ledge (fully readable in upper 175px)
    pin(258, 132 + bounce, 0.98, { rot: -0.78, mood: 'dizzy' })
    // Neon pink front gutter lip overlapping lower base slightly
    line(226, 166, 325, 166, '#ff4791', 2.5)
    for (let s = 0; s < 3; s++) {
      const a = t * 8 + (s * PI * 2) / 3
      k.star(236 + cos(a) * 16, 102 + sin(a) * 6, 5.5, 2.3, 5, a, gold, INK, 1)
    }

    // Slammed red rubber stamp on left-center
    const st = back((t - 0.58) / 0.1)
    c.save()
    c.translate(116, 118)
    c.rotate(-0.18)
    c.scale(st, st)
    rrect(-54, -20, 108, 40, 5, 'rgba(255,35,65,.2)', '#ff3855', 3.5)
    label('PASS', 0, 1, 22, '#ff4d6a', 92)
    c.restore()
  }
}

// ============================================================================
// 2: AIRLOCKED (death / whoosh) — Space station decompression & popsicle pin
// ============================================================================
function sceneAirlocked(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, ball, pin, stars } = k
  const eject = 0.41

  function drawAdmiralCap(cx: number, cy: number) {
    // Crisp peaked admiral's cap with gold braid & shiny visor
    poly(
      [
        [cx - 22, cy],
        [cx - 26, cy - 11],
        [cx, cy - 16],
        [cx + 26, cy - 11],
        [cx + 22, cy],
      ],
      '#13254a',
      INK,
      1.8,
    )
    box(cx - 21, cy - 3, 42, 4, gold)
    oval(cx + 3, cy + 2, 22, 4.5, '#070c18', INK, 1.4)
    oval(cx, cy - 9, 4.5, 4.5, gold, INK, 1)
  }

  if (t < 0.56) {
    const [sx, sy] = shake(t, eject, 0.14, 5)
    c.save()
    c.translate(sx, sy)

    box(0, 0, W, H, vertical(0, 270, '#1f2b42', '#131b2e', '#0c111f'))
    for (let i = 0; i < 6; i++) {
      box(i * 64, 0, 6, 185, '#0b101d')
      box(i * 64 + 6, 0, 2, 185, '#3b4e73')
    }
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
      for (let i = 0; i < 8; i++) {
        const wy = 48 + i * 17
        const wx = mix(60, 320, (t * 6 + i * 0.19) % 1)
        line(wx, wy, wx + 42, wy, 'rgba(180,238,255,.65)', 2.4)
      }
      c.restore()
    }
    const gap = open * 60
    box(200, 38, max(0, 61 - gap), 142, '#475a7a')
    box(261 + gap, 38, max(0, 61 - gap), 142, '#475a7a')
    if (open < 0.15) {
      label('AIRLOCK', 261, 86, 14, '#ffe169', 100, mono, INK)
      label('BAY 09', 261, 108, 11, '#a9c0e6', 80, mono)
    }

    const alarm = t >= eject - 0.1 ? 0.55 + 0.45 * sin(t * 48) : 0.25
    oval(261, 22, 14, 8, `rgba(255,40,60,${alarm})`, INK, 1.5)

    rrect(52, 122, 48, 66, 6, '#334361', INK, 2)
    const press = ramp(t, eject - 0.05, 0.05)
    oval(76, 120 + press * 5, 16, 7, RED, INK, 1.8)

    const lean = ramp(t, eject - 0.1, 0.08)
    const capX = 56 + lean * 18
    const capY = 86 + press * 6
    ball(capX, capY, 26, {
      colors: ['#95f5ff', '#2688e0', '#11337a', '#071436'],
      face: 'smug',
    })
    drawAdmiralCap(capX, capY - 22)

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
    const u = sat((t - 0.56) / 0.44)
    box(0, 0, W, H, vertical(0, 270, '#02040d', '#080e24', '#030612'))
    stars(37, 56, t, H, -10)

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
    // Heavy steel porthole rim with rivets
    oval(74, 108, 48, 48, '#5f7499', INK, 2.5)
    for (let r = 0; r < 8; r++) {
      const a = (r * PI) / 4
      oval(74 + cos(a) * 43, 108 + sin(a) * 43, 2.2, 2.2, '#b4c9eb', INK, 0.8)
    }
    oval(74, 108, 39, 39, '#14233d', INK, 2)
    c.save()
    c.beginPath()
    c.arc(74, 108, 38, 0, PI * 2)
    c.clip()
    ball(68, 118, 23, { colors: ['#95f5ff', '#2688e0', '#11337a', '#071436'], face: 'smug' })
    drawAdmiralCap(68, 98)
    // Steaming mug calmly sipped inside porthole
    rrect(85, 114, 14, 14, 3, white, INK, 1.5)
    oval(99, 121, 3.5, 4.5, null, white, 2)
    line(90, 111, 90 + sin(t * 14) * 2.5, 102, 'rgba(255,255,255,.72)', 1.8)
    line(95, 111, 95 + cos(t * 14) * 2.5, 100, 'rgba(255,255,255,.62)', 1.5)
    c.restore()

    // Frozen popsicle-pin drifting silently past window
    const px = mix(190, 296, u)
    const py = 104 + sin(u * 5) * 8
    pin(px, py, 1.12, { rot: 0.35 + u * 2.1, mood: 'frozen', helmet: true, frozen: true })
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1 + u * 3
      k.star(px + cos(a) * 36, py + sin(a) * 30, 4.2, 1.5, 4, a, '#d6fbff')
    }
  }
}

// ============================================================================
// 3: SPACE JUNK (cleanExit / glass) — Home run smashes proud satellite in orbit
// ============================================================================
function sceneSpaceJunk(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, paint, burst, ring, ball, pin, stars } = k
  const hit = 0.44
  const [sx, sy] = shake(t, hit, 0.16, 7)

  c.save()
  c.translate(sx, sy)
  box(0, 0, W, H, vertical(0, 270, '#02030a', '#070e26', '#0c1c42'))
  stars(44, 52, t, 220)

  oval(180, 326, 248, 134, radial(180, 210, 180, '#72e3ff', '#1c78d4', '#0b2d6e'), '#9ef6ff', 3)
  oval(118, 228, 46, 18, '#38b566')
  oval(240, 238, 56, 22, '#34a85c')

  // Distant Moon upper-right (chipped by the blazing HR ball!)
  const moonHit = t > 0.57
  oval(304, 54, 24, 24, radial(296, 46, 28, '#fffce0', '#d6d0b4', '#8f8973'), INK, 1.6)
  oval(296, 50, 5, 5, '#b8b298')
  oval(312, 62, 4, 4, '#a8a28a')
  if (moonHit) {
    oval(283, 46, 9, 9, '#040819')
    // Tiny moon cheese crumb drifting off!
    const cu = sat((t - 0.57) / 0.43)
    oval(276 - cu * 18, 42 - cu * 10, 3.5, 2.8, '#e8e2c5', INK, 1)
  }

  const satX = 186
  const satY = 104 + sin(t * 7) * 4

  if (t < hit) {
    for (const s of [-1, 1]) {
      const px = satX + s * 22
      rrect(s > 0 ? px : px - 68, satY - 14, 68, 28, 3, '#1748a8', '#8ad2ff', 2)
      for (let g = 1; g < 4; g++) line(s > 0 ? px + g * 17 : px - g * 17, satY - 14, s > 0 ? px + g * 17 : px - g * 17, satY + 14, '#5eb7ff', 1)
      line(s > 0 ? px : px - 68, satY, s > 0 ? px + 68 : px, satY, '#5eb7ff', 1)
    }
    rrect(satX - 18, satY - 16, 36, 34, 5, vertical(satY - 16, satY + 18, '#fff199', '#e3a624', '#8c560d'), INK, 2)
    pin(satX, satY - 6, 0.72, { mood: 'smug', helmet: true })
    label('PIN-9', satX, satY + 10, 8, INK, 30, mono)
    for (let i = 0; i < 3; i++) {
      const ru = (t * 2.5 + i * 0.33) % 1
      ring(satX, satY + 26 + ru * 42, 10 + ru * 28, 4 + ru * 8, '#66ffaa', 2, 1 - ru)
    }
  } else {
    const dt = sat((t - hit) / 0.56)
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
    // Spinning bent satellite dish drifting left
    c.save()
    c.translate(satX - 38 - dt * 42, satY + 24 + sin(dt * 7) * 6)
    c.rotate(-dt * 4)
    c.beginPath()
    c.arc(0, 0, 14, 0.2, PI - 0.2)
    paint('#c8d4e6', INK, 1.8)
    line(0, 0, 0, -11, '#ffd35c', 2)
    c.restore()

    const px = satX - dt * 16
    const py = satY + sin(dt * 8) * 6
    pin(px, py, 0.96, { rot: dt * 5.2, mood: 'dizzy', helmet: true, arm: dt * 14 })
    ring(px, py, 24, 14, '#ffd35c', 2.2, 0.9)
    if (t > 0.58) {
      rrect(px + 28, py - 40, 54, 20, 5, '#12203d', '#ff5268', 1.6)
      const blink = Math.floor(t * 14) % 2 === 0
      oval(px + 36, py - 30, 3, 3, blink ? '#ff3850' : '#5e1420')
      label('NO SIG', px + 60, py - 30, 9.5, '#ff8594', 42, mono)
    }
  }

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
    burst(satX, satY, 22 + u * 68, u * 3, '#4ef2ff', '#ffffff')
    ring(satX, satY, u * 120, u * 84, '#a8f8ff', 4, 1 - u)
  }

  c.restore()
}

// ============================================================================
// 4: STONED! (out / zap) — Medusa bowling ball petrifies smug Spartan pin
// ============================================================================
function sceneStoned(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, burst, ball, pin } = k
  const zap = 0.42
  const [sx, sy] = shake(t, zap, 0.15, 5)

  c.save()
  c.translate(sx, sy)

  box(0, 0, W, H, vertical(0, 178, '#2868c7', '#7ac7f5', '#ffefc4'))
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
  box(0, 172, W, 100, vertical(172, 270, '#e8dfc8', '#bdb299', '#8a806b'))
  for (let i = -4; i <= 4; i++) line(180 + i * 28, 172, 180 + i * 74, 270, '#9e937c', 1.4)

  // Medusa bowling ball with curvy S-shaped writhing snakes & forked tongues!
  const mx = 264
  const my = 114 + sin(t * 6) * 3
  for (let s = 0; s < 7; s++) {
    const baseA = -PI * 0.94 + (s / 6) * PI * 0.88
    const wag = sin(t * 16 + s * 1.5) * 14
    const nx = -sin(baseA)
    const ny = cos(baseA)
    const x0 = mx + cos(baseA) * 26
    const y0 = my + sin(baseA) * 26
    const c1x = mx + cos(baseA) * 40 + nx * wag
    const c1y = my + sin(baseA) * 40 + ny * wag
    const c2x = mx + cos(baseA) * 52 - nx * wag * 0.9
    const c2y = my + sin(baseA) * 52 - ny * wag * 0.9
    const x2 = mx + cos(baseA) * 58 + nx * wag * 0.4
    const y2 = my + sin(baseA) * 58 + ny * wag * 0.4

    c.beginPath()
    c.moveTo(x0, y0)
    c.bezierCurveTo(c1x, c1y, c2x, c2y, x2, y2)
    c.strokeStyle = INK
    c.lineWidth = 8.5
    c.stroke()
    c.strokeStyle = s % 2 === 0 ? '#4ad954' : '#32b84a'
    c.lineWidth = 5
    c.stroke()

    // Snake head + tiny flicking red tongue
    oval(x2, y2, 5.2, 3.8, '#76ff6b', INK, 1.4)
    oval(x2 + cos(baseA) * 1.5, y2 - 1, 1.3, 1.3, INK)
    if (sin(t * 22 + s * 2) > 0.2) {
      const tx = x2 + cos(baseA) * 10
      const ty = y2 + sin(baseA) * 10
      line(x2 + cos(baseA) * 4, y2 + sin(baseA) * 4, tx, ty, RED, 1.3)
    }
  }
  const medusaCool = t > 0.6
  ball(mx, my, 32, {
    colors: ['#baffb0', '#3ec464', '#166e3c', '#092e1d'],
    face: medusaCool ? 'cool' : 'medusa',
  })

  const walk = ramp(t, 0.0, 0.36)
  const px = mix(54, 118, walk)
  const py = 128
  const stoned = t >= zap + 0.05

  if (stoned) {
    rrect(px - 24, py + 24, 48, 22, 3, '#c7bfb0', INK, 1.8)
    rrect(px - 15, py + 29, 30, 12, 2, '#d49a3a', INK, 1.2)
    label('OUT', px, py + 35.5, 8.5, INK, 26, mono)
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

  if (t >= zap - 0.02 && t < 0.58) {
    const beamU = 1 - sat((t - (zap + 0.08)) / 0.1)
    for (const ex of [mx - 9, mx + 9]) {
      line(ex, my - 4, px, py - 18, `rgba(115,255,90,${beamU})`, 9)
      line(ex, my - 4, px, py - 18, `rgba(240,255,220,${beamU})`, 3)
    }
    burst(px, py - 12, 28 * beamU, t * 16, '#59ff4d', '#f2ffe8')
  }

  // Deadpan pigeon calmly perched on stone pin's Spartan crest!
  if (t > 0.6) {
    const land = ramp(t, 0.6, 0.11)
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
  const { box, oval, line, poly, vertical, radial, burst, ring, ball, pin, star } = k
  const blast = 0.44
  const [sx, sy] = shake(t, blast, 0.22, 8)

  c.save()
  c.translate(sx, sy)

  box(0, 0, W, H, vertical(0, 185, '#160830', '#631454', '#ff5b3b', '#ffbe55'))
  oval(245, 92, 54, 54, radial(245, 92, 54, '#fff8c4', '#ff9b3d', '#ff475a00'))

  // Retro neon Tokyo skyline silhouettes behind the pin-buildings for colossal scale!
  const towers: readonly [number, number, number][] = [
    [152, 24, 62],
    [178, 28, 84],
    [212, 22, 56],
    [264, 30, 74],
    [306, 26, 66],
    [334, 24, 52],
  ]
  for (const [tx, tw, th] of towers) {
    const ty = 178 - th
    box(tx, ty, tw, th, '#1b1130')
    for (let wy = ty + 6; wy < 172; wy += 10) {
      for (let wx = tx + 4; wx < tx + tw - 5; wx += 7) {
        if ((wx + wy) % 3 !== 0) box(wx, wy, 3.5, 5, (wx + wy) % 2 === 0 ? '#ffe46b' : '#4cf8ff')
      }
    }
  }

  box(0, 178, W, 94, vertical(178, 270, '#10254a', '#060d20'))

  const rise = ramp(t, 0.0, 0.25)
  const kx = 104
  const ky = mix(220, 110, rise) + sin(t * 9) * 3
  const charge = ramp(t, 0.24, 0.18)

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

  oval(kx - 4, ky + 48, 52, 42, '#1d6938', INK, 2.6)
  // Little clawed Kaiju arm flexed forward
  line(kx + 28, ky + 42, kx + 52, ky + 34, INK, 11)
  line(kx + 28, ky + 42, kx + 52, ky + 34, '#2eb854', 7)
  ball(kx, ky, 46, {
    colors: ['#90ff94', '#2eb854', '#12592c', '#062113'],
    face: 'reptile',
  })

  const roar = t >= 0.34 && t < 0.64 ? 1 : 0.3
  oval(kx + 22, ky + 16, 18, 12 * roar, '#1b0818', INK, 2)
  if (charge > 0.2 && t < 0.62) {
    oval(kx + 26, ky + 16, 11 * charge, 8 * charge, '#8cfaff')
  }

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
    for (let i = 0; i < bldgs.length; i++) {
      const [bx, by, bs] = bldgs[i]
      const fx = bx + (i * 22 + 45) * dt * 1.4
      const fy = by - dt * (150 + i * 24) + dt * dt * 40
      pin(fx, fy, bs * (1 - dt * 0.35), { rot: dt * (8 + i * 3), mood: 'ko' })
    }
  }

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

  if (t > 0.6) {
    // Bent radio tower toothpick sticking out of Kaiju's grin!
    line(kx + 24, ky + 16, kx + 76, ky + 4, '#dfe8f5', 3)
    line(kx + 58, ky + 8, kx + 66, ky - 4, '#ff4252', 2.4)
    // Two fleeing helicopters with bright searchlights + twinkling sky "ding!" glints
    const hu = sat((t - 0.6) / 0.4)
    for (let hIdx = 0; hIdx < 2; hIdx++) {
      const hx = mix(205 + hIdx * 36, 345, hu)
      const hy = 46 + hIdx * 28 + sin(t * 22 + hIdx) * 3
      poly(
        [
          [hx + 8, hy + 2],
          [hx + 34, hy + 18],
          [hx + 22, hy + 24],
        ],
        'rgba(255,250,180,.28)',
      )
      oval(hx, hy, 11, 5.5, '#ff4d61', INK, 1.4)
      line(hx - 14, hy - 7, hx + 14, hy - 7, white, 1.8)
      line(hx - 10, hy, hx - 20, hy - 2, '#ff4d61', 2.4)
    }
    if (t > 0.72) {
      const twinkle = 0.6 + 0.4 * sin(t * 24)
      star(315, 34, 9 * twinkle, 2.5, 4, 0, '#fff9b8')
      star(282, 24, 6 * twinkle, 1.8, 4, 0.3, '#8efaff')
    }
  }

  c.restore()
}

// ============================================================================
// 6: BLACK HOLE (whiff / whoosh) — Pin whiffs & spaghettifies into singularity
// ============================================================================
function sceneBlackHole(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, ring, ball, pin, stars } = k

  box(0, 0, W, H, vertical(0, 270, '#070214', '#160736', '#06020f'))
  stars(66, 55, t, H)

  const hx = 180
  const hy = 104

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
  oval(hx, hy, 44, 44, radial(hx, hy, 44, '#000000', '#000000', '#ff8c24', '#8f2bff00'))
  oval(hx, hy, 25, 25, '#000000', '#ffc966', 2.2)

  if (t < 0.56) {
    const pu = sat(t / 0.52)
    const bx = mix(24, 345, pu)
    const by = mix(172, 134, pu)
    ball(bx, by, 14, { colors: ['#e8fcff', '#45d0ff', '#1a429e', '#081236'], spin: t * 28 })
  }

  if (t < 0.38) {
    const swing = ramp(t, 0.24, 0.12)
    const px = 114
    const py = 148
    // Glowing holographic home plate floating under batter pin
    poly(
      [
        [px - 16, py + 24],
        [px + 16, py + 24],
        [px + 14, py + 32],
        [px, py + 38],
        [px - 14, py + 32],
      ],
      'rgba(100,248,255,.28)',
      '#72f8ff',
      1.6,
    )
    pin(px, py, 0.96, { mood: swing > 0.2 ? 'panic' : 'smug', rot: swing * 0.55, arm: swing * 5 })
    c.save()
    c.translate(px + 10, py - 2)
    c.rotate(-1.2 + swing * 3.1)
    rrect(0, -3.5, 36, 7, 3, '#e8b668', INK, 1.5)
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
    const u = sat((t - 0.62) / 0.38)
    const burp = back(u / 0.25)
    // Comic "BURP!" cloud with tail pointing to black hole!
    c.save()
    c.translate(hx + 52, hy - 38)
    c.scale(burp, burp)
    poly(
      [
        [-28, 12],
        [-38, 22],
        [-16, 15],
      ],
      'rgba(255,235,170,.28)',
      '#ffd270',
      1.6,
    )
    oval(0, 0, 32, 16, '#261442', '#ffd270', 2)
    label('BURP!', 0, 1, 13, '#ffe89e', 56, mono)
    c.restore()

    // Floating red neck-stripe ribbon & tiny drifting bat!
    c.save()
    c.translate(hx - 54 - u * 22, hy - 22 - sin(u * 6) * 8)
    c.rotate(u * 3.2)
    rrect(-14, -4, 28, 8, 3, RED, INK, 1.5)
    c.restore()
    c.save()
    c.translate(hx + 76 + u * 16, hy + 24 + cos(u * 5) * 6)
    c.rotate(-0.4 + u * 2.5)
    rrect(-16, -3, 32, 6, 3, '#e8b668', INK, 1.4)
    c.restore()

    // Sleek holographic count badge
    rrect(252, 82, 64, 28, 6, 'rgba(40,14,72,.78)', '#4ef2ff', 1.8)
    label('0 - 1', 284, 96, 14, '#8ffaff', 56, mono)
  }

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
  const { box, oval, line, rrect, vertical, radial, label, burst, ring, ball, pin, star } = k
  const fission = 0.45
  const [sx, sy] = shake(t, fission, 0.18, 7)

  c.save()
  c.translate(sx, sy)

  box(0, 0, W, H, vertical(0, 185, '#0b1e1b', '#14382f', '#0a1f1b'))
  for (let x = 24; x < W; x += 48) line(x, 0, x, 185, 'rgba(80,255,170,.08)', 1)
  for (let y = 24; y < 185; y += 36) line(0, y, W, y, 'rgba(80,255,170,.08)', 1)

  // Oscilloscope mounted cleanly higher so "10" never touches it
  rrect(258, 12, 86, 38, 5, '#05140e', '#48ff9c', 1.8)
  c.beginPath()
  for (let i = 0; i <= 24; i++) {
    const ox = 264 + i * 3.1
    const amp = t >= fission ? 11 : 4.5
    const oy = 31 + sin(i * 0.9 + t * 38) * amp
    if (i === 0) c.moveTo(ox, oy)
    else c.lineTo(ox, oy)
  }
  c.strokeStyle = t >= fission ? '#ff5566' : '#5cff9d'
  c.lineWidth = 2
  c.stroke()

  box(0, 178, W, 94, vertical(178, 270, '#36454a', '#1b2429'))
  for (const s of [-1, 1]) {
    const cx = s < 0 ? 22 : 338
    rrect(cx - 18, 72, 36, 98, 6, vertical(72, 170, '#c2d4e0', '#546978', '#23303b'), INK, 2)
    for (let r = 0; r < 4; r++) box(cx - 14, 84 + r * 20, 28, 7, '#f5c238')
  }

  if (t < fission) {
    const bob = sin(t * 10) * 2
    for (const ang of [-0.5, 0.5]) {
      c.save()
      c.translate(180, 128)
      c.rotate(ang + t * 3)
      oval(0, 0, 48, 16, null, 'rgba(100,255,220,.55)', 1.8)
      oval(cos(t * 18) * 48, sin(t * 18) * 16, 4, 4, '#a6ffe8')
      c.restore()
    }
    pin(180, 134 + bob, 1.08, { mood: t > 0.34 ? 'panic' : 'happy', goggles: true, arm: t > 0.34 ? t * 30 : 0 })

    if (t > 0.22) {
      const bu = sat((t - 0.22) / (fission - 0.22))
      const bx = mix(36, 178, bu * bu)
      line(36, 128, bx, 128, '#72fff2', 6)
      ball(bx, 128, 13, { colors: ['#ffffff', '#72fff2', '#1794b8', '#072a45'], face: 'holes', spin: t * 40 })
    }
  } else {
    const dt = sat((t - fission) / 0.55)
    const fly = ease(dt * 3.2)

    // Layered glowing mushroom cloud dead center (upper 175px)
    const stemH = mix(10, 76, ease(dt * 2.4))
    const capS = ease(dt * 2.8)
    rrect(164, 166 - stemH, 32, stemH, 10, vertical(166 - stemH, 166, '#fff399', '#ff9830', '#5a4438'), INK, 1.8)
    ring(180, 136 - stemH * 0.28, 38 + sin(dt * 10) * 5, 9, '#d8ff99', 2.4, 0.85)
    // Billowing multi-puff atomic cloud cap
    oval(148, 168 - stemH, 28 * capS + 6, 20 * capS + 5, '#68e86b', INK, 1.8)
    oval(212, 168 - stemH, 28 * capS + 6, 20 * capS + 5, '#68e86b', INK, 1.8)
    oval(180, 160 - stemH, 48 * capS + 10, 28 * capS + 7, radial(180, 152 - stemH, 52, '#ffffde', '#a6ff78', '#33c464'), INK, 2)

    // Two frazzled charred pins blasted to opposite edges ("7" and "10")
    const lx = mix(164, 66, fly)
    const rx = mix(196, 294, fly)
    pin(lx, 132 + sin(dt * 18) * (1 - fly) * 6, 0.96, { rot: -0.22, mood: 'dizzy', goggles: true, charred: true })
    pin(rx, 132 + sin(dt * 18) * (1 - fly) * 6, 0.96, { rot: 0.22, mood: 'dizzy', goggles: true, charred: true })

    if (t > 0.56) {
      label('7', 66, 78, 22, '#9eff78', 30, 'Impact, sans-serif', INK)
      label('10', 294, 78, 22, '#9eff78', 36, 'Impact, sans-serif', INK)
      // Rising Geiger radioactive sparkles
      for (let g = 0; g < 4; g++) {
        const gu = (dt * 2 + g * 0.25) % 1
        star(66 + (g % 2 ? 228 : 0) + sin(g * 9 + dt * 8) * 14, 128 - gu * 54, 4.5, 1.8, 4, dt * 6, '#c4ff6b')
      }
    }

    // Translucent punchy fission flash at t=0.45 (doesn't blank out the frame!)
    if (dt < 0.22) {
      const f = 1 - dt / 0.22
      burst(180, 128, 34 + (1 - f) * 105, dt * 6, '#7dff6b', '#ffffff')
      ring(180, 128, 24 + (1 - f) * 140, 24 + (1 - f) * 90, '#c8ff8c', 5, f)
      box(0, 0, W, H, `rgba(210,255,210,${f * 0.36})`)
    }
  }
  c.restore()
}

// ============================================================================
// 8: ATLAS KO (fielderDown / crash) — Titan Atlas drops the Earth on himself!
// ============================================================================
function sceneAtlasKO(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, vertical, radial, burst, ring, ball, pin, star } = k
  const bonk = 0.44
  const [sx, sy] = shake(t, bonk + 0.06, 0.2, 8)

  c.save()
  c.translate(sx, sy)

  box(0, 0, W, H, vertical(0, 185, '#111b47', '#354894', '#e88b5a'))
  k.stars(88, 30, t, 120)

  // Distant Greek temple ruin pillars on left/right cliff flanks
  for (const px of [38, 322]) {
    box(px - 8, 132, 16, 40, '#9c927d')
    box(px - 11, 128, 22, 6, '#bfb49b')
  }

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

  const dropU = ramp(t, bonk + 0.02, 0.12)
  const bounce = t > bonk + 0.14 ? abs(sin((t - bonk - 0.14) * 20)) * Math.exp(-(t - bonk - 0.14) * 7) * 12 : 0
  const globeY = mix(68, 130, dropU * dropU) - bounce

  if (t < bonk + 0.08) {
    const strain = sin(t * 24) * 1.5
    line(166, 134, 146, 98, INK, 5)
    line(194, 134, 214, 98, INK, 5)
    pin(180 + strain, 146, 1.15, { mood: t > bonk - 0.04 ? 'ko' : 'smug', crest: true })
  } else {
    // Only Atlas's flattened shoes & white gloves sticking out from under the Earth!
    oval(122, 166, 15, 7, '#283654', INK, 1.8)
    oval(238, 166, 15, 7, '#283654', INK, 1.8)
    oval(134, 152, 9, 6, white, INK, 1.5)
    oval(226, 152, 9, 6, white, INK, 1.5)
  }

  c.save()
  c.translate(180, globeY)
  c.rotate(t > bonk + 0.12 ? sin((t - bonk) * 12) * Math.exp(-(t - bonk) * 3) * 0.25 : 0)
  oval(0, 0, 44, 44, radial(-14, -16, 62, '#99f5ff', '#268fe0', '#10448f', '#071b47'), INK, 2.5)
  oval(-14, -8, 16, 12, '#45c763', '#236e36', 1.2)
  oval(16, 6, 15, 13, '#45c763', '#236e36', 1.2)
  oval(2, -24, 14, 7, '#52d670')
  oval(-12, -16, 10, 5, 'rgba(255,255,255,.55)')
  c.restore()

  if (t > 0.24 && t < 0.6) {
    const bu = sat((t - 0.24) / 0.36)
    const bx = mix(-24, 388, bu)
    const by = mix(142, 108, bu)
    ball(bx, by, 15, { colors: ['#fff4c4', '#ff7038', '#a11d1d', '#2b070a'], face: 'angry', flame: true })
  }

  if (t >= bonk && t < bonk + 0.15) {
    const u = (t - bonk) / 0.15
    burst(180, 126, 22 + u * 56, u * 4, '#ffd942', '#ffffff')
  }
  if (t >= bonk + 0.12 && t < bonk + 0.24) {
    const u = (t - bonk - 0.12) / 0.12
    ring(180, 166, 30 + u * 96, 8 + u * 18, '#fff2b0', 4, 1 - u)
  }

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
  const { box, oval, line, poly, rrect, vertical, label, mono, burst, ring, ball, pin } = k
  const slam = 0.44
  const [sx, sy] = shake(t, slam, 0.14, 6)

  c.save()
  c.translate(sx, sy)

  box(0, 0, W, H, vertical(0, 270, '#04253d', '#084c6b', '#041d2e'))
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
  // Swaying underwater kelp fronds
  for (const [kx0, kh] of [
    [24, 62],
    [42, 48],
    [336, 56],
  ]) {
    c.beginPath()
    c.moveTo(kx0, 174)
    c.quadraticCurveTo(kx0 + sin(t * 5 + kx0) * 10, 174 - kh * 0.5, kx0 + cos(t * 4 + kx0) * 8, 174 - kh)
    c.strokeStyle = '#1d8a68'
    c.lineWidth = 6
    c.stroke()
  }
  box(0, 168, W, 105, vertical(168, 270, '#1e4a52', '#0d262e'))

  // Glowing golden Treasure Base ("1B")
  rrect(254, 138, 56, 36, 5, vertical(138, 174, '#ffdc5c', '#c97b18'), INK, 2.2)
  box(254, 152, 56, 5, '#7a440a')
  label('1B', 282, 166, 12, INK, 40, mono)

  const tangled = t >= 0.55
  const kx = 172
  const ky = 68 + sin(t * 6) * 4

  // Four curled Kraken tentacles with visible suction cups!
  if (!tangled) {
    const reach = ramp(t, 0.18, 0.24)
    const arms: readonly [number, number, number, number][] = [
      [-1, -24, 108, 148],
      [-0.5, -12, 146, 152],
      [0.5, 12, mix(215, 240, reach), mix(132, 146, reach)],
      [1, 24, mix(244, 266, reach), mix(116, 142, reach)],
    ]
    for (const [s, ox, tx, ty] of arms) {
      const cpx = kx + ox * 2.2 + sin(t * 9 + s * 3) * 10
      const cpy = ky + 56
      c.beginPath()
      c.moveTo(kx + ox, ky + 18)
      c.quadraticCurveTo(cpx, cpy, tx, ty)
      c.strokeStyle = INK
      c.lineWidth = 15
      c.stroke()
      c.strokeStyle = '#cf274e'
      c.lineWidth = 10
      c.stroke()
      // Little pink suction cups along tentacle
      for (const u of [0.45, 0.72, 0.94]) {
        const sx2 = (1 - u) * (1 - u) * (kx + ox) + 2 * (1 - u) * u * cpx + u * u * tx
        const sy2 = (1 - u) * (1 - u) * (ky + 18) + 2 * (1 - u) * u * cpy + u * u * ty
        oval(sx2, sy2 + 4, 3.2, 2.4, '#ff9cb5', INK, 1)
      }
    }
  } else {
    // Hilarious crimson pretzel knot with suction cups below cross-eyed Kraken!
    for (const [ox, oy] of [
      [-28, 46],
      [28, 46],
      [0, 56],
      [-12, 64],
      [12, 64],
    ]) {
      oval(kx + ox, ky + oy, 20, 12, '#cf274e', INK, 2.2)
      oval(kx + ox, ky + oy, 7, 4.5, '#073c57', INK, 1.4)
    }
    for (const sx2 of [-26, 0, 26]) oval(kx + sx2, ky + 62, 3.2, 2.4, '#ff9cb5', INK, 1)
  }

  ball(kx, ky, 34, {
    colors: ['#ff8aa8', '#d9234e', '#780b29', '#2b0310'],
    face: tangled ? 'shock' : 'angry',
  })

  if (t < slam) {
    const du = sat(t / slam)
    const px = mix(38, 224, du)
    const py = mix(132, 146, du) - sin(du * PI) * 26
    pin(px, py, 0.92, { rot: 1.32, mood: 'happy', diver: true, leg: t * 28 })
  } else if (t < 0.56) {
    const pop = sat((t - slam) / 0.12)
    const px = mix(224, 282, pop)
    const py = mix(146, 112, pop) - sin(pop * PI) * 28
    pin(px, py, 0.95, { rot: mix(1.32, 0, pop), mood: 'smug', diver: true })
  } else {
    const bob = abs(sin(t * 12)) * 4
    pin(282, 112 - bob, 0.96, { mood: 'smug', diver: true, arm: t * 18 })
    for (let b = 0; b < 4; b++) {
      const bu = (t * 1.8 + b * 0.25) % 1
      oval(282 + sin(bu * 10 + b) * 7, 86 - bu * 56, 3 + bu * 3, 3 + bu * 3, 'rgba(190,250,255,.35)', '#c8fbff', 1.2)
    }
  }

  // Splash burst resolves cleanly by t=0.59 so Act 3 (0.60+) is crystal clear!
  if (t >= slam && t < 0.59) {
    const u = (t - slam) / (0.59 - slam)
    burst(238, 146, 18 + u * 52, u * 3, '#4ef2ff', '#ffffff')
    ring(238, 146, 20 + u * 75, 16 + u * 55, '#bdfaff', 3.5, 1 - u)
  }

  c.restore()
}

// ============================================================================
// 10: ARK SAFE (safe / bell) — Pin beats giant wave-ball onto the Ark!
// ============================================================================
function sceneArkSafe(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, ball, pin } = k
  const clear = ramp(t, 0.52, 0.14)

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

  if (clear < 0.8) {
    c.save()
    c.globalAlpha = (1 - clear) * 0.6
    for (let i = 0; i < 28; i++) {
      const rx = ((hash(i * 17) * W - t * 180) % W + W) % W
      const ry = (hash(i * 29) * 180 + t * 420) % 180
      line(rx, ry, rx - 6, ry + 14, '#a6d8ff', 1.4)
    }
    c.restore()
  }

  box(0, 172, W, 100, vertical(172, 270, '#166685', '#0b3852', '#061d2e'))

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
  label('ARK', arkX, arkY - 33, 12, '#ffe7a3', 55, mono, INK)

  // Two cute paired animal-pins peeking out of Ark portholes!
  for (const [ox, col] of [
    [-20, '#f5d78e'],
    [22, '#d6b48c'],
  ] as const) {
    oval(arkX + ox, arkY - 19, 9, 9, '#1f2636', '#693616', 1.8)
    oval(arkX + ox - 3, arkY - 26, 2.2, 5, col, INK, 1)
    oval(arkX + ox + 3, arkY - 26, 2.2, 5, col, INK, 1)
    oval(arkX + ox, arkY - 18, 6, 6, col, INK, 1.2)
    oval(arkX + ox - 2, arkY - 19, 1.2, 1.2, INK)
    oval(arkX + ox + 2, arkY - 19, 1.2, 1.2, INK)
  }

  const shut = ramp(t, 0.45, 0.08)
  c.save()
  c.translate(arkX - 78, arkY - 8)
  c.rotate(mix(-0.28, -1.45, shut))
  rrect(-56, -4, 58, 9, 2, '#d48d48', INK, 1.8)
  c.restore()

  const waveU = ramp(t, 0.0, 0.48)
  const wx = mix(-20, 128, waveU) - clear * 38
  const wy = 144 + sin(t * 14) * 4
  oval(wx - 12, wy + 18, 44, 24, '#3ab5d9', INK, 2)
  // Foaming wave-crest droplets
  for (let f = -1; f <= 1; f++) oval(wx - 22 + f * 12, wy - 20 + abs(f) * 6, 7, 5, '#e8fcff', '#3ab5d9', 1.2)
  ball(wx, wy, 28, {
    colors: ['#d4fbff', '#3ac4eb', '#126499', '#072445'],
    face: clear > 0.3 ? 'angry' : 'grin',
  })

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
  const { box, oval, line, poly, rrect, vertical, label, burst, ball, pin } = k
  const flop = 0.46
  const [sx, sy] = shake(t, flop, 0.14, 6)

  c.save()
  c.translate(sx, sy)

  // Raised horizon (y=156) so faceplant & tiny wiggling claws sit well inside upper 175px!
  box(0, 0, W, 162, vertical(0, 162, '#2b0d38', '#9e2b45', '#ff9b42'))
  poly(
    [
      [0, 160],
      [35, 106],
      [96, 106],
      [124, 160],
      [256, 160],
      [286, 114],
      [342, 114],
      [360, 160],
    ],
    '#5e1d36',
    INK,
    2,
  )
  box(0, 154, W, 118, vertical(154, 270, '#c4633b', '#7d3420', '#421910'))

  const mock = t > 0.56
  for (let i = 0; i < 3; i++) {
    const px = 262 + i * 28
    const py = 134 + (i === 1 ? 5 : 0)
    const laugh = mock ? abs(sin(t * 18 + i)) * 5 : 0
    pin(px, py - laugh, 0.88, {
      mood: mock ? 'smug' : t > 0.25 ? 'panic' : 'happy',
      arm: mock ? t * 24 + i : 0,
    })
  }

  if (mock) {
    const pop = back((t - 0.56) / 0.12)
    c.save()
    c.translate(290, 72)
    c.scale(pop, pop)
    rrect(-28, -19, 56, 35, 5, white, INK, 2.2)
    label('0.0', 0, -1, 22, RED, 48)
    c.restore()
  }

  const lunge = ramp(t, 0.22, 0.2)
  const faceplant = ramp(t, flop - 0.04, 0.1)
  const rx = mix(98, 150, lunge)
  const ry = mix(104, 124, faceplant)
  const rRot = mix(-0.08, 0.58, faceplant)

  c.save()
  c.translate(rx, ry)
  c.rotate(rRot)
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
  ball(0, 0, 42, {
    colors: ['#ffad66', '#e04224', '#851812', '#2e0608'],
    face: faceplant > 0.5 ? 'shock' : 'reptile',
  })
  poly(
    [
      [14, 17],
      [46, 21],
      [42, 33],
      [12, 30],
    ],
    '#8f1c14',
    INK,
    2,
  )
  for (let f = 0; f < 4; f++) {
    poly(
      [
        [18 + f * 7, 18],
        [21 + f * 7, 26],
        [24 + f * 7, 18],
      ],
      white,
      INK,
      1,
    )
  }

  const wiggle = sin(t * 44) * 5
  for (const dy of [-2, 8]) {
    line(34, 4 + dy, 46, 2 + dy + wiggle, INK, 5.5)
    line(34, 4 + dy, 46, 2 + dy + wiggle, '#f06438', 3)
    line(46, 2 + dy + wiggle, 50, dy + wiggle, INK, 1.8)
    line(46, 2 + dy + wiggle, 50, 4 + dy + wiggle, INK, 1.8)
  }
  c.restore()

  // Embarrassed cartoon sweat drop popping off T-Rex head in Act 3!
  if (mock) {
    const sw = (t * 2.5) % 1
    oval(146 - sw * 14, 82 - sin(sw * PI) * 14, 4, 6, '#9ef6ff', INK, 1.2)
  }

  if (t >= flop && t < flop + 0.24) {
    const u = (t - flop) / 0.24
    for (let i = 0; i < 6; i++) {
      const a = -PI + (i / 5) * PI
      oval(184 + cos(a) * u * 44, 152 + sin(a) * u * 24, 14 * (1 - u * 0.5), 11 * (1 - u * 0.5), `rgba(245,212,170,${1 - u})`)
    }
    if (u < 0.5) burst(184, 148, 24 * (1 - u * 2), u * 3, '#ffe066', '#ffffff')
  }

  c.restore()
}

// ============================================================================
// 12: SPACE TURKEY (turkey / bell) — Triple starfighters form Cyborg Space Turkey!
// ============================================================================
function sceneSpaceTurkey(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, burst, ring, ball, pin, stars } = k
  const boom = 0.42
  const [sx, sy] = shake(t, boom, 0.16, 6)

  c.save()
  c.translate(sx, sy)

  box(0, 0, W, H, vertical(0, 270, '#090221', '#270a59', '#0e052b'))
  oval(180, 108, 170, 95, radial(180, 108, 170, '#ff2cc444', '#2cf2ff22', '#00000000'))
  stars(121, 58, t, H)

  if (t < boom) {
    const u = sat(t / boom)
    for (let i = -1; i <= 1; i++) {
      const sx2 = 180 + i * 74
      const sy2 = 66 + abs(i) * 18 + sin(t * 14 + i) * 3
      oval(sx2, sy2, 28, 9, '#9ab2cf', INK, 1.8)
      oval(sx2, sy2 - 5, 14, 9, '#72ff9f', INK, 1.5)
      const bx = mix(180 + i * 110, sx2, u * u)
      const by = mix(252 + abs(i) * 20, sy2 + 12, u * u)
      line(bx, by, bx, by + 34, '#4cf8ff88', 5)
      ball(bx, by, 14, { colors: ['#ffffff', '#ffe666', '#d46618', '#330c06'], spin: t * 30 })
    }
  } else {
    // Turkey erupts right through the t=0.45 flash so t=0.45 is explosive & epic!
    const dt = sat((t - boom) / 0.58)
    const pop = max(0.35, back(dt / 0.2))
    const cx = 180
    const cy = 114 + sin(t * 10) * 3

    c.save()
    c.translate(cx, cy)
    c.scale(pop, pop)

    const fCols = ['#ff365e', '#ff9624', '#ffe83d', '#42f578', '#38e8ff', '#6c6bff', '#ff42e8']
    for (let i = 0; i < 7; i++) {
      const a = -PI * 0.88 + (i / 6) * PI * 0.76
      c.save()
      c.rotate(a)
      oval(0, -56, 13, 36, fCols[i], INK, 2)
      oval(0, -68, 5, 10, white)
      c.restore()
    }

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

    oval(0, 12, 34, 28, radial(-10, -4, 42, '#fff9c4', '#ffba30', '#a8510c', '#3d1504'), INK, 2.4)
    rrect(-22, 4, 44, 16, 4, '#141c30', '#4cf8ff', 1.6)
    label('X X X', 0, 13, 12, '#ffe852', 40, mono)

    oval(0, -24, 19, 17, radial(-5, -28, 22, '#fff8c4', '#f5a824', '#8c400a'), INK, 2.2)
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
    rrect(-16, -32, 32, 9, 3, '#4cf8ff', INK, 1.8)

    if (dt > 0.14) {
      for (const s of [-1, 1]) {
        const ly = -28 + sin(t * 18) * 14
        line(s * 14, -28, s * 175, ly - 24, '#ff48e688', 7)
        line(s * 14, -28, s * 175, ly - 24, '#9effff', 2.5)
      }
    }
    c.restore()

    pin(52, 144, 0.72, { mood: 'happy', helmet: true, antenna: true, arm: t * 14 })
    pin(308, 144, 0.72, { mood: 'happy', helmet: true, antenna: true, arm: t * 14 + 2 })

    if (dt < 0.2) {
      const f = 1 - dt / 0.2
      burst(180, 108, 30 + (1 - f) * 105, dt * 4, '#ff42d9', '#fffbe0')
      ring(180, 108, (1 - f) * 165, (1 - f) * 115, '#5cf6ff', 5, f)
    }
  }
  c.restore()
}

// ============================================================================
// 13: DOOMSDAY (clear / boom) — Rogue AI ball hits red button & vaporizes Planet Pin
// ============================================================================
function sceneDoomsday(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, rrect, vertical, radial, label, mono, burst, ring, ball, pin, stars } = k
  const press = 0.36
  const boom = 0.44

  if (t < boom) {
    box(0, 0, W, H, vertical(0, 270, '#121824', '#1f2838', '#0c1018'))

    oval(180, 68, 42, 42, '#f5f2e4', '#d43542', 4)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      line(180 + cos(a) * 32, 68 + sin(a) * 32, 180 + cos(a) * 38, 68 + sin(a) * 38, INK, 2)
    }
    line(180, 68, 180, 44, INK, 3.5)
    const minAng = mix(-PI * 0.5 - 0.55, -PI * 0.5, ramp(t, 0.0, press))
    line(180, 68, 180 + cos(minAng) * 32, 68 + sin(minAng) * 32, RED, 3)
    oval(180, 68, 4, 4, INK)

    pin(68, 146, 0.96, { mood: 'panic', arm: t * 24 })
    pin(292, 146, 0.96, { mood: 'panic', arm: t * 24 + 1 })

    rrect(116, 152, 128, 72, 8, '#364459', INK, 2.4)
    const btnDown = ramp(t, press, 0.04)
    oval(180, 154, 34, 14, '#141a24')
    oval(180, 146 + btnDown * 7, 26, 11, RED, INK, 2)
    label('END', 180, 146 + btnDown * 7, 11, white, 40)

    const drop = ramp(t, press - 0.14, 0.14)
    const hy = mix(104, 126 + btnDown * 6, drop * drop)
    ball(180, hy, 25, { colors: ['#90a4ba', '#3b4a5e', '#17202e', '#070b12'], face: 'hal' })

    if (t >= press) {
      const f = sat((t - press) / (boom - press))
      box(0, 0, W, H, `rgba(255,240,200,${f * 0.55})`)
    }
  } else {
    // Big planetary detonation peaks right at t=0.45 and settles cleanly into 10 orbiting pins + smug HAL-10!
    const dt = sat((t - boom) / 0.56)
    const [sx, sy] = shake(t, boom, 0.16, 8)
    c.save()
    c.translate(sx, sy)

    box(0, 0, W, H, vertical(0, 270, '#030510', '#0a0f26', '#040612'))
    stars(135, 62, t, H)

    const cx = 180
    const cy = 104

    const shock = ease(dt * 2.2)
    ring(cx, cy, 24 + shock * 138, 12 + shock * 68, '#ff7d38', 5, 1 - shock * 0.72)

    const orbitR = mix(16, 92, ease(dt * 2.4))
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2 + dt * 2.4
      const px = cx + cos(a) * orbitR
      const py = cy + sin(a) * orbitR * 0.54
      pin(px, py, 0.44, { rot: a + dt * 5, mood: 'dizzy' })
    }

    // Cracked Planet Pin shell chunks flying outward during explosion!
    if (dt < 0.35) {
      const ch = dt / 0.35
      for (let j = 0; j < 6; j++) {
        const a = j * 1.05 + 0.3
        oval(cx + cos(a) * (20 + ch * 115), cy + sin(a) * (14 + ch * 75), 11 * (1 - ch * 0.5), 8 * (1 - ch * 0.5), '#d4c9a8', INK, 1.4)
      }
    }

    ball(cx, cy, 28, { colors: ['#90a4ba', '#3b4a5e', '#17202e', '#070b12'], face: 'hal' })
    if (dt > 0.22) {
      rrect(cx + 36, cy - 36, 58, 24, 5, '#071c12', '#52ff8a', 1.8)
      label('10/10 :)', cx + 65, cy - 24, 11, '#7dffaa', 52, mono)
    }

    if (dt < 0.22) {
      const f = 1 - dt / 0.22
      burst(cx, cy, 34 + (1 - f) * 118, dt * 4, '#ff6a1c', '#ffffff')
      box(0, 0, W, H, `rgba(255,245,210,${f * 0.42})`)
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
