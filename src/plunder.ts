import {broadcastArt, sat, ease, mix, dark, white, gold, black} from './broadcastArt'

/** Pirate, joust, gallows and frontier CRT shorts. 360×270, t in 0..1 over 4s. Lead stamps the punchline. */
export const plunder = [
  {title:'WALK PLANK', cue:'death', sound:'splash'},
  {title:'KEELHAUL', cue:'foul', sound:'whoosh'},
  {title:'CURSED GOLD', cue:'out', sound:'zap'},
  {title:'DAVY JONES', cue:'clear', sound:'ghost'},
  {title:'SHIPWRECK', cue:'miss', sound:'boom'},
  {title:'KRAKEN SPLIT', cue:'split', sound:'splash'},
  {title:'HEADS UP', cue:'death', sound:'saw'},
  {title:'TILT', cue:'foul', sound:'crash'},
  {title:'UNHORSED', cue:'out', sound:'crash'},
  {title:'HIGH NOON', cue:'death', sound:'boom'},
  {title:'QUICK DRAW', cue:'whiff', sound:'pop'},
  {title:'BANK JOB', cue:'safe', sound:'cash'},
  {title:'STAGECOACH', cue:'dive', sound:'bounce'},
  {title:'DROP TRAP', cue:'out', sound:'bell'},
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
const GOLDEN: Tint = ['#fff4b0', '#e0b020', '#8a6010', '#3a2808']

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
  else if (mood === 'dead') line(-r * .2, r * .32, r * .2, r * .32, black, 2.2)
  else if (mood === 'angry') path(`M${-r * .24} ${r * .36} Q0 ${r * .18} ${r * .24} ${r * .36}`, null, black, 2.4)
  else if (mood === 'pain') path(`M${-r * .22} ${r * .38} Q0 ${r * .22} ${r * .22} ${r * .38}`, null, black, 2.2)
  else if (mood === 'happy' || mood === 'smug') path(`M${-r * .24} ${r * .24} Q0 ${r * .44} ${r * .24} ${r * .24}`, null, black, 2.4)
  else if (mood === 'dizzy') oval(0, r * .32, r * .13, r * .11, black)
  else path(`M${-r * .18} ${r * .3} Q0 ${r * .38} ${r * .18} ${r * .3}`, null, black, 2)
  c.restore()
}

function pin(c: CanvasRenderingContext2D, a: Art, x: number, y: number, s: number, rot: number, mood: Mood, body = '#f4efe0', stripe = '#d33143') {
  const {transform, oval, path, vertical} = a
  transform(x, y, s, rot)
  oval(2, 56, 16, 5, '#00000044')
  path(PIN, vertical(-34, 56, '#fffef6', body, '#c8c0a8'), black, 2.2)
  path('M-14 10 Q0 16 14 10 L16 17 Q0 23 -16 17Z', stripe, black, 1)
  path('M-17 22 Q0 29 17 22 L18 29 Q0 36 -18 29Z', stripe, black, 1)
  for (const sx of [-1, 1]) {
    oval(sx * 6.2, -14, 4, 4.5, white, black, 1.1)
    if (mood === 'dead') {
      a.line(sx * 6.2 - 2.4, -16.4, sx * 6.2 + 2.4, -11.6, black, 1.5)
      a.line(sx * 6.2 + 2.4, -16.4, sx * 6.2 - 2.4, -11.6, black, 1.5)
    } else if (mood === 'happy' || mood === 'smug') {
      path(`M${sx * 6.2 - 2.8} -14 Q${sx * 6.2} -17.2 ${sx * 6.2 + 2.8} -14`, null, black, 1.6)
    } else {
      oval(sx * 6.2 + (mood === 'shock' ? 0 : .5), -14 + (mood === 'pain' ? -.7 : .5), 1.6, 2, black)
    }
  }
  if (mood === 'shock') oval(0, 1, 2.8, 3.4, black)
  else if (mood === 'angry') path('M-5 3 Q0 -1 5 3', null, black, 1.7)
  else if (mood === 'happy' || mood === 'smug') path('M-5 0 Q0 5 5 0', null, black, 1.7)
  else if (mood === 'dead') a.line(-4, 2, 4, 2, black, 1.5)
  else if (mood === 'pain') path('M-4 4 Q0 1 4 4', null, black, 1.5)
  else path('M-3.5 1.5 Q0 3.5 3.5 1.5', null, black, 1.4)
  c.restore()
}

