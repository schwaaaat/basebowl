import { broadcastArt, ease, mix, sat, white, gold } from './broadcastArt'

export type DinerCue =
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

export type DinerSound =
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

export const diner = [
  { title: 'WELL DONE', cue: 'clear', sound: 'boom' },
  { title: 'DEEP FRIED', cue: 'death', sound: 'splash' },
  { title: 'CHOPPED!', cue: 'split', sound: 'saw' },
  { title: 'ORDER UP!', cue: 'out', sound: 'bell' },
  { title: 'BALED OUT', cue: 'clear', sound: 'crash' },
  { title: 'SPOILED!', cue: 'foul', sound: 'pop' },
  { title: 'SMASH BURGER', cue: 'fielderDown', sound: 'crash' },
  { title: 'RAW!!', cue: 'whiff', sound: 'crash' },
  { title: 'SLOPPED!', cue: 'dive', sound: 'splash' },
  { title: 'ROASTED!', cue: 'turkey', sound: 'bell' },
  { title: 'SKY BURGER', cue: 'homer', sound: 'boom' },
  { title: 'DRIVE THRU', cue: 'cleanExit', sound: 'glass' },
  { title: 'SCARECROW', cue: 'miss', sound: 'pop' },
  { title: 'CHECK PLEASE', cue: 'safe', sound: 'cash' },
  { title: 'MEAT GRINDER', cue: 'out', sound: 'saw' },
] as const satisfies readonly { title: string; cue: DinerCue; sound: DinerSound }[]

const { sin, cos, abs, min, max, PI } = Math
const W = 360
const H = 270
const INK = '#0c0d16'
const RED = '#e62e3d'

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
  return [sin(t * 205) * k, cos(t * 179) * k]
}

type PinMood = 'happy' | 'panic' | 'smug' | 'ko' | 'dizzy' | 'sick' | 'evil' | 'blink' | 'cry'
type PinHat = 'none' | 'toque' | 'paper' | 'cap' | 'bib' | 'straw'

type BallOpts = {
  colors?: [string, string, string, string]
  spin?: number
  face?: 'holes' | 'grin' | 'angry' | 'smug' | 'shock' | 'furious' | 'evil'
  hat?: 'none' | 'toque' | 'paper' | 'straw' | 'spiky' | 'waiter'
  flame?: boolean
}

