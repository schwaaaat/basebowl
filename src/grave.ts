import {broadcastArt, sat, ease, mix, dark, white, gold, mint, black} from './broadcastArt'

/** Morgue-ward CRT shorts. 360×270, t in 0..1 over 4s. Lead stamps the punchline. */
export const grave = [
  {title:'FLATLINE', cue:'death', sound:'bell'},
  {title:'CODE BLUE', cue:'death', sound:'zap'},
  {title:'GRAVE ERROR', cue:'out', sound:'whoosh'},
  {title:'LAST RITES', cue:'out', sound:'bell'},
  {title:'COLD STORAGE', cue:'foul', sound:'glass'},
  {title:'WRONG CHART', cue:'miss', sound:'pop'},
  {title:'NIGHT SHIFT', cue:'whiff', sound:'ghost'},
  {title:'HOLY DIP', cue:'safe', sound:'splash'},
  {title:'DEAD WEIGHT', cue:'safe', sound:'bounce'},
  {title:'SAWED OFF', cue:'split', sound:'saw'},
  {title:'ALL SOULS', cue:'clear', sound:'boom'},
  {title:'HOUSE CALL', cue:'fielderDown', sound:'crash'},
] as const

const {sin, cos, PI, abs, min} = Math
const PIN = 'M-11 -24 C-18 -9 -5 -7 -8 6 C-11 17 -24 28 -13 44 Q0 49 13 44 C24 28 11 17 8 6 C5 -7 18 -9 11 -24 Q0 -30 -11 -24Z'
type Mood = 'ok'|'shock'|'dead'|'angry'|'dizzy'|'happy'|'pain'|'smug'
type Art = ReturnType<typeof broadcastArt>
type Tint = readonly [string, string, string, string]

const IVORY: Tint = ['#fff8e0', '#e8c56a', '#8a5a22', '#3a2410']
const RESIN: Tint = ['#d8f4ff', '#3aa0d8', '#14507a', '#071828']
const NIGHT: Tint = ['#c8d0ff', '#5a4aaa', '#241848', '#0a0818']
const LIME: Tint = ['#f4ffd0', '#8ad44a', '#2a6a22', '#0c2810']
const ROSE: Tint = ['#ffe0ea', '#e06080', '#7a2040', '#2a0818']
const BONE: Tint = ['#fffef4', '#e8e0c8', '#9a9078', '#3a3428']

const ramp = (t: number, a: number, b: number) => ease((t - a) / (b - a || 1))
const span = (t: number, a: number, b: number) => sat((t - a) / (b - a || 1))
const hold = (t: number) => t >= .6

function ball(c: CanvasRenderingContext2D, a: Art, x: number, y: number, r: number, rot: number, look: number, mood: Mood, tint: Tint = IVORY) {
  const {transform, oval, path, radial, line} = a
  transform(x, y, 1, rot)
  oval(0, 0, r, r, radial(-r * .34, -r * .38, r * 1.55, tint[0], tint[1], tint[2], tint[3]), black, 2.4)
  path(`M${-r * .52} ${-r * .42} Q${-r * .18} ${-r * .72} ${r * .08} ${-r * .62}`, null, '#ffffffb0', r * .13)
  const eyeY = -r * .1
  const er = r * .23
  for (const s of [-1, 1]) {
    oval(s * r * .32, eyeY, er, er * 1.12, white, black, 1.3)
    if (mood === 'dead') {
      line(s * r * .32 - er * .55, eyeY - er * .55, s * r * .32 + er * .55, eyeY + er * .55, black, 2)
      line(s * r * .32 + er * .55, eyeY - er * .55, s * r * .32 - er * .55, eyeY + er * .55, black, 2)
    } else if (mood === 'dizzy') {
      oval(s * r * .32, eyeY, er * .55, er * .55, null, black, 1.4)
      oval(s * r * .32 + look * 2, eyeY, er * .22, er * .22, black)
    } else if (mood === 'happy' || mood === 'smug') {
      path(`M${s * r * .32 - er * .55} ${eyeY + er * .1} Q${s * r * .32} ${eyeY - er * .55} ${s * r * .32 + er * .55} ${eyeY + er * .1}`, null, black, 2)
    } else {
      const px = s * r * .32 + look * r * .08
      const py = eyeY + (mood === 'shock' || mood === 'pain' ? -r * .04 : r * .03)
      oval(px, py, er * .38, er * .48, black)
      oval(px - er * .12, py - er * .16, er * .12, er * .12, white)
    }
  }
  if (mood === 'shock') oval(0, r * .28, r * .16, r * .2, black)
  else if (mood === 'dead') line(-r * .18, r * .3, r * .18, r * .3, black, 2)
  else if (mood === 'angry') path(`M${-r * .22} ${r * .34} Q0 ${r * .18} ${r * .22} ${r * .34}`, null, black, 2.2)
  else if (mood === 'pain') path(`M${-r * .2} ${r * .36} Q0 ${r * .22} ${r * .2} ${r * .36}`, null, black, 2)
  else if (mood === 'happy' || mood === 'smug') path(`M${-r * .22} ${r * .24} Q0 ${r * .42} ${r * .22} ${r * .24}`, null, black, 2.2)
  else if (mood === 'dizzy') oval(0, r * .3, r * .12, r * .1, black)
  else path(`M${-r * .16} ${r * .28} Q0 ${r * .36} ${r * .16} ${r * .28}`, null, black, 1.8)
  oval(-r * .2, r * .52, r * .09, r * .11, '#00000077')
  oval(r * .2, r * .52, r * .09, r * .11, '#00000077')
  oval(0, r * .62, r * .08, r * .1, '#00000066')
  c.restore()
}