function spark(c: CanvasRenderingContext2D, a: Art, x: number, y: number, t: number, n = 5) {
  for (let i = 0; i < n; i++) {
    const ang = t * 6 + i * (PI * 2 / n)
    a.transform(x + cos(ang) * 28, y - 18 + sin(ang) * 10, .7 + .18 * sin(t * 9 + i), ang)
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

function pirateHat(a: Art, x: number, y: number, s = 1) {
  a.path(`M${x - 28 * s} ${y} Q${x} ${y - 22 * s} ${x + 28 * s} ${y} L${x + 22 * s} ${y + 8 * s} Q${x} ${y - 4 * s} ${x - 22 * s} ${y + 8 * s}Z`, '#1a1420', black, 1.6)
  a.oval(x, y - 6 * s, 5 * s, 5 * s, white, black, 1)
}

function cowboyHat(a: Art, x: number, y: number, s = 1) {
  a.oval(x, y + 4 * s, 30 * s, 7 * s, '#6a3a18', black, 1.4)
  a.path(`M${x - 14 * s} ${y + 2 * s} Q${x} ${y - 20 * s} ${x + 14 * s} ${y + 2 * s}Z`, '#8a4a20', black, 1.4)
}

function helm(a: Art, x: number, y: number, s = 1) {
  a.path(`M${x - 18 * s} ${y + 8 * s} Q${x} ${y - 24 * s} ${x + 18 * s} ${y + 8 * s}Z`, '#c8d0d8', black, 1.6)
  a.box(x - 16 * s, y + 2 * s, 32 * s, 6 * s, '#8a94a0')
}

function sceneWalkPlank(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#1a4068', '#3a78a8', '#0c2840'))
  box(0, 168, 360, 102, '#1a5880')
  for (let i = 0; i < 8; i++) oval(20 + i * 46, 176 + sin(t * 6 + i) * 3, 22, 5, '#3a88b0')
  box(0, 118, 148, 70, '#6a3a1c')
  box(0, 108, 156, 14, '#8a5230')
  path('M148 122 L292 148 L292 160 L148 136Z', '#8a5230', black, 1.6)
  const walk = span(t, .12, .4)
  const fall = span(t, .4, .54)
  const stand = ramp(t, .58, .68)
  if (t < .4) {
    const x = mix(70, 250, ease(walk))
    const y = mix(96, 128, ease(walk))
    ball(c, a, x, y, 30, walk * .8, 1, 'ok', IVORY)
    pirateHat(a, x, y - 28)
  } else if (fall < 1) {
    ball(c, a, mix(250, 268, fall), mix(128, 196, ease(fall)), 30, fall * 2.2, 1, 'shock', IVORY)
    pirateHat(a, mix(250, 268, fall), mix(100, 168, ease(fall)))
  } else {
    const by = mix(176, 138, stand)
    oval(268, 176, 54, 12, '#c8b070', black, 1.4)
    ball(c, a, 268, by, 30, 0, 0, stand > .6 ? 'angry' : 'dizzy', IVORY)
    pirateHat(a, 268, by - 28)
    box(0, 184, 360, 86, '#1a588066')
    box(236, 188, 64, 20, '#c8a050')
    label('2 IN', 268, 198, 12, dark, 56, mono)
  }
  if (t > .42 && t < .62) {
    for (let i = 0; i < 10; i++) oval(250 + (i - 5) * 10, 168 - sin(span(t, .46, .62) * PI) * (16 + i), 5, 4, '#8ad0f0')
  }
  pin(c, a, 78, 96, 1.2, 0, t < .42 ? 'ok' : t < .6 ? 'shock' : 'smug')
  pirateHat(a, 78, 58, .9)
}

function sceneKeelhaul(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical} = a
  box(0, 0, 360, 270, vertical(0, 270, '#163050', '#2a6088', '#0c2038'))
  box(0, 128, 360, 142, '#1a5078')
  path('M36 48 L324 48 L304 128 L56 128Z', '#6a3a1c', black, 2)
  box(66, 56, 228, 16, '#8a5230')
  const drag = span(t, .2, .42)
  const under = span(t, .42, .56)
  const rise = ramp(t, .56, .66)
  if (t < .56) {
    const x = mix(64, 200, ease(drag))
    const y = t < .42 ? 108 : mix(108, 168, ease(under))
    line(36, 70, x, y - 8, '#c8b070', 3.4)
    ball(c, a, x, y, 28, drag * 3, 1, t < .4 ? 'pain' : 'shock', RESIN)
  } else {
    const by = mix(168, 112, rise)
    ball(c, a, 300, by, 28, 0, 0, 'dizzy', RESIN)
    oval(292, by + 16, 8, 5, '#3a8a40', black, 1)
    oval(308, by + 18, 7, 5, '#3a8a40', black, 1)
    oval(300, by + 22, 6, 4, '#2a6a30', black, 1)
  }
  if (t > .44 && t < .64) {
    for (let i = 0; i < 8; i++) oval(180 + i * 10, 128 - sin(span(t, .48, .64) * PI) * 16, 4, 5, '#8ad0f0')
  }
  pin(c, a, 180, 36, 1.05, 0, t < .44 ? 'ok' : 'smug')
  pirateHat(a, 180, 8, .8)
}

function sceneCursedGold(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, radial, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#1a1020', '#3a2040', '#120c18'))
  box(0, 176, 360, 94, '#2a1c28')
  oval(180, 40, 70, 22, radial(180, 40, 70, '#ffe080', '#ffe08000'))
  box(128, 128, 104, 52, '#6a3a18')
  const open = ramp(t, .36, .48)
  path(`M128 ${128 - open * 36} L232 ${128 - open * 36} L232 ${140 - open * 36} L128 ${140 - open * 36}Z`, '#8a5230', black, 1.6)
  if (open > .4) {
    oval(180, 140, 36, 12, gold)
    for (let i = 0; i < 7; i++) oval(150 + i * 10, 132 - open * 8, 6, 4, '#ffe066', black, 1)
  }
  const curse = t >= .44
  const peel = ramp(t, .6, .74)
  const bx = 86
  const by = 132
  ball(c, a, bx, by, 32, 0, 1, !curse ? 'ok' : peel > .55 ? 'shock' : 'dead', curse && peel < .55 ? GOLDEN : IVORY)
  if (curse) {
    box(bx - 30 + peel * 62, by - 10, 60, 20, '#3a8a40')
    label('CURSE', bx + peel * 62, by, 12, white, 54, mono)
  }
  if (t > .44 && t < .58) {
    for (let i = 0; i < 10; i++) oval(180 + cos(i) * 40, 120 - span(t, .44, .58) * 40, 5, 4, gold)
  }
  pin(c, a, 286, 136, 1.3, peel > .2 ? -.2 : 0, t < .46 ? 'ok' : peel > .5 ? 'smug' : 'shock')
}

function sceneDavyJones(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, radial} = a
  box(0, 0, 360, 270, vertical(0, 270, '#081828', '#143048', '#061018'))
  oval(300, 32, 18, 18, radial(300, 32, 18, '#d0e8ff', '#d0e8ff00'))
  box(0, 176, 360, 94, '#0c2030')
  const boom = t >= .42
  for (let i = 0; i < 10; i++) {
    const col = i % 4
    const row = Math.floor(i / 4)
    const x = 150 + col * 40 - row * 10
    const y = 78 + row * 34
    if (!boom) pin(c, a, x, y, .9, 0, 'ok', '#d8f0e8', '#2a6a88')
    else {
      const u = span(t, .42, .58)
      if (u < 1) pin(c, a, x + (x - 180) * u, y - u * 50, .9 * (1 - u * .2), u * (i - 5) * .3, 'shock', '#d8f0e8', '#2a6a88')
      else {
        const gx = 48 + (i % 5) * 66
        const gy = 52 + Math.floor(i / 5) * 52 + sin(t * 5 + i) * 4
        path(`M${gx - 24} ${gy + 28} Q${gx} ${gy - 24} ${gx + 24} ${gy + 28} L${gx + 18} ${gy + 40} Q${gx} ${gy + 30} ${gx - 18} ${gy + 40}Z`, '#e8f8ff', '#8ad0f0', 1.8)
        oval(gx - 8, gy + 6, 3.6, 4.4, black)
        oval(gx + 8, gy + 6, 3.6, 4.4, black)
        oval(gx, gy + 16, 4, 3, black)
      }
    }
  }
  const roll = span(t, .14, .42)
  ball(c, a, mix(36, 176, ease(roll)), 150, 32, roll * 8, 1, t < .42 ? 'ok' : 'happy', LIME)
  if (t > .4 && t < .56) oval(180, 120, 20 + span(t, .4, .56) * 80, 16 + span(t, .4, .56) * 48, radial(180, 120, 80, '#c8f0ff', '#40a0c000'))
}

