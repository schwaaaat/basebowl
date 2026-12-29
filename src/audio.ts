import type {BallWeight, Frame, GameEvent, Vec} from './contracts'

const MAX_VOICES = 24
const PIN_GAP = 0.014
const STADIUM = 0.045
const AIRBORNE = 0.65
const INSIDE_TICK = 48
const HZ = 120

type Bus = {
  ctx: AudioContext
  master: GainNode
  sfx: GainNode
  crowd: GainNode
  roll: GainNode
  noise: AudioBuffer
  compressor: DynamicsCompressorNode
  slap: DelayNode
  slapWet: GainNode
  rollFilter: BiquadFilterNode
  rollWood: OscillatorNode
  rollBody: OscillatorNode
  rollSrc: AudioBufferSourceNode
}

export function createAudio() {
  let bus: Bus | null = null
  let muted = false
  let level = 1
  try { level = Math.min(1, Math.max(0, Number(localStorage.getItem('dbl.volume') ?? 100) / 100)) } catch {}
  let paused = false
  let silenced = false
  let voices = 0
  let lastPinTick = -1
  let pinSlot = 0
  let fallen = 0
  const fallenIds = new Set<number>()
  let crowdSrc: AudioBufferSourceNode | null = null
  let pitching = false
  let returning = false
  let contacted = false
  let insideWarned = false
  let lastTick = -1
  let lastBall: Vec | null = null
  let deathTimer = 0
  let ballWeight: BallWeight = 12
  let lastFanHitAt = -1
  const timers = new Set<number>()

  function asWeight(value: BallWeight | undefined): BallWeight | null {
    return value === 8 || value === 12 || value === 16 ? value : null
  }

  function takeWeight(value: BallWeight | undefined) {
    const next = asWeight(value)
    if (next) ballWeight = next
  }

  function later(fn: () => void, ms: number) {
    const id = window.setTimeout(() => {
      timers.delete(id)
      fn()
    }, ms)
    timers.add(id)
    return id
  }

  function clearTimers() {
    for (const id of timers) window.clearTimeout(id)
    timers.clear()
    deathTimer = 0
  }

  function applyMaster() {
    if (!bus) return
    const t = bus.ctx.currentTime
    bus.master.gain.cancelScheduledValues(t)
    if (muted) bus.master.gain.setValueAtTime(0, t)
    else bus.master.gain.setTargetAtTime(level, t, 0.012)
  }

  function applyCrowd() {
    if (!bus) return
    const t = bus.ctx.currentTime
    bus.crowd.gain.cancelScheduledValues(t)
    const silent = silenced || muted
    if (silent) bus.crowd.gain.setValueAtTime(0, t)
    else bus.crowd.gain.setTargetAtTime(STADIUM, t, 0.08)
  }

  function applyRoll(speed = 0, on = false) {
    if (!bus) return
    const t = bus.ctx.currentTime
    bus.roll.gain.cancelScheduledValues(t)
    if (!on || muted || silenced) {
      bus.roll.gain.setValueAtTime(0, t)
      return
    }
    const n = Math.min(1, Math.max(0, speed / 18))
    const light = ballWeight === 8
    const heavy = ballWeight === 16
    const peak = (light ? 0.014 : heavy ? 0.028 : 0.018) + n * (light ? 0.05 : heavy ? 0.078 : 0.062)
    const filter = (light ? 172 : heavy ? 96 : 140) + n * (light ? 124 : heavy ? 82 : 110)
    const wood = (light ? 146 : heavy ? 76 : 118) + n * (light ? 50 : heavy ? 26 : 42)
    const body = (light ? 232 : heavy ? 138 : 196) + n * (light ? 54 : heavy ? 32 : 48)
    bus.roll.gain.setTargetAtTime(peak, t, 0.03)
    bus.rollFilter.frequency.setTargetAtTime(filter, t, 0.04)
    bus.rollWood.frequency.setTargetAtTime(wood, t, 0.05)
    bus.rollBody.frequency.setTargetAtTime(body, t, 0.05)
  }

  function hushRoll() {
    pitching = false
    returning = false
    applyRoll(0, false)
  }

  function noiseBuffer(ctx: AudioContext) {
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = buf.getChannelData(0)
    let brown = 0
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1
      brown = (brown + 0.02 * white) / 1.02
      data[i] = white * 0.65 + brown * 3.2
    }
    return buf
  }

  function startCrowd(next: Bus) {
    const src = next.ctx.createBufferSource()
    src.buffer = next.noise
    src.loop = true
    const filter = next.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 420
    filter.Q.value = 0.55
    const rumble = next.ctx.createBiquadFilter()
    rumble.type = 'lowpass'
    rumble.frequency.value = 900
    src.connect(filter)
    filter.connect(rumble)
    rumble.connect(next.crowd)
    src.start()
    crowdSrc = src
  }

  function startRoll(next: Bus) {
    const src = next.rollSrc
    src.buffer = next.noise
    src.loop = true
    const low = next.ctx.createBiquadFilter()
    low.type = 'lowpass'
    low.frequency.value = 280
    low.Q.value = 0.7
    const wood = next.rollFilter
    wood.type = 'bandpass'
    wood.frequency.value = 180
    wood.Q.value = 1.15
    src.connect(low)
    low.connect(wood)
    wood.connect(next.roll)

    const body = next.rollWood
    body.type = 'sine'
    body.frequency.value = 128
    const bodyGain = next.ctx.createGain()
    bodyGain.gain.value = 0.22
    body.connect(bodyGain)
    bodyGain.connect(next.roll)

    const maple = next.rollBody
    maple.type = 'triangle'
    maple.frequency.value = 214
    const mapleGain = next.ctx.createGain()
    mapleGain.gain.value = 0.08
    maple.connect(mapleGain)
    mapleGain.connect(next.roll)

    src.start()
    body.start()
    maple.start()
  }

  function unlock() {
    if (!bus) {
      const ctx = new AudioContext()
      const master = ctx.createGain()
      const sfx = ctx.createGain()
      const crowd = ctx.createGain()
      const roll = ctx.createGain()
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -18
      compressor.knee.value = 14
      compressor.ratio.value = 7
      compressor.attack.value = 0.003
      compressor.release.value = 0.14
      master.gain.value = muted ? 0 : level
      sfx.gain.value = 1
      crowd.gain.value = muted ? 0 : STADIUM
      roll.gain.value = 0
      sfx.connect(master)
      crowd.connect(master)
      roll.connect(master)
      master.connect(compressor)
      compressor.connect(ctx.destination)

      const slap = ctx.createDelay(0.25)
      slap.delayTime.value = 0.092
      const slapFilter = ctx.createBiquadFilter()
      slapFilter.type = 'lowpass'
      slapFilter.frequency.value = 2100
      const slapWet = ctx.createGain()
      slapWet.gain.value = 0.07
      const slapFb = ctx.createGain()
      slapFb.gain.value = 0.16
      sfx.connect(slap)
      slap.connect(slapFilter)
      slapFilter.connect(slapWet)
      slapWet.connect(master)
      slapFilter.connect(slapFb)
      slapFb.connect(slap)

      const noise = noiseBuffer(ctx)
      const rollFilter = ctx.createBiquadFilter()
      const rollWood = ctx.createOscillator()
      const rollBody = ctx.createOscillator()
      const rollSrc = ctx.createBufferSource()
      bus = {
        ctx, master, sfx, crowd, roll, noise, compressor,
        slap, slapWet, rollFilter, rollWood, rollBody, rollSrc,
      }
      startCrowd(bus)
      startRoll(bus)
    }
    if (bus.ctx.state === 'suspended') void bus.ctx.resume()
    applyMaster()
    applyCrowd()
  }

  function mute(value: boolean) {
    muted = value
    applyMaster()
    applyCrowd()
    if (muted) applyRoll(0, false)
  }

  function pause(value: boolean) {
    paused = value
    if (!bus) return
    const t = bus.ctx.currentTime
    if (paused) {
      applyRoll(0, false)
      bus.master.gain.cancelScheduledValues(t)
      bus.master.gain.setValueAtTime(0, t)
      later(() => {
        if (paused && bus?.ctx.state === 'running') void bus.ctx.suspend()
      }, 80)
    } else {
      applyMaster()
      if (!muted && bus.ctx.state === 'suspended') void bus.ctx.resume()
    }
  }

  function ready() {
    if (!bus || muted || paused) return null
    if (bus.ctx.state === 'suspended') void bus.ctx.resume()
    return bus
  }

  function hold(seconds: number) {
    voices++
    later(() => {
      voices = Math.max(0, voices - 1)
    }, Math.ceil(seconds * 1000) + 40)
  }

  function env(gain: GainNode, t: number, peak: number, attack: number, decay: number) {
    gain.gain.cancelScheduledValues(t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  }

  function tone(
    next: Bus,
    t: number,
    freq: number,
    type: OscillatorType,
    peak: number,
    attack: number,
    decay: number,
    dest: AudioNode = next.sfx,
  ) {
    if (voices >= MAX_VOICES) return
    hold(attack + decay)
    const osc = next.ctx.createOscillator()
    const gain = next.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, t)
    env(gain, t, peak, attack, decay)
    osc.connect(gain)
    gain.connect(dest)
    osc.start(t)
    osc.stop(t + attack + decay + 0.02)
    osc.onended = () => {
      osc.disconnect()
      gain.disconnect()
    }
  }

  function burst(
    next: Bus,
    t: number,
    peak: number,
    decay: number,
    freq: number,
    q: number,
    type: BiquadFilterType = 'bandpass',
    sweepTo?: number,
  ) {
    if (voices >= MAX_VOICES) return
    hold(decay)
    const src = next.ctx.createBufferSource()
    src.buffer = next.noise
    const filter = next.ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(freq, t)
    if (sweepTo != null) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t + decay)
    filter.Q.value = q
    const gain = next.ctx.createGain()
    env(gain, t, peak, 0.004, decay)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(next.sfx)
    src.start(t)
    src.stop(t + decay + 0.03)
    src.onended = () => {
      src.disconnect()
      filter.disconnect()
      gain.disconnect()
    }
  }

  function planar(frame: Frame) {
    if (frame.ballVel) return Math.hypot(frame.ballVel.x, frame.ballVel.z)
    if (lastBall && frame.tick !== lastTick) {
      const dt = Math.max(1, Math.abs(frame.tick - lastTick)) / HZ
      return Math.hypot(frame.ball.x - lastBall.x, frame.ball.z - lastBall.z) / dt
    }
    return returning ? 14 : pitching ? 9 : 0
  }

  function contact(next: Bus, t: number, power = 0.7, quality = 0.78, weight: BallWeight = ballWeight) {
    const p = Math.min(1, Math.max(0.18, power))
    const q = Math.min(1, Math.max(0, quality))
    const punch = p * (0.38 + 0.62 * q)
    const wood = 1 - q
    const light = weight === 8
    const heavy = weight === 16
    const cannon = q >= 0.8 && p >= 0.9
    if (cannon) {
      tone(next, t, heavy ? 42 : light ? 64 : 54, 'sine', heavy ? 0.78 : light ? 0.58 : 0.7, 0.002, heavy ? 0.18 : light ? 0.1 : 0.14)
      tone(next, t, heavy ? 68 : light ? 104 : 86, 'sine', heavy ? 0.5 : light ? 0.32 : 0.42, 0.002, heavy ? 0.14 : 0.11)
      tone(next, t, heavy ? 128 : light ? 196 : 162, 'triangle', heavy ? 0.24 : light ? 0.16 : 0.2, 0.002, 0.07)
      tone(next, t, light ? 2140 : heavy ? 1540 : 1880, 'triangle', light ? 0.32 : 0.28, 0.0012, light ? 0.032 : 0.045)
      tone(next, t, light ? 3120 : heavy ? 2280 : 2740, 'sine', light ? 0.2 : 0.16, 0.001, light ? 0.024 : 0.032)
      tone(next, t, light ? 4680 : 4120, 'sine', light ? 0.09 : 0.07, 0.001, 0.022)
      burst(next, t, light ? 0.38 : 0.34, light ? 0.02 : 0.026, light ? 3200 : heavy ? 2100 : 2600, light ? 2.2 : 1.8)
      burst(next, t, heavy ? 0.28 : light ? 0.12 : 0.2, heavy ? 0.055 : 0.04, heavy ? 96 : light ? 190 : 140, 0.65, 'lowpass')
      next.slapWet.gain.setTargetAtTime(0.34, t, 0.008)
      later(() => {
        if (!bus) return
        bus.slapWet.gain.setTargetAtTime(0.07, bus.ctx.currentTime, 0.08)
      }, 240)
      return
    }
    const fund = (heavy ? 52 : light ? 84 : 68) + punch * 28
    const maple = (heavy ? 118 : light ? 176 : 148) + wood * 40
    const crack = (heavy ? 1180 : light ? 1780 : 1480) + punch * 280
    tone(next, t, fund, 'sine', (heavy ? 0.58 : light ? 0.4 : 0.5) * punch, 0.002, (heavy ? 0.13 : light ? 0.07 : 0.1) + wood * 0.05)
    tone(next, t, maple, 'triangle', 0.2 * p * (0.5 + wood), 0.003, 0.09)
    tone(next, t, crack, 'triangle', (light ? 0.07 : 0.05) + 0.14 * punch * q, 0.002, (light ? 0.04 : 0.06) + wood * 0.07)
    if (q > 0.45) tone(next, t, (light ? 2680 : heavy ? 1960 : 2300) + q * 280, 'sine', 0.03 + 0.08 * punch * q, 0.001, 0.035)
    burst(next, t, 0.08 + 0.14 * punch, (light ? 0.022 : 0.032) + wood * 0.04, (light ? 1760 : heavy ? 1120 : 1400) + q * 700, 0.9 + q)
    burst(next, t, (heavy ? 0.26 : light ? 0.12 : 0.18) * p * (0.55 + wood), (heavy ? 0.07 : 0.055) + wood * 0.04, (heavy ? 108 : light ? 190 : 150) + wood * 50, 0.65, 'lowpass')
    if (punch > 0.72 && q > 0.7) {
      next.slapWet.gain.setTargetAtTime(0.22, t, 0.01)
      later(() => {
        if (!bus) return
        bus.slapWet.gain.setTargetAtTime(0.07, bus.ctx.currentTime, 0.08)
      }, 220)
    }
  }

  function pinHit(next: Bus, t: number, id = 1) {
    const n = ((id - 1) % 10) + 1
    const body = 380 + n * 28
    const click = 1400 + n * 90
    tone(next, t, body, 'triangle', 0.16, 0.002, 0.045)
    burst(next, t, 0.22, 0.028, click, 2.2)
  }

  function pinHitTense(next: Bus, t: number, id: number, count: number) {
    const n = ((id - 1) % 10) + 1
    const lift = count >= 10 ? 1.28 : count >= 9 ? 1.14 : 1.04
    const body = (420 + n * 26) * lift
    const ring = (1680 + n * 70) * lift
    const crack = (2100 + n * 80) * lift
    tone(next, t, body, 'triangle', 0.18, 0.0015, 0.055)
    tone(next, t, ring, 'sine', 0.07 + (count - 8) * 0.015, 0.001, 0.07)
    burst(next, t, 0.26, 0.022, crack, 2.8)
  }

  function noteFallen(id?: number) {
    const key = id ?? fallen + 1
    if (fallenIds.has(key)) return fallen
    fallenIds.add(key)
    fallen++
    return fallen
  }

  function diveSlide(next: Bus, t: number, perfect: boolean) {
    if (perfect) {
      burst(next, t, 0.22, 0.22, 1800, 1.15, 'bandpass', 550)
      tone(next, t + 0.04, 92, 'sine', 0.28, 0.003, 0.08)
      burst(next, t + 0.05, 0.16, 0.05, 240, 0.8, 'lowpass')
      burst(next, t, 0.08, 0.28, 980, 0.55)
      if (!muted && !silenced) {
        const now = next.ctx.currentTime
        next.crowd.gain.cancelScheduledValues(now)
        next.crowd.gain.setTargetAtTime(0.16, now, 0.04)
        next.crowd.gain.setTargetAtTime(STADIUM, now + 0.32, 0.18)
      }
    } else {
      burst(next, t, 0.2, 0.34, 420, 0.7, 'bandpass', 180)
      burst(next, t, 0.14, 0.28, 160, 0.6, 'lowpass')
      tone(next, t + 0.06, 68, 'sine', 0.18, 0.006, 0.12)
      tone(next, t + 0.08, 110, 'triangle', 0.06, 0.004, 0.08)
    }
  }

  function charge(next: Bus, t: number) {
    const notes = [196, 246.9, 293.7, 392, 493.9]
    for (let i = 0; i < notes.length; i++) {
      const f = notes[i]!
      const at = t + i * 0.11
      tone(next, at, f, 'sine', 0.1, 0.012, 0.2)
      tone(next, at + 0.006, f * 2, 'triangle', 0.038, 0.01, 0.14)
      tone(next, at, f / 2, 'sine', 0.045, 0.014, 0.18)
    }
  }

  function chime(next: Bus, t: number) {
    const notes = [261.6, 329.6, 392]
    for (let i = 0; i < notes.length; i++) {
      const f = notes[i]!
      const at = t + i * 0.16
      tone(next, at, f, 'sine', 0.11, 0.018, 0.42)
      tone(next, at, f * 2, 'triangle', 0.04, 0.014, 0.28)
      tone(next, at, f * 3, 'sine', 0.018, 0.012, 0.18)
    }
  }

  function bumper(next: Bus, t: number) {
    tone(next, t, 523.25, 'triangle', 0.09, 0.006, 0.09)
    tone(next, t, 1046.5, 'sine', 0.03, 0.004, 0.06)
    tone(next, t + 0.11, 783.99, 'triangle', 0.1, 0.005, 0.12)
    tone(next, t + 0.11, 1568, 'sine', 0.028, 0.004, 0.07)
  }

  function shiftCue(next: Bus, t: number) {
    tone(next, t, 1760, 'sine', 0.028, 0.008, 0.05)
    burst(next, t, 0.035, 0.07, 2400, 1.4)
    burst(next, t + 0.02, 0.022, 0.05, 900, 0.8, 'lowpass')
  }

  function dragMarch(next: Bus, t: number) {
    burst(next, t, 0.07, 0.2, 340, 0.65, 'bandpass', 150)
    burst(next, t + 0.03, 0.04, 0.14, 180, 0.55, 'lowpass')
    tone(next, t + 0.05, 73.4, 'sine', 0.15, 0.022, 0.22)
    tone(next, t + 0.05, 146.8, 'triangle', 0.045, 0.018, 0.16)
    tone(next, t + 0.3, 87.3, 'sine', 0.14, 0.02, 0.26)
    tone(next, t + 0.3, 174.6, 'triangle', 0.04, 0.016, 0.18)
  }

  function swipeSwoosh(next: Bus, t: number) {
    burst(next, t, 0.13, 0.24, 2600, 0.5, 'bandpass', 380)
    burst(next, t + 0.018, 0.07, 0.18, 820, 0.48, 'lowpass')
    tone(next, t + 0.02, 168, 'sine', 0.035, 0.018, 0.12)
  }

  function fanHitSound(next: Bus, t: number, combo = 1) {
    const n = Math.max(1, combo | 0)
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5]
    const ding = scale[Math.min(scale.length - 1, n - 1)]!
    const rapid = lastFanHitAt >= 0 && t - lastFanHitAt < 0.15
    const at = rapid ? Math.max(t, lastFanHitAt + 0.042) : t
    const duck = rapid ? 0.74 : 1
    lastFanHitAt = at
    const bonk = Math.min(420, 292 + Math.min(5, n - 1) * 24)
    tone(next, at, bonk, 'triangle', 0.24 * duck, 0.0014, 0.048)
    burst(next, at, 0.16 * duck, 0.024, 480 + bonk * 0.4, 2.6)
    const dingAt = at + 0.028
    tone(next, dingAt, ding, 'triangle', 0.16 * duck, 0.0018, 0.09)
    tone(next, dingAt, ding * 2, 'sine', 0.07 * duck, 0.0014, 0.07)
    burst(next, at + 0.018, 0.055 * duck, 0.14, 980, 0.48)
    if (!muted && !silenced) {
      const now = next.ctx.currentTime
      next.crowd.gain.cancelScheduledValues(now)
      next.crowd.gain.setTargetAtTime(0.11, now, 0.03)
      next.crowd.gain.setTargetAtTime(STADIUM, now + 0.16, 0.12)
    }
  }

  function powerLockSound(next: Bus, t: number, power = 0.7) {
    const p = Math.min(1, Math.max(0.45, power))
    burst(next, t, 0.1 + 0.08 * p, 0.02, 820, 2.8)
    tone(next, t, 198 + p * 36, 'triangle', 0.09 + 0.05 * p, 0.0014, 0.036)
    tone(next, t + 0.01, 1420 + p * 560, 'sine', 0.05 + 0.1 * p, 0.0016, 0.06 + p * 0.03)
    if (p >= 0.95) {
      tone(next, t + 0.038, 1318.5, 'sine', 0.085, 0.003, 0.13)
      tone(next, t + 0.052, 1975.5, 'triangle', 0.065, 0.003, 0.15)
    }
  }

  function roar(next: Bus, t: number) {
    burst(next, t, 0.2, 0.62, 720, 0.5)
    burst(next, t + 0.04, 0.16, 0.55, 1100, 0.55)
    burst(next, t + 0.08, 0.12, 0.48, 480, 0.45, 'lowpass')
    if (!bus || muted || silenced) return
    const now = next.ctx.currentTime
    next.crowd.gain.cancelScheduledValues(now)
    next.crowd.gain.setTargetAtTime(0.22, now, 0.06)
    next.crowd.gain.setTargetAtTime(STADIUM, now + 0.7, 0.28)
  }

  function strikeCrash(next: Bus, t: number) {
    for (let i = 0; i < 10; i++) pinHit(next, t + i * 0.018, i + 1)
    tone(next, t, 72, 'sine', 0.34, 0.004, 0.18)
    tone(next, t + 0.02, 118, 'triangle', 0.16, 0.004, 0.14)
    burst(next, t, 0.28, 0.16, 380, 0.7, 'lowpass')
    burst(next, t + 0.03, 0.18, 0.12, 1600, 1.1)
  }

  function whoosh(next: Bus, t: number, peak: number, freq: number) {
    burst(next, t, peak, 0.09, freq, 0.7)
  }

  function organ(next: Bus, t: number, root: number, bright: number) {
    const chord = [1, 5 / 4, 3 / 2, 2]
    for (let i = 0; i < chord.length; i++) {
      const f = root * chord[i]!
      const peak = (i === 0 ? 0.11 : 0.07) * bright
      tone(next, t, f, 'sine', peak, 0.012, 0.34)
      tone(next, t + 0.008, f * 2, 'triangle', peak * 0.38, 0.01, 0.22)
    }
    tone(next, t, root / 2, 'sine', 0.08 * bright, 0.016, 0.3)
  }

  function cheer(next: Bus, t: number, peak: number, decay: number) {
    burst(next, t, peak, decay, 780, 0.55)
    burst(next, t + 0.03, peak * 0.7, decay * 0.85, 1180, 0.6)
    if (!bus || muted || silenced) return
    const now = next.ctx.currentTime
    next.crowd.gain.cancelScheduledValues(now)
    next.crowd.gain.setTargetAtTime(Math.min(0.2, STADIUM + peak * 1.6), now, 0.05)
    next.crowd.gain.setTargetAtTime(STADIUM, now + decay * 0.55, 0.22)
  }

  function tension(next: Bus) {
    if (muted || silenced) return
    const t = next.ctx.currentTime
    next.crowd.gain.cancelScheduledValues(t)
    next.crowd.gain.setTargetAtTime(0.018, t, 0.05)
    next.crowd.gain.setTargetAtTime(STADIUM, t + 0.28, 0.16)
    burst(next, t, 0.05, 0.22, 340, 0.5, 'lowpass')
  }

  function cadence(next: Bus, t: number, safe: boolean) {
    if (safe) {
      tone(next, t, 392, 'triangle', 0.09, 0.006, 0.07)
      tone(next, t + 0.09, 523, 'sine', 0.08, 0.005, 0.09)
      cheer(next, t, 0.07, 0.22)
    } else {
      tone(next, t, 196, 'triangle', 0.1, 0.005, 0.08)
      tone(next, t + 0.1, 147, 'sine', 0.11, 0.006, 0.1)
      burst(next, t, 0.06, 0.12, 260, 0.7, 'lowpass')
    }
  }

  function resetPitch() {
    pitching = true
    returning = false
    contacted = false
    insideWarned = false
    lastBall = null
    fallen = 0
    fallenIds.clear()
    lastFanHitAt = -1
  }

  function markResult() {
    pitching = false
    returning = false
    applyRoll(0, false)
  }

  function track(e: GameEvent) {
    if (e.kind === 'pitch') {
      silenced = false
      resetPitch()
      return
    }
    if (e.kind === 'contact' || e.kind === 'foul') {
      contacted = true
      pitching = false
    }
    if (e.kind === 'return') {
      returning = true
      pitching = false
    }
    if (e.kind === 'pin') noteFallen(e.id)
    if (
      e.kind === 'pickup' || e.kind === 'whiff' || e.kind === 'taken' || e.kind === 'death' ||
      e.kind === 'miss' || e.kind === 'homer' || e.kind === 'clear' || e.kind === 'safe' || e.kind === 'out'
    ) {
      pitching = false
      returning = false
    }
  }

  function event(e: GameEvent) {
    takeWeight(e.weight)
    track(e)
    if (e.kind === 'pitch' && bus) {
      if (deathTimer) {
        window.clearTimeout(deathTimer)
        timers.delete(deathTimer)
        deathTimer = 0
      }
      const now = bus.ctx.currentTime
      bus.sfx.gain.cancelScheduledValues(now)
      bus.sfx.gain.setValueAtTime(1, now)
    }
    const next = ready()
    if (!next) {
      if (muted || silenced) applyRoll(0, false)
      return
    }
    const t = next.ctx.currentTime
    const power = e.power ?? 0.7
    const quality = e.quality ?? 0.78

    if (e.kind === 'pitch') {
      applyCrowd()
      applyRoll(9, true)
      burst(next, t, 0.12, 0.16, 220, 0.6, 'lowpass')
      return
    }
    if (silenced && e.kind !== 'death') return

    switch (e.kind) {
      case 'swing':
        whoosh(next, t, 0.16, 900)
        break
      case 'powerLock':
        powerLockSound(next, t, e.power ?? 0.7)
        break
      case 'fanHit':
        fanHitSound(next, t, e.combo ?? 1)
        break
      case 'contact':
        contacted = true
        pitching = false
        applyRoll(0, false)
        contact(next, t, power, quality, asWeight(e.weight) ?? ballWeight)
        break
      case 'pin': {
        if (e.tick !== lastPinTick) {
          lastPinTick = e.tick
          pinSlot = 0
        }
        if (pinSlot >= 6) break
        const at = t + pinSlot * PIN_GAP
        if (returning && fallen >= 8) pinHitTense(next, at, e.id ?? pinSlot + 1, fallen)
        else pinHit(next, at, e.id ?? pinSlot + 1)
        pinSlot++
        break
      }
      case 'dive':
        diveSlide(next, t, e.quality === 1)
        break
      case 'rack':
        for (let i = 0; i < 4; i++) pinHit(next, t + i * PIN_GAP, i + 3)
        burst(next, t, 0.2, 0.12, 500, 0.8)
        break
      case 'pickup':
        returning = false
        applyRoll(0, false)
        tension(next)
        burst(next, t, 0.14, 0.05, 320, 1.1, 'lowpass')
        tone(next, t, 140, 'sine', 0.12, 0.003, 0.05)
        break
      case 'return':
        returning = true
        pitching = false
        applyRoll(14, true)
        tension(next)
        whoosh(next, t, 0.16, 640)
        burst(next, t, 0.12, 0.1, 280, 0.7, 'lowpass')
        break
      case 'arrival':
        tone(next, t, 180, 'sine', 0.14, 0.004, 0.06)
        burst(next, t, 0.1, 0.05, 260, 0.9, 'lowpass')
        break
      case 'bounds':
        burst(next, t, 0.16, 0.07, 480, 1.3)
        tone(next, t, 210, 'triangle', 0.08, 0.003, 0.05)
        break
      case 'whiff':
        pitching = false
        applyRoll(0, false)
        whoosh(next, t, 0.18, 1100)
        break
      case 'taken':
        pitching = false
        applyRoll(0, false)
        burst(next, t, 0.12, 0.04, 380, 1.2, 'lowpass')
        tone(next, t, 160, 'sine', 0.1, 0.003, 0.04)
        break
      case 'foul':
        contacted = true
        pitching = false
        applyRoll(0, false)
        contact(next, t, Math.min(power, 0.55), Math.min(quality, 0.45), asWeight(e.weight) ?? ballWeight)
        burst(next, t + 0.04, 0.1, 0.06, 700, 1.1)
        break
      case 'miss':
        markResult()
        burst(next, t, 0.1, 0.1, 300, 0.7, 'lowpass')
        break
      case 'death':
        hushRoll()
        tone(next, t, 78, 'sine', 0.42, 0.004, 0.12)
        burst(next, t, 0.16, 0.06, 240, 0.9, 'lowpass')
        tone(next, t + 0.08, 920, 'triangle', 0.05, 0.002, 0.03)
        tone(next, t + 0.13, 110, 'sine', 0.055, 0.018, 0.14)
        tone(next, t + 0.13, 220, 'triangle', 0.018, 0.016, 0.1)
        silenced = true
        applyCrowd()
        applyRoll(0, false)
        next.sfx.gain.cancelScheduledValues(t)
        next.sfx.gain.setTargetAtTime(0.0001, t + 0.28, 0.03)
        if (deathTimer) {
          window.clearTimeout(deathTimer)
          timers.delete(deathTimer)
        }
        deathTimer = later(() => {
          if (!bus || !silenced) return
          const now = bus.ctx.currentTime
          bus.sfx.gain.cancelScheduledValues(now)
          bus.sfx.gain.setValueAtTime(0, now)
          bus.crowd.gain.cancelScheduledValues(now)
          bus.crowd.gain.setValueAtTime(0, now)
          bus.roll.gain.cancelScheduledValues(now)
          bus.roll.gain.setValueAtTime(0, now)
          deathTimer = 0
        }, 340)
        break
      case 'homer':
        markResult()
        organ(next, t, 220, 1.08)
        organ(next, t + 0.18, 277.2, 0.86)
        roar(next, t)
        break
      case 'clear':
        markResult()
        strikeCrash(next, t)
        organ(next, t + 0.16, 174.6, 1)
        cheer(next, t + 0.08, 0.16, 0.46)
        break
      case 'safe':
        markResult()
        cadence(next, t, true)
        break
      case 'out':
        markResult()
        cadence(next, t, false)
        break
    }
  }

  function warnInside(next: Bus, frame: Frame) {
    if (insideWarned || !frame.inside || silenced || muted) return
    if (frame.tick < INSIDE_TICK) return
    if (frame.play || contacted) return
    insideWarned = true
    const t = next.ctx.currentTime
    tone(next, t, 72, 'sine', 0.042, 0.024, 0.18)
    tone(next, t + 0.06, 94, 'triangle', 0.022, 0.02, 0.14)
    burst(next, t, 0.022, 0.16, 170, 0.55, 'lowpass')
  }

  function sync(frame: Frame) {
    const next = bus
    if (!next) return
    takeWeight(frame.weight)
    if (frame.tick < lastTick || frame.tick <= 1) {
      if (frame.tick <= 1) resetPitch()
      else {
        insideWarned = false
        lastBall = null
      }
    }
    for (const e of frame.events) {
      if (e.kind === 'pitch') resetPitch()
      if (e.kind === 'contact' || e.kind === 'foul') {
        contacted = true
        pitching = false
      }
      if (e.kind === 'return') {
        returning = true
        pitching = false
      }
      if (e.kind === 'pickup' || e.kind === 'whiff' || e.kind === 'taken' || e.kind === 'death') {
        pitching = false
        returning = false
      }
      if (e.kind === 'miss' || e.kind === 'homer' || e.kind === 'clear' || e.kind === 'safe' || e.kind === 'out') {
        pitching = false
        returning = false
      }
    }
    if (frame.windup && frame.base && frame.tick >= frame.windup.releaseTick) {
      returning = true
      pitching = false
    }

    const speed = planar(frame)
    lastBall = {x: frame.ball.x, y: frame.ball.y, z: frame.ball.z}
    lastTick = frame.tick

    if (muted || silenced || frame.play) {
      applyRoll(0, false)
      if (frame.play) {
        pitching = false
        returning = false
      }
      return
    }

    warnInside(next, frame)

    const airborne = frame.ball.y > AIRBORNE
    const rolling = !airborne && (pitching || returning) && speed > 0.6
    applyRoll(speed, rolling)
  }

  function dispose() {
    clearTimers()
    try {
      crowdSrc?.stop()
    } catch {
      /* already stopped */
    }
    try {
      bus?.rollSrc.stop()
      bus?.rollWood.stop()
      bus?.rollBody.stop()
    } catch {
      /* already stopped */
    }
    crowdSrc = null
    if (bus) {
      try {
        bus.master.disconnect()
        bus.compressor.disconnect()
        bus.sfx.disconnect()
        bus.crowd.disconnect()
        bus.roll.disconnect()
        bus.slap.disconnect()
        bus.slapWet.disconnect()
      } catch {
        /* already disconnected */
      }
      void bus.ctx.close()
    }
    bus = null
    voices = 0
    silenced = false
    paused = false
    lastPinTick = -1
    pinSlot = 0
    pitching = false
    returning = false
    contacted = false
    insideWarned = false
    lastTick = -1
    lastBall = null
    fallen = 0
    fallenIds.clear()
    ballWeight = 12
    lastFanHitAt = -1
  }

  function fanfare(kind: 'turkey' | 'record' | 'highlight' | 'shift' | 'drag' | 'swipe') {
    const next = ready()
    if (!next || silenced) return
    const t = next.ctx.currentTime
    if (kind === 'turkey') charge(next, t)
    else if (kind === 'record') chime(next, t)
    else if (kind === 'highlight') bumper(next, t)
    else if (kind === 'drag') dragMarch(next, t)
    else if (kind === 'swipe') swipeSwoosh(next, t)
    else shiftCue(next, t)
  }

  return {unlock, mute, pause, event, sync, fanfare, dispose}
}
