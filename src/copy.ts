import type {BallWeight, Base, Level, PitchZone, Play, Result, Shift, Stuff} from './contracts'
import {LEVELS} from './contracts'

const BASE = ['', 'first', 'second', 'third'] as const

const LINES: Record<Result, string[]> = {
  whiff: [
    'Swing and a miss.',
    'The bat found air.',
    'Strike. No contact.',
    'The offering went through uncut.',
    'Empty lumber. The count advances.',
    'A clean miss, entered as a strike.',
    'The swing arrived. The ball did not.',
    'No wood on the pitch. Strike.',
    'The batter cut the lane and found none of it.',
    'Strike recorded. The ball continued.',
    'An honest miss. Procedure notes the strike.',
    'The cut was late to the facts.',
    'Air only. Adjust the release, not the alibi.',
    'The barrel missed the window. Strike.',
    'Floodlights hold. The swing found night air. Strike.',
    'A wicked hook bent past the lumber. Strike, calmly.',
  ],
  taken: [
    'Taken. Strike.',
    'No swing. Strike.',
    'The pitch is a strike.',
    'The batter watched it through.',
    'Called on the take. Strike.',
    'The lane was occupied. The bat was not.',
    'A strike, accepted without argument.',
    'No offer. The book moves the count.',
    'The pitch stood. The batter declined.',
    'Taken as thrown. Strike.',
    'The league records a called strike.',
    'Stillness at the plate. Strike.',
    'Watched, not offered. The count still moves.',
    'A called strike. The bat remained a spectator.',
    'Taken under the lamps. Strike, as the night book writes it.',
    'The hook arrived. The batter watched. Strike.',
  ],
  foul: [
    'Foul. Strike.',
    'Into the gutter. Strike.',
    'Foul ball. Count moves.',
    'The ball left the lane. Strike.',
    'Guttered. The strike is entered.',
    'Wide of the park. Strike.',
    'A foul, filed without discussion.',
    'The shot found the channel. Strike.',
    'Outside the lines. Count advances.',
    'Foul ground. The book is unmoved.',
    'The ball chose the gutter. Strike.',
    'Illegal geography. Strike.',
    'Guttered. Aim the next one back into the lane.',
    'The shot left fair ground. Strike, as written.',
    'Foul into the night channel. Strike, floodlights unmoved.',
    'The ash barrel clipped it wide. Strike, as written.',
  ],
  miss: [
    'Fair ball. No rack. Out.',
    'Every rack missed. Out.',
    'In play. Pins stand. Out.',
    'The ball toured the park. Out.',
    'Fair, untouched timber. Out.',
    'No rack was troubled. Out.',
    'A lawful miss of every pin. Out.',
    'The shot stayed fair and unemployed.',
    'Pins remain. The batter does not.',
    'In play, out of work. Out.',
    'The defense was not required. Out.',
    'Fair ball, empty result. Out.',
    'Fair, and unemployed. Find a rack next time.',
    'No timber. The out is administrative.',
    'Fair under floodlights. No rack. Out, without ceremony.',
    'The night park kept every pin. Out.',
  ],
  death: [
    'Batter deceased. First awarded.',
    'Hit by pitch. Fatality noted.',
    'The league records a death.',
    'Deceased. Procedure follows.',
    'The batter is retired permanently.',
    'Killed by pitch. Forced runners advance.',
    'A fatal inside pitch. The book is applied.',
    'Death confirmed. Play continues by rule.',
    'The lineup loses a name. First is awarded.',
    'Hit batter. The league proceeds calmly.',
    'Deceased on the pitch. Award stands.',
    'The cap is collected. Procedure holds.',
    'Inside and fatal. Bail was available.',
    'The pitch collected a batter. First is awarded.',
    'Night pitch, fatal. First awarded. The lamps stay on.',
    'Deceased under floodlights. Procedure does not dim.',
  ],
  homer: [
    'Over the fence. All score.',
    'Home run. Yard is cleared.',
    'Gone. All runners score.',
    'The ball has left the park.',
    'Fence cleared. Every runner scores.',
    'A home run, recorded without ceremony.',
    'Over the wall. The bases empty.',
    'The shot is gone. All hands score.',
    'Clear of the fence. Runs are entered.',
    'The park could not hold it. All score.',
    'Home run. The league notes the distance.',
    'Departed the yard. Scorekeepers proceed.',
    'Over the fence. The bleachers will file a report.',
    'Gone. All runners score, including the quiet ones.',
    'Over the fence at night. All score. The lamps noticed.',
    'The ash shot left the park. Sponsor boards stay lit.',
  ],
  clear: [
    'All ten. Base secured.',
    'Rack cleared. Hold the bag.',
    'Ten down. Runner waved on.',
    'The rack is empty. The base is awarded.',
    'Ten pins down. No throw required.',
    'A clean rack. The runner is waved through.',
    'All timber down. The bag is held.',
    'The offense finished the rack. Safe.',
    'Ten accounted for. Base secured.',
    'No spare remains. The runner stays.',
    'The rack has been retired. Hold.',
    'Cleared on the shot. Defense sits.',
    'All ten on contact. No spare required.',
    'The rack is retired. Hold the bag.',
    'All ten under floodlights. Base secured.',
    'Splintered ash, empty rack. Hold, as written.',
  ],
  safe: [
    'Runner beat the last pin.',
    'Late pin. Runner is safe.',
    'The bag holds. Safe.',
    'Arrival first. The runner is safe.',
    'The last pin was late. Safe.',
    'The bag is occupied in time. Safe.',
    'Runner in. Pin after. Safe.',
    'The race went to the runner.',
    'Safe. The throw finished second.',
    'The bag was taken before the pin.',
    'A late conversion. Runner is safe.',
    'Safe by arrival. The book agrees.',
    'Runner first. The last pin filed a late report.',
    'Occupied in time. The spare arrived unemployed.',
    'Safe at night. The last pin filed after the bag.',
    'Runner first under the lamps. Safe, calmly.',
  ],
  out: [
    'Last pin first. Out.',
    'Throw arrived in time.',
    'Cleared before arrival.',
    'The final pin fell first. Out.',
    'Gunned down by the last pin.',
    'The spare beat the runner. Out.',
    'Conversion complete. Out recorded.',
    'The last pin did not wait. Out.',
    'Defense finished first. Out.',
    'The runner was late to the bag.',
    'Pin down, then arrival. Out.',
    'The throw closed the account. Out.',
    'Last pin first. The runner arrived second.',
    'Defense finished the rack. Out, by a margin.',
    'Last pin first at night. Out. Floodlights hold.',
    'The spare closed it under the lamps. Out.',
  ],
}

const OUT_TEN = [
  'All ten felled. The runner is out.',
  'Defense cleared the rack in time.',
  'Ten down by the return. Out recorded.',
  'The spare was perfect. The runner was not.',
  'Every pin fell before the bag. Out.',
  'A full conversion. Arrival came second.',
  'The defense retired the rack. Out.',
  'Ten down, runner late. Out.',
  'The return left nothing standing. Out.',
  'All ten, then the runner. Out.',
]

const SAFE_TIE = [
  'Simultaneous arrival. By rule, the tie belongs to the runner.',
  'Dead heat at the bag. The runner is safe.',
  'Pin and runner arrived together. Tie to the offense.',
  'A tie on the last pin. The runner holds.',
  'Same tick. The book awards the bag.',
  'Dead heat. Safe, as written.',
  'The last pin and the runner agreed. Safe.',
  'Tied at the finish. The runner is safe.',
  'No margin. The rule favors the runner.',
  'Simultaneous. Safe by statute.',
]

const OBITS = [
  'Batter #{id} is deceased. The league proceeds by the book.',
  'Roster notes the loss of #{id}. Procedure remains unchanged.',
  'A death is entered for #{id}. Play continues in order.',
  '#{id} has been removed from the living roster. Calmly.',
  'The league records #{id} among the deceased. Next batter.',
  'Notice: #{id} will not appear again this inning, or later.',
  '#{id} was hit and is deceased. Awards have been applied.',
  'Obituary for #{id}. The rulebook does not pause.',
  'The park observes a brief silence for #{id}. Then procedure.',
  '#{id} is deceased. The remaining roster bats on.',
]

const EXTINCT = [
  'Inning closed. Nine deceased. Roster exhausted by rule.',
  'Nine deaths. The inning ends because no one remains.',
  'Roster extinction. The league files the inning as complete.',
  'All nine are deceased. Procedure ends the inning.',
  'The lineup is gone. Inning over, by the book.',
  'Nine obituaries. The inning is closed without ceremony.',
  'No living batter remains. The inning is retired.',
  'Extinction on the roster. Scorekeepers close the page.',
]

const SCORELESS = [
  'Scoreless inning. The defense files a clean sheet.',
  'No runs. The inning ends as a shut page.',
  'Inning over. Runs: none. The book is satisfied.',
  'A quiet inning. Nothing crossed home.',
  'Zero runs entered. The defense is noted.',
  'The inning produced no scores. Procedure continues.',
  'Scoreless. The league records the absence.',
  'No runner reached home. Inning closed.',
]

const MODEST = [
  'Inning closed. A modest total is entered.',
  'Runs scored, none of them loudly. Inning over.',
  'The league records a small harvest. Inning complete.',
  'A few runs crossed. The book accepts them.',
  'Inning over. The total is respectable, not theatrical.',
  'Moderate scoring. Scorekeepers proceed.',
  'The inning ends with runs on the board, quietly.',
  'A measured inning. The total is entered.',
]

const EXPLOSION = [
  'Inning closed. The runs arrived in volume.',
  'A heavy inning. Scorekeepers have been occupied.',
  'Runs in quantity. The league records the surplus.',
  'The board moved often. Inning over.',
  'An abundant inning. The total is entered without fuss.',
  'Many crossed home. Procedure remains calm.',
  'The offense emptied the bags repeatedly. Inning closed.',
  'A large total. The book has room for it.',
]

