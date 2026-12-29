import { broadcastArt, ease, mix, sat, white, gold } from './broadcastArt'

export type JungleCue =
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

export type JungleSound =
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

export const jungle = [
  { title: 'DEATH ROLL', cue: 'death', sound: 'splash' },
  { title: 'DUNG BALL', cue: 'foul', sound: 'bounce' },
  { title: 'ZOO BREAK', cue: 'clear', sound: 'crash' },
  { title: 'MASCOT RAGE', cue: 'fielderDown', sound: 'crash' },
  { title: 'SWALLOWED', cue: 'out', sound: 'pop' },
  { title: 'SHOCK VALUE', cue: 'split', sound: 'zap' },
  { title: 'STAMPEDE!', cue: 'clear', sound: 'boom' },
  { title: 'SHARK WEEK', cue: 'dive', sound: 'splash' },
  { title: 'SQUEEZED', cue: 'out', sound: 'pop' },
  { title: 'SWARMED!', cue: 'whiff', sound: 'zap' },
  { title: 'APEX FLOP', cue: 'miss', sound: 'bounce' },
  { title: 'PIRANHA!', cue: 'homer', sound: 'splash' },
  { title: 'EAGLE DROP', cue: 'cleanExit', sound: 'whoosh' },
  { title: 'HIPPO TANK', cue: 'safe', sound: 'splash' },
  { title: 'MANTIS CUT', cue: 'turkey', sound: 'saw' },
] as const satisfies readonly { title: string; cue: JungleCue; sound: JungleSound }[]

const { sin, cos, abs, min, max, PI } = Math
const W = 360
const H = 270
const INK = '#0a0e14'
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
  return [sin(t * 215) * k, cos(t * 181) * k]
}

type PinMood = 'happy' | 'panic' | 'smug' | 'ko' | 'dizzy' | 'furious' | 'choke' | 'blink'
type PinHat = 'none' | 'pith' | 'ranger' | 'shades' | 'duck'

type BallOpts = {
  colors?: [string, string, string, string]
  spin?: number
  face?: 'holes' | 'grin' | 'angry' | 'smug' | 'shock' | 'ko' | 'lion' | 'muddy'
  flame?: boolean
  mane?: boolean
}