function sceneShipwreck(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical} = a
  box(0, 0, 360, 270, vertical(0, 270, '#204868', '#3a78a0', '#123048'))
  box(0, 164, 360, 106, '#1a5888')
  const sail = span(t, .12, .4)
  const crash = t >= .44
  const fly = span(t, .44, .58)
  path('M300 70 L332 164 L268 164Z', '#6a6a62', black, 1.6)
  if (!crash) {
    const sx = mix(40, 230, ease(sail))
    path(`M${sx - 50} 140 L${sx + 50} 140 L${sx + 36} 164 L${sx - 36} 164Z`, '#6a3a1c', black, 1.6)
    path(`M${sx} 140 L${sx} 78 L${sx + 36} 128Z`, '#f0e8d0', black, 1.4)
    ball(c, a, sx, 118, 22, sail * 2, 1, sail > .7 ? 'shock' : 'ok', IVORY)
  } else {
    path('M210 150 L250 168 L190 176Z', '#6a3a1c', black, 1.4)
    path('M250 156 L290 176 L230 180Z', '#8a5230', black, 1.4)
    const bx = mix(230, 300, ease(fly))
    const by = fly < 1 ? mix(118, 148, fly) - sin(fly * PI) * 50 : 148
    if (fly < 1) ball(c, a, bx, by, 28, fly * 4, 1, 'shock', IVORY)
    else {
      oval(300, 168, 36, 12, '#c8b070', black, 1.4)
      path('M300 168 L300 118', null, '#6a3a18', 4)
      path('M300 118 Q318 108 328 124 Q312 120 300 128', '#2a8a30', black, 1.2)
      ball(c, a, 292, 146, 26, 0, 0, 'dizzy', IVORY)
    }
  }
  if (t > .43 && t < .56) {
    for (let i = 0; i < 8; i++) oval(250 + i * 8, 150 - sin(span(t, .44, .56) * PI) * 20, 5, 4, '#8ad0f0')
  }
}