function pick(lines: string[], seed: number) {
  const i = Math.abs(seed | 0) % lines.length
  return lines[i]!
}

function bag(play: Play) {
  return play.base ? BASE[play.base] : ''
}

function titled(base: string) {
  return base ? `${base[0]!.toUpperCase()}${base.slice(1)}` : ''
}

function pad(n: number) {
  return String(Math.max(0, n | 0)).padStart(2, '0')
}

function fill(line: string, vars: Record<string, string>) {
  return line.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? '')
}

export function ruling(play: Play, seed: number): string {
  const base = bag(play)
  const name = titled(base)
  const down = play.down

  if (play.result === 'death') return pick(LINES.death, seed)

  if (play.result === 'homer') return pick(LINES.homer, seed)

  if (play.result === 'clear') {
    if (base) {
      return pick([
        `All ten at ${base}. Secured.`,
        `${name} secured. Ten down.`,
        `Rack cleared at ${base}.`,
        `Ten down at ${base}. Hold the bag.`,
        `${name} is awarded. The rack is empty.`,
        `Cleared at ${base}. Defense sits.`,
        `All ten. ${name} holds.`,
        `The rack at ${base} is retired.`,
        `No spare at ${base}. Runner stays.`,
        `Ten accounted for at ${base}.`,
        `All ten at ${base} under floodlights. Secured.`,
        `Night clear at ${base}. Splintered ash, bag held.`,
      ], seed)
    }
    return pick(LINES.clear, seed)
  }

  if (play.result === 'safe' && down === 10) {
    if (base) {
      return pick([
        'Simultaneous arrival. By rule, the tie belongs to the runner.',
        `Dead heat at ${base}. The runner is safe.`,
        `Pin and runner arrived together at ${base}. Safe.`,
        `Tied at ${base}. The book awards the bag.`,
        `Same tick at ${base}. Safe, as written.`,
        `No margin at ${base}. The rule favors the runner.`,
        `Dead heat. Safe at ${base}.`,
        `The last pin and the runner agreed at ${base}.`,
        `Simultaneous at ${base}. Safe by statute.`,
        `A tie on the last pin at ${base}. Safe.`,
        `Dead heat at ${base} under the lamps. Safe.`,
        `Night tie at ${base}. The runner holds, as written.`,
      ], seed)
    }
    return pick(SAFE_TIE, seed)
  }

  if (play.result === 'safe') {
    if (base) {
      return pick([
        `${down} down. Safe at ${base}.`,
        `Runner beat the pin to ${base}.`,
        `Late pin. Safe at ${base}.`,
        `Arrival first at ${base}. Safe.`,
        `${name} holds. The last pin was late.`,
        `The bag at ${base} was taken in time.`,
        `Safe at ${base}. The throw finished second.`,
        `${down} down. Runner in at ${base}.`,
        `The race to ${base} went to the runner.`,
        `Safe at ${base} by arrival. The book agrees.`,
        `Safe at ${base} under floodlights. Pin late.`,
        `Night arrival first at ${base}. Safe.`,
      ], seed)
    }
    return pick(LINES.safe, seed)
  }

  if (play.result === 'out' && down === 10) {
    if (base) {
      return pick([
        `All ten felled. Out at ${base}.`,
        `Defense cleared the rack. Out at ${base}.`,
        `Ten down by the return. Out at ${base}.`,
        `The spare was perfect. Out at ${base}.`,
        `Every pin fell before ${base}. Out.`,
        `A full conversion. Out at ${base}.`,
        `The defense retired the rack at ${base}.`,
        `Ten down, runner late to ${base}.`,
        `The return left nothing standing at ${base}.`,
        `All ten, then the runner. Out at ${base}.`,
        `All ten at night. Out at ${base}. Lamps hold.`,
        `The spare finished first at ${base}. Night out.`,
      ], seed)
    }
    return pick(OUT_TEN, seed)
  }

  if (play.result === 'out') {
    if (base) {
      const lastPin = down >= 9
        ? [
            `The final pin fell first at ${base}. Out.`,
            `Gunned down by the last pin at ${base}.`,
            `Last pin first at ${base}. Out.`,
            `The spare beat the runner to ${base}.`,
            `${down} down. Out at ${base}.`,
            `Throw arrived in time at ${base}.`,
            `Cleared before arrival at ${base}.`,
            `The last pin did not wait at ${base}.`,
            `Defense finished first at ${base}. Out.`,
            `The runner was late to ${base}. Out.`,
            `Last pin first at ${base} under floodlights. Out.`,
            `Night spare beat the runner to ${base}. Out.`,
          ]
        : [
            `${down} down. Out at ${base}.`,
            `Last pin first at ${base}.`,
            `Throw beat the runner to ${base}.`,
            `The final pin fell first at ${base}. Out.`,
            `Gunned down by the last pin at ${base}.`,
            `The spare beat the runner to ${base}.`,
            `Conversion complete. Out at ${base}.`,
            `${down} down. Defense finished first.`,
            `The runner was late to ${base}. Out.`,
            `Pin down, then arrival at ${base}. Out.`,
            `Last pin first at ${base} under the lamps. Out.`,
            `Night conversion at ${base}. Out, calmly.`,
          ]
      return pick(lastPin, seed)
    }
    return pick(LINES.out, seed)
  }

  if (play.result === 'miss') return pick(LINES.miss, seed)
  if (play.result === 'foul') return pick(LINES.foul, seed)
  if (play.result === 'whiff') return pick(LINES.whiff, seed)
  if (play.result === 'taken') return pick(LINES.taken, seed)
  return pick(LINES[play.result], seed)
}

export function obituary(batter: number, totalDeaths: number, seed: number): string {
  const id = pad(batter)
  const n = Math.max(0, totalDeaths | 0)
  const ordinal = n === 1 ? 'first' : n === 2 ? 'second' : n === 3 ? 'third' : `${n}th`
  const extra = [
    `Batter #${id} is deceased. The league proceeds by the book.`,
    `Roster notes the loss of #${id}. Procedure remains unchanged.`,
    `#${id} is the ${ordinal} death. The rulebook does not pause.`,
    `Notice: #${id} will not appear again. Next batter, calmly.`,
    `The park observes a brief silence for #${id}. Then procedure.`,
    `Obituary for #${id}. Awards have been applied by rule.`,
    `#${id} was hit and is deceased. Play continues in order.`,
    `The league records #${id} among the deceased. Next batter.`,
    `#${id} is deceased. The remaining roster bats on.`,
    `A death is entered for #${id}. The inning does not stop.`,
  ]
  return pick(n >= 9 ? extra.concat(OBITS.map(line => fill(line, {id}))) : extra, Math.floor(seed / 5))
}

export function splitCall(pins: number[], seed: number): string {
  const ids = [...new Set(pins.map(n => n | 0).filter(n => n >= 1 && n <= 10))].sort((a, b) => a - b)
  const key = ids.join('-')
  const left = ids.length

  if (left === 0) {
    return pick([
      'Nothing left standing. The spare is complete.',
      'The rack is empty. Conversion noted.',
      'All remaining pins are down. Spare recorded.',
      'A finished spare. The bag is no longer in doubt.',
      'No timber remains. The defense is done.',
      'Spare converted. Procedure moves on.',
      'The leave has been retired. Clean.',
      'Pins down. The spare is in the book.',
    ], seed)
  }

  if (left === 10) {
    return pick([
      'Full rack standing. A spare of ten remains.',
      'All ten still up. The defense has work.',
      'The rack was not troubled. Full spare.',
      'Ten standing. Conversion starts from scratch.',
      'A full leave. The throw has everything to do.',
      'The rack presents itself intact.',
      'Ten pins, untouched. Spare required.',
      'Full timber. The defense bowls the rack.',
    ], seed)
  }

  if (key === '7-10') {
    return pick([
      'The seven-ten remains. A professional problem.',
      'Seven-ten split. The corners keep their distance.',
      'Greek church. The spare is unkind.',
      'A 7–10 leave. Geometry is not on defense.',
      'The seven-ten stands. Conversion is unlikely to be tidy.',
      'Split of the back corners. The league has seen this.',
      'Seven and ten, unacquainted. Spare attempt follows.',
      'The 7–10 is noted. The throw must choose.',
      'Seven-ten standing. One ball, two corners.',
      'The back corners remain. Conversion is a choice.',
    ], seed)
  }

  if (key === '2-10') {
    return pick([
      'The two-ten remains. A long diagonal spare.',
      'Two-ten leave. The pins decline to cooperate.',
      'A 2–10 split. The angle is the whole problem.',
      'Two and ten, widely employed. Spare follows.',
      'The 2–10 is standing. Defense must thread it.',
      'Washout country. Two-ten, still up.',
      'A long split: two-ten. The throw is not simple.',
      'Two-ten noted. The spare is a matter of line.',
    ], seed)
  }

  if (left === 1) {
    const pin = ids[0]!
    return pick([
      `Single pin standing. The ${pin} remains.`,
      `One pin left. The ${pin} is the spare.`,
      `A lone ${pin}-pin. Conversion is administrative.`,
      `The ${pin} is still up. One throw remains.`,
      `Single-pin leave: the ${pin}. Defense proceeds.`,
      `Only the ${pin} stands. The spare is narrow.`,
      `The ${pin}-pin remains. A tidy problem.`,
      `One pin, the ${pin}. The race is simple.`,
    ], seed)
  }

  const wide = left === 2 && ids[1]! - ids[0]! >= 3
  if (wide) {
    return pick([
      `Wide split: ${ids[0]}–${ids[1]}. The spare is awkward.`,
      `${ids[0]} and ${ids[1]} remain, far apart.`,
      `A wide ${ids[0]}–${ids[1]} leave. Angle required.`,
      `Split standing. ${ids[0]}–${ids[1]}, unhelpful.`,
      `The ${ids[0]}–${ids[1]} split is noted.`,
      `Two pins, widely spaced. Spare attempt follows.`,
      `${ids[0]}–${ids[1]} remain. Conversion is not adjacent.`,
      `Wide leave: ${ids[0]} and ${ids[1]}. Defense bowls.`,
    ], seed)
  }

  if (left === 2) {
    return pick([
      `${ids[0]}–${ids[1]} remain. Spare attempt follows.`,
      `Two pins standing: ${ids[0]} and ${ids[1]}.`,
      `A ${ids[0]}–${ids[1]} leave. The throw is next.`,
      `The ${ids[0]} and ${ids[1]} are still up.`,
      `Two left. ${ids[0]}–${ids[1]}. Defense proceeds.`,
      `Leave of two: ${ids[0]}–${ids[1]}.`,
      `${ids[0]}–${ids[1]} standing. Conversion required.`,
      `The spare is two pins: ${ids[0]} and ${ids[1]}.`,
    ], seed)
  }

  return pick([
    `${left} pins remain. Spare attempt follows.`,
    `Leave of ${left}. The defense has a throw.`,
    `${left} standing. Conversion is required.`,
    `The rack is incomplete. ${left} still up.`,
    `${left} pins left. The spare is live.`,
    `A ${left}-pin leave. Defense proceeds.`,
    `${left} remain standing. The throw is next.`,
    `Incomplete rack. ${left} pins to finish.`,
  ], seed)
}

