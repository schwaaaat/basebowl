import test from 'node:test'
import assert from 'node:assert/strict'
import type {BallWeight, PitchDelivery, PitchPlan, PitchZone, Play, Result, Shift, Swing} from '../src/contracts'
import {createSimulation, initEngine, weightForSeed} from '../src/engine'
import {decide} from '../src/defense'
import {apply, resolve} from '../src/rules'
import {decideAiSwing} from '../src/aiBatter'
import {callPitch, rageAt} from '../src/bullpen'
import {afterPitch, fielding, newMatch, nextHalf, openHalf, playerBats, record as recordHalf, settle, total} from '../src/match'
import {
  battingCall,
  beanCall,
  beanKill,
  closeFinishCall,
  diveCall,
  dodgeCall,
  dragCall,
  extraInnings,
  gameOver,
  highlightCall,
  inningSummary,
  obituary,
  pachinkoCall,
  PITCHER_NAMES,
  pitchCall,
  pitcherAngry,
  pitcherDownCall,
  pitcherIntro,
  pitcherObituary,
  pitchingChange,
  pitchModeCall,
  pitchZoneCall,
  popupCall,
  ruling,
  shiftCall,
  sideChange,
  splitCall,
  streakCall,
  mercyCall,
  walkoffCall,
  weightCall,
} from '../src/copy'
import type {Level, Stuff} from '../src/contracts'

await initEngine()
const decisions = {decide, resolve}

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

const STUFFS: Stuff[] = ['fastball', 'changeup', 'curve', 'slider', 'stall', 'spinner', 'knuckle']
const LEVELS: Level[] = [0, 1, 2, 3, 4]

function sentenceCount(line: string) {
  return line.replace(/\b[A-Z]\. /g, 'X ').split(/(?<=[.!?])\s+/).filter(Boolean).length
}

function poolVariety(lines: string[], min: number, label: string) {
  assert.ok(variety(lines) >= min, `${label} variety ${variety(lines)} < ${min}`)
  for (let i = 0; i < lines.length - 1; i++) {
    assert.notEqual(lines[i], lines[i + 1], `${label} repeated on consecutive seeds`)
  }
}

test('sprint copy stays one phone-width sentence and seeded', () => {
  for (let seed = 0; seed < 16; seed++) {
    for (const stuff of STUFFS) {
      for (const level of LEVELS) {
        const line = pitchCall(stuff, level, seed)
        checkLine(line, `pitchCall ${stuff} ${level}`)
        assert.equal(sentenceCount(line), 1, line)
        assert.equal(line, pitchCall(stuff, level, seed))
        assert.match(line, new RegExp(stuff, 'i'))
      }
    }
    for (const name of PITCHER_NAMES) {
      for (const level of LEVELS) {
        const intro = pitcherIntro(name, 37, level, seed)
        checkLine(intro, `intro ${name}`)
        assert.equal(sentenceCount(intro), 1, intro)
        assert.match(intro, new RegExp(name.replace('.', '\\.')))
      }
      const angry = pitcherAngry(name, 4, 3, seed)
      checkLine(angry, `angry ${name}`)
      assert.equal(sentenceCount(angry), 1, angry)
      assert.match(angry, /homer|home run|deep|yard|noticed|watching|temper|displeased|marked|book/i)
      for (const fatal of [true, false]) {
        const down = pitcherDownCall(name, fatal, seed)
        checkLine(down, `down ${name} ${fatal}`)
        assert.equal(sentenceCount(down), 1, down)
        assert.match(down, new RegExp(name.replace('.', '\\.')))
        const change = pitchingChange(name, 'M. Ullman', fatal, seed)
        checkLine(change, `change ${name} ${fatal}`)
        assert.equal(sentenceCount(change), 1, change)
      }
      const obit = pitcherObituary(name, 21, 88, seed)
      checkLine(obit, `pitcher obit ${name}`)
      assert.equal(sentenceCount(obit), 1, obit)
    }
    checkLine(beanCall(4, seed), 'bean')
    checkLine(beanKill('H. Sipe', 5, seed), 'bean kill')
    checkLine(dodgeCall(true, seed), 'brave dodge')
    checkLine(dodgeCall(false, seed), 'early dodge')
    checkLine(popupCall(seed), 'popup')
    checkLine(sideChange('top', 3, 2, 1, seed), 'side top')
    checkLine(sideChange('bottom', 11, 4, 4, seed), 'side bottom')
    checkLine(mercyCall(12, seed), 'mercy')
    checkLine(walkoffCall(2, seed), 'walkoff')
    checkLine(extraInnings(10, seed), 'extras')
    checkLine(gameOver(true, 6, 5, 2, seed), 'won')
    checkLine(gameOver(false, 2, 7, 3, seed), 'lost')
    for (const line of [
      beanCall(4, seed), beanKill('H. Sipe', 5, seed), dodgeCall(true, seed), dodgeCall(false, seed), popupCall(seed),
      sideChange('top', 3, 2, 1, seed), walkoffCall(2, seed), extraInnings(10, seed),
      gameOver(true, 6, 5, 2, seed), gameOver(false, 2, 7, 3, seed),
    ]) assert.equal(sentenceCount(line), 1, line)
  }
})