function pin(c: CanvasRenderingContext2D, a: Art, x: number, y: number, s: number, rot: number, mood: Mood, body = '#f4efe0', stripe = '#d33143') {
  const {transform, oval, path, line, vertical} = a
  transform(x, y, s, rot)
  path(PIN, vertical(-28, 46, '#fffef6', body, '#c8c0a8'), black, 2)
  path('M-12 8 Q0 13 12 8 L13 14 Q0 19 -13 14Z', stripe, black, 1)
  path('M-14 18 Q0 24 14 18 L15 24 Q0 30 -15 24Z', stripe, black, 1)
  const eyeY = -12
  for (const sx of [-1, 1]) {
    oval(sx * 5.2, eyeY, 3.4, 3.8, white, black, 1)
    if (mood === 'dead') {
      line(sx * 5.2 - 2, eyeY - 2, sx * 5.2 + 2, eyeY + 2, black, 1.4)
      line(sx * 5.2 + 2, eyeY - 2, sx * 5.2 - 2, eyeY + 2, black, 1.4)
    } else if (mood === 'happy' || mood === 'smug') {
      path(`M${sx * 5.2 - 2.4} ${eyeY} Q${sx * 5.2} ${eyeY - 2.6} ${sx * 5.2 + 2.4} ${eyeY}`, null, black, 1.5)
    } else {
      oval(sx * 5.2 + (mood === 'shock' ? 0 : .4), eyeY + (mood === 'pain' ? -.6 : .4), 1.4, 1.7, black)
    }
  }
  if (mood === 'shock') oval(0, 1, 2.4, 3, black)
  else if (mood === 'angry') path('M-4 2 Q0 -1 4 2', null, black, 1.6)
  else if (mood === 'happy' || mood === 'smug') path('M-4 0 Q0 4 4 0', null, black, 1.6)
  else if (mood === 'dead') line(-3, 1, 3, 1, black, 1.4)
  else path('M-3 1 Q0 3 3 1', null, black, 1.3)
  c.restore()
}

function spark(c: CanvasRenderingContext2D, a: Art, x: number, y: number, t: number, n = 5) {
  for (let i = 0; i < n; i++) {
    const ang = t * 6 + i * (PI * 2 / n)
    a.transform(x + cos(ang) * 22, y - 18 + sin(ang) * 8, .55 + .15 * sin(t * 9 + i), ang)
    a.path('M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2Z', gold, black, 1)
    c.restore()
  }
}

function puff(a: Art, x: number, y: number, r: number, alpha: number) {
  if (r <= 0 || alpha <= 0) return
  a.oval(x, y, r, r * .72, `rgba(230,230,220,${alpha})`)
}

function floorBand(a: Art, y: number, ink: string) {
  a.box(0, y, 360, 270 - y, ink)
}

function shake(t: number, at: number, amp: number) {
  const u = span(t, at, at + .12)
  return u <= 0 || u >= 1 ? 0 : sin(u * 40) * amp * (1 - u)
}