type PinOpts = {
  rot?: number
  mood?: PinMood
  hat?: PinHat
  arm?: number
  leg?: number
  xray?: boolean
  purple?: boolean
  swollen?: boolean
  frizzy?: boolean
  jersey?: boolean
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

  function ring(x: number, y: number, rx: number, ry: number, col: string, lw = 3, alpha = 1) {
    if (rx <= 0.5 || alpha <= 0.01) return
    c.save()
    c.globalAlpha = sat(alpha)
    oval(x, y, rx, ry, null, col, lw)
    c.restore()
  }

  function splashPlume(x: number, y: number, u: number, col = '#e8fbff', ringCol = '#8ee8ff') {
    if (u <= 0 || u >= 1) return
    const a = 1 - u
    ring(x, y + 6, 16 + u * 88, 6 + u * 26, ringCol, 3.5, a)
    ring(x, y + 6, 8 + u * 54, 4 + u * 16, col, 2.5, a * 0.85)
    for (let i = 0; i < 9; i++) {
      const ang = -PI * 0.92 + (i / 8) * PI * 0.84
      const spd = 48 + (i % 3) * 24
      const dx = x + cos(ang) * u * spd
      const dy = y + sin(ang) * u * spd * 1.15 + u * u * 44
      oval(dx, dy, max(2, 6.5 * a), max(2, 5.5 * a), col, INK, 1.1)
    }
  }

  function dustBillow(x: number, y: number, u: number, col = '#d9b07c') {
    if (u <= 0 || u >= 1) return
    const a = (1 - u) * 0.85
    c.save()
    c.globalAlpha = a
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * PI * 2 + u * 1.5
      const r = 10 + u * 42
      oval(x + cos(ang) * r, y + sin(ang) * r * 0.55 - u * 14, 14 + u * 10, 10 + u * 8, col, '#7d5630', 1.4)
    }
    c.restore()
  }

  function pithHat(x: number, y: number, s = 1, rot = 0) {
    c.save()
    c.translate(x, y)
    c.rotate(rot)
    c.scale(s, s)
    oval(0, 0, 16, 4.5, '#d9c48c', INK, 1.6)
    c.beginPath()
    c.arc(0, -1, 11, PI, 0)
    c.closePath()
    paint('#e8d6a2', INK, 1.6)
    box(-11, -3, 22, 3, '#8c6230')
    c.restore()
  }

  function duckHead(x: number, y: number, s = 1, angry = false) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    // Oversized fuzzy yellow plush duck mascot head!
    oval(0, -2, 22, 20, radial(-6, -8, 28, '#fff799', '#ffd426', '#c9880c'), INK, 2.2)
    // Fluffy tuft on top
    poly(
      [
        [-5, -21],
        [0, -30],
        [4, -22],
        [9, -28],
        [7, -19],
      ],
      '#ffd426',
      INK,
      1.6,
    )
    // Giant goofy mascot eyes
    for (const sx of [-7.5, 7.5]) {
      oval(sx, -7, 6.2, 7, white, INK, 1.6)
      oval(sx + (sx > 0 ? -1 : 1), -6, 2.8, 3.2, angry ? RED : INK)
      if (angry) line(sx * 1.9, -15, sx * 0.3, -10, INK, 2.8)
    }
    // Big goofy orange duck bill
    oval(0, 6, 15, 7.5, '#ff7b1c', INK, 2)
    line(-11, 6, 11, 6, INK, 1.6)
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
        const fr = r * (1.65 - i * 0.25)
        oval(-r * 0.35, 0, fr * 1.35, fr * 0.85, radial(-r * 0.2, 0, fr * 1.3, '#fff9b0', '#ff8c1a99', '#ff2a0000'))
      }
    }

    // Majestic shaggy lion mane behind ball if lion!
    if (opts?.mane) {
      c.beginPath()
      const spikes = 16
      for (let i = 0; i < spikes * 2; i++) {
        const mr = i % 2 === 0 ? r * 1.44 : r * 1.1
        const a = (i * PI) / spikes
        if (i === 0) c.moveTo(cos(a) * mr, sin(a) * mr)
        else c.lineTo(cos(a) * mr, sin(a) * mr)
      }
      c.closePath()
      paint('#8c3e12', INK, 2.2)
    }

    oval(0, 0, r, r, radial(-r * 0.34, -r * 0.36, r * 1.35, ...cols), INK, max(1.8, r * 0.08))
    c.save()
    c.globalAlpha = face === 'muddy' ? 0.25 : 0.65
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
    } else if (face === 'ko') {
      for (const s of [-1, 1]) {
        const ex = s * r * 0.3
        line(ex - r * 0.14, -r * 0.24, ex + r * 0.14, 0, INK, max(2.2, r * 0.1))
        line(ex + r * 0.14, -r * 0.24, ex - r * 0.14, 0, INK, max(2.2, r * 0.1))
      }
      oval(0, r * 0.26, r * 0.22, r * 0.14, '#240810', INK, 1.5)
    } else if (face === 'lion') {
      for (const s of [-1, 1]) {
        oval(s * r * 0.3, -r * 0.16, r * 0.18, r * 0.16, '#fff8a6', INK, 1.6)
        oval(s * r * 0.28, -r * 0.16, r * 0.07, r * 0.1, INK)
        line(s * r * 0.5, -r * 0.35, s * r * 0.1, -r * 0.22, INK, 2.5)
      }
      poly(
        [
          [-r * 0.16, r * 0.04],
          [r * 0.16, r * 0.04],
          [0, r * 0.22],
        ],
        '#4a1e0e',
        INK,
        1.4,
      )
      oval(-r * 0.14, r * 0.26, r * 0.14, r * 0.12, '#ffe8b0', INK, 1.3)
      oval(r * 0.14, r * 0.26, r * 0.14, r * 0.12, '#ffe8b0', INK, 1.3)
    } else {
      for (const s of [-1, 1]) {
        oval(s * r * 0.28, -r * 0.14, r * 0.18, r * 0.2, white, INK, 1.5)
        oval(s * r * 0.26, -r * 0.12, r * 0.08, r * 0.09, INK)
        if (face === 'angry' || face === 'grin') {
          line(s * r * 0.5, -r * 0.36, s * r * 0.08, -r * 0.2, INK, max(2.2, r * 0.11))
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
      } else if (face === 'shock' || face === 'muddy') {
        oval(0, r * 0.24, r * 0.2, r * 0.24, '#1a060e', INK, 1.5)
      } else {
        c.beginPath()
        c.arc(r * 0.06, r * 0.14, r * 0.24, 0.15, PI * 0.75)
        paint(null, INK, max(2, r * 0.09))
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
        oval(s * 7 + sw + 2, 34, 5.5, 2.8, opts?.jersey ? '#ff7b1c' : '#283654', INK, 1.2)
      }
    }

    if (arm !== 0 || mood === 'panic' || mood === 'smug' || mood === 'furious') {
      const aL = sin(arm) * 10
      const aR = cos(arm) * 10
      line(-10, 2, -22, mood === 'panic' ? -14 + aL * 0.45 : -2 + aL * 0.5, INK, 3)
      line(10, 2, 22, mood === 'panic' ? -14 - aL * 0.45 : -2 + aR * 0.5, INK, 3)
    }

    if (opts?.frizzy) {
      // Wild electrocuted zigzag hair spikes!
      for (let i = -3; i <= 3; i++) {
        const a = -PI * 0.5 + i * 0.34
        line(cos(a) * 8, -22 + sin(a) * 8, cos(a) * 20, -22 + sin(a) * 20, INK, 2.2)
      }
    }

    if (opts?.xray) {
      pinBodyPath()
      paint('#0c1220', '#9ef6ff', 2)
      oval(0, -21, 7, 7, '#e8fbff')
      oval(-2.5, -21.5, 1.8, 2, '#0c1220')
      oval(2.5, -21.5, 1.8, 2, '#0c1220')
      line(0, -13, 0, 20, '#e8fbff', 3)
      for (let r = 0; r < 4; r++) line(-8, -4 + r * 6, 8, -4 + r * 6, '#e8fbff', 2.2)
    } else {
      const g = c.createLinearGradient(-15, 0, 15, 0)
      if (opts?.purple) {
        g.addColorStop(0, '#782699')
        g.addColorStop(0.35, '#d46bff')
        g.addColorStop(1, '#4b1169')
      } else if (opts?.swollen) {
        g.addColorStop(0, '#d97882')
        g.addColorStop(0.35, '#ffcfd4')
        g.addColorStop(1, '#a84452')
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
      box(-14, -13.5, 28, 3.3, RED)
      box(-14, -8.4, 28, 3.3, RED)
      if (opts?.jersey) {
        box(-16, -2, 32, 26, '#1f6bd6')
        box(-16, 4, 32, 5, '#ffd426')
        label('JR', 0, 14, 11, white, 24)
      }
      oval(-4.8, 3, 2.3, 20, 'rgba(255,255,255,.4)')
      c.restore()

      pinBodyPath()
      paint(null, INK, 1.8)

      // Swollen cartoon bee-sting bumps!
      if (opts?.swollen) {
        for (const [bx, by, br] of [
          [-13, -18, 5],
          [13, -14, 5.5],
          [-12, 8, 6],
          [14, 4, 5.5],
          [0, -31, 5],
        ]) {
          oval(bx, by, br, br, '#ff596c', INK, 1.4)
        }
      }
    }

    if (!opts?.xray && opts?.hat !== 'duck') {
      if (mood === 'ko') {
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
      } else if (mood === 'choke') {
        for (const sx of [-4, 4]) {
          oval(sx, -21.5, 4.2, 4.2, white, INK, 1.5)
          oval(sx, -21.5, 1.4, 1.4, INK)
        }
        oval(0, -14, 4, 2.5, '#ff6b81', INK, 1.3)
      } else if (mood === 'furious') {
        for (const sx of [-3.6, 3.6]) {
          oval(sx, -21.2, 2.8, 2.8, '#fff7a8', INK, 1.3)
          oval(sx, -21.2, 1.2, 1.2, RED)
          line(sx * 1.9, -25.5, sx * 0.4, -22.5, INK, 2)
        }
        rrect(-4.5, -17.5, 9, 4.5, 1.5, '#38050d', INK, 1.2)
      } else if (mood === 'blink') {
        for (const sx of [-3.4, 3.4]) line(sx - 2.3, -21.5, sx + 2.3, -21.5, INK, 1.8)
        line(-2.2, -16, 2.2, -16, INK, 1.5)
      } else {
        const er = mood === 'panic' ? 3.2 : 2.3
        for (const sx of [-3.5, 3.5]) {
          oval(sx, -21.5, er, er * 1.1, white, INK, 1.2)
          oval(sx, -21.2, mood === 'panic' ? 1 : 1.2, mood === 'panic' ? 1 : 1.3, INK)
        }
        if (mood === 'panic') oval(0, -15.2, 3.2, 4.2, '#420914', INK, 1.2)
        else if (mood === 'smug') {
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

    if (opts?.hat === 'pith') {
      pithHat(0, -28, 0.88)
    } else if (opts?.hat === 'ranger') {
      oval(0, -28, 15, 3.8, '#546e3a', INK, 1.5)
      poly(
        [
          [-8, -28],
          [-5, -39],
          [0, -36],
          [5, -39],
          [8, -28],
        ],
        '#698749',
        INK,
        1.5,
      )
    } else if (opts?.hat === 'shades') {
      rrect(-8, -24, 7, 4.8, 1.5, '#0c1020', gold, 1.2)
      rrect(1, -24, 7, 4.8, 1.5, '#0c1020', gold, 1.2)
      line(-1, -22, 1, -22, gold, 1.4)
    } else if (opts?.hat === 'duck') {
      duckHead(0, -22, 0.72, mood === 'furious')
    }

    c.restore()
  }

  return { ...art, poly, rrect, ring, splashPlume, dustBillow, pithHat, duckHead, ball, pin }
}

type Kit = ReturnType<typeof makeKit>

// ============================================================================
// 0: DEATH ROLL (death / splash) — Overhead bayou croc snatches safari-hat pin
// ============================================================================
function sceneDeathRoll(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, ring, splashPlume, pithHat, pin } = k
  const chomp = 0.44
  const [sx, sy] = shake(t, chomp, 0.16, 7)

  c.save()
  c.translate(sx, sy)

  // Deep overhead murky emerald swamp water
  box(0, 0, W, H, vertical(0, 270, '#0a3326', '#104a36', '#07241a'))
  // Floating lily pads around edges
  for (const [lx, ly, r] of [
    [44, 62, 22],
    [312, 48, 26],
    [320, 178, 20],
    [46, 198, 24],
  ]) {
    oval(lx, ly, r, r * 0.85, '#297a44', INK, 1.8)
    poly(
      [
        [lx, ly],
        [lx + r, ly - 5],
        [lx + r, ly + 5],
      ],
      '#0c3b2c',
    )
  }

  if (t < chomp) {
    // Act 1: Naive safari pin on small wooden log snapping photos of "two floating logs"!
    const approach = ramp(t, 0.0, chomp)
    // Floating wooden log platform center
    rrect(134, 134, 92, 26, 10, '#6e4526', INK, 2.2)

    // Giant scaly crocodile lurking right beside the log — eyes creeping closer!
    const cx = mix(275, 206, approach)
    const cy = mix(82, 118, approach)
    oval(cx + 34, cy - 12, 54, 16, '#235e34', INK, 2)
    oval(cx, cy, 32, 18, '#2d7540', INK, 2.2)
    // Glowing golden predator crocodile eyes peeking above murky surface!
    for (const ey of [-8, 8]) {
      oval(cx - 10, cy + ey, 7, 5, '#ffe84d', INK, 1.6)
      oval(cx - 12, cy + ey, 2, 4.5, INK)
    }

    // Naive pin holding little camera taking pictures!
    pin(174, 122, 1.02, { mood: t > 0.34 ? 'panic' : 'happy', hat: 'pith' })
    rrect(186, 112, 16, 12, 2, '#222836', white, 1.4)
    oval(194, 118, 3.5, 3.5, '#7cf2ff')
    if (t > 0.14 && t < 0.22) ring(198, 118, 14, 14, white, 3, 0.85)
  } else if (t < 0.6) {
    // Act 2: Colossal toothy croc jaws SNAP & spin in foaming white death-roll vortex!
    const u = sat((t - chomp) / (0.6 - chomp))
    ring(180, 122, 32 + u * 110, 22 + u * 64, '#d9fff2', 5, 1 - u * 0.5)
    ring(180, 122, 18 + u * 72, 12 + u * 44, '#72ffc8', 3.5, 1 - u * 0.3)
    // Spinning giant dark-green croc silhouette churning the water!
    c.save()
    c.translate(180, 122)
    c.rotate(u * 14)
    oval(0, 0, 74, 24, '#246636', INK, 2.6)
    // White jagged teeth flashing in vortex
    for (let f = -3; f <= 3; f++) {
      poly(
        [
          [f * 10 - 3, -12],
          [f * 10, -22],
          [f * 10 + 3, -12],
        ],
        white,
        INK,
        1.2,
      )
    }
    c.restore()
    splashPlume(180, 118, u, '#e8fff7', '#6effcc')
  } else {
    // Act 3: Deadpan calm swamp! Giant smug croc eyes floating in upper 175px with safari hat & camera on snout!
    const u = sat((t - 0.6) / 0.4)
    const bob = sin(t * 6) * 3
    ring(180, 124, 58 + sin(t * 4) * 14, 22 + sin(t * 4) * 5, 'rgba(140,255,205,.38)', 2.2)
    ring(180, 124, 96 + u * 35, 36 + u * 14, 'rgba(140,255,205,.22)', 1.8)

    // Wide flat scaly croc snout & nostrils floating calmly across upper-center (y=72..154)
    oval(180, 122 + bob, 94, 27, '#266939', INK, 2.6)
    for (const dx of [-62, -34, 34, 62]) oval(180 + dx, 118 + bob, 11, 6, '#1a4a28', INK, 1.5)
    // Prominent crocodile nostrils on snout front
    for (const nx of [166, 194]) oval(nx, 134 + bob, 4.5, 3, '#0a1f12', INK, 1.2)
    // Smug half-lidded golden croc eyes!
    for (const ex of [154, 206]) {
      oval(ex, 98 + bob, 12, 10, '#2c7a42', INK, 2.2)
      oval(ex, 98 + bob, 8.5, 7, '#ffe84d', INK, 1.6)
      oval(ex, 98 + bob, 2.4, 6.2, INK)
      box(ex - 9, 90 + bob, 18, 5, '#2c7a42')
    }
    // Single pristine khaki pith helmet + tiny camera perched serenely on the croc's nose!
    pithHat(180, 112 + bob, 1.25, -0.08)
    rrect(236, 134 - bob, 18, 13, 2, '#222836', '#9ab2cc', 1.5)
    oval(245, 140 - bob, 4, 4, '#7cf2ff')
  }
  c.restore()
}

// ============================================================================
// 1: DUNG BALL (foul / bounce) — Giant horned dung beetle rolls horrified bowling ball off-lane!
// ============================================================================
function sceneDungBall(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, dustBillow, ball } = k
  const shove = 0.44
  const [sx, sy] = shake(t, shove, 0.14, 5)

  c.save()
  c.translate(sx, sy)

  // Blazing macro African desert sky & glowing giant sunset sun!
  box(0, 0, W, 170, vertical(0, 170, '#361038', '#bf3b2e', '#ffba49'))
  oval(274, 78, 42, 42, '#fff099')
  // WILD CAM corner badge cleanly upper-RIGHT (away from top-left!)
  rrect(276, 12, 72, 19, 4, 'rgba(10,14,20,.65)', '#ffba49', 1.5)
  label('MACRO', 312, 22, 10.5, '#ffe899', 62, mono)

  // Curved golden desert sand dune ridge!
  poly(
    [
      [0, 176],
      [90, 148],
      [210, 152],
      [360, 136],
      [360, 270],
      [0, 270],
    ],
    vertical(136, 270, '#e09e42', '#9e5c1b', '#522a0a'),
    INK,
    2.4,
  )

  function dungBeetle(bx: number, by: number, dir: number, sc = 1) {
    c.save()
    c.translate(bx, by)
    c.scale(dir * sc, sc)
    // Six sturdy jointed black beetle legs
    for (let l = -1; l <= 1; l++) {
      const sw = sin(t * 26 + l * 2) * 7
      line(l * 14, 8, l * 20 + sw, 26, INK, 4.5)
      line(l * 20 + sw, 26, l * 24 + sw, 32, INK, 3.5)
    }
    // Glossy iridescent purple-black carapace dome!
    oval(0, 0, 34, 22, vertical(-22, 22, '#7d4ce0', '#2b1459', '#0f0821'), INK, 2.5)
    oval(-10, -8, 12, 6, 'rgba(210,180,255,.45)')
    // Fierce curved rhinoceros beetle horn + glowing yellow eyes!
    poly(
      [
        [24, -4],
        [48, -22],
        [40, 2],
        [28, 8],
      ],
      '#1d0e3d',
      INK,
      2,
    )
    oval(22, -6, 5.5, 5.5, '#ffe84d', INK, 1.4)
    oval(24, -6, 2, 2.4, INK)
    c.restore()
  }

  if (t < shove) {
    // Act 1: Shiny bowling ball rolling smugly right until giant beetle spots it with heart-eyes!
    const u = sat(t / shove)
    const bx = mix(48, 168, u)
    ball(bx, 128, 28, { colors: ['#95f5ff', '#2688e0', '#11337a', '#071436'], face: 'smug', spin: t * 18 })
    dungBeetle(mix(318, 244, u), 124, -1, 1.05)
    // Floating red heart above infatuated dung beetle!
    if (t > 0.16) {
      const hy = 72 - sin(t * 14) * 5
      oval(236, hy, 7, 7, RED)
      oval(248, hy, 7, 7, RED)
      poly(
        [
          [230, hy + 3],
          [254, hy + 3],
          [242, hy + 16],
        ],
        RED,
      )
    }
  } else {
    // Act 2-3: Giant beetle flips in reverse and shoves the horrified mud-caked bowling ball up the sunset dune!
    const dt = sat((t - shove) / 0.56)
    const push = ease(sat(dt * 1.35))
    const bx = mix(172, 244, push)
    const by = mix(126, 114, push)

    // Mud-caked horrified bowling ball getting rolled backwards!
    c.save()
    c.translate(bx, by)
    c.rotate(dt * 10)
    ball(0, 0, 32, { colors: ['#c29c6b', '#754e27', '#3d2511', '#1c0f06'], face: 'muddy' })
    // Globs of mud & tiny twigs stuck onto the ball
    oval(-16, -18, 8, 6, '#593616', INK, 1.4)
    oval(18, 12, 9, 6, '#593616', INK, 1.4)
    c.restore()

    // Wavy green cartoon stink lines rising from the humiliated dung-ball!
    for (let s = 0; s < 3; s++) {
      const su = (t * 2 + s * 0.33) % 1
      line(bx - 16 + s * 16 + sin(su * 10) * 5, by - 36 - su * 32, bx - 16 + s * 16 - sin(su * 10) * 5, by - 48 - su * 32, '#8eff52', 2.4)
    }

    // Giant beetle doing a handstand pushing the ball backward with hind legs firmly planted on it!
    c.save()
    c.translate(bx - 46, by + 12)
    c.rotate(-0.42)
    dungBeetle(0, 0, -1, 1.08)
    c.restore()

    if (dt < 0.25) dustBillow(bx, by + 24, dt / 0.25, '#c98e46')
  }
  c.restore()
}

// ============================================================================
// 2: ZOO BREAK (clear / crash) — Gorilla bends cage bars & locks all 10 zookeeper pins inside!
// ============================================================================
function sceneZooBreak(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, dustBillow, pin } = k
  const snap = 0.44
  const [sx, sy] = shake(t, snap, 0.18, 8)

  c.save()
  c.translate(sx, sy)

  // Sunny retro zoo plaza backdrop
  box(0, 0, W, 174, vertical(0, 174, '#3da1e6', '#9ce0ff', '#fff0c4'))
  box(0, 170, W, 102, vertical(170, 270, '#8d9685', '#4b5247'))

  function gorilla(gx: number, gy: number, sc: number, rangerHat = false) {
    c.save()
    c.translate(gx, gy)
    c.scale(sc, sc)
    // Colossal hunched silverback gorilla silhouette!
    oval(0, 12, 46, 36, '#1f222b', INK, 2.6)
    oval(0, 10, 32, 24, '#383d4d')
    // Huge head + heavy brow ridge + glowing fierce eyes
    oval(0, -24, 24, 22, '#1f222b', INK, 2.4)
    oval(0, -16, 17, 13, '#454854', INK, 1.6)
    for (const ex of [-7, 7]) {
      oval(ex, -24, 4.5, 4, '#ffe84d', INK, 1.3)
      oval(ex, -24, 1.8, 2, INK)
    }
    // Wide nostrils & smug/fierce grin
    oval(-3.5, -18, 2, 1.4, INK)
    oval(3.5, -18, 2, 1.4, INK)
    c.beginPath()
    c.arc(0, -12, 8, 0.1, PI - 0.1)
    k.paint('#26080f', INK, 1.4)
    box(-6, -12, 12, 3, white)
    if (rangerHat) {
      oval(0, -45, 19, 4.5, '#546e3a', INK, 1.6)
      poly(
        [
          [-10, -45],
          [-6, -58],
          [0, -54],
          [6, -58],
          [10, -45],
        ],
        '#698749',
        INK,
        1.6,
      )
    }
    c.restore()
  }

  if (t < snap + 0.15) {
    // Act 1-2: Inside-the-cage POV! Zookeeper pins teasing outside while HUGE gorilla bends steel bars wide open!
    const bend = ramp(t, snap - 0.08, 0.12)
    // Zookeeper pins teasing in background (scattered sky-high once bars snap!)
    const scatter = t >= snap ? sat((t - snap) / 0.15) : 0
    for (let i = 0; i < 5; i++) {
      const px = 64 + i * 58 + (i - 2) * scatter * 65
      const py = 142 - scatter * (80 + (i % 2) * 35)
      pin(px, py, 0.84, { rot: scatter * (i % 2 ? 7 : -7), mood: t > 0.32 ? 'panic' : 'smug', hat: 'ranger', arm: t * 24 })
    }

    // Thick steel cage bars across foreground — center two BEND WIDE OPEN like warm licorice!
    for (let b = 0; b < 7; b++) {
      const bx = 36 + b * 48
      const mid = b === 2 ? -1 : b === 3 ? 1 : 0
      c.beginPath()
      c.moveTo(bx, 0)
      c.quadraticCurveTo(bx + mid * bend * 68, 120, bx, 270)
      c.strokeStyle = INK
      c.lineWidth = 12
      c.stroke()
      c.strokeStyle = '#7c8ca3'
      c.lineWidth = 7
      c.stroke()
    }

    // Colossal gorilla fists gripping the bars at chest level (never looking like ears!)
    gorilla(180, mix(178, 126, bend), mix(1.0, 1.35, bend), false)
    for (const s of [-1, 1]) {
      oval(180 + s * (28 + bend * 52), 146, 17, 14, '#1f222b', INK, 2.2)
    }
    if (t >= snap) dustBillow(180, 140, scatter, '#d6ccb8')
  } else {
    // Act 3: Comedic Reversal! All 10 dazed zookeeper pins jammed INSIDE the cage while smug gorilla eats peanuts outside!
    // Steel zoo cage on left-center (x=32..216, y=38..172)
    rrect(32, 42, 184, 130, 6, '#26303d', INK, 3)
    // 10 dazed pins crammed tightly inside the cage!
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 5; col++) {
        const px = 54 + col * 35
        const py = 104 + row * 40
        pin(px, py, 0.56, { mood: 'dizzy', rot: ((col + row) % 2 ? 0.14 : -0.14) })
      }
    }
    // Front cage bars + giant golden padlock locking the pins inside!
    for (let bx = 50; bx < 210; bx += 26) {
      box(bx - 3, 42, 6, 130, '#8ea0b8')
      line(bx - 3, 42, bx - 3, 172, INK, 1.4)
    }
    rrect(112, 124, 24, 22, 4, gold, INK, 2)
    c.beginPath()
    c.arc(124, 124, 8, PI, 0)
    c.strokeStyle = '#dce6f2'
    c.lineWidth = 3.5
    c.stroke()

    // Smug giant gorilla standing calmly OUTSIDE on right wearing stolen ranger hat & eating peanuts!
    gorilla(284, 126, 1.02, true)
    // Muscular gorilla arm holding the red-and-white striped peanut bag!
    line(266, 134, 250, 146, '#1f222b', 14)
    rrect(236, 132, 26, 32, 3, white, INK, 1.8)
    box(242, 132, 5, 32, RED)
    box(252, 132, 5, 32, RED)
    // Tossing a peanut into mouth!
    const nutU = (t * 2.4) % 1
    oval(mix(254, 282, nutU), mix(128, 108, nutU) - sin(nutU * PI) * 26, 4.5, 3, '#e8b668', INK, 1.2)
  }
  c.restore()
}

