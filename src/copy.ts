import type {Play, Result} from './contracts'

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
  ],
  death: [
    'Batter deceased. First awarded.',
    'Hit by pitch. Fatality noted.',
    'The league records a death.',
    'Deceased. Procedure follows.',
    'The batter is retired permanently.',
    'Posthumous first. Forced runners advance.',
    'A fatal inside pitch. The book is applied.',
    'Death confirmed. Play continues by rule.',
    'The lineup loses a name. First is awarded.',
    'Hit batter. The league proceeds calmly.',
    'Deceased on the pitch. Award stands.',
    'The cap is collected. Procedure holds.',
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
  return pick(n >= 9 ? extra.concat(OBITS.map(line => fill(line, {id}))) : extra, seed)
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
    ], seed)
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