function sceneFlatline(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#1a3a38', '#2f6a62', '#16302c'))
  box(0, 0, 360, 168, vertical(0, 168, '#d8f0e4', '#9ecfbf', '#6aa894'))
  floorBand(a, 168, '#3a5a52')
  for (let i = 0; i < 8; i++) line(0, 176 + i * 12, 360, 176 + i * 12, '#2a4840', 1)
  box(248, 36, 92, 70, '#0a1c18')
  box(252, 40, 84, 62, '#06241c')
  const beat = t < .42 ? sin(t * 28) * (t < .32 ? 10 : 10 * (1 - span(t, .32, .42))) : 0
  const flat = ramp(t, .42, .06)
  c.beginPath()
  for (let i = 0; i < 84; i++) {
    const x = 252 + i
    const pulse = t < .42 ? ((i + t * 80) % 18 < 3 ? beat : 0) : 0
    const y = 71 - pulse * (1 - flat)
    if (i === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  }
  a.paint(null, '#5dff9a', 2)
  label('BPM', 268, 48, 9, '#5dff9a', 40, mono)
  box(42, 118, 150, 18, '#c8b48a')
  box(36, 128, 168, 28, '#efe6cc')
  box(36, 150, 168, 10, '#8a7050')
  box(188, 108, 22, 52, '#d8c8a0')
  const dead = t >= .45 && t < .58
  const sit = ramp(t, .58, .08)
  const by = mix(118, 96, sit) + (dead ? 6 : 0)
  const mood: Mood = t < .32 ? 'ok' : t < .45 ? 'pain' : t < .58 ? 'dead' : 'angry'
  ball(c, a, 118, by, 28, dead ? .4 : sit * -.08, sit, mood, IVORY)
  if (t < .58) {
    path('M78 128 Q118 118 158 128 L162 150 L74 150Z', '#7ec8b0', black, 1.5)
  }
  const nx = 214 + shake(t, .45, 4)
  pin(c, a, nx, 128, 1.05, t < .45 ? 0 : t < .58 ? -.2 : .12, t < .45 ? 'ok' : t < .58 ? 'shock' : 'pain', '#f7f1e4')
  oval(nx, 96, 10, 5, white, black, 1)
  path(`M${nx - 8} 96 L${nx} 86 L${nx + 8} 96Z`, white, black, 1)
  box(268, 128, 36, 28, '#2a2a28')
  box(272, 132, 28, 16, t > .58 ? '#c45a22' : '#4a4038')
  oval(286, 140, 5, 5, t > .58 ? '#ffcc66' : '#222')
  if (t > .58) {
    puff(a, 286, 118 - 8 * sin(t * 10), 8, .45)
    puff(a, 294, 108 - 6 * sin(t * 12), 6, .3)
    label('UNPLUGGED', 180, 28, 11, '#3a2410', 140, mono)
  }
  if (t >= .45 && t < .58) label('——', 294, 71, 14, '#5dff9a', 40, mono)
}

function sceneCodeBlue(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, radial, label, mono} = a
  const flash = t > .44 && t < .5 ? 1 - span(t, .44, .5) : 0
  box(0, 0, 360, 270, vertical(0, 270, '#1a1028', '#3a1830', '#120818'))
  box(0, 0, 360, 170, vertical(0, 170, mixHex('#2a4068', '#f0f4ff', flash), '#4a6088', '#243048'))
  floorBand(a, 170, '#1c2430')
  oval(180, 40, 70, 18, radial(180, 40, 70, '#fff6c0', '#fff6c000'))
  box(70, 128, 220, 16, '#8aa0b8')
  box(62, 140, 236, 18, '#d0d8e0')
  box(78, 156, 16, 22, '#667')
  box(266, 156, 16, 22, '#667')
  const zap = ramp(t, .44, .05)
  const fly = span(t, .45, .58)
  const stuck = t >= .5 && t < .58
  const down = ramp(t, .58, .08)
  let bx = 180, by = 112, br = 26, brot = 0
  let mood: Mood = t < .44 ? 'dead' : 'shock'
  if (stuck) {
    by = mix(112, 48, ease(span(t, .45, .5)))
    br = mix(26, 34, ease(span(t, .48, .52)))
    brot = fly * 2
  } else if (t >= .58) {
    by = mix(48, 108, down)
    br = mix(34, 26, down)
    mood = down < 1 ? 'dizzy' : 'pain'
    brot = (1 - down) * 3
  }
  ball(c, a, bx + shake(t, .45, 6), by, br, brot, 0, mood, RESIN)
  if (t >= .58) spark(c, a, 180, 96, t, 4)
  pin(c, a, 78, 132, 1.1, -.15, t < .44 ? 'ok' : t < .58 ? 'shock' : 'happy')
  pin(c, a, 282, 132, 1.1, .15, t < .44 ? 'ok' : t < .58 ? 'shock' : 'happy')
  const paddleY = t < .44 ? 118 : 118 - zap * 18
  for (const s of [-1, 1]) {
    line(180 + s * 70, 128, 180 + s * 28, paddleY, '#333', 4)
    oval(180 + s * 26, paddleY, 10, 7, '#c8d0d8', black, 1.5)
  }
  if (t > .44 && t < .52) {
    for (let i = 0; i < 7; i++) {
      const x = 150 + i * 10
      line(x, 70, x + 6, 100, gold, 2)
    }
    oval(180, 80, 40, 24, radial(180, 80, 40, '#fff8a0', '#ffe04000'))
  }
  box(300, 88, 44, 36, '#222')
  label(t < .45 ? 'CHG' : 'CLR', 322, 106, 12, t < .45 ? '#ff4455' : mint, 40, mono)
  if (hold(t)) label('STILL KICKING', 180, 28, 11, gold, 160, mono)
}

