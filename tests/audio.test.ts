import test from 'node:test'
import assert from 'node:assert/strict'
import type {Frame, GameEvent, Level, PitchPlan, Stuff} from '../src/contracts'
import {createAudio} from '../src/audio'
import {createSimulation, initEngine, weightForSeed} from '../src/engine'
import {releaseTickFor} from '../src/laneTiming'
import {decide} from '../src/defense'
import {apply, fresh, resolve} from '../src/rules'
import {armFor, callPitch} from '../src/bullpen'
import {PITCHER_NAMES} from '../src/copy'
import {chromium} from '@playwright/test'
import * as esbuild from 'esbuild'

await initEngine()
const decisions = {decide, resolve}

type Param = {
  value: number
  setValueAtTime: (value: number, time: number) => Param
  exponentialRampToValueAtTime: (value: number, time: number) => Param
  setTargetAtTime: (value: number, time: number, constant: number) => Param
  cancelScheduledValues: (time: number) => Param
}

type Rec = {
  oscillators: {freq: number, type: string, start: number, stop: number}[]
  bursts: {freq: number, start: number, stop: number}[]
  master: Param | null
  crowd: Param | null
  roll: Param | null
}

function param(value = 0): Param {
  const p: Param = {
    value,
    setValueAtTime(next) { p.value = next; return p },
    exponentialRampToValueAtTime(next) { p.value = next; return p },
    setTargetAtTime(next) { p.value = next; return p },
    cancelScheduledValues() { return p },
  }
  return p
}

function installAudioMock(store: Record<string, string> = {}) {
  const previous = {
    AudioContext: Object.getOwnPropertyDescriptor(globalThis, 'AudioContext'),
    window: Object.getOwnPropertyDescriptor(globalThis, 'window'),
    localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
  }
  const rec: Rec = {oscillators: [], bursts: [], master: null, crowd: null, roll: null}
  let gains = 0
  const node = () => ({
    connect(dest: unknown) { return dest },
    disconnect() {},
  })

  class FakeAudioContext {
    currentTime = 0
    state: AudioContextState = 'running'
    sampleRate = 48000
    destination = node()
    createGain() {
      const gain = param(1)
      gains++
      if (gains === 1) rec.master = gain
      if (gains === 3) rec.crowd = gain
      if (gains === 4) rec.roll = gain
      return {...node(), gain}
    }
    createOscillator() {
      const frequency = param(440)
      const osc = {
        type: 'sine',
        frequency,
        onended: null as null | (() => void),
        connect(dest: unknown) { return dest },
        disconnect() {},
        start(when = 0) { rec.oscillators.push({freq: frequency.value, type: osc.type, start: when, stop: 0}) },
        stop(when = 0) {
          const last = rec.oscillators[rec.oscillators.length - 1]
          if (last) last.stop = when
        },
      }
      return osc
    }
    createBuffer(_channels: number, length: number) {
      const data = new Float32Array(length)
      return {getChannelData: () => data, duration: length / 48000, length, sampleRate: 48000, numberOfChannels: 1}
    }
    createBufferSource() {
      const src = {
        buffer: null as unknown,
        loop: false,
        onended: null as null | (() => void),
        connect(dest: unknown) { return dest },
        disconnect() {},
        start(when = 0) { rec.bursts.push({freq: 0, start: when, stop: 0}) },
        stop(when = 0) {
          const last = rec.bursts[rec.bursts.length - 1]
          if (last) last.stop = when
        },
      }
      return src
    }
    createBiquadFilter() {
      return {...node(), type: 'lowpass', frequency: param(350), Q: param(1), gain: param(0)}
    }
    createDynamicsCompressor() {
      return {
        ...node(),
        threshold: param(-24),
        knee: param(30),
        ratio: param(12),
        attack: param(0.003),
        release: param(0.25),
      }
    }
    createDelay() {
      return {...node(), delayTime: param(0)}
    }
    resume() { this.state = 'running'; return Promise.resolve() }
    suspend() { this.state = 'suspended'; return Promise.resolve() }
    close() { this.state = 'closed'; return Promise.resolve() }
  }

  const timers = new Map<number, ReturnType<typeof setTimeout>>()
  let nextTimer = 1
  const fakeWindow = {
    setTimeout(fn: () => void, ms = 0) {
      const id = nextTimer++
      timers.set(id, setTimeout(() => { timers.delete(id); fn() }, ms))
      return id
    },
    clearTimeout(id: number) {
      const handle = timers.get(id)
      if (handle) clearTimeout(handle)
      timers.delete(id)
    },
  }

  Object.defineProperty(globalThis, 'AudioContext', {configurable: true, writable: true, value: FakeAudioContext})
  Object.defineProperty(globalThis, 'window', {configurable: true, writable: true, value: fakeWindow})
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, value: string) => { store[key] = value },
    },
  })

  return {
    rec,
    store,
    disposeTimers() {
      for (const handle of timers.values()) clearTimeout(handle)
      timers.clear()
      for (const key of ['AudioContext', 'window', 'localStorage'] as const) {
        const descriptor = previous[key]
        if (descriptor) Object.defineProperty(globalThis, key, descriptor)
        else delete (globalThis as Record<string, unknown>)[key]
      }
    },
  }
}

function event(kind: GameEvent['kind'], extra: Partial<GameEvent> = {}): GameEvent {
  return {kind, tick: extra.tick ?? 12, ...extra}
}

function frame(extra: Partial<Frame> = {}): Frame {
  return {
    tick: extra.tick ?? 20,
    ball: extra.ball ?? {x: 0, y: 0.39, z: -4},
    ballVel: extra.ballVel ?? {x: 0, y: 0, z: -9},
    pins: [],
    fielder: {x: 0, y: 0, z: -20},
    runner: {x: 0, y: 0, z: 0},
    lean: 0.4,
    inside: extra.inside ?? false,
    events: extra.events ?? [],
    ...extra,
  }
}

function fingerprint(rec: Rec) {
  return rec.oscillators.map(o => `${o.type}:${o.freq.toFixed(1)}`).join('|') + '#' + rec.bursts.length
}

