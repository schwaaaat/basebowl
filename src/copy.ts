import type {Play, Result} from './contracts'

const BASE = ['', 'first', 'second', 'third'] as const

const LINES: Record<Result, string[]> = {
  whiff: [
    'Swing and a miss.',
    'The bat found air.',
    'Strike. No contact.',
  ],
  taken: [
    'Taken. Strike.',
    'No swing. Strike.',
    'The pitch is a strike.',
  ],
  foul: [
    'Foul. Strike.',
    'Into the gutter. Strike.',
    'Foul ball. Count moves.',
  ],
  miss: [
    'Fair ball. No rack. Out.',
    'Every rack missed. Out.',
    'In play. Pins stand. Out.',
  ],
  death: [
    'Batter deceased. First awarded.',
    'Hit by pitch. Fatality noted.',
    'The league records a death.',
    'Deceased. Procedure follows.',
  ],
  homer: [
    'Over the fence. All score.',
    'Home run. Yard is cleared.',
    'Gone. All runners score.',
  ],
  clear: [
    'All ten. Base secured.',
    'Rack cleared. Hold the bag.',
    'Ten down. Runner waved on.',
  ],
  safe: [
    'Runner beat the last pin.',
    'Late pin. Runner is safe.',
    'The bag holds. Safe.',
  ],
  out: [
    'Last pin first. Out.',
    'Throw arrived in time.',
    'Cleared before arrival.',
  ],
}

function pick(lines: string[], seed: number) {
  const i = Math.abs(seed | 0) % lines.length
  return lines[i]!
}

function bag(play: Play) {
  return play.base ? BASE[play.base] : ''
}

export function ruling(play: Play, seed: number): string {
  const base = bag(play)
  const down = play.down
  if (play.result === 'death') return pick(LINES.death, seed)
  if (play.result === 'clear' && base) {
    return pick([
      `All ten at ${base}. Secured.`,
      `${base[0]!.toUpperCase()}${base.slice(1)} secured. Ten down.`,
      `Rack cleared at ${base}.`,
    ], seed)
  }
  if (play.result === 'safe' && base) {
    return pick([
      `${down} down. Safe at ${base}.`,
      `Runner beat the pin to ${base}.`,
      `Late pin. Safe at ${base}.`,
    ], seed)
  }
  if (play.result === 'out' && base) {
    return pick([
      `${down} down. Out at ${base}.`,
      `Last pin first at ${base}.`,
      `Throw beat the runner to ${base}.`,
    ], seed)
  }
  if (play.result === 'homer') return pick(LINES.homer, seed)
  return pick(LINES[play.result], seed)
}
