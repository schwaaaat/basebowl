import {broadcastArt, sat, ease, mix, dark, white, gold, black} from './broadcastArt'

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

const {sin, cos, PI, abs} = Math
const PIN = 'M-13 -30 C-22 -12 -6 -9 -10 7 C-14 20 -30 34 -16 54 Q0 60 16 54 C30 34 14 20 10 7 C6 -9 22 -12 13 -30 Q0 -37 -13 -30Z'
type Mood = 'ok'|'shock'|'dead'|'angry'|'dizzy'|'happy'|'pain'|'smug'
type Art = ReturnType<typeof broadcastArt>
type Tint = readonly [string, string, string, string]

const IVORY: Tint = ['#fff8e0', '#e8c56a', '#8a5a22', '#3a2410']
const RESIN: Tint = ['#d8f4ff', '#3aa0d8', '#14507a', '#071828']
const NIGHT: Tint = ['#c8d0ff', '#5a4aaa', '#241848', '#0a0818']
const LIME: Tint = ['#f4ffd0', '#8ad44a', '#2a6a22', '#0c2810']
const ROSE: Tint = ['#ffe0ea', '#e06080', '#7a2040', '#2a0818']

const ramp = (t: number, a: number, b: number) => ease((t - a) / (b - a || 1))
const span = (t: number, a: number, b: number) => sat((t - a) / (b - a || 1))

function ball(c: CanvasRenderingContext2D, a: Art, x: number, y: number, r: number, rot: number, look: number, mood: Mood, tint: Tint = IVORY) {
  const {transform, oval, path, radial, line} = a
  transform(x, y, 1, rot)
  oval(2, r * .92, r * .78, r * .18, '#00000055')
  oval(0, 0, r, r, radial(-r * .34, -r * .38, r * 1.55, tint[0], tint[1], tint[2], tint[3]), black, 2.6)
  path(`M${-r * .52} ${-r * .42} Q${-r * .18} ${-r * .72} ${r * .08} ${-r * .62}`, null, '#ffffffb0', r * .13)
  const eyeY = -r * .1
  const er = r * .24
  for (const s of [-1, 1]) {
    oval(s * r * .32, eyeY, er, er * 1.12, white, black, 1.4)
    if (mood === 'dead') {
      line(s * r * .32 - er * .55, eyeY - er * .55, s * r * .32 + er * .55, eyeY + er * .55, black, 2.2)
      line(s * r * .32 + er * .55, eyeY - er * .55, s * r * .32 - er * .55, eyeY + er * .55, black, 2.2)
    } else if (mood === 'dizzy') {
      oval(s * r * .32, eyeY, er * .55, er * .55, null, black, 1.5)
      oval(s * r * .32 + look * 2, eyeY, er * .22, er * .22, black)
    } else if (mood === 'happy' || mood === 'smug') {
      path(`M${s * r * .32 - er * .55} ${eyeY + er * .1} Q${s * r * .32} ${eyeY - er * .55} ${s * r * .32 + er * .55} ${eyeY + er * .1}`, null, black, 2.2)
    } else {
      const px = s * r * .32 + look * r * .08
      const py = eyeY + (mood === 'shock' || mood === 'pain' ? -r * .04 : r * .03)
      oval(px, py, er * .38, er * .48, black)
      oval(px - er * .12, py - er * .16, er * .12, er * .12, white)
    }
  }
  if (mood === 'shock') oval(0, r * .3, r * .16, r * .22, black)
  else if (mood === 'dead') {
    line(-r * .2, r * .32, r * .2, r * .32, black, 2.2)
    path(`M${r * .08} ${r * .32} Q${r * .16} ${r * .5} ${r * .02} ${r * .52}`, '#e07070', black, 1)
  } else if (mood === 'angry') path(`M${-r * .24} ${r * .36} Q0 ${r * .18} ${r * .24} ${r * .36}`, null, black, 2.4)
  else if (mood === 'pain') path(`M${-r * .22} ${r * .38} Q0 ${r * .22} ${r * .22} ${r * .38}`, null, black, 2.2)
  else if (mood === 'happy' || mood === 'smug') path(`M${-r * .24} ${r * .24} Q0 ${r * .44} ${r * .24} ${r * .24}`, null, black, 2.4)
  else if (mood === 'dizzy') oval(0, r * .32, r * .13, r * .11, black)
  else path(`M${-r * .18} ${r * .3} Q0 ${r * .38} ${r * .18} ${r * .3}`, null, black, 2)
  oval(-r * .2, r * .54, r * .09, r * .11, '#00000077')
  oval(r * .2, r * .54, r * .09, r * .11, '#00000077')
  oval(0, r * .64, r * .08, r * .1, '#00000066')
  c.restore()
}