export function inningSummary(runs: number, outs: number, deaths: number, seed: number): string {
  const r = Math.max(0, runs | 0)
  const o = Math.max(0, outs | 0)
  const d = Math.max(0, deaths | 0)
  const runWord = r === 1 ? 'run' : 'runs'
  const outWord = o === 1 ? 'out' : 'outs'
  const deathWord = d === 1 ? 'death' : 'deaths'

  if (d >= 9) {
    return pick([
      ...EXTINCT,
      `Inning closed. ${d} deceased. Roster exhausted by rule.`,
      `Nine deaths, ${r} ${runWord}. The lineup is gone.`,
    ], Math.floor(seed / 5))
  }

  if (r === 0) {
    return pick([
      ...SCORELESS,
      `Scoreless inning. ${o} ${outWord}, ${d} ${deathWord}.`,
      `No runs. ${d} ${deathWord} entered. Inning closed.`,
    ], seed)
  }

  if (r >= 5) {
    return pick([
      ...EXPLOSION,
      `Inning closed. ${r} ${runWord}, ${o} ${outWord}, ${d} ${deathWord}.`,
      `${r} ${runWord} entered. The league records the surplus.`,
    ], seed)
  }

  return pick([
    ...MODEST,
    `Inning closed. ${r} ${runWord}, ${o} ${outWord}, ${d} ${deathWord}.`,
    `${r} ${runWord} scored. The book accepts the total.`,
  ], seed)
}

export function diveCall(perfect: boolean, saved: boolean, seed: number): string {
  if (perfect && saved) {
    return pick([
      'Voluntary horizontal entry. The slide beat the pin.',
      'A timed dive. The runner is safe.',
      'The slide arrived first. Safe, as intended.',
      'Clutch dive. The last pin was late.',
      'Horizontal and on time. The bag holds.',
      'The runner dove true. Safe by a slide.',
      'Perfect entry. The pin finished second.',
      'A clean slide. The league records safe.',
    ], seed)
  }
  if (perfect) {
    return pick([
      'Crisp form on the dive. The outcome stands.',
      'The slide was well made. The ruling is unchanged.',
      'Good form. Arrival had already decided it.',
      'A tidy dive. The book does not revise the call.',
      'The runner slid cleanly. Procedure proceeds.',
      'Form was correct. The result stands.',
      'An orderly dive. Nothing further is required.',
      'The slide was professional. The call remains.',
    ], seed)
  }
  return pick([
    'Premature dive. Infield friction intervened.',
    'Early horizontal entry. The clay took over.',
    'The dive began too soon. Friction noted.',
    'A belly-first arrival. The timing was early.',
    'Premature slide. The runner skidded short.',
    'The dive left early. Dirt completed the trip.',
    'Early entry. Infield clay recorded the error.',
    'The runner dove ahead of the bag. Friction followed.',
  ], seed)
}

export function streakCall(hitStreak: number, clearStreak: number, seed: number): string {
  const hits = Math.max(0, hitStreak | 0)
  const clears = Math.max(0, clearStreak | 0)
  if (clears >= 3) {
    return pick([
      'Three clean racks in succession. The league notes a turkey.',
      `${clears} consecutive clears. A turkey is entered.`,
      'Clean racks in a row. The book records a turkey.',
      `Turkey. ${clears} racks retired without a spare.`,
      'Successive clears. The league notes the turkey.',
      `${clears} clean racks. Procedure acknowledges the streak.`,
      'A turkey, filed without ceremony.',
      `The offense cleared ${clears} racks running. Turkey.`,
    ], seed)
  }
  if (hits >= 3) {
    const n = hits === 3 ? 'Three' : hits === 4 ? 'Four' : String(hits)
    return pick([
      `${n} consecutive batters safely aboard. The book stays open.`,
      `${hits} straight aboard. The inning continues.`,
      'A hitting streak is noted. The book stays open.',
      `${n} batters reached. Procedure proceeds.`,
      `Safe aboard, ${hits} in succession. The league notices.`,
      'Consecutive traffic. The defense is still employed.',
      `${hits} straight on base. The book remains open.`,
      'A quiet streak of arrivals. Play continues.',
    ], seed)
  }
  return pick([
    'The sequence continues. No streak is entered.',
    'No streak of note. The book stays ordinary.',
    'Play proceeds without a recorded streak.',
    'The league notes no consecutive distinction.',
  ], seed)
}

export function closeFinishCall(safe: boolean, marginSeconds: number, seed: number): string {
  const margin = Number.isFinite(marginSeconds) ? Math.max(0, marginSeconds) : 0
  const stamp = margin.toFixed(2)
  if (margin <= 0.15) {
    if (safe) {
      return pick([
        `Margin of ${stamp} seconds. Officially unhurried.`,
        `Safe by ${stamp} seconds. The book is unmoved.`,
        `A ${stamp}-second margin. Safe, narrowly.`,
        `Photo finish. Safe by ${stamp} seconds.`,
        `${stamp} seconds. The runner holds the bag.`,
        `Close enough for the form. Safe by ${stamp}.`,
        `The pin was ${stamp} seconds late. Safe.`,
        `Margin ${stamp}. Officially a safe arrival.`,
      ], seed)
    }
    return pick([
      `Margin of ${stamp} seconds. Officially unhurried.`,
      `Out by ${stamp} seconds. The book is unmoved.`,
      `A ${stamp}-second margin. Out, narrowly.`,
      `Photo finish. Out by ${stamp} seconds.`,
      `${stamp} seconds. The last pin arrived first.`,
      `Close enough for the form. Out by ${stamp}.`,
      `The runner was ${stamp} seconds late. Out.`,
      `Margin ${stamp}. Officially an out.`,
    ], seed)
  }
  if (safe) {
    return pick([
      `Safe by ${stamp} seconds. No inquiry required.`,
      `Margin ${stamp}. The runner is safe.`,
      `Arrival first, by ${stamp} seconds.`,
    ], seed)
  }
  return pick([
    `Out by ${stamp} seconds. No inquiry required.`,
    `Margin ${stamp}. The runner is out.`,
    `The pin finished first, by ${stamp} seconds.`,
  ], seed)
}

export function shiftCall(shift: Shift, seed: number): string {
  if (shift === 'left') {
    return pick([
      'Fielder pulled left toward third. The right side is open.',
      'Defense shades left. First remains available.',
      'The glove moves to third. The right lane is unattended.',
      'Shift left. Second and first have room.',
      'Fielder commits to third. The other bags wait.',
      'Left shade noted. The right side is open.',
    ], seed)
  }
  if (shift === 'right') {
    return pick([
      'Defense shades right. Second and third remain unguarded.',
      'Fielder pulled right toward first. The left side is open.',
      'The glove moves to first. Third is unattended.',
      'Shift right. Second and third have room.',
      'Fielder commits to first. The other bags wait.',
      'Right shade noted. The left side is open.',
    ], seed)
  }
  return pick([
    'Fielder holds the center. Both corners stay honest.',
    'No shade. The defense stands in the middle.',
    'Center alignment. Neither wing is conceded.',
    'The glove remains central. Procedure is unchanged.',
    'Middle hold. Left and right are equally watched.',
    'Defense stays home. The lanes are even.',
  ], seed)
}

export function pitchZoneCall(zone: PitchZone, seed: number): string {
  if (zone === 'inside') {
    return pick([
      'Tight inside. Statutory hazard.',
      'Inside lane. Lean at your own risk.',
      'The pitch comes in. The book is watching.',
      'Inner half. Bail remains available.',
      'Tight inside. Procedure favors caution.',
      'The offering crowds the plate. Hazard noted.',
      'Inside lane. Release early or bail. Both are legal.',
    ], seed)
  }
  if (zone === 'outside') {
    return pick([
      'Outside corner. Room to drive it late.',
      'Outer half. A late cut still has a lane.',
      'The pitch stays away. First is in play.',
      'Outside corner. Reach is optional.',
      'Away from the hands. Late timing remains legal.',
      'Outer edge. The plate is not crowded.',
    ], seed)
  }
  return pick([
    'Center cut. The pocket is open.',
    'Middle lane. On-time contact is the read.',
    'The pitch takes the heart. Second is available.',
    'Center cut. The pocket remains open.',
    'Down the middle. Timing decides the bag.',
      'Heart of the lane. The book is ordinary.',
      'Center cut. On-time lumber is the assignment.',
    ], seed)
}