function mixHex(a: string, b: string, t: number) {
  const p = (h: string) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
  const A = p(a), B = p(b)
  const m = (i: number) => Math.round(mix(A[i], B[i], t)).toString(16).padStart(2, '0')
  return `#${m(0)}${m(1)}${m(2)}`
}

function sceneGraveError(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, radial, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#0a0820', '#1a1440', '#0c1810'))
  oval(292, 36, 22, 22, radial(292, 36, 22, '#fff6c8', '#e8d88800'))
  for (let i = 0; i < 18; i++) oval((i * 47) % 360, 18 + (i * 13) % 50, 1.2, 1.2, '#fff8d0')
  floorBand(a, 158, '#1a2814')
  path('M0 158 Q90 148 180 158 T360 158 L360 270 L0 270Z', '#243818')
  for (const [x, h] of [[48, 38], [92, 28], [300, 42], [332, 24]] as const) {
    box(x, 158 - h, 18, h, '#6a6a62')
    oval(x + 9, 158 - h, 9, 8, '#7a7a70', black, 1)
  }
  const hole = 48 + ramp(t, .2, .2) * 10
  oval(168, 168, hole, 14, '#0a0c08')
  const fall = span(t, .42, .58)
  const fallen = t >= .5
  const bx = mix(128, 168, ease(span(t, .28, .46)))
  const by = fallen ? mix(128, 176, ease(span(t, .46, .58))) : 128 + sin(t * 10) * 2
  if (!fallen || t < .56) {
    ball(c, a, bx, by, 26, fall * 1.4, 1, t < .42 ? 'ok' : t < .5 ? 'shock' : 'pain', NIGHT)
  } else {
    oval(168, 168, 22, 10, '#0a0c08')
    ball(c, a, 168, 164, 18, .2, 0, 'dizzy', NIGHT)
  }
  if (t > .46 && t < .62) {
    for (let i = 0; i < 10; i++) {
      const u = span(t, .46, .62)
      oval(168 + (i - 5) * 10, 160 - sin(u * PI) * (20 + i), 4, 3, '#5a4030')
    }
  }
  line(118, 118, 108, 168, '#6a4a28', 3)
  path('M100 168 L116 168 L112 180 L104 180Z', '#8a8a80', black, 1)
  pin(c, a, 250, 132, 1.15, t < .5 ? 0 : .08, t < .5 ? 'ok' : 'smug', '#efe8d8')
  if (hold(t)) {
    box(158, 148, 20, 14, '#c8b070')
    label('R.I.P.', 168, 155, 8, dark, 20, mono)
    label('PLOT TWIST', 180, 28, 11, '#e8d888', 140, mono)
  }
}