// ============================================================================
// 3: MASCOT RAGE (fielderDown / crash) — Fuzzy Junior-League Duck-Pin Mascot snaps & levels taunting ball!
// ============================================================================
function sceneMascotRage(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, dustBillow, duckHead, ball, pin } = k
  const slam = 0.47
  const [sx, sy] = shake(t, slam, 0.16, 8)

  c.save()
  c.translate(sx, sy)

  // Low-angle stadium outfield & blue night ballpark sky!
  box(0, 0, W, 152, vertical(0, 152, '#0d1f47', '#244b8f', '#5287c7'))
  // Outfield stadium wall with yellow home-run stripe
  box(0, 114, W, 40, '#143d26')
  box(0, 114, W, 6, gold)
  // Bright emerald infield turf
  box(0, 150, W, 122, vertical(150, 270, '#2bb85a', '#16753a', '#0c4523'))

  if (t < slam) {
    // Act 1: Smug bowling ball poking cute fuzzy Junior Duck-Pin Mascot — duck eyes flash crimson fury!
    const snap = t > 0.26
    const lunge = ramp(t, 0.28, slam - 0.28)
    // Taunting opposing bowling ball on right
    ball(256, 134, 30, { colors: ['#ffb8c4', '#e02f4b', '#850e22', '#2b040c'], face: snap ? 'shock' : 'grin' })

    // Fuzzy Junior-League Duck-Pin Mascot on left charging into a flying dropkick!
    const mx = mix(106, 224, lunge * lunge)
    const my = mix(132, 120, lunge) - sin(lunge * PI) * 28
    pin(mx, my, 1.15, {
      rot: lunge * 0.9,
      mood: snap ? 'furious' : 'happy',
      hat: snap ? 'none' : 'duck',
      jersey: true,
      leg: lunge > 0.1 ? t * 34 : 0,
      arm: snap ? t * 36 : 0,
    })
    // Fuzzy mascot duck head tossed flying backward in pure fury!
    if (snap) {
      const hu = sat((t - 0.26) / (slam - 0.26))
      duckHead(mix(106, 48, hu), mix(104, 64, hu) - sin(hu * PI) * 28, 0.88, true)
    }
  } else {
    // Act 2-3: Mascot casually puts the giant goofy smiling duck head back on, standing proudly on the flattened KO ball!
    const dt = sat((t - slam) / (1 - slam))
    const bx = 212
    const by = 148

    // Flattened pancake-dazed opposing bowling ball buried in turf crater!
    oval(bx, by + 5, 48, 13, '#5c3c24', INK, 1.8)
    c.save()
    c.translate(bx, by)
    c.scale(1.28, 0.62)
    ball(0, 0, 28, { colors: ['#ffb8c4', '#e02f4b', '#850e22', '#2b040c'], face: 'ko' })
    c.restore()

    // Victorious fuzzy duck-pin mascot planting one giant orange webbed foot right on the ball!
    const pose = ease(sat(dt * 3.5))
    pin(mix(204, 154, pose), mix(118, 110, pose), 1.2, {
      mood: 'happy',
      hat: 'duck',
      jersey: true,
      arm: sin(t * 8) * 1.4,
    })
    // Giant orange webbed mascot foot planted squarely atop the KO ball!
    line(166, 134, bx - 6, by - 16, INK, 5.5)
    oval(bx - 2, by - 17, 17, 7, '#ff7b1c', INK, 2)

    // Drifting yellow plush feathers floating peacefully through the stadium air!
    for (let f = 0; f < 6; f++) {
      const fu = (dt + f * 0.17) % 1
      const fx = 90 + f * 42 + sin(t * 6 + f * 2) * 16
      const fy = 36 + fu * 120
      c.save()
      c.translate(fx, fy)
      c.rotate(sin(t * 5 + f) * 0.6)
      oval(0, 0, 9, 3.8, '#ffe047', INK, 1.2)
      c.restore()
    }

    if (dt < 0.24) dustBillow(bx, by, dt / 0.24, '#7d5630')
  }
  c.restore()
}