export function highlightCall(kind: 'homer' | 'clear' | 'dive' | 'split' | 'close' | 'death', seed: number): string {
  if (kind === 'homer') {
    return pick([
      'Play of the Game. The ball left the park.',
      'Highlight. A home run, entered without fuss.',
      'The reel returns to the fence. All scored.',
      'Play of the Game: gone, and recorded.',
      'Instant replay. The yard could not hold it.',
      'Highlight reel. Home run, calmly filed.',
    ], seed)
  }
  if (kind === 'clear') {
    return pick([
      'Play of the Game. All ten, no spare required.',
      'Highlight. The rack was retired on the shot.',
      'The reel returns to a clean clear.',
      'Play of the Game: ten down, bag held.',
      'Instant replay. The defense was unemployed.',
      'Highlight reel. All ten, as entered.',
    ], seed)
  }
  if (kind === 'dive') {
    return pick([
      'Play of the Game. The slide beat the pin.',
      'Highlight. Voluntary horizontal entry, on time.',
      'The reel returns to the dive.',
      'Play of the Game: a timed slide.',
      'Instant replay. The bag was taken low.',
      'Highlight reel. The dive is entered.',
    ], seed)
  }
  if (kind === 'split') {
    return pick([
      'Play of the Game. The leave was unkind.',
      'Highlight. A split stood, and the race followed.',
      'The reel returns to the remaining pins.',
      'Play of the Game: geometry on the rack.',
      'Instant replay. The spare was not adjacent.',
      'Highlight reel. The split is noted.',
    ], seed)
  }
  if (kind === 'close') {
    return pick([
      'Play of the Game. The margin was administrative.',
      'Highlight. Arrival and pin nearly agreed.',
      'The reel returns to the photo finish.',
      'Play of the Game: a close finish.',
      'Instant replay. The book needed the ticks.',
      'Highlight reel. The margin was thin.',
    ], seed)
  }
  return pick([
    'Play of the Game. The league records a death.',
    'Highlight. Procedure followed a fatal pitch.',
    'The reel returns to the cap. Calmly.',
    'Play of the Game: deceased, first awarded.',
    'Instant replay. The book did not pause.',
    'Highlight reel. A death, entered by rule.',
  ], seed)
}

function countWord(n: number) {
  const words = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']
  return n >= 0 && n < words.length ? words[n]! : String(n)
}

export function pachinkoCall(hits: number, section: number, totalDeadFans: number, seed: number): string {
  const n = Math.max(0, hits | 0)
  const sec = Math.max(0, section | 0)
  const dead = Math.max(0, totalDeadFans | 0)
  const hitWord = countWord(n)
  const deadWord = countWord(dead)

  if (dead >= 10) {
    return pick([
      `${deadWord} empty seats in left-center. Ticket demand remains brisk.`,
      `Twelve empty seats in left-center. Ticket demand remains brisk.`,
      `Section ${sec} shows a noticeable crater. Protective netting remains under committee review.`,
      `${dead} seats are vacant. The fans are literally diehard.`,
      `Devastation in the stands is now measurable. Survivors decline to relocate.`,
      `Section ${sec} records ${dead} vacancies. Netting is still under review.`,
      `The bleachers have thinned by ${dead}. Ticket demand remains brisk.`,
      `A crater is noted in Section ${sec}. The league proceeds without netting.`,
    ], seed)
  }

  if (n >= 4) {
    return pick([
      `Section ${sec} records ${n} fatalities. Protective netting remains under committee review.`,
      `Section 104 records four fatalities. Protective netting remains under committee review.`,
      `${hitWord} consecutive skulls in the bleachers. The fans are literally diehard.`,
      `Six consecutive skulls in the bleachers. The fans are literally diehard.`,
      `Pachinko trajectory confirmed across three tiers. Survivors decline to relocate.`,
      `Mass bleacher cascade in Section ${sec}. Protective netting remains under committee review.`,
      `${hitWord} paying customers were retired in sequence. The fans are literally diehard.`,
      `The ball toured Section ${sec} without a safety net. Procedure notes ${n} fatalities.`,
    ], seed)
  }

  if (n >= 2) {
    return pick([
      `Section ${sec} records ${n} fatalities. Protective netting remains under committee review.`,
      `${hitWord} consecutive skulls in the bleachers. The fans are literally diehard.`,
      `Pachinko continuation confirmed in Section ${sec}. Survivors decline to relocate.`,
      `A second bounce found another paying customer. Netting is still under review.`,
      `${n} seats in Section ${sec} are now empty. Ticket demand remains brisk.`,
      `The combo continued through the bleachers. The fans are literally diehard.`,
      `Section ${sec} lost ${n} spectators. Protective netting remains under committee review.`,
      `Consecutive pachinko contact. The league still has no safety netting.`,
    ], seed)
  }

  return pick([
    `Section ${sec} records a fatality. Protective netting remains under committee review.`,
    `One skull in the bleachers. The fans are literally diehard.`,
    `Pachinko contact confirmed in Section ${sec}. Survivors decline to relocate.`,
    `A paying customer was retired in Section ${sec}. Ticket demand remains brisk.`,
    `The home run found the stands. This league still has no safety netting.`,
    `Section ${sec} is down one seat. The fans are literally diehard.`,
    `Bleacher contact noted. Protective netting remains under committee review.`,
    `A spectator in Section ${sec} did not relocate in time. Procedure continues.`,
  ], seed)
}

export function dragCall(batter: number, destination: 'first' | 'second' | 'third' | 'home', seed: number): string {
  const id = pad(batter)
  const bagName = destination === 'home' ? 'home plate' : destination
  if (destination === 'home') {
    return pick([
      `Teammate delivers deceased #${id} across home plate by the wrist. Dead run stands.`,
      `Batter #${id} is hauled across home by the left ankle. Legal advance.`,
      `A teammate drags #${id} over the plate by the arm. The run is entered.`,
      `Deceased #${id} crosses home plate by escort. Dead run stands.`,
      `The body of #${id} is delivered home by the wrist. Procedure awards the run.`,
      `Teammate hauls #${id} across home by the ankle. Legal advance.`,
      `#${id} is brought home by the arm. The book records the run.`,
      `Corpse escort to home plate. Batter #${id} scores by rule.`,
    ], seed)
  }
  return pick([
    `Batter #${id} is hauled to ${destination} by the left ankle. Legal advance.`,
    `Teammate delivers deceased #${id} to ${bagName} by the wrist. The advance stands.`,
    `A teammate drags #${id} to ${destination} by the arm. Legal advance.`,
    `Deceased #${id} is escorted to ${destination} by the ankle. Procedure holds.`,
    `The body of #${id} is hauled to ${bagName}. Legal advance.`,
    `Teammate hauls #${id} to ${destination} by the left ankle. The bag is occupied.`,
    `#${id} is brought to ${destination} by the wrist. Legal advance.`,
    `Corpse escort to ${destination}. Batter #${id} advances by rule.`,
  ], seed)
}

export function weightCall(weight: BallWeight, seed: number): string {
  if (weight === 8) {
    return pick([
      'Eight-pound flyer. Light maple, homer hazard.',
      'The 8 lb ball is a light flyer. Fence risk is elevated.',
      'Scout read: 8 lb. It carries, and the bleachers notice.',
      'Light flyer on the mound. Homer hazard, as advertised.',
      'Eight pounds. The ball leaves the yard more readily.',
      'An 8 lb offering. Contact tends to travel.',
      'Light ball, high flight. The fence is in play.',
      'The 8 lb flyer is noted. Paying customers should sit alert.',
      'Eight pounds. Drive it, and the yard gets short.',
    ], seed)
  }
  if (weight === 16) {
    return pick([
      'Sixteen-pound anvil. Heavy maple, rack crusher.',
      'The 16 lb ball is a heavy anvil. Racks do not enjoy it.',
      'Scout read: 16 lb. It stays low and finishes timber.',
      'Heavy anvil on the mound. Rack crusher, as advertised.',
      'Sixteen pounds. The lane takes the weight.',
      'A 16 lb offering. Contact tends to punish the rack.',
      'Heavy ball, short flight. The pins are the target.',
      'The 16 lb anvil is noted. Conversion odds improve.',
      'Sixteen pounds. Square it up and finish the rack.',
    ], seed)
  }
  return pick([
    'Twelve-pound regulation. Balanced maple, honest curve.',
    'The 12 lb ball is the regulation curve ball.',
    'Scout read: 12 lb. Neither flyer nor anvil.',
    'Regulation weight on the mound. The book is ordinary.',
    'Twelve pounds. Curve and carry stay in proportion.',
    'A 12 lb offering. The league considers this standard.',
    'Balanced ball, familiar flight. Procedure is unchanged.',
    'The 12 lb regulation ball is noted. No special hazard.',
  ], seed)
}