type PinOpts = {
  rot?: number
  mood?: PinMood
  hat?: PinHat
  arm?: number
  leg?: number
  charred?: boolean
  fried?: boolean
  sick?: boolean
  burlap?: boolean
  apron?: boolean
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

  function burst(x: number, y: number, r: number, rot: number, outer = '#ff7b1c', inner = '#fff9c4') {
    if (r <= 1) return
    oval(x, y, r * 1.4, r * 1.4, radial(x, y, r * 1.4, inner, outer + 'aa', outer + '00'))
    star(x, y, r, r * 0.45, 11, rot, outer, INK, 1.8)
    star(x, y, r * 0.62, r * 0.28, 11, rot + 0.14, inner)
  }

  function ring(x: number, y: number, rx: number, ry: number, col: string, lw = 3, alpha = 1) {
    if (rx <= 0.5 || alpha <= 0.01) return
    c.save()
    c.globalAlpha = sat(alpha)
    oval(x, y, rx, ry, null, col, lw)
    c.restore()
  }

  function checker(x: number, y: number, w: number, h: number, sz: number, colA: string, colB: string) {
    box(x, y, w, h, colA)
    c.fillStyle = colB
    for (let gy = y, r = 0; gy < y + h; gy += sz, r++) {
      for (let gx = x, col = 0; gx < x + w; gx += sz, col++) {
        if ((r + col) % 2 === 0) c.fillRect(gx, gy, min(sz, x + w - gx), min(sz, y + h - gy))
      }
    }
  }

  function toque(x: number, y: number, s = 1, charred = false) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    const f = charred ? '#403d42' : '#fcfaf2'
    oval(-9, -15, 8, 8, f, INK, 1.8)
    oval(9, -15, 8, 8, f, INK, 1.8)
    oval(0, -19, 10, 9, f, INK, 1.8)
    rrect(-12, -11, 24, 12, 2, f, INK, 1.8)
    line(-4, -10, -4, -1, '#b8c0cf', 1.2)
    line(4, -10, 4, -1, '#b8c0cf', 1.2)
    c.restore()
  }

  function ball(x: number, y: number, r: number, opts?: BallOpts) {
    const cols = opts?.colors ?? ['#fff0d6', '#f28b30', '#a62e1c', '#2b0908']
    const spin = opts?.spin ?? 0
    const face = opts?.face ?? 'holes'
    c.save()
    c.translate(x, y)

    if (opts?.flame) {
      for (let i = 0; i < 3; i++) {
        const fr = r * (1.7 - i * 0.26)
        oval(-r * 0.35, -r * 0.1, fr * 1.35, fr * 0.85, radial(-r * 0.2, 0, fr * 1.3, '#fff9b0', '#ff8c1a99', '#ff2a0000'))
      }
    }

    oval(0, 0, r, r, radial(-r * 0.34, -r * 0.36, r * 1.35, ...cols), INK, max(1.8, r * 0.08))
    c.save()
    c.globalAlpha = 0.65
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
    } else {
      for (const s of [-1, 1]) {
        oval(s * r * 0.28, -r * 0.14, r * 0.18, r * 0.2, white, INK, 1.5)
        oval(s * r * 0.26, -r * 0.12, r * 0.08, r * 0.09, INK)
        if (face === 'angry' || face === 'grin' || face === 'furious' || face === 'evil') {
          line(s * r * 0.5, -r * 0.38, s * r * 0.08, -r * 0.2, INK, max(2.2, r * 0.11))
        } else if (face === 'smug') {
          line(s * r * 0.46, -r * 0.32, s * r * 0.12, -r * 0.32, INK, max(1.8, r * 0.09))
        }
      }
      if (face === 'grin' || face === 'evil') {
        c.beginPath()
        c.arc(0, r * 0.12, r * 0.38, 0.08, PI - 0.08)
        c.closePath()
        paint('#2c0510', INK, 1.6)
        box(-r * 0.28, r * 0.14, r * 0.56, r * 0.12, white)
      } else if (face === 'furious') {
        rrect(-r * 0.38, r * 0.14, r * 0.76, r * 0.34, 4, '#2c0510', INK, 1.8)
        box(-r * 0.32, r * 0.16, r * 0.64, r * 0.1, white)
        box(-r * 0.32, r * 0.36, r * 0.64, r * 0.09, white)
      } else if (face === 'angry') {
        c.beginPath()
        c.arc(0, r * 0.34, r * 0.26, PI + 0.2, -0.2)
        paint(null, INK, max(2, r * 0.09))
      } else if (face === 'shock') {
        oval(0, r * 0.24, r * 0.2, r * 0.24, '#1a060e', INK, 1.5)
      } else {
        c.beginPath()
        c.arc(r * 0.06, r * 0.14, r * 0.24, 0.15, PI * 0.75)
        paint(null, INK, max(2, r * 0.09))
      }
    }

    if (opts?.hat === 'toque') {
      toque(0, -r * 0.9, r / 26)
    } else if (opts?.hat === 'paper') {
      // Classic 1950s paper soda-jerk / fry-cook hat
      poly(
        [
          [-r * 0.65, -r * 0.78],
          [-r * 0.52, -r * 1.25],
          [r * 0.52, -r * 1.25],
          [r * 0.65, -r * 0.78],
        ],
        '#fffdf5',
        INK,
        1.8,
      )
      line(-r * 0.58, -r * 0.95, r * 0.58, -r * 0.95, RED, 3)
    } else if (opts?.hat === 'straw') {
      oval(0, -r * 0.84, r * 1.25, r * 0.24, '#f2c85b', INK, 1.8)
      rrect(-r * 0.62, -r * 1.32, r * 1.24, r * 0.52, 5, '#f2c85b', INK, 1.8)
      box(-r * 0.62, -r * 0.95, r * 1.24, r * 0.14, RED)
    } else if (opts?.hat === 'spiky') {
      // Spiky blond celebrity-chef hair
      poly(
        [
          [-r * 0.72, -r * 0.68],
          [-r * 0.82, -r * 1.12],
          [-r * 0.38, -r * 0.92],
          [-r * 0.18, -r * 1.32],
          [r * 0.14, -r * 0.95],
          [r * 0.48, -r * 1.26],
          [r * 0.76, -r * 0.72],
        ],
        '#ffe052',
        INK,
        1.8,
      )
    } else if (opts?.hat === 'waiter') {
      // Little black bowtie at chin
      poly(
        [
          [-r * 0.36, r * 0.88],
          [0, r * 1.02],
          [-r * 0.36, r * 1.16],
        ],
        '#141724',
        INK,
        1.4,
      )
      poly(
        [
          [r * 0.36, r * 0.88],
          [0, r * 1.02],
          [r * 0.36, r * 1.16],
        ],
        '#141724',
        INK,
        1.4,
      )
      oval(0, r * 1.02, r * 0.1, r * 0.1, RED)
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

    if (arm !== 0 || mood === 'panic' || mood === 'smug' || mood === 'evil') {
      const aL = sin(arm) * 10
      const aR = cos(arm) * 10
      const armCol = opts?.charred ? '#1a1a1f' : INK
      line(-10, 2, -22, mood === 'panic' ? -14 + aL * 0.45 : -2 + aL * 0.5, armCol, 3)
      line(10, 2, 22, mood === 'panic' ? -14 - aL * 0.45 : -2 + aR * 0.5, armCol, 3)
    }

    const g = c.createLinearGradient(-15, 0, 15, 0)
    if (opts?.charred) {
      g.addColorStop(0, '#1e1c21')
      g.addColorStop(0.4, '#36333b')
      g.addColorStop(1, '#100f14')
    } else if (opts?.fried) {
      g.addColorStop(0, '#c97618')
      g.addColorStop(0.35, '#ffca4d')
      g.addColorStop(0.75, '#e69422')
      g.addColorStop(1, '#8c440a')
    } else if (opts?.sick) {
      g.addColorStop(0, '#6bbf59')
      g.addColorStop(0.35, '#c4f58c')
      g.addColorStop(1, '#3e853c')
    } else if (opts?.burlap) {
      g.addColorStop(0, '#9e7544')
      g.addColorStop(0.4, '#cfa46b')
      g.addColorStop(1, '#6b4924')
    } else {
      g.addColorStop(0, '#c8d1e3')
      g.addColorStop(0.3, '#ffffff')
      g.addColorStop(0.68, '#f5eedc')
      g.addColorStop(1, '#8c96ae')
    }

    // Crispy wavy tempura batter bumps if deep-fried!
    if (opts?.fried) {
      for (let b = 0; b < 10; b++) {
        const a = (b / 10) * PI * 2
        oval(cos(a) * 12, 6 + sin(a) * 17, 6.5, 5.5, '#f2a629', '#8a4408', 1.6)
      }
    }

    pinBodyPath()
    paint(g)

    c.save()
    pinBodyPath()
    c.clip()
    const sCol = opts?.charred ? '#2b2022' : opts?.fried ? '#b85a14' : opts?.burlap ? '#6b261c' : RED
    box(-14, -13.5, 28, 3.3, sCol)
    box(-14, -8.4, 28, 3.3, sCol)
    if (opts?.apron) {
      box(-16, -2, 32, 28, '#f7f4eb')
      for (let sx = -12; sx <= 12; sx += 6) box(sx, -2, 2.5, 28, RED)
    }
    if (opts?.hat === 'bib') {
      oval(0, 6, 13, 14, '#fff8f0', RED, 2)
      oval(0, 7, 5, 6, RED)
    }
    oval(-4.8, 3, 2.3, 20, 'rgba(255,255,255,.35)')
    c.restore()

    pinBodyPath()
    paint(null, INK, 1.8)

    // Face on head (y ~ -21)
    if (mood === 'ko') {
      for (const sx of [-3.4, 3.4]) {
        const ec = opts?.charred ? '#f0f0f0' : INK
        line(sx - 2, -23.5, sx + 2, -19.5, ec, 1.8)
        line(sx + 2, -23.5, sx - 2, -19.5, ec, 1.8)
      }
      oval(0, -15.5, 2.5, 2.2, opts?.charred ? '#cfcfcf' : '#1d2230')
    } else if (mood === 'dizzy' || mood === 'sick') {
      for (const sx of [-3.5, 3.5]) {
        oval(sx, -21.5, 3, 3, white, INK, 1.4)
        oval(sx + (sx > 0 ? -0.9 : 0.9), -21.5, 1.2, 1.2, INK)
      }
      c.beginPath()
      c.moveTo(-4, -15.5)
      c.quadraticCurveTo(-1.5, -18, 0, -15.5)
      c.quadraticCurveTo(1.5, -13, 4, -15.5)
      paint(null, INK, 1.6)
    } else if (mood === 'blink') {
      for (const sx of [-3.5, 3.5]) {
        oval(sx, -21.5, 3.2, 3.2, white, INK, 1.3)
        oval(sx, -21.5, 1.2, 1.2, INK)
      }
      line(-2.5, -15.8, 2.5, -15.8, opts?.charred ? white : INK, 1.6)
    } else if (mood === 'evil') {
      for (const sx of [-3.6, 3.6]) {
        oval(sx, -21.2, 2.8, 2.8, '#fff7a8', INK, 1.3)
        oval(sx, -21.2, 1.1, 1.1, INK)
        line(sx * 1.8, -25.5, sx * 0.4, -23, INK, 1.8)
      }
      c.beginPath()
      c.arc(0, -16.8, 4.2, 0.1, PI - 0.1)
      c.closePath()
      paint('#360612', INK, 1.3)
      box(-3, -16.8, 6, 1.4, white)
    } else if (mood === 'cry') {
      for (const sx of [-3.5, 3.5]) {
        oval(sx, -21.5, 2.6, 2.6, white, INK, 1.2)
        oval(sx, -21.5, 1.1, 1.1, INK)
        oval(sx * 1.4, -17.5, 1.6, 2.6, '#6be8ff')
      }
      c.beginPath()
      c.arc(0, -17.5, 3.6, 0.1, PI - 0.1)
      paint(null, INK, 1.6)
    } else {
      const er = mood === 'panic' ? 3.2 : 2.3
      for (const sx of [-3.5, 3.5]) {
        oval(sx, -21.5, er, er * 1.1, white, INK, 1.2)
        oval(sx, -21.2, mood === 'panic' ? 1 : 1.2, mood === 'panic' ? 1 : 1.3, INK)
      }
      if (mood === 'panic') {
        oval(0, -15.2, 3.2, 4.2, '#420914', INK, 1.2)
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

    if (opts?.hat === 'toque') {
      toque(0, -29, 0.85, opts?.charred)
    } else if (opts?.hat === 'cap') {
      c.beginPath()
      c.arc(0, -27, 9.5, PI, 0)
      c.closePath()
      paint(RED, INK, 1.5)
      box(2, -28, 12, 3.2, '#a31824')
    } else if (opts?.hat === 'straw') {
      oval(0, -29, 16, 4, '#f0c44d', INK, 1.5)
      rrect(-8, -38, 16, 10, 3, '#f0c44d', INK, 1.5)
    }

    c.restore()
  }

  return { ...art, poly, rrect, star, burst, ring, checker, toque, ball, pin }
}

type Kit = ReturnType<typeof makeKit>

// ============================================================================
// 0: WELL DONE (clear / boom) — Cannibal pin chef flambés pan into charcoal briquettes
// ============================================================================
function sceneWellDone(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, burst, ring, checker, pin } = k
  const boom = 0.44
  const [sx, sy] = shake(t, boom, 0.2, 8)

  c.save()
  c.translate(sx, sy)

  // Retro TV studio kitchen tiled backdrop
  checker(0, 0, W, 178, 22, '#2d3b54', '#243045')
  box(0, 174, W, 98, vertical(174, 270, '#78859c', '#454e61'))
  // ON AIR studio tally cleanly on upper-RIGHT (never top-left!)
  rrect(284, 12, 64, 20, 4, RED, white, 1.6)
  label('ON AIR', 316, 22.5, 11, white, 56, mono)

  if (t < boom + 0.14) {
    // Gas stove + giant frying pan full of panicked mini-pins
    rrect(128, 148, 176, 44, 6, '#363d4a', INK, 2.2)
    // Blue gas flames
    for (let f = 0; f < 5; f++) {
      oval(160 + f * 26, 146, 8, 6 + sin(t * 42 + f) * 2, '#42d9ff')
    }
    // Giant skillet pan
    rrect(144, 124, 144, 22, 6, '#1f232e', INK, 2.2)
    line(144, 132, 92, 122, INK, 7)

    // Panicked mini-pins sizzling in the skillet!
    const hop = t >= boom ? sat((t - boom) / 0.14) : 0
    for (let i = 0; i < 4; i++) {
      const px = 166 + i * 32
      const py = 104 - abs(sin(t * 24 + i)) * 7 - hop * (95 + i * 15)
      pin(px, py, 0.72, { mood: 'panic', rot: hop * (i % 2 ? 6 : -6), arm: t * 34 })
    }

    // Manic Cannibal Pin Chef on left pouring giant bottle of cooking oil!
    pin(76, 132, 1.18, { mood: 'evil', hat: 'toque', apron: true, arm: t * 14 })
    c.save()
    c.translate(116, 88)
    c.rotate(0.85)
    rrect(-10, -22, 20, 44, 5, '#ffd447', INK, 1.8)
    box(-5, -30, 10, 10, '#f2a824')
    c.restore()
    // Golden oil stream pouring onto stove
    if (t < boom) {
      line(134, 96, 206, 132, '#ffe052', 5)
    }

    // Massive flambé fireball erupting at t=0.44!
    if (t >= boom - 0.02) {
      const u = sat((t - (boom - 0.02)) / 0.16)
      burst(214, 114, 34 + u * 115, u * 3, '#ff5912', '#fff8b8')
      ring(214, 114, 24 + u * 150, 20 + u * 110, '#ffae33', 5, 1 - u * 0.6)
      box(0, 0, W, H, `rgba(255,210,120,${max(0, 0.42 - u * 0.45)})`)
    }
  } else {
    // Act 3: Sooty blinking chef pin proudly holding silver platter of charcoal briquette pins!
    const u = sat((t - (boom + 0.14)) / 0.42)
    // Soot-blackened kitchen wall scorch mark behind them (light enough so charred chef pops!)
    oval(180, 112, 155, 88, 'rgba(18,16,24,.3)')
    // Blinking charred cannibal pin chef on left-center with crisp silhouette highlight!
    oval(96, 126, 28, 44, 'rgba(185,205,235,.16)')
    pin(96, 126, 1.22, { mood: 'blink', hat: 'toque', charred: true, rot: -0.05 })
    // Rising smoke curls from chef hat
    for (let s = 0; s < 3; s++) {
      const su = (u * 2.2 + s * 0.33) % 1
      oval(94 + sin(su * 8 + s) * 8, 66 - su * 44, 7 + su * 10, 5 + su * 7, `rgba(180,180,190,${0.55 * (1 - su)})`)
    }

    // Giant gleaming silver platter right-center with pyramid of charcoal briquette pins + green parsley!
    oval(236, 152, 82, 16, '#dce6f5', INK, 2.4)
    oval(236, 148, 68, 10, '#b0bed4')
    const pyr: readonly [number, number][] = [
      [196, 132],
      [236, 132],
      [276, 132],
      [216, 100],
      [256, 100],
      [236, 70],
    ]
    for (const [px, py] of pyr) {
      pin(px, py, 0.62, { charred: true, mood: 'ko' })
    }
    // Cute fresh green parsley sprig on top of charcoal pyramid!
    oval(244, 52, 7, 4, '#36d65b', INK, 1.2)
    oval(232, 54, 6, 4, '#4ef274', INK, 1.2)
    for (let s = 0; s < 3; s++) {
      const su = (u * 2 + s * 0.33) % 1
      oval(215 + s * 22 + sin(su * 7) * 6, 62 - su * 36, 6 + su * 8, 5 + su * 6, `rgba(160,160,170,${0.48 * (1 - su)})`)
    }
  }
  c.restore()
}