// ============================================================================
// 4: SWALLOWED (out / pop) — Colossal Venus Flytrap snaps pin whole & spits out red stripes!
// ============================================================================
function sceneSwallowed(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, vertical, pin } = k
  const chomp = 0.44
  const [sx, sy] = shake(t, chomp, 0.16, 7)

  c.save()
  c.translate(sx, sy)

  // Steamy neon-lush rainforest undergrowth
  box(0, 0, W, 175, vertical(0, 175, '#092418', '#174f32', '#266b3c'))
  // Giant silhouetted tropical jungle leaves behind
  for (const [lx, ly, lr] of [
    [42, 128, -0.5],
    [322, 118, 0.55],
  ]) {
    c.save()
    c.translate(lx, ly)
    c.rotate(lr)
    oval(0, 0, 26, 62, '#143d25', INK, 2)
    c.restore()
  }
  box(0, 170, W, 102, vertical(170, 270, '#2e4a23', '#142410'))

  const plantX = 204
  const plantY = 112

  // Thick curving green stalk
  c.beginPath()
  c.moveTo(plantX + 22, 200)
  c.quadraticCurveTo(plantX + 42, 154, plantX, plantY + 18)
  c.strokeStyle = INK
  c.lineWidth = 22
  c.stroke()
  c.strokeStyle = '#36b54b'
  c.lineWidth = 15
  c.stroke()

  if (t < chomp) {
    // Act 1: Colossal wide-open spiked Venus Flytrap jaws + cheerful pin chasing golden butterfly straight inside!
    // Lower jaw & crimson trap cushion
    oval(plantX, plantY + 20, 66, 26, '#38c24e', INK, 2.5)
    oval(plantX, plantY + 16, 52, 18, '#d9294f', INK, 1.8)
    // Upper jaw hinged wide open!
    const snapU = ramp(t, chomp - 0.08, 0.08)
    c.save()
    c.translate(plantX + 42, plantY + 8)
    c.rotate(mix(-0.95, 0.05, snapU * snapU))
    oval(-42, -16, 66, 24, '#38c24e', INK, 2.5)
    // White spiked teeth rim
    for (let i = 0; i < 6; i++) {
      poly(
        [
          [-88 + i * 16, 2],
          [-81 + i * 16, 16],
          [-74 + i * 16, 2],
        ],
        '#f2ffe0',
        INK,
        1.5,
      )
    }
    c.restore()

    // Cheerful pin hopping straight into the trap chasing the golden butterfly!
    const hop = sat(t / (chomp - 0.04))
    pin(mix(72, plantX - 6, hop), mix(138, plantY + 2, hop) - abs(sin(t * 20)) * 8, 0.96, {
      mood: t > 0.34 ? 'panic' : 'happy',
      leg: t * 28,
      arm: t * 28,
    })
    // Golden butterfly fluttering calmly inside the trap!
    const bx = plantX + 18 + sin(t * 14) * 6
    const by = plantY - 22 + cos(t * 18) * 5
    oval(bx - 5, by, 7, 5, gold, INK, 1.3)
    oval(bx + 5, by, 7, 5, gold, INK, 1.3)
  } else {
    // Act 2-3: Snapped-shut giant smug flytrap with distinct PIN-SHAPED LUMP in its throat & spitting out red stripes!
    const dt = sat((t - chomp) / 0.56)
    const gulp = ease(sat(dt * 2.5))

    // Distinct bowling-pin-shaped bulge sliding down the green stalk!
    const lumpY = mix(plantY + 14, plantY + 42, gulp)
    oval(plantX + 20, lumpY - 12, 13, 12, '#4ae060', INK, 2.2)
    oval(plantX + 22, lumpY + 6, 22, 17, '#4ae060', INK, 2.2)

    // Snapped-shut toothed flytrap head grinning smugly (upper 175px!)
    oval(plantX, plantY - 6, 66, 36, '#38c24e', INK, 2.6)
    // Interlocked zigzag tooth smile!
    c.beginPath()
    c.moveTo(plantX - 58, plantY - 6)
    for (let i = 0; i < 7; i++) {
      c.lineTo(plantX - 48 + i * 16, plantY - 6 + (i % 2 === 0 ? 11 : -11))
    }
    c.strokeStyle = INK
    c.lineWidth = 3
    c.stroke()
    // Smug yellow predator eyes on the plant!
    for (const ex of [-22, 16]) {
      oval(plantX + ex, plantY - 24, 9, 7, '#ffe84d', INK, 1.8)
      oval(plantX + ex, plantY - 24, 2.5, 5.5, INK)
    }

    // Spits out the pin's twin red neck-stripe rings cleanly to the left!
    const spit = ease(sat((dt - 0.12) * 2.2))
    if (spit > 0.01) {
      for (const idx of [0, 1]) {
        const rx = mix(plantX - 56, 62 + idx * 28, spit)
        const ry = mix(plantY - 6, 152, spit) - sin(spit * PI) * (36 + idx * 12)
        c.save()
        c.translate(rx, ry)
        c.rotate(spit * (5 + idx * 3))
        oval(0, 0, 12, 4.5, RED, INK, 1.5)
        c.restore()
      }
    }

    // Golden butterfly calmly perched on top of the smug flytrap!
    const bx = plantX - 2
    const by = plantY - 46 - abs(sin(t * 14)) * 3
    oval(bx - 6, by, 7, 5, gold, INK, 1.3)
    oval(bx + 6, by, 7, 5, gold, INK, 1.3)

    // Crisp white comic snap-lines right on bite (NO starburst!)
    if (dt < 0.16) {
      for (const s of [-1, 1]) {
        line(plantX + s * 68, plantY - 24, plantX + s * 86, plantY - 34, white, 3)
        line(plantX + s * 72, plantY - 6, plantX + s * 92, plantY - 6, white, 3)
      }
    }
  }
  c.restore()
}

// ============================================================================
// 5: SHOCK VALUE (split / zap) — Electric eel X-ray shocks pin into frizzy 7-10 split!
// ============================================================================
function sceneShockValue(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, vertical, label, pin } = k
  const zap = 0.44
  const isZap = t >= zap - 0.02 && t < 0.58
  const [sx, sy] = shake(t, zap, 0.16, 7)

  c.save()
  c.translate(sx, sy)

  // Amazon riverbank cross-section (flips to stark electric X-ray black-blue during zap!)
  box(0, 0, W, 134, isZap ? '#030817' : vertical(0, 134, '#1b4f3a', '#488c5c', '#a8db8c'))
  // Left & right muddy riverbanks
  poly(
    [
      [0, 114],
      [88, 114],
      [112, 168],
      [0, 168],
    ],
    isZap ? '#0b182e' : '#6e4e32',
    INK,
    2,
  )
  poly(
    [
      [272, 114],
      [360, 114],
      [360, 168],
      [248, 168],
    ],
    isZap ? '#0b182e' : '#6e4e32',
    INK,
    2,
  )
  // Teal Amazon river water across lower half
  box(0, 130, W, 142, isZap ? '#061530' : vertical(130, 270, '#1e8a9c', '#0b4559', '#051f2b'))

  // Giant neon-blue Electric Eel curving across center river!
  c.beginPath()
  c.moveTo(118, 152)
  c.bezierCurveTo(148, 126, 206, 178, 242, 144)
  c.strokeStyle = INK
  c.lineWidth = 22
  c.stroke()
  c.strokeStyle = isZap ? '#8efaff' : '#1b72b8'
  c.lineWidth = 15
  c.stroke()
  // Glowing cyan electric stripe along eel
  c.strokeStyle = '#72fff7'
  c.lineWidth = 3.5
  c.stroke()
  // Smug eel head & glowing eyes
  oval(244, 144, 13, 9, isZap ? '#ffffff' : '#1b72b8', INK, 2)
  oval(248, 141, 3.2, 3.2, '#ffe84d', INK, 1)

  if (t < zap - 0.02) {
    // Act 1: Cheerful pin wading straight onto the eel's tail!
    const wade = ramp(t, 0.0, zap - 0.02)
    pin(mix(124, 178, wade), 118, 1.08, { mood: 'happy', leg: t * 18 })
  } else if (isZap) {
    // Act 2: High-voltage X-ray lightning forks splitting the pin cleanly in two!
    const u = sat((t - (zap - 0.02)) / 0.16)
    const sep = u * 105
    pin(178 - sep, 108, 1.06, { xray: true, rot: -0.25 })
    pin(182 + sep, 108, 1.06, { xray: true, rot: 0.25 })

    // Jagged electric lightning arcs radiating from eel across both pins!
    for (const dir of [-1, 1]) {
      c.beginPath()
      c.moveTo(180, 144)
      c.lineTo(180 + dir * 34, 122 + sin(t * 90) * 14)
      c.lineTo(180 + dir * 72, 134 - sin(t * 80) * 16)
      c.lineTo(180 + dir * (18 + sep), 108)
      c.strokeStyle = '#4ef2ff'
      c.lineWidth = 6
      c.stroke()
      c.strokeStyle = white
      c.lineWidth = 2.5
      c.stroke()
    }
  } else {
    // Act 3: Two frizzy-haired, vibrating, smoking split pins standing on opposite riverbanks ("7" and "10")!
    const vib = sin(t * 72) * 1.8
    pin(56 + vib, 104, 1.02, { mood: 'dizzy', frizzy: true })
    pin(304 - vib, 104, 1.02, { mood: 'dizzy', frizzy: true })
    label('7', 56, 54, 24, '#8efaff', 30, 'Impact, sans-serif', INK)
    label('10', 304, 54, 24, '#8efaff', 38, 'Impact, sans-serif', INK)
    // Gentle grey smoke puffs rising from both zapped pins
    for (const sx2 of [56, 304]) {
      const su = (t * 2) % 1
      oval(sx2 + sin(su * 8) * 5, 76 - su * 32, 6 + su * 6, 5 + su * 5, `rgba(210,220,235,${0.55 * (1 - su)})`)
    }

    // Tiny periodic static sparks crackling off the smug eel!
    for (let s = 0; s < 3; s++) {
      const lx = 148 + s * 34
      const ly = 148 + sin(t * 24 + s * 3) * 8
      line(lx, ly, lx + 8, ly - 10, '#8efaff', 2)
      line(lx + 8, ly - 10, lx + 14, ly - 4, '#8efaff', 2)
    }
  }
  c.restore()
}