function sceneKrakenSplit(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical} = a
  box(0, 0, 360, 270, vertical(0, 270, '#0c2038', '#1a4868', '#081828'))
  box(0, 168, 360, 102, '#123858')
  const rise = span(t, .28, .44)
  const yank = span(t, .44, .58)
  const left = mix(156, 78, ease(yank))
  const right = mix(204, 282, ease(yank))
  pin(c, a, left, 132, 1.28, yank * -.4, t < .44 ? 'ok' : 'shock')
  pin(c, a, right, 132, 1.28, yank * .4, t < .44 ? 'ok' : 'shock')
  if (rise > 0) {
    const ty = mix(230, 118, ease(rise))
    path(`M${left - 8} 210 Q${left - 36} ${ty + 20} ${left} ${ty}`, null, '#2f8a48', 18)
    path(`M${right + 8} 210 Q${right + 36} ${ty + 20} ${right} ${ty}`, null, '#2f8a48', 18)
    oval(left, ty, 16, 12, '#246e38', black, 1.6)
    oval(right, ty, 16, 12, '#246e38', black, 1.6)
    oval(left - 4, ty - 2, 3, 3, '#d8f0c0')
    oval(right + 4, ty - 2, 3, 3, '#d8f0c0')
  }
  ball(c, a, 180, 168, 28, 0, 0, t < .44 ? 'ok' : 'shock', RESIN)
  if (t > .5) {
    for (let i = 0; i < 8; i++) oval(160 + i * 8, 156 - sin(span(t, .5, .64) * PI) * 14, 4, 4, '#8ad0f0')
  }
}