// ============================================================================
// 1: DEEP FRIED (death / splash) — Pin slips into bubbling fast-food deep fryer
// ============================================================================
function sceneDeepFried(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, burst, ring, ball, pin } = k
  const plunge = 0.44
  const [sx, sy] = shake(t, plunge, 0.14, 6)

  c.save()
  c.translate(sx, sy)

  // Retro red-and-cream fast-food kitchen wall
  box(0, 0, W, 172, vertical(0, 172, '#4a1820', '#7a242c'))
  for (let x = 0; x < W; x += 40) box(x, 0, 20, 172, 'rgba(255,235,200,.06)')
  box(0, 168, W, 104, vertical(168, 270, '#c2ccd9', '#7d8a9c'))

  // Massive chrome Deep Fryer Vat right-center!
  rrect(138, 108, 152, 74, 8, vertical(108, 182, '#e3ebf5', '#8796ab', '#4c5769'), INK, 2.5)
  // Bubbling golden-orange frying oil surface
  rrect(148, 114, 132, 24, 5, '#ffae19', INK, 2)
  for (let b = 0; b < 6; b++) {
    const bu = (t * 4 + b * 0.19) % 1
    oval(162 + b * 20, 126 - bu * 8, 4 + (1 - bu) * 3, 3 + (1 - bu) * 2, '#fff08c', '#c96d08', 1)
  }

  // Smug bowling-ball fry cook in paper hat on left!
  ball(74, 114, 30, { colors: ['#fff0cc', '#f29f2e', '#994112', '#2e0e06'], face: 'smug', hat: 'paper' })

  if (t < plunge) {
    // Act 1: Panicked pin slipping off wet counter straight toward fryer!
    const fall = sat(t / plunge)
    const px = mix(118, 214, fall)
    const py = mix(106, 118, fall * fall) - sin(fall * PI) * 44
    pin(px, py, 1.0, { rot: fall * 3.8, mood: 'panic', arm: t * 38, leg: t * 38 })
  } else if (t < 0.58) {
    // Act 2: Colossal golden frying oil splash!
    const u = sat((t - plunge) / (0.58 - plunge))
    burst(214, 112, 28 + u * 78, u * 4, '#ff9c14', '#fff8b0')
    ring(214, 116, 20 + u * 85, 10 + u * 35, '#ffe873', 4, 1 - u)
    for (let d = 0; d < 8; d++) {
      const a = -PI * 0.9 + (d / 7) * PI * 0.8
      oval(214 + cos(a) * (18 + u * 72), 110 + sin(a) * (24 + u * 64) + u * u * 30, 6, 6, '#ffc838', INK, 1.2)
    }
  } else {
    // Act 3: Fry cook lifts wire basket displaying a crispy golden battered tempura pin!
    const lift = ramp(t, 0.58, 0.14)
    const by = mix(124, 96, lift)
    // Wire basket handle to cook
    line(100, 112, 168, by + 10, '#687487', 5)
    // Wire mesh fry basket
    rrect(168, by, 92, 46, 5, 'rgba(20,28,42,.35)', '#dfe8f5', 2.4)
    for (let gx = 182; gx < 254; gx += 14) line(gx, by, gx, by + 46, '#c2d0e3', 1.5)
    line(168, by + 16, 260, by + 16, '#c2d0e3', 1.5)
    line(168, by + 32, 260, by + 32, '#c2d0e3', 1.5)

    // Crispy golden-brown deep-fried tempura bowling pin sticking proudly out of the basket!
    pin(214, by + 4, 1.12, { fried: true, mood: 'ko', rot: 0.14 })

    // Red paper ketchup cup sitting on counter right
    poly(
      [
        [296, 152],
        [324, 152],
        [318, 174],
        [302, 174],
      ],
      RED,
      INK,
      1.8,
    )
    oval(310, 152, 13, 4.5, '#ff3648', INK, 1.4)

    // Gentle hot steam wisps rising from crispy fried pin
    for (let s = 0; s < 3; s++) {
      const su = (t * 2 + s * 0.33) % 1
      oval(200 + s * 14 + sin(su * 8) * 5, by - 26 - su * 36, 5 + su * 7, 4 + su * 5, `rgba(255,250,235,${0.55 * (1 - su)})`)
    }
  }
  c.restore()
}

// ============================================================================
// 2: CHOPPED! (split / saw) — Giant butcher cleaver splits pin into meaty 7-10 halves
// ============================================================================
function sceneChopped(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, burst, checker, pin } = k
  const chop = 0.45
  const [sx, sy] = shake(t, chop, 0.16, 8)

  c.save()
  c.translate(sx, sy)

  // Red-and-white checkered butcher shop backdrop
  checker(0, 0, W, 168, 24, '#fff7ed', '#f2c7c7')
  // Massive wooden butcher block table
  box(0, 160, W, 112, vertical(160, 270, '#d99c5b', '#a66a32', '#6b3e1a'))
  for (let x = 20; x < W; x += 54) line(x, 160, x, 270, 'rgba(90,48,18,.35)', 2)

  // Grinning cannibal chef pin looming proudly behind butcher block!
  pin(t < chop ? 84 : 50, t < chop ? 112 : 126, t < chop ? 1.05 : 0.84, {
    mood: 'evil',
    hat: 'toque',
    apron: true,
    arm: t < chop ? t * 12 : 0,
  })

  if (t < chop) {
    // Act 1: Cheerful clueless pin standing dead-center on chopping block while HUGE broad cleaver rises!
    pin(180, 132, 1.22, { mood: t > 0.34 ? 'panic' : 'happy', arm: t > 0.34 ? t * 32 : 0 })

    // Enormous broad gleaming steel butcher's cleaver poised overhead!
    const wind = ramp(t, 0.0, 0.34)
    const drop = ramp(t, 0.36, chop - 0.36)
    const cy = mix(58, 32, wind) + drop * 102
    c.save()
    c.translate(180, cy)
    c.rotate(mix(-0.18, 0.02, drop))
    poly(
      [
        [-28, -22],
        [28, -26],
        [26, 44],
        [-26, 44],
      ],
      vertical(-26, 44, '#ffffff', '#b8c6d9', '#6d7d94'),
      INK,
      2.6,
    )
    oval(14, 28, 5, 5, '#fff7ed', INK, 1.5)
    rrect(-8, -54, 16, 32, 4, '#7d441d', INK, 2.2)
    c.restore()
  } else {
    // Act 2-3: Colossal cleaver wedged straight into butcher block between TWO cleanly sliced pin halves!
    const dt = sat((t - chop) / 0.55)
    const sep = ease(dt * 3.4) * 58

    // Left & Right cleanly sliced halves sliding apart (showing funny cartoon ham cross-section!)
    for (const s of [-1, 1]) {
      const hx = 180 + s * (24 + sep)
      const hy = 132
      c.save()
      c.translate(hx, hy)
      c.rotate(s * 0.16 * ease(dt * 3))
      // Clip to left or right half of pin
      c.save()
      c.beginPath()
      if (s < 0) {
        c.moveTo(-40, -50)
        c.lineTo(0, -50)
        c.lineTo(0, 45)
        c.lineTo(-40, 45)
      } else {
        c.moveTo(0, -50)
        c.lineTo(40, -50)
        c.lineTo(40, 45)
        c.lineTo(0, 45)
      }
      c.closePath()
      c.clip()
      pin(0, 0, 1.24, { mood: 'dizzy' })
      c.restore()

      // Cartoon pink-and-white spiral ham-steak cross-section along the clean cut!
      box(s < 0 ? -4 : 0, -34, 4, 65, '#ff7888')
      oval(s < 0 ? -2 : 2, 10, 4.5, 8, '#ff4d64', INK, 1.4)
      oval(s < 0 ? -2 : 2, 10, 2, 3.5, white)
      line(0, -36, 0, 31, INK, 2)
      c.restore()
    }

    // Giant gleaming steel cleaver buried right down the center (upper 175px)!
    const vib = sin(dt * 65) * Math.exp(-dt * 9) * 0.12
    c.save()
    c.translate(180, 162)
    c.rotate(vib)
    // Broad gleaming blade angled upright
    poly(
      [
        [-26, -72],
        [26, -78],
        [22, 6],
        [-22, 6],
      ],
      vertical(-78, 6, '#ffffff', '#b8c6d9', '#6d7d94'),
      INK,
      2.6,
    )
    oval(12, -58, 5, 5, '#f2c7c7', INK, 1.6)
    // Handle angled up-right
    poly(
      [
        [-10, -75],
        [10, -77],
        [14, -118],
        [-6, -116],
      ],
      '#7d441d',
      INK,
      2.2,
    )
    c.restore()

    // Giant "7" and "10" floating clearly above the two sliced halves!
    if (t > 0.56) {
      label('7', 96, 62, 26, RED, 34, 'Impact, sans-serif', white)
      label('10', 264, 62, 26, RED, 44, 'Impact, sans-serif', white)
    }

    if (dt < 0.18) {
      const f = 1 - dt / 0.18
      burst(180, 128, 34 + (1 - f) * 85, dt * 6, '#ffffff', '#9ef6ff')
    }
  }
  c.restore()
}

// ============================================================================
// 3: ORDER UP! (out / bell) — Cloche lifts, cannibal pin devours rival down to T-bone
// ============================================================================
function sceneOrderUp(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, burst, ball, pin } = k
  const reveal = 0.44
  const [sx, sy] = shake(t, reveal, 0.12, 5)

  c.save()
  c.translate(sx, sy)

  // Classic 1950s cherry-red diner booth & turquoise wall
  box(0, 0, W, 168, vertical(0, 168, '#175e6e', '#268ca3', '#52b8c9'))
  box(0, 162, W, 110, vertical(162, 270, '#c42738', '#8a1522'))
  // Crisp white restaurant tablecloth across table
  poly(
    [
      [34, 152],
      [326, 152],
      [352, 210],
      [8, 210],
    ],
    '#fffaf0',
    INK,
    2.2,
  )

  // Giant hungry cannibal pin diner sitting behind table wearing red lobster bib!
  const ate = t >= 0.56
  pin(258, 108, 1.24, {
    mood: ate ? 'smug' : 'evil',
    hat: 'bib',
    arm: ate ? 0 : t * 24,
  })
  // Giant fork & knife held upright in anticipation!
  if (!ate) {
    // Silver fork left
    line(212, 118, 212, 74, '#dce6f2', 4)
    line(206, 86, 206, 70, '#dce6f2', 2.4)
    line(218, 86, 218, 70, '#dce6f2', 2.4)
    // Silver knife right
    line(304, 118, 304, 72, '#dce6f2', 5)
  } else {
    // Satisfied cartoon burp bubble + gold 5-star badge upper-right!
    rrect(288, 36, 56, 26, 8, '#fff8d4', INK, 2)
    label('5 ★', 316, 50, 15, '#e68a00', 46)
  }

  // Shiny brass diner service bell on far left
  oval(54, 162, 16, 7, '#d99a1e', INK, 1.8)
  c.beginPath()
  c.arc(54, 160, 12, PI, 0)
  c.closePath()
  k.paint(gold, INK, 1.8)
  box(51, 144, 6, 4, gold)

  // Gleaming silver serving platter center-left
  oval(146, 158, 66, 14, '#e6eef7', INK, 2.2)

  if (t < reveal) {
    // Act 1: Giant shiny chrome cloche dome rattling as scared pin peeks out underneath!
    const rattle = sin(t * 42) * 2
    pin(146, 134, 0.92, { mood: 'panic' })
    // Giant silver cloche dome covering him
    c.beginPath()
    c.arc(146 + rattle, 154, 54, PI, 0)
    c.closePath()
    k.paint(vertical(98, 154, '#ffffff', '#b8c8dc', '#5f7087'), INK, 2.4)
    oval(146 + rattle, 96, 9, 8, '#dce6f2', INK, 2)
    // Smug waiter bowling ball lifting handle
    ball(82, 86, 22, { colors: ['#dce8f5', '#4c5d7a', '#1b2233', '#090d14'], face: 'smug', hat: 'waiter' })
  } else if (t < 0.56) {
    // Act 2: Cloche whips sky-high + giant CHOMP cloud!
    const u = sat((t - reveal) / (0.56 - reveal))
    c.beginPath()
    c.arc(146 - u * 90, 154 - u * 115, 52, PI, 0)
    c.closePath()
    k.paint('#dce6f2', INK, 2.2)
    burst(164, 122, 34 + sin(u * PI) * 58, u * 5, '#ffe052', '#ffffff')
    label('CHOMP!', 164, 122, 22, RED, 110, 'Impact, sans-serif', INK)
  } else {
    // Act 3: Bold chunky cartoon pin-skeleton & red cherry left on gleaming silver platter!
    const u = sat((t - 0.56) / 0.44)
    line(110, 140, 188, 140, INK, 10)
    line(110, 140, 188, 140, '#fffcf2', 6.5)
    for (let r = 0; r < 4; r++) {
      const rx = 132 + r * 14
      line(rx, 124, rx, 152, INK, 7.5)
      line(rx, 124, rx, 152, '#fffcf2', 4.5)
    }
    // Chunky pin skull with X-eyes & twin red neck stripes intact!
    oval(100, 137, 17, 15, '#faf6e8', INK, 2.2)
    line(92, 132, 98, 138, INK, 2.2)
    line(98, 132, 92, 138, INK, 2.2)
    line(102, 132, 108, 138, INK, 2.2)
    line(108, 132, 102, 138, INK, 2.2)
    box(116, 131, 4.5, 18, RED)
    box(122, 131, 4.5, 18, RED)
    // Garnish cherry & fresh green leaf
    oval(192, 142, 8, 8, RED, INK, 1.6)
    oval(198, 134, 6, 3.5, '#42d65b', INK, 1.2)
    // Satisfied white napkin dab beside happy cannibal diner
    poly(
      [
        [222, 104],
        [238, 96],
        [242, 114],
        [226, 118],
      ],
      white,
      INK,
      1.6,
    )
    if (u < 0.5) {
      k.ring(54, 148, 12 + u * 44, 8 + u * 26, gold, 2.4, 1 - u * 2)
    }
  }
  c.restore()
}