function sceneLastRites(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, radial, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#2a1020', '#5a1830', '#1a0810'))
  box(0, 0, 360, 172, vertical(0, 172, '#3a1830', '#6a2840', '#2a1020'))
  for (const x of [70, 180, 290]) {
    path(`M${x - 28} 28 L${x} 8 L${x + 28} 28 L${x + 28} 88 L${x - 28} 88Z`, '#1a2848', gold, 2)
    oval(x, 48, 10, 16, radial(x, 48, 16, '#ffe080', '#ff804000'))
  }
  floorBand(a, 172, '#3a2018')
  box(0, 172, 360, 8, '#6a4030')
  const sneeze = t > .42 && t < .52
  const bonk = t >= .5
  const bx = 150 + (sneeze ? 8 : 0)
  const by = bonk ? 128 : 122
  ball(c, a, bx, by, bonk ? 30 : 26, bonk ? .5 : 0, sneeze ? 1 : 0, t < .42 ? 'ok' : sneeze ? 'shock' : 'pain', IVORY)
  if (bonk) {
    oval(150, 86, 16, 5, null, gold, 2)
    spark(c, a, 150, 100, t, 4)
  }
  pin(c, a, 230, 128, 1.2, sneeze ? .25 : 0, t < .42 ? 'ok' : sneeze ? 'shock' : 'smug', '#f4ead8')
  path('M214 96 L230 78 L246 96Z', gold, black, 1.5)
  box(222, 94, 16, 8, gold)
  const swing = bonk ? sin(span(t, .5, .62) * PI) * .8 : sin(t * 3) * .08
  line(150, 20, 150 + sin(swing) * 40, 70, '#c8b070', 2)
  oval(150 + sin(swing) * 40, 78, 12, 10, gold, black, 1.5)
  if (sneeze) {
    for (let i = 0; i < 8; i++) oval(168 + i * 8, 118 - i * 2, 3, 2, '#c8f0ff')
  }
  if (hold(t)) label('BLESS YOU', 180, 28, 12, gold, 140, mono)
}

function sceneColdStorage(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#0a1828', '#1a3858', '#081018'))
  box(0, 0, 360, 176, vertical(0, 176, '#8ab0c8', '#4a7898', '#2a4860'))
  floorBand(a, 176, '#1a3040')
  for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
    const x = 28 + col * 80, y = 36 + row * 44
    box(x, y, 70, 36, '#9ab8c8')
    box(x + 4, y + 4, 62, 28, '#6a90a8')
    oval(x + 58, y + 18, 4, 4, '#d0e8f0', black, 1)
    label(String(row * 4 + col + 1).padStart(2, '0'), x + 22, y + 18, 10, '#d8eef8', 24, mono)
  }
  const slide = span(t, .18, .45)
  const slam = t >= .48
  const bx = mix(40, 188, ease(slide))
  const by = 168 - abs(sin(slide * 12)) * (slide < 1 ? 6 : 0)
  if (!slam) ball(c, a, bx, by, 24, slide * 6, 1, slide > .7 ? 'shock' : 'ok', RESIN)
  const drawerOpen = slam ? 0 : 18
  box(148, 124, 70, 36, '#9ab8c8')
  box(152, 128, 62, 28, '#1a2830')
  if (drawerOpen) box(152, 128, 62, 28, '#0a1820')
  if (slam) {
    box(148, 124, 70, 36, '#b8d0dc')
    oval(188, 142, 10, 8, '#d8f0ff', black, 1)
    ball(c, a, 188, 142, 8, 0, 0, 'shock', RESIN)
    label('06', 164, 142, 10, '#d8eef8', 24, mono)
  }
  for (let i = 0; i < 12; i++) {
    const fy = ((i * 19 + t * 40) % 160)
    oval(20 + i * 28, fy, 1.4, 1.4, '#e8f8ff')
  }
  if (hold(t)) {
    path('M210 118 L248 110 L252 128 L214 136Z', '#f0e8c8', black, 1)
    label('TOE TAG', 230, 123, 8, dark, 40, mono)
    label('CHILLED', 180, 28, 12, '#d8f0ff', 120, mono)
  }
}