function sceneHeadsUp(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical} = a
  box(0, 0, 360, 270, vertical(0, 270, '#2a2030', '#4a3848', '#1a1420'))
  box(0, 176, 360, 94, '#3a2a28')
  box(118, 36, 16, 150, '#6a4a30')
  box(226, 36, 16, 150, '#6a4a30')
  box(118, 36, 124, 14, '#8a6238')
  const drop = ramp(t, .4, .5)
  const duck = t >= .44
  path(`M134 ${50 + drop * 78} L226 ${50 + drop * 78} L180 ${78 + drop * 78}Z`, '#c8d0d8', black, 1.8)
  box(140, 148, 80, 16, '#8a6238')
  if (!duck) ball(c, a, 180, 124, 30, 0, 0, t < .36 ? 'ok' : 'shock', IVORY)
  else ball(c, a, mix(180, 96, ease(span(t, .44, .56))), 132, 30, -.2, -1, t < .58 ? 'shock' : 'smug', IVORY)
  if (t >= .52) {
    oval(180, 142, 22, 8, '#e8c070', black, 1.2)
    oval(168, 140, 10, 6, '#c45a22')
  }
  pin(c, a, 292, 136, 1.32, 0, t < .44 ? 'ok' : 'shock', '#f4ead8')
  path('M276 100 L292 78 L308 100Z', '#222', black, 1.2)
}

function sceneTilt(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical} = a
  box(0, 0, 360, 270, vertical(0, 270, '#3a6080', '#6a90a8', '#2a4860'))
  box(0, 176, 360, 94, '#4a7a38')
  box(168, 48, 24, 128, '#c8b070')
  const charge = span(t, .16, .42)
  const miss = t >= .44
  const fall = span(t, .44, .58)
  const horse = (x: number, face: number) => {
    oval(x, 158, 34, 14, '#8a6238', black, 1.6)
    oval(x + face * 28, 142, 14, 12, '#8a6238', black, 1.6)
    line(x - 16, 168, x - 16, 186, '#6a4a28', 4)
    line(x + 16, 168, x + 16, 186, '#6a4a28', 4)
  }
  if (!miss) {
    const lx = mix(56, 132, ease(charge))
    const rx = mix(304, 228, ease(charge))
    horse(lx, 1)
    horse(rx, -1)
    ball(c, a, lx, 112, 28, 0, 1, 'ok', IVORY)
    ball(c, a, rx, 112, 28, 0, -1, 'ok', RESIN)
    helm(a, lx, 86)
    helm(a, rx, 86)
    line(lx + 18, 118, lx + 72, 112, '#c8b070', 5)
    line(rx - 18, 118, rx - 72, 112, '#c8b070', 5)
  } else {
    horse(70, 1)
    horse(290, -1)
    ball(c, a, mix(132, 118, ease(fall)), mix(112, 156, ease(fall)), 28, fall * 1.4, 1, fall < 1 ? 'shock' : 'dizzy', IVORY)
    ball(c, a, mix(228, 242, ease(fall)), mix(112, 156, ease(fall)), 28, -fall * 1.4, -1, fall < 1 ? 'shock' : 'dizzy', RESIN)
  }
  if (t > .43 && t < .54) spark(c, a, 180, 110, t, 4)
}

function sceneUnhorsed(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical} = a
  box(0, 0, 360, 270, vertical(0, 270, '#406888', '#78a0b0', '#2a5060'))
  box(0, 176, 360, 94, '#4a7a38')
  const ride = span(t, .12, .4)
  const hit = t >= .44
  const fly = span(t, .44, .58)
  pin(c, a, 292, 136, 1.3, hit ? -.15 : 0, hit ? 'smug' : 'ok')
  line(292, 120, hit ? 200 : 250, 112, '#c8b070', 5)
  const horse = (x: number) => {
    oval(x, 158, 38, 16, '#8a6238', black, 1.6)
    oval(x + 32, 140, 16, 13, '#8a6238', black, 1.6)
    line(x - 18, 170, x - 18, 188, '#6a4a28', 4)
    line(x + 16, 170, x + 16, 188, '#6a4a28', 4)
  }
  if (!hit) {
    const x = mix(48, 168, ease(ride))
    horse(x)
    ball(c, a, x, 112, 28, 0, 1, 'ok', IVORY)
    helm(a, x, 86)
  } else {
    horse(176)
    const bx = mix(168, 72, ease(fly))
    const by = fly < 1 ? mix(112, 146, fly) - sin(fly * PI) * 50 : 146
    ball(c, a, bx, by, 28, fly * 3, -1, fly < 1 ? 'shock' : 'dizzy', IVORY)
    if (fly >= 1) {
      oval(72, 168, 46, 18, '#c8b050', black, 1.4)
      oval(60, 158, 20, 12, '#e0c868')
      oval(86, 160, 16, 10, '#e0c868')
    }
  }
}