function pin(c: CanvasRenderingContext2D, a: Art, x: number, y: number, s: number, rot: number, mood: Mood, body = '#f4efe0', stripe = '#d33143') {
  const {transform, oval, path, line, vertical} = a
  transform(x, y, s, rot)
  oval(2, 56, 16, 5, '#00000044')
  path(PIN, vertical(-34, 56, '#fffef6', body, '#c8c0a8'), black, 2.2)
  path('M-14 10 Q0 16 14 10 L16 17 Q0 23 -16 17Z', stripe, black, 1)
  path('M-17 22 Q0 29 17 22 L18 29 Q0 36 -18 29Z', stripe, black, 1)
  for (const sx of [-1, 1]) {
    oval(sx * 6.2, -14, 4, 4.5, white, black, 1.1)
    if (mood === 'dead') {
      line(sx * 6.2 - 2.4, -16.4, sx * 6.2 + 2.4, -11.6, black, 1.5)
      line(sx * 6.2 + 2.4, -16.4, sx * 6.2 - 2.4, -11.6, black, 1.5)
    } else if (mood === 'happy' || mood === 'smug') {
      path(`M${sx * 6.2 - 2.8} -14 Q${sx * 6.2} -17.2 ${sx * 6.2 + 2.8} -14`, null, black, 1.6)
    } else {
      oval(sx * 6.2 + (mood === 'shock' ? 0 : .5), -14 + (mood === 'pain' ? -.7 : .5), 1.6, 2, black)
    }
  }
  if (mood === 'shock') oval(0, 1, 2.8, 3.4, black)
  else if (mood === 'angry') path('M-5 3 Q0 -1 5 3', null, black, 1.7)
  else if (mood === 'happy' || mood === 'smug') path('M-5 0 Q0 5 5 0', null, black, 1.7)
  else if (mood === 'dead') line(-4, 2, 4, 2, black, 1.5)
  else if (mood === 'pain') path('M-4 4 Q0 1 4 4', null, black, 1.5)
  else path('M-3.5 1.5 Q0 3.5 3.5 1.5', null, black, 1.4)
  c.restore()
}

function spark(c: CanvasRenderingContext2D, a: Art, x: number, y: number, t: number, n = 5) {
  for (let i = 0; i < n; i++) {
    const ang = t * 6 + i * (PI * 2 / n)
    a.transform(x + cos(ang) * 28, y - 22 + sin(ang) * 10, .7 + .18 * sin(t * 9 + i), ang)
    a.path('M0 -8 L2.2 -2.2 L8 0 L2.2 2.2 L0 8 L-2.2 2.2 L-8 0 L-2.2 -2.2Z', gold, black, 1)
    c.restore()
  }
}

function puff(a: Art, x: number, y: number, r: number, alpha: number) {
  if (r <= 0 || alpha <= 0) return
  a.oval(x, y, r, r * .72, `rgba(230,230,220,${alpha})`)
}

function shake(t: number, at: number, amp: number) {
  const u = span(t, at, at + .12)
  return u <= 0 || u >= 1 ? 0 : sin(u * 40) * amp * (1 - u)
}