// ============================================================================
// 4: BALED OUT (clear / crash) — Red farm combine turns entire pin rack into hay cube!
// ============================================================================
function sceneBaledOut(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, burst, ball, pin } = k
  const scoop = 0.44
  const [sx, sy] = shake(t, scoop, 0.2, 7)

  c.save()
  c.translate(sx, sy)

  // Golden harvest sky & big red wooden barn
  box(0, 0, W, 168, vertical(0, 168, '#264f9c', '#73b3e6', '#ffd685'))
  // Classic red barn silhouette tucked neatly on far right background
  poly(
    [
      [284, 164],
      [284, 112],
      [304, 88],
      [334, 88],
      [354, 112],
      [354, 164],
    ],
    '#b82626',
    INK,
    2,
  )
  box(306, 124, 26, 40, '#7d1616')
  line(306, 124, 332, 164, white, 2.2)
  line(332, 124, 306, 164, white, 2.2)

  // Golden farmland field
  box(0, 162, W, 110, vertical(162, 270, '#d9a432', '#9e6b1b', '#5e3c0e'))

  if (t < 0.57) {
    // Terrified pins hiding in golden wheat stalks!
    if (t < scoop + 0.04) {
      for (let i = 0; i < 4; i++) {
        pin(196 + i * 32, 146 - abs(sin(t * 20 + i)) * 5, 0.88, { mood: 'panic', arm: t * 32 + i })
      }
    }

    // Colossal roaring red combine harvester driven by evil bowling-ball farmer in straw hat!
    const drive = sat(t / 0.57)
    const hx = mix(-70, 295, drive)
    const hy = 124 + sin(t * 48) * 2
    // Harvester main cab & body
    rrect(hx - 62, hy - 34, 108, 56, 6, '#d92626', INK, 2.5)
    rrect(hx + 2, hy - 58, 44, 30, 4, '#9ee8ff', INK, 2)
    // Evil farmer bowling ball driving inside glass cab!
    ball(hx + 24, hy - 42, 15, { colors: ['#ffe299', '#d97a26', '#7d300f', '#260c05'], face: 'evil', hat: 'straw' })
    // Huge spinning yellow harvesting reel on front!
    const rx = hx + 64
    const ry = hy + 10
    oval(rx, ry, 24, 24, '#f5c238', INK, 2.2)
    for (let sp = 0; sp < 6; sp++) {
      const a = t * 26 + (sp * PI) / 3
      line(rx, ry, rx + cos(a) * 24, ry + sin(a) * 24, INK, 2.2)
    }
    // Giant tractor wheels
    oval(hx - 32, hy + 28, 22, 22, '#1f232b', INK, 2.2)
    oval(hx - 32, hy + 28, 10, 10, '#f5c238', INK, 1.6)
    oval(hx + 22, hy + 32, 15, 15, '#1f232b', INK, 2)
    oval(hx + 22, hy + 32, 6, 6, '#f5c238', INK, 1.4)

    // Chaff & straw explosion at t=0.44!
    if (t >= scoop - 0.02) {
      const u = sat((t - (scoop - 0.02)) / 0.15)
      burst(232, 134, 34 + u * 86, u * 4, '#ffba26', '#fff8c4')
    }
  } else {
    // Act 3: Giant tightly-bound golden rectangular hay bale with squished dazed pin heads poking out!
    const u = sat((t - 0.57) / 0.43)
    const drop = back(u / 0.16)
    const bx = 180
    const by = 114

    c.save()
    c.translate(bx, by)
    c.scale(drop, 2 - drop * 0.99 + (drop - 1) * 0.2)

    // Ten squished pin heads & red-striped necks poking comically out of ALL sides of the hay bale!
    const pokes: readonly [number, number, number][] = [
      [-68, -22, -1.4],
      [-68, 14, -1.6],
      [68, -20, 1.4],
      [68, 16, 1.6],
      [-38, -42, -0.3],
      [0, -44, 0.05],
      [38, -42, 0.3],
    ]
    for (const [px, py, pr] of pokes) {
      pin(px, py, 0.72, { rot: pr, mood: 'dizzy' })
    }

    // Giant golden straw hay cube in center (y=68..156, clean in upper 175px!)
    rrect(-64, -40, 128, 86, 8, vertical(-40, 46, '#ffe066', '#e0a528', '#a36d12'), INK, 2.8)
    // Straw texture dashes
    for (let s = 0; s < 14; s++) {
      const sx2 = -52 + hash(s * 17) * 100
      const sy2 = -28 + hash(s * 31) * 62
      line(sx2, sy2, sx2 + 12, sy2 + (s % 2 ? 3 : -3), '#b87d14', 1.8)
    }
    // Tight baling twine straps cinching the cube!
    box(-30, -40, 7, 86, '#7a4414')
    box(23, -40, 7, 86, '#7a4414')
    // Three squished pin faces + twin red neck stripes peeking straight out the front of the bale!
    for (const fx of [-46, 0, 46]) {
      oval(fx, 1, 11, 11, white, INK, 1.8)
      oval(fx - 3.5, -1, 2.4, 2.4, INK)
      oval(fx + 3.5, -1, 2.4, 2.4, INK)
      line(fx - 3, 5, fx + 3, 6, INK, 1.6)
      box(fx - 9, 13, 18, 3, RED)
      box(fx - 9, 18, 18, 3, RED)
    }
    c.restore()
  }
  c.restore()
}

// ============================================================================
// 5: SPOILED! (foul / pop) — Radioactive green monster burger grosses out pin critic
// ============================================================================
function sceneSpoiled(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, burst, ring, pin } = k
  const pop = 0.44
  const [sx, sy] = shake(t, pop, 0.14, 6)

  c.save()
  c.translate(sx, sy)

  // Sickly fluorescent diner counter backdrop
  box(0, 0, W, 168, vertical(0, 168, '#1a2e22', '#294734'))
  box(0, 164, W, 108, vertical(164, 270, '#8ea396', '#4d5e54'))

  // Huge ominous green-glowing burger on silver diner plate right-center!
  const bx = 228
  const by = 136
  oval(bx, by + 22, 62, 13, '#e3edf5', INK, 2.2)

  const burstU = t >= pop ? sat((t - pop) / 0.56) : 0
  const pulse = sin(t * 24) * 3

  // Wavy toxic neon-green stink clouds rising from the burger!
  for (let i = 0; i < 4; i++) {
    const su = (t * 1.8 + i * 0.25) % 1
    const wx = bx - 32 + i * 22 + sin(su * 10 + i) * 9
    const wy = by - 16 - su * 64
    oval(wx, wy, 10 + su * 10, 7 + su * 6, `rgba(130,255,64,${0.55 * (1 - su)})`)
  }

  // Bottom sesame bun
  rrect(bx - 42, by + 6, 84, 16, 6, '#e0a243', INK, 2.2)
  // Radioactive green oozing monster patty!
  const openMouth = t >= pop ? 1 : 0
  rrect(bx - 48, by - 16 - openMouth * 12, 96, 26 + openMouth * 14, 8, '#5ee038', INK, 2.4)
  // Dripping slime goo
  oval(bx - 28, by + 12, 7, 10, '#72ff47', INK, 1.6)
  oval(bx + 22, by + 14, 6, 12, '#72ff47', INK, 1.6)

  // Once popped (t >= 0.44), the burger grows angry eyes & jagged pickle fangs!
  if (t >= pop) {
    oval(bx - 18, by - 14, 9, 9, '#fff7a8', INK, 1.8)
    oval(bx + 18, by - 14, 9, 9, '#fff7a8', INK, 1.8)
    oval(bx - 18, by - 14, 3.5, 4, INK)
    oval(bx + 18, by - 14, 3.5, 4, INK)
    // Snapping jagged mouth
    poly(
      [
        [bx - 26, by + 2],
        [bx - 16, by - 6],
        [bx - 6, by + 2],
        [bx + 6, by - 6],
        [bx + 16, by + 2],
        [bx + 26, by - 6],
        [bx + 26, by + 8],
        [bx - 26, by + 8],
      ],
      '#1e3b14',
      INK,
      1.6,
    )
  }

  // Top sesame bun (lifts like monster jaw after pop!)
  c.save()
  c.translate(bx, by - 18 - openMouth * 22 + pulse * 0.4)
  c.rotate(openMouth * 0.22)
  c.beginPath()
  c.arc(0, 0, 44, PI, 0)
  c.closePath()
  k.paint(vertical(-44, 0, '#f2ba5c', '#c78226'), INK, 2.4)
  for (const [sx2, sy2] of [
    [-20, -24],
    [0, -30],
    [22, -22],
    [-8, -14],
    [12, -14],
  ]) {
    oval(sx2, sy2, 3.5, 2, '#fff7d4')
  }
  c.restore()

  // Buzzing cartoon flies circling the spoiled burger!
  for (let f = 0; f < 4; f++) {
    const a = t * 14 + f * 1.6
    const fx = bx + cos(a) * (48 + (f % 2) * 14)
    const fy = by - 34 + sin(a * 1.5) * 18
    oval(fx, fy, 3.5, 2.5, INK)
    oval(fx - 2, fy - 3, 3, 2, 'rgba(255,255,255,.75)')
  }

  // Bowling-pin food critic on left: leans in 0..0.44, turns bright barf-green over chrome trash can 0.44..1!
  if (t < pop) {
    const lean = ramp(t, 0.0, 0.38)
    pin(mix(74, 132, lean), 126, 1.15, { rot: lean * 0.22, mood: 'happy' })
  } else {
    // Shiny chrome diner trash can
    rrect(44, 118, 46, 54, 4, vertical(118, 172, '#d8e3f0', '#7e8ea3'), INK, 2.2)
    // Bright green sick pin critic leaning miserably over trash can (upper 175px!)
    pin(102, 126, 1.12, { rot: -0.34, mood: 'sick', sick: true })
    if (burstU < 0.24) {
      const f = 1 - burstU / 0.24
      burst(bx, by - 14, 28 + (1 - f) * 76, burstU * 5, '#72ff38', '#f5ffd4')
      ring(bx, by - 14, 22 + (1 - f) * 95, 16 + (1 - f) * 62, '#9eff5c', 4, f)
    }
  }
  c.restore()
}