function sceneHighNoon(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, vertical, radial} = a
  box(0, 0, 360, 270, vertical(0, 270, '#c87830', '#e0a050', '#8a4820'))
  oval(300, 36, 28, 28, radial(300, 36, 28, '#fff4b0', '#fff4b000'))
  box(0, 176, 360, 94, '#a06830')
  box(24, 88, 70, 88, '#8a5230')
  box(266, 88, 70, 88, '#8a5230')
  const draw = t >= .42
  const down = t >= .48 && t < .62
  const up = ramp(t, .62, .72)
  ball(c, a, 108, 136, 30, 0, 1, !draw ? 'ok' : down ? 'shock' : 'angry', IVORY)
  cowboyHat(a, 108, 106)
  if (draw) line(128, 140, 168, 132, '#333', 4)
  if (!down) {
    ball(c, a, 252, 136, 30, 0, -1, draw ? 'shock' : 'ok', NIGHT)
    cowboyHat(a, 252, 106)
  } else if (up < 1) {
    ball(c, a, 252, mix(136, 156, ease(span(t, .48, .56))), 30, .9, -1, 'dead', NIGHT)
    cowboyHat(a, 268, 150, .9)
  } else {
    ball(c, a, 252, mix(156, 136, up), 30, .25, -1, 'angry', NIGHT)
    cowboyHat(a, 252, 106)
    oval(268, 118, 8, 6, '#c45a7a', black, 1.2)
  }
  if (t >= .5) {
    oval(180, 164, 16, 9, '#c8a060', black, 1.4)
    oval(180, 164, 6, 4, '#8a6238')
  }
  if (t > .44 && t < .54) puff(a, 176, 128, 14, .5)
}

function sceneQuickDraw(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical, radial} = a
  box(0, 0, 360, 270, vertical(0, 270, '#c87830', '#e0a050', '#8a4820'))
  oval(56, 36, 24, 24, radial(56, 36, 24, '#fff4b0', '#fff4b000'))
  box(0, 176, 360, 94, '#a06830')
  const draw = span(t, .28, .44)
  const shot = t >= .44
  const hatFly = span(t, .46, .6)
  ball(c, a, 96, 136, 30, 0, 1, !shot ? 'ok' : 'shock', ROSE)
  cowboyHat(a, 96, 106)
  if (draw > 0) line(118, 140, 118 + draw * 46, 128, '#333', 4)
  pin(c, a, 250, 132, 1.35, 0, shot ? 'smug' : 'ok')
  if (hatFly < 1) cowboyHat(a, 250, 92)
  else cowboyHat(a, mix(250, 310, ease(hatFly)), mix(92, 48, ease(hatFly)) + sin(hatFly * 8) * 4)
  if (t > .43 && t < .56) {
    puff(a, 168, 124, 12, .55)
    line(168, 124, 230, 70, '#ffe080', 2)
  }
}

function sceneBankJob(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical, label, mono} = a
  box(0, 0, 360, 270, vertical(0, 270, '#2a3040', '#4a5868', '#1a2028'))
  box(0, 176, 360, 94, '#3a4048')
  box(148, 72, 140, 112, '#6a7078')
  box(160, 84, 116, 88, '#3a4048')
  const boom = t >= .42
  const reach = span(t, .46, .56)
  const slam = ramp(t, .58, .66)
  if (!boom) {
    box(168, 92, 100, 72, '#8a9098')
    oval(218, 128, 14, 14, '#c8d0d8', black, 1.6)
    ball(c, a, 92, 136, 30, 0, 1, 'ok', IVORY)
    box(124, 150, 28, 18, '#c45a22')
    label('TNT', 138, 159, 10, white, 26, mono)
  } else {
    box(168, 92, 100 * (1 - slam), 72, '#1a1010')
    if (slam < .7) {
      for (let i = 0; i < 6; i++) oval(190 + i * 12, 128, 7, 5, gold, black, 1)
    }
    const bx = mix(92, 176, ease(reach))
    if (slam < .85) ball(c, a, bx, 136, 30, 0, 1, reach < 1 ? 'happy' : 'shock', IVORY)
    else {
      ball(c, a, 188, 136, 30, 0, 1, 'pain', IVORY)
      box(168, 92, 22, 72, '#8a9098')
    }
  }
  if (t > .41 && t < .54) {
    oval(218, 128, 20 + span(t, .41, .54) * 50, 16 + span(t, .41, .54) * 30, '#ffe08088')
  }
  pin(c, a, 42, 148, 1.05, 0, t < .42 ? 'ok' : 'shock')
}