function sceneFlatline(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#1a3a38', '#2f6a62', '#16302c'))
  box(0, 0, 360, 188, vertical(0, 188, '#d8f0e4', '#9ecfbf', '#6aa894'))
  box(0, 188, 360, 82, '#3a5a52')
  for (let i = 0; i < 6; i++) line(0, 196 + i * 12, 360, 196 + i * 12, '#2a4840', 1)
  box(236, 28, 108, 78, '#0a1c18')
  box(242, 34, 96, 66, '#06241c')
  const dying = span(t, .28, .44)
  const flat = t >= .45 && t < .58
  const spike = t >= .58
  c.beginPath()
  for (let i = 0; i < 96; i++) {
    const x = 242 + i
    let y = 68
    if (!flat) {
      const beat = ((i + t * 90) % 20)
      const amp = spike ? 16 : 11 * (1 - dying)
      if (beat < 3) y -= amp
      else if (beat < 5) y += amp * .35
    }
    if (i === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  }
  a.paint(null, spike ? '#ffe066' : '#5dff9a', 2.2)
  label('BPM', 258, 44, 10, spike ? '#ffe066' : '#5dff9a', 40, mono)
  box(28, 128, 176, 22, '#c8b48a')
  box(22, 142, 196, 36, '#efe6cc')
  box(22, 172, 196, 12, '#8a7050')
  box(198, 112, 28, 72, '#d8c8a0')
  const dead = t >= .45 && t < .58
  const sit = ramp(t, .58, .66)
  const by = mix(124, 98, sit) + (dead ? 8 : 0)
  const mood: Mood = t < .28 ? 'ok' : t < .45 ? 'pain' : t < .58 ? 'dead' : 'angry'
  ball(c, a, 112, by, 34, dead ? .55 : sit * -.1, sit, mood, IVORY)
  if (t < .58) path('M62 136 Q112 122 164 136 L170 168 L56 168Z', '#7ec8b0', black, 1.6)
  if (sit > 0) {
    oval(148, 108, 10, 8, '#f4efe0', black, 1.4)
    path('M156 104 Q168 100 166 112', null, black, 1.6)
    if (sit > .6) {
      for (let i = 0; i < 5; i++) oval(158 + i * 5, 96 - i * 4 - sin(t * 14 + i) * 3, 2.2, 2.2, '#6a3a18')
    }
  }
  const nx = 214 + shake(t, .45, 5)
  pin(c, a, nx, 132, 1.28, t < .45 ? 0 : t < .58 ? -.22 : .14, t < .45 ? 'ok' : t < .58 ? 'shock' : 'pain')
  oval(nx, 92, 12, 6, white, black, 1.1)
  path(`M${nx - 10} 92 L${nx} 80 L${nx + 10} 92Z`, white, black, 1.1)
  box(268, 148, 48, 34, '#2a2a28')
  box(274, 154, 36, 18, t > .58 ? '#c45a22' : '#4a4038')
  oval(292, 163, 6, 6, t > .58 ? '#ffcc66' : '#222')
  const yanked = ramp(t, .52, .60)
  line(214, 150, mix(268, 230, yanked), mix(166, 178, yanked), '#222', 2)
  if (t > .58) {
    puff(a, 292, 136 - 10 * sin(t * 10), 10, .5)
    puff(a, 304, 122 - 8 * sin(t * 12), 7, .35)
  }
}

function sceneCodeBlue(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, radial, label, mono} = a
  const flash = t > .44 && t < .5 ? 1 - span(t, .44, .5) : 0
  box(0, 0, 360, 270, vertical(0, 270, '#1a1028', '#3a1830', '#120818'))
  box(0, 0, 360, 188, vertical(0, 188, flash > .4 ? '#e8f0ff' : '#2a4068', '#4a6088', '#243048'))
  box(0, 188, 360, 82, '#1c2430')
  oval(180, 36, 78, 20, radial(180, 36, 78, '#fff6c0', '#fff6c000'))
  box(58, 138, 244, 18, '#8aa0b8')
  box(50, 152, 260, 20, '#d0d8e0')
  box(70, 170, 18, 24, '#667')
  box(272, 170, 18, 24, '#667')
  const stuck = t >= .48 && t < .6
  const down = ramp(t, .6, .68)
  let by = 118, br = 32, brot = 0
  let mood: Mood = t < .44 ? 'dead' : 'shock'
  if (stuck) {
    by = mix(118, 52, ease(span(t, .45, .5)))
    br = mix(32, 40, ease(span(t, .48, .52)))
    brot = span(t, .45, .58) * 1.4
  } else if (t >= .6) {
    by = mix(52, 112, down)
    br = mix(40, 32, down)
    mood = down < 1 ? 'dizzy' : 'pain'
    brot = (1 - down) * 2.4
  }
  ball(c, a, 180 + shake(t, .45, 7), by, br, brot, 0, mood, RESIN)
  if (t >= .6) {
    spark(c, a, 180, by - 16, t, 5)
    puff(a, 168, by - 40 - sin(t * 9) * 4, 9, .4)
    puff(a, 196, by - 46 - sin(t * 11) * 4, 7, .3)
  }
  pin(c, a, 62, 136, 1.32, -.12, t < .44 ? 'ok' : t < .6 ? 'shock' : 'happy')
  pin(c, a, 298, 136, 1.32, .12, t < .44 ? 'ok' : t < .6 ? 'shock' : 'happy')
  const paddleY = t < .44 ? 122 : 122 - ramp(t, .44, .49) * 22
  if (t < .6) {
    for (const s of [-1, 1]) {
      line(180 + s * 86, 136, 180 + s * 34, paddleY, '#333', 5)
      oval(180 + s * 30, paddleY, 12, 8, '#c8d0d8', black, 1.6)
    }
  }
  if (t > .44 && t < .54) {
    for (let i = 0; i < 8; i++) line(148 + i * 10, 64, 154 + i * 10, 104, gold, 2.2)
    oval(180, 78, 48, 28, radial(180, 78, 48, '#fff8a0', '#ffe04000'))
  }
  box(292, 78, 52, 40, '#222')
  label(t < .45 ? 'CHG' : 'CLR', 318, 98, 13, t < .45 ? '#ff4455' : '#beff91', 44, mono)
}

