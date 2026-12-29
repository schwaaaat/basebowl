import test from 'node:test'
import assert from 'node:assert/strict'
import type {BallWeight, PitchZone, Play, Result, Shift} from '../src/contracts'
import {
  battingCall,
  closeFinishCall,
  diveCall,
  dragCall,
  highlightCall,
  inningSummary,
  obituary,
  pachinkoCall,
  pitchModeCall,
  pitchZoneCall,
  ruling,
  shiftCall,
  splitCall,
  streakCall,
  weightCall,
} from '../src/copy'

const RESULTS: Result[] = ['whiff', 'taken', 'foul', 'miss', 'death', 'homer', 'clear', 'safe', 'out']
const WEIGHTS: BallWeight[] = [8, 12, 16]
const ZONES: PitchZone[] = ['inside', 'middle', 'outside']
const SHIFTS: Shift[] = ['left', 'center', 'right']
const HIGHLIGHTS = ['homer', 'clear', 'dive', 'split', 'close', 'death'] as const
const BAGS = ['first', 'second', 'third', 'home'] as const

function checkLine(line: string, label: string) {
  assert.equal(typeof line, 'string', label)
  assert.ok(line.trim().length >= 8, `${label} is too short: ${JSON.stringify(line)}`)
  assert.ok(line.length <= 96, `${label} is ${line.length} chars: ${line}`)
  assert.doesNotMatch(line, /undefined|null|NaN|Infinity|[{}]/, label)
}

function variety(lines: string[]) {
  return new Set(lines).size
}

function play(result: Result, extra: Partial<Play> = {}): Play {
  return {result, down: extra.down ?? (result === 'clear' || result === 'out' ? 10 : 4), tick: 400, ...extra}
}

test('every broadcast helper returns a phone-width deadpan line', () => {
  for (let seed = 0; seed < 16; seed++) {
    for (const result of RESULTS) {
      checkLine(ruling(play(result, {base: result === 'safe' || result === 'out' || result === 'clear' ? 2 : undefined}), seed), `ruling ${result}`)
      checkLine(ruling(play(result), seed), `ruling bare ${result}`)
      for (const weight of WEIGHTS) checkLine(pitchModeCall(result, weight, seed % 2 ? 0.6 : 0.1, seed), `pitchMode ${result} ${weight}`)
      checkLine(battingCall(0.98, 0.9, result, seed), `batting crush ${result}`)
      checkLine(battingCall(0.5, 0.3, result, seed), `batting glance ${result}`)
      checkLine(battingCall(undefined, undefined, result, seed), `batting bare ${result}`)
    }
    checkLine(obituary(4, 1, seed), 'obituary')
    checkLine(obituary(9, 9, seed), 'obituary ninth')
    checkLine(inningSummary(0, 3, 0, seed), 'scoreless')
    checkLine(inningSummary(2, 3, 1, seed), 'modest')
    checkLine(inningSummary(7, 3, 2, seed), 'explosion')
    checkLine(inningSummary(1, 0, 9, seed), 'extinct')
    checkLine(splitCall([], seed), 'empty split')
    checkLine(splitCall([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], seed), 'full rack')
    checkLine(splitCall([7, 10], seed), '7-10')
    checkLine(splitCall([2, 10], seed), '2-10')
    checkLine(splitCall([5], seed), 'single pin')
    checkLine(splitCall([4, 6], seed), 'pair')
    checkLine(splitCall([3, 9], seed), 'wide pair')
    checkLine(splitCall([2, 4, 5, 8], seed), 'leave of four')
    checkLine(diveCall(true, true, seed), 'dive saved')
    checkLine(diveCall(true, false, seed), 'dive form')
    checkLine(diveCall(false, false, seed), 'dive early')
    checkLine(streakCall(0, 0, seed), 'no streak')
    checkLine(streakCall(4, 0, seed), 'hit streak')
    checkLine(streakCall(1, 3, seed), 'turkey')
    checkLine(closeFinishCall(true, 0.08, seed), 'close safe')
    checkLine(closeFinishCall(false, 0.11, seed), 'close out')
    checkLine(closeFinishCall(true, 0.42, seed), 'wide safe')
    checkLine(closeFinishCall(false, Number.NaN, seed), 'bad margin')
    for (const shift of SHIFTS) checkLine(shiftCall(shift, seed), `shift ${shift}`)
    for (const zone of ZONES) checkLine(pitchZoneCall(zone, seed), `zone ${zone}`)
    for (const kind of HIGHLIGHTS) checkLine(highlightCall(kind, seed), `highlight ${kind}`)
    checkLine(pachinkoCall(1, 104, 1, seed), 'pachinko one')
    checkLine(pachinkoCall(3, 107, 4, seed), 'pachinko combo')
    checkLine(pachinkoCall(6, 110, 12, seed), 'pachinko crater')
    for (const bag of BAGS) checkLine(dragCall(3, bag, seed), `drag ${bag}`)
    for (const weight of WEIGHTS) checkLine(weightCall(weight, seed), `weight ${weight}`)
  }
})