test('sprint copy pools keep variety and never repeat the previous seed', () => {
  const seeds = Array.from({length: 24}, (_, i) => i)
  poolVariety(seeds.map(seed => pitchCall('slider', 3, seed)), 8, 'pitchCall')
  poolVariety(seeds.map(seed => pitcherIntro('R. Dunleavy', 18, 2, seed)), 12, 'pitcherIntro')
  poolVariety(seeds.map(seed => pitcherAngry('T. Pell', 7, 4, seed)), 12, 'pitcherAngry')
  poolVariety(seeds.map(seed => beanCall(9, seed)), 8, 'beanCall')
  poolVariety(seeds.map(seed => beanKill('H. Sipe', 5, seed)), 12, 'beanKill')
  poolVariety(seeds.map(seed => dodgeCall(true, seed)), 12, 'dodge brave')
  poolVariety(seeds.map(seed => dodgeCall(false, seed)), 12, 'dodge early')
  poolVariety(seeds.map(seed => popupCall(seed)), 8, 'popup')
  poolVariety(seeds.map(seed => pitcherDownCall('J. Harrow', true, seed)), 12, 'down fatal')
  poolVariety(seeds.map(seed => pitcherDownCall('J. Harrow', false, seed)), 12, 'down hurt')
  poolVariety(seeds.map(seed => pitcherObituary('J. Harrow', 44, 120, seed)), 12, 'pitcher obit')
  poolVariety(seeds.map(seed => pitchingChange('J. Harrow', 'C. Voss', true, seed)), 12, 'change fatal')
  poolVariety(seeds.map(seed => pitchingChange('J. Harrow', 'C. Voss', false, seed)), 12, 'change')
  poolVariety(seeds.map(seed => sideChange('bottom', 8, 3, 5, seed)), 12, 'sideChange')
  poolVariety(seeds.map(seed => mercyCall(12, seed)), 8, 'mercy')
  poolVariety(seeds.map(seed => walkoffCall(1, seed)), 8, 'walkoff')
  poolVariety(seeds.map(seed => extraInnings(12, seed)), 8, 'extras')
  poolVariety(seeds.map(seed => gameOver(true, 5, 4, 1, seed)), 12, 'game won')
  poolVariety(seeds.map(seed => gameOver(false, 1, 6, 4, seed)), 12, 'game lost')
})

test('pitcher names are forty original alley surnames', () => {
  assert.equal(PITCHER_NAMES.length, 40)
  assert.equal(new Set(PITCHER_NAMES).size, 40)
  for (const name of PITCHER_NAMES) {
    assert.match(name, /^[A-Z]\. [A-Z][a-z]+$/)
    checkLine(`${name} takes the rubber.`, name)
  }
  const banned = /ruth|aaron|mays|mantle|ryan|koufax|gibson|bonds|jeter|trout|ohtani| judge/i
  assert.equal(PITCHER_NAMES.some(name => banned.test(name)), false)
})