function sceneGraveError(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, radial, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#0a0820', '#1a1440', '#0c1810'))
  oval(300, 34, 24, 24, radial(300, 34, 24, '#fff6c8', '#e8d88800'))
  for (let i = 0; i < 22; i++) oval((i * 47) % 360, 16 + (i * 13) % 54, 1.3, 1.3, '#fff8d0')
  box(0, 168, 360, 102, '#1a2814')
  path('M0 168 Q90 156 180 168 T360 168 L360 270 L0 270Z', '#243818')
  for (const [x, h] of [[36, 46], [78, 34], [292, 50], [328, 28]] as const) {
    box(x, 168 - h, 22, h, '#6a6a62')
    oval(x + 11, 168 - h, 11, 9, '#7a7a70', black, 1)
  }
  oval(168, 176, 58, 16, '#0a0c08')
  const walk = span(t, .16, .36)
  const drop = span(t, .38, .52)
  const bx = mix(108, 168, ease(walk))
  if (t < .38) {
    ball(c, a, bx, 132 + sin(t * 10) * 2, 32, walk * .4, 1, 'ok', NIGHT)
    line(bx - 18, 118, bx - 28, 176, '#6a4a28', 3.4)
    path(`M${bx - 36} 176 L${bx - 20} 176 L${bx - 24} 190 L${bx - 34} 190Z`, '#8a8a80', black, 1)
  } else if (drop < 1) {
    ball(c, a, mix(168, 168, drop), mix(132, 168, ease(drop)), 32 - drop * 6, drop * 1.6, 1, 'shock', NIGHT)
    oval(168, 176, 52, 13, '#0a0c08')
  } else {
    const peek = ramp(t, .52, .60)
    oval(168, 176, 52, 13, '#0a0c08')
    ball(c, a, 168, mix(176, 142, peek), 28, .1, 0, peek > .5 ? 'pain' : 'dizzy', NIGHT)
    line(142, 128, 136, 176, '#6a4a28', 3)
  }
  if (t > .42 && t < .62) {
    for (let i = 0; i < 12; i++) {
      const u = span(t, .46, .64)
      oval(168 + (i - 6) * 11, 168 - sin(u * PI) * (24 + i), 5, 3.4, '#5a4030')
    }
  }
  pin(c, a, 262, 136, 1.35, t < .5 ? 0 : .1, t < .5 ? 'ok' : 'smug')
  if (t >= .6) {
    box(196, 148, 32, 18, '#c8b070')
    label('RIP', 212, 157, 10, dark, 28, mono)
  }
}