test('rulings stay deterministic and name the bag when the play has one', () => {
  const sample = play('safe', {base: 3, down: 6})
  assert.equal(ruling(sample, 11), ruling(sample, 11))
  assert.match(ruling(sample, 11), /third/i)
  assert.match(ruling(play('clear', {base: 1, down: 10}), 2), /first/i)
  assert.match(ruling(play('out', {base: 2, down: 10}), 4), /second/i)
  assert.match(ruling(play('safe', {base: 1, down: 10}), 0), /first|tie|heat|simultaneous|margin|statute/i)
})

test('obituaries pad the batter and keep variety across fatal seeds', () => {
  const seeds = Array.from({length: 50}, (_, i) => 5 * (i + 1))
  const first = seeds.map(seed => obituary(4, 1, seed))
  const ninth = seeds.map(seed => obituary(4, 9, seed))
  assert.ok(first.every(line => line.includes('#04') || line.includes('04')))
  assert.ok(variety(first) >= 8)
  assert.ok(variety(ninth) >= 8)
  assert.ok(variety(seeds.map(seed => inningSummary(6, 0, 9, seed))) >= 8)
})

test('split calls name famous leaves and remaining pins', () => {
  assert.match(splitCall([7, 10], 1), /7|seven/i)
  assert.match(splitCall([2, 10], 1), /2|two/i)
  assert.match(splitCall([5], 1), /5/)
  assert.match(splitCall([4, 6], 1), /4/)
  assert.match(splitCall([], 1), /spare|empty|down|retired|complete|finished|nothing/i)
})

test('weight, zone and shift calls stay distinct and useful', () => {
  const flyer = new Set(WEIGHTS.flatMap(weight => Array.from({length: 8}, (_, seed) => weightCall(weight, seed))))
  assert.ok([...flyer].some(line => /8/.test(line)))
  assert.ok([...flyer].some(line => /12/.test(line)))
  assert.ok([...flyer].some(line => /16/.test(line)))
  assert.notEqual(weightCall(8, 0), weightCall(16, 0))
  assert.notEqual(pitchZoneCall('inside', 0), pitchZoneCall('outside', 0))
  assert.notEqual(shiftCall('left', 0), shiftCall('right', 0))
  assert.match(pitchZoneCall('inside', 0), /inside|inner|hazard|bail|plate/i)
  assert.match(shiftCall('left', 0), /left|third/i)
})

test('batting calls separate crush, glance and hurried misses', () => {
  const crush = battingCall(0.99, 0.92, 'homer', 3)
  const glance = battingCall(0.8, 0.2, 'safe', 3)
  const hurried = battingCall(0.4, 0.5, 'whiff', 3)
  assert.notEqual(crush, glance)
  assert.notEqual(glance, hurried)
  assert.match(crush, /lock|arrow|crush|commit/i)
  assert.match(glance, /glanc|handle|clip|jam|barrel|ugly|off-center/i)
  assert.match(hurried, /hurr|quick|arrow|lock|back foot|power/i)
})

test('close finishes print a two-decimal margin and keep the ruling', () => {
  assert.match(closeFinishCall(true, 0.07, 1), /0\.07/)
  assert.match(closeFinishCall(false, 0.07, 1), /0\.07/)
  assert.match(closeFinishCall(true, 0.07, 1), /safe/i)
  assert.match(closeFinishCall(false, 0.07, 1), /out/i)
})