// ============================================================================
// 6: STAMPEDE! (clear / boom) — First-person safari cam run over by rhino herd!
// ============================================================================
function sceneStampede(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, dustBillow, pin } = k
  const hit = 0.45
  const [sx, sy] = shake(t, hit - 0.04, 0.22, 9)

  c.save()
  // Act 3 tilts the cracked camera sideways in the grass!
  if (t >= 0.56) {
    c.translate(180, 135)
    c.rotate(-0.18)
    c.translate(-180, -135)
  } else {
    c.translate(sx, sy)
  }

  // Wide golden savanna sky & flat acacia horizon (oversized so tilted camera never shows gaps!)
  box(-40, -40, 440, 210, vertical(-20, 170, '#2a4d8c', '#e68c4c', '#ffe082'))
  box(-40, 154, 440, 170, vertical(154, 300, '#c48a38', '#7d4e1a'))

  if (t < 0.56) {
    // Act 1-2: First-person Safari Jeep windshield POV watching giant charging Rhino thunder right at the lens!
    const charge = ramp(t, 0.0, hit)
    const sc = mix(0.28, 2.15, charge * charge)
    const ry = mix(152, 126, charge) + sin(t * 54) * 5 * charge

    // Giant billowing dust cloud behind charging rhino herd
    dustBillow(180, 152, sat(charge * 0.9), '#e0b06e')

    // Enormous armored charging Rhino head & twin horns filling the entire windshield!
    c.save()
    c.translate(180, ry)
    c.scale(sc, sc)
    oval(0, 8, 52, 36, '#5c6675', INK, 2.6)
    oval(0, 14, 38, 28, '#737f91', INK, 2.2)
    // Fierce angry rhino eyes
    for (const ex of [-22, 22]) {
      oval(ex, -2, 6, 5, '#ffe84d', INK, 1.4)
      oval(ex, -2, 2.2, 2.2, INK)
    }
    // Giant curved ivory Rhino horn dead-center!
    poly(
      [
        [-12, 18],
        [0, -34],
        [12, 18],
      ],
      '#f7f2dc',
      INK,
      2.4,
    )
    c.restore()

    // Jeep windshield metal frame & steering wheel silhouette at bottom
    box(0, 0, W, 16, '#1f242e')
    box(0, 0, 14, H, '#1f242e')
    box(W - 14, 0, 14, H, '#1f242e')
    // CAM 03 ● REC upper-right
    rrect(266, 22, 74, 18, 3, 'rgba(0,0,0,.65)', '#ff4252', 1.4)
    label('CAM 03', 303, 31.5, 10, '#ff8594', 64, mono)
  } else {
    // Act 3: Cracked tilted camera in the grass! Upside-down safari jeep + victorious rhinos carrying dazed pins on horns!
    const u = sat((t - 0.56) / 0.44)
    // Upside-down safari jeep on left with wheels lazily spinning!
    c.save()
    c.translate(92, 154)
    rrect(-42, -16, 84, 24, 5, '#c9a66b', INK, 2.2)
    box(-30, -28, 60, 14, '#8f7244')
    for (const wx of [-26, 26]) {
      oval(wx, -22, 13, 13, '#1f232b', INK, 2)
      line(wx, -22, wx + cos(t * 14) * 10, -22 + sin(t * 14) * 10, '#c2cddb', 2)
    }
    c.restore()

    // Two clearly separated smug rhinos trotting right carrying dizzy pins on their horns!
    for (let r = 0; r < 2; r++) {
      const rx = mix(172 + r * 92, 214 + r * 92, u)
      const ry = 132 + abs(sin(t * 14 + r)) * 4
      // Sturdy rhino legs
      for (const lx of [-18, -6, 10, 20]) box(rx + lx, ry + 12, 8, 16, '#556070')
      oval(rx, ry, 32, 21, '#697587', INK, 2.2)
      oval(rx + 26, ry - 4, 17, 13, '#7a879c', INK, 2)
      oval(rx + 18, ry - 16, 4.5, 6, '#556070', INK, 1.4)
      oval(rx + 30, ry - 6, 2.5, 2.5, INK)
      poly(
        [
          [rx + 34, ry - 10],
          [rx + 44, ry - 32],
          [rx + 42, ry - 6],
        ],
        '#f7f2dc',
        INK,
        1.8,
      )
      pin(rx + 44, ry - 42, 0.62, { rot: 0.35, mood: 'dizzy' })
    }
  }
  c.restore()

  // Jagged spiderweb cracked camera lens overlay starting right at impact (t >= 0.45)!
  if (t >= hit) {
    const cx = 180
    const cy = 108
    for (let i = 0; i < 8; i++) {
      const a = i * 0.78 + 0.2
      line(cx, cy, cx + cos(a) * 195, cy + sin(a) * 145, 'rgba(255,255,255,.72)', 2)
      line(cx + cos(a) * 52, cy + sin(a) * 40, cx + cos(a + 0.78) * 64, cy + sin(a + 0.78) * 48, 'rgba(255,255,255,.5)', 1.4)
    }
  }
}

// ============================================================================
// 7: SHARK WEEK (dive / splash) — Split-waterline Jaws breach bites umbrella as diver reaches 1B island!
// ============================================================================
function sceneSharkWeek(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, vertical, label, mono, splashPlume, pin } = k
  const breach = 0.44
  const [sx, sy] = shake(t, breach, 0.16, 6)

  c.save()
  c.translate(sx, sy)

  // Dramatic 50/50 split-waterline shot: bright tropical sky above y=118, ominous deep ocean below!
  box(0, 0, W, 120, vertical(0, 120, '#1e88e5', '#78d9ff', '#e8fbff'))
  box(0, 118, W, 154, vertical(118, 270, '#0c5c8a', '#062c4a', '#02101f'))
  // Shimmering white waterline foam strip
  box(0, 115, W, 6, '#bdf5ff')

  // Tiny tropical safe sandbar island ("1B") on right!
  oval(292, 122, 54, 18, '#f5d27a', INK, 2.2)
  // Leaning coconut palm trunk on island
  c.beginPath()
  c.moveTo(306, 116)
  c.quadraticCurveTo(318, 78, 304, 48)
  c.strokeStyle = INK
  c.lineWidth = 11
  c.stroke()
  c.strokeStyle = '#8c5a2b'
  c.lineWidth = 7
  c.stroke()
  for (let f = -2; f <= 2; f++) {
    const a = f * 0.55 - 0.5
    oval(304 + cos(a) * 22, 48 + sin(a) * 12, 18, 5.5, '#34b84d', INK, 1.4)
  }
  label('1B', 286, 122, 12, '#7d4412', 32, mono)

  if (t < breach) {
    // Act 1: Frantic pin swimming right above waterline while colossal Great White Shark rises straight up from below!
    const swim = sat(t / breach)
    pin(mix(56, 212, swim), 110, 0.92, { rot: 1.38, mood: 'panic', leg: t * 38, arm: t * 38 })
    // Floating red-and-white striped beach umbrella bobbing near island
    line(196, 124, 196, 94, '#d9d9d9', 3)
    c.beginPath()
    c.arc(196, 98, 22, PI, 0)
    c.closePath()
    k.paint(RED, INK, 1.8)
    poly(
      [
        [196, 76],
        [184, 98],
        [208, 98],
      ],
      white,
    )

    // Giant menacing Great White Shark rising straight up beneath the pin!
    const sy2 = mix(248, 152, swim * swim)
    poly(
      [
        [152, sy2 + 65],
        [184, sy2 - 36],
        [216, sy2 + 65],
      ],
      '#5c7087',
      INK,
      2.5,
    )
    // Open crimson mouth + jagged white teeth!
    oval(184, sy2 - 2, 22, 16, '#8c162b', INK, 2)
    for (let j = -2; j <= 2; j++) {
      poly(
        [
          [184 + j * 8 - 3, sy2 - 14],
          [184 + j * 8, sy2 - 6],
          [184 + j * 8 + 3, sy2 - 14],
        ],
        white,
      )
    }
    oval(166, sy2 - 14, 4, 4, INK)
    oval(202, sy2 - 14, 4, 4, INK)
  } else {
    // Act 2-3: Huge splash breach! Pin clings safely to palm trunk while furious shark sits below chewing the striped umbrella!
    const dt = sat((t - breach) / 0.56)
    const leap = ease(sat(dt * 3.4))
    // Pin vaults straight up onto the palm tree trunk sweating bullets!
    pin(mix(222, 294, leap), mix(106, 82, leap) - sin(leap * PI) * 28, 0.9, {
      rot: mix(1.2, 0.14, leap),
      mood: dt > 0.25 ? 'smug' : 'panic',
      arm: dt < 0.25 ? t * 34 : 0,
    })

    // Enormous angry Great White Shark bobbing at waterline with striped beach umbrella wedged sideways in its jaws!
    const shY = mix(118, 146, ease(sat(dt * 2.2))) + sin(t * 7) * 3
    poly(
      [
        [102, shY + 42],
        [154, shY - 26],
        [208, shY + 42],
      ],
      '#5c7087',
      INK,
      2.6,
    )
    // Furious shark eyes glaring up at the palm tree!
    for (const ex of [136, 172]) {
      oval(ex, shY - 6, 6, 5, white, INK, 1.4)
      oval(ex + 1.5, shY - 7, 2.5, 2.5, INK)
      line(ex - 6, shY - 12, ex + 6, shY - 10, INK, 2.4)
    }
    // Shredded red-and-white umbrella stuck sideways across shark's toothed jaws!
    oval(154, shY + 14, 28, 10, '#781022', INK, 1.8)
    for (let j = -3; j <= 3; j++) {
      poly(
        [
          [154 + j * 8 - 3, shY + 5],
          [154 + j * 8, shY + 13],
          [154 + j * 8 + 3, shY + 5],
        ],
        white,
      )
    }
    line(106, shY + 12, 204, shY + 8, '#dce6f2', 4)
    poly(
      [
        [114, shY + 12],
        [154, shY - 2],
        [194, shY + 12],
      ],
      RED,
      INK,
      2,
    )
    poly(
      [
        [136, shY + 12],
        [154, shY - 2],
        [172, shY + 12],
      ],
      white,
    )
    // Sweat drop flying off relieved pin clinging to palm tree!
    if (dt > 0.3) {
      const sw = (t * 2.4) % 1
      oval(276 - sw * 10, 68 + sw * 14, 3.8, 5.5, '#9ef6ff', INK, 1.1)
    }

    if (dt < 0.26) splashPlume(176, 118, dt / 0.26)
  }
  c.restore()
}