function sceneLastRites(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, radial} = a
  box(0, 0, 360, 270, vertical(0, 270, '#2a1020', '#5a1830', '#1a0810'))
  box(0, 0, 360, 188, vertical(0, 188, '#3a1830', '#6a2840', '#2a1020'))
  for (const x of [70, 180, 290]) {
    path(`M${x - 32} 30 L${x} 8 L${x + 32} 30 L${x + 32} 96 L${x - 32} 96Z`, '#1a2848', gold, 2)
    oval(x, 52, 12, 18, radial(x, 52, 18, '#ffe080', '#ff804000'))
  }
  box(0, 188, 360, 82, '#3a2018')
  box(0, 188, 360, 8, '#6a4030')
  const sneeze = t > .42 && t < .52
  const bonk = t >= .5
  ball(c, a, 142 + (sneeze ? 10 : 0), bonk ? 136 : 128, bonk ? 36 : 32, bonk ? .7 : 0, sneeze ? 1 : 0, t < .42 ? 'ok' : sneeze ? 'shock' : 'pain', IVORY)
  if (bonk) {
    oval(142, 86, 20, 6, null, gold, 2.2)
    spark(c, a, 142, 104, t, 5)
  }
  pin(c, a, 248, 132, 1.4, sneeze ? .28 : 0, t < .42 ? 'ok' : sneeze ? 'shock' : 'smug', '#f4ead8')
  path('M228 96 L248 74 L268 96Z', gold, black, 1.6)
  box(238, 94, 20, 9, gold)
  const swing = bonk ? sin(span(t, .5, .64) * PI) * .95 : sin(t * 3) * .1
  line(142, 16, 142 + sin(swing) * 52, 68, '#c8b070', 2.4)
  oval(142 + sin(swing) * 52, 78, 14, 12, gold, black, 1.6)
  if (sneeze) {
    for (let i = 0; i < 10; i++) oval(168 + i * 9, 122 - i * 2.4, 3.4, 2.4, '#c8f0ff')
  }
}

function sceneColdStorage(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#0a1828', '#1a3858', '#081018'))
  box(0, 0, 360, 196, vertical(0, 196, '#8ab0c8', '#4a7898', '#2a4860'))
  box(0, 196, 360, 74, '#1a3040')
  for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
    const x = 22 + col * 84, y = 28 + row * 50
    const target = row === 2 && col === 1
    box(x, y, 74, 42, '#9ab8c8')
    box(x + 4, y + 4, 66, 34, target && t < .5 ? '#0a1820' : '#6a90a8')
    oval(x + 62, y + 21, 4.5, 4.5, '#d0e8f0', black, 1)
    label(String(row * 4 + col + 1).padStart(2, '0'), x + 24, y + 21, 11, '#d8eef8', 26, mono)
  }
  const slide = span(t, .16, .45)
  const slam = t >= .5
  if (!slam) {
    ball(c, a, mix(36, 148, ease(slide)), 176 - abs(sin(slide * 14)) * (slide < 1 ? 8 : 0), 28, slide * 7, 1, slide > .7 ? 'shock' : 'ok', RESIN)
  } else {
    box(106, 128, 74, 42, '#c8e0ec')
    oval(143, 149, 20, 16, '#d8f0ff', black, 1.4)
    ball(c, a, 143, 149, 16, 0, 0, 'shock', RESIN)
    path('M168 118 L214 108 L220 130 L174 140Z', '#f0e8c8', black, 1.2)
    label('TOE', 192, 124, 9, dark, 36, mono)
  }
  for (let i = 0; i < 16; i++) oval(16 + i * 22, ((i * 19 + t * 46) % 180), 1.5, 1.5, '#e8f8ff')
}