function sceneWrongChart(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#203040', '#3a5868', '#182028'))
  box(0, 0, 360, 170, vertical(0, 170, '#f0e8c8', '#d8c898', '#b8a878'))
  floorBand(a, 170, '#6a5840')
  box(20, 40, 70, 90, '#c8b070')
  box(26, 46, 58, 78, '#efe6c8')
  label('CHART', 55, 58, 9, dark, 50, mono)
  const miss = t >= .44
  const pop = t >= .52
  ball(c, a, 200, 124, 28, 0, miss ? -1 : 0, t < .4 ? 'ok' : miss && !pop ? 'shock' : 'happy', LIME)
  pin(c, a, 108, 128, 1.15, miss ? .3 : 0, t < .44 ? 'ok' : pop ? 'dead' : 'pain', '#f7f1e4')
  oval(108, 96, 10, 5, white, black, 1)
  const sx = mix(128, miss ? 92 : 168, ease(span(t, .28, .46)))
  const sy = mix(110, miss ? 150 : 118, ease(span(t, .28, .46)))
  line(sx, sy, sx + 28, sy - 8, '#c8d0d8', 5)
  oval(sx + 30, sy - 9, 6, 4, '#e8eef4', black, 1)
  path(`M${sx + 36} ${sy - 10} L${sx + 48} ${sy - 12}`, null, '#88a', 1.5)
  if (pop) {
    for (let i = 0; i < 14; i++) {
      const ang = i * .45
      const u = span(t, .52, .7)
      oval(108 + cos(ang) * u * 50, 120 + sin(ang) * u * 36, 4, 3, i % 2 ? '#f7f1e4' : '#d33143')
    }
    pin(c, a, 108, 150, .55, 1.2, 'dead')
  }
  box(248, 88, 70, 50, white)
  box(252, 92, 62, 42, '#fff8e0')
  label(t < .5 ? 'PIN 4' : 'BALL', 283, 108, 11, dark, 50, mono)
  if (t > .5) label('UPSIDE', 283, 122, 9, '#a33', 50, mono)
  if (hold(t)) label('NEXT!', 180, 28, 12, dark, 80, mono)
}

function sceneNightShift(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, radial, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#080414', '#1a0a28', '#0a0810'))
  oval(300, 34, 18, 18, radial(300, 34, 18, '#f0e8c0', '#f0e8c000'))
  box(0, 150, 360, 120, '#1a1020')
  for (let i = 0; i < 6; i++) {
    box(20 + i * 58, 40, 10, 110, '#2a1830')
    path(`M${20 + i * 58} 40 L${25 + i * 58} 24 L${30 + i * 58} 40Z`, '#3a2040')
  }
  const whiff = t >= .42
  const garlic = t >= .52
  const swing = span(t, .3, .46)
  ball(c, a, 120, 128, 26, swing * 1.2, 1, !whiff ? 'ok' : garlic ? 'pain' : 'shock', ROSE)
  line(120, 128, 120 + cos(-.8 + swing * 2.2) * 40, 128 + sin(-.8 + swing * 2.2) * 40, '#6a4a28', 4)
  if (!whiff || t < .5) {
    pin(c, a, 230, 126, 1.2, 0, whiff ? 'smug' : 'ok', '#e8d8f0', '#6a2080')
    path('M210 118 Q230 150 250 118 L246 108 Q230 128 214 108Z', '#3a1048', black, 1.5)
    path('M222 100 L226 108 L230 100 L234 108 L238 100', null, white, 1.4)
  } else {
    const u = span(t, .5, .62)
    oval(230 + u * 40, 126 - u * 70, 10, 6, '#2a1838', black, 1)
    path(`M${220 + u * 40} ${126 - u * 70} Q${230 + u * 40} ${118 - u * 70} ${240 + u * 40} ${126 - u * 70}`, null, '#2a1838', 2)
  }
  if (garlic) {
    const gy = mix(40, 108, ease(span(t, .52, .6)))
    oval(120, gy, 16, 10, '#e8f0c8', black, 1)
    oval(112, gy + 2, 6, 5, '#d8e8a8')
    oval(128, gy + 2, 6, 5, '#d8e8a8')
    if (hold(t)) {
      puff(a, 120, 100, 10 + sin(t * 8) * 2, .35)
      label('GARLIC', 180, 28, 12, '#e8f0c8', 100, mono)
    }
  }
}