export function pitchModeCall(result: Result, weight: BallWeight, spin: number, seed: number): string {
  const curve = Math.abs(Number.isFinite(spin) ? spin : 0) >= 0.45
  const w = weight === 8 || weight === 16 ? weight : 12

  if (result === 'whiff' && curve) {
    return pick([
      'Nasty curveball. The batter cut air. Strike.',
      'The curve bent past the lumber. Whiff recorded.',
      'A spinning offering. The swing arrived late to the facts.',
      'Curveball, no contact. The count advances.',
      'The break defeated the cut. Strike.',
      'Spin took the lane. The batter found none of it.',
      'A professional curve. Empty lumber.',
      'The ball turned. The bat did not. Strike.',
    ], seed)
  }

  if (result === 'death') {
    return pick([
      'Lethal brushback. The ruling is apology-free.',
      'Inside and fatal. Procedure applies without comment.',
      'The pitch found the batter. No apology is entered.',
      'Brushback completed. First is awarded by rule.',
      'A lethal inside offering. The league proceeds calmly.',
      'The batter was retired on the pitch. Apology declined.',
      'Fatal brushback. The book does not require remorse.',
      'Inside pitch, permanent result. Procedure follows.',
    ], seed)
  }

  if (result === 'homer' && w === 8) {
    return pick([
      'The 8 lb meatball left the yard and entered the paying customers.',
      'Light flyer, poorly located. The bleachers received it.',
      'An 8 lb mistake. The ball toured the stands.',
      'The meatball carried. Section seating is now involved.',
      'Eight pounds, center cut, gone. The fans are literally diehard.',
      'A light offering was launched into the paying customers.',
      'The 8 lb ball did not stay in the park. Netting remains under review.',
      'Meatball, light weight, bleacher trajectory. Procedure continues.',
    ], seed)
  }

  if (result === 'homer') {
    return pick([
      `The ${w} lb offering left the park. All score.`,
      'The pitch was elevated. The fence did not hold it.',
      'A hittable ball. The yard is cleared.',
      'Location failed. The home run is entered.',
      `The ${w} lb pitch carried over the wall.`,
      'The offering was driven out. Scorekeepers proceed.',
    ], seed)
  }

  if (result === 'whiff') {
    return pick([
      'The batter missed. Strike, from the mound.',
      'No contact. The offering did its work.',
      'A clean miss. The pitcher keeps the count.',
      'Empty lumber. The pitch is entered as a strike.',
      'The swing found air. Advantage, pitcher.',
      'Whiff recorded. The ball continued.',
    ], seed)
  }

  if (result === 'taken') {
    return pick([
      'Taken for a strike. The batter declined.',
      'Called strike. The offering stood.',
      'No swing. The pitcher is credited.',
      'The pitch was accepted. Strike.',
      'Stillness at the plate. Strike recorded.',
      'A called strike, entered without argument.',
    ], seed)
  }

  if (result === 'clear') {
    return pick([
      w === 16 ? 'The 16 lb anvil retired the rack. All ten.' : 'The offering was driven through all ten.',
      'Contact, then a clean rack. Base secured.',
      'The pitch was put in play. Ten pins fell.',
      'All ten on the shot. The pitcher notes the damage.',
      'A struck ball cleared the rack.',
      'Ten down from the offering. Hold the bag.',
    ], seed)
  }

  if (w === 16) {
    return pick([
      `Sixteen pounds, ${result}. The anvil stayed heavy.`,
      `The 16 lb offering produced a ${result}.`,
      'Heavy ball, recorded result. Procedure continues.',
      `A 16 lb pitch ended as ${result}.`,
    ], seed)
  }

  if (w === 8) {
    return pick([
      `Eight pounds, ${result}. The flyer stayed light.`,
      `The 8 lb offering produced a ${result}.`,
      'Light ball, recorded result. Procedure continues.',
      `An 8 lb pitch ended as ${result}.`,
    ], seed)
  }

  if (curve) {
    return pick([
      `Curve noted. The result is ${result}.`,
      `Spin was applied. The book records ${result}.`,
      `A turning offering. Outcome: ${result}.`,
      `The curve finished as ${result}.`,
    ], seed)
  }

  return pick([
    `Regulation offering. The result is ${result}.`,
    `The 12 lb pitch ended as ${result}.`,
    `Pitch complete. Procedure records ${result}.`,
    `From the mound: ${result}.`,
  ], seed)
}

export function battingCall(power: number | undefined, quality: number | undefined, result: Result, seed: number): string {
  const p = power != null && Number.isFinite(power) ? power : null
  const q = quality != null && Number.isFinite(quality) ? quality : null
  const crush = p != null && p >= 0.96
  const glance = q != null && q < 0.45
  const hurried = p != null && p < 0.7
  const squared = q != null && q >= 0.85
  const scored = result === 'clear' || result === 'homer' || result === 'safe'
  const wasted = result === 'whiff' || result === 'foul'
  const failed = result === 'out' || result === 'foul' || result === 'miss' || result === 'whiff'

  if (crush && (result === 'clear' || result === 'homer')) {
    return pick([
      'Locked squarely at the arrows. Lumber and maple agreed completely.',
      'Full arrow lock. The shot left on the intended line.',
      'Maximum crush, recorded at the arrows. The rack received it.',
      'The lock held at the arrows. Contact followed without argument.',
      'Arrow power complete. The league notes a committed swing.',
      'Locked at the mark. The ball departed as scheduled.',
      'A full lock at the arrows. Procedure accepts the result.',
      'Crush confirmed. Lumber and maple agreed completely.',
      'Full lock, full result. The arrows did their job.',
      'Full lock under the lamps. Crush entered, no fuss.',
      'Arrow crush at night. The ash answered completely.',
    ], seed)
  }

  if (crush && wasted) {
    return pick([
      'Full commitment at the arrows. Entirely wasted on air.',
      'Maximum lock. The swing found none of the offering.',
      'Arrow power complete. The count still moved against the batter.',
      'Locked at full crush. The ball declined the invitation.',
      'A perfect lock, applied to empty air.',
      'Full arrows. The miss is entered without ceremony.',
      'The lock was complete. The contact was not.',
      'Maximum crush. The foul or miss stands as called.',
      'The lock was perfect. The window was not. Adjust release.',
      'Full lock, night air. The crush found none of it.',
      'Maximum arrows. The wicked hook kept the miss.',
    ], seed)
  }

  if (glance && scored) {
    return pick([
      'Glancing contact off the handle. The league counts ugly hits at full value.',
      'Clipped off the end of the bat. The result still stands.',
      'Off-center lumber. The book does not discount the hit.',
      'A jammed handle. Safe enough, and entered at full value.',
      'The barrel was elsewhere. The hit is still a hit.',
      'Glancing wood. Procedure awards the same bag.',
      'Handle contact. Ugly, legal, and counted.',
      'The shot left the handle. The league counts it in full.',
      'Handle hit, full value. Square the next one.',
      'Glancing handle under floodlights. Ugly, legal, counted.',
      'Clipped ash at night. The book still pays full value.',
    ], seed)
  }

  if (hurried && failed) {
    return pick([
      'Hurried cut off the back foot. The arrows were available.',
      'A quick swing, short of the lock. The arrows were available.',
      'Low power, early lumber. The mark went unused.',
      'The cut arrived without the arrows. The result followed.',
      'Off the back foot. Full lock was still on offer.',
      'A hurried offering of lumber. The arrows were available.',
      'Short of the lock. The out or foul is entered.',
      'Quick hands, incomplete power. The book is unmoved.',
      'Short of the arrows. Hold longer for the lock.',
      'Hurried cut at night. The arrows were still available.',
      'Quick lumber under the lamps. Power stayed unused.',
    ], seed)
  }

  if (squared) {
    return pick([
      'Dead-center contact. The barrel found the maple.',
      'Squared up. The shot left clean.',
      'The sweet spot answered. Contact is entered.',
      'Center of the barrel. No handle involved.',
      'A square cut. The league notes the quality.',
      'Barrel on maple. The result follows cleanly.',
      'Dead-center lumber. Procedure proceeds.',
      'Squared contact. The ball took the intended line.',
      'Barrel found maple. Repeat that window.',
      'Squared under floodlights. The ash barrel held.',
      'Dead-center at night. Splinters optional, quality not.',
    ], seed)
  }

  if (glance) {
    return pick([
      'Glancing contact off the handle. The ruling stands.',
      'Clipped off the end of the bat. Procedure continues.',
      'Off-center lumber. The book records the result.',
      'A jammed handle. The call is unchanged.',
      'Handle contact. The league enters the outcome.',
      'The barrel was elsewhere. The ruling holds.',
      'Glancing contact at night. The ruling stands.',
      'Off-center ash under floodlights. Procedure continues.',
    ], seed)
  }

  return pick([
    'The swing is entered. Procedure records the result.',
    'Contact quality noted. The book moves on.',
    'Lumber met the offering. The ruling stands.',
    'A completed cut. Scorekeepers proceed.',
    'The batter swung. The league files the outcome.',
    'Swing recorded. No further comment is required.',
    'Night swing entered. Floodlights hold. Procedure proceeds.',
    'The cut is filed. Sponsor copy remains unread.',
  ], seed)
}

export function nightSponsorCall(seed: number): string {
  return pick([
    'Night game. Floodlights hold. Procedure continues.',
    'The unethical sponsor remains on the wall. Play proceeds.',
    'Sponsor copy is lit. The league does not read it aloud.',
    'Floodlights, ash dust, and a calm ruling. Night procedure.',
    'The night board sells something. The book sells nothing.',
    'A wicked hook is still a legal offering. Night game.',
    'Splintered ash under floodlights. Scorekeepers proceed.',
    'The park is dark beyond the lamps. Procedure is not.',
    'Paid signage glows. The ruling stays unpaid and dry.',
    'Night air, cheap beer light, and an honest count.',
  ], seed)
}

export function cleanExitCall(weight?: BallWeight, seed?: number): string {
  const n = seed ?? 0
  if (weight === 8) {
    return pick([
      'Eight-pound flyer. Clean exit. Zero fans were struck.',
      'The 8 lb ball left the yard. Spectator count unchanged.',
      'Light flyer, clean exit. No Diehard bonus was issued.',
      'Eight pounds cleared the fence. Zero spectator fatalities.',
      'The flyer is gone. Management notes the unpaid bonus.',
      '8 lb moonshot. A Civic suffered. The fans did not.',
      'Light ball, clean exit. The bleachers remain occupied.',
      'Flyer over the wall. Zero fans struck. Civic totaled.',
    ], n)
  }
  if (weight === 16) {
    return pick([
      'Sixteen-pound anvil still left the yard. Zero fans struck.',
      'The 16 lb ball cleared the park. Spectator count holds.',
      'Heavy anvil, clean exit. No Diehard bonus was issued.',
      'Sixteen pounds over the fence. Zero spectator fatalities.',
      'The anvil departed. Management notes the unpaid bonus.',
      '16 lb moonshot. A Civic suffered. The fans did not.',
      'Heavy ball, clean exit. The bleachers remain occupied.',
      'Anvil over the wall. Zero fans struck. Civic totaled.',
    ], n)
  }
  if (weight === 12) {
    return pick([
      'Regulation ball. Clean exit. Zero spectator fatalities.',
      'The 12 lb ball left the park. Spectator count unchanged.',
      'Twelve pounds, clean exit. No Diehard bonus was issued.',
      'Regulation moonshot. A Civic suffered. The fans did not.',
      'The 12 lb shot is gone. Management notes the lost bonus.',
      'Clean exit on the regulation ball. Fans remain alive.',
      'Twelve pounds over the wall. Zero fans were struck.',
      'Regulation flyer of sorts. Civic totaled. Fans unhurt.',
    ], n)
  }
  return pick([
    'Clean exit. The ball left the park. Zero fans were struck.',
    'Smash ping. Out of the yard. Zero spectator fatalities.',
    'Left the stadium. A 2004 Civic is totaled. No fans hit.',
    'Moonshot. Zero spectator fatalities. Diehard bonus unpaid.',
    'The ball cleared the fence and a Civic. Fans remain alive.',
    'Clean exit over the wall. Management mourns the lost bonus.',
    'Out of the park. Zero fans struck. The Civic did not survive.',
    'Home-run ping. Clean exit. Spectator fatality count: zero.',
    'Gone from the stadium. Zero fans hit. The bonus stays unpaid.',
    'The shot left the yard. No spectator was troubled. Civic: gone.',
  ], n)
}