function sceneWrongChart(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#203040', '#3a5868', '#182028'))
  box(0, 0, 360, 188, vertical(0, 188, '#f0e8c8', '#d8c898', '#b8a878'))
  box(0, 188, 360, 82, '#6a5840')
  box(18, 36, 78, 100, '#c8b070')
  box(24, 42, 66, 88, '#efe6c8')
  label('CHART', 57, 56, 10, dark, 54, mono)
  const miss = t >= .44
  const pop = t >= .54
  ball(c, a, 214, 128, 34, 0, miss ? -1 : 0, t < .38 ? 'ok' : miss && !pop ? 'shock' : 'happy', LIME)
  if (!pop) {
    const swell = miss ? 1 + span(t, .46, .54) * .55 : 1
    pin(c, a, 96, 132, 1.35 * swell, miss ? .32 : 0, t < .44 ? 'ok' : 'pain')
    oval(96, 92, 12, 6, white, black, 1.1)
  } else {
    for (let i = 0; i < 16; i++) {
      const ang = i * .4
      const u = span(t, .54, .72)
      oval(96 + cos(ang) * u * 62, 124 + sin(ang) * u * 42, 5, 3.4, i % 2 ? '#f7f1e4' : '#d33143')
    }
    oval(96, 168, 28, 8, '#e8dcc0', black, 1.2)
    pin(c, a, 96, 158, .42, 1.3, 'dead')
  }
  const sx = mix(128, miss ? 78 : 176, ease(span(t, .26, .46)))
  const sy = mix(112, miss ? 158 : 122, ease(span(t, .26, .46)))
  if (!pop) {
    line(sx, sy, sx + 34, sy - 10, '#c8d0d8', 6)
    oval(sx + 36, sy - 11, 7, 5, '#e8eef4', black, 1)
    path(`M${sx + 44} ${sy - 12} L${sx + 58} ${sy - 14}`, null, '#88a', 1.8)
  }
  box(268, 78, 76, 58, white)
  box(272, 82, 68, 50, '#fff8e0')
  label(t < .5 ? 'PIN 4' : 'BALL', 306, 100, 12, dark, 56, mono)
  if (t > .5) label('UPSIDE', 306, 116, 10, '#a33', 56, mono)
}

function sceneNightShift(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, radial} = a
  box(0, 0, 360, 270, vertical(0, 270, '#080414', '#1a0a28', '#0a0810'))
  oval(308, 32, 20, 20, radial(308, 32, 20, '#f0e8c0', '#f0e8c000'))
  box(0, 168, 360, 102, '#1a1020')
  for (let i = 0; i < 6; i++) {
    box(18 + i * 60, 36, 12, 132, '#2a1830')
    path(`M${18 + i * 60} 36 L${24 + i * 60} 18 L${30 + i * 60} 36Z`, '#3a2040')
  }
  const whiff = t >= .42
  const garlic = t >= .54
  const swing = span(t, .28, .46)
  ball(c, a, 112, 132, 32, swing * 1.1, 1, !whiff ? 'ok' : garlic ? 'pain' : 'shock', ROSE)
  const stake = -1.15 + swing * 2.6
  line(112, 132, 112 + cos(stake) * 78, 132 + sin(stake) * 78, '#6a4a28', 7)
  path(`M${112 + cos(stake) * 78 - 5} ${132 + sin(stake) * 78} L${112 + cos(stake) * 92} ${132 + sin(stake) * 92} L${112 + cos(stake) * 78 + 5} ${132 + sin(stake) * 78}Z`, '#c8c0a8', black, 1.2)
  if (t < .5) {
    pin(c, a, 246, 128, 1.42, 0, whiff ? 'smug' : 'ok', '#e8d8f0', '#6a2080')
    path('M222 118 Q246 158 270 118 L264 106 Q246 132 228 106Z', '#3a1048', black, 1.6)
    path('M236 96 L240 106 L246 96 L252 106 L256 96', null, white, 1.6)
  } else {
    const u = span(t, .5, .64)
    const bx = mix(246, 300, ease(u))
    const by = mix(118, 42, ease(u))
    oval(bx, by, 28, 16, '#2a1838', black, 1.6)
    path(`M${bx - 34} ${by} Q${bx} ${by - 22} ${bx + 34} ${by}`, null, '#2a1838', 3.2)
    oval(bx - 8, by - 2, 3.4, 3.4, '#f0e8c0')
    oval(bx + 8, by - 2, 3.4, 3.4, '#f0e8c0')
  }
  if (garlic) {
    const gy = mix(22, 100, ease(span(t, .54, .62)))
    oval(112, gy, 24, 14, '#e8f0c8', black, 1.4)
    oval(100, gy + 4, 8, 7, '#d8e8a8')
    oval(124, gy + 4, 8, 7, '#d8e8a8')
    if (t >= .62) puff(a, 112, 88, 14 + sin(t * 8) * 2, .4)
  }
}