// ============================================================================
// 8: SQUEEZED (out / pop) — Giant hanging jungle python squeezes cocky pin hourglass-thin!
// ============================================================================
function sceneSqueezed(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, label, mono, pin } = k
  const wrap = 0.44
  const [sx, sy] = shake(t, wrap, 0.14, 5)

  c.save()
  c.translate(sx, sy)

  // Deep shadowy emerald rainforest canopy
  box(0, 0, W, 174, vertical(0, 174, '#082114', '#164a2b', '#266b3c'))
  box(0, 170, W, 102, vertical(170, 270, '#3d5928', '#1c2b12'))
  // Heavy dark mahogany tree limb stretching across top
  rrect(-10, 22, 380, 20, 6, '#593318', INK, 2.4)

  if (t < wrap) {
    // Act 1: Cocky shaded pin strolling underneath dangling emerald python!
    const walk = sat(t / wrap)
    pin(mix(56, 180, walk), 144, 1.06, { mood: 'smug', hat: 'shades', leg: t * 22 })

    // Enormous python coiling silently downward from the upper tree limb!
    const drop = ramp(t, 0.18, wrap - 0.18)
    c.beginPath()
    c.moveTo(180, 34)
    c.bezierCurveTo(132, 54, 232, 72, 180, mix(72, 128, drop))
    c.strokeStyle = INK
    c.lineWidth = 24
    c.stroke()
    c.strokeStyle = '#38b849'
    c.lineWidth = 17
    c.stroke()
    // Glowing yellow snake eyes + forked red tongue
    const hy = mix(72, 128, drop)
    oval(180, hy, 15, 11, '#48cf58', INK, 2)
    oval(174, hy - 2, 3.5, 3.5, '#ffe84d', INK, 1.2)
    oval(186, hy - 2, 3.5, 3.5, '#ffe84d', INK, 1.2)
    line(180, hy + 10, 180, hy + 22, RED, 2)
  } else {
    // Act 2-3: Giant python coiled snugly around purple hourglass-pinched pin suspended in upper 175px!
    const dt = sat((t - wrap) / 0.56)
    const sq = ease(sat(dt * 2.8))

    // Hanging tail loop from tree limb
    line(180, 36, 180, 74, INK, 20)
    line(180, 36, 180, 74, '#38b849', 14)

    // Pin turning bright purple with comically pinched waist & bulging eyes!
    pin(180, 118, 1.18, {
      mood: 'choke',
      purple: true,
      sx: mix(1.0, 0.72, sq),
      sy: mix(1.0, 1.18, sq),
    })

    // Three thick muscular emerald-and-gold python coils squeezing tight across his midsection!
    for (let i = 0; i < 3; i++) {
      const cy = 104 + i * 16
      rrect(144, cy - 8, 72, 16, 8, i % 2 === 0 ? '#38b849' : '#2a993b', INK, 2.4)
      oval(162, cy, 6, 4, gold)
      oval(198, cy, 6, 4, gold)
    }

    // Smug giant python head leaning comfortably beside the pinched pin!
    oval(236, 96, 20, 14, '#48cf58', INK, 2.2)
    oval(230, 92, 4.5, 4.5, '#ffe84d', INK, 1.4)
    oval(244, 92, 4.5, 4.5, '#ffe84d', INK, 1.4)
    oval(230, 92, 1.5, 3.8, INK)
    oval(244, 92, 1.5, 3.8, INK)

    // Sunglasses popped off tumbling onto jungle floor
    if (dt > 0.05) {
      const su = sat(dt * 2.2)
      c.save()
      c.translate(mix(180, 92, su), mix(94, 166, su) - sin(su * PI) * 34)
      c.rotate(su * 6)
      rrect(-10, -4, 9, 6, 1.5, '#0c1020', gold, 1.4)
      rrect(1, -4, 9, 6, 1.5, '#0c1020', gold, 1.4)
      c.restore()
    }

    // Tiny wheezing speech puff "EEP!"
    if (dt > 0.25) {
      rrect(82, 66, 56, 24, 10, '#fff9eb', INK, 1.8)
      label('EEP!', 110, 78.5, 13, '#8f26b8', 46, mono)
    }
  }
  c.restore()
}

// ============================================================================
// 9: SWARMED! (whiff / zap) — Pin whiffs pitch, smashes hornet hive & gets hilariously stung!
// ============================================================================
function sceneSwarmed(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, ball, pin } = k
  const crack = 0.44
  const [sx, sy] = shake(t, crack, 0.14, 5)

  c.save()
  c.translate(sx, sy)

  // Sunny bright forest meadow
  box(0, 0, W, 168, vertical(0, 168, '#2890e8', '#8ce0ff', '#e8ffe0'))
  box(0, 162, W, 110, vertical(162, 270, '#44b84e', '#1f6e2c'))
  // Oak tree branch upper-right holding giant golden hornet hive
  rrect(170, 26, 200, 16, 6, '#6b3e1d', INK, 2.2)

  function hive(hx: number, hy: number, cracked = false) {
    c.save()
    c.translate(hx, hy)
    oval(0, -14, 22, 12, '#f5c238', INK, 2)
    oval(0, 0, 28, 15, '#e6a824', INK, 2)
    oval(0, 14, 22, 12, '#f5c238', INK, 2)
    oval(0, 4, 7, 8, '#24140a')
    if (cracked) {
      line(-18, -10, 0, 2, INK, 3)
      line(0, 2, 20, -6, INK, 3)
    }
    c.restore()
  }

  if (t < crack) {
    // Act 1: Pitch zips safely past while pin swings bat straight into the giant hornet hive!
    const swing = ramp(t, 0.24, crack - 0.24)
    hive(224, 78, false)
    // Incoming chrome pitch zooming calmly past at bottom!
    const pu = sat(t / crack)
    ball(mix(345, 24, pu), 152, 16, { colors: ['#e8fcff', '#45a8ff', '#163f94', '#08153d'], spin: t * 24 })

    // Batter pin swinging way too high straight into the beehive!
    pin(156, 128, 1.05, { mood: swing > 0.4 ? 'panic' : 'smug', rot: swing * 0.24 })
    c.save()
    c.translate(166, 118)
    c.rotate(mix(-2.4, -0.55, swing))
    rrect(0, -4, 58, 9, 4, '#e0a552', INK, 1.8)
    c.restore()
  } else {
    // Act 2-3: Giant furious black-and-gold Hornet Swarm chases hugely swollen red-bumped pin wearing cracked hive!
    const dt = sat((t - crack) / 0.56)
    const runX = 180 + sin(t * 14) * 78
    const runY = 128 - abs(sin(t * 28)) * 10

    // Hilariously swollen red-bumped pin running frantically with cracked hive perched crooked on top so his dizzy face shows!
    pin(runX, runY, 1.06, { mood: 'dizzy', swollen: true, leg: t * 42, arm: t * 42 })
    c.save()
    c.translate(runX + 6, runY - 46)
    c.rotate(0.24)
    hive(0, 0, true)
    c.restore()

    // Swirling angry black-and-gold hornet cloud swarming cleanly across upper 175px!
    const swarmX = mix(224, runX - sin(t * 14) * 32, ease(sat(dt * 2)))
    const swarmY = 66 + cos(t * 12) * 10
    oval(swarmX, swarmY, 62, 26, 'rgba(30,24,10,.25)')
    for (let h = 0; h < 14; h++) {
      const a = t * 18 + h * 1.4
      const bx = swarmX + cos(a) * (16 + (h % 4) * 14)
      const by = swarmY + sin(a * 1.6) * (10 + (h % 3) * 8)
      oval(bx, by, 6.5, 4.2, '#ffe03d', INK, 1.3)
      box(bx - 1, by - 3.5, 2.5, 7, INK)
      oval(bx - 2, by - 4, 4, 2.5, 'rgba(255,255,255,.8)')
    }
  }
  c.restore()
}