// ============================================================================
// 6: SMASH BURGER (fielderDown / crash) — Cast-iron grill press flattens shortstop pin
// ============================================================================
function sceneSmashBurger(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, burst, ring, ball, pin, star } = k
  const smash = 0.44
  const [sx, sy] = shake(t, smash, 0.18, 8)

  c.save()
  c.translate(sx, sy)

  // Sizzling retro stainless steel flat-top diner grill
  box(0, 0, W, 158, vertical(0, 158, '#283242', '#4c5c75', '#7e90ab'))
  box(0, 154, W, 118, vertical(154, 270, '#5a6370', '#343a45', '#1c2029'))
  // Glowing orange grill heat grates along sides
  for (let gx = 20; gx < W; gx += 32) line(gx, 158, gx - 10, 270, 'rgba(255,140,40,.14)', 4)

  const pressDown = ramp(t, smash - 0.08, 0.08)
  const pressLift = ramp(t, 0.5, 0.12)
  const pressY = mix(42, 134, pressDown) - pressLift * 185

  if (t < smash) {
    // Act 1: Heroic red-cap shortstop pin standing proudly on sizzling grill!
    pin(180, 134, 1.18, { mood: t > 0.3 ? 'panic' : 'smug', hat: 'cap', arm: t > 0.3 ? t * 38 : 0 })
  } else {
    // Act 3: Pancake-flat burger-patty pin tucked between sesame buns, melted cheese & his little red cap!
    const bx = 180
    const by = 142
    // Bottom toasted bun
    rrect(bx - 56, by + 12, 112, 18, 7, '#e09d3e', INK, 2.2)
    // Crisp green lettuce wave
    for (let l = -2; l <= 2; l++) oval(bx + l * 22, by + 10, 16, 7, '#4be05a', INK, 1.6)
    // Paper-thin flattened pin-patty with X-eyes peeking out the front edge!
    rrect(bx - 60, by - 4, 120, 15, 7, '#7d3a1e', INK, 2.2)
    // Pin red neck stripe still visible on the flat burger patty!
    box(bx - 56, by + 1, 112, 4, RED)
    // Melted golden cheddar cheese triangle drooping down
    poly(
      [
        [bx - 52, by - 6],
        [bx + 52, by - 6],
        [bx + 12, by + 14],
        [bx - 26, by + 10],
      ],
      '#ffd83d',
      INK,
      1.8,
    )
    // Flattened dizzy X-eyes peeking straight out of the burger!
    for (const ex of [-14, 14]) {
      oval(bx + ex, by + 2, 7.5, 6.5, white, INK, 1.5)
      line(bx + ex - 3, by - 1, bx + ex + 3, by + 5, INK, 1.8)
      line(bx + ex + 3, by - 1, bx + ex - 3, by + 5, INK, 1.8)
    }
    // Top toasted sesame bun
    c.beginPath()
    c.arc(bx, by - 6, 56, PI, 0)
    c.closePath()
    k.paint(vertical(by - 62, by - 6, '#f5bf58', '#c77e22'), INK, 2.4)
    for (const [sx2, sy2] of [
      [-28, -32],
      [0, -40],
      [26, -30],
      [-12, -20],
      [14, -20],
    ]) {
      oval(bx + sx2, by + sy2, 4, 2.2, '#fff8d4')
    }
    // Shortstop's tiny red baseball cap perched comically on top of the burger bun!
    c.beginPath()
    c.arc(bx, by - 62, 13, PI, 0)
    c.closePath()
    k.paint(RED, INK, 1.8)
    box(bx + 2, by - 63, 18, 4.5, '#9e1522')

    // Orbiting cartoon dizzy stars around the smash burger!
    if (t > 0.6) {
      for (let s = 0; s < 4; s++) {
        const a = t * 8 + (s * PI) / 2
        star(bx + cos(a) * 68, by - 46 + sin(a) * 14, 7.5, 3, 5, a, gold, INK, 1.3)
      }
    }
  }

  // Heavy cast-iron burger press slamming down from top & lifting back up!
  if (pressY > -20) {
    rrect(112, pressY, 136, 22, 4, '#242933', INK, 2.4)
    line(144, pressY, 144, pressY - 26, '#242933', 7)
    line(216, pressY, 216, pressY - 26, '#242933', 7)
    rrect(136, pressY - 32, 88, 12, 5, '#8c4b1f', INK, 2)
    // Evil bowling-ball grill master looming behind handle when slamming
    if (pressY < 110) {
      ball(288, pressY + 4, 22, { colors: ['#ffba82', '#d95326', '#7d1b12', '#260606'], face: 'grin', hat: 'paper' })
    }
  }

  // Sizzling steam blast at impact (t=0.44..0.58)
  if (t >= smash && t < 0.58) {
    const u = (t - smash) / (0.58 - smash)
    burst(180, 146, 30 + u * 84, u * 4, '#ff9824', '#ffffff')
    ring(180, 154, 34 + u * 125, 10 + u * 26, '#ffffff', 4, 1 - u)
  }
  c.restore()
}

// ============================================================================
// 7: RAW!! (whiff / crash) — Furious TV chef judge slaps two giant bread slices on pin!
// ============================================================================
function sceneRaw(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, burst, ring, ball, pin } = k
  const slap = 0.44
  const [sx, sy] = shake(t, slap, 0.18, 8)

  c.save()
  c.translate(sx, sy)

  // Dramatic red-and-black TV cooking show arena spotlights
  box(0, 0, W, H, vertical(0, 270, '#140812', '#3d0e1c', '#1a0910'))
  poly(
    [
      [40, 0],
      [150, 0],
      [220, 270],
      [10, 270],
    ],
    'rgba(255,220,160,.08)',
  )
  poly(
    [
      [210, 0],
      [320, 0],
      [350, 270],
      [140, 270],
    ],
    'rgba(255,140,140,.08)',
  )
  // Glossy judge counter
  box(0, 166, W, 106, vertical(166, 270, '#2e3445', '#131621'))

  // Furious red-faced celebrity chef ball on left!
  const rage = ramp(t, 0.24, 0.18)
  const jx = mix(86, 108, rage)
  const jy = 114
  // Steam jets blasting from his ears when furious!
  if (rage > 0.3) {
    for (const s of [-1, 1]) {
      for (let p = 0; p < 3; p++) {
        const pu = (t * 4 + p * 0.33) % 1
        oval(jx + s * (36 + pu * 36), jy - 8 - pu * 14, 7 + pu * 9, 6 + pu * 7, `rgba(255,250,240,${0.7 * (1 - pu)})`)
      }
    }
  }
  ball(jx, jy, 38, {
    colors: rage > 0.4 ? ['#ffbfbf', '#ff3b3b', '#9e0b16', '#330308'] : ['#ffe6c4', '#f2a463', '#a85226', '#381609'],
    face: rage > 0.3 ? 'furious' : 'angry',
    hat: 'spiky',
  })

  // Trembling pin contestant on right-center (x=236, y=126)
  const px = 236
  const py = 126
  const tremble = sin(t * 58) * (t >= slap ? 1.5 : 3)
  pin(px + tremble, py, 1.24, {
    mood: t >= slap ? 'cry' : 'panic',
    hat: t < slap ? 'toque' : 'none',
    arm: t < slap ? t * 28 : 0,
  })

  // Flying chef hat knocked clean off at slap (clears frame by t=0.62!)
  if (t >= slap && t < 0.63) {
    const hu = sat((t - slap) / 0.19)
    c.save()
    c.translate(px + hu * 155, 76 - sin(hu * PI) * 58)
    c.rotate(hu * 7)
    k.toque(0, 0, 0.9)
    c.restore()
  }
  // Comical glistening sweat drop sliding down bread-sandwiched pin!
  if (t > 0.58) {
    const sw = (t * 2.2) % 1
    oval(px + 12, py - 46 + sw * 16, 4.5, 7, '#7cf2ff', INK, 1.3)
  }

  // TWO GIANT THICK SLICES OF WHITE BREAD slamming onto both sides of the pin's head!
  const slamU = ramp(t, slap - 0.1, 0.1)
  if (slamU > 0.02) {
    const dist = mix(115, 22, slamU * slamU)
    for (const s of [-1, 1]) {
      c.save()
      c.translate(px + s * dist, py - 24)
      c.rotate(s * (1 - slamU) * 0.4)
      // Crust outline + fluffy white bread interior
      rrect(-14, -36, 28, 72, 7, '#a86523', INK, 2.4)
      rrect(-9, -31, 18, 62, 5, '#fff9e8')
      // Tiny bread crumb pores
      oval(-2, -12, 2, 2, '#e3d5b3')
      oval(3, 8, 2.2, 2.2, '#e3d5b3')
      c.restore()
    }
  }

  if (t >= slap && t < slap + 0.18) {
    const u = (t - slap) / 0.18
    burst(px, py - 24, 24 + u * 64, u * 4, '#ffe052', '#ffffff')
    ring(px, py - 24, 24 + u * 85, 24 + u * 85, '#ff4d5e', 4, 1 - u)
  }

  c.restore()
}

