import test from 'node:test'
import assert from 'node:assert/strict'
import type {Frame, GameEvent} from '../src/contracts'
import {createAudio} from '../src/audio'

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
    assert.deepEqual(Object.keys(audio).sort(), ['dispose', 'event', 'fanfare', 'mute', 'pause', 'sync', 'unlock'])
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
    for (const kind of ['turkey', 'record', 'highlight', 'shift', 'drag', 'swipe', 'bail'] as const) audio.fanfare(kind)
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
    const contact = mock.rec.oscillators.length
    assert.ok(contact > ticks, 'contact should be denser than an approach tick')
    audio.event(event('powerLock', {power: 1}))
    mock.rec.oscillators.length = 0
    audio.sync(frame({tick: 90, ball: {x: 0, y: 0.39, z: -7.2}, powerLocked: 1}))
    assert.equal(mock.rec.oscillators.length, 0)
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
