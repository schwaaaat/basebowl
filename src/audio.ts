import type {GameEvent} from './contracts'

const MAX_VOICES = 24
const PIN_GAP = 0.014
const STADIUM = 0.045

type Bus = {
  ctx: AudioContext
  master: GainNode
  sfx: GainNode
  crowd: GainNode
  noise: AudioBuffer
}

export function createAudio() {
  let bus: Bus | null = null
  let muted = false
  let silenced = false
  let voices = 0
  let lastPinTick = -1
  let pinSlot = 0
  let crowdSrc: AudioBufferSourceNode | null = null

  function applyMaster() {
    if (!bus) return
    const t = bus.ctx.currentTime
    bus.master.gain.cancelScheduledValues(t)
    bus.master.gain.setTargetAtTime(muted ? 0 : 1, t, 0.012)
  }

  function applyCrowd() {
    if (!bus) return
    const t = bus.ctx.currentTime
    bus.crowd.gain.cancelScheduledValues(t)
    bus.crowd.gain.setTargetAtTime(silenced || muted ? 0 : STADIUM, t, silenced ? 0.04 : 0.08)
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

  function unlock() {
    if (!bus) {
      const ctx = new AudioContext()
      const master = ctx.createGain()
      const sfx = ctx.createGain()
      const crowd = ctx.createGain()
      master.gain.value = muted ? 0 : 1
      sfx.gain.value = 1
      crowd.gain.value = muted ? 0 : STADIUM
      sfx.connect(master)
      crowd.connect(master)
      master.connect(ctx.destination)
      bus = {ctx, master, sfx, crowd, noise: noiseBuffer(ctx)}
      startCrowd(bus)
    }
    if (bus.ctx.state === 'suspended') void bus.ctx.resume()
    applyMaster()
    applyCrowd()
  }

  function mute(value: boolean) {
    muted = value
    applyMaster()
    applyCrowd()
  }

  function ready() {
    if (!bus || muted) return null
    if (bus.ctx.state === 'suspended') void bus.ctx.resume()
    return bus
  }

  function hold(seconds: number) {
    voices++
    window.setTimeout(() => {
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
  ) {
    if (voices >= MAX_VOICES) return
    hold(decay)
    const src = next.ctx.createBufferSource()
    src.buffer = next.noise
    const filter = next.ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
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

  function contact(next: Bus, t: number, power = 0.7) {
    const p = Math.min(1, Math.max(0.25, power))
    tone(next, t, 92 + p * 18, 'sine', 0.55 * p, 0.003, 0.09)
    tone(next, t, 1860 + p * 220, 'triangle', 0.22 * p, 0.002, 0.11)
    tone(next, t, 2790 + p * 180, 'sine', 0.12 * p, 0.002, 0.07)
    tone(next, t, 4180, 'sine', 0.06 * p, 0.001, 0.04)
    burst(next, t, 0.28 * p, 0.035, 2400, 1.4)
    burst(next, t, 0.18 * p, 0.05, 180, 0.8, 'lowpass')
  }

  function pinHit(next: Bus, t: number, id = 1) {
    const n = ((id - 1) % 10) + 1
    const body = 380 + n * 28
    const click = 1400 + n * 90
    tone(next, t, body, 'triangle', 0.16, 0.002, 0.045)
    burst(next, t, 0.22, 0.028, click, 2.2)
  }

  function whoosh(next: Bus, t: number, peak: number, freq: number) {
    burst(next, t, peak, 0.09, freq, 0.7)
  }

  function event(e: GameEvent) {
    const next = ready()
    if (!next) return
    const t = next.ctx.currentTime
    const power = e.power ?? 0.7

    if (e.kind === 'pitch') {
      silenced = false
      applyCrowd()
      burst(next, t, 0.12, 0.16, 220, 0.6, 'lowpass')
      return
    }
    if (silenced && e.kind !== 'death') return

    switch (e.kind) {
      case 'swing':
        whoosh(next, t, 0.16, 900)
        break
      case 'contact':
        contact(next, t, power)
        break
      case 'pin': {
        if (e.tick !== lastPinTick) {
          lastPinTick = e.tick
          pinSlot = 0
        }
        if (pinSlot >= 6) break
        pinHit(next, t + pinSlot * PIN_GAP, e.id ?? pinSlot + 1)
        pinSlot++
        break
      }
      case 'rack':
        for (let i = 0; i < 4; i++) pinHit(next, t + i * PIN_GAP, i + 3)
        burst(next, t, 0.2, 0.12, 500, 0.8)
        break
      case 'pickup':
        burst(next, t, 0.14, 0.05, 320, 1.1, 'lowpass')
        tone(next, t, 140, 'sine', 0.12, 0.003, 0.05)
        break
      case 'return':
        whoosh(next, t, 0.14, 640)
        burst(next, t, 0.1, 0.08, 280, 0.7, 'lowpass')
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
        whoosh(next, t, 0.18, 1100)
        break
      case 'taken':
        burst(next, t, 0.12, 0.04, 380, 1.2, 'lowpass')
        tone(next, t, 160, 'sine', 0.1, 0.003, 0.04)
        break
      case 'foul':
        contact(next, t, Math.min(power, 0.55))
        burst(next, t + 0.04, 0.1, 0.06, 700, 1.1)
        break
      case 'miss':
        burst(next, t, 0.1, 0.1, 300, 0.7, 'lowpass')
        break
      case 'death':
        tone(next, t, 78, 'sine', 0.42, 0.004, 0.12)
        burst(next, t, 0.16, 0.06, 240, 0.9, 'lowpass')
        tone(next, t + 0.08, 920, 'triangle', 0.05, 0.002, 0.03)
        silenced = true
        applyCrowd()
        next.sfx.gain.cancelScheduledValues(t)
        next.sfx.gain.setTargetAtTime(0.0001, t + 0.16, 0.05)
        window.setTimeout(() => {
          if (!bus) return
          const now = bus.ctx.currentTime
          bus.sfx.gain.cancelScheduledValues(now)
          bus.sfx.gain.setValueAtTime(1, now)
        }, 280)
        break
      case 'homer':
        contact(next, t, 1)
        burst(next, t + 0.05, 0.12, 0.18, 360, 0.6)
        break
      case 'clear':
        for (let i = 0; i < 5; i++) pinHit(next, t + i * PIN_GAP, i + 2)
        break
      case 'safe':
        tone(next, t, 196, 'sine', 0.1, 0.004, 0.07)
        break
      case 'out':
        tone(next, t, 130, 'sine', 0.12, 0.004, 0.08)
        burst(next, t, 0.08, 0.05, 280, 1)
        break
    }
  }

  function dispose() {
    try {
      crowdSrc?.stop()
    } catch {
      /* already stopped */
    }
    crowdSrc = null
    if (bus) void bus.ctx.close()
    bus = null
    voices = 0
    silenced = false
    lastPinTick = -1
    pinSlot = 0
  }

  return {unlock, mute, event, dispose}
}