test('createAudio keeps the live gameplay API', () => {
  const mock = installAudioMock()
  const audio = createAudio()
  try {
    assert.deepEqual(Object.keys(audio).sort(), ['dispose', 'event', 'fanfare', 'mute', 'pause', 'setStakes', 'sync', 'unlock'])
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

test('unlock reads saved volume and mute zeros the master', () => {
  const mock = installAudioMock({'dbl.volume': '36'})
  const audio = createAudio()
  try {
    audio.unlock()
    assert.ok(mock.rec.master)
    assert.equal(mock.rec.master!.value, 0.36)
    audio.mute(true)
    assert.equal(mock.rec.master!.value, 0)
    audio.mute(false)
    assert.equal(mock.rec.master!.value, 0.36)
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

test('muted events stay silent and unmuted events schedule voices', () => {
  const mock = installAudioMock()
  const audio = createAudio()
  try {
    audio.unlock()
    audio.mute(true)
    const before = mock.rec.oscillators.length + mock.rec.bursts.length
    audio.event(event('contact', {power: 0.9, quality: 0.9, weight: 12}))
    audio.event(event('pin', {id: 1}))
    assert.equal(mock.rec.oscillators.length + mock.rec.bursts.length, before)
    audio.mute(false)
    audio.event(event('pitch', {weight: 12}))
    audio.event(event('contact', {power: 0.95, quality: 0.92, weight: 12}))
    audio.sync(frame({tick: 40, ball: {x: 0, y: 0.8, z: -16}}))
    assert.ok(mock.rec.oscillators.length + mock.rec.bursts.length > before)
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

test('live cues stay distinct: pitch, lock, contact, pin, spare, ruling', () => {
  const mock = installAudioMock()
  let audio = createAudio()
  const prints = new Map<string, string>()
  try {
    audio.unlock()
    const kinds: GameEvent[] = [
      event('pitch', {weight: 16}),
      event('powerLock', {power: 1}),
      event('swing', {power: 0.96}),
      event('contact', {power: 0.97, quality: 0.93, weight: 16}),
      event('pin', {id: 1}),
      event('rack', {id: 3, base: 2}),
      event('pickup', {base: 2}),
      event('return', {base: 2}),
      event('arrival', {base: 2}),
      event('bounds', {base: 2}),
      event('whiff'),
      event('taken'),
      event('foul', {power: 0.4, quality: 0.3, weight: 8}),
      event('miss'),
      event('safe', {base: 2}),
      event('out', {base: 2}),
      event('clear', {base: 3}),
      event('homer'),
      event('dive', {quality: 1, base: 1}),
      event('fanHit', {combo: 2, section: 104, seat: 12, weight: 8}),
    ]
    for (const e of kinds) {
      audio.dispose()
      mock.rec.oscillators.length = 0
      mock.rec.bursts.length = 0
      audio = createAudio()
      audio.unlock()
      audio.event(event('pitch', {weight: 12}))
      mock.rec.oscillators.length = 0
      mock.rec.bursts.length = 0
      audio.event(e)
      if (e.kind === 'contact') audio.sync(frame({tick: 40, ball: {x: 0, y: 0.8, z: -16}}))
      prints.set(e.kind, fingerprint(mock.rec))
      assert.ok(mock.rec.oscillators.length + mock.rec.bursts.length > 0, `${e.kind} scheduled no voice`)
    }
    assert.notEqual(prints.get('whiff'), prints.get('taken'))
    assert.notEqual(prints.get('contact'), prints.get('foul'))
    assert.notEqual(prints.get('safe'), prints.get('out'))
    assert.notEqual(prints.get('pitch'), prints.get('return'))
    assert.notEqual(prints.get('arrival'), prints.get('pin'))
    assert.notEqual(prints.get('homer'), prints.get('clear'))
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

test('death cuts the park to silence until the next pitch', () => {
  const mock = installAudioMock()
  const audio = createAudio()
  try {
    audio.unlock()
    audio.event(event('pitch', {weight: 12}))
    audio.event(event('death'))
    const afterDeath = mock.rec.oscillators.length + mock.rec.bursts.length
    audio.event(event('pin', {id: 4}))
    audio.fanfare('turkey')
    assert.equal(mock.rec.oscillators.length + mock.rec.bursts.length, afterDeath)
    audio.event(event('pitch', {weight: 8}))
    audio.event(event('swing', {power: 0.8}))
    assert.ok(mock.rec.oscillators.length + mock.rec.bursts.length > afterDeath)
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

test('pause, fanfare kinds, pin storms and sync never throw', () => {
  const mock = installAudioMock()
  const audio = createAudio()
  try {
    audio.unlock()
    audio.pause(true)
    audio.pause(false)
    for (const kind of ['turkey', 'record', 'highlight', 'shift', 'drag', 'swipe', 'bail', 'sidechange', 'pitchingchange', 'walkoff', 'gamewon', 'gamelost', 'extras'] as const) audio.fanfare(kind)
    audio.event(event('pitch', {weight: 8}))
    for (let id = 1; id <= 10; id++) audio.event(event('pin', {id, tick: 40}))
    audio.sync(frame({tick: 1, ball: {x: 0, y: 0.39, z: 13.8}, events: [event('pitch', {weight: 8, tick: 1})]}))
    audio.sync(frame({tick: 40, ball: {x: 0, y: 0.39, z: -9.7}, inside: true}))
    audio.sync(frame({tick: 80, ball: {x: 0, y: 0.39, z: -7.3}}))
    audio.sync(frame({tick: 180, play: {result: 'safe', base: 2, down: 6, tick: 180}, events: [event('safe', {tick: 180, base: 2})]}))
    audio.sync(frame({tick: 12, ball: {x: 0, y: 1.4, z: -16}}))
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

test('timing ticks stay quieter than contact and do not fire after the lock', () => {
  const mock = installAudioMock()
  const audio = createAudio()
  try {
    audio.unlock()
    audio.event(event('pitch', {weight: 12}))
    audio.sync(frame({tick: 20, ball: {x: 0, y: 0.39, z: -10.2}}))
    mock.rec.oscillators.length = 0
    audio.sync(frame({tick: 30, ball: {x: 0, y: 0.39, z: -9.7}}))
    const ticks = mock.rec.oscillators.length
    mock.rec.oscillators.length = 0
    audio.event(event('contact', {power: 0.99, quality: 0.95, weight: 12}))
    audio.sync(frame({tick: 40, ball: {x: 0, y: 0.8, z: -16}}))
    const contact = mock.rec.oscillators.length
    assert.ok(contact > ticks, 'contact should be denser than an approach tick')
    audio.event(event('powerLock', {power: 1}))
    mock.rec.oscillators.length = 0
    audio.sync(frame({tick: 90, ball: {x: 0, y: 0.39, z: -7.2}, powerLocked: 1}))
    assert.equal(mock.rec.oscillators.length, 0)
    audio.event(event('pitch', {weight: 12}))
    audio.sync(frame({
      tick: 70,
      arrowTick: 77,
      contactTick: 120,
      ball: {x: 0, y: 0.39, z: -6.2},
    }))
    audio.event(event('powerLock', {power: 1}))
    mock.rec.oscillators.length = 0
    audio.sync(frame({
      tick: 77,
      arrowTick: 77,
      contactTick: 120,
      ball: {x: 0, y: 0.39, z: -5.4},
      powerLocked: 1,
    }))
    assert.ok(mock.rec.oscillators.some(o => o.freq === 640), 'arrow cue should still land on the crossing after the lock')
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

test('a bleacher cascade keeps distinct thuds without stacking a stadium per seat',()=>{
  const mock=installAudioMock()
  const audio=createAudio()
  try{
    audio.unlock()
    audio.event(event('pitch'))
    mock.rec.bursts.length=0
    audio.event(event('fanHit',{seat:54,combo:1}))
    const initial=mock.rec.bursts.length
    assert.ok(initial>=4)
    assert.ok(mock.rec.bursts.some(b=>b.stop-b.start>1))
    for(let i=1;i<=5;i++)audio.event(event('fanHit',{seat:54+i,combo:i+1}))
    assert.equal(mock.rec.bursts.length,initial+5)
    audio.mute(true)
    audio.event(event('fanHit',{seat:60,combo:7}))
    assert.equal(mock.rec.bursts.length,initial+5)
  }finally{audio.dispose();mock.disposeTimers()}
})

test('new play events schedule distinct cues and mute or pause stay silent', () => {
  const mock = installAudioMock()
  const audio = createAudio()
  try {
    audio.unlock()
    audio.event(event('pitch', {weight: 12}))
    const prints = new Map<string, string>()
    for (const e of [
      event('dodge', {quality: 1}),
      event('popup'),
      event('catch'),
      event('pitcherHit'),
    ]) {
      mock.rec.oscillators.length = 0
      mock.rec.bursts.length = 0
      audio.event(event('pitch', {weight: 12}))
      mock.rec.oscillators.length = 0
      mock.rec.bursts.length = 0
      audio.event(e)
      prints.set(e.kind, fingerprint(mock.rec))
      assert.ok(mock.rec.oscillators.length + mock.rec.bursts.length > 0, `${e.kind} scheduled no voice`)
    }
    assert.notEqual(prints.get('dodge'), prints.get('popup'))
    assert.notEqual(prints.get('catch'), prints.get('pitcherHit'))
    audio.mute(true)
    assert.equal(mock.rec.master!.value, 0)
    const muted = mock.rec.oscillators.length + mock.rec.bursts.length
    audio.event(event('dodge', {quality: 1}))
    audio.event(event('popup'))
    audio.fanfare('walkoff')
    assert.equal(mock.rec.oscillators.length + mock.rec.bursts.length, muted)
    audio.mute(false)
    audio.pause(true)
    assert.equal(mock.rec.master!.value, 0)
    const paused = mock.rec.oscillators.length + mock.rec.bursts.length
    audio.event(event('catch'))
    audio.setStakes({tension: 1, rage: 1})
    assert.equal(mock.rec.oscillators.length + mock.rec.bursts.length, paused)
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

test('fatal pitcher hit silences the park until the next pitch', () => {
  const mock = installAudioMock()
  const audio = createAudio()
  try {
    audio.unlock()
    audio.event(event('pitch', {weight: 12}))
    audio.sync(frame({tick: 39, ball: {x: 0, y: 0.39, z: -8}}))
    const beforeHit = mock.rec.oscillators.length + mock.rec.bursts.length
    audio.event(event('pitcherHit', {tick: 40}))
    assert.ok(mock.rec.oscillators.length + mock.rec.bursts.length > beforeHit, 'pitcher hit should thud before the park goes quiet')
    audio.sync(frame({
      tick: 40,
      pitcherDown: {tick: 40, pos: {x: 0, y: 0, z: -15.2}, dir: {x: 0, y: 0, z: 1}, fatal: true},
      events: [event('pitcherHit', {tick: 40})],
    }))
    const after = mock.rec.oscillators.length + mock.rec.bursts.length
    audio.event(event('pin', {id: 2}))
    audio.fanfare('gamewon')
    assert.equal(mock.rec.oscillators.length + mock.rec.bursts.length, after)
    audio.event(event('pitch', {weight: 8}))
    audio.event(event('swing', {power: 0.8}))
    assert.ok(mock.rec.oscillators.length + mock.rec.bursts.length > after)
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

test('cadence follows arrowTick and contactTick rather than house-ball z', () => {
  const mock = installAudioMock()
  const audio = createAudio()
  try {
    audio.unlock()
    audio.event(event('pitch', {weight: 8}))
    audio.sync(frame({
      tick: 70,
      arrowTick: 77,
      contactTick: 120,
      ball: {x: 0, y: 0.39, z: -6.2},
      plan: {stuff: 'fastball', level: 3, speed: 1.2, aimX: 0, breakX: 0},
    }))
    mock.rec.oscillators.length = 0
    audio.sync(frame({
      tick: 77,
      arrowTick: 77,
      contactTick: 120,
      ball: {x: 0, y: 0.39, z: -5.4},
      plan: {stuff: 'fastball', level: 3, speed: 1.2, aimX: 0, breakX: 0},
    }))
    assert.ok(mock.rec.oscillators.length > 0, 'arrow tick should click')
    mock.rec.oscillators.length = 0
    audio.sync(frame({
      tick: 108,
      arrowTick: 77,
      contactTick: 120,
      ball: {x: 0, y: 0.39, z: -1.4},
      plan: {stuff: 'fastball', level: 3, speed: 1.2, aimX: 0, breakX: 0},
    }))
    assert.ok(mock.rec.oscillators.length > 0, 'late plate cadence should click')
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

/** A delivery from the player marks the batter as a visitor, who can still glance and pop up. */
const visitor = {weight: 12 as const, speed: 1, aimX: 0, spin: 0}
function planFor(stuff: Stuff, level: Level): PitchPlan {
  const speed = stuff === 'fastball' ? 1.1 : stuff === 'changeup' ? 0.86 : stuff === 'curve' ? 0.92 : stuff === 'slider' ? 1.04 : 0.96
  const breakX = stuff === 'curve' ? 0.42 : stuff === 'slider' ? 0.28 : stuff === 'changeup' ? 0.06 : 0
  return {stuff, level, speed, aimX: 0, breakX}
}

test('real pitches click on the arrow and off-speed balls sound late before they look late', () => {
  const offsets: string[] = []
  let mock = installAudioMock()
  try {
    for (const stuff of ['fastball', 'changeup', 'curve', 'slider', 'stall', 'spinner', 'knuckle'] as Stuff[]) {
      for (const level of [0, 2, 4] as Level[]) {
        mock.disposeTimers()
        mock = installAudioMock()
        const audio = createAudio()
        audio.unlock()
        const plan = planFor(stuff, level)
        const input = {seed: 2001, weight: 12 as const, plan, holdTick: 0, releaseTick: null as number | null, powerTick: 0}
        const probe = createSimulation(2001, decisions, input)
        input.powerTick = probe.frame.arrowTick ?? 0
        probe.dispose()
        const sim = createSimulation(2001, decisions, input)
        try {
          let frameNow = sim.frame
          const contact = frameNow.contactTick ?? 180
          const arrow = frameNow.arrowTick ?? 0
          let arrowCue = -1
          let plateCue = -1
          let soundLate = -1
          let lookLate = -1
          let earlyRoll = 0
          let earlySpeed = 0
          audio.event(event('pitch', {weight: 12, tick: 1}))
          while (!frameNow.play && frameNow.tick < contact) {
            frameNow = sim.step(input)
            mock.rec.oscillators.length = 0
            for (const e of frameNow.events) audio.event(e)
            audio.sync(frameNow)
            if (mock.rec.oscillators.some(o => o.freq === 640)) arrowCue = frameNow.tick
            if (mock.rec.oscillators.some(o => o.freq === 860)) plateCue = frameNow.tick
            const speed = frameNow.ballVel ? Math.hypot(frameNow.ballVel.x, frameNow.ballVel.z) : 0
            if (frameNow.tick === 16) {
              earlyRoll = mock.rec.roll?.value ?? 0
              earlySpeed = speed
            }
            if (stuff === 'changeup' || stuff === 'stall') {
              if (soundLate < 0 && frameNow.tick > 20 && earlyRoll > 0 && (mock.rec.roll?.value ?? 0) < earlyRoll * 0.86) {
                soundLate = frameNow.tick
              }
              const linear = 14 * (frameNow.tick / contact - 1)
              const lag = linear - frameNow.ball.z
              if (lookLate < 0 && stuff === 'stall' && lag > 0.45) lookLate = frameNow.tick
              if (lookLate < 0 && stuff === 'changeup' && frameNow.tick >= 105 && frameNow.ball.z < -5.05) lookLate = frameNow.tick
            }
            if (frameNow.tick === 16) assert.ok(speed > 0, `${stuff} ${level} should be rolling`)
          }
          assert.equal(arrowCue, arrow, `${stuff} L${level} arrow cue tick ${arrowCue} vs arrowTick ${arrow}`)
          assert.equal(plateCue, Math.max(arrow + 8, contact - 12), `${stuff} L${level} plate cue ${plateCue}`)
          offsets.push(`${stuff}/L${level} arrow ${arrowCue - arrow} plate ${plateCue - contact}`)
          if (stuff === 'fastball') {
            assert.ok((mock.rec.roll?.value ?? 0) > 0, 'fastball roll should stay up')
            assert.ok(earlySpeed > 8, 'fastball speed should be readable')
          }
          if (stuff === 'changeup' || stuff === 'stall') {
            assert.ok(soundLate > 0, `${stuff} L${level} never sounded late`)
            assert.ok(lookLate > 0, `${stuff} L${level} never looked late`)
            assert.ok(soundLate < lookLate, `${stuff} L${level} sounded late at ${soundLate}, looked late at ${lookLate}`)
          }
        } finally {
          sim.dispose()
          audio.dispose()
        }
      }
    }
    assert.equal(offsets.length, 21)
    console.log(offsets.join(' | '))
  } finally {
    mock.disposeTimers()
  }
})

test('solid, glancing and popped-up bats stay distinct on real contact frames', () => {
  const mock = installAudioMock()
  const prints = new Map<string, string>()
  const cases = [
    {name: 'solid', delta: 0, power: 0.8},
    {name: 'glance', delta: 5, power: 0.8},
    {name: 'popup', delta: 6, power: 1},
  ] as const
  try {
    for (const item of cases) {
      mock.rec.oscillators.length = 0
      mock.rec.bursts.length = 0
      const audio = createAudio()
      audio.unlock()
      const plan = planFor('fastball', 2)
      const probe = createSimulation(2001, decisions, {weight: 12, plan, pitch: visitor})
      const arrow = probe.frame.arrowTick ?? 0
      const contactTick = probe.frame.contactTick ?? 180
      probe.dispose()
      const input = {
        seed: 2001, weight: 12 as const, plan, pitch: visitor, holdTick: 0,
        releaseTick: contactTick + item.delta,
        powerTick: arrow,
        power: item.power,
      }
      const sim = createSimulation(2001, decisions, input)
      try {
        let frameNow = sim.frame
        let contactEvent: GameEvent | undefined
        audio.event(event('pitch', {weight: 12, tick: 1}))
        while (!frameNow.play && frameNow.tick < contactTick + 20) {
          frameNow = sim.step(input)
          mock.rec.oscillators.length = 0
          mock.rec.bursts.length = 0
          for (const e of frameNow.events) {
            if (e.kind === 'contact') contactEvent = e
            audio.event(e)
          }
          audio.sync(frameNow)
          if (contactEvent) break
        }
        assert.ok(contactEvent, `${item.name} never made contact`)
        assert.equal('popup' in contactEvent!, false, 'contact event still has no popup field')
        assert.equal(typeof contactEvent!.quality, 'number')
        if (item.name === 'popup') {
          assert.equal(frameNow.popup, true)
          assert.ok(mock.rec.oscillators.some(o => o.freq === 920), 'popup bat should tock high')
          assert.equal(mock.rec.oscillators.some(o => o.freq === 70 || o.freq === 74), false, 'popup bat should not crack like a solid drive')
        }
        if (item.name === 'glance') {
          assert.equal(!!frameNow.popup, false)
          assert.ok((contactEvent!.quality ?? 1) < 0.45, `glance quality ${contactEvent!.quality}`)
          assert.ok(mock.rec.oscillators.some(o => o.freq === 124), 'glance bat should stay dull and low')
        }
        if (item.name === 'solid') {
          assert.equal(!!frameNow.popup, false)
          assert.ok((contactEvent!.quality ?? 0) >= 0.85, `solid quality ${contactEvent!.quality}`)
          assert.ok(mock.rec.oscillators.some(o => o.type === 'sine' && o.freq <= 98), 'solid bat should keep a low crack')
        }
        prints.set(item.name, fingerprint(mock.rec))
      } finally {
        sim.dispose()
        audio.dispose()
      }
    }
    assert.notEqual(prints.get('solid'), prints.get('glance'))
    assert.notEqual(prints.get('solid'), prints.get('popup'))
    assert.notEqual(prints.get('glance'), prints.get('popup'))
  } finally {
    mock.disposeTimers()
  }
})

test('a clipped corner drive carries no contact grade the bat can read', () => {
  const plan = planFor('fastball', 2)
  const probe = createSimulation(2001, decisions, {weight: 12, plan, pitch: visitor})
  const contactTick = probe.frame.contactTick ?? 180
  const arrow = probe.frame.arrowTick ?? 0
  const plate = probe.frame.plate
  probe.dispose()
  assert.ok(plate?.pockets, 'planned frames carry pocket widths')

  function swingAt(releaseTick: number, power: number) {
    const input = {seed: 2001, weight: 12 as const, plan, pitch: visitor, holdTick: 0, releaseTick, powerTick: arrow, power}
    const sim = createSimulation(2001, decisions, input)
    try {
      let frameNow = sim.frame
      let contactEvent: GameEvent | undefined
      let pins = 0
      let steps = 0
      while (!frameNow.play && steps < 2400) {
        frameNow = sim.step(input)
        steps++
        for (const e of frameNow.events) {
          if (e.kind === 'contact') contactEvent = e
          if (e.kind === 'pin') pins++
        }
      }
      assert.ok(frameNow.play, 'clip probe never finished')
      return {frame: frameNow, contactEvent, pins}
    } finally {
      sim.dispose()
    }
  }

  const center = releaseTickFor(contactTick, 18, plate)
  const solid = swingAt(center, 1)
  const clip = swingAt(center - 2, 1)
  assert.ok(solid.contactEvent, 'solid center never made contact')
  assert.ok(clip.contactEvent, 'corner clip never made contact')
  assert.equal(solid.pins, 10, `solid center pins ${solid.pins}`)
  assert.ok(clip.pins >= 1 && clip.pins <= 3, `corner clip pins ${clip.pins}`)
  assert.equal(!!clip.frame.popup, false)
  const clipKeys = Object.keys(clip.contactEvent!).sort()
  assert.deepEqual(clipKeys, ['kind', 'power', 'quality', 'tick', 'weight'])
  assert.equal('grade' in clip.contactEvent!, false)
  assert.equal('glance' in clip.contactEvent!, false)
  assert.equal('popup' in clip.contactEvent!, false)
  assert.equal('u' in clip.contactEvent!, false)
  const solidQ = solid.contactEvent!.quality ?? 0
  const clipQ = clip.contactEvent!.quality ?? 0
  assert.ok(clipQ >= 0.45, `clip quality ${clipQ} is still above the old glance cut`)
  assert.ok(Math.abs(solidQ - clipQ) < 0.2, `solid ${solidQ} and clip ${clipQ} are too close for quality alone`)
  console.log(JSON.stringify({
    solid: {quality: solidQ, pins: solid.pins, power: solid.contactEvent!.power},
    clip: {quality: clipQ, pins: clip.pins, power: clip.contactEvent!.power, keys: clipKeys},
  }))
})

test('setStakes eases tension into heartbeat and feet', () => {
  const mock = installAudioMock()
  const audio = createAudio()
  try {
    audio.unlock()
    audio.event(event('pitch', {weight: 12}))
    audio.setStakes({tension: 0, rage: 0})
    audio.sync(frame({tick: 20, ball: {x: 0, y: 0.39, z: -12}}))
    mock.rec.oscillators.length = 0
    mock.rec.bursts.length = 0
    audio.setStakes({tension: 1, rage: 0.8})
    for (let tick = 21; tick <= 80; tick++) {
      audio.sync(frame({tick, ball: {x: 0, y: 0.39, z: -12 + tick * 0.04}}))
    }
    assert.ok(mock.rec.oscillators.length + mock.rec.bursts.length > 0, 'tension should add heartbeat or feet')
  } finally {
    audio.dispose()
    mock.disposeTimers()
  }
})

test('chrome offline renders keep peaks under .8 and tells match the flight', {timeout: 120000}, async () => {
  const built = await esbuild.build({
    entryPoints: ['src/audio.ts'],
    bundle: true,
    format: 'iife',
    globalName: 'BasebowlAudio',
    write: false,
    platform: 'browser',
  })
  const bundle = built.outputFiles[0]!.text
  const browser = await chromium.launch({channel: 'chrome', headless: true})
  try {
    const page = await browser.newPage()
    await page.setContent('<!doctype html><html><body></body></html>')
    await page.evaluate('window.__name = (fn) => fn')
    await page.addScriptTag({content: bundle})
    const measured = await page.evaluate(async () => {
      const api = (window as unknown as {BasebowlAudio: {createAudio: () => {
        unlock: () => void
        mute: (v: boolean) => void
        pause: (v: boolean) => void
        event: (e: Record<string, unknown>) => void
        sync: (f: Record<string, unknown>) => void
        setStakes: (s: {tension: number, rage: number}) => void
        fanfare: (k: string) => void
        dispose: () => void
      }}}).BasebowlAudio

      function peakOf(buf: AudioBuffer, from = 0, to = buf.duration) {
        const a = Math.max(0, Math.floor(from * buf.sampleRate))
        const b = Math.min(buf.length, Math.floor(to * buf.sampleRate))
        let peak = 0
        for (let c = 0; c < buf.numberOfChannels; c++) {
          const data = buf.getChannelData(c)
          for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(data[i]!))
        }
        return peak
      }
      function rmsOf(buf: AudioBuffer, from: number, to: number) {
        const a = Math.max(0, Math.floor(from * buf.sampleRate))
        const b = Math.min(buf.length, Math.floor(to * buf.sampleRate))
        let sum = 0
        let n = 0
        for (let c = 0; c < buf.numberOfChannels; c++) {
          const data = buf.getChannelData(c)
          for (let i = a; i < b; i++) {
            sum += data[i]! * data[i]!
            n++
          }
        }
        return Math.sqrt(sum / Math.max(1, n))
      }
      function magAt(buf: AudioBuffer, from: number, to: number, freq: number) {
        const a = Math.max(0, Math.floor(from * buf.sampleRate))
        const b = Math.min(buf.length, Math.floor(to * buf.sampleRate))
        const data = buf.getChannelData(0)
        let re = 0
        let im = 0
        const n = Math.max(1, b - a)
        for (let i = 0; i < n; i++) {
          const s = data[a + i] ?? 0
          const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)
          const ang = 2 * Math.PI * freq * i / buf.sampleRate
          re += s * w * Math.cos(ang)
          im += s * w * Math.sin(ang)
        }
        return Math.hypot(re, im) / n
      }
      function centroid(buf: AudioBuffer, from: number, to: number, lo: number, hi: number) {
        let weighted = 0
        let total = 0
        for (let freq = lo; freq <= hi; freq += 8) {
          const mag = magAt(buf, from, to, freq)
          weighted += freq * mag
          total += mag
        }
        return total > 0 ? weighted / total : 0
      }
      function band(buf: AudioBuffer, from: number, to: number, lo: number, hi: number) {
        let total = 0
        for (let freq = lo; freq <= hi; freq += 40) total += magAt(buf, from, to, freq)
        return total
      }
      function side(buf: AudioBuffer, from: number, to: number) {
        const a = Math.max(0, Math.floor(from * buf.sampleRate))
        const b = Math.min(buf.length, Math.floor(to * buf.sampleRate))
        const L = buf.getChannelData(0)
        const R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L
        let l = 0
        let r = 0
        for (let i = a; i < b; i++) {
          l += L[i]! * L[i]!
          r += R[i]! * R[i]!
        }
        return {l: Math.sqrt(l / Math.max(1, b - a)), r: Math.sqrt(r / Math.max(1, b - a))}
      }

      async function render(seconds: number, drive: (audio: ReturnType<typeof api.createAudio>, clock: {now: number}) => void) {
        const sr = 48000
        const offline = new OfflineAudioContext(2, Math.ceil(sr * seconds), sr)
        const clock = {now: 0, state: 'running' as AudioContextState}
        const live = {n: 0}
        const wrapOsc = offline.createOscillator.bind(offline)
        const wrapSrc = offline.createBufferSource.bind(offline)
        offline.createOscillator = () => {
          const node = wrapOsc()
          live.n++
          node.addEventListener('ended', () => { live.n-- })
          return node
        }
        offline.createBufferSource = () => {
          const node = wrapSrc()
          live.n++
          node.addEventListener('ended', () => { live.n-- })
          return node
        }
        const wrap = new Proxy(offline, {
          get(target, prop) {
            if (prop === 'currentTime') return clock.now
            if (prop === 'state') return clock.state
            if (prop === 'resume') return async () => { clock.state = 'running' }
            if (prop === 'suspend') return async () => { clock.state = 'suspended' }
            if (prop === 'close') return async () => { clock.state = 'closed' }
            const value = Reflect.get(target, prop, target)
            return typeof value === 'function' ? (value as Function).bind(target) : value
          },
        })
        const Orig = window.AudioContext
        window.AudioContext = function AudioContext() { return wrap } as unknown as typeof AudioContext
        const audio = api.createAudio()
        try {
          audio.unlock()
          drive(audio, clock)
          const buf = await offline.startRendering()
          return {buf, live: live.n}
        } finally {
          audio.dispose()
          window.AudioContext = Orig
        }
      }

      function blank(tick: number, extra: Record<string, unknown> = {}) {
        return {
          tick,
          ball: {x: 0, y: 0.39, z: -14 + tick * 14 / 120},
          ballVel: {x: 0, y: 0, z: 14},
          pins: [],
          fielder: {x: 0, y: 0, z: -20},
          runner: {x: 0, y: 0, z: 0},
          lean: 0.4,
          inside: false,
          events: [],
          contactTick: 120,
          arrowTick: 77,
          weight: 12,
          ...extra,
        }
      }

      const peaks: Record<string, number> = {}
      const loud = await render(1.4, (audio, clock) => {
        clock.now = 0
        audio.event({kind: 'pitch', tick: 1, weight: 16})
        for (let tick = 1; tick <= 120; tick++) {
          clock.now = tick / 120
          audio.sync(blank(tick, {weight: 16, ballVel: {x: 0, y: 0, z: 16}}))
        }
        clock.now = 1.02
        audio.event({kind: 'contact', tick: 120, power: 0.98, quality: 0.95, weight: 16})
        audio.sync(blank(120, {weight: 16, ball: {x: 0, y: 0.8, z: -16}}))
        clock.now = 1.08
        audio.event({kind: 'homer', tick: 124})
        clock.now = 1.2
        audio.fanfare('gamewon')
      })
      peaks.loud = peakOf(loud.buf)

      const events = await render(1.6, (audio, clock) => {
        clock.now = 0.02
        audio.event({kind: 'pitch', tick: 1, weight: 12})
        clock.now = 0.2
        audio.event({kind: 'dodge', tick: 40, quality: 1})
        clock.now = 0.55
        audio.event({kind: 'pitch', tick: 1, weight: 12})
        clock.now = 0.7
        audio.event({kind: 'popup', tick: 50})
        clock.now = 0.95
        audio.event({kind: 'catch', tick: 60})
        clock.now = 1.15
        audio.event({kind: 'pitcherHit', tick: 70})
        clock.now = 1.3
        audio.fanfare('walkoff')
      })
      peaks.events = peakOf(events.buf)

      const muted = await render(0.8, (audio, clock) => {
        clock.now = 0.02
        audio.event({kind: 'pitch', tick: 1, weight: 16})
        clock.now = 0.2
        audio.event({kind: 'contact', tick: 40, power: 1, quality: 1, weight: 16})
        audio.sync(blank(40, {weight: 16, ball: {x: 0, y: 0.8, z: -16}}))
        clock.now = 0.28
        audio.mute(true)
        clock.now = 0.4
        audio.event({kind: 'homer', tick: 50})
      })
      peaks.mute = peakOf(muted.buf, 0.32, 0.8)

      const paused = await render(0.8, (audio, clock) => {
        clock.now = 0.02
        audio.event({kind: 'pitch', tick: 1, weight: 16})
        clock.now = 0.18
        audio.pause(true)
        clock.now = 0.3
        audio.event({kind: 'contact', tick: 40, power: 1, quality: 1, weight: 16})
        audio.sync(blank(40, {weight: 16, ball: {x: 0, y: 0.8, z: -16}}))
      })
      peaks.pause = peakOf(paused.buf, 0.22, 0.8)

      async function flight(stuff: string, shape: (u: number) => {x: number, speed: number, aimX: number, breakX: number}, diamond?: number) {
        return (await render(1.15, (audio, clock) => {
          clock.now = 0
          audio.event({kind: 'pitch', tick: 1, weight: 12})
          for (let tick = 1; tick <= 120; tick++) {
            const u = tick / 120
            const s = shape(u)
            clock.now = tick / 120
            audio.sync(blank(tick, {
              ball: {x: s.x, y: 0.39, z: 14 * (u - 1)},
              ballVel: {x: 0, y: 0, z: s.speed},
              plan: {stuff, level: 3, speed: 1.1, aimX: s.aimX, breakX: s.breakX},
              plate: {shift: 0, scale: 1, diamond},
            }))
          }
        })).buf
      }

      const fast = await flight('fastball', u => ({x: 0, speed: 15, aimX: 0, breakX: 0}))
      const change = await flight('changeup', u => ({x: 0, speed: 15 * (1 - 0.5 * Math.max(0, u - 0.35)), aimX: 0, breakX: 0}))
      const curve = await flight('curve', u => ({x: -0.8 + 1.6 * u, speed: 13, aimX: -0.8, breakX: 1.6}))
      const slider = await flight('slider', u => ({x: u < 0.62 ? 0.04 : 0.04 + 0.8 * (u - 0.62) / 0.38, speed: 14, aimX: 0.04, breakX: 0.8}))
      const stall = await flight('stall', u => ({x: 0, speed: u > 0.4 && u < 0.56 ? 1.2 : 12, aimX: 0, breakX: 0}))

      const fastEarly = magAt(fast, 0.12, 0.28, 300)
      const fastLate = magAt(fast, 0.78, 0.96, 300)
      const changeEarly = magAt(change, 0.12, 0.28, 300)
      const changeLate = magAt(change, 0.78, 0.96, 300)
      const curveEarly = side(curve, 0.1, 0.28)
      const curveLate = side(curve, 0.78, 0.98)
      // Only a ball that can leave the yard hisses, whatever it was thrown as.
      const mistake = await flight('slider', u => ({x: u < 0.62 ? 0.04 : 0.04 + 0.8 * (u - 0.62) / 0.38, speed: 14, aimX: 0.04, breakX: 0.8}), 2)
      const sliderAir = band(slider, 0.4, 1.02, 2400, 6000)
      const mistakeAir = band(mistake, 0.4, 1.02, 2400, 6000)
      const stallOpen = rmsOf(stall, 0.18, 0.32)
      const stallMid = rmsOf(stall, 0.44, 0.54)
      const stallBack = rmsOf(stall, 0.68, 0.86)

      peaks.fast = peakOf(fast)
      peaks.change = peakOf(change)
      peaks.curve = peakOf(curve)
      peaks.slider = peakOf(slider)
      peaks.stall = peakOf(stall)

      const leak = await render(2.2, (audio, clock) => {
        for (let n = 0; n < 18; n++) {
          clock.now = n * 0.11
          audio.event({kind: 'pitch', tick: 1, weight: 12})
          audio.sync(blank(20, {plan: {stuff: 'fastball', level: 2, speed: 1, aimX: 0, breakX: 0}}))
          audio.event({kind: 'swing', tick: 30, power: 0.8})
          audio.event({kind: 'whiff', tick: 40})
        }
        audio.setStakes({tension: 0.7, rage: 0.4})
        audio.sync(blank(50))
      })
      peaks.leak = peakOf(leak.buf)

      return {
        peaks,
        liveAfterLongGame: leak.live,
        fastRise: fastLate / Math.max(1e-9, fastEarly),
        changeSag: changeLate / Math.max(1e-9, changeEarly),
        fastLate,
        changeLate,
        fastEarly,
        changeEarly,
        curvePan: (curveLate.r - curveLate.l) - (curveEarly.r - curveEarly.l),
        mistakeHiss: mistakeAir / Math.max(1e-9, sliderAir),
        stallDip: stallMid / Math.max(1e-9, (stallOpen + stallBack) / 2),
      }
    })

    for (const [name, peak] of Object.entries(measured.peaks)) {
      assert.ok(peak < 0.8, `${name} peak ${peak} exceeds .8`)
    }
    assert.equal(measured.peaks.mute, 0)
    assert.equal(measured.peaks.pause, 0)
    assert.ok(measured.fastRise > 1.08, `fastball should rise, got ${measured.fastRise}`)
    assert.ok(measured.changeLate < measured.fastLate * 0.7, `changeup should sit under the fastball late, ${measured.changeLate} vs ${measured.fastLate}`)
    assert.ok(measured.changeSag < 1.05, `changeup should not climb like a fastball, got ${measured.changeSag}`)
    assert.ok(measured.mistakeHiss > 2, `a pitch that can leave the yard should hiss, got ${measured.mistakeHiss}`)
    assert.ok(measured.stallDip < 0.92, `stall should drop mid-lane, got ${measured.stallDip}`)
    assert.ok(Math.abs(measured.curvePan) > 0.0004, `curve should sweep stereo, got ${measured.curvePan}`)
    assert.ok(measured.liveAfterLongGame < 24, `voices leaked: ${measured.liveAfterLongGame}`)
  } finally {
    await browser.close()
  }
})

function packFrame(frame: Frame) {
  return {
    tick: frame.tick,
    ball: frame.ball,
    ballVel: frame.ballVel,
    pins: frame.pins.map(pin => ({base: pin.base, id: pin.id, down: pin.down, pos: pin.pos, rot: pin.rot})),
    fielder: frame.fielder,
    runner: frame.runner,
    lean: frame.lean,
    inside: frame.inside,
    weight: frame.weight,
    contactTick: frame.contactTick,
    powerLocked: frame.powerLocked,
    plan: frame.plan,
    arrowTick: frame.arrowTick,
    popup: frame.popup,
    base: frame.base,
    arrivalTick: frame.arrivalTick,
    play: frame.play,
    events: frame.events,
    pitcherDown: frame.pitcherDown,
    windup: frame.windup,
  }
}

function playHalfInning() {
  const arm = armFor(2001, 0, 2, PITCHER_NAMES)
  let state = fresh()
  let seed = 2001
  const pitches: {frames: ReturnType<typeof packFrame>[], arrowTick: number, contactTick: number, result?: string}[] = []
  const kinds = new Set<string>()
  while (!state.over && pitches.length < 24) {
    const plan = callPitch(arm, seed, {strikes: state.strikes, rage: 0, rattled: false, pitch: pitches.length})
    const weight = weightForSeed(seed)
    const probe = createSimulation(seed, decisions, {plan, weight, pitch: {...visitor, weight}})
    const contactTick = probe.frame.contactTick ?? 180
    const arrowTick = probe.frame.arrowTick ?? 0
    probe.dispose()
    const miss = state.outs < 3 && pitches.length % 3 === 2
    const input = {
      seed, weight, plan, pitch: {...visitor, weight}, holdTick: 0,
      releaseTick: miss ? contactTick + 22 : contactTick,
      powerTick: arrowTick,
      power: 0.9,
    }
    const sim = createSimulation(seed, decisions, {plan, weight, pitch: {...visitor, weight}})
    const frames: ReturnType<typeof packFrame>[] = []
    try {
      let frameNow = sim.frame
      let steps = 0
      while (!frameNow.play && steps < 1400) {
        frameNow = sim.step(input)
        steps++
        for (const e of frameNow.events) kinds.add(e.kind)
        frames.push(packFrame(frameNow))
      }
      assert.ok(frameNow.play, `half-inning pitch ${seed} never finished`)
      state = apply(state, frameNow.play)
      pitches.push({frames, arrowTick, contactTick, result: frameNow.play.result})
    } finally {
      sim.dispose()
    }
    seed += 1
  }
  assert.equal(state.over, true)
  assert.ok(kinds.has('pitch') && kinds.has('contact') && kinds.has('rack'), `half inning missing mix events: ${[...kinds].join(',')}`)
  return {pitches, kinds: [...kinds], outs: state.outs, runs: state.runs}
}

test('a real half inning stays unclipped and keeps the arrow cue over the crowd', {timeout: 180000}, async () => {
  const half = playHalfInning()
  const built = await esbuild.build({
    entryPoints: ['src/audio.ts'],
    bundle: true,
    format: 'iife',
    globalName: 'BasebowlAudio',
    write: false,
    platform: 'browser',
  })
  const bundle = built.outputFiles[0]!.text
  const browser = await chromium.launch({channel: 'chrome', headless: true})
  try {
    const page = await browser.newPage()
    await page.setContent('<!doctype html><html><body></body></html>')
    await page.evaluate('window.__name = (fn) => fn')
    await page.addScriptTag({content: bundle})
    const measured = await page.evaluate(async halfInning => {
      const api = (window as unknown as {BasebowlAudio: {createAudio: () => {
        unlock: () => void
        event: (e: Record<string, unknown>) => void
        sync: (f: Record<string, unknown>) => void
        setStakes: (s: {tension: number, rage: number}) => void
        fanfare: (k: string) => void
        dispose: () => void
      }}}).BasebowlAudio

      function peakOf(buf: AudioBuffer, from = 0, to = buf.duration) {
        const a = Math.max(0, Math.floor(from * buf.sampleRate))
        const b = Math.min(buf.length, Math.floor(to * buf.sampleRate))
        let peak = 0
        for (let c = 0; c < buf.numberOfChannels; c++) {
          const data = buf.getChannelData(c)
          for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(data[i]!))
        }
        return peak
      }
      function magAt(buf: AudioBuffer, from: number, to: number, freq: number) {
        const a = Math.max(0, Math.floor(from * buf.sampleRate))
        const b = Math.min(buf.length, Math.floor(to * buf.sampleRate))
        const data = buf.getChannelData(0)
        let re = 0
        let im = 0
        const n = Math.max(1, b - a)
        for (let i = 0; i < n; i++) {
          const s = data[a + i] ?? 0
          const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)
          const ang = 2 * Math.PI * freq * i / buf.sampleRate
          re += s * w * Math.cos(ang)
          im += s * w * Math.sin(ang)
        }
        return Math.hypot(re, im) / n
      }

      async function renderHalf(stakes: number) {
        const marks: {arrow: number[], rack: number[], contact: number[], fanfare: number} = {arrow: [], rack: [], contact: [], fanfare: 0}
        let seconds = 0.4
        for (const pitch of halfInning.pitches) {
          const last = pitch.frames[pitch.frames.length - 1]?.tick ?? 1
          seconds += last / 120 + 0.28
        }
        seconds += 1.4
        const sr = 48000
        const offline = new OfflineAudioContext(2, Math.ceil(sr * seconds), sr)
        const clock = {now: 0, state: 'running' as AudioContextState}
        const wrap = new Proxy(offline, {
          get(target, prop) {
            if (prop === 'currentTime') return clock.now
            if (prop === 'state') return clock.state
            if (prop === 'resume') return async () => { clock.state = 'running' }
            if (prop === 'suspend') return async () => { clock.state = 'suspended' }
            if (prop === 'close') return async () => { clock.state = 'closed' }
            const value = Reflect.get(target, prop, target)
            return typeof value === 'function' ? (value as Function).bind(target) : value
          },
        })
        const Orig = window.AudioContext
        window.AudioContext = function AudioContext() { return wrap } as unknown as typeof AudioContext
        const audio = api.createAudio()
        try {
          audio.unlock()
          audio.setStakes({tension: stakes, rage: stakes > 0 ? 0.45 : 0})
          let t = 0.05
          for (const pitch of halfInning.pitches) {
            for (const frame of pitch.frames) {
              clock.now = t + frame.tick / 120
              for (const e of frame.events) {
                audio.event(e)
                if (e.kind === 'rack') marks.rack.push(clock.now)
                if (e.kind === 'contact') marks.contact.push(clock.now)
              }
              audio.sync(frame)
              if (frame.tick === pitch.arrowTick) marks.arrow.push(clock.now)
            }
            t = clock.now + 0.28
          }
          clock.now = t
          marks.fanfare = t
          audio.fanfare('sidechange')
          const buf = await offline.startRendering()
          const peak = peakOf(buf)
          const rackPeak = Math.max(0, ...marks.rack.map(at => peakOf(buf, at, at + 0.28)))
          const contactPeak = Math.max(0, ...marks.contact.map(at => peakOf(buf, at, at + 0.18)))
          const fanfarePeak = peakOf(buf, marks.fanfare, marks.fanfare + 1.1)
          const arrowRise = marks.arrow.map(at => magAt(buf, at, at + 0.045, 640) / Math.max(1e-9, magAt(buf, at - 0.07, at - 0.015, 640)))
          const gapAt = Math.max(0.08, (marks.arrow[0] ?? 1) - 0.4)
          const crowd640 = magAt(buf, gapAt, gapAt + 0.08, 640)
          const arrowOverCrowd = marks.arrow.map(at => magAt(buf, at, at + 0.045, 640) / Math.max(1e-9, crowd640))
          return {
            peak,
            rackPeak,
            contactPeak,
            fanfarePeak,
            dbOverRack: 20 * Math.log10(Math.max(peak, 1e-9) / Math.max(rackPeak, 1e-9)),
            arrowRise,
            arrowOverCrowd,
            crowd640,
            rackMarks: marks.rack,
            rackWindows: marks.rack.map(at => peakOf(buf, at, at + 0.28)),
            seconds: buf.duration,
            arrows: marks.arrow.length,
            racks: marks.rack.length,
          }
        } finally {
          audio.dispose()
          window.AudioContext = Orig
        }
      }

      const rackOnly = await (async () => {
        const sr = 48000
        const offline = new OfflineAudioContext(2, Math.ceil(sr * 0.6), sr)
        const clock = {now: 0.02, state: 'running' as AudioContextState}
        const wrap = new Proxy(offline, {
          get(target, prop) {
            if (prop === 'currentTime') return clock.now
            if (prop === 'state') return clock.state
            if (prop === 'resume') return async () => { clock.state = 'running' }
            if (prop === 'suspend') return async () => { clock.state = 'suspended' }
            if (prop === 'close') return async () => { clock.state = 'closed' }
            const value = Reflect.get(target, prop, target)
            return typeof value === 'function' ? (value as Function).bind(target) : value
          },
        })
        const Orig = window.AudioContext
        window.AudioContext = function AudioContext() { return wrap } as unknown as typeof AudioContext
        const audio = api.createAudio()
        try {
          audio.unlock()
          audio.event({kind: 'rack', tick: 40, id: 3, base: 2})
          const buf = await offline.startRendering()
          return peakOf(buf)
        } finally {
          audio.dispose()
          window.AudioContext = Orig
        }
      })()

      return {
        rackOnly,
        stakes0: await renderHalf(0),
        stakes1: await renderHalf(1),
        pitches: halfInning.pitches.length,
        results: halfInning.pitches.map(p => p.result),
      }
    }, half)

    console.log(JSON.stringify(measured))
    for (const [label, row] of [['stakes0', measured.stakes0], ['stakes1', measured.stakes1]] as const) {
      assert.ok(row.peak < 1, `${label} clipped at ${row.peak}`)
      assert.ok(row.peak < 0.8, `${label} peak ${row.peak} exceeds .8`)
      assert.ok(row.racks > 0, `${label} never struck a rack`)
      assert.ok(row.arrows > 0, `${label} never marked an arrow`)
      assert.ok(row.rackPeak > 0.18, `${label} rack strike went missing at ${row.rackPeak}`)
      assert.ok(row.dbOverRack <= 6.5, `${label} is ${row.dbOverRack.toFixed(2)} dB over the rack strike`)
    }
    const rises = measured.stakes1.arrowOverCrowd
    assert.ok(rises.every(rise => rise > 1.4), `arrow cue lost over the crowd at stakes 1: ${rises.map(n => n.toFixed(2)).join(',')}`)
  } finally {
    await browser.close()
  }
})

test('a browser with no AudioContext stays silent and never throws', () => {
  const scope = globalThis as {AudioContext?: unknown}, had = scope.AudioContext
  delete scope.AudioContext
  try {
    const audio = createAudio()
    audio.unlock()
    audio.pause(true)
    audio.fanfare('bang')
    audio.mute(true)
  } finally {
    if (had) scope.AudioContext = had
  }
})