export function fielderDownCall(seed?: number): string {
  return pick([
    "Line drive off the shortstop's sternum. No spare attempt will be forthcoming.",
    'The shortstop took a line drive. The spare is cancelled.',
    'Fielder down on contact. Procedure notes a stunned infield.',
    'Line drive, torso. The fielder is unavailable for comment.',
    'A frozen rope found the shortstop. No throw will follow.',
    'The defense absorbed the shot. Spare plans are withdrawn.',
    'Knocked flat on the cut. The league records a quiet infield.',
    'Line drive to the chest. Medical staff will handle the spare.',
    'The fielder is down. Retrieval is postponed without debate.',
    'Contact with the shortstop. The spare window is closed.',
  ], seed ?? 0)
}

export function corpseBounceCall(base?: Base, seed?: number): string {
  const n = seed ?? 0
  const bagName = base === 1 || base === 2 || base === 3 ? BASE[base] : ''
  if (bagName) {
    return pick([
      `Ricochets off the late runner at ${bagName}. A corpse is part of the field.`,
      `The ball caroms off the deceased at ${bagName}. League rules allow it.`,
      `Dead teammate at ${bagName} remains in play. The ricochet stands.`,
      `Bounce off the late runner at ${bagName}. The corpse is field equipment.`,
      `The shot meets the body at ${bagName}. Procedure records a legal carom.`,
      `Ricochet at ${bagName}. The late runner is classified as terrain.`,
      `Off the deceased at ${bagName}. The ball continues. The ruling holds.`,
      `A corpse at ${bagName} redirected the ball. The league is unmoved.`,
    ], n)
  }
  return pick([
    'Ricochets off the late runner. League rules classify a corpse as part of the field.',
    'The ball caroms off a deceased teammate. The ricochet is legal.',
    'Dead runner, live ricochet. The corpse remains field equipment.',
    'Bounce off the late teammate. Procedure records a lawful carom.',
    'The shot meets a body on the bag. The ball continues.',
    'Ricochet off the deceased. The league classifies the body as terrain.',
    'Off the late runner. The carom stands. No further comment.',
    'A corpse redirected the ball. The league is unmoved.',
  ], n)
}

export function lightShatterCall(towerName: string, brokenCount: number, seed?: number): string {
  const n = seed ?? 0
  if (brokenCount >= 4) {
    return pick([
      `${towerName} tower obliterated. All four floodlights are out. Play continues in emergency darkness.`,
      `Total blackout. ${towerName} is the fourth tower down. Scoreboard glow deemed legally playable.`,
      `${towerName} gone — all four outfield light banks destroyed. The league declines to postpone.`,
      `${towerName} shattered. Zero towers remain. Batters are advised to listen closely.`,
    ], n)
  }
  return pick([
    `${towerName} floodlight obliterated. The league will play in partial darkness. +3 bonus.`,
    `Direct hit on the ${towerName} light tower. The electric bill has been forwarded to the batter. +3 bonus.`,
    `${towerName} halide bank shattered. Spark shower cleared from the bleachers. +3 bonus.`,
    `Lights out in ${towerName}. Electrical contractor quoted six weeks; next pitch proceeds. +3 bonus.`,
    `Roy Hobbs territory in ${towerName}. Fifty-five bulbs converted to confetti. +3 bonus.`,
    `${towerName} tower dark. Management classifies falling tungsten as an ambiance upgrade. +3 bonus.`,
  ], n)
}

const STUFF_NAME: Record<Stuff, string> = {
  fastball: 'fastball',
  changeup: 'changeup',
  curve: 'curve',
  slider: 'slider',
  stall: 'stall',
  spinner: 'spinner',
  knuckle: 'knuckleball',
}

function levelName(level: Level) {
  return LEVELS[level] ?? LEVELS[0]
}

function ordinal(n: number) {
  const v = Math.max(0, n | 0)
  const teen = v % 100
  if (teen >= 11 && teen <= 13) return `${v}th`
  if (v % 10 === 1) return `${v}st`
  if (v % 10 === 2) return `${v}nd`
  if (v % 10 === 3) return `${v}rd`
  return `${v}th`
}

function halfName(half: 'top' | 'bottom') {
  return half === 'bottom' ? 'bottom' : 'top'
}

/** Forty alley surnames with initials. Original staff, not a real roster. */
export const PITCHER_NAMES = [
  'R. Dunleavy',
  'M. Skovran',
  'T. Pell',
  'J. Harrow',
  'D. Kowal',
  'B. Rennick',
  'C. Voss',
  'A. Lentz',
  'P. Gorski',
  'H. Mullen',
  'S. Brubaker',
  'W. Tkach',
  'F. Odell',
  'L. Pender',
  'N. Krupa',
  'E. Sotak',
  'G. Wenzel',
  'K. Duda',
  'R. Mabry',
  'T. Holveck',
  'J. Pruitt',
  'M. Zeller',
  'D. Fenwick',
  'B. Ostrow',
  'C. Lapp',
  'A. Novak',
  'P. Rudd',
  'H. Sipe',
  'S. Colvin',
  'W. Dreher',
  'F. Banas',
  'L. Keough',
  'N. Palko',
  'E. Trask',
  'G. Mertz',
  'K. Hoban',
  'R. Stoltz',
  'T. Ivey',
  'J. Cermak',
  'M. Ullman',
] as const

/** Seeds step through these in order, so there have to be more of them than a long game has pitches. */
export function pitchCall(stuff: Stuff, level: Level, seed: number): string {
  const pitch = STUFF_NAME[stuff] ?? 'offering'
  const grade = levelName(level)
  return pick([
    `The ${grade} arm offers a ${pitch}.`,
    `A ${pitch} is on the way from a ${grade} pitcher.`,
    `${grade} delivery of a ${pitch} is entered without comment.`,
    `The book lists this offering as a ${pitch}.`,
    `${pitch[0]!.toUpperCase()}${pitch.slice(1)} from the ${grade} chair.`,
    `The ${grade} arm has declared a ${pitch}.`,
    `This pitch is a ${pitch} thrown at ${grade} pace.`,
    `The ${grade} pitcher has chosen the ${pitch}.`,
    `The lane is set for a ${pitch} at ${grade} grade.`,
    `A ${pitch} leaves the hand on ${grade} work.`,
    `The card marks this offering as a ${pitch}.`,
    `${grade} work, and the pitch is a ${pitch}.`,
    `A ${pitch} is entered from the ${grade} rubber.`,
    `The ${grade} arm has filed a ${pitch}.`,
    `This ${pitch} is thrown on ${grade} orders.`,
    `The league records a ${pitch} at ${grade} grade.`,
    `Rubber to plate, the call is ${pitch}.`,
    `A ${grade} ${pitch} is now in the lane.`,
    `The offering is a ${pitch}, grade ${grade}.`,
    `${pitch[0]!.toUpperCase()}${pitch.slice(1)} is the listed pitch.`,
    `The ${grade} chair sends a ${pitch}.`,
    `No remark beyond the ${pitch} itself.`,
    `This pitch is filed as a ${pitch}.`,
    `The arm works ${grade} and throws a ${pitch}.`,
    `A ${pitch} proceeds at ${grade} pace.`,
    `The book has the ${pitch} on this pitch.`,
    `${grade} delivery, ${pitch}, entered plainly.`,
    `The lane receives a ${pitch} from ${grade}.`,
    `Called from the rubber: ${pitch}.`,
    `The ${grade} pitcher stays with the ${pitch}.`,
    `A ${pitch} is the pitch of record.`,
    `This ${grade} offering is a ${pitch}.`,
    `The staff lists the pitch as ${pitch}.`,
    `${pitch[0]!.toUpperCase()}${pitch.slice(1)}, thrown at ${grade} grade.`,
    `The ${grade} arm does not disguise the ${pitch}.`,
    `A ${pitch} leaves on the ${grade} count.`,
    `The pitch card reads ${pitch}.`,
    `Officially, this is a ${pitch}.`,
    `The ${grade} rubber produces a ${pitch}.`,
    `A ${pitch} is on the card for this pitch.`,
    `The league accepts the ${pitch} as thrown.`,
    `${grade} pace, and the pitch is a ${pitch}.`,
    `The arm has shown a ${pitch}.`,
    `This delivery is a ${pitch} and nothing else.`,
    `A ${pitch} is rolled on ${grade} work.`,
    `The ${grade} pitcher offers the ${pitch} on schedule.`,
    `Pitch entered: ${pitch}, ${grade} grade.`,
    `The book takes the ${pitch} without comment.`,
    `A ${pitch} is the ${grade} selection.`,
    `The lane is open for a ${pitch}.`,
    `${pitch[0]!.toUpperCase()}${pitch.slice(1)} from a ${grade} arm.`,
    `The ${grade} call on this pitch is ${pitch}.`,
    `A ${pitch} is thrown and recorded.`,
    `The pitcher has declared ${pitch}.`,
    `This ${pitch} is ${grade} work, plainly.`,
    `The offering remains a ${pitch}.`,
    `A ${grade} arm, a ${pitch}, no further note.`,
    `The card is marked ${pitch}.`,
    `${grade} pitcher, ${pitch}, entered in order.`,
    `The pitch is a ${pitch} at ${grade} grade.`,
    `The radar and the book agree on a ${pitch}.`,
    `The windup promised a ${pitch} and was good for it.`,
    `A ${pitch} has been served to the plate.`,
    `The ${grade} arm is not sorry about the ${pitch}.`,
    `One ${pitch}, delivered to the address on file.`,
    `The ${grade} pitcher regards the ${pitch} as settled.`,
    `Our records will show a ${pitch}.`,
    `A ${pitch} arrived without an appointment.`,
    `The ${grade} office has released a ${pitch}.`,
    `That was a ${pitch}, for those keeping the book.`,
    `The ${pitch} met every requirement at ${grade} grade.`,
  ], seed)
}

