import {hittable, type BallWeight, type Frame, type GameEvent, type PitchPlan, type Stakes, type Vec} from './contracts'
import {createStandSound} from './standSound'
import {playFoley, type Foley} from './foley'

const MAX_VOICES = 48
const PIN_GAP = 0.012
const STADIUM = 0.045
const AIRBORNE = 0.65
const INSIDE_TICK = 48
const HZ = 120
const VACUUM = 0.0014
const RACE_TICKS = 96
const STEP_GAP = 11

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

export function createAudio(tracks?: Record<'raid'|'flight',string>) {
  let bus: Bus | null = null
  let muted = false
  let level = 1
  try { level = Math.min(1, Math.max(0, Number(localStorage.getItem('dbl.volume') ?? 100) / 100)) } catch {}
  let paused = false
  let silenced = false
  let voices = 0
  const voiceEnds: number[] = []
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
  let stands:ReturnType<typeof createStandSound>|undefined
  let lastBoundsAt = -1
  let lastCrowdAt = -1
  let arrowTick = 0
  let powerLatched = false
  let rollDuck = 0
  let lastStepTick = -1
  let lastRunner: Vec | null = null
  let stepTravel = 0
  let raceSwell = false
  let pitchPlan: PitchPlan | null = null
  let lastFrame: Frame | null = null
  let prevTick = -1
  let tellStartSpeed = 0
  let tellStartX = 0
  let tensionTarget = 0
  let rageTarget = 0
  let tensionNow = 0
  let rageNow = 0
  let lastHeartTick = -999
  let lastFootTick = -999
  let stallQuiet = false
  let fatalNoted = false
  let pendingContact: {power: number, quality: number, weight: BallWeight, cleanExit: boolean} | null = null
  const timers = new Set<number>()
  let beds: {
    tell: GainNode
    tellOsc: OscillatorNode
    tellFilter: BiquadFilterNode
    tellPan: StereoPannerNode | null
    hiss: GainNode
    hissFilter: BiquadFilterNode
    hissSrc: AudioBufferSourceNode
    growl: GainNode
    growlOsc: OscillatorNode
    growlFilter: BiquadFilterNode
  } | null = null

  function readLevel() {
    try { level = Math.min(1, Math.max(0, Number(localStorage.getItem('dbl.volume') ?? 100) / 100)) } catch {}
  }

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
    const n = Math.min(1, Math.max(0, speed / 15))
    const light = ballWeight === 8
    const heavy = ballWeight === 16
    const peak = (0.004 + n * (light ? 0.07 : heavy ? 0.1 : 0.084)) * (rollDuck > 0 ? 0.38 : 1)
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
    let seed = 0x51f15e
    const rand = () => {
      seed = Math.imul(seed ^ seed >>> 15, 1 | seed)
      seed ^= seed + Math.imul(seed ^ seed >>> 7, 61 | seed)
      return ((seed ^ seed >>> 14) >>> 0) / 4294967296
    }
    for (let i = 0; i < data.length; i++) {
      const white = rand() * 2 - 1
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

  function startBeds(next: Bus) {
    const tell = next.ctx.createGain()
    tell.gain.value = 0
    const tellOsc = next.ctx.createOscillator()
    tellOsc.type = 'sine'
    tellOsc.frequency.value = 176
    const tellFilter = next.ctx.createBiquadFilter()
    tellFilter.type = 'bandpass'
    tellFilter.frequency.value = 240
    tellFilter.Q.value = 7.5
    const tellPan = next.ctx.createStereoPanner ? next.ctx.createStereoPanner() : null
    tellOsc.connect(tellFilter)
    tellFilter.connect(tell)
    if (tellPan) {
      tell.connect(tellPan)
      tellPan.connect(next.sfx)
    } else tell.connect(next.sfx)
    tellOsc.start()

    const hissSrc = next.ctx.createBufferSource()
    hissSrc.buffer = next.noise
    hissSrc.loop = true
    const hissFilter = next.ctx.createBiquadFilter()
    hissFilter.type = 'highpass'
    hissFilter.frequency.value = 2400
    hissFilter.Q.value = 0.7
    const hiss = next.ctx.createGain()
    hiss.gain.value = 0
    hissSrc.connect(hissFilter)
    hissFilter.connect(hiss)
    hiss.connect(next.sfx)
    hissSrc.start()

    const growlOsc = next.ctx.createOscillator()
    growlOsc.type = 'sawtooth'
    growlOsc.frequency.value = 46
    const growlFilter = next.ctx.createBiquadFilter()
    growlFilter.type = 'lowpass'
    growlFilter.frequency.value = 140
    growlFilter.Q.value = 0.8
    const growl = next.ctx.createGain()
    growl.gain.value = 0
    growlOsc.connect(growlFilter)
    growlFilter.connect(growl)
    growl.connect(next.sfx)
    growlOsc.start()

    beds = {tell, tellOsc, tellFilter, tellPan, hiss, hissFilter, hissSrc, growl, growlOsc, growlFilter}
  }

  function hushBeds() {
    if (!bus || !beds) return
    const t = bus.ctx.currentTime
    beds.tell.gain.cancelScheduledValues(t)
    beds.tell.gain.setValueAtTime(0, t)
    beds.hiss.gain.cancelScheduledValues(t)
    beds.hiss.gain.setValueAtTime(0, t)
    beds.growl.gain.cancelScheduledValues(t)
    beds.growl.gain.setValueAtTime(0, t)
    stallQuiet = false
  }

  function unlock() {
    if (!bus) {
      // No sound is no reason to stop the pitch.
      if (typeof AudioContext === 'undefined') return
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
      startBeds(bus)
    }
    if (bus.ctx.state === 'suspended') void bus.ctx.resume()
    readLevel()
    applyMaster()
    applyCrowd()
  }

  function cutRaceTension() {
    lastStepTick = -1
    lastRunner = null
    stepTravel = 0
    if (!raceSwell) return
    raceSwell = false
    if (!muted && !silenced) applyCrowd()
  }

  function mute(value: boolean) {
    muted = value
    readLevel()
    applyMaster()
    applyCrowd()
    if (muted) {
      pendingContact = null
      applyRoll(0, false)
      cutRaceTension()
      hushBeds()
    }
  }

  function pause(value: boolean) {
    paused = value
    if (!bus) return
    const t = bus.ctx.currentTime
    if (paused) {
      pendingContact = null
      applyRoll(0, false)
      cutRaceTension()
      hushBeds()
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

  function reapVoices() {
    const now = bus?.ctx.currentTime ?? 0
    let kept = 0
    for (const end of voiceEnds) {
      if (end > now) voiceEnds[kept++] = end
    }
    voiceEnds.length = kept
    voices = kept
  }

  function hold(seconds: number) {
    reapVoices()
    voices++
    voiceEnds.push((bus?.ctx.currentTime ?? 0) + seconds + 0.04)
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
    reapVoices()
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

  function sweepTone(
    next: Bus,
    t: number,
    from: number,
    to: number,
    type: OscillatorType,
    peak: number,
    attack: number,
    decay: number,
  ) {
    reapVoices()
    if (voices >= MAX_VOICES) return
    hold(attack + decay)
    const osc = next.ctx.createOscillator()
    const gain = next.ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(from, t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + attack + decay)
    env(gain, t, peak, attack, decay)
    osc.connect(gain)
    gain.connect(next.sfx)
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
    attack = 0.004,
  ) {
    reapVoices()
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
    env(gain, t, peak, attack, decay)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(next.sfx)
    src.start(t)
    src.stop(t + attack + decay + 0.03)
    src.onended = () => {
      src.disconnect()
      filter.disconnect()
      gain.disconnect()
    }
  }

  function bellPartial(next: Bus, t: number, freq: number, peak: number, decay: number) {
    for (const detune of [-6, 6]) {
      reapVoices()
      if (voices >= MAX_VOICES) return
      hold(0.002 + decay)
      const osc = next.ctx.createOscillator()
      const filter = next.ctx.createBiquadFilter()
      const gain = next.ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq + detune, t)
      filter.type = 'bandpass'
      filter.frequency.setValueAtTime(freq, t)
      filter.Q.value = 18
      env(gain, t, peak, 0.002, decay)
      osc.connect(filter)
      filter.connect(gain)
      gain.connect(next.sfx)
      osc.start(t)
      osc.stop(t + decay + 0.03)
      osc.onended = () => {
        osc.disconnect()
        filter.disconnect()
        gain.disconnect()
      }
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

  function weightTimbre(next: Bus, t: number, weight: BallWeight, punch: number) {
    if (weight === 8) {
      tone(next, t, 3380, 'sine', 0.07 + 0.08 * punch, 0.001, 0.022)
      burst(next, t, 0.1 + 0.08 * punch, 0.016, 3600, 2.4)
    } else if (weight === 16) {
      tone(next, t, 58, 'sine', 0.28 + 0.22 * punch, 0.003, 0.16)
      tone(next, t, 46, 'sine', 0.16 + 0.12 * punch, 0.004, 0.18)
    }
  }

  function vacuumPocket(next: Bus) {
    if (muted || silenced || paused) return
    const now = next.ctx.currentTime
    next.crowd.gain.cancelScheduledValues(now)
    next.crowd.gain.setValueAtTime(Math.max(VACUUM, next.crowd.gain.value), now)
    next.crowd.gain.setTargetAtTime(VACUUM, now, 0.006)
    next.crowd.gain.setValueAtTime(VACUUM, now + 0.092)
    next.crowd.gain.setTargetAtTime(0.24, now + 0.094, 0.014)
    next.crowd.gain.setTargetAtTime(STADIUM, now + 0.34, 0.15)
    burst(next, now + 0.096, 0.085, 0.15, 760, 0.46)
    burst(next, now + 0.112, 0.062, 0.17, 1180, 0.5)
    burst(next, now + 0.1, 0.04, 0.2, 420, 0.42, 'lowpass')
  }

  function materialContact(
    next: Bus,
    t: number,
    p: number,
    q: number,
    weight: BallWeight,
    glance: boolean,
    splinter: boolean,
  ) {
    const heavy = weight === 16
    const light = weight === 8
    const trim = 0.8
    if (glance) {
      tone(next, t, heavy ? 118 : light ? 196 : 154, 'triangle', (0.045 + 0.02 * p) * trim, 0.003, 0.05)
      burst(next, t, (0.035 + 0.02 * p) * trim, 0.028, 980, 0.7, 'lowpass')
      burst(next, t, 0.04 * trim, 0.04, 420, 0.55, 'lowpass')
      return
    }
    const ash = (0.07 + 0.09 * q * p) * trim
    burst(next, t, ash, light ? 0.01 : 0.014, light ? 2680 : heavy ? 1780 : 2260, 3.4, 'bandpass', undefined, 0.0016)
    tone(next, t, light ? 2280 : heavy ? 1620 : 1980, 'triangle', (0.04 + 0.045 * q) * trim, 0.001, 0.014)
    tone(next, t, heavy ? 78 : light ? 126 : 98, 'sine', (heavy ? 0.16 : 0.11) * p * trim, 0.0016, heavy ? 0.08 : 0.055)
    burst(next, t, (heavy ? 0.1 : 0.07) * p * trim, heavy ? 0.03 : 0.022, heavy ? 92 : 138, 0.9, 'lowpass', undefined, 0.0018)
    tone(next, t + 0.003, heavy ? 164 : 208, 'triangle', (0.03 + 0.032 * q) * trim, 0.0011, 0.024)
    if (!splinter) return
    burst(next, t + 0.004, 0.068 * trim, 0.008, 3480, 4.2, 'bandpass', undefined, 0.0012)
    burst(next, t + 0.011, 0.054 * trim, 0.009, 2920, 3.8, 'bandpass', undefined, 0.0012)
    burst(next, t + 0.018, 0.04 * trim, 0.01, 4120, 3.5, 'bandpass', undefined, 0.0012)
    tone(next, t + 0.007, 2480, 'triangle', 0.03 * trim, 0.001, 0.009)
    tone(next, t + 0.015, 3280, 'sine', 0.02 * trim, 0.001, 0.008)
  }

  function contact(next: Bus, t: number, power = 0.7, quality = 0.78, weight: BallWeight = ballWeight) {
    const p = Math.min(1, Math.max(0.18, power))
    const q = Math.min(1, Math.max(0, quality))
    const punch = p * (0.38 + 0.62 * q)
    const light = weight === 8
    const heavy = weight === 16
    const cannon = q >= 0.85 && p >= 0.92
    const glance = q < 0.45
    const drive = q >= 0.72 && p >= 0.75
    const vacuum = q >= 0.85 && p >= 0.9
    const splinter = (q >= 0.85 && p >= 0.92) || (weight === 16 && q >= 0.78 && p >= 0.88)
    const trim = 0.8
    if (cannon) {
      tone(next, t, heavy ? 52 : light ? 66 : 58, 'sine', (heavy ? 0.68 : light ? 0.5 : 0.6) * trim, 0.002, heavy ? 0.18 : light ? 0.1 : 0.14)
      tone(next, t, heavy ? 78 : light ? 112 : 92, 'sine', (heavy ? 0.38 : light ? 0.26 : 0.32) * trim, 0.002, 0.11)
      tone(next, t, light ? 2360 : heavy ? 1680 : 2080, 'triangle', (light ? 0.28 : 0.24) * trim, 0.001, light ? 0.02 : 0.028)
      tone(next, t, light ? 3580 : heavy ? 2580 : 3080, 'sine', (light ? 0.14 : 0.11) * trim, 0.001, 0.014)
      burst(next, t, (light ? 0.32 : 0.28) * trim, light ? 0.012 : 0.016, light ? 3600 : heavy ? 2360 : 3040, light ? 3.1 : 2.7, 'bandpass', undefined, 0.0015)
      burst(next, t, (heavy ? 0.18 : 0.12) * trim, heavy ? 0.036 : 0.026, heavy ? 64 : 120, 0.78, 'lowpass', undefined, 0.0018)
      weightTimbre(next, t, weight, trim)
      materialContact(next, t, p, q, weight, false, splinter)
      next.slapWet.gain.setTargetAtTime(0.32, t, 0.008)
      later(() => {
        if (!bus) return
        bus.slapWet.gain.setTargetAtTime(0.07, bus.ctx.currentTime, 0.08)
      }, 240)
      if (vacuum) vacuumPocket(next)
      burst(next, t + 0.02, 0.06 * trim, 0.12, 640, 0.45)
      return
    }
    if (glance) {
      tone(next, t, heavy ? 92 : light ? 168 : 124, 'triangle', (0.16 + 0.08 * p) * trim, 0.004, 0.09)
      tone(next, t, heavy ? 148 : 210, 'sine', 0.07 * trim, 0.005, 0.07)
      burst(next, t, (0.12 + 0.06 * p) * trim, 0.07, 260, 0.55, 'lowpass')
      burst(next, t, 0.07 * trim, 0.05, 480, 0.5, 'lowpass')
      burst(next, t, 0.03 * trim, 0.03, 720, 0.7, 'lowpass')
      weightTimbre(next, t, weight, 0.28 * trim)
      materialContact(next, t, p, q, weight, true, false)
      return
    }
    if (drive) {
      tone(next, t, heavy ? 62 : light ? 96 : 74, 'sine', (heavy ? 0.5 : 0.4) * punch * trim, 0.002, 0.11)
      tone(next, t, light ? 188 : 154, 'triangle', 0.16 * trim, 0.002, 0.08)
      tone(next, t, light ? 2260 : heavy ? 1560 : 1880, 'triangle', (0.14 + 0.1 * punch) * trim, 0.0011, 0.028)
      tone(next, t, light ? 3020 : 2620, 'sine', (0.05 + 0.05 * q) * trim, 0.001, 0.018)
      burst(next, t, (0.16 + 0.1 * punch) * trim, 0.016, light ? 2680 : 2140, 2.4, 'bandpass', undefined, 0.0016)
      burst(next, t, 0.1 * p * trim, 0.032, heavy ? 100 : 150, 0.78, 'lowpass', undefined, 0.0018)
      weightTimbre(next, t, weight, punch * trim)
      materialContact(next, t, p, q, weight, false, splinter)
      next.slapWet.gain.setTargetAtTime(0.16, t, 0.01)
      later(() => {
        if (!bus) return
        bus.slapWet.gain.setTargetAtTime(0.07, bus.ctx.currentTime, 0.08)
      }, 180)
      if (vacuum) vacuumPocket(next)
      return
    }
    tone(next, t, (heavy ? 56 : light ? 88 : 70) + punch * 18, 'sine', (heavy ? 0.42 : 0.34) * punch * trim, 0.002, 0.1)
    tone(next, t, light ? 176 : 142, 'triangle', 0.12 * p * trim, 0.003, 0.08)
    tone(next, t, light ? 1780 : heavy ? 1260 : 1520, 'triangle', (0.06 + 0.08 * punch) * trim, 0.0014, 0.032)
    burst(next, t, (0.1 + 0.08 * punch) * trim, 0.018, light ? 2040 : 1620, 2.1, 'bandpass', undefined, 0.0018)
    burst(next, t, 0.08 * p * trim, 0.034, heavy ? 108 : 150, 0.72, 'lowpass', undefined, 0.002)
    weightTimbre(next, t, weight, punch * trim)
    materialContact(next, t, p, q, weight, false, splinter)
    if (vacuum) vacuumPocket(next)
  }

  function pinHit(next: Bus, t: number, id = 1) {
    const n = ((id - 1) % 10) + 1
    const body = 380 + n * 28
    const click = 1680 + n * 110
    tone(next, t, body, 'triangle', 0.15, 0.0011, 0.028)
    tone(next, t, click * 1.18, 'sine', 0.028, 0.001, 0.012)
    burst(next, t, 0.24, 0.014, click, 3.6, 'bandpass', undefined, 0.0013)
  }

  function pinHitTense(next: Bus, t: number, id: number, count: number) {
    const n = ((id - 1) % 10) + 1
    const lift = count >= 10 ? 1.28 : count >= 9 ? 1.14 : 1.04
    const body = (420 + n * 26) * lift
    const ring = (1680 + n * 70) * lift
    const crack = (2360 + n * 90) * lift
    tone(next, t, body, 'triangle', 0.17, 0.0011, 0.036)
    tone(next, t, ring, 'sine', 0.07 + (count - 8) * 0.015, 0.001, 0.042)
    burst(next, t, 0.28, 0.013, crack, 3.8, 'bandpass', undefined, 0.0012)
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
      burst(next, t, 0.24, 0.14, 2400, 1.55, 'bandpass', 720, 0.0016)
      tone(next, t + 0.028, 92, 'sine', 0.28, 0.0018, 0.055)
      burst(next, t + 0.034, 0.16, 0.032, 280, 1.05, 'lowpass', undefined, 0.0016)
      burst(next, t, 0.07, 0.16, 1280, 0.85, 'bandpass', undefined, 0.002)
      if (!muted && !silenced) {
        const now = next.ctx.currentTime
        next.crowd.gain.cancelScheduledValues(now)
        next.crowd.gain.setTargetAtTime(0.16, now, 0.04)
        next.crowd.gain.setTargetAtTime(STADIUM, now + 0.32, 0.18)
      }
    } else {
      burst(next, t, 0.2, 0.22, 520, 0.95, 'bandpass', 200, 0.002)
      burst(next, t, 0.13, 0.18, 180, 0.72, 'lowpass', undefined, 0.0022)
      tone(next, t + 0.04, 68, 'sine', 0.18, 0.003, 0.09)
      tone(next, t + 0.055, 110, 'triangle', 0.06, 0.0024, 0.06)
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
    burst(next, t, 0.16, 0.14, 3400, 0.72, 'bandpass', 620, 0.0018)
    burst(next, t + 0.01, 0.06, 0.1, 980, 0.7, 'lowpass', undefined, 0.002)
    tone(next, t + 0.012, 188, 'sine', 0.04, 0.008, 0.07)
    burst(next, t, 0.05, 0.028, 4200, 2.4, 'bandpass', undefined, 0.0014)
  }

  function bailCue(next: Bus, t: number) {
    burst(next, t, 0.08, 0.05, 420, 0.9, 'lowpass')
    tone(next, t, 96, 'sine', 0.07, 0.003, 0.05)
    burst(next, t + 0.04, 0.055, 0.16, 780, 0.42, 'bandpass', 280)
    burst(next, t + 0.07, 0.03, 0.12, 1400, 0.5)
  }

  function smashVacuum(next: Bus) {
    if (muted || silenced || paused) return
    const now = next.ctx.currentTime
    next.crowd.gain.cancelScheduledValues(now)
    next.crowd.gain.setValueAtTime(Math.max(VACUUM, next.crowd.gain.value), now)
    next.crowd.gain.setTargetAtTime(VACUUM, now, 0.005)
    next.crowd.gain.setValueAtTime(VACUUM, now + 0.11)
    next.crowd.gain.setTargetAtTime(0.28, now + 0.112, 0.012)
    next.crowd.gain.setTargetAtTime(STADIUM, now + 0.42, 0.16)
    burst(next, now + 0.114, 0.11, 0.22, 820, 0.42, 'bandpass', undefined, 0.006)
    burst(next, now + 0.128, 0.08, 0.24, 1240, 0.46, 'bandpass', undefined, 0.007)
    burst(next, now + 0.12, 0.05, 0.26, 460, 0.4, 'lowpass', undefined, 0.008)
  }

  function smashPing(next: Bus, t: number) {
    burst(next, t, 0.22, 0.01, 5600, 4.6, 'bandpass', undefined, 0.002)
    burst(next, t, 0.12, 0.008, 7200, 3.8, 'highpass', undefined, 0.002)
    tone(next, t, 6840, 'sine', 0.055, 0.002, 0.009)
    tone(next, t, 9120, 'triangle', 0.022, 0.002, 0.007)
    bellPartial(next, t, 1760, 0.09, 1.15)
    bellPartial(next, t, 2637, 0.062, 1.15)
    bellPartial(next, t, 3520, 0.048, 1.12)
    bellPartial(next, t, 5274, 0.028, 1.05)
    tone(next, t, 1760, 'triangle', 0.028, 0.002, 0.42)
    sweepTone(next, t, 115, 42, 'sine', 0.26, 0.003, 0.28)
    sweepTone(next, t, 78, 36, 'sine', 0.12, 0.004, 0.32)
    burst(next, t, 0.08, 0.05, 90, 0.7, 'lowpass', undefined, 0.002)
    smashVacuum(next)
  }

  function lightShatter(next: Bus, t: number) {
    // Transformer blow + high-voltage electrical arc pop + cascading halide glass shatter
    sweepTone(next, t, 96, 32, 'sine', 0.28, 0.002, 0.24)
    sweepTone(next, t, 120, 48, 'sawtooth', 0.09, 0.003, 0.32)
    burst(next, t, 0.24, 0.085, 3400, 1.15, 'bandpass', 1400, 0.0018)
    burst(next, t + 0.014, 0.18, 0.14, 5200, 0.9, 'highpass', undefined, 0.002)
    // Cascading crystalline bulb shatters & electric spark crackles
    const shards = [
      [0.01, 4180], [0.042, 3120], [0.08, 5240], [0.125, 2760],
      [0.17, 4680], [0.23, 3540], [0.31, 4920], [0.41, 2940],
    ] as const
    for (let i = 0; i < shards.length; i++) {
      const [dt, freq] = shards[i]
      const at = t + dt
      tone(next, at, freq, 'triangle', 0.055 * (1 - i * 0.07), 0.0015, 0.055)
      tone(next, at + 0.005, freq * 1.41, 'sine', 0.032 * (1 - i * 0.07), 0.0015, 0.04)
      if (i % 2 === 0) burst(next, at + 0.01, 0.085, 0.032, 3600 + i * 320, 3.2, 'bandpass', undefined, 0.0012)
    }
    // Brief crowd shock dip into stunned roar
    if (!muted && !silenced && !paused) {
      const now = next.ctx.currentTime
      next.crowd.gain.cancelScheduledValues(now)
      next.crowd.gain.setTargetAtTime(0.008, now, 0.012)
      next.crowd.gain.setTargetAtTime(0.24, now + 0.16, 0.04)
      next.crowd.gain.setTargetAtTime(STADIUM, now + 0.72, 0.24)
    }
  }

  function fireworks(next: Bus, t: number) {
    const pops = [0.06, 0.13, 0.19, 0.27, 0.34, 0.43, 0.51]
    for (let i = 0; i < pops.length; i++) {
      const at = t + pops[i]!
      const freq = 2400 + (i % 4) * 420
      burst(next, at, 0.038 + (i % 3) * 0.008, 0.028, freq, 2.6, 'bandpass', undefined, 0.0014)
      tone(next, at, freq * 1.15, 'sine', 0.016, 0.001, 0.018)
      if (i % 2 === 0) burst(next, at + 0.012, 0.022, 0.04, 1800, 1.4, 'highpass', undefined, 0.0016)
    }
  }

  function fielderKO(next: Bus, t: number) {
    burst(next, t, 0.26, 0.045, 220, 0.85, 'lowpass', undefined, 0.0018)
    burst(next, t, 0.16, 0.028, 980, 1.6, 'bandpass', undefined, 0.0015)
    tone(next, t, 86, 'sine', 0.3, 0.002, 0.09)
    tone(next, t, 148, 'triangle', 0.1, 0.0016, 0.05)
    sweepTone(next, t + 0.012, 420, 168, 'triangle', 0.16, 0.002, 0.16)
    tone(next, t + 0.018, 640, 'sine', 0.05, 0.002, 0.08)
    burst(next, t + 0.02, 0.07, 0.09, 540, 1.1, 'bandpass', 220, 0.002)
    if (muted || silenced || paused) return
    const now = next.ctx.currentTime
    next.crowd.gain.cancelScheduledValues(now)
    next.crowd.gain.setValueAtTime(Math.max(0.006, next.crowd.gain.value), now)
    next.crowd.gain.setTargetAtTime(0.006, now, 0.008)
    next.crowd.gain.setValueAtTime(0.006, now + 0.18)
    next.crowd.gain.setTargetAtTime(0.07, now + 0.19, 0.05)
    next.crowd.gain.setTargetAtTime(STADIUM, now + 0.55, 0.18)
    burst(next, now + 0.02, 0.07, 0.08, 1100, 0.7, 'bandpass', undefined, 0.004)
    burst(next, now + 0.2, 0.045, 0.16, 380, 0.5, 'lowpass', undefined, 0.008)
    burst(next, now + 0.24, 0.035, 0.18, 720, 0.48, 'bandpass', undefined, 0.01)
  }

  function corpseBounce(next: Bus, t: number) {
    sweepTone(next, t, 145, 58, 'sine', 0.28, 0.003, 0.16)
    sweepTone(next, t + 0.07, 112, 52, 'sine', 0.14, 0.004, 0.12)
    tone(next, t, 78, 'triangle', 0.08, 0.003, 0.08)
    burst(next, t, 0.18, 0.055, 160, 0.7, 'lowpass', undefined, 0.0024)
    burst(next, t + 0.068, 0.09, 0.04, 140, 0.65, 'lowpass', undefined, 0.0026)
    burst(next, t + 0.01, 0.05, 0.07, 1680, 0.7, 'bandpass', 620, 0.003)
    burst(next, t + 0.04, 0.03, 0.09, 920, 0.55, 'bandpass', 340, 0.004)
  }

  function mapleTick(next: Bus, t: number, freq: number, peak: number) {
    rollDuck = 8
    tone(next, t, freq, 'triangle', peak, 0.0012, 0.028)
    tone(next, t, freq * 2.02, 'sine', peak * 0.34, 0.001, 0.018)
    burst(next, t, peak * 0.85, 0.016, freq * 1.6, 3.2)
  }

  function swingWhoosh(next: Bus, t: number, power = 0.7) {
    const p = Math.min(1, Math.max(0.2, power))
    const peak = 0.07 + p * 0.16
    const freq = 620 + p * 780
    const decay = 0.045 + p * 0.07
    burst(next, t, peak, decay, freq, 0.55, 'bandpass', Math.max(180, freq * (0.42 - p * 0.12)))
    if (p >= 0.9) burst(next, t + 0.008, 0.08, 0.05, 2400, 0.7)
  }

  function powerLockSound(next: Bus, t: number, power = 0.7) {
    const p = Math.min(1, Math.max(0, power))
    if (p >= 0.96) {
      tone(next, t, 168, 'triangle', 0.16, 0.0012, 0.05)
      burst(next, t, 0.2, 0.022, 980, 2.6)
      tone(next, t + 0.012, 186, 'sine', 0.1, 0.002, 0.08)
      tone(next, t + 0.028, 1318.5, 'sine', 0.09, 0.003, 0.14)
      tone(next, t + 0.04, 1975.5, 'triangle', 0.07, 0.003, 0.16)
      tone(next, t + 0.04, 2637, 'sine', 0.03, 0.002, 0.1)
      return
    }
    if (p >= 0.75) {
      burst(next, t, 0.14, 0.02, 860, 2.8)
      tone(next, t, 214, 'triangle', 0.11, 0.0014, 0.038)
      tone(next, t + 0.012, 523.25, 'sine', 0.055, 0.003, 0.08)
      tone(next, t + 0.012, 784, 'triangle', 0.038, 0.003, 0.09)
      return
    }
    burst(next, t, 0.07, 0.016, 540, 1.6, 'lowpass')
    tone(next, t, 156, 'triangle', 0.055, 0.002, 0.024)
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
    const thin = bright * (1 - 0.55 * tensionNow)
    const chord = [1, 5 / 4, 3 / 2, 2]
    for (let i = 0; i < chord.length; i++) {
      const f = root * chord[i]!
      const peak = (i === 0 ? 0.11 : 0.07) * thin
      tone(next, t, f, 'sine', peak, 0.012, 0.34)
      tone(next, t + 0.008, f * 2, 'triangle', peak * 0.38, 0.01, 0.22)
    }
    tone(next, t, root / 2, 'sine', 0.08 * thin, 0.016, 0.3)
  }

  function cheer(next: Bus, t: number, peak: number, decay: number) {
    burst(next, t, peak, decay, 780, 0.55)
    burst(next, t + 0.03, peak * 0.7, decay * 0.85, 1180, 0.6)
    if (!bus || muted || silenced) return
    const now = next.ctx.currentTime
    if (now - lastCrowdAt < 0.22 && peak < 0.15) return
    lastCrowdAt = now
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
      burst(next, t, 0.08, 0.04, 360, 1.05, 'lowpass')
      tone(next, t, 148, 'sine', 0.07, 0.003, 0.045)
      cheer(next, t, 0.07, 0.22)
    } else {
      tone(next, t, 196, 'triangle', 0.1, 0.005, 0.08)
      tone(next, t + 0.1, 147, 'sine', 0.11, 0.006, 0.1)
      burst(next, t, 0.08, 0.05, 1680, 2.1)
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
    stands?.reset()
    lastBoundsAt = -1
    lastCrowdAt = -1
    arrowTick = 0
    powerLatched = false
    rollDuck = 0
    lastStepTick = -1
    lastRunner = null
    stepTravel = 0
    raceSwell = false
    tellStartSpeed = 0
    tellStartX = 0
    stallQuiet = false
    lastHeartTick = -999
    lastFootTick = -999
    fatalNoted = false
    pendingContact = null
    pitchPlan = null
  }

  function popupBat(next: Bus, t: number, power = 0.7, weight: BallWeight = ballWeight) {
    const p = Math.min(1, Math.max(0.18, power))
    const heavy = weight === 16
    const light = weight === 8
    tone(next, t, light ? 1040 : heavy ? 760 : 920, 'triangle', 0.11 + 0.05 * p, 0.0014, 0.045)
    tone(next, t, light ? 2080 : heavy ? 1480 : 1840, 'sine', 0.05 + 0.03 * p, 0.001, 0.022)
    burst(next, t, 0.09 + 0.04 * p, 0.028, light ? 1680 : 1420, 2.6, 'bandpass', undefined, 0.0014)
    burst(next, t + 0.012, 0.05, 0.05, 640, 1.1, 'bandpass')
  }

  function playPending(popup: boolean) {
    if (!pendingContact) return
    const held = pendingContact
    pendingContact = null
    const next = ready()
    if (!next) return
    const t = next.ctx.currentTime
    if (popup) {
      popupBat(next, t, held.power, held.weight)
      return
    }
    if (held.cleanExit) smashPing(next, t)
    else contact(next, t, held.power, held.quality, held.weight)
  }

  function markResult() {
    pitching = false
    returning = false
    applyRoll(0, false)
    cutRaceTension()
    hushBeds()
  }

  function track(e: GameEvent) {
    if (e.kind === 'pitch') {
      silenced = false
      resetPitch()
      return
    }
    if (e.kind === 'powerLock') powerLatched = true
    if (e.kind === 'contact' || e.kind === 'foul' || e.kind === 'popup' || e.kind === 'catch') {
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
      e.kind === 'miss' || e.kind === 'homer' || e.kind === 'clear' || e.kind === 'safe' || e.kind === 'out' ||
      e.kind === 'dodge' || e.kind === 'pitcherHit'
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
      if (lastFrame?.plan) pitchPlan = lastFrame.plan
      const light = ballWeight === 8
      const heavy = ballWeight === 16
      burst(next, t, heavy ? 0.16 : 0.11, heavy ? 0.2 : 0.14, heavy ? 150 : light ? 280 : 220, 0.6, 'lowpass')
      tone(next, t, heavy ? 58 : light ? 124 : 84, 'sine', heavy ? 0.17 : 0.1, 0.003, heavy ? 0.13 : 0.07)
      if (light) burst(next, t, 0.055, 0.035, 1900, 1.7)
      if (heavy) tone(next, t, 42, 'sine', 0.12, 0.004, 0.16)
      return
    }
    if (e.kind === 'death') pendingContact = null
    if (silenced && e.kind !== 'death') return
    if (e.kind !== 'contact' && e.kind !== 'popup') playPending(false)

    switch (e.kind) {
      case 'swing':
        swingWhoosh(next, t, e.power ?? 0.7)
        break
      case 'powerLock':
        powerLatched = true
        powerLockSound(next, t, e.power ?? 0.7)
        break
      case 'fanHit':
        stands ??= createStandSound(next.ctx,next.sfx)
        stands.hit(e,ballWeight)
        break
      case 'lightHit':
        lightShatter(next, t)
        break
      case 'contact':
        contacted = true
        pitching = false
        applyRoll(0, false)
        pendingContact = {
          power,
          quality,
          weight: asWeight(e.weight) ?? ballWeight,
          cleanExit: !!e.cleanExit,
        }
        break
      case 'fielderHit':
        fielderKO(next, t)
        break
      case 'corpseHit':
        corpseBounce(next, t)
        break
      case 'dodge':
        pitching = false
        applyRoll(0, false)
        hushBeds()
        dodgeCue(next, t, e.quality ?? 0)
        break
      case 'popup':
        contacted = true
        pitching = false
        applyRoll(0, false)
        hushBeds()
        if (pendingContact) playPending(true)
        else popupBat(next, t, power, asWeight(e.weight) ?? ballWeight)
        popupCue(next, t)
        break
      case 'catch':
        contacted = true
        pitching = false
        applyRoll(0, false)
        hushBeds()
        catchCue(next, t)
        break
      case 'pitcherHit': {
        pitching = false
        applyRoll(0, false)
        hushBeds()
        pitcherThud(next, t)
        const fatal = !!lastFrame?.pitcherDown?.fatal
        if (fatal) noteFatal(next, t)
        break
      }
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
        burst(next, t, 0.26, 0.14, 420, 0.75, 'lowpass')
        tone(next, t, 72, 'sine', 0.22, 0.003, 0.12)
        burst(next, t + 0.02, 0.14, 0.1, 1600, 1.05)
        break
      case 'pickup':
        returning = false
        applyRoll(0, false)
        tension(next)
        burst(next, t, 0.16, 0.045, 420, 1.2, 'lowpass')
        tone(next, t, 156, 'triangle', 0.11, 0.002, 0.04)
        burst(next, t + 0.018, 0.07, 0.045, 980, 1.5)
        break
      case 'return':
        returning = true
        pitching = false
        applyRoll(14, true)
        tension(next)
        whoosh(next, t, 0.18, 520)
        burst(next, t, 0.14, 0.12, 180, 0.65, 'lowpass')
        tone(next, t, 74, 'sine', 0.12, 0.004, 0.09)
        break
      case 'arrival':
        tone(next, t, 148, 'triangle', 0.13, 0.002, 0.05)
        burst(next, t, 0.12, 0.045, 340, 1.0, 'lowpass')
        tone(next, t + 0.018, 92, 'sine', 0.08, 0.003, 0.05)
        break
      case 'bounds':
        if (lastBoundsAt >= 0 && t - lastBoundsAt < 0.08) break
        lastBoundsAt = t
        burst(next, t, 0.15, 0.065, 520, 1.35)
        tone(next, t, 196, 'triangle', 0.075, 0.003, 0.045)
        burst(next, t + 0.012, 0.05, 0.05, 180, 0.6, 'lowpass')
        break
      case 'whiff':
        pitching = false
        applyRoll(0, false)
        whoosh(next, t, 0.16, 1320)
        burst(next, t, 0.07, 0.05, 2500, 0.65)
        tone(next, t + 0.018, 760, 'triangle', 0.032, 0.002, 0.028)
        break
      case 'taken':
        pitching = false
        applyRoll(0, false)
        burst(next, t, 0.14, 0.042, 270, 1.15, 'lowpass')
        tone(next, t, 112, 'sine', 0.13, 0.003, 0.05)
        burst(next, t + 0.012, 0.08, 0.028, 640, 1.45)
        break
      case 'foul':
        contacted = true
        pitching = false
        applyRoll(0, false)
        contact(next, t, Math.min(power, 0.55), Math.min(quality, 0.45), asWeight(e.weight) ?? ballWeight)
        burst(next, t + 0.04, 0.1, 0.06, 700, 1.1)
        burst(next, t + 0.05, 0.1, 0.13, 920, 0.52, 'bandpass', 260)
        break
      case 'miss':
        markResult()
        burst(next, t, 0.1, 0.08, 300, 0.7, 'lowpass')
        tone(next, t, 96, 'sine', 0.08, 0.004, 0.06)
        burst(next, t + 0.07, 0.055, 0.055, 230, 0.58, 'lowpass')
        break
      case 'death':
        hushRoll()
        tone(next, t, 78, 'sine', 0.42, 0.004, 0.12)
        burst(next, t, 0.16, 0.06, 240, 0.9, 'lowpass')
        tone(next, t + 0.08, 920, 'triangle', 0.05, 0.002, 0.03)
        tone(next, t + 0.13, 110, 'sine', 0.055, 0.018, 0.14)
        tone(next, t + 0.13, 220, 'triangle', 0.018, 0.016, 0.1)
        silenced = true
        cutRaceTension()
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
        whoosh(next, t, 0.13, 860)
        burst(next, t, 0.09, 0.07, 1500, 0.58)
        organ(next, t + 0.04, 220, 1.08)
        organ(next, t + 0.22, 277.2, 0.86)
        roar(next, t + 0.02)
        if (e.cleanExit) fireworks(next, t + 0.08)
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

  function approachCadence(frame: Frame, prevZ: number | null, beforeTick: number) {
    if (paused || muted || silenced || contacted) return
    if (frame.play) return
    if (!pitching || returning) return
    const locked = powerLatched || frame.powerLocked != null
    const next = ready()
    if (!next) return
    const t = next.ctx.currentTime
    const arrow = frame.arrowTick
    const plate = frame.contactTick
    if (arrow != null && Number.isFinite(arrow)) {
      if (arrowTick < 1 && beforeTick < arrow && frame.tick >= arrow) {
        arrowTick = 1
        mapleTick(next, t, 640, 0.072)
      }
      const late = plate != null && Number.isFinite(plate) ? Math.max(arrow + 8, plate - 12) : arrow + 28
      if (arrowTick < 2 && beforeTick < late && frame.tick >= late) {
        arrowTick = 2
        mapleTick(next, t, 860, 0.064)
      }
      return
    }
    if (locked || prevZ == null) return
    const z = frame.ball.z
    if (arrowTick < 1 && prevZ < -9.8 && z >= -9.8) {
      arrowTick = 1
      mapleTick(next, t, 640, 0.042)
    }
    if (arrowTick < 2 && prevZ < -7.4 && z >= -7.4) {
      arrowTick = 2
      mapleTick(next, t, 860, 0.05)
    }
  }

  function clamp01(n: number) {
    return Math.min(1, Math.max(0, n))
  }

  function driveTell(frame: Frame) {
    if (!bus || !beds) return
    if (frame.plan) pitchPlan = frame.plan
    const t = bus.ctx.currentTime
    if (!pitching || contacted || frame.play || muted || paused || silenced || !pitchPlan) {
      hushBeds()
      if (!muted && !paused && !silenced) driveRage(frame)
      return
    }
    const contact = frame.contactTick ?? 180
    const byTick = contact > 0 ? frame.tick / contact : 0
    const byZ = 1 + frame.ball.z / 14
    const u = clamp01(Number.isFinite(byTick) ? byTick : byZ)
    const speed = planar(frame)
    if (tellStartSpeed <= 0 && speed > 0.4) tellStartSpeed = speed
    if (frame.tick <= 2) tellStartX = frame.ball.x
    const light = ballWeight === 8
    const heavy = ballWeight === 16
    const level = pitchPlan.level
    const base = (light ? 248 : heavy ? 118 : 176) * (1 - level * 0.025)
    const loud = (light ? 0.03 : heavy ? 0.064 : 0.046) * (1 + level * 0.07)
    const urgent = 1 + level * 0.12
    let freq = base
    let gain = loud
    let hiss = 0.0001
    let pan = 0
    const stuff = pitchPlan.stuff
    if (stuff === 'fastball') {
      freq = base * (1 + 0.72 * u * urgent)
      gain = loud * (0.82 + 0.28 * u)
    } else if (stuff === 'changeup') {
      const sag = tellStartSpeed > 0 ? Math.max(0, 1 - speed / Math.max(0.4, tellStartSpeed)) : Math.max(0, u - 0.28) * 0.8
      freq = base * (1 + 0.72 * Math.min(u, 0.22) * urgent) * (1 - 0.78 * sag)
      gain = loud * (0.96 - 0.38 * sag)
    } else if (stuff === 'curve') {
      freq = base * (0.9 + 0.2 * u)
      pan = Math.max(-1, Math.min(1, frame.ball.x / 1.15))
      gain = loud * 0.96
    } else if (stuff === 'slider') {
      freq = base * 1.04
      gain = u < 0.58 ? loud * 0.16 : loud * 0.32
      const late = Math.max(0, (u - 0.58) / 0.42)
      const broken = Math.abs(frame.ball.x - (pitchPlan.aimX ?? tellStartX))
      const span = Math.max(0.08, Math.abs(pitchPlan.breakX) || 0.22)
      // It whines as it bites. The hiss means something else now.
      const bite = late * (0.6 + 0.4 * Math.min(1, broken / span))
      freq = base * (1.04 + 0.85 * bite)
      gain += loud * 0.62 * bite
    } else if (stuff === 'spinner') {
      // A top winding up: low while it slips, then climbing as it bites.
      const grip = Math.max(0, Math.min(1.5, tellStartSpeed > 0 ? speed / tellStartSpeed - 1 : u))
      freq = base * (0.7 + 0.62 * grip)
      gain = loud * (0.5 + 0.36 * grip)
    } else if (stuff === 'knuckle') {
      // No spin, no note. Only the seams catching the air now and then.
      const catching = Math.sin(frame.tick * 0.31)
      freq = base * (0.86 + 0.07 * catching)
      gain = loud * (0.34 + 0.16 * catching)
    } else {
      freq = base * (0.72 + 0.5 * Math.min(1, speed / 12))
      const slowed = tellStartSpeed > 0 && speed < tellStartSpeed * 0.55
      stallQuiet = speed < 3.2 || slowed
      gain = stallQuiet ? 0.0001 : loud * (0.7 + 0.3 * Math.min(1, speed / 12))
    }
    // The one hiss in the game: this ball can leave the yard. The gold diamond on it says the same with the sound off.
    if (hittable(frame)) hiss = (0.03 + 0.03 * u) * (0.8 + 0.2 * Math.sin(frame.tick * 0.9))
    beds.tellOsc.type = stuff === 'fastball' || stuff === 'changeup' ? 'triangle' : 'sine'
    beds.tellOsc.frequency.setValueAtTime(Math.max(40, freq), t)
    beds.tellFilter.frequency.setValueAtTime(Math.max(70, freq * 1.35), t)
    beds.tellFilter.Q.setValueAtTime(stuff === 'fastball' ? 9.5 : 7.2, t)
    beds.tell.gain.setTargetAtTime(gain * (stuff === 'fastball' ? 1.18 : 1), t, 0.028)
    beds.hiss.gain.setTargetAtTime(Math.max(0.0001, hiss), t, 0.02)
    if (beds.tellPan) beds.tellPan.pan.setTargetAtTime(pan, t, 0.045)
    driveRage(frame)
    if (stallQuiet) applyRoll(0, false)
  }

  function driveRage(frame: Frame) {
    if (!bus || !beds || muted || paused || silenced) return
    const t = bus.ctx.currentTime
    const windup = pitching && !contacted && !frame.play
    const growl = windup ? rageNow * 0.034 : 0
    beds.growl.gain.setTargetAtTime(growl, t, 0.08)
    beds.growlOsc.frequency.setValueAtTime(42 + rageNow * 8, t)
  }

  function driveStakes(next: Bus, frame: Frame) {
    if (muted || paused || silenced || frame.play) return
    const step = Math.max(1, frame.tick - Math.max(0, prevTick))
    const ease = Math.min(1, step / 28)
    tensionNow += (tensionTarget - tensionNow) * ease
    rageNow += (rageTarget - rageNow) * ease
    if (tensionNow < 0.04) return
    if (frame.tick - lastHeartTick >= Math.round(78 - tensionNow * 18)) {
      lastHeartTick = frame.tick
      const t = next.ctx.currentTime
      const peak = 0.028 + tensionNow * 0.05
      tone(next, t, 46, 'sine', peak, 0.012, 0.09)
      tone(next, t + 0.11, 42, 'sine', peak * 0.62, 0.01, 0.08)
    }
    if (frame.tick - lastFootTick >= Math.round(22 - tensionNow * 6)) {
      lastFootTick = frame.tick
      const t = next.ctx.currentTime
      const grit = 0.012 + tensionNow * 0.028
      burst(next, t, grit, 0.04, 190, 0.7, 'lowpass')
      burst(next, t + 0.05, grit * 0.7, 0.034, 240, 0.65, 'lowpass')
    }
  }

  function dodgeCue(next: Bus, t: number, quality: number) {
    const brave = quality >= 1
    burst(next, t, brave ? 0.16 : 0.1, brave ? 0.11 : 0.08, brave ? 2800 : 1800, 0.62, 'bandpass', brave ? 520 : 700, 0.0016)
    tone(next, t, brave ? 420 : 280, 'sine', brave ? 0.05 : 0.03, 0.004, 0.07)
    if (!brave) return
    stands ??= createStandSound(next.ctx, next.sfx)
    stands.gasp(t + 0.04, 0.2, -0.1)
    stands.clap(t + 0.28, 0.26, 0.16)
  }

  function popupCue(next: Bus, t: number) {
    burst(next, t, 0.14, 0.05, 620, 1.4, 'bandpass', undefined, 0.0018)
    tone(next, t, 188, 'triangle', 0.09, 0.002, 0.07)
    tone(next, t, 96, 'sine', 0.07, 0.003, 0.09)
    sweepTone(next, t + 0.04, 1480, 420, 'sine', 0.055, 0.02, 0.28)
  }

  function catchCue(next: Bus, t: number) {
    burst(next, t, 0.16, 0.045, 780, 1.15, 'bandpass', undefined, 0.0016)
    burst(next, t + 0.008, 0.08, 0.06, 240, 0.7, 'lowpass')
    tone(next, t, 132, 'triangle', 0.07, 0.002, 0.05)
    sweepTone(next, t + 0.05, 280, 160, 'sine', 0.028, 0.03, 0.16)
  }

  function pitcherThud(next: Bus, t: number) {
    burst(next, t, 0.22, 0.06, 180, 0.8, 'lowpass', undefined, 0.0018)
    tone(next, t, 64, 'sine', 0.28, 0.002, 0.11)
    tone(next, t, 108, 'triangle', 0.08, 0.002, 0.06)
  }

  function parkSilence(next: Bus, t: number) {
    hushRoll()
    hushBeds()
    silenced = true
    cutRaceTension()
    applyCrowd()
    applyRoll(0, false)
    next.sfx.gain.cancelScheduledValues(t)
    next.sfx.gain.setTargetAtTime(0.0001, t + 0.22, 0.03)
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
      hushBeds()
      deathTimer = 0
    }, 340)
  }

  function noteFatal(next: Bus, t: number) {
    if (fatalNoted) return
    fatalNoted = true
    parkSilence(next, t)
    if (muted || paused) return
    const coughAt = t + 0.56
    next.sfx.gain.cancelScheduledValues(coughAt)
    next.sfx.gain.setValueAtTime(1, coughAt)
    coughCue(next, coughAt)
    next.sfx.gain.setTargetAtTime(0.0001, coughAt + 0.14, 0.03)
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
      hushBeds()
      deathTimer = 0
    }, 820)
  }

  function coughCue(next: Bus, t: number) {
    burst(next, t, 0.07, 0.08, 640, 0.7, 'bandpass', undefined, 0.006)
    burst(next, t + 0.03, 0.04, 0.07, 280, 0.55, 'lowpass', undefined, 0.008)
  }

  function paClick(next: Bus, t: number) {
    burst(next, t, 0.045, 0.018, 1800, 1.6, 'bandpass', undefined, 0.0014)
    tone(next, t, 880, 'sine', 0.018, 0.002, 0.03)
  }

  function dryOrgan(next: Bus, t: number, notes: number[], step: number, bright: number) {
    const thin = bright * (1 - 0.55 * tensionNow)
    for (let i = 0; i < notes.length; i++) {
      const f = notes[i]!
      const at = t + i * step
      tone(next, at, f, 'sine', 0.07 * thin, 0.01, 0.16)
      tone(next, at + 0.006, f * 2, 'triangle', 0.022 * thin, 0.008, 0.1)
    }
  }

  function setStakes(stakes: Stakes) {
    tensionTarget = clamp01(stakes.tension)
    rageTarget = clamp01(stakes.rage)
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

  function standingOn(frame: Frame) {
    if (!frame.base) return 10
    let n = 0
    for (const pin of frame.pins) {
      if (pin.base === frame.base && !pin.down) n++
    }
    return n
  }

  function dirtStep(next: Bus, t: number, urgency: number) {
    const grit = 0.028 + 0.018 * urgency
    burst(next, t, grit, 0.034, 210 + urgency * 40, 0.72, 'lowpass')
    burst(next, t + 0.006, grit * 0.72, 0.022, 980 + urgency * 180, 1.15)
    tone(next, t, 68 + urgency * 8, 'sine', 0.022 + 0.012 * urgency, 0.002, 0.028)
  }

  function closeRaceBed(next: Bus, frame: Frame) {
    const left = frame.arrivalTick != null ? frame.arrivalTick - frame.tick : Infinity
    const live = returning && !frame.play && !!frame.base && frame.arrivalTick != null
      && left <= RACE_TICKS && left >= 0 && standingOn(frame) <= 3
      && !paused && !muted && !silenced
    if (!live) {
      if (raceSwell) cutRaceTension()
      lastRunner = {x: frame.runner.x, y: frame.runner.y, z: frame.runner.z}
      return
    }
    const urgency = Math.min(1, Math.max(0, 1 - left / RACE_TICKS))
    const t = next.ctx.currentTime
    raceSwell = true
    next.crowd.gain.setTargetAtTime(STADIUM + 0.018 + urgency * 0.1, t, 0.08)
    if (lastRunner) {
      stepTravel += Math.hypot(frame.runner.x - lastRunner.x, frame.runner.z - lastRunner.z)
    }
    lastRunner = {x: frame.runner.x, y: frame.runner.y, z: frame.runner.z}
    const stride = left <= 48 ? 0.7 : 0.86
    const due = lastStepTick < 0 || frame.tick - lastStepTick >= STEP_GAP
    if (!due) return
    if (lastStepTick >= 0 && stepTravel < stride && frame.tick - lastStepTick < 20) return
    dirtStep(next, t, urgency)
    lastStepTick = frame.tick
    stepTravel = 0
  }

  function sync(frame: Frame) {
    const next = bus
    if (!next) return
    playPending(!!frame.popup)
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
    const prevZ = lastBall ? lastBall.z : null
    const beforeTick = lastTick
    lastBall = {x: frame.ball.x, y: frame.ball.y, z: frame.ball.z}
    lastTick = frame.tick
    prevTick = beforeTick
    lastFrame = frame
    if (frame.plan) pitchPlan = frame.plan
    if (frame.powerLocked != null) powerLatched = true
    approachCadence(frame, prevZ, beforeTick)
    if (rollDuck > 0) rollDuck--

    if (frame.pitcherDown?.fatal) noteFatal(next, next.ctx.currentTime)

    if (muted || silenced || paused || frame.play) {
      applyRoll(0, false)
      cutRaceTension()
      hushBeds()
      if (frame.play) {
        pitching = false
        returning = false
      }
      return
    }

    warnInside(next, frame)
    closeRaceBed(next, frame)
    driveStakes(next, frame)
    driveTell(frame)

    const airborne = frame.ball.y > AIRBORNE
    const rolling = !airborne && (pitching || returning) && speed > 0.6 && !stallQuiet
    applyRoll(speed, rolling)
  }

  // The offline build inlines the clip. Decode on demand and seek past
  // decode time so the TV and the consonant in "strike" stay together.
  function broadcast(next: Bus, dataUrl: string) {
    const {ctx, sfx} = next
    const start = ctx.currentTime
    let stopped = false
    let source: AudioBufferSourceNode | undefined
    const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',')+1)), c => c.charCodeAt(0))
    void ctx.decodeAudioData(bytes.buffer).then(buffer => {
      const offset = ctx.currentTime-start
      if (stopped || bus !== next || offset >= buffer.duration) return
      source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(sfx)
      source.start(0, offset)
    }).catch(() => { /* Unsupported decoder. Captions still carry the line. */ })
    return () => {
      stopped = true
      source?.stop()
      source?.disconnect()
    }
  }

  function dispose() {
    stands?.reset()
    stands=undefined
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
      beds?.tellOsc.stop()
      beds?.hissSrc.stop()
      beds?.growlOsc.stop()
    } catch {
      /* already stopped */
    }
    beds = null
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
    voiceEnds.length = 0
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
    lastBoundsAt = -1
    lastCrowdAt = -1
    arrowTick = 0
    powerLatched = false
    rollDuck = 0
    lastStepTick = -1
    lastRunner = null
    stepTravel = 0
    raceSwell = false
    pitchPlan = null
    lastFrame = null
    prevTick = -1
    tellStartSpeed = 0
    tensionTarget = 0
    rageTarget = 0
    tensionNow = 0
    rageNow = 0
    stallQuiet = false
    pendingContact = null
  }

  function fanfare(kind: 'turkey' | 'record' | 'highlight' | 'shift' | 'drag' | 'swipe' | 'bail' | 'smashPing' | 'bang' | 'raid' | 'flight' | 'sidechange' | 'pitchingchange' | 'walkoff' | 'gamewon' | 'gamelost' | 'extras' | Foley) {
    const next = ready()
    if (!next || silenced) return
    const t = next.ctx.currentTime
    if (kind === 'raid' || kind === 'flight') return tracks ? broadcast(next, tracks[kind]) : undefined
    if (kind === 'turkey') charge(next, t)
    else if (kind === 'record') chime(next, t)
    else if (kind === 'highlight') bumper(next, t)
    else if (kind === 'drag') dragMarch(next, t)
    else if (kind === 'swipe') swipeSwoosh(next, t)
    else if (kind === 'bail') bailCue(next, t)
    else if (kind === 'smashPing') smashPing(next, t)
    else if (kind === 'bang') {
      sweepTone(next, t, 145, 58, 'triangle', 0.22, 0.002, 0.09)
      burst(next, t, 0.14, 0.045, 1650, 1.3, 'bandpass', 620, 0.0015)
    }
    else if (kind === 'shift') shiftCue(next, t)
    else if (kind === 'sidechange') {
      paClick(next, t)
      dryOrgan(next, t + 0.04, [196, 247], 0.12, 0.9)
    } else if (kind === 'pitchingchange') {
      paClick(next, t)
      dryOrgan(next, t + 0.04, [247, 196, 165], 0.1, 0.82)
    } else if (kind === 'walkoff') {
      paClick(next, t)
      dryOrgan(next, t + 0.03, [196, 247, 294], 0.09, 1)
    } else if (kind === 'gamewon') {
      paClick(next, t)
      dryOrgan(next, t + 0.03, [220, 277, 330], 0.1, 1.05)
    } else if (kind === 'gamelost') {
      paClick(next, t)
      dryOrgan(next, t + 0.04, [196, 165, 147], 0.12, 0.78)
    } else if (kind === 'extras') {
      paClick(next, t)
      dryOrgan(next, t + 0.04, [175, 220], 0.14, 0.86)
    }
    else return playFoley(next.ctx,next.sfx,kind)
  }

  return {unlock, mute, pause, event, sync, setStakes, fanfare, dispose}
}