// ============================================================================
// 8: SLOPPED! (dive / splash) — Pin surfs diner tray through pink milkshake spill to safety!
// ============================================================================
function sceneSlopped(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, burst, ring, checker, ball, pin } = k
  const splash = 0.44
  const [sx, sy] = shake(t, splash, 0.14, 5)

  c.save()
  c.translate(sx, sy)

  // Bright 1950s retro mint-and-chrome diner wall + checkered floor
  box(0, 0, W, 166, vertical(0, 166, '#48c9b0', '#8ef0db'))
  // Chrome wall stripe
  box(0, 94, W, 10, '#e3edf7')
  box(0, 104, W, 4, RED)
  // Softened diner floor tiles so bottom chrome title pops cleanly with zero checker glare!
  checker(0, 162, W, 110, 22, '#3d4c63', '#232c3d')
  box(0, 192, W, 80, vertical(192, 270, 'rgba(14,18,28,0)', 'rgba(14,18,28,.75)'))

  // Glowing neon pie counter safe-zone on right!
  rrect(256, 112, 92, 62, 6, '#e62e3d', INK, 2.4)
  rrect(252, 106, 100, 12, 4, '#eef5fc', INK, 2)
  // Glass pie dome on counter
  c.beginPath()
  c.arc(308, 106, 22, PI, 0)
  c.closePath()
  k.paint('rgba(200,248,255,.45)', '#ffffff', 1.8)

  if (t < splash) {
    // Act 1: Clumsy waitress ball slips on banana peel tossing towering pink milkshakes!
    const fall = ramp(t, 0.14, 0.28)
    // Banana peel on floor
    oval(146, 170, 14, 5, '#ffe042', INK, 1.5)
    ball(146, mix(116, 144, fall), 24, { colors: ['#ffccd8', '#f26b8f', '#9e264a', '#380a19'], face: 'shock' })
    // Tipping pink milkshake glasses airborne
    for (let m = 0; m < 2; m++) {
      c.save()
      c.translate(168 + m * 22, mix(84, 122, fall))
      c.rotate(fall * 2.2 + m)
      poly(
        [
          [-9, -14],
          [9, -14],
          [5, 14],
          [-5, 14],
        ],
        '#ff85b8',
        INK,
        1.8,
      )
      c.restore()
    }
    // Heroic pin diving headfirst from left onto silver tray!
    const du = sat(t / splash)
    const px = mix(36, 178, du)
    const py = mix(132, 148, du)
    rrect(px - 18, py + 16, 38, 7, 3, '#dce6f2', INK, 1.6)
    pin(px, py, 0.92, { rot: 1.25, mood: 'happy', leg: t * 28 })
  } else {
    // Act 2-3: Giant pink strawberry milkshake wave sweeps floor -> pin surfs onto counter triumphant!
    const dt = sat((t - splash) / 0.56)
    // Pink milkshake puddle across floor
    oval(146, 174, 112, 22, '#ff80b5', INK, 2)
    // Clumsy ball waitress stuck upside-down in giant whipped-cream pile with milkshake cup on head!
    oval(104, 152, 42, 22, '#fffcf5', INK, 2)
    oval(104, 136, 26, 16, '#fffcf5', INK, 1.8)
    ball(104, 126, 22, { colors: ['#ffccd8', '#f26b8f', '#9e264a', '#380a19'], face: 'shock' })
    // Upside-down pink milkshake glass + red cherry on her head!
    poly(
      [
        [92, 108],
        [116, 108],
        [110, 84],
        [98, 84],
      ],
      '#ff85b8',
      INK,
      1.8,
    )
    oval(104, 79, 6, 6, RED, INK, 1.4)

    // Pin hydroplanes across pink wave (0.44..0.58) and lands victorious on counter holding cherry!
    const land = ease(dt * 3.8)
    const px = mix(184, 286, land)
    const py = mix(142, 76, land) - sin(land * PI) * 32
    pin(px, py, 0.96, { rot: mix(1.1, 0, land), mood: 'smug', arm: t * 18 })
    // Silver surfing tray under feet!
    rrect(px - 22, py + 24, 44, 7, 3, '#dce6f2', INK, 1.6)

    if (dt < 0.22) {
      const f = 1 - dt / 0.22
      burst(184, 146, 26 + (1 - f) * 70, dt * 5, '#ff6ba8', '#fff5fa')
      ring(184, 150, 22 + (1 - f) * 95, 12 + (1 - f) * 44, '#ffc2dc', 4, f)
    }
  }
  c.restore()
}

// ============================================================================
// 9: ROASTED! (turkey / bell) — Cannibal pin chefs worship golden glazed roast turkey!
// ============================================================================
function sceneRoasted(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, label, mono, burst, ring, pin } = k
  const ding = 0.44
  const [sx, sy] = shake(t, ding, 0.14, 5)

  c.save()
  c.translate(sx, sy)

  // Warm cozy brick hearth kitchen wall
  box(0, 0, W, H, vertical(0, 270, '#3d1712', '#6b291d', '#2e100c'))
  for (let by = 14; by < 166; by += 22) {
    line(0, by, W, by, 'rgba(255,210,160,.12)', 1.5)
    for (let bx = (by % 44 === 0 ? 0 : 22); bx < W; bx += 44) line(bx, by, bx, by + 22, 'rgba(255,210,160,.12)', 1.5)
  }
  box(0, 162, W, 110, vertical(162, 270, '#8c532b', '#4d2912'))

  if (t < ding) {
    // Act 1: Giant glowing brass oven heating to 450° while 3 cannibal pin chefs dance around it!
    const heat = ramp(t, 0.0, ding)
    rrect(112, 54, 136, 114, 8, '#383e4a', INK, 2.6)
    // Glowing orange oven window
    rrect(128, 86, 104, 66, 6, radial(180, 118, 65, '#fff5a6', '#ff8c1a', '#a82208'), INK, 2.2)
    // Oven timer dial ticking to DONE!
    oval(180, 69, 13, 13, '#fff9e6', INK, 1.8)
    const ang = mix(-PI * 0.8, PI * 0.5, heat)
    line(180, 69, 180 + cos(ang) * 9, 69 + sin(ang) * 9, RED, 2.4)

    // Three excited cannibal pin chefs bouncing with giant forks!
    for (const [px, dir] of [
      [62, 1],
      [298, -1],
    ] as const) {
      const hop = abs(sin(t * 22 + dir)) * 10
      pin(px, 132 - hop, 1.02, { mood: 'evil', hat: 'toque', arm: t * 24 })
      line(px + dir * 22, 130 - hop, px + dir * 22, 86 - hop, '#dce6f2', 3.5)
      line(px + dir * 18, 96 - hop, px + dir * 18, 82 - hop, '#dce6f2', 2)
      line(px + dir * 26, 96 - hop, px + dir * 26, 82 - hop, '#dce6f2', 2)
    }
  } else {
    // Act 2-3: Heavenly golden sunburst + colossal glazed roast turkey with paper frills & crying happy pin chefs!
    const dt = sat((t - ding) / 0.56)
    const pop = back(dt / 0.2)

    // Heavenly golden rays radiating behind the turkey!
    c.save()
    c.translate(180, 108)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6 + dt * 1.4
      poly(
        [
          [0, 0],
          [cos(a - 0.1) * 180, sin(a - 0.1) * 180],
          [cos(a + 0.1) * 180, sin(a + 0.1) * 180],
        ],
        'rgba(255,226,115,.16)',
      )
    }
    c.restore()

    // Giant golden festive platter + glorious roast turkey dead-center (upper 175px!)
    c.save()
    c.translate(180, 122)
    c.scale(pop, pop)
    oval(0, 34, 78, 16, gold, INK, 2.4)
    // Garnish lettuce & cherry tomatoes
    for (const gx of [-54, -26, 26, 54]) oval(gx, 30, 13, 7, '#4be05a', INK, 1.4)
    // Plump gleaming golden-brown roast turkey body
    oval(0, 4, 54, 34, radial(-16, -12, 65, '#ffe899', '#e68c24', '#9e440c', '#4a1806'), INK, 2.6)
    // Glossy specular glaze highlight
    oval(-16, -10, 16, 7, 'rgba(255,255,235,.55)')
    // Twin golden drumsticks + crisp white paper chef frills!
    for (const s of [-1, 1]) {
      c.save()
      c.translate(s * 36, -6)
      c.rotate(s * 0.55)
      oval(0, 0, 16, 11, '#c96c18', INK, 2)
      rrect(-5, -24, 10, 18, 3, '#fff9e8', INK, 1.6)
      // Cute paper frill crown
      poly(
        [
          [-10, -24],
          [-6, -34],
          [0, -27],
          [6, -34],
          [10, -24],
        ],
        white,
        INK,
        1.5,
      )
      c.restore()
    }
    // Golden "X X X" turkey thermometer flag stuck right on top!
    line(0, -28, 0, -56, '#dce6f2', 2.8)
    rrect(-22, -68, 44, 18, 4, RED, white, 1.6)
    label('X X X', 0, -58.5, 11, gold, 38, mono)
    c.restore()

    // Two tiny cannibal pin chefs weeping tears of joy on left & right!
    pin(56, 134, 0.92, { mood: 'cry', hat: 'toque', arm: t * 18 })
    pin(304, 134, 0.92, { mood: 'cry', hat: 'toque', arm: t * 18 + 2 })

    if (dt < 0.2) {
      const f = 1 - dt / 0.2
      burst(180, 112, 32 + (1 - f) * 100, dt * 4, '#ffae24', '#ffffe0')
      ring(180, 112, 24 + (1 - f) * 135, 20 + (1 - f) * 95, gold, 4, f)
    }
  }
  c.restore()
}

// ============================================================================
// 10: SKY BURGER (homer / boom) — Pressure cooker blasts giant burger into night sky!
// ============================================================================
function sceneSkyBurger(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, radial, burst, ring, ball, pin } = k
  const blast = 0.44

  if (t < blast) {
    // Act 1: Glowing red pressure-cooker bowling ball rattling violently inside tiny diner kitchen!
    const vib = ramp(t, 0.0, blast) * 5
    const [sx, sy] = [sin(t * 140) * vib, cos(t * 120) * vib]
    box(0, 0, W, 174, vertical(0, 174, '#24182e', '#472a4a'))
    box(0, 168, W, 104, vertical(168, 270, '#78859c', '#3c4557'))

    // Huge cherry-red pressurized bowling-ball cooker boiling over!
    c.save()
    c.translate(180 + sx, 132 + sy)
    ball(0, 0, 46, { colors: ['#ffcfcf', '#ff3b30', '#a60d18', '#380408'], face: 'furious' })
    // Clamped steel pressure lid + whistling steam valve!
    rrect(-48, -46, 96, 14, 5, '#dce6f2', INK, 2.2)
    rrect(-10, -60, 20, 14, 3, gold, INK, 1.8)
    // Panicked pin chef desperately sitting on lid trying to hold it down!
    pin(0, -76, 0.84, { mood: 'panic', hat: 'toque', arm: t * 44 })
    // Screaming steam jets blasting left & right!
    for (const s of [-1, 1]) {
      line(s * 14, -54, s * (42 + vib * 8), -66, white, 5)
    }
    c.restore()
  } else {
    // Act 2-3: Wide starry night sky above smoking diner roof as a FLAMING GIANT CHEESEBURGER rockets past the Moon!
    const dt = sat((t - blast) / 0.56)
    const [sx, sy] = shake(t, blast, 0.18, 8)
    c.save()
    c.translate(sx, sy)

    box(0, 0, W, H, vertical(0, 270, '#04081c', '#101d47', '#1f2d5e'))
    for (let i = 0; i < 42; i++) {
      oval(hash(i * 19 + 5) * W, hash(i * 37 + 9) * 185, 1.3, 1.3, white)
    }
    // Bright glowing crescent moon upper-right!
    oval(298, 52, 26, 26, '#fff8c4', INK, 1.6)
    oval(308, 46, 22, 22, '#08102e')

    // Smoking roadside diner silhouette below with blown-out roof hole + crooked glowing neon DINER sign!
    rrect(36, 152, 134, 42, 4, '#b82538', INK, 2.2)
    box(46, 162, 114, 18, '#ffe98c')
    oval(104, 150, 28, 12, '#140c14', INK, 2)
    // Crooked neon roof sign dangling off right corner of diner
    c.save()
    c.translate(152, 144)
    c.rotate(0.28)
    rrect(-28, -14, 56, 18, 4, '#1a243d', '#ff52a8', 2)
    k.label('DINER', 0, -4.5, 10, '#6cf8ff', 48, k.mono)
    c.restore()
    // Dazed pin chef hanging safely from crooked roof pole!
    line(48, 152, 48, 108, '#dce6f2', 4)
    pin(48, 118, 0.72, { rot: 0.35, mood: 'dizzy', hat: 'toque' })

    // COLOSSAL FLAMING CHEESEBURGER COMET arcing across upper 175px with golden french-fry tail!
    const bu = ease(sat(dt * 1.45))
    const bx = mix(106, 244, bu)
    const by = mix(132, 78, bu) - sin(bu * PI) * 28
    // Glittering golden french-fry comet trail!
    for (let f = 1; f <= 8; f++) {
      const fu = sat(bu - f * 0.065)
      const fx = mix(106, 244, fu) + sin(f * 7) * 9
      const fy = mix(132, 78, fu) - sin(fu * PI) * 28 + cos(f * 5) * 8
      c.save()
      c.translate(fx, fy)
      c.rotate(f * 0.8 + dt * 5)
      rrect(-8, -2.5, 16, 5, 1.5, '#ffe047', '#b56e0c', 1.2)
      c.restore()
    }

    // Giant flaming burger hero in upper-right center!
    c.save()
    c.translate(bx, by)
    c.rotate(-0.22 + sin(dt * 8) * 0.08)
    oval(-12, 8, 52, 34, radial(-12, 8, 52, '#fff5a6', '#ff7b1c88', '#ff2a0000'))
    rrect(-32, 8, 64, 12, 5, '#e09d3e', INK, 2)
    rrect(-36, -4, 72, 14, 5, '#6e2e16', INK, 2)
    poly(
      [
        [-34, -5],
        [34, -5],
        [8, 9],
        [-18, 6],
      ],
      '#ffe03d',
      INK,
      1.5,
    )
    c.beginPath()
    c.arc(0, -5, 34, PI, 0)
    c.closePath()
    k.paint('#f2b64e', INK, 2.2)
    for (const [sx2, sy2] of [
      [-14, -20],
      [0, -24],
      [14, -19],
    ]) {
      oval(sx2, sy2, 3, 1.8, '#fff8d4')
    }
    c.restore()

    if (dt < 0.2) {
      const f = 1 - dt / 0.2
      burst(104, 146, 30 + (1 - f) * 95, dt * 4, '#ff6814', '#fff9c4')
      ring(104, 146, 20 + (1 - f) * 120, 14 + (1 - f) * 80, '#ffe052', 4, f)
    }
    c.restore()
  }
}