test('new calls keep the facts the booth is reading', () => {
  assert.match(pitchCall('changeup', 4, 0), /changeup/i)
  assert.match(pitchCall('stall', 0, 1), /stall/i)
  assert.match(pitcherIntro('B. Rennick', 7, 1, 2), /B\. Rennick/)
  assert.match(pitcherIntro('B. Rennick', 7, 1, 2), /07|7/)
  assert.match(pitcherAngry('C. Lapp', 12, 5, 3), /12/)
  assert.match(beanCall(8, 1), /08|8/)
  assert.match(beanKill('H. Sipe', 5, 0), /H\. Sipe/)
  assert.match(beanKill('H. Sipe', 5, 0), /#05/)
  assert.notEqual(dodgeCall(true, 0), dodgeCall(false, 0))
  assert.match(popupCall(2), /pop|sky|high|rack|out/i)
  assert.match(pitcherDownCall('A. Lentz', true, 0), /deceased|death|fatal|cap/i)
  assert.notEqual(pitcherDownCall('A. Lentz', true, 0), pitcherDownCall('A. Lentz', false, 0))
  assert.match(pitcherObituary('A. Lentz', 19, 64, 1), /64/)
  assert.match(sideChange('top', 2, 1, 0, 0), /top|2nd/i)
  assert.match(sideChange('bottom', 2, 1, 0, 0), /bottom/i)
  assert.match(walkoffCall(3, 0), /3|three/i)
  assert.match(extraInnings(10, 0), /10th|extra/i)
  assert.match(gameOver(true, 4, 3, 2, 0), /won|win|victory/i)
  assert.match(gameOver(false, 4, 3, 2, 0), /lost|loss|defeat/i)
})

test('beanKill is a past-tense ruling for a deliberate fatal beanball', () => {
  const lines = Array.from({length: 16}, (_, seed) => beanKill('H. Sipe', 5, seed))
  assert.ok(new Set(lines).size >= 12, `beanKill variety ${new Set(lines).size}`)
  for (const name of PITCHER_NAMES) {
    for (let seed = 0; seed < 16; seed++) {
      const line = beanKill(name, 5, seed)
      checkLine(line, `beanKill ${name}`)
      assert.ok(line.length < 80, `beanKill is ${line.length} chars: ${line}`)
      assert.equal(sentenceCount(line), 1, line)
      assert.equal(line, beanKill(name, 5, seed))
      assert.match(line, new RegExp(name.replace('.', '\\.')))
      assert.match(line, /#05/)
      assert.match(line, /homer|home run|count|book|kept|marked|watching|forgotten/i)
      assert.match(line, /meant|deliberate|on purpose|aimed|aiming|no accident|threw at|keeping count|kept/i)
      assert.match(line, /deceased|fatal|did not leave/i)
      assert.doesNotMatch(line, /bail remains|still allows|a bail|is aimed|remains available/i)
      assert.doesNotMatch(line, /blood|gore|skull|brain|splatter|wound|corpse/i)
    }
  }
})

function extraRepeats(lines: string[]) {
  return lines.length - new Set(lines).size
}

function playPitch(seed: number, plan: PitchPlan, input: Swing, pitch?: PitchDelivery) {
  const sim = createSimulation(seed, decisions, {plan, pitch, weight: input.weight})
  try {
    let frame = sim.frame
    let steps = 0
    while (!frame.play && steps < 1600) {
      frame = sim.step(input)
      steps++
    }
    assert.ok(frame.play, `seed ${seed} never finished`)
    return {play: frame.play, caught: !!frame.play.caught || !!frame.popup, cleanExit: !!frame.cleanExit}
  } finally {
    sim.dispose()
  }
}

test('a three-inning game does not repeat the booth lines it uses most', () => {
  let match = newMatch(3333, 2, 3, 4, PITCHER_NAMES)
  let state = openHalf(match)
  let seed = 2001
  const pools = {
    pitchCall: [] as string[],
    popupCall: [] as string[],
    sideChange: [] as string[],
    homers: [] as string[],
    whiffs: [] as string[],
  }
  let rulings = 0
  while (!match.over && rulings < 120) {
    const arm = fielding(match).arm
    const plan = callPitch(arm, seed, {
      strikes: state.strikes,
      rage: rageAt(arm, fielding(match).grudge, state.batter),
      rattled: false,
      pitch: 0,
    })
    const weight = weightForSeed(seed)
    pools.pitchCall.push(pitchCall(plan.stuff, plan.level, seed))
    let input: Swing
    let pitch: PitchDelivery | undefined
    if (playerBats(match)) {
      const probe = createSimulation(seed, decisions, {plan, weight})
      const contact = probe.frame.contactTick ?? 180
      const arrow = probe.frame.arrowTick ?? 0
      probe.dispose()
      const roll = (seed * 17) % 10
      if (roll === 0) input = {seed, weight, plan, holdTick: 0, releaseTick: null, powerTick: arrow}
      else {
        const err = roll <= 2 ? 0 : roll <= 5 ? (roll - 3) * 2 - 2 : roll <= 7 ? 6 : 11
        input = {seed, weight, plan, holdTick: 0, releaseTick: contact + err, powerTick: arrow, power: roll === 8 ? 0.7 : 0.94}
      }
    } else {
      pitch = {aimX: plan.aimX, spin: plan.breakX, speed: plan.speed, weight}
      input = {...decideAiSwing(pitch, seed, state, match.level), plan, pitch, weight}
    }
    const row = playPitch(seed, plan, input, pitch)
    rulings++
    if (row.caught) pools.popupCall.push(popupCall(seed))
    if (row.play.result === 'homer') pools.homers.push(ruling(row.play, seed))
    if (row.play.result === 'whiff') pools.whiffs.push(ruling(row.play, seed))
    const before = state
    state = apply(state, row.play)
    match = settle(recordHalf(match, state, 0), state)
    match = afterPitch(match, before.batter, row.play, {
      runs: state.runs - before.runs,
      bean: !!plan.bean,
      killed: row.play.result === 'death',
    }, 4, PITCHER_NAMES).match
    if (state.over && !match.over) {
      match = nextHalf(match)
      pools.sideChange.push(sideChange(match.half, match.inning, total(match.away), total(match.home), seed))
      state = openHalf(match)
    }
    seed += 1
    if (seed % 5 === 0) seed++
  }
  assert.ok(rulings >= 28 && rulings <= 70, `expected 28-70 rulings, got ${rulings}`)
  const report = Object.fromEntries(Object.entries(pools).map(([name, lines]) => [name, {used: lines.length, extra: extraRepeats(lines)}]))
  console.log(JSON.stringify({rulings, report}))
  for (const [name, lines] of Object.entries(pools)) {
    assert.equal(extraRepeats(lines), 0, `${name} repeated inside one game: ${JSON.stringify(report)}`)
  }
})