function sceneHolyDip(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, radial, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#1a2840', '#3a5070', '#182030'))
  box(0, 0, 360, 168, vertical(0, 168, '#d8c8a0', '#b8a070', '#8a7850'))
  path('M150 20 L180 4 L210 20 L210 70 L150 70Z', '#3a5080', gold, 2)
  oval(180, 40, 12, 18, radial(180, 40, 18, '#ffe8a0', '#ffe8a000'))
  floorBand(a, 168, '#5a4a30')
  oval(180, 158, 54, 16, '#6a5a40', black, 2)
  oval(180, 154, 46, 12, '#3a88b8')
  const chase = span(t, .12, .42)
  const dive = span(t, .42, .55)
  const up = ramp(t, .58, .08)
  let bx = mix(70, 168, ease(chase))
  let by = 124
  if (dive > 0 && t < .58) {
    bx = mix(168, 180, dive)
    by = mix(124, 158, ease(dive))
  } else if (t >= .58) {
    bx = 180
    by = mix(158, 132, up)
  }
  if (t < .5 || t >= .58) ball(c, a, bx, by, 24, dive * 1.5, 1, t < .42 ? 'shock' : t < .58 ? 'pain' : 'happy', IVORY)
  if (t >= .5 && t < .62) {
    for (let i = 0; i < 10; i++) oval(180 + (i - 5) * 8, 150 - sin(span(t, .5, .62) * PI) * (12 + i), 3, 4, '#8ad0f0')
  }
  const sx = mix(300, 230, ease(chase))
  pin(c, a, sx, 128, 1.15, t > .55 ? .4 : 0, t < .55 ? 'angry' : 'pain', BONE[0], '#888')
  if (t > .55) {
    puff(a, sx, 108, 12, .5)
    puff(a, sx + 10, 98, 8, .35)
  }
  if (hold(t)) {
    oval(180, 108, 16, 5, null, gold, 2)
    label('SANCTUARY', 180, 28, 12, gold, 140, mono)
  }
}

function sceneDeadWeight(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#141820', '#2a3038', '#101418'))
  box(0, 0, 360, 170, vertical(0, 170, '#4a5458', '#3a4448', '#2a3236'))
  floorBand(a, 170, '#22282c')
  box(40, 70, 50, 90, '#3a4448')
  const open = ramp(t, .44, .08)
  const fly = span(t, .45, .6)
  box(150, 118, 110, 36, '#5a3a22')
  box(150, 118 - open * 28, 110, 10, '#6a4a2a')
  if (open > .4) box(156, 124, 98, 24, '#1a1010')
  const strain = t < .44
  const bx = strain ? 118 : mix(118, 70, ease(fly))
  const by = strain ? 124 - sin(t * 14) * 2 : 124 - sin(min(1, fly) * PI) * 50 + (fly > .7 ? (fly - .7) * 80 : 0)
  const landed = t >= .58
  ball(c, a, landed ? 78 : bx, landed ? 128 : by, 26, landed ? .3 : fly * 4, strain ? 1 : -1, strain ? 'pain' : landed ? 'dizzy' : 'shock', IVORY)
  if (landed) spark(c, a, 78, 108, t, 4)
  pin(c, a, 300, 132, 1.05, 0, t < .45 ? 'ok' : 'shock', '#efe8d8')
  if (hold(t)) {
    box(168, 128, 74, 16, '#c8b070')
    label('EMPTY', 205, 136, 10, dark, 60, mono)
    label('LIGHT LOAD', 180, 28, 12, '#e8d8b0', 140, mono)
  }
}

function sceneSawedOff(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#201018', '#401828', '#180c10'))
  box(0, 0, 360, 168, vertical(0, 168, '#4a2030', '#6a3040', '#3a1824'))
  floorBand(a, 168, '#2a1418')
  for (let i = 0; i < 9; i++) box(i * 40, 0, 20, 168, i % 2 ? '#0000' : '#ffffff08')
  const cut = span(t, .38, .52)
  const open = ramp(t, .52, .1)
  box(90, 108, 180, 50, '#6a3a22')
  box(90, 100, 180, 12, '#8a4a2a')
  if (cut > 0) {
    const gap = cut * 16
    box(176 - gap, 96, 8, 70, '#1a1010')
    line(180, 70, 180, 70 + cut * 90, '#c8d0d8', 3)
    for (let i = 0; i < 6; i++) line(176, 78 + i * 10, 184, 82 + i * 10, '#889', 1)
  }
  if (t < .52) ball(c, a, 180, 118, 22, 0, 0, cut > .3 ? 'shock' : 'ok', IVORY)
  else {
    ball(c, a, 130 - open * 20, 118, 20, -.2, -1, 'happy', IVORY)
    ball(c, a, 230 + open * 20, 118, 20, .2, 1, 'happy', IVORY)
  }
  pin(c, a, 300, 130, 1.1, 0, t < .5 ? 'ok' : 'smug', '#f4ead8')
  path('M286 108 L300 92 L314 108Z', '#222', black, 1)
  if (hold(t)) label('TA-DA', 180, 28, 13, gold, 80, mono)
}