// ============================================================================
// 11: DRIVE THRU (cleanExit / glass) — Flaming hot-rod ball smashes straight through diner wall!
// ============================================================================
function sceneDriveThru(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, burst, ring, ball, pin } = k
  const smash = 0.44
  const [sx, sy] = shake(t, smash, 0.18, 8)

  c.save()
  c.translate(sx, sy)

  // Bright fast-food restaurant facade & drive-thru lane
  box(0, 0, W, 174, vertical(0, 174, '#f5d47a', '#e89d38'))
  // Red-and-white striped fast-food awning along top (clear of top-left stamp!)
  for (let x = 110; x < W; x += 28) {
    box(x, 0, 14, 24, RED)
    box(x + 14, 0, 14, 24, white)
  }
  box(0, 170, W, 102, vertical(170, 270, '#363b47', '#1a1e26'))

  // Drive-thru pickup window frame left-center
  rrect(46, 62, 108, 96, 6, '#1c2a3d', '#dce6f2', 4)
  if (t < smash) {
    // Glass reflection before smash
    line(60, 74, 92, 144, 'rgba(180,240,255,.35)', 8)
  }

  // Sleepy cashier pin leaning at pickup window calmly holding a little brown paper burger bag!
  pin(92, 128, 1.0, {
    mood: t >= smash ? 'blink' : 'happy',
    hat: 'cap',
    charred: t >= smash + 0.08,
  })
  // Little brown paper takeout bag still calmly held out!
  rrect(116, 118, 24, 30, 3, '#c78c48', INK, 1.8)
  poly(
    [
      [116, 118],
      [122, 112],
      [128, 118],
      [134, 112],
      [140, 118],
    ],
    '#c78c48',
    INK,
    1.5,
  )

  if (t < smash) {
    // Act 1: Menu board on right + roaring flaming bowling-ball hot-rod tearing in from right!
    rrect(198, 56, 134, 98, 6, '#1b2436', gold, 3)
    label('DRIVE THRU', 265, 76, 13, '#ffe45e', 118, mono)
    box(214, 94, 102, 8, '#ff5268')
    box(214, 110, 82, 8, '#5cf6ff')
    box(214, 126, 94, 8, '#ffe45e')

    if (t > 0.22) {
      const bu = sat((t - 0.22) / (smash - 0.22))
      const bx = mix(385, 256, bu * bu)
      ball(bx, 114, 34, { colors: ['#fff7b8', '#ff6a1c', '#a81414', '#2b0506'], face: 'grin', flame: true })
    }
  } else {
    // Act 2-3: Giant jagged BALL-SHAPED HOLE smashed cleanly through both walls into distant starry highway!
    const dt = sat((t - smash) / 0.56)
    const hx = 248
    const hy = 112

    // Starry distant night highway seen straight through the smashed wall hole!
    poly(
      [
        [hx - 64, hy - 34],
        [hx - 22, hy - 58],
        [hx + 34, hy - 52],
        [hx + 68, hy - 14],
        [hx + 54, hy + 46],
        [hx - 12, hy + 56],
        [hx - 66, hy + 26],
      ],
      '#0b132b',
      INK,
      3.5,
    )
    // Vanishing highway with bright yellow center-line dashes & tiny receding tail-lights!
    poly(
      [
        [hx - 48, hy + 46],
        [hx - 8, hy + 6],
        [hx + 12, hy + 6],
        [hx + 46, hy + 46],
      ],
      '#242b3d',
    )
    line(hx + 2, hy + 44, hx + 2, hy + 34, '#ffe047', 3.5)
    line(hx + 2, hy + 28, hx + 2, hy + 20, '#ffe047', 2.5)
    line(hx + 2, hy + 15, hx + 2, hy + 10, '#ffe047', 1.8)
    // Crooked glowing OPEN sign next to pickup window
    c.save()
    c.translate(158, 66)
    c.rotate(0.24)
    rrect(-20, -9, 40, 18, 3, '#101829', '#52ff9a', 1.6)
    label('OPEN', 0, 0.5, 9.5, '#7dffb3', 34, mono)
    c.restore()
    const fade = ease(sat(dt * 1.8))
    const dotS = mix(18, 3, fade)
    const dotY = mix(hy + 22, hy + 4, fade)
    oval(hx + 2, dotY, dotS, dotS, '#ff681c')
    oval(hx - dotS * 0.7, dotY, max(2, dotS * 0.3), max(2, dotS * 0.3), '#ff2638')
    oval(hx + dotS * 0.7, dotY, max(2, dotS * 0.3), max(2, dotS * 0.3), '#ff2638')

    // Flying shattered glass shards & french fries!
    for (let i = 0; i < 12; i++) {
      const a = hash(i * 23 + 3) * PI * 2
      const dist = 26 + dt * (58 + hash(i * 41) * 76)
      const gx = hx + cos(a) * dist
      const gy = hy + sin(a) * dist * 0.72 + dt * dt * 28
      c.save()
      c.translate(gx, gy)
      c.rotate(dt * (i % 2 ? 9 : -8) + i)
      poly(
        [
          [-7, -4],
          [8, -5],
          [6, 6],
        ],
        i % 3 === 0 ? '#ffe047' : '#a8f2ff',
        INK,
        1.2,
      )
      c.restore()
    }

    if (dt < 0.2) {
      const f = 1 - dt / 0.2
      burst(hx, hy, 32 + (1 - f) * 90, dt * 4, '#6cf2ff', '#ffffff')
      ring(hx, hy, 24 + (1 - f) * 115, 20 + (1 - f) * 85, '#c2f8ff', 4, f)
    }
  }
  c.restore()
}

// ============================================================================
// 12: SCARECROW (miss / pop) — Ball misses burlap scarecrow & slams into pumpkin; crows laugh!
// ============================================================================
function sceneScarecrow(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, vertical, burst, ball, pin } = k
  const miss = 0.44
  const [sx, sy] = shake(t, miss, 0.14, 6)

  c.save()
  c.translate(sx, sy)

  // Spooky autumn harvest twilight & huge glowing harvest moon!
  box(0, 0, W, 170, vertical(0, 170, '#170f38', '#542663', '#e07a38'))
  oval(248, 66, 38, 38, '#fff2b0', '#ffbe55', 2)
  // Rolling autumn cornfield ground
  box(0, 164, W, 108, vertical(164, 270, '#8c5a1f', '#4f3010'))

  // Wooden scarecrow cross-post center-left
  const cx = 148
  box(cx - 5, 76, 10, 98, '#5e3616')
  box(cx - 54, 104, 108, 9, '#5e3616')
  // Straw tufts poking out of sleeves
  for (const s of [-1, 1]) {
    for (let st = -1; st <= 1; st++) line(cx + s * 52, 108, cx + s * 66, 104 + st * 6, '#f5d04c', 2.4)
  }

  // Smug burlap bowling-pin Scarecrow nailed to post!
  pin(cx, 118, 1.15, {
    burlap: true,
    hat: 'straw',
    mood: t >= miss ? 'smug' : 'happy',
  })

  // Two glossy black crows perched on the scarecrow's cross-arms!
  const laugh = t >= miss + 0.08
  for (const [bx, dir] of [
    [cx - 40, 1],
    [cx + 42, -1],
  ] as const) {
    const hop = laugh ? abs(sin(t * 26 + dir)) * 8 : 0
    oval(bx, 96 - hop, 11, 8, '#141724', INK, 1.6)
    oval(bx + dir * 8, 88 - hop, 6.5, 6.5, '#141724', INK, 1.5)
    // Open laughing yellow beak!
    poly(
      [
        [bx + dir * 13, 86 - hop],
        [bx + dir * 22, 84 - hop - (laugh ? 3 : 0)],
        [bx + dir * 13, 91 - hop],
      ],
      gold,
      INK,
      1.2,
    )
    if (laugh) {
      poly(
        [
          [bx + dir * 13, 90 - hop],
          [bx + dir * 21, 94 - hop],
          [bx + dir * 13, 93 - hop],
        ],
        gold,
        INK,
        1.2,
      )
    }
    oval(bx + dir * 9, 86 - hop, 1.8, 1.8, white)
  }

  // Giant orange pumpkin on right (x=276, y=148)
  const px = 276
  const py = 148
  if (t < miss) {
    // Intact pumpkin + speeding bowling ball whistling clean PAST the scarecrow!
    oval(px, py, 30, 24, '#f27818', INK, 2.2)
    oval(px, py, 16, 24, '#ff8e2b', INK, 1.6)
    box(px - 4, py - 30, 8, 10, '#387d2e')

    const bu = sat(t / miss)
    const bx = mix(-24, px - 12, bu)
    const by = mix(148, py - 2, bu) - sin(bu * PI) * 28
    ball(bx, by, 19, { colors: ['#95f5ff', '#2688e0', '#11337a', '#071436'], face: 'angry', spin: t * 26 })
  } else {
    // Act 2-3: Bowling ball stuck face-first inside the smashed pumpkin with orange guts flying!
    const dt = sat((t - miss) / 0.56)
    // Smashed pumpkin shell wedged right around the humiliated bowling ball!
    ball(px, py - 6, 24, { colors: ['#95f5ff', '#2688e0', '#11337a', '#071436'], face: 'shock' })
    // Jagged orange pumpkin crown stuck on top of ball like a hat!
    poly(
      [
        [px - 28, py - 14],
        [px - 18, py - 36],
        [px + 18, py - 36],
        [px + 28, py - 14],
        [px + 12, py - 20],
        [px, py - 12],
        [px - 14, py - 20],
      ],
      '#f27818',
      INK,
      2,
    )
    box(px - 4, py - 44, 8, 10, '#387d2e')
    // Pumpkin splatter chunks flying
    if (dt < 0.35) {
      const u = dt / 0.35
      for (let i = 0; i < 6; i++) {
        const a = -PI * 0.9 + (i / 5) * PI * 0.8
        oval(px + cos(a) * (18 + u * 54), py - 12 + sin(a) * (18 + u * 44) + u * u * 26, 6, 5, '#ff9824', INK, 1.2)
      }
    }
    if (dt < 0.18) {
      burst(px, py - 8, 22 + (dt / 0.18) * 52, dt * 5, '#ff9824', '#fff5b0')
    }
  }
  c.restore()
}