// ============================================================================
// 10: APEX FLOP (miss / bounce) — Majestic lion ball leaps over pin & faceplants giant cactus!
// ============================================================================
function sceneApexFlop(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, dustBillow, ball, pin } = k
  const imp = 0.45
  const [sx, sy] = shake(t, imp, 0.16, 6)

  c.save()
  c.translate(sx, sy)

  // Epic crimson-gold African sunset silhouette sky!
  box(0, 0, W, 170, vertical(0, 170, '#2e0826', '#ba2f3a', '#ff9e38', '#ffe478'))
  oval(180, 134, 64, 64, '#fff2a6')
  // Dramatic rocky cliff ledge on far left + desert plain
  poly(
    [
      [0, 86],
      [78, 86],
      [104, 168],
      [0, 168],
    ],
    '#3d1924',
    INK,
    2.2,
  )
  box(0, 162, W, 110, vertical(162, 270, '#8c3c22', '#421812'))

  // Giant spiky Saguaro cactus on right (x=284)!
  rrect(274, 82, 22, 86, 9, '#247a3e', INK, 2.2)
  rrect(250, 108, 28, 12, 5, '#247a3e', INK, 2)
  rrect(250, 90, 12, 28, 5, '#247a3e', INK, 2)
  rrect(292, 116, 26, 12, 5, '#247a3e', INK, 2)
  rrect(306, 96, 12, 30, 5, '#247a3e', INK, 2)

  // Completely clueless unharmed bowling pin standing calmly in center gazing at a tiny butterfly!
  pin(164, 140, 1.0, { mood: 'happy' })
  oval(164 + sin(t * 9) * 14, 84 + cos(t * 11) * 6, 6, 4, '#9ef6ff', INK, 1.2)

  if (t < imp) {
    // Act 1: Majestic golden-maned Lion bowling ball leaps heroically RIGHT OVER the clueless pin!
    const leap = ramp(t, 0.14, imp - 0.14)
    const lx = mix(56, 278, leap)
    const ly = mix(64, 124, leap) - sin(leap * PI) * 68
    ball(lx, ly, 26, {
      colors: ['#ffea99', '#e69b24', '#8f470c', '#331205'],
      face: 'lion',
      mane: true,
    })
  } else {
    // Act 2-3: Lion bowling ball stands mortified covered head-to-toe in bristling green cactus spines!
    const dt = sat((t - imp) / 0.55)
    const bounce = sin(dt * 18) * Math.exp(-dt * 6) * 8
    const lx = 264
    const ly = 128 + bounce

    // Bristling green cactus spines sticking out ALL around the humiliated lion ball!
    for (let s = 0; s < 14; s++) {
      const a = (s / 14) * PI * 2
      line(lx + cos(a) * 24, ly + sin(a) * 24, lx + cos(a) * 46, ly + sin(a) * 46, '#b8ff78', 2.8)
    }
    ball(lx, ly, 26, {
      colors: ['#ffea99', '#e69b24', '#8f470c', '#331205'],
      face: 'shock',
      mane: true,
    })
    // Bright cartoon red throbbing bump on top of lion's head
    oval(lx, ly - 32, 8, 7, RED, INK, 1.5)

    if (dt < 0.24) dustBillow(280, 148, dt / 0.24, '#d98c4a')
  }
  c.restore()
}

// ============================================================================
// 11: PIRANHA! (homer / splash) — Piranhas chip teeth on blazing ball & launch it sky-high!
// ============================================================================
function scenePiranha(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, vertical, splashPlume, ball } = k
  const chomp = 0.44
  const [sx, sy] = shake(t, chomp, 0.16, 7)

  c.save()
  c.translate(sx, sy)

  // Overhead tropical jungle sunset + Amazon river
  box(0, 0, W, 110, vertical(0, 110, '#140c36', '#6b1d4c', '#ff7b47'))
  box(0, 108, W, 164, vertical(108, 270, '#147d8c', '#0b4759', '#051f2b'))

  function piranha(px: number, py: number, dir: number, dazed = false) {
    c.save()
    c.translate(px, py)
    c.scale(dir, dazed ? -1 : 1)
    // Tail fin
    poly(
      [
        [-18, 0],
        [-30, -10],
        [-27, 0],
        [-30, 10],
      ],
      '#28667a',
      INK,
      1.6,
    )
    // Chunky crimson-bellied piranha body
    oval(0, 0, 20, 14, '#367c8f', INK, 2)
    oval(4, 6, 14, 7, '#e63946')
    // Big goofy fierce eye
    oval(9, -4, 5, 5, white, INK, 1.3)
    oval(10, -4, 2, 2, INK)
    // Underbite jaw + jagged teeth (or chipped bandage if dazed!)
    if (!dazed) {
      poly(
        [
          [6, 6],
          [22, 2],
          [18, 12],
        ],
        '#400812',
        INK,
        1.5,
      )
      poly(
        [
          [12, 8],
          [15, 2],
          [18, 8],
        ],
        white,
      )
    } else {
      // White cartoon toothache head-bandage!
      box(-3, -15, 6, 30, white)
      oval(0, -17, 6, 3, white, INK, 1)
    }
    c.restore()
  }

  if (t < chomp) {
    // Act 1: Blazing bowling ball plunges into river as 5 hungry piranhas converge!
    const fall = sat(t / chomp)
    ball(mix(48, 180, fall), mix(36, 148, fall * fall), 20, {
      colors: ['#fff9c4', '#ff7b24', '#a81818', '#2b0506'],
      face: 'grin',
      flame: true,
    })
    for (let i = 0; i < 5; i++) {
      const side = i % 2 === 0 ? 1 : -1
      const px = mix(side < 0 ? 330 : 30, 180 - side * 42, fall)
      const py = 128 + (i - 2) * 18
      piranha(px, py, side, false)
    }
  } else {
    // Act 2-3: Ball ricochets sky-high into sunset while 5 stunned piranhas float belly-up in bandages!
    const dt = sat((t - chomp) / 0.56)
    const sky = ease(sat(dt * 1.4))
    // Blazing chrome ball soaring far away across upper sunset sky!
    const bx = mix(180, 326, sky)
    const by = mix(138, 34, sky)
    const br = mix(22, 9, sky)
    line(180, 134, bx, by, 'rgba(255,215,110,.45)', 5 * (1 - sky * 0.6))
    ball(bx, by, br, { colors: ['#fff9c4', '#ff7b24', '#a81818', '#2b0506'], face: 'grin', flame: true })

    // 5 stunned belly-up piranhas cleanly spaced across the river with white dental bandages!
    const spots: readonly [number, number, number][] = [
      [62, 148, 1],
      [122, 126, -1],
      [182, 152, 1],
      [242, 128, -1],
      [300, 146, 1],
    ]
    for (let i = 0; i < spots.length; i++) {
      const [px, py, dir] = spots[i]
      piranha(px, py + sin(t * 7 + i) * 3, dir, true)
    }
    // Tiny white chipped piranha teeth floating on water surface!
    for (let ch = 0; ch < 5; ch++) {
      const tx = 110 + ch * 36
      const ty = 124 + cos(t * 8 + ch) * 3
      poly(
        [
          [tx - 3, ty + 3],
          [tx, ty - 4],
          [tx + 3, ty + 3],
        ],
        white,
        INK,
        1.1,
      )
    }

    if (dt < 0.28) splashPlume(180, 134, dt / 0.28, '#e8fbff', '#6ef7ff')
  }
  c.restore()
}

// ============================================================================
// 12: EAGLE DROP (cleanExit / whoosh) — Out-of-park HR ball plucks giant eagle in midair!
// ============================================================================
function sceneEagleDrop(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, vertical, ball, pin } = k
  const zip = 0.44
  const [sx, sy] = shake(t, zip, 0.14, 6)

  c.save()
  c.translate(sx, sy)

  // High-altitude crisp alpine sky & distant snowy mountain peaks!
  box(0, 0, W, H, vertical(0, 270, '#10448f', '#4ca6eb', '#c8f0ff'))
  for (const [mx, mh] of [
    [52, 90],
    [146, 115],
    [252, 98],
    [336, 84],
  ]) {
    poly(
      [
        [mx - 76, 270],
        [mx, 270 - mh],
        [mx + 76, 270],
      ],
      '#46638c',
      INK,
      1.8,
    )
    poly(
      [
        [mx - 24, 270 - mh * 0.68],
        [mx, 270 - mh],
        [mx + 24, 270 - mh * 0.68],
      ],
      '#f2f8ff',
    )
  }

  const plucked = t >= zip
  const ex = 158
  const ey = 72 + sin(t * 9) * 5

  // Giant majestic Bald Eagle gliding across upper sky!
  c.save()
  c.translate(ex, ey)
  const flap = sin(t * (plucked ? 24 : 10)) * 18
  // Huge dark-brown swept wings!
  for (const s of [-1, 1]) {
    poly(
      [
        [0, 0],
        [s * 88, -22 + flap],
        [s * 74, 10 + flap * 0.5],
        [0, 12],
      ],
      '#4f3018',
      INK,
      2.4,
    )
  }
  // Bare pink plucked tail rump after HR ball zooms through!
  if (plucked) {
    oval(-38, 12, 16, 10, '#ffa8b8', INK, 1.8)
  } else {
    poly(
      [
        [-22, 4],
        [-54, -4],
        [-54, 16],
        [-22, 14],
      ],
      white,
      INK,
      2,
    )
  }
  // Eagle body + crisp white bald head + hooked golden beak!
  oval(0, 6, 30, 15, '#59361a', INK, 2.2)
  oval(26, -2, 16, 14, white, INK, 2)
  poly(
    [
      [38, -6],
      [54, 2],
      [38, 6],
    ],
    gold,
    INK,
    1.8,
  )
  oval(30, -5, 4.5, 4.5, plucked ? '#ff4252' : '#ffe84d', INK, 1.2)
  oval(31, -5, 1.8, 1.8, INK)
  c.restore()

  if (!plucked) {
    // Act 1: Terrified pin dangling helplessly from eagle's golden talons!
    pin(ex + 2, ey + 42, 0.86, { mood: 'panic', arm: t * 34, leg: t * 34 })
  } else {
    // Act 2-3: Pin floats peacefully under tiny parachute while brown feathers explode & HR ball glints in far sky!
    const dt = sat((t - zip) / 0.56)
    const py = mix(ey + 36, 132, ease(sat(dt * 1.4)))
    const px = ex + 64 + sin(t * 7) * 10
    // Cute tiny white parachute canopy!
    c.beginPath()
    c.arc(px, py - 38, 22, PI, 0)
    c.closePath()
    k.paint('#ff4d61', INK, 1.8)
    line(px - 20, py - 38, px - 6, py - 14, white, 1.4)
    line(px + 20, py - 38, px + 6, py - 14, white, 1.4)
    pin(px, py, 0.78, { mood: 'smug' })

    // Exploding flurry of brown & white eagle feathers!
    for (let f = 0; f < 10; f++) {
      const a = hash(f * 23 + 3) * PI * 2
      const dist = 16 + dt * (62 + (f % 3) * 28)
      const fx = ex - 22 + cos(a) * dist
      const fy = ey + sin(a) * dist * 0.7 + dt * 22
      c.save()
      c.translate(fx, fy)
      c.rotate(dt * (f % 2 ? 6 : -5) + f)
      oval(0, 0, 9, 3.8, f % 2 === 0 ? '#59361a' : white, INK, 1.2)
      c.restore()
    }

    // Distant HR comet twinkle high upper-right!
    if (dt > 0.25) {
      const tw = 0.65 + 0.35 * sin(t * 22)
      line(314 - 12 * tw, 36, 314 + 12 * tw, 36, '#fff8b0', 2.6)
      line(314, 36 - 12 * tw, 314, 36 + 12 * tw, '#fff8b0', 2.6)
    }
  }

  // Blistering out-of-the-park chrome ball rocketing diagonally past the eagle at t=0.28..0.60!
  if (t > 0.26 && t < 0.62) {
    const bu = sat((t - 0.26) / 0.36)
    const bx = mix(20, 355, bu)
    const by = mix(232, 24, bu)
    line(mix(20, 355, sat(bu - 0.14)), mix(232, 24, sat(bu - 0.14)), bx, by, 'rgba(255,248,180,.7)', 10)
    ball(bx, by, 16, { colors: ['#ffffff', '#ffe673', '#d46317', '#3b1008'], face: 'grin', flame: true })
  }
  c.restore()
}