function sceneStagecoach(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, path, vertical} = a
  box(0, 0, 360, 270, vertical(0, 270, '#c87830', '#e0a050', '#8a4820'))
  box(0, 176, 360, 94, '#a06830')
  const roll = span(t, .1, .4)
  const jump = span(t, .36, .48)
  const fly = span(t, .48, .6)
  const cx = mix(40, 200, ease(roll))
  box(cx, 118, 110, 48, '#8a3a22')
  box(cx + 10, 100, 90, 22, '#c45a30')
  oval(cx + 22, 170, 16, 16, '#3a2818', black, 1.6)
  oval(cx + 88, 170, 16, 16, '#3a2818', black, 1.6)
  pin(c, a, cx + 96, 108, .9, 0, 'ok')
  if (t < .48) {
    const bx = mix(312, cx + 86, ease(jump))
    const by = mix(148, 78, ease(jump)) - sin(jump * PI) * 16
    ball(c, a, bx, by, 26, jump, -1, jump > .2 ? 'shock' : 'ok', NIGHT)
    cowboyHat(a, bx, by - 24, .85)
  } else {
    const bx = mix(cx + 86, 292, ease(fly))
    const by = fly < 1 ? mix(78, 132, fly) - sin(fly * PI) * 36 : 132
    if (fly >= 1) {
      path('M300 188 L314 96 L328 188Z', '#2a8a30', black, 1.6)
      path('M314 140 L286 124', null, '#2a8a30', 8)
      path('M314 128 L340 112', null, '#2a8a30', 8)
    }
    ball(c, a, fly >= 1 ? 268 : bx, by, 26, fly * 3, 1, fly < 1 ? 'shock' : 'pain', NIGHT)
    if (fly >= 1) cowboyHat(a, 268, 108, .85)
  }
}

function sceneDropTrap(c: CanvasRenderingContext2D, t: number) {
  const a = broadcastArt(c)
  const {box, oval, line, path, vertical} = a
  box(0, 0, 360, 270, vertical(0, 270, '#2a2038', '#4a3850', '#1a1428'))
  box(0, 176, 360, 94, '#3a2a30')
  box(150, 28, 16, 120, '#6a4a30')
  box(150, 28, 90, 14, '#8a6238')
  line(232, 42, 232, 78, '#c8b070', 3)
  oval(232, 86, 10, 8, null, '#c8b070', 3)
  const open = ramp(t, .4, .48)
  const drop = span(t, .46, .56)
  const bounce = ramp(t, .56, .68)
  box(168, 140, 80, 12, '#8a6238')
  if (open > 0) box(168, 140, 80 * open, 12, '#1a1010')
  if (t < .46) {
    ball(c, a, 208, 116, 28, 0, 0, t < .36 ? 'ok' : 'shock', IVORY)
  } else if (drop < 1) {
    ball(c, a, 208, mix(116, 188, ease(drop)), 28, drop, 0, 'shock', IVORY)
  } else {
    const by = mix(188, 96, bounce) - sin(bounce * PI) * 10
    ball(c, a, 208, by, 28, 0, 0, bounce > .5 ? 'happy' : 'dizzy', IVORY)
    oval(208, 168, 36, 10, '#c45a7a', black, 1.6)
  }
  pin(c, a, 78, 136, 1.28, 0, t < .46 ? 'ok' : 'shock', '#f4ead8')
  path('M62 100 L78 78 L94 100Z', '#222', black, 1.2)
}

const SCENES = [
  sceneWalkPlank, sceneKeelhaul, sceneCursedGold, sceneDavyJones,
  sceneShipwreck, sceneKrakenSplit, sceneHeadsUp, sceneTilt,
  sceneUnhorsed, sceneHighNoon, sceneQuickDraw, sceneBankJob,
  sceneStagecoach, sceneDropTrap,
]

export function renderPlunder(c: CanvasRenderingContext2D, index: number, t: number): void {
  c.save()
  c.lineJoin = c.lineCap = 'round'
  const n = SCENES.length
  const i = ((index % n) + n) % n
  SCENES[i](c, sat(t))
  c.restore()
}