export function pitcherIntro(name: string, number: number, level: Level, seed: number): string {
  const id = pad(number)
  const grade = levelName(level)
  return pick([
    `${name}, number ${id}, takes the rubber at ${grade} grade.`,
    `Now pitching ${name}, number ${id}, listed ${grade}.`,
    `${name} enters wearing ${id} and carded as ${grade}.`,
    `The staff sends ${name}, number ${id}, a ${grade} arm.`,
    `${name} of the ${grade} chair, number ${id}, has the ball.`,
    `The change is complete with ${name}, number ${id}, ${grade}.`,
    `${name} walks in at ${grade} pace wearing number ${id}.`,
    `On the rubber is ${name}, number ${id}, ${grade} as filed.`,
    `The league introduces ${name}, number ${id}, ${grade}.`,
    `${name}, number ${id}, will work this half at ${grade}.`,
    `A ${grade} assignment goes to ${name} wearing ${id}.`,
    `${name} is announced at number ${id} and grade ${grade}.`,
  ], seed)
}

export function pitcherAngry(name: string, batter: number, homers: number, seed: number): string {
  const id = pad(batter)
  const n = Math.max(0, homers | 0)
  const times = n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`
  return pick([
    `${name} has noticed that batter ${id} has homered ${times}.`,
    `The arm is watching batter ${id} after ${n} home runs.`,
    `${name} keeps a book on batter ${id} after ${n} home runs.`,
    `Staff notes ${name} is displeased with batter ${id} and ${n} homers.`,
    `${name} has seen batter ${id} go deep ${times} and has not forgotten.`,
    `Pitcher ${name} has marked batter ${id} for ${n} home runs.`,
    `${name} looks in at batter ${id} with a homer count of ${n}.`,
    `Anger is on the card for ${name} versus batter ${id} after ${n} homers.`,
    `${name} remembers ${times} going deep from batter ${id}.`,
    `The league records ${name} watching batter ${id} after ${n} homers.`,
    `${name} has not forgotten batter ${id} and those ${n} home runs.`,
    `A temper is filed for ${name} versus batter ${id} with ${n} homers.`,
  ], seed)
}

export function beanCall(batter: number, seed: number): string {
  const id = pad(batter)
  return pick([
    `The pitch is aimed at batter ${id} and a bail remains available.`,
    `Batter ${id} is the target and the league still allows a bail.`,
    `This one is inside and at the body of batter ${id}.`,
    `This offering is thrown at batter ${id} rather than the plate.`,
    `Batter ${id} faces a pitch with no interest in the strike zone.`,
    `The arm has chosen batter ${id} rather than the strike zone.`,
    `A beanball is declared toward batter ${id} with lean or leave.`,
    `Batter ${id} is in the path of a pitch not seeking a strike.`,
    `The league notes that this one is thrown at batter ${id}.`,
    `Thrown at batter ${id}, with a bail still on the card.`,
  ], seed)
}

export function beanKill(pitcher: string, batter: number, seed: number): string {
  const id = pad(batter)
  return pick([
    `${pitcher} had kept count and meant the fatal pitch at #${id}.`,
    `${pitcher} meant that fatal pitch for #${id} after the home runs.`,
    `${pitcher}'s deliberate fatal beanball answered the homers on #${id}.`,
    `${pitcher} had marked #${id} for the homers and meant the fatal pitch.`,
    `Angry about the homers, ${pitcher} threw at #${id} and the result was fatal.`,
    `${pitcher} had not forgotten the home runs and meant the fatal pitch at #${id}.`,
    `${pitcher} aimed at #${id} for the homers, and the pitch was fatal.`,
    `${pitcher} meant to settle the homer count with a fatal pitch at #${id}.`,
    `A deliberate beanball from ${pitcher} left #${id} deceased after the homers.`,
    `${pitcher} had been watching #${id} after the homers, and meant the fatal pitch.`,
    `The fatal pitch at #${id} was no accident, and ${pitcher} had kept count.`,
    `${pitcher} threw at #${id} on purpose after those home runs, and it was fatal.`,
    `Procedure noted ${pitcher} meant the fatal beanball at #${id} for the homers.`,
    `#${id} is deceased after ${pitcher} answered the homers on purpose.`,
    `The league had the count too, and ${pitcher} meant the fatal pitch at #${id}.`,
    `${pitcher} had kept the homer book and meant the fatal pitch at #${id}.`,
  ], seed)
}

/** The second one he got out of the way of. */
export function walkCall(seed: number): string {
  return pick([
    'Twice is a pattern. The batter is awarded first base.',
    'The league rules two attempts as intent and gives him first.',
    'He has been missed twice and takes his base in good health.',
    'A second near miss. The batter walks, which is more than was planned.',
    'First base is awarded for still being here.',
    'The umpire has now seen it twice. Take your base.',
    'Two dodged, one base. The paperwork is shorter this way.',
    'The batter is sent to first, alive, which is unusual for the award.',
  ], seed)
}

/** The other club answers for one of its own. Nothing to do with home runs. */
export function paybackKill(pitcher: string, batter: number, seed: number): string {
  const id = pad(batter)
  return pick([
    `${pitcher} has returned the favor. Batter #${id} is the favor.`,
    `One of theirs, one of yours. #${id} balances the page.`,
    `${pitcher} was asked about the earlier pitch and answered with #${id}.`,
    `The clubs are even at #${id}. The league thanks both for the symmetry.`,
    `#${id} did not throw the first one. It was not discussed.`,
    `${pitcher} had been keeping that pitch for whoever came up. It was #${id}.`,
  ], seed)
}
/** The player has just killed a visitor, and the visitors can count. */
export function paybackOwed(owed: number, seed: number): string {
  return owed > 1
    ? pick([
      `The visitors are owed ${owed} now, and have written it down.`,
      `That makes ${owed}. Their bullpen has stopped sitting down.`,
      `Their dugout holds up ${owed} fingers and looks at yours.`,
    ], seed)
    : pick([
      'Their dugout has gone quiet. They bat second to nobody at this.',
      'The visitors have asked for the name of your leadoff man.',
      'Their pitcher has started warming up early.',
      'Expect one back. The league does not take sides.',
    ], seed)
}

export function dodgeCall(brave: boolean, seed: number): string {
  if (brave) {
    return pick([
      'The batter held and the pitch went by for a ball.',
      'A late lean off the ball charges no strike.',
      'The offering missed the body and the count does not move.',
      'Brave and still standing, the batter takes a ball.',
      'The batter stayed while the ball did not, so no strike.',
      'The brave bail meets empty air and is entered as a ball.',
      'The pitch passed, the batter remains, and a ball is entered.',
      'The box was held, the pitch was lost, and the call is ball.',
      'A close miss of the uniform leaves the count unchanged.',
      'The ball went by the ear and is called a ball.',
      'A brave lean and empty air put a ball on the board.',
      'The batter did not leave and the pitch did, for a ball.',
    ], seed)
  }
  return pick([
    'The batter left early and the pitch is still a ball.',
    'An early bail charges no strike on the leave.',
    'The box was vacated and the pitch is entered as a ball.',
    'An early exit from the pitch leaves the count where it was.',
    'The batter stepped off and the rule still calls it a ball.',
    'Leaving before the break still makes the pitch a ball.',
    'An early lean away is followed by no strike.',
    'The batter declined the lane and a ball is recorded.',
    'The bail came soon and the offering is a ball.',
    'The plate was empty and a ball is calmly entered.',
    'An early departure from the box is still a ball.',
    'The batter was gone and the pitch missed for a ball.',
  ], seed)
}

export function popupCall(seed: number): string {
  return pick([
    'The popup never troubled a rack and is an out.',
    'A high drive consulted no timber and is an out.',
    'The shot went skyward, stayed unemployed, and is an out.',
    'The popup stayed in fair air and is entered as an out.',
    'The ball climbed, found no rack, and is an out.',
    'Skyed contact left the pins unrequired and is an out.',
    'A popup is entered and the defense may sit.',
    'High, short, and harmless to every pin, the play is an out.',
    'The drive never arrived at a rack and is an out.',
    'The ball was popped into the lights and is an out.',
    'It went up with ambition and came down with a fielder for an out.',
    'A tall ball with no plans is an out.',
    'The pins watched it go over and a glove did not, for an out.',
    'That was high, short and an out.',
    'The ball visited the lights and returned to a glove for an out.',
    'It had plenty of altitude, no destination, and is an out.',
    'The fielder waited underneath, which was the whole job, for an out.',
    'It left the bat well and the plan badly, and is an out.',
    'Between the bags there is only grass, a glove and an out.',
    'One ball enjoyed a fine view of the park and is an out.',
    'The gap was open, and the gap is always an out.',
    'It hung there long enough to be reconsidered and is an out.',
    'No rack was consulted, disturbed or insulted by that out.',
    'The sky returned it without comment for an out.',
  ], seed)
}