function sceneHolyDip(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, radial} = a
  box(0, 0, 360, 270, vertical(0, 270, '#1a2840', '#3a5070', '#182030'))
  box(0, 0, 360, 184, vertical(0, 184, '#d8c8a0', '#b8a070', '#8a7850'))
  path('M148 22 L180 4 L212 22 L212 78 L148 78Z', '#3a5080', gold, 2)
  oval(180, 44, 14, 20, radial(180, 44, 20, '#ffe8a0', '#ffe8a000'))
  box(0, 184, 360, 86, '#5a4a30')
  oval(180, 168, 62, 18, '#6a5a40', black, 2.2)
  oval(180, 162, 52, 14, '#3a88b8')
  const chase = span(t, .1, .4)
  const dive = span(t, .42, .52)
  const up = ramp(t, .56, .64)
  if (t < .52) {
    const x = mix(58, 180, ease(Math.max(chase, dive)))
    const y = t < .42 ? 122 - abs(sin(chase * 12)) * 6 : mix(108, 168, ease(dive))
    ball(c, a, x, y, 30, dive * 1.8, 1, 'shock', IVORY)
  } else if (t < .56) {
    for (let i = 0; i < 12; i++) oval(180 + (i - 6) * 9, 154 - sin(span(t, .52, .62) * PI) * (14 + i), 3.4, 4.4, '#8ad0f0')
  } else {
    ball(c, a, 168, mix(158, 112, up), 30, 0, 0, 'happy', IVORY)
    oval(168, mix(128, 76, up), 18, 5, null, gold, 2.2)
  }
  const sx = mix(310, 262, ease(chase)) + (t > .56 ? 18 : 0)
  pin(c, a, sx, 132, 1.35, t > .56 ? .45 : 0, t < .56 ? 'angry' : 'pain', '#fffef4', '#888')
  if (t > .56) {
    puff(a, sx, 108, 14, .55)
    puff(a, sx + 12, 96, 9, .38)
  }
}

function sceneDeadWeight(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#141820', '#2a3038', '#101418'))
  box(0, 0, 360, 188, vertical(0, 188, '#4a5458', '#3a4448', '#2a3236'))
  box(0, 188, 360, 82, '#22282c')
  box(28, 64, 58, 110, '#3a4448')
  const open = ramp(t, .42, .52)
  const fly = span(t, .45, .6)
  box(148, 124, 128, 42, '#5a3a22')
  box(154, 130, 116, 30, open > .2 ? '#1a1010' : '#4a2e1a')
  path(`M148 ${124 - open * 36} L276 ${124 - open * 36} L276 ${136 - open * 36} L148 ${136 - open * 36}Z`, '#6a4a2a', black, 1.6)
  if (open > .5) {
    box(168, 132, 88, 18, '#c8b070')
    label('EMPTY', 212, 141, 11, dark, 70, mono)
  }
  const strain = t < .44
  const landed = t >= .6
  const bx = strain ? 112 : mix(112, 64, ease(fly))
  const by = strain ? 128 - sin(t * 14) * 3 : 128 - sin(Math.min(1, fly) * PI) * 62
  ball(c, a, landed ? 70 : bx, landed ? 132 : by, 32, landed ? .35 : fly * 5, strain ? 1 : -1, strain ? 'pain' : landed ? 'dizzy' : 'shock', IVORY)
  if (landed) spark(c, a, 70, 108, t, 5)
  pin(c, a, 312, 136, 1.28, 0, t < .45 ? 'ok' : 'shock')
}

function sceneSawedOff(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, line, path, vertical} = a
  box(0, 0, 360, 270, vertical(0, 270, '#201018', '#401828', '#180c10'))
  box(0, 0, 360, 188, vertical(0, 188, '#4a2030', '#6a3040', '#3a1824'))
  box(0, 188, 360, 82, '#2a1418')
  for (let i = 0; i < 9; i++) box(i * 40, 0, 20, 188, i % 2 ? '#0000' : '#ffffff08')
  const cut = span(t, .36, .52)
  const open = ramp(t, .52, .62)
  box(78, 112, 200, 58, '#6a3a22')
  box(78, 102, 200, 14, '#8a4a2a')
  box(86, 120, 184, 42, '#3a2014')
  if (cut > 0 && t < .6) {
    line(178, 64, 178, 64 + cut * 100, '#c8d0d8', 3.4)
    for (let i = 0; i < 7; i++) line(174, 74 + i * 11, 182, 78 + i * 11, '#889', 1.2)
  }
  if (t < .52) ball(c, a, 178, 128, 28, 0, 0, cut > .25 ? 'shock' : 'ok', IVORY)
  else {
    box(78, 112, 92, 58, '#6a3a22')
    box(186, 112, 92, 58, '#6a3a22')
    ball(c, a, 118 - open * 16, 128, 26, -.25, -1, 'happy', IVORY)
    ball(c, a, 238 + open * 16, 128, 26, .25, 1, 'happy', IVORY)
  }
  pin(c, a, 312, 134, 1.3, 0, t < .5 ? 'ok' : 'smug', '#f4ead8')
  path('M296 108 L312 88 L328 108Z', '#222', black, 1.2)
}