function sceneAllSouls(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, radial, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#100818', '#281838', '#0c1010'))
  oval(60, 32, 16, 16, radial(60, 32, 16, '#f0e0a8', '#f0e0a800'))
  floorBand(a, 160, '#1a2018')
  const boom = t >= .45
  const gone = ramp(t, .45, .14)
  for (let i = 0; i < 10; i++) {
    const col = i % 4, row = Math.floor(i / 4)
    const x = 150 + col * 36 - row * 8, y = 78 + row * 32
    if (!boom || gone < .85) {
      const fade = boom ? 1 - gone : 1
      c.save()
      c.globalAlpha = fade
      pin(c, a, x, y + (boom ? gone * 20 : sin(t * 4 + i) * 2), .72, boom ? gone * (i - 5) * .2 : 0, boom ? 'shock' : 'ok', '#d8f0d0', '#6aaa70')
      c.restore()
    } else {
      oval(x, 70 - gone * 20, 8, 3, null, gold, 1.4)
    }
  }
  const roll = span(t, .18, .45)
  const bx = mix(40, 168, ease(roll))
  ball(c, a, bx, 140, 26, roll * 8, 1, t < .45 ? 'ok' : 'happy', LIME)
  if (t > .44 && t < .58) {
    oval(180, 110, 20 + span(t, .44, .58) * 80, 16 + span(t, .44, .58) * 50, radial(180, 110, 80, '#fff8c0', '#ffaa4000'))
  }
  if (hold(t)) label('REQUIEM', 180, 28, 12, '#d8f0d0', 120, mono)
}

function sceneHouseCall(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#182028', '#304050', '#101418'))
  box(0, 0, 360, 168, vertical(0, 168, '#e8d8b8', '#c8b890', '#a89870'))
  floorBand(a, 168, '#6a5840')
  box(230, 100, 100, 50, '#efe6cc')
  box(224, 92, 112, 14, '#c8b48a')
  pin(c, a, 280, 118, 1, 0, t < .5 ? 'pain' : 'happy', '#f4ead8')
  const slip = span(t, .32, .48)
  const crash = t >= .45
  const bx = mix(50, crash ? 250 : 160, ease(slip))
  const by = crash ? mix(124, 108, ease(span(t, .45, .55))) : 124 - abs(sin(slip * 10)) * 4
  if (!hold(t) || t < .62) {
    ball(c, a, bx, by, 24, crash ? 1.2 : slip * 2, 1, crash ? 'dizzy' : slip > .6 ? 'shock' : 'ok', RESIN)
  }
  box(150, 150, 28, 16, '#e8c040')
  label('WET', 164, 158, 8, dark, 24, mono)
  if (hold(t)) {
    ball(c, a, 200, 128, 24, .4, 0, 'dizzy', RESIN)
    spark(c, a, 200, 108, t, 4)
    path('M188 108 Q200 96 212 108', null, white, 3)
    pin(c, a, 280, 118, 1, 0, 'smug', '#f4ead8')
    box(300, 88, 36, 28, white)
    label('Rx', 318, 102, 12, dark, 30, mono)
    label('BED REST', 180, 28, 12, dark, 120, mono)
  }
}

const SCENES = [
  sceneFlatline, sceneCodeBlue, sceneGraveError, sceneLastRites,
  sceneColdStorage, sceneWrongChart, sceneNightShift, sceneHolyDip,
  sceneDeadWeight, sceneSawedOff, sceneAllSouls, sceneHouseCall,
]

export function renderGrave(c: CanvasRenderingContext2D, index: number, t: number): void {
  c.save()
  c.lineJoin = c.lineCap = 'round'
  const i = ((index % SCENES.length) + SCENES.length) % SCENES.length
  SCENES[i](c, sat(t))
  c.restore()
}