// ============================================================================
// 13: HIPPO TANK (safe / splash) — Pin vaults off giant roaring hippo's snout to acacia tree safety!
// ============================================================================
function sceneHippoTank(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, rrect, vertical, splashPlume, pin } = k
  const vault = 0.44
  const [sx, sy] = shake(t, vault, 0.14, 5)

  c.save()
  c.translate(sx, sy)

  // Warm African watering hole & golden savanna sky
  box(0, 0, W, 134, vertical(0, 134, '#367bc7', '#8fd3ff', '#ffe9ad'))
  // Muddy blue-green watering hole on left + grassy dry bank on right!
  box(0, 130, W, 142, vertical(130, 270, '#1e6e7a', '#0c3b47'))
  poly(
    [
      [242, 130],
      [360, 126],
      [360, 270],
      [226, 270],
    ],
    vertical(126, 270, '#69a844', '#386322'),
    INK,
    2.2,
  )

  // Sturdy savanna acacia tree on safe right bank!
  line(302, 138, 302, 74, '#6b3e1d', 12)
  oval(302, 68, 52, 16, '#348c3b', INK, 2.2)

  // Colossal armored purple-grey Hippo rising from watering hole!
  const chomped = t >= 0.56
  const hx = mix(64, 152, ramp(t, 0.0, vault))
  const hy = 132 + sin(t * 7) * 3

  // Giant hippo body & colossal gaping pink jaws!
  oval(hx - 24, hy + 10, 56, 32, '#7d6b85', INK, 2.5)
  oval(hx + 24, hy - 2, 34, 24, '#927f9c', INK, 2.5)
  // Cute tiny hippo ears & furious eyes
  oval(hx + 6, hy - 26, 7, 7, '#7d6b85', INK, 1.8)
  oval(hx + 18, hy - 14, 6, 5.5, white, INK, 1.4)
  oval(hx + 20, hy - 14, 2.4, 2.4, INK)
  line(hx + 11, hy - 20, hx + 25, hy - 17, INK, 2.4)

  if (!chomped) {
    // Huge gaping pink hippo mouth + giant square white tusk-pegs!
    oval(hx + 46, hy + 8, 24, 20, '#ff789a', INK, 2.2)
    rrect(hx + 52, hy - 8, 8, 9, 2, white, INK, 1.5)
    rrect(hx + 52, hy + 14, 8, 9, 2, white, INK, 1.5)
  } else {
    // Furious hippo biting down hard on a single lost brown safari boot!
    oval(hx + 44, hy + 8, 24, 12, '#7d6b85', INK, 2.2)
    rrect(hx + 48, hy + 2, 22, 12, 3, '#6b3e1d', INK, 1.8)
    rrect(hx + 58, hy - 6, 12, 12, 2, '#6b3e1d', INK, 1.8)
  }

  if (t < vault) {
    // Act 1: Panicked pin sprinting across stepping stones straight off hippo's nose!
    const run = sat(t / vault)
    pin(mix(74, 198, run), mix(132, 102, run) - abs(sin(t * 32)) * 8, 0.9, { mood: 'panic', leg: t * 38, arm: t * 38 })
  } else {
    // Act 2-3: Pin vaults high onto the safe acacia tree branch waving smugly!
    const dt = sat((t - vault) / 0.56)
    const leap = ease(sat(dt * 3.2))
    const px = mix(198, 294, leap)
    const py = mix(102, 48, leap) - sin(leap * PI) * 32
    pin(px, py, 0.88, { mood: dt > 0.25 ? 'smug' : 'happy', arm: t * 18, rot: mix(0.6, 0, leap) })

    if (dt < 0.26) splashPlume(hx + 44, hy + 18, dt / 0.26, '#e8fbff', '#78e8ff')
  }
  c.restore()
}

// ============================================================================
// 14: MANTIS CUT (turkey / saw) — Badass giant Praying Mantis samurai-slices 3 balls into X X X!
// ============================================================================
function sceneMantisCut(c: CanvasRenderingContext2D, k: Kit, t: number) {
  const { box, oval, line, poly, vertical, label, ball } = k
  const cut = 0.44
  const [sx, sy] = shake(t, cut, 0.14, 5)

  c.save()
  c.translate(sx, sy)

  // Dramatic macro sunset-gold leaf blade silhouette!
  box(0, 0, W, H, vertical(0, 270, '#140826', '#691b42', '#ff8c38', '#ffe478'))
  // Giant sweeping emerald jungle leaf across lower half
  poly(
    [
      [-10, 174],
      [180, 148],
      [370, 168],
      [370, 270],
      [-10, 270],
    ],
    vertical(148, 270, '#2ea848', '#155427', '#082411'),
    INK,
    2.6,
  )
  line(-10, 186, 370, 182, '#62e06e', 3)

  const balls: readonly [number, number][] = [
    [76, 98],
    [180, 56],
    [284, 98],
  ]

  // Badass giant emerald Praying Mantis hero standing center-foreground!
  function mantis(mx: number, my: number, strike: boolean) {
    c.save()
    c.translate(mx, my)
    // Sleek emerald abdomen & praying mantis legs
    oval(0, 24, 16, 26, '#3cd452', INK, 2.2)
    line(-12, 26, -34, 48, INK, 6)
    line(-12, 26, -34, 48, '#3cd452', 3)
    line(12, 26, 34, 48, INK, 6)
    line(12, 26, 34, 48, '#3cd452', 3)
    // Tall slender thorax
    line(0, 8, 0, -24, INK, 12)
    line(0, 8, 0, -24, '#56e868', 7)
    // Iconic triangular mantis head + glowing compound eyes + sweeping antennae!
    poly(
      [
        [-16, -36],
        [16, -36],
        [0, -18],
      ],
      '#78ff7a',
      INK,
      2.2,
    )
    oval(-13, -35, 6.5, 6.5, '#ffe84d', INK, 1.6)
    oval(13, -35, 6.5, 6.5, '#ffe84d', INK, 1.6)
    oval(-13, -35, 2, 2, INK)
    oval(13, -35, 2, 2, INK)
    line(-8, -38, -26, -58, '#78ff7a', 2)
    line(8, -38, 26, -58, '#78ff7a', 2)
    // Razor-sharp gleaming scythe forelegs!
    for (const s of [-1, 1]) {
      const ang = strike ? s * 0.95 : s * 0.25
      c.save()
      c.translate(s * 6, -12)
      c.rotate(ang)
      poly(
        [
          [0, 0],
          [s * 26, -16],
          [s * 44, 6],
          [s * 22, -2],
        ],
        '#b8ff99',
        INK,
        2,
      )
      c.restore()
    }
    c.restore()
  }

  if (t < cut) {
    // Act 1: Three smug bowling balls rolling in on the calm meditating mantis!
    const u = sat(t / cut)
    for (let i = 0; i < 3; i++) {
      const [bx, by] = balls[i]
      ball(mix(bx + (i - 1) * 45, bx, u), by, 24, {
        colors: ['#e6f8ff', '#45a8ff', '#163f94', '#08153d'],
        face: 'smug',
      })
    }
    mantis(180, 128, false)
  } else {
    // Act 2-3: Triple glowing emerald samurai slash arcs! All 3 balls slide cleanly apart in halves revealing "X X X"!
    const dt = sat((t - cut) / 0.56)
    const slip = ease(sat((dt - 0.08) * 2.4)) * 14

    // Three cleanly halved bowling balls sliding smoothly apart revealing glowing gold X cores!
    for (let i = 0; i < 3; i++) {
      const [bx, by] = balls[i]
      for (const side of [-1, 1]) {
        c.save()
        c.translate(bx + side * slip * 0.65, by + side * slip)
        c.beginPath()
        if (side < 0) c.arc(0, 0, 24, PI * 0.85, PI * 1.85)
        else c.arc(0, 0, 24, -PI * 0.15, PI * 0.85)
        c.closePath()
        k.paint(side < 0 ? '#45a8ff' : '#1b4ba8', INK, 2.2)
        c.restore()
      }
      if (dt > 0.16) {
        label('X', bx, by + 1, 22, gold, 32, 'Impact, sans-serif', INK)
      }
    }

    // Badass mantis holding cool samurai finish pose!
    mantis(180, 134, dt < 0.28)

    // Razor-sharp glowing emerald samurai slash ribbons (NO generic starburst!)
    if (dt < 0.22) {
      const f = 1 - dt / 0.22
      for (const [bx, by] of balls) {
        line(bx - 38, by + 22, bx + 38, by - 22, `rgba(120,255,150,${f})`, 8 * f)
        line(bx - 38, by + 22, bx + 38, by - 22, `rgba(255,255,255,${f})`, 3 * f)
      }
    }
  }
  c.restore()
}

const SCENES = [
  sceneDeathRoll,
  sceneDungBall,
  sceneZooBreak,
  sceneMascotRage,
  sceneSwallowed,
  sceneShockValue,
  sceneStampede,
  sceneSharkWeek,
  sceneSqueezed,
  sceneSwarmed,
  sceneApexFlop,
  scenePiranha,
  sceneEagleDrop,
  sceneHippoTank,
  sceneMantisCut,
] as const

export function renderJungle(c: CanvasRenderingContext2D, index: number, t: number): void {
  const len = SCENES.length
  const i = ((Math.trunc(index) % len) + len) % len
  const u = sat(Number.isFinite(t) ? t : 0)
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.fillStyle = INK
  c.fillRect(0, 0, W, H)
  const kit = makeKit(c)
  SCENES[i](c, kit, u)
  c.restore()
}