export function pitcherDownCall(name: string, fatal: boolean, seed: number): string {
  if (fatal) {
    return pick([
      `${name} is down and deceased, and the staff will proceed.`,
      `The comebacker found ${name} and a fatality is noted.`,
      `${name} was hit on the rubber and is deceased.`,
      `Pitcher ${name} is deceased and procedure follows.`,
      `The line drive retired ${name} permanently.`,
      `${name} will not finish the pitch after a recorded death.`,
      `A fatal return struck ${name} and the book is applied.`,
      `${name} is deceased on the mound while play holds.`,
      `The league records the death of pitcher ${name}.`,
      `${name} took the ball back and the cap is collected.`,
      `A fatal comebacker to ${name} means the staff will be adjusted.`,
      `${name} is deceased and the next arm will be named.`,
    ], seed)
  }
  return pick([
    `${name} is down on the rubber and play is delayed.`,
    `The comebacker knocked ${name} off the mound.`,
    `${name} was hit and is receiving attention.`,
    `Pitcher ${name} is down while the staff is checking.`,
    `${name} took the return and is on the dirt.`,
    `A line drive found ${name} and the arm is down.`,
    `${name} is off the rubber while medical staff attends.`,
    `Pitcher ${name} is down and procedure pauses.`,
    `${name} absorbed the shot and status is being taken.`,
    `${name} is down while the league waits for a ruling.`,
    `A comebacker to ${name} has left the mound occupied.`,
    `${name} was struck and is not yet cleared.`,
  ], seed)
}

export function pitcherObituary(name: string, number: number, gamesWorked: number, seed: number): string {
  const id = pad(number)
  const games = Math.max(0, gamesWorked | 0)
  return pick([
    `${name}, number ${id}, worked ${games} games and the staff proceeds.`,
    `The obituary for ${name}, number ${id}, lists ${games} games on the card.`,
    `${name} is deceased after ${games} games and the next arm follows.`,
    `The league notes ${name}, number ${id}, and ${games} games worked.`,
    `${name} will not pitch again after ${games} games worked.`,
    `The staff ledger closes ${name}, number ${id}, at ${games} games.`,
    `A brief silence for ${name} follows ${games} games on the book.`,
    `${name}, number ${id}, is entered among the deceased.`,
    `Pitcher ${name} finished at ${games} games and procedure holds.`,
    `Notice is entered for ${name}, number ${id}, after ${games} games.`,
    `The rubber is empty of ${name} after ${games} filed games.`,
    `${name} worked ${games} games and the league continues in order.`,
  ], seed)
}

export function pitchingChange(outName: string, inName: string, fatal: boolean, seed: number): string {
  if (fatal) {
    return pick([
      `${outName} is deceased and ${inName} takes the ball.`,
      `After the fatality, ${inName} replaces ${outName}.`,
      `${inName} enters because ${outName} will not return.`,
      `The staff retires ${outName} and ${inName} is next.`,
      `${outName} is gone and ${inName} walks to the rubber.`,
      `The fatal change sends ${outName} out and ${inName} in.`,
      `${inName} inherits the ball from ${outName}.`,
      `Procedure replaces ${outName} with ${inName}.`,
      `${outName} is off the staff and ${inName} is announced.`,
      `The book sends ${inName} in for ${outName}.`,
      `${inName} takes over after ${outName} is deceased.`,
      `A new arm, ${inName}, follows ${outName}.`,
    ], seed)
  }
  return pick([
    `${outName} is relieved and ${inName} takes the ball.`,
    `The pitching change sends ${outName} out and ${inName} in.`,
    `${inName} replaces ${outName} on the rubber.`,
    `The staff lifts ${outName} and ${inName} enters.`,
    `${outName} walks off and ${inName} has the ball.`,
    `A change is entered with ${inName} for ${outName}.`,
    `${inName} comes on because ${outName} is finished.`,
    `The league sends ${inName} in to relieve ${outName}.`,
    `${outName} is done for the half and ${inName} works.`,
    `Reliever ${inName} takes over from ${outName}.`,
    `${inName} is announced in place of ${outName}.`,
    `The ball moves from ${outName} to ${inName}.`,
  ], seed)
}

export function sideChange(half: 'top' | 'bottom', inning: number, awayRuns: number, homeRuns: number, seed: number): string {
  const side = halfName(half)
  const Side = `${side[0]!.toUpperCase()}${side.slice(1)}`
  const inn = ordinal(inning)
  const away = Math.max(0, awayRuns | 0)
  const home = Math.max(0, homeRuns | 0)
  return pick([
    `${Side} of the ${inn}, visitors ${away}, home ${home}.`,
    `We turn to the ${side} of the ${inn} at ${away} to ${home}.`,
    `The side change opens the ${side} of the ${inn} at ${away}-${home}.`,
    `The ${side} half of the ${inn} begins at ${away} and ${home}.`,
    `The ${inn} inning ${side} half starts with visitors ${away} and home ${home}.`,
    `Now the ${side} of the ${inn}, with the board at ${away}-${home}.`,
    `The sides switch to the ${side} of the ${inn} at ${away} to ${home}.`,
    `The book opens the ${side} of the ${inn} at ${away}-${home}.`,
    `${Side} of the ${inn}, with the score ${away} to ${home}.`,
    `The half is over and the ${side} of the ${inn} starts at ${away}-${home}.`,
    `Play moves to the ${side} of the ${inn} with the score ${away} to ${home}.`,
    `The ${inn} continues in the ${side} at ${away} against ${home}.`,
  ], seed)
}

/** Ten runs with the lead: the league ends the half-inning. */
export function mercyCall(runs: number, seed: number): string {
  const n = Math.max(0, runs | 0)
  return pick([
    `The league stops the half at ${n} runs and calls it mercy.`,
    `Mercy is granted after ${n} runs. Nobody asked for it in writing.`,
    `${n} runs is enough. The other side is entitled to a turn.`,
    `The scorer is out of room at ${n} runs. Sides will change.`,
    `The half is closed at ${n} runs for the good of the fielders.`,
    `The mercy rule applies at ${n} runs. It does not apply to pitchers.`,
    `At ${n} runs the league recognises the point has been made.`,
    `The half ends on ${n} runs. Three outs are waived as unlikely.`,
    `Officials end the half after ${n} runs and offer no comment.`,
    `${n} runs are entered and the bats are asked to sit down.`,
  ], seed)
}

export function walkoffCall(runs: number, seed: number): string {
  const n = Math.max(0, runs | 0)
  const tally = n === 1 ? 'one run' : `${n} runs`
  return pick([
    `The walkoff scores ${tally} for the home side and ends the game.`,
    `The winning run is in on a walkoff worth ${tally}.`,
    `Home scores ${tally} and the book closes the game.`,
    `A walkoff is entered after ${tally} finished it.`,
    `The game ends on a walkoff worth ${tally}.`,
    `Home needed ${tally} and has them on the walkoff.`,
    `The walkoff is recorded after the last play scored ${tally}.`,
    `The park may empty after a walkoff worth ${tally}.`,
    `The final play is a walkoff worth ${tally} for the home side.`,
    `The home half ends the game with ${tally}.`,
  ], seed)
}

export function extraInnings(inning: number, seed: number): string {
  const inn = ordinal(inning)
  return pick([
    `The game is tied and extra innings begin with the ${inn}.`,
    `Regulation is complete and the league will play the ${inn}.`,
    `The score is tied after nine and the ${inn} inning is ordered.`,
    `Extras are on and the book opens the ${inn}.`,
    `No winner yet, so procedure continues into the ${inn}.`,
    `The score is level and extra work starts in the ${inn}.`,
    `The tied game moves to extra innings and the ${inn}.`,
    `The league extends play into the ${inn} inning.`,
    `Nine were not enough and the ${inn} is underway.`,
    `Extras are declared and the ${inn} inning follows.`,
  ], seed)
}

export function gameOver(won: boolean, forRuns: number, againstRuns: number, dead: number, seed: number): string {
  const us = Math.max(0, forRuns | 0)
  const them = Math.max(0, againstRuns | 0)
  const gone = Math.max(0, dead | 0)
  if (won) {
    return pick([
      `The game is won ${us} to ${them} with ${gone} deceased.`,
      `The win is entered at ${us}-${them} with ${gone} dead on the card.`,
      `The final is a win at ${us} to ${them} with ${gone} deaths recorded.`,
      `Won ${us} to ${them}, and the book also lists ${gone} deceased.`,
      `Victory at ${us}-${them} leaves ${gone} names in the ledger.`,
      `The game is won ${us} to ${them} and ${gone} are deceased.`,
      `The win is ${us} runs to ${them} with ${gone} deceased by rule.`,
      `The book closes as a win at ${us}-${them} with memorial count ${gone}.`,
      `The winner has ${us}, the loser ${them}, and the dead number ${gone}.`,
      `A win is filed at ${us} to ${them} with the dead numbering ${gone}.`,
      `Game over is a win at ${us}-${them} with ${gone} deceased.`,
      `The league records a ${us} to ${them} win and ${gone} deaths.`,
    ], seed)
  }
  return pick([
    `The game is lost ${us} to ${them} with ${gone} deceased.`,
    `The loss is entered at ${us}-${them} with ${gone} dead on the card.`,
    `The final is a loss at ${us} to ${them} with ${gone} deaths recorded.`,
    `Lost ${us} to ${them}, and the book also lists ${gone} deceased.`,
    `Defeat at ${us}-${them} leaves ${gone} names in the ledger.`,
    `The game is lost ${us} to ${them} and ${gone} are deceased.`,
    `The loss is ${us} runs to ${them} with ${gone} deceased by rule.`,
    `The book closes as a loss at ${us}-${them} with memorial count ${gone}.`,
    `The losing side has ${us}, the winner ${them}, and the dead number ${gone}.`,
    `A loss is filed at ${us} to ${them} with the dead numbering ${gone}.`,
    `Game over is a loss at ${us}-${them} with ${gone} deceased.`,
    `The league records a ${us} to ${them} loss and ${gone} deaths.`,
  ], seed)
}