function sceneAllSouls(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, vertical, radial} = a
  box(0, 0, 360, 270, vertical(0, 270, '#100818', '#281838', '#0c1010'))
  oval(52, 30, 18, 18, radial(52, 30, 18, '#f0e0a8', '#f0e0a800'))
  box(0, 176, 360, 94, '#1a2018')
  const boom = t >= .42
  for (let i = 0; i < 10; i++) {
    const col = i % 4
    const row = Math.floor(i / 4)
    const x = 148 + col * 40 - row * 10
    const y = 72 + row * 36
    if (!boom) {
      pin(c, a, x, y + sin(t * 4 + i) * 2, .88, 0, 'ok', '#d8f0d0', '#6aaa70')
    } else {
      const u = span(t, .42, .58)
      const px = x + (x - 180) * u * 1.4
      const py = y - u * 40 + u * u * 70
      if (u < 1) pin(c, a, px, py, .88 * (1 - u * .3), u * (i - 5) * .4, 'shock', '#d8f0d0', '#6aaa70')
      else oval(x, 58 + sin(t * 5 + i) * 3, 12, 4, null, gold, 1.8)
    }
  }
  const roll = span(t, .16, .42)
  ball(c, a, mix(36, 176, ease(roll)), 148, 32, roll * 9, 1, t < .42 ? 'ok' : 'happy', LIME)
  if (t > .41 && t < .56) {
    oval(180, 112, 24 + span(t, .41, .56) * 90, 18 + span(t, .41, .56) * 56, radial(180, 112, 90, '#fff8c0', '#ffaa4000'))
  }
}

function sceneHouseCall(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#182028', '#304050', '#101418'))
  box(0, 0, 360, 188, vertical(0, 188, '#e8d8b8', '#c8b890', '#a89870'))
  box(0, 188, 360, 82, '#6a5840')
  box(214, 108, 122, 58, '#efe6cc')
  box(206, 98, 138, 16, '#c8b48a')
  box(206, 160, 16, 22, '#8a7050')
  box(328, 160, 16, 22, '#8a7050')
  const slip = span(t, .28, .46)
  const crash = t >= .45
  const settled = t >= .6
  if (!settled) {
    pin(c, a, 286, 122, 1.22, crash ? .4 : 0, crash ? 'shock' : 'pain')
    ball(c, a, mix(48, crash ? 250 : 168, ease(slip)), crash ? 112 : 128 - abs(sin(slip * 12)) * 5, 30, crash ? 1.4 : slip * 2, 1, crash ? 'dizzy' : slip > .55 ? 'shock' : 'ok', RESIN)
  } else {
    ball(c, a, 248, 124, 30, .35, 0, 'dizzy', RESIN)
    spark(c, a, 248, 100, t, 4)
    path('M232 100 Q248 86 264 100', null, white, 3.2)
    pin(c, a, 86, 132, 1.28, 0, 'smug')
    box(108, 88, 44, 32, white)
    label('Rx', 130, 104, 13, dark, 36, mono)
  }
  box(148, 168, 36, 18, '#e8c040')
  label('WET', 166, 177, 9, dark, 28, mono)
}

const SCENES = [
  sceneFlatline, sceneCodeBlue, sceneGraveError, sceneLastRites,
  sceneColdStorage, sceneWrongChart, sceneNightShift, sceneHolyDip,
  sceneDeadWeight, sceneSawedOff, sceneAllSouls, sceneHouseCall,
]

export function renderGrave(c: CanvasRenderingContext2D, index: number, t: number): void {
  c.save()
  c.lineJoin = c.lineCap = 'round'
  const n = SCENES.length
  const i = ((index % n) + n) % n
  SCENES[i](c, sat(t))
  c.restore()
}