// ============================================================================
// 13: CHECK PLEASE (safe / cash) — Pin sees $9999 diner check & dashes cleanly out window!
// ============================================================================
function sceneCheckPlease(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, burst, ball, pin } = k
  const dash = 0.44

  // Cozy 1950s retro diner interior + full-bleed retro floor below y=170!
  box(0, 0, W, 174, vertical(0, 174, '#f5d9a8', '#e3b278'))
  box(0, 170, W, 102, vertical(170, 270, '#5e2329', '#2b0f14'))
  // Big open diner picture window on right (sunset outside!)
  rrect(176, 22, 168, 102, 6, vertical(22, 124, '#243c8c', '#d96259', '#ffcf6b'), '#ffffff', 4)

  // Red vinyl diner booth + table
  rrect(18, 96, 54, 84, 8, RED, INK, 2.2)
  rrect(58, 148, 152, 26, 5, '#fffaf0', INK, 2.2)
  oval(104, 148, 26, 6, '#dce6f2', INK, 1.6)

  // Sinister bowling-ball waiter standing right of table (cleanly below escaping pin in window!)
  const mad = t >= dash + 0.08
  ball(242, 146, 25, {
    colors: ['#dce8f5', '#4c5d7a', '#1b2233', '#090d14'],
    face: mad ? 'furious' : 'grin',
    hat: 'waiter',
  })

  if (t < dash) {
    // Act 1: Pin sits comfortably, then eyes bug out at the check!
    const shock = t > 0.24
    pin(96, 122, 1.02, { mood: shock ? 'panic' : 'happy', arm: shock ? t * 34 : 0 })
    // Check paper unfolding across table
    const unfurl = ramp(t, 0.16, 0.24)
    if (unfurl > 0.02) {
      rrect(136, 118 - unfurl * 24, 58, 22 + unfurl * 24, 3, white, INK, 1.8)
      label('$9999', 165, 130 - unfurl * 12, 13, RED, 50, mono)
    }
  } else {
    // Act 2-3: Pin-shaped dust cloud in the empty booth + endless zigzag $9999 receipt + pin sprinting away outside window!
    const dt = sat((t - dash) / 0.56)

    // Pin-shaped cartoon dust puff hovering in the empty red booth!
    if (dt < 0.72) {
      const puffA = 1 - dt / 0.72
      c.save()
      c.globalAlpha = puffA * 0.85
      oval(96, 128, 22, 26, '#fff8eb', '#c7baa3', 1.6)
      oval(96, 98, 12, 12, '#fff8eb', '#c7baa3', 1.6)
      c.restore()
    }

    // Endless accordion $9999 receipt billowing across table in front of furious waiter!
    poly(
      [
        [124, 148],
        [144, 102],
        [168, 142],
        [194, 96],
        [218, 140],
        [204, 152],
        [180, 114],
        [156, 154],
      ],
      white,
      INK,
      1.8,
    )
    rrect(132, 86, 74, 28, 4, white, RED, 2)
    label('$9999', 169, 100, 16, RED, 64, mono)

    // Escaping pin sprinting happily across the sunset outside the open window (cleanly above waiter!)
    const run = ease(sat(dt * 1.45))
    const ex = mix(202, 322, run)
    const ey = 84 - abs(sin(t * 28)) * 7
    pin(ex, ey, 0.72, { mood: 'smug', leg: t * 38, arm: t * 28, rot: 0.16 })
    line(ex - 26, ey - 8, ex - 44, ey - 8, white, 2)
    line(ex - 22, ey + 6, ex - 38, ey + 6, white, 2)

    if (dt < 0.18) {
      burst(104, 124, 24 + (dt / 0.18) * 52, dt * 4, '#ffe45e', '#ffffff')
    }
  }
}

// ============================================================================
// 14: MEAT GRINDER (out / saw) — Cannibal butcher pin cranks victim into striped sausage coil!
// ============================================================================
function sceneMeatGrinder(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, burst, checker, pin } = k
  const grind = 0.44
  const [sx, sy] = shake(t, grind, 0.16, 6)

  c.save()
  c.translate(sx, sy)

  // Retro white-and-crimson tiled butcher shop wall + hanging sausage garland
  checker(0, 0, W, 168, 22, '#f7f3eb', '#e8dfd1')
  // Hanging sausage links in upper right background (safe of top-left stamp)
  for (let i = 0; i < 4; i++) {
    oval(216 + i * 32, 22 + sin(i) * 4, 14, 6, '#c94a38', INK, 1.6)
  }
  box(0, 162, W, 110, vertical(162, 270, '#b8824d', '#754b26'))

  // Giant gleaming cast-iron hand-crank Meat Grinder center!
  const gx = 172
  const gy = 132
  const vib = t >= grind && t < 0.6 ? sin(t * 95) * 4 : 0

  // Evil cannibal pin-butcher on left gleefully cranking the grinder handle!
  pin(74, 124, 1.12, { mood: 'evil', apron: true, hat: 'toque', arm: t * 26 })
  // Spinning crank arm attached to grinder
  const crankA = t * (t >= grind && t < 0.6 ? 38 : 12)
  line(124, gy, 124 + cos(crankA) * 24, gy + sin(crankA) * 24, '#363f4d', 5)
  oval(124 + cos(crankA) * 24, gy + sin(crankA) * 24, 6, 6, '#a85a24', INK, 1.6)

  // Victim pin sliding headfirst into top funnel 0..0.44!
  if (t < grind) {
    const drop = ramp(t, 0.08, grind - 0.08)
    pin(gx, mix(46, 108, drop * drop), mix(0.95, 0.72, drop), {
      rot: sin(t * 28) * 0.25,
      mood: 'panic',
      arm: t * 40,
      leg: t * 36,
    })
  }

  // Grinder cast-iron body & top hopper funnel
  c.save()
  c.translate(gx + vib, gy)
  // Funnel hopper
  poly(
    [
      [-34, -46],
      [34, -46],
      [18, -16],
      [-18, -16],
    ],
    vertical(-46, -16, '#dce6f2', '#8796ab'),
    INK,
    2.4,
  )
  // Heavy cast-iron barrel & clamp base
  rrect(-38, -18, 84, 38, 8, vertical(-18, 20, '#b8c6d9', '#5a687d', '#2b3342'), INK, 2.5)
  rrect(-14, 18, 28, 24, 3, '#465266', INK, 2)
  // Front extrusion nozzle ring
  rrect(44, -14, 12, 30, 3, '#dce6f2', INK, 2)
  c.restore()

  // Act 2-3: Tidy glossy coil of pink sausage links pops out — WITH THE PIN'S RED NECK STRIPES & GRUMPY EYES!
  if (t >= grind) {
    const dt = sat((t - grind) / 0.56)
    const ext = ease(dt * 3)
    // Silver tray catching the sausage coil on right (y=102..166, crisp in upper 175px!)
    oval(278, 162, 56, 12, '#dce6f2', INK, 2)

    // Coil of linked pink sausages with a BIG chunky hero pin-sausage on top!
    const links: readonly [number, number, number, number][] = [
      [248, 138, 0.2, 1],
      [278, 148, -0.15, 1],
      [304, 142, 0.22, 1],
      [282, 114, -0.04, 1.32],
    ]
    const count = min(links.length, Math.ceil(ext * links.length))
    for (let i = 0; i < count; i++) {
      const [lx, ly, lr, sc] = links[i]
      c.save()
      c.translate(lx, ly)
      c.rotate(lr)
      c.scale(sc, sc)
      rrect(-19, -10, 38, 20, 10, vertical(-10, 10, '#ff9aa8', '#e0586c', '#9e2a3b'), INK, 2)
      // Top hero sausage link has the bowling pin's twin stripes + grumpy deadpan eyes!
      if (i === links.length - 1) {
        box(-12, -10, 3.8, 20, '#fff7e8')
        box(-6.5, -10, 3.8, 20, '#fff7e8')
        oval(4, -3, 3.8, 3.8, white, INK, 1.3)
        oval(12.5, -3, 3.8, 3.8, white, INK, 1.3)
        oval(4, -3, 1.4, 1.4, INK)
        oval(12.5, -3, 1.4, 1.4, INK)
        line(3.5, 4.5, 13, 4.5, INK, 1.8)
      }
      c.restore()
    }

    if (dt < 0.2) {
      burst(gx + 54, gy, 20 + (dt / 0.2) * 48, dt * 6, '#ff8599', '#fff5f7')
    }
  }
  c.restore()
}

const SCENES = [
  sceneWellDone,
  sceneDeepFried,
  sceneChopped,
  sceneOrderUp,
  sceneBaledOut,
  sceneSpoiled,
  sceneSmashBurger,
  sceneRaw,
  sceneSlopped,
  sceneRoasted,
  sceneSkyBurger,
  sceneDriveThru,
  sceneScarecrow,
  sceneCheckPlease,
  sceneMeatGrinder,
] as const

export function renderDiner(c: CanvasRenderingContext2D, index: number, t: number): void {
  const len = SCENES.length
  const i = ((Math.trunc(index) % len) + len) % len
  const u = sat(Number.isFinite(t) ? t : 0)
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  // Always paint full-bleed opaque backing before any camera shake offset
  c.fillStyle = INK
  c.fillRect(0, 0, W, H)
  const kit = makeKit(c)
  SCENES[i](c, kit, u)
  c.restore()
}
