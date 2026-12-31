import {approach} from './throwDeck'
import * as T from 'three'
import {
  RELAY_DRAW,
  BALL_RADIUS,
  FENCE,
  BASES,
  CONTACT,
  HZ,
  PIN_HEIGHT,
  STADIUM_LIGHTS,
  center,
  deadBodyPose,
  AIM_LAYER,
  type AimShot,
  type Base,
  type BallWeight,
  type PitchPreview,
  type BoardState,
  type Frame,
  type Inning,
  type LineScore,
  type Park,
  hittable,
  type Pin,
  type Plate,
  type Stakes,
  type Vec,
} from './contracts'
import {
  buildStadium,
  createLaneHud,
  createFallenCap,
  createSouvenirGeometry,
  createHumanoidRig,
  createPinGeometry,
  createRectFrameGeometry,
  type HumanoidRig,
  type UniformPalette,
} from '../art/geometry'
import { ArtRegistry, createParkTextures, deadGapColor, tabWidth, timingColors, timingStops, type ParkTextures } from '../art/textures'
import { createFieldIdentity } from './parkIdentity'
import { createRunnerActor } from './runnerActor'
import { createBatterActor } from './batterActor'
import { createPitcherActor } from './pitcherActor'
import { createParkEffects } from './parkEffects'
import { BAND_STOPS,
  platePaint,
  ARROW_PLATEAU_TICKS,
  ARROW_TARGET_Z,
  RACK_SPACING,
  computeReleaseVisual,
  plateZForReleaseOffset,
  type ReleaseVisual,
} from './laneTiming'

type LaneMesh = T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>

const MAX_PINS = 30
const PARTICLE_COUNT = 64
const TRAIL_COUNT = 22
const LEAN_SEGMENTS = 10

type Particle = {
  active: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  age: number
  life: number
  size: number
  color: number
}

type Shockwave = {
  mesh: T.Mesh
  mat: T.MeshBasicMaterial
  age: number
  life: number
  maxScale: number
}

type BaseOccupantSlot = {
  base: Base
  living: HumanoidRig
  memorial: T.Group
  restX: number
  restZ: number
  tuckX: number
  tuckZ: number
  facingYaw: number
  state: 'empty' | 'living' | 'dead'
}

// Ordered diamond basepath corners: Home -> 1B -> 2B -> 3B -> Home
const DIAMOND_PATH: readonly [number, number][] = [
  [0, 0],
  [12, -12],
  [0, -24],
  [-12, -12],
  [0, 0],
]

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

/** Draws a full multi-inning ballpark line score onto the jumbotron when BoardState.line is present. */
function createLineScoreSurface(reg: ArtRegistry): {
  texture?: T.CanvasTexture
  draw: (board: BoardState, line: LineScore, standingMask: number) => void
} {
  if (typeof document === 'undefined') return { draw: () => {} }
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (!ctx) return { draw: () => {} }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  reg.tex(texture)

  const sum = (arr: readonly number[]) => {
    let total = 0
    for (let i = 0; i < arr.length; i++) total += arr[i] || 0
    return total
  }

  const draw = (board: BoardState, line: LineScore, standingMask: number): void => {
    ctx.fillStyle = '#08151d'
    ctx.fillRect(0, 0, 512, 256)

    // Matching antique-brass double bezel
    ctx.strokeStyle = '#f2cc6c'
    ctx.lineWidth = 6
    ctx.strokeRect(8, 8, 496, 240)
    ctx.strokeStyle = '#3c6e68'
    ctx.lineWidth = 1.6
    ctx.strokeRect(15, 15, 482, 226)

    // Header bar: matchup + current half-inning indicator + batter number
    const hdr = ctx.createLinearGradient(20, 20, 492, 60)
    hdr.addColorStop(0, '#0f2f2b')
    hdr.addColorStop(0.5, '#17443d')
    hdr.addColorStop(1, '#0f2f2b')
    ctx.fillStyle = hdr
    ctx.fillRect(20, 20, 472, 40)

    const halfMark = line.half === 'top' ? '▲ TOP' : '▼ BOT'
    ctx.fillStyle = '#ffd54a'
    ctx.fillRect(26, 26, 118, 28)
    ctx.fillStyle = '#091820'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 17px Impact, "Arial Narrow", sans-serif'
    ctx.fillText(`${halfMark} ${line.inning}`, 85, 41)

    ctx.textAlign = 'left'
    ctx.fillStyle = '#fff5d6'
    ctx.font = 'bold 17px "Courier New", monospace'
    const headerNote = board.headline?.trim()
      ? board.headline.trim().toUpperCase()
      : `${line.away.toUpperCase()} AT ${line.home.toUpperCase()}`
    ctx.fillText(headerNote, 156, 41, 210)

    const batterLabel = 'BATTER #' + String(Math.max(1, board.batter)).padStart(2, '0')
    ctx.textAlign = 'right'
    ctx.font = 'bold 16px "Courier New", monospace'
    ctx.fillStyle = '#ffe58a'
    ctx.fillText(batterLabel, 480, 41)

    // Left wing: live 10-pin rack status LED matrix
    ctx.fillStyle = '#050e14'
    ctx.fillRect(22, 66, 90, 120)
    ctx.strokeStyle = '#386360'
    ctx.lineWidth = 2
    ctx.strokeRect(22, 66, 90, 120)
    let pinIdx = 0
    for (let row = 0; row < 4; row++) {
      for (let j = 0; j <= row; j++) {
        const up = (standingMask & (1 << pinIdx)) !== 0
        const px = 67 + (j - row / 2) * 18.5
        const py = 158 - row * 21
        ctx.beginPath()
        ctx.arc(px, py, up ? 6.2 : 4.2, 0, Math.PI * 2)
        ctx.fillStyle = up ? '#fff9e6' : '#223340'
        ctx.fill()
        if (up) {
          ctx.strokeStyle = '#e62a38'
          ctx.lineWidth = 1.8
          ctx.stroke()
        }
        pinIdx++
      }
    }
    ctx.fillStyle = '#9ec6be'
    ctx.textAlign = 'center'
    ctx.font = 'bold 11px system-ui, sans-serif'
    ctx.fillText('PIN DECK', 67, 178)

    // Main Line Score Grid (x = 120..490, y = 66..186)
    const gx = 120
    const gy = 66
    const gw = 370
    const gh = 120
    ctx.fillStyle = '#050f16'
    ctx.fillRect(gx, gy, gw, gh)
    ctx.strokeStyle = '#4a7a74'
    ctx.lineWidth = 2
    ctx.strokeRect(gx, gy, gw, gh)

    const totalCols = Math.max(1, line.innings, line.awayRuns.length, line.homeRuns.length, line.inning)
    const maxVisibleCols = 9
    const startInning = Math.max(1, totalCols - maxVisibleCols + 1)
    const cols = Math.min(totalCols, maxVisibleCols)

    const teamColW = 92
    const runColW = 48
    const innAreaW = gw - teamColW - runColW
    const colW = innAreaW / cols
    const hdrH = 28
    const rowH = (gh - hdrH) / 2

    // Column header strip
    ctx.fillStyle = '#0f2834'
    ctx.fillRect(gx + 1, gy + 1, gw - 2, hdrH - 1)
    ctx.fillStyle = '#ffd54a'
    ctx.fillRect(gx + teamColW + innAreaW, gy + 1, runColW - 1, hdrH - 1)

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 13px system-ui, sans-serif'
    ctx.fillStyle = '#9ec6be'
    ctx.fillText('CLUB', gx + teamColW * 0.5, gy + hdrH * 0.52)

    for (let c = 0; c < cols; c++) {
      const innNum = startInning + c
      const cx = gx + teamColW + c * colW
      const isCurInn = innNum === line.inning
      if (isCurInn) {
        ctx.fillStyle = 'rgba(255, 213, 74, 0.22)'
        ctx.fillRect(cx, gy + 1, colW, hdrH - 1)
      }
      ctx.fillStyle = isCurInn ? '#ffe875' : '#cfe5e8'
      ctx.font = 'bold 15px "Courier New", monospace'
      ctx.fillText(String(innNum), cx + colW * 0.5, gy + hdrH * 0.54)
    }
    ctx.fillStyle = '#091820'
    ctx.font = 'bold 16px Impact, "Arial Narrow", sans-serif'
    ctx.fillText('R', gx + teamColW + innAreaW + runColW * 0.5, gy + hdrH * 0.54)

    // Two team rows (0 = away / top, 1 = home / bottom)
    const teams: { name: string; runs: readonly number[]; active: boolean }[] = [
      { name: line.away.toUpperCase(), runs: line.awayRuns, active: line.half === 'top' },
      { name: line.home.toUpperCase(), runs: line.homeRuns, active: line.half === 'bottom' },
    ]
    for (let r = 0; r < 2; r++) {
      const team = teams[r]
      const ry = gy + hdrH + r * rowH

      // Subtle alternating row tint & active-batting highlight
      ctx.fillStyle = team.active ? '#102a36' : r === 0 ? '#071620' : '#091b26'
      ctx.fillRect(gx + 1, ry, gw - 2, rowH - 1)

      // Horizontal row divider
      ctx.strokeStyle = '#254752'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(gx, ry)
      ctx.lineTo(gx + gw, ry)
      ctx.stroke()

      // Active half-inning triangle indicator beside team name
      if (team.active) {
        ctx.fillStyle = '#ffd54a'
        ctx.beginPath()
        ctx.moveTo(gx + 8, ry + rowH * 0.5 - 7)
        ctx.lineTo(gx + 19, ry + rowH * 0.5)
        ctx.lineTo(gx + 8, ry + rowH * 0.5 + 7)
        ctx.closePath()
        ctx.fill()
      }

      ctx.textAlign = 'left'
      ctx.font = 'bold 19px Impact, "Arial Narrow", sans-serif'
      ctx.fillStyle = team.active ? '#ffe875' : '#e0f0f2'
      ctx.fillText(team.name, gx + 23, ry + rowH * 0.54, teamColW - 26)

      // Inning run cells
      for (let c = 0; c < cols; c++) {
        const innNum = startInning + c
        const idx = innNum - 1
        const cx = gx + teamColW + c * colW
        const isCurrentCell = team.active && innNum === line.inning

        // Vertical column divider
        ctx.strokeStyle = '#1b3844'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(cx, gy + hdrH)
        ctx.lineTo(cx, gy + gh)
        ctx.stroke()

        if (isCurrentCell) {
          ctx.fillStyle = 'rgba(255, 213, 74, 0.24)'
          ctx.fillRect(cx + 1, ry + 1, colW - 2, rowH - 2)
          ctx.strokeStyle = '#ffd54a'
          ctx.lineWidth = 2.4
          ctx.strokeRect(cx + 2, ry + 2, colW - 4, rowH - 4)
        }

        const hasVal = idx < team.runs.length
        const val = hasVal ? team.runs[idx] : undefined
        const label =
          val !== undefined
            ? String(val)
            : isCurrentCell
              ? String(board.runs)
              : innNum < line.inning || (innNum === line.inning && r === 0 && line.half === 'bottom')
                ? '0'
                : '·'

        ctx.textAlign = 'center'
        ctx.font = cols > 6 ? 'bold 20px "Courier New", monospace' : 'bold 24px "Courier New", monospace'
        ctx.fillStyle = isCurrentCell
          ? '#fff8c4'
          : val !== undefined && val > 0
            ? '#8affbe'
            : label === '·'
              ? '#365460'
              : '#c9e0e3'
        ctx.fillText(label, cx + colW * 0.5, ry + rowH * 0.55, colW - 4)
      }

      // Total R column
      const rx = gx + teamColW + innAreaW
      ctx.fillStyle = team.active ? '#1d3524' : '#0a1f28'
      ctx.fillRect(rx, ry + 1, runColW - 1, rowH - 2)
      ctx.strokeStyle = '#f2cc6c'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(rx, gy + hdrH)
      ctx.lineTo(rx, gy + gh)
      ctx.stroke()

      const totalRuns = sum(team.runs)
      ctx.textAlign = 'center'
      ctx.font = 'bold 28px Impact, "Arial Narrow", sans-serif'
      ctx.fillStyle = team.active ? '#ffe875' : '#fffce6'
      ctx.fillText(String(totalRuns), rx + runColW * 0.5, ry + rowH * 0.55, runColW - 6)
    }

    // Bottom live status strip: OUTS | STRIKES | DEAD
    ctx.fillStyle = '#0e222b'
    ctx.fillRect(22, 194, 468, 42)
    ctx.strokeStyle = '#335d60'
    ctx.lineWidth = 1.5
    ctx.strokeRect(22, 194, 468, 42)

    const drawDots = (label: string, count: number, startX: number, litColor: string) => {
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = '#d4eaeb'
      ctx.font = 'bold 16px system-ui, sans-serif'
      ctx.fillText(label, startX, 221)
      const dotBase = startX + (label.length > 4 ? 76 : 54)
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.arc(dotBase + i * 24, 215, 7.6, 0, Math.PI * 2)
        ctx.fillStyle = i < count ? litColor : '#243a46'
        ctx.fill()
      }
    }
    drawDots('OUTS', board.outs, 34, '#ff5242')
    drawDots('STRIKES', board.strikes, 184, '#ffe04d')

    ctx.textAlign = 'right'
    ctx.textBaseline = 'alphabetic'
    ctx.font = 'bold 17px "Courier New", monospace'
    ctx.fillStyle = board.deaths > 0 ? '#ff8b78' : '#c0dada'
    ctx.fillText(`DEAD ${board.deaths}/9`, 476, 221)

    // Matching LED scanline micro-texture
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)'
    for (let y = 20; y < 238; y += 4) ctx.fillRect(20, y, 472, 1)

    texture.needsUpdate = true
  }

  return { texture, draw }
}

/** Draws the 5 plate bands with bright saturated rack pocket cores and dimmed edge tones when frame.plate.pockets is present. */
function createPocketBandSurface(reg: ArtRegistry): {
  texture?: T.CanvasTexture
  draw: (pockets: readonly [number, number, number], plate?: Plate) => void
} {
  if (typeof document === 'undefined') return { draw: () => {} }
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  if (!ctx) return { draw: () => {} }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  reg.tex(texture)

  const css = (hex: number) => '#' + hex.toString(16).padStart(6, '0')
  const rackStrips: readonly [number, number, number][] = [
    [0, -RACK_SPACING, 0], // 3B
    [2, 0, 1],             // 2B
    [4, RACK_SPACING, 2],  // 1B
  ]
  let lastKey = ''

  const draw = (pockets: readonly [number, number, number], plate?: Plate): void => {
    const p0 = clamp(pockets[0], 0.25, 9)
    const p1 = clamp(pockets[1], 0.25, 9)
    const p2 = clamp(pockets[2], 0.25, 9)
    const dKey = (plate?.grounded ? 'g' : '') + (plate?.diamond ?? 0)
    const stops = BAND_STOPS
    const key = `${Math.round(p0 * 50)}:${Math.round(p1 * 50)}:${Math.round(p2 * 50)}:${dKey}`
    if (key === lastKey) return
    lastKey = key
    const shapePlate = centeredPlate(plate)

    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.save()
    // Match art/textures.ts platePaint coordinate system: x in [-1.2, +1.2], z in [-2.2, +1.9]
    ctx.scale(canvas.width / 2.4, canvas.height / 4.1)
    ctx.translate(1.2, 2.2)

    // 1. Paint HR diamond strips (1 and 3) at full gold saturation
    for (const i of [1, 3] as const) {
      const start = stops[i]
      const end = stops[i + 1]
      const mid = (start + end) * 0.5
      const ink = css(timingColors[i])
      if (plate?.grounded) {
        // Nothing to swing for. Dark, and quieter than any base.
        ctx.fillStyle = '#0d1826'
        ctx.globalAlpha = 0.86
        ctx.fillRect(-1.17, start + 0.02, 2.34, end - start - 0.04)
        ctx.globalAlpha = 1
        continue
      }
      ctx.fillStyle = ink
      ctx.globalAlpha = 0.82
      ctx.fillRect(-1.17, start + 0.02, 2.34, end - start - 0.04)
      ctx.globalAlpha = 1
      ctx.fillRect(-1.17, mid - 0.036, 2.34, 0.072)
    }

    // 2. Paint 3B / 2B / 1B bands: dimmed edge apron + blazing saturated pocket core
    const ps = [p0, p1, p2]
    for (let r = 0; r < rackStrips.length; r++) {
      const [strip, centerTick, pIdx] = rackStrips[r]
      const start = stops[strip]
      const end = stops[strip + 1]
      const mid = (start + end) * 0.5
      const ink = css(timingColors[strip])
      const pocket = ps[pIdx]

      // Exact local Z edges for [center - pocket, center + pocket]
      const rawLo = plateZForReleaseOffset(centerTick - pocket, shapePlate)
      const rawHi = plateZForReleaseOffset(centerTick + pocket, shapePlate)
      const zLo = clamp(Math.min(rawLo, rawHi), start + 0.025, end - 0.025)
      const zHi = clamp(Math.max(rawLo, rawHi), start + 0.025, end - 0.025)
      const coreH = Math.max(0.06, zHi - zLo)

      // Dimmed dark-slate edge tone across full outer band (clearly communicates "edge / miss")
      ctx.globalAlpha = 0.42
      ctx.fillStyle = '#091522'
      ctx.fillRect(-1.17, start + 0.02, 2.34, end - start - 0.04)
      ctx.globalAlpha = 0.24
      ctx.fillStyle = ink
      ctx.fillRect(-1.17, start + 0.02, 2.34, end - start - 0.04)

      // Subtle outer edge border ticks so band extents remain legible
      ctx.globalAlpha = 0.32
      ctx.fillStyle = ink
      ctx.fillRect(-1.17, start + 0.02, 2.34, 0.026)
      ctx.fillRect(-1.17, end - 0.046, 2.34, 0.026)

      // Bright, saturated rack pocket core!
      ctx.globalAlpha = 0.94
      ctx.fillStyle = ink
      ctx.fillRect(-1.17, zLo, 2.34, coreH)

      // Crisp luminous inner rail lines framing the exact pocket boundaries (readable at 390px wide!)
      const railH = Math.min(0.032, coreH * 0.22)
      ctx.globalAlpha = 0.96
      ctx.fillStyle = '#fffce8'
      ctx.fillRect(-1.17, zLo, 2.34, railH)
      ctx.fillRect(-1.17, zLo + coreH - railH, 2.34, railH)

      // Subtle bright center tick inside the core
      ctx.globalAlpha = 0.72
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(-1.17, mid - 0.018, 2.34, 0.036)
    }

    ctx.restore()
    texture.needsUpdate = true
  }

  return { texture, draw }
}

/** The same bands with the pitch's own shift and scale taken out, for paint that is moved into place afterwards. */
const centeredPlate = (plate?: Plate): Plate | undefined => plate?.diamond
  ? { shift: 0, scale: 1, diamond: plate.diamond, grounded: plate.grounded } : undefined

/** Delegates directly to Codex 2's plate- and arrowTick-aware computeReleaseVisual. */
function releaseVisualForFrame(frame: Frame): ReleaseVisual {
  return computeReleaseVisual(frame.tick, frame.contactTick, frame.plate, frame.arrowTick)
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI
  if (diff < -Math.PI) diff += Math.PI * 2
  return current + diff * alpha
}

// A prone player is anchored at the heels, with the torso extending along local +Z.
// Reuse the same pose at pickup, through each turn, and after delivery.
function sprawl(r:HumanoidRig, fall:number, lift:number, stride:number) {
  r.hat.visible = false
  if (r.ring) r.ring.visible = false
  r.body.rotation.set(Math.PI*.49*fall,0,0)
  r.body.position.y = fall*(.186+.019*stride*lift)
  r.head.rotation.set(-.34*fall,1.06*fall,.08*fall)
  r.leftLeg.rotation.set(1.12*lift,0,-.27*fall*(1-lift))
  r.rightLeg.rotation.set(.14*fall,.13,.34*fall+.12*lift*stride)
  r.leftArm.rotation.set(-.11*fall,0,-1.29*fall-.17*stride*lift)
  r.rightArm.rotation.set(-.09*fall,0,1.95*fall-.23*stride*lift)
  r.shadow.position.z = .99*fall
  r.shadow.scale.set(1+.64*fall,1+1.27*fall,1)
}

function createGroundCrew(scene:T.Scene,reg:ArtRegistry,textures:ParkTextures,low:boolean,
  uniform:UniformPalette,batter:HumanoidRig,slots:BaseOccupantSlot[]) {
  // One crew per starting point, including the bases-loaded forced award.
  const crews = Array.from({length:4},(_,from)=>{
    const carrier = createHumanoidRig(reg,textures,uniform,low)
    const body = from === 0 ? batter : createHumanoidRig(reg,textures,uniform,low)
    carrier.root.name = 'Ground crew '+from
    carrier.root.visible = false
    scene.add(carrier.root)
    if (from) {
      body.root.visible = false
      body.root.name = 'Limp runner '+from
      scene.add(body.root)
    }
    return {from,to:0,body,carrier,active:false,dustAt:-1}
  })
  const prior = new Int8Array(3)
  let scoring = false
  let deaths = 0, runs = 0, initialized = false
  const home = [
    new T.Vector3(),new T.Vector3(2.7,.0,-.1),new T.Vector3(-.1,0,2.7),new T.Vector3(1.3,0,1.3),
  ]
  const points = [
    new T.Vector3(-.61,0,.16),
    new T.Vector3(10.6,0,-10.6),
    new T.Vector3(0,0,-22.02),
    new T.Vector3(-10.6,0,-10.6),
  ]
  // Align each dead occupant's sprawled torso 1:1 with deadBodyPose(base) (Rapier collider center).
  // In sprawl(), heels sit at local z=0 and the torso center sits at local z=+BODY_CENTER_Z.
  const BODY_CENTER_Z = 1.02
  const deadPoses = BASES.map((b) => deadBodyPose(b))
  const rest = deadPoses.map(
    (p) => new T.Vector3(p.pos.x - Math.sin(p.yaw) * BODY_CENTER_Z, 0, p.pos.z - Math.cos(p.yaw) * BODY_CENTER_Z),
  )
  const restYaw = [-.55, deadPoses[0].yaw, deadPoses[1].yaw, deadPoses[2].yaw, -2.356]
  const memorialPos = BASES.map((b, i) => {
    const p = deadPoses[i]
    const c = center(b)
    const l = Math.hypot(c.x, c.z) || 1
    const fx = c.x / l, fz = c.z / l
    // Place the fallen memorial cap beside the sprawled head on the infield side, well clear of Pin 1.
    return new T.Vector3(
      p.pos.x + Math.sin(p.yaw) * 0.55 - fx * 0.65,
      0,
      p.pos.z + Math.cos(p.yaw) * 0.55 - fz * 0.65,
    )
  })
  const JOLT_DUR = 0.35
  const joltAge = [99, 99, 99]
  const grip = new T.Vector3(), hand = new T.Vector3(), path = new T.Vector3()
  const cloud = new T.InstancedMesh(reg.geo(new T.PlaneGeometry(1,1)),
    reg.mat(new T.MeshBasicMaterial({alphaMap:textures.falloff,color:0xffb36b,
      side:T.DoubleSide,transparent:true,opacity:.76,depthWrite:false})),32)
  cloud.material.forceSinglePass = true
  cloud.frustumCulled = false
  cloud.count = 0
  scene.add(cloud)
  const clouds = Array.from({length:32},()=>({x:0,z:0,born:-1}))
  const dustPose = new T.Object3D()
  let cursor = 0
  const clear = () => {
    for (let i=0;i<4;i++) {
      const c = crews[i]
      c.active = c.carrier.root.visible = false
      if (i) c.body.root.visible = false
      c.dustAt = -1
    }
    for (let i=0;i<clouds.length;i++) clouds[i].born = -1
    cloud.count = 0
    scoring = false
    joltAge[0] = joltAge[1] = joltAge[2] = 99
  }
  const triggerJolt = (base: Base) => {
    joltAge[base - 1] = 0
  }
  const tickJolt = (dt: number) => {
    for (let i = 0; i < 3; i++) {
      if (joltAge[i] < JOLT_DUR) joltAge[i] += dt
    }
  }
  const movingTo = (base:number) => {
    for(let i=0;i<4;i++) if (crews[i].active && crews[i].to === base) return true
    return false
  }
  const seated = (i:number) => {
    const slot = slots[i], r = slot.living
    const visible = !movingTo(i+1)
    slot.memorial.visible = r.root.visible = visible
    if (!visible) return
    const yaw = restYaw[i+1]
    r.root.position.copy(rest[i])
    const age = joltAge[i]
    if (age < JOLT_DUR) {
      const u = clamp(age / JOLT_DUR, 0, 1)
      const env = Math.exp(-u * 4.2)
      const hop = Math.sin(u * Math.PI) * 0.24 * (1 - u * 0.35)
      const shake = Math.sin(u * Math.PI * 5) * env
      r.root.position.y = hop
      r.root.rotation.y = yaw + shake * 0.22
      sprawl(r, 1, clamp(hop * 1.9, 0, 0.55), shake * 1.8)
      r.body.rotation.z = shake * 0.32
      r.head.rotation.y += shake * 0.55
      r.leftArm.rotation.x -= hop * 2.2
      r.rightArm.rotation.x -= hop * 1.9
      r.shadow.position.y = 0.02 - hop
    } else {
      r.root.position.y = 0
      r.root.rotation.y = yaw
      r.body.rotation.z = 0
      sprawl(r, 1, 0, 0)
      r.shadow.position.y = 0.02
    }
    slot.memorial.position.copy(memorialPos[i])
  }
  const start = (from:number,to:number) => {
    const c = crews[from]
    c.active = true
    if (to===4) scoring = true
    c.to = to
    c.dustAt = -1
    c.body.root.visible = true
  }
  const sync = (inning:Inning) => {
    let mask = 0
    for (let i=0;i<inning.deaths.length;i++) mask |= 1<<inning.deaths[i]
    if (initialized && mask===deaths && runs===inning.runs &&
      prior[0]===(inning.bases[0]??0) && prior[1]===(inning.bases[1]??0) && prior[2]===(inning.bases[2]??0)) return
    clear()
    // A rewound inning is a snapshot, never a new scoring play.
    if (initialized && (mask&deaths)===deaths && inning.runs>=runs) {
      for (let i=0;i<3;i++) {
        const id = prior[i]
        if (!id || !(deaths & (1<<id))) continue
        const destination = inning.bases.indexOf(id)+1
        if (destination>i+1) start(i+1,destination)
        else if (!destination && inning.runs>runs) start(i+1,4)
      }
      const first = inning.bases[0]
      if (first && (mask & ~deaths & (1<<first))) start(0,1)
    }
    for(let i=0;i<3;i++) prior[i] = inning.bases[i] ?? 0
    initialized = true
    runs = inning.runs
    deaths = mask
  }

  const animate = (seconds:number,death:boolean) => {
    if (death && !crews[0].active && seconds<2.21) {
      start(0,1)
      if (slots[0].state==='dead') seated(0)
    }
    for(let i=0;i<4;i++) {
      const c = crews[i]
      if (!c.active) continue
      const {body,carrier,from,to} = c
      const begin = from===0 ? .55 : .04
      const grab = begin+.34
      const u = clamp((seconds-grab)/(2.21-grab),0,1)
      const distance = T.MathUtils.smoothstep(u,0,1)*(to-from)
      const leg = Math.min(to-1,from+Math.floor(distance))
      const along = distance-(leg-from)
      const a = leg===from && from>0 ? rest[from-1] : points[leg]
      const b = leg===3 ? home[from] : leg+1===to ? rest[to-1] : points[leg+1]
      path.lerpVectors(a,b,along)
      const stride = Math.sin((seconds-begin)*24)
      const lift = T.MathUtils.smoothstep(seconds,grab-.11,grab+.13)*(1-T.MathUtils.smoothstep(u,.84,1))
      const fall = from ? 1 : T.MathUtils.smoothstep(seconds,0,.32)
      let yaw = Math.atan2(a.x-b.x,a.z-b.z)
      if (leg===from) yaw = lerpAngle(restYaw[from],yaw,T.MathUtils.smoothstep(seconds,grab-.06,grab+.18))
      else {
        const prev = from>0 && leg-1===from ? rest[from-1] : points[leg-1]
        yaw = lerpAngle(Math.atan2(prev.x-a.x,prev.z-a.z),yaw,T.MathUtils.smoothstep(along,0,.24))
      }
      if (leg+1===to) yaw = lerpAngle(yaw,restYaw[to],T.MathUtils.smoothstep(u,.82,1))
      body.root.position.copy(path)
      body.root.rotation.y = yaw
      sprawl(body,fall,lift,stride)
      if (seconds>=2.21) {
        c.active = carrier.root.visible = false
        body.root.visible = to===4
        if (to<4 && slots[to-1].state==='dead') seated(to-1)
        continue
      }
      carrier.root.visible = seconds>=begin
      if (!carrier.root.visible) continue
      const runIn = 1-T.MathUtils.smoothstep(seconds,begin,grab)
      const reach = 1-T.MathUtils.smoothstep(seconds,grab,grab+.21)
      const sway = .052*stride*stride
      carrier.body.rotation.x = .24+.39*reach+.055*stride
      carrier.body.position.y = -.045-.12*reach+sway
      carrier.head.rotation.x = .22-.21*lift
      carrier.head.rotation.y = -.54*reach
      carrier.leftLeg.rotation.x = -.67*stride
      carrier.rightLeg.rotation.x = .67*stride
      carrier.leftArm.rotation.set(-1.04-.63*stride,0,-.35)
      carrier.rightArm.rotation.set(.57+.49*lift,0,.09)
      carrier.root.rotation.y = yaw+Math.PI
      carrier.root.position.set(0,0,0)
      // Fit the pulling arm to the raised cleat, then translate the carrier so
      // the palm stays on the ankle through turns and both halves of the stride.
      body.leftLeg.localToWorld(grip.set(0,-.72,.045))
      carrier.rightArm.scale.y = 1
      carrier.rightArm.localToWorld(hand.set(0,-.575,.057))
      const stretch = (hand.y-grip.y)/(.575*Math.cos(.09)*Math.cos(carrier.body.rotation.x+carrier.rightArm.rotation.x))
      carrier.rightArm.scale.y = 1+clamp(stretch,-.3,1)*(1-runIn)
      carrier.rightArm.localToWorld(hand.set(0,-.575,.057))
      carrier.root.position.set(grip.x-hand.x+runIn*3.6,0,grip.z-hand.z-runIn*2.6)
      if (lift>.35 && seconds>=c.dustAt) {
        const puff = clouds[cursor]
        cursor = (cursor+1)%clouds.length
        c.dustAt = seconds+.076
        puff.born = seconds
        puff.x = path.x+Math.sin(yaw)*1.21+stride*.27
        puff.z = path.z+Math.cos(yaw)*1.21
      }
    }
    let count=0
    for(let i=0;i<clouds.length;i++) {
      const p=clouds[i], t=(seconds-p.born)/.42
      if (p.born<0 || t<0 || t>=1) continue
      dustPose.position.set(p.x+.12*t,.13+.24*t,p.z)
      dustPose.rotation.x = -.66
      dustPose.scale.setScalar((.64+t*1.82)*Math.sqrt(1-t))
      dustPose.updateMatrix()
      cloud.setMatrixAt(count++,dustPose.matrix)
    }
    cloud.count = count
    if (count) cloud.instanceMatrix.needsUpdate=true
  }
  return {sync,clear,seated,animate,triggerJolt,tickJolt,scoring:()=>scoring}
}

export function createPark(low: boolean): Park {
  const reg = new ArtRegistry()
  const scene = new T.Scene()
  const textures = createParkTextures(reg, low)

  // Cool sky fill, warm near-bank floodlights and a hard edge from center field.
  const baseHemi = low ? 1.54 : 1.18
  const baseSun = 2.46
  const baseRim = low ? 1.7 : 2.15
  const hemi = new T.HemisphereLight(0xb5ceff, 0x685d83, baseHemi)
  const sun = new T.DirectionalLight(0xffeed7, baseSun)
  sun.position.set(-21, 30, 4)
  sun.target.position.set(0,0,-12)
  scene.add(hemi,sun,sun.target)
  if (!low) {
    sun.castShadow = true
    sun.shadow.mapSize.set(2048,2048)
    Object.assign(sun.shadow.camera, {near:5, far:72, left:-19, right:19, top:17, bottom:-17})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = -.00016
    sun.shadow.normalBias = .018
    sun.shadow.radius = 1.35
  }
  const rim = new T.DirectionalLight(0x83c5ff, baseRim)
  rim.position.set(18,10,-37)
  rim.target.position.set(0,0,-12)
  scene.add(rim,rim.target)

  // --- Stadium Architecture ---
  const stadium = buildStadium(scene, reg, textures, low)
  const lineScoreSurface = createLineScoreSurface(reg)
  const sbFaceMat = stadium.sbFace.material as T.MeshBasicMaterial | T.MeshLambertMaterial
  let stakesTension = 0
  let stakesRage = 0
  const fieldIdentity = createFieldIdentity(scene, reg, textures, low)
  const effects = createParkEffects(scene, reg, textures, low)
  let brownoutAge = 99
  let sparkTimer = 0
  let lightExplosionAge = 99
  const syncFieldLighting = (dt: number) => {
    stadium.lights.update(dt)
    const broken = stadium.lights.brokenCount()
    // Each destroyed outfield floodlight visibly dims the stadium; 4/4 plunges the park into moody noir emergency light.
    const dim = clamp(1 - broken * 0.16, 0.36, 1)
    let pulseMult = 1
    if (brownoutAge < 0.65) {
      brownoutAge += dt
      if (brownoutAge < 0.10) pulseMult = 1.38
      else if (brownoutAge < 0.52) {
        const dip = Math.sin(brownoutAge * 58) > 0.15 ? 0.42 : 0.78
        pulseMult = T.MathUtils.lerp(dip, 1, clamp((brownoutAge - 0.10) / 0.42, 0, 1))
      }
    }
    const mult = dim * pulseMult
    sun.intensity = baseSun * mult
    hemi.intensity = baseHemi * clamp(0.45 + 0.55 * mult, 0.42, 1.35)
    rim.intensity = baseRim * clamp(0.55 + 0.45 * mult, 0.52, 1.35)
    if (broken > 0 && dt > 0) {
      sparkTimer += dt
      const interval = lightExplosionAge < 2.2 ? 0.18 : 1.35
      if (lightExplosionAge < 3) lightExplosionAge += dt
      if (sparkTimer >= interval) {
        sparkTimer = 0
        const ids = stadium.lights.brokenIds()
        if (ids.length) {
          const pick = ids[Math.floor((brownoutAge * 7 + sparkTimer * 13 + ids.length) % ids.length)]
          const spec = STADIUM_LIGHTS[pick]
          if (spec) effects.triggerLightSparks(spec.bankPos)
        }
      }
    }
  }

  // --- Hand-Crafted Instanced Pins + Grounded Contact Shadows ---
  const pinGeo = createPinGeometry(reg, low ? 10 : 18)
  const pinMat = reg.mat(
    low
      ? new T.MeshLambertMaterial({ color: 0xfaf6ec, map:textures.pin ?? null })
      : new T.MeshStandardMaterial({
          color: 0xffffff,
          ...(textures.pin ? { map: textures.pin } : {}),
          roughness: .176,
          metalness: textures.trim ? 1 : .04,
          metalnessMap: textures.trim ?? null,
        }),
  )
  const pinMesh = new T.InstancedMesh(pinGeo, pinMat, MAX_PINS)
  pinMesh.name = 'Live pins'
  pinMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  if (!low) {
    pinMesh.castShadow = true
    pinMesh.receiveShadow = true
  }
  scene.add(pinMesh)

  const pinShadowGeo = reg.geo(new T.PlaneGeometry(1, 1))
  pinShadowGeo.rotateX(-Math.PI / 2)
  const pinShadowMat = reg.mat(
    new T.MeshBasicMaterial({
      map: textures.shadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.74,
    }),
  )
  const pinShadows = new T.InstancedMesh(pinShadowGeo, pinShadowMat, MAX_PINS)
  pinShadows.instanceMatrix.setUsage(T.DynamicDrawUsage)
  pinShadows.name = 'Pin shadows'
  scene.add(pinShadows)

  // --- Active Base Deck Highlight & Last-Pin Broadcast Beacons ---
  const deckGlowMats = new Map<Base, T.MeshBasicMaterial>()
  const baseGoalMats = new Map<Base, T.MeshBasicMaterial>()
  const deckFrameGeo = createRectFrameGeometry(reg, 4.65, 4.95, 0.22)
  const goalRingGeo = reg.geo(new T.RingGeometry(0.62, 0.94, low ? 16 : 24))
  goalRingGeo.rotateX(-Math.PI / 2)
  for (const base of BASES) {
    const c = center(base)
    const angleToHome = Math.atan2(c.x, -c.z)
    const g = new T.Group()
    g.position.set(c.x, 0.018, c.z)
    g.rotation.y = -angleToHome

    // Single hollow perimeter frame mesh per base (1 draw call when visible)
    const frameMat = reg.mat(
      new T.MeshBasicMaterial({
        color: 0xffcf48,
        transparent: true,
        opacity: 0,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    deckGlowMats.set(base, frameMat)
    const frameMesh = new T.Mesh(deckFrameGeo, frameMat)
    frameMesh.position.set(0, 0, -0.35)
    frameMesh.visible = false
    frameMesh.userData.isDeckFrame = true
    g.add(frameMesh)

    // Runner destination finish-line halo around the base bag
    const goalMat = reg.mat(
      new T.MeshBasicMaterial({
        color: 0x35e8ff,
        transparent: true,
        opacity: 0,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    baseGoalMats.set(base, goalMat)
    const goalRing = new T.Mesh(goalRingGeo, goalMat)
    goalRing.position.set(0, 0.01, 1.98)
    goalRing.visible = false
    goalRing.userData.isGoalRing = true
    g.add(goalRing)

    g.userData.frameMesh = frameMesh
    g.userData.goalRing = goalRing
    g.userData.base = base
    scene.add(g)
  }
  const deckHighlightGroups = scene.children.filter((obj) => obj.userData.base !== undefined)

  // Pooled standing-pin target rings + last-pin broadcast beacons (max 10 per active rack)
  const standingRings: T.Mesh[] = []
  const standingBeacons: T.Group[] = []
  // Tight crisp rings stay cleanly separated around individual pins even when 7-9 pins stand.
  const standingRingGeo = reg.geo(new T.RingGeometry(0.22, 0.33, low ? 12 : 20))
  standingRingGeo.rotateX(-Math.PI / 2)
  const standingRingMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffd23f,
      transparent: true,
      opacity: 0.88,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  const beaconBeamGeo = reg.geo(new T.CylinderGeometry(0.05, 0.24, 1.9, low ? 8 : 14, 1, true))
  const beaconBeamMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffd54a,
      transparent: true,
      opacity: 0.22,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const beaconCapGeo = reg.geo(new T.ConeGeometry(0.21, 0.38, 4))
  beaconCapGeo.rotateX(Math.PI)
  const beaconCapMat = reg.mat(new T.MeshBasicMaterial({ color: 0xffd23f }))

  for (let i = 0; i < 10; i++) {
    const ring = new T.Mesh(standingRingGeo, standingRingMat)
    ring.visible = false
    scene.add(ring)
    standingRings.push(ring)

    const beacon = new T.Group()
    const beam = new T.Mesh(beaconBeamGeo, beaconBeamMat)
    beam.position.y = 1.02
    const crown = new T.Mesh(beaconCapGeo, beaconCapMat)
    crown.position.y = 1.82
    beacon.add(beam, crown)
    beacon.visible = false
    scene.add(beacon)
    standingBeacons.push(beacon)
  }

  // --- Cyan Basepath Runner Wake (1 instanced draw call when active) ---
  const wakePlaneGeo = reg.geo(new T.PlaneGeometry(1, 1))
  wakePlaneGeo.rotateX(-Math.PI / 2)
  const wakeMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0x35e8ff,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  )
  const runnerWakeMesh = new T.InstancedMesh(wakePlaneGeo, wakeMat, 4)
  runnerWakeMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  runnerWakeMesh.visible = false
  scene.add(runnerWakeMesh)

  // --- Fielder Windup & Spare-Attempt Aim Telegraph (hidden when !frame.windup) ---
  const aimPlaneGeo = reg.geo(new T.PlaneGeometry(1, 1))
  aimPlaneGeo.rotateX(-Math.PI / 2)
  const aimLaneMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xff8c2b,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  )
  const aimLaneMesh = new T.Mesh(aimPlaneGeo, aimLaneMat)
  aimLaneMesh.visible = false
  aimLaneMesh.renderOrder = 4
  scene.add(aimLaneMesh)

  const aimCenterMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffe484,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  )
  const aimCenterMesh = new T.Mesh(aimPlaneGeo, aimCenterMat)
  aimCenterMesh.visible = false
  aimCenterMesh.renderOrder = 5
  scene.add(aimCenterMesh)

  const aimReticleMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffa630,
      transparent: true,
      opacity: 0.92,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  const aimReticle = new T.Mesh(reg.geo(new T.RingGeometry(0.36, 0.56, low ? 14 : 24)), aimReticleMat)
  aimReticle.rotation.x = -Math.PI / 2
  aimReticle.visible = false
  aimReticle.renderOrder = 5
  scene.add(aimReticle)

  const aimDot = new T.Mesh(
    reg.geo(new T.CircleGeometry(0.15, low ? 10 : 16)),
    reg.mat(new T.MeshBasicMaterial({ color: 0xfff5c4, transparent: true, opacity: 0.9, depthWrite: false })),
  )
  aimDot.rotation.x = -Math.PI / 2
  aimDot.visible = false
  aimDot.renderOrder = 6
  scene.add(aimDot)

  // --- Readable Home-Plate Release Cue System (Phone-First Legibility) ---
  const cueGroup = new T.Group()
  cueGroup.position.set(0, 0.019, 0)
  scene.add(cueGroup)

  const lane = createLaneHud(scene,reg,textures)
  let batting = true
  /** How far through his windup the pitcher is. He holds the ball until it reaches 1. */
  let delivery: number | null = null
  let lockedPower: number | null = null
  let lockAge = 999
  let aimGlow = 0
  let currentAimStrip: number | null = null
  let plateShiftZ = 0
  let plateScaleZ = 1

  // --- Two-beat batting: the arrows own the first beat, the plate owns the second ---
  // The lane art builds these in order: bands, hot strip, ball edge, live tag, arrow outline, arrows, bloom, aim fan.
  const [bandMesh,hotMesh,edgeMesh,tagMesh,outlineMesh,arrowMesh,bloomMesh,fanGroup] = lane.hud.children as
    [LaneMesh,LaneMesh,LaneMesh,LaneMesh,LaneMesh,LaneMesh,LaneMesh,T.Group]
  const fanMeshes = fanGroup.children as LaneMesh[]
  const fanInk = fanMeshes.map(mesh => mesh.material.opacity)
  const pocketBands = createPocketBandSurface(reg)
  if (textures.bands) bandMesh.material.map = textures.bands
  outlineMesh.material.transparent = true
  const lanePlane = reg.geo(new T.PlaneGeometry(1,1)).rotateX(-Math.PI/2)
  const laneInk = (geo:T.BufferGeometry,y:number,order:number,additive = false) => {
    const mesh = new T.Mesh(geo,reg.mat(new T.MeshBasicMaterial({transparent:true,depthWrite:false,
      blending:additive ? T.AdditiveBlending : T.NormalBlending})))
    mesh.position.y = y
    mesh.renderOrder = order
    return mesh
  }
  const TARGET_Z = ARROW_TARGET_Z
  // A fixed line and ring mark the spot. A second ring closes on them with the ball.
  const targetBar = laneInk(lanePlane,.041,4)
  targetBar.position.z = TARGET_Z
  const ringGeo = reg.geo(new T.RingGeometry(.92,1,low ? 32 : 56)).rotateX(-Math.PI/2)
  const targetRing = laneInk(ringGeo,.043,4), closingRing = laneInk(ringGeo,.045,5)
  targetRing.position.z = closingRing.position.z = TARGET_Z
  targetRing.scale.setScalar(.62)
  // The ball's exact depth, drawn from rail to rail with a pointer into the callouts.
  const laserGlow = laneInk(lanePlane,.047,5), laserCore = laneInk(lanePlane,.05,6)
  laserGlow.position.x = laserCore.position.x = .03
  const pointerShape = new T.Shape()
  pointerShape.moveTo(1.24,-.17)
  pointerShape.lineTo(1.24,.17)
  pointerShape.lineTo(1.55,0)
  pointerShape.closePath()
  const laserTip = laneInk(reg.geo(new T.ShapeGeometry(pointerShape)).rotateX(-Math.PI/2),.055,8)
  const tabs = laneInk(lanePlane,.041,6), tabHot = laneInk(lanePlane,.039,5)
  tabs.material.map = textures.tabs ?? null
  tabs.visible = !!textures.tabs
  tabs.position.set(1.5+tabWidth/2,.041,-.15)
  tabs.scale.set(tabWidth,1,4.1)
  tabHot.position.x = 1.55+tabWidth/2
  lane.hud.add(targetBar,targetRing,closingRing,laserGlow,laserCore,laserTip,tabs,tabHot)

  // One frame and one arc of fence, moved to whatever the release would hit.
  const frameShape = new T.Shape()
  const corners = (path:T.Path,x:number,z:number) => path.moveTo(-x,-z).lineTo(x,-z).lineTo(x,z).lineTo(-x,z).closePath()
  corners(frameShape,2.56,2.71)
  const frameHole = new T.Path()
  corners(frameHole,2.2,2.35)
  frameShape.holes.push(frameHole)
  const rackGlow = laneInk(reg.geo(new T.ShapeGeometry(frameShape)).rotateX(-Math.PI/2),.06,2)
  const FENCE_ARC = .42
  const fenceGlow = laneInk(reg.geo(new T.CylinderGeometry(FENCE-.25,FENCE-.25,3.1,low ? 8 : 14,1,true,
    Math.PI-FENCE_ARC/2,FENCE_ARC)),1.55,2)
  fenceGlow.material.side = T.BackSide
  rackGlow.visible = fenceGlow.visible = false
  scene.add(rackGlow,fenceGlow)

  /** Runs after lane.update, synchronizing Step 1 arrows to frame.arrowTick and Step 2 plate/fan/rack targets to frame.plate. */
  const dressLane = (rv:ReleaseVisual,power:number|null,pulse:number,dt:number,frameTick:number,plate?:Frame['plate'],contactTickOpt?:number) => {
    rackGlow.visible = fenceGlow.visible = false
    currentAimStrip = null
    if (!lane.hud.visible) return
    // Smoothly slide & squeeze the painted plate bands as the ball reveals itself, settling before commit.
    const ct = contactTickOpt ?? CONTACT
    const revealEnd = Math.max(44, Math.min(rv.arrowTick - 6, ct - 48))
    const reveal = plate && frameTick > 0 ? T.MathUtils.smootherstep(frameTick, 18, revealEnd) : 0
    const paint = platePaint(ct, plate)
    const goalShiftZ = paint.shift * reveal
    const goalScaleZ = plate ? T.MathUtils.lerp(1, paint.scale, reveal) : 1
    if (dt > 0 && frameTick > 0) {
      const k = 1 - Math.exp(-dt * 18)
      plateShiftZ += (goalShiftZ - plateShiftZ) * k
      plateScaleZ += (goalScaleZ - plateScaleZ) * k
      if (Math.abs(goalShiftZ - plateShiftZ) < 0.002) plateShiftZ = goalShiftZ
      if (Math.abs(goalScaleZ - plateScaleZ) < 0.002) plateScaleZ = goalScaleZ
    } else {
      plateShiftZ = goalShiftZ
      plateScaleZ = goalScaleZ
    }
    const mapZ = (zLocal: number) => plateShiftZ + zLocal * plateScaleZ

    // Without a lock the plate still lights once the arrows are behind the current tick.
    const aiming = power !== null || rv.arrowDelta > 12
    aimGlow += ((aiming ? 1 : 0)-aimGlow)*(1-Math.exp(-dt*24))
    if (aiming && aimGlow > .985) aimGlow = 1
    const crossing = rv.inWindow
    const strip = rv.strip
    const color = rv.isDeadGap ? deadGapColor : timingColors[strip]
    if (crossing && aimGlow > .3) currentAimStrip = strip

    bandMesh.position.z = mapZ(-0.15)
    bandMesh.scale.set(2.4, 1, 4.1 * plateScaleZ)
    const pockets = plate?.pockets, stops = BAND_STOPS
    const showPockets = Boolean(pockets && pocketBands.texture && frameTick > 0 && reveal > 0.08)
    if (showPockets && pockets && pocketBands.texture) {
      pocketBands.draw(pockets, plate)
      if (bandMesh.material.map !== pocketBands.texture) {
        bandMesh.material.map = pocketBands.texture
        bandMesh.material.needsUpdate = true
      }
    } else if (textures.bands && bandMesh.material.map !== textures.bands) {
      bandMesh.material.map = textures.bands
      bandMesh.material.needsUpdate = true
    }
    bandMesh.material.opacity = .22+.78*aimGlow

    // Determine if current laser release offset lands strictly inside the bright rack pocket core
    const rackIdx: 0 | 1 | 2 | null = strip === 0 ? 0 : strip === 2 ? 1 : strip === 4 ? 2 : null
    const rackCenter = strip === 0 ? -RACK_SPACING : strip === 2 ? 0 : RACK_SPACING
    const pocketHalf = showPockets && pockets && rackIdx !== null ? clamp(pockets[rackIdx], 0.25, 9) : null
    const inPocket = pocketHalf === null ? !rv.isDeadGap : Math.abs(rv.releaseOffset - rackCenter) <= pocketHalf

    hotMesh.visible = crossing
    if (crossing) {
      if (pocketHalf !== null && inPocket) {
        const shapePlate = centeredPlate(plate)
        const rawLo = plateZForReleaseOffset(rackCenter - pocketHalf, shapePlate)
        const rawHi = plateZForReleaseOffset(rackCenter + pocketHalf, shapePlate)
        const pStart = mapZ(clamp(Math.min(rawLo, rawHi), stops[strip] + 0.02, stops[strip + 1] - 0.02))
        const pEnd = mapZ(clamp(Math.max(rawLo, rawHi), stops[strip] + 0.02, stops[strip + 1] - 0.02))
        hotMesh.position.z = (pStart + pEnd) * 0.5
        hotMesh.scale.set(2.39, 1, Math.max(0.05, pEnd - pStart))
      } else {
        const start = mapZ(stops[strip]), end = mapZ(stops[strip+1])
        hotMesh.position.z = (start+end)/2
        hotMesh.scale.set(2.39,1,end-start)
      }
      hotMesh.material.color.setHex(color)
    }
    hotMesh.material.opacity = (inPocket ? .92 : .22)*aimGlow
    edgeMesh.visible = false
    tabs.position.z = mapZ(-0.15)
    tabs.scale.set(tabWidth, 1, 4.1 * plateScaleZ)
    tabs.material.opacity = .22+.78*aimGlow
    // The signs change with the paint, or one of them would promise a homer that is not there.
    const signs = (showPockets && plate?.grounded ? textures.plainTabs : textures.tabs) ?? null
    if (tabs.material.map !== signs) {
      tabs.material.map = signs
      tabs.material.needsUpdate = true
    }
    tabHot.visible = crossing && aimGlow > .3
    if (tabHot.visible) {
      const start = mapZ(stops[strip]), end = mapZ(stops[strip+1])
      tabHot.position.z = (start+end)/2
      tabHot.scale.set(tabWidth+.02,1,Math.min(.86*plateScaleZ,end-start+.1*plateScaleZ))
      tabHot.material.color.setHex(color).lerp(auraWhite,inPocket ? .25+.25*pulse : .04)
      tabHot.material.opacity = inPocket ? 1 : .42
    }
    const laserZ = mapZ(rv.plateZ)
    laserCore.visible = laserGlow.visible = laserTip.visible = aimGlow > .3 && rv.plateZ < 2.1
    if (laserCore.visible) {
      laserCore.position.z = laserGlow.position.z = laserTip.position.z = laserZ
      // A dark edge keeps the white line sharp over the pale plate and the bright bands.
      laserCore.scale.set(2.62,1,.07)
      laserGlow.scale.set(2.62,1,.17)
      laserGlow.material.opacity = .9*aimGlow
      laserGlow.material.color.setHex(0x071a2e)
      laserTip.material.color.copy(auraWhite)
    }

    // The fan aims along the exact launch angle for releasing on f.tick + 1 (-18/0/+18 racks, -9/+9 HR).
    const showFan = aimGlow > .3 && rv.releaseOffset >= -68 && rv.releaseOffset <= 24
    fanGroup.visible = showFan
    if (showFan) {
      fanGroup.position.z = plateShiftZ
      fanGroup.rotation.y = rv.fanYaw
      const range = Math.min(1,.41/Math.max(.01,Math.abs(Math.sin(rv.fanYaw))))
      fanGroup.scale.z = range
      tagMesh.visible = !!textures.timing && !rv.isDeadGap
      if (tagMesh.visible) {
        tagMesh.position.set(-Math.sin(rv.fanYaw)*7.1*range,.062,plateShiftZ-Math.cos(rv.fanYaw)*7.1*range)
      }
      const certainty = crossing ? (inPocket ? 1 : .44) : .38
      for (let i=0;i<fanMeshes.length;i++) {
        fanMeshes[i].material.color.setHex(color)
        fanMeshes[i].material.opacity = fanInk[i]*certainty*aimGlow
      }
      tagMesh.material.opacity = crossing ? (inPocket ? 1 : .58) : .5
    } else {
      tagMesh.visible = false
    }
    if (crossing && aimGlow > .3) {
      if (rv.isHomerGap) {
        fenceGlow.visible = true
        fenceGlow.rotation.y = (strip === 1 ? 1 : -1)*Math.PI/8
        fenceGlow.material.opacity = .5+.2*pulse
        fenceGlow.material.color.setHex(0xffe45c)
      } else if (rv.targetBase !== null) {
        const c = centers[rv.targetBase-1]
        rackGlow.visible = true
        rackGlow.position.set(c.x,.06,c.z)
        rackGlow.rotation.y = Math.atan2(c.x,c.z)
        rackGlow.material.color.setHex(color)
        rackGlow.material.opacity = (inPocket ? .62+.3*pulse : .22)
      }
    }

    // Step 1. Seven clear arrows locked to frame.arrowTick (hidden on tick 0 ready screen so no orange shards float beside batter).
    const arrowDist = Math.abs(rv.arrowDelta)
    const sweet = 1-T.MathUtils.smoothstep(arrowDist,ARROW_PLATEAU_TICKS,ARROW_PLATEAU_TICKS+4)
    const rest = 1-aimGlow
    const arrowShow = frameTick > 0 ? T.MathUtils.smoothstep(frameTick, 8, 28) : 0
    arrowMesh.visible = outlineMesh.visible = bloomMesh.visible = arrowShow > 0.01
    if (arrowMesh.visible) {
      arrowMesh.material.color.setScalar(power === null ? 1+0.7*rest*(1-sweet) : 1).multiplyScalar(1-.62*aimGlow)
      arrowMesh.material.opacity = arrowShow * (1 - 0.55 * aimGlow)
      outlineMesh.material.opacity = arrowShow * (1 - 0.65 * aimGlow)
      bloomMesh.material.opacity *= arrowShow * (.15+.85*rest)
    }
    const show = arrowShow*rest*T.MathUtils.smoothstep(rv.arrowZ,-13.4,-11)
    targetBar.visible = targetRing.visible = closingRing.visible = show > .02
    if (show > .02) {
      targetBar.scale.set(2.4,1,.07+.09*sweet)
      targetBar.material.color.copy(auraGold).lerp(auraWhite,sweet)
      targetBar.material.opacity = show*(.62+.38*sweet)
      targetRing.material.color.copy(targetBar.material.color)
      targetRing.material.opacity = show*(.5+.5*sweet)
      const outside = Math.max(0,arrowDist-ARROW_PLATEAU_TICKS)
      closingRing.scale.setScalar(.62+Math.min(1.5,outside*.036)+(rv.arrowDelta > ARROW_PLATEAU_TICKS ? outside*.02 : 0))
      closingRing.material.color.copy(targetBar.material.color)
      // Once the current-tick plateau has passed the ring opens and fades instead of asking again.
      closingRing.material.opacity = show*(rv.arrowDelta > ARROW_PLATEAU_TICKS ? 1-T.MathUtils.smoothstep(rv.arrowDelta,ARROW_PLATEAU_TICKS,ARROW_PLATEAU_TICKS+10) : 1)
    }
  }
  const auraGold = new T.Color(0xffbf16)
  const auraWhite = new T.Color(0xfffcce)

  // Crisp inside-pitch danger ring + breaking-lane crimson streak (engages once pitch breaks inside at tick >= 42)
  const dangerMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xff2d44,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  const dangerPlate = new T.Mesh(reg.geo(new T.RingGeometry(0.74, 1.06, low ? 16 : 24)), dangerMat)
  dangerPlate.rotation.x = -Math.PI / 2
  dangerPlate.position.set(-0.96, 0.005, 0.18)
  dangerPlate.visible = false
  cueGroup.add(dangerPlate)

  const insideStreakMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xff2f46,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  )
  const insideStreak = new T.Mesh(reg.geo(new T.PlaneGeometry(0.38, 7.6)), insideStreakMat)
  insideStreak.rotation.x = -Math.PI / 2
  insideStreak.position.set(-0.54, 0.003, -3.55)
  insideStreak.visible = false
  cueGroup.add(insideStreak)

  // World-space Lean / Power segmented gauge arc around the batter's box (1 instanced draw call!)
  const leanSegGeo = reg.geo(new T.PlaneGeometry(0.24, 0.16))
  leanSegGeo.rotateX(-Math.PI / 2)
  const leanGaugeMat = reg.mat(
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false }),
  )
  const leanGaugeMesh = new T.InstancedMesh(leanSegGeo, leanGaugeMat, LEAN_SEGMENTS)
  leanGaugeMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  leanGaugeMesh.visible = false
  const leanBasePos: [number, number, number][] = []
  for (let i = 0; i < LEAN_SEGMENTS; i++) {
    const t = i / (LEAN_SEGMENTS - 1)
    const theta = Math.PI * 0.62 + t * Math.PI * 0.76
    const r = 1.65
    leanBasePos.push([-0.75 + Math.cos(theta) * r, 0.15 + Math.sin(theta) * r, -theta + Math.PI / 2])
  }
  cueGroup.add(leanGaugeMesh)

  // --- Bowling Ball + Ground Shadow + Approach Contrast Halo + Velocity Trail ---
  const ballGeo = reg.geo(new T.SphereGeometry(BALL_RADIUS,low ? 32 : 96,low ? 22 : 64))
  // Recessed finger sockets, including a sloped bevel and dark interior.
  const sockets = [new T.Vector3(-.22,.57,.79), new T.Vector3(.22,.57,.79),new T.Vector3(0,.09,1)]
  for (const axis of sockets) axis.normalize()
  const vertices = ballGeo.attributes.position
  const ballColors = new T.Float32BufferAttribute(new Float32Array(vertices.count*3),3)
  const unit = new T.Vector3()
  for (let i=0;i<vertices.count;i++) {
    unit.fromBufferAttribute(vertices,i).normalize()
    let depth = 0
    for (const axis of sockets) depth = Math.max(depth,1-T.MathUtils.smoothstep(unit.distanceTo(axis),.086,.177))
    const radius = BALL_RADIUS*(1-.22*depth)
    vertices.setXYZ(i,unit.x*radius,unit.y*radius,unit.z*radius)
    ballColors.setXYZ(i,1-depth,1-depth,1-depth)
  }
  ballGeo.setAttribute('color',ballColors)
  ballGeo.computeVertexNormals()
  const ballParams = {vertexColors:true,map:textures.ball ?? null,color:textures.ball ? 0xffffff : 0x08724e}
  const ballMat = reg.mat(low ? new T.MeshLambertMaterial(ballParams)
    : new T.MeshPhysicalMaterial({...ballParams,roughness:.23,metalness:.06,clearcoat:1,clearcoatRoughness:.115}))
  const ballMesh = new T.Mesh(ballGeo, ballMat)
  ballMesh.name = 'Live resin'
  ballMesh.castShadow = !low
  scene.add(ballMesh)

  // Gold eyelets on ivory, copper-red on obsidian. Preserve the stitched diffuse maps.
  const ferrules = new T.InstancedMesh(reg.geo(new T.TorusGeometry(.067,.008,5,20)),
    reg.mat(new T.MeshBasicMaterial({color:0xffc04d})),3)
  const ferrulePose = new T.Object3D()
  for(let i=0;i<sockets.length;i++) {
    ferrulePose.position.copy(sockets[i]).multiplyScalar(.384)
    ferrulePose.lookAt(sockets[i])
    ferrulePose.updateMatrix()
    ferrules.setMatrixAt(i,ferrulePose.matrix)
  }
  ballMesh.add(ferrules)
  ferrules.visible = false
  let selectedWeight:BallWeight = 12
  let previewWeight:BallWeight | undefined
  let frameWeight:BallWeight = 12
  const chooseBall = (weight:BallWeight) => {
    if (weight === selectedWeight) return
    selectedWeight = weight
    const heavy = weight === 16, flyer = weight === 8
    ferrules.visible = heavy || flyer
    ferrules.material.color.setHex(heavy ? 0xff4931 : 0xe5a332)
    ballMat.map = (heavy ? textures.anvil : flyer ? textures.flyer : textures.ball) ?? null
    ballMat.color.setHex(ballMat.map ? 0xffffff : heavy ? 0x211f2d : flyer ? 0xffedc7 : 0x08724e)
    if (ballMat instanceof T.MeshPhysicalMaterial) {
      ballMat.roughness = heavy ? .29 : flyer ? .36 : .23
      ballMat.metalness = heavy ? .12 : flyer ? .025 : .06
      ballMat.clearcoatRoughness = heavy ? .085 : flyer ? .18 : .115
    }
  }
  const setPitchPreview = (preview:PitchPreview|null) => {
    previewWeight = preview?.weight
    chooseBall(previewWeight ?? frameWeight)
    lane.preview(preview)
    if (prevTick<=0) pitcher.root.position.x = preview?.active || !batting ? -1.02 : 0
    if (preview?.active) {
      cueGroup.visible = ballHalo.visible = curve.visible = false
    }
  }
  const setPlayMode = (mode:'bat'|'pitch') => {
    batting = mode === 'bat'
    if (prevTick<=0) pitcher.root.position.x = batting ? 0 : -1.02
    if (batting) {
      setPitchPreview(null)
      if (prevTick<=0) {
        const rv0 = computeReleaseVisual(0, CONTACT)
        lane.update(rv0.hudZ,true,false)
        dressLane(rv0,null,0,0,0)
      }
    }
    else rackGlow.visible = fenceGlow.visible = lane.hud.visible = cueGroup.visible = ballHalo.visible = curve.visible = false
  }

  const ballShadow = new T.Mesh(
    reg.geo(new T.PlaneGeometry(BALL_RADIUS * 3.1, BALL_RADIUS * 3.1)),
    reg.mat(
      new T.MeshBasicMaterial({
        map: textures.shadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.82,
      }),
    ),
  )
  ballShadow.rotation.x = -Math.PI / 2
  ballShadow.position.y = 0.017
  scene.add(ballShadow)

  // Subtle ground highlight ring under the approaching ball for crisp separation against white batter jersey
  const ballHaloMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffe073,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  const ballHalo = new T.Mesh(
    reg.geo(new T.RingGeometry(BALL_RADIUS * 1.06, BALL_RADIUS * 1.46, low ? 14 : 24)),
    ballHaloMat,
  )
  ballHalo.rotation.x = -Math.PI / 2
  ballHalo.position.y = .061
  ballHalo.renderOrder = 7
  ballHalo.visible = false
  scene.add(ballHalo)

  // Tapered crossed ribbons share a single dynamic buffer. Alpha fades to the tail.
  const trailGeo = reg.geo(new T.BufferGeometry())
  const trailVertices = new T.Float32BufferAttribute(new Float32Array(TRAIL_COUNT*12),3)
  trailVertices.setUsage(T.DynamicDrawUsage)
  const trailColors = new T.Float32BufferAttribute(new Float32Array(TRAIL_COUNT*16),4)
  const trailIndices: number[] = []
  const trailPos: T.Vector3[] = []
  let trailHead = 0, trailSize = 0
  for (let i=0;i<TRAIL_COUNT;i++) {
    trailPos.push(new T.Vector3())
    for (let k=0;k<4;k++) {
      const j = 4*i+k
      trailColors.setXYZW(j,1,1,1,(1-i/TRAIL_COUNT)**1.45)
      if (i && k%2 === 0) trailIndices.push(j-4,j-3,j,j,j-3,j+1)
    }
  }
  trailGeo.setIndex(trailIndices)
  trailGeo.setAttribute('position',trailVertices)
  trailGeo.setAttribute('color',trailColors)
  const trailMat = reg.mat(new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  }))
  trailMat.forceSinglePass = true
  const trailMesh = new T.Mesh(trailGeo,trailMat)
  trailMesh.frustumCulled = trailMesh.visible = false
  scene.add(trailMesh)

  // Curve the oil highlight toward the indicated pocket. No hint on legacy frames.
  const curveGeo = reg.geo(new T.PlaneGeometry(.19,11,1,22))
  curveGeo.rotateX(-Math.PI/2)
  const curve = new T.Mesh(curveGeo,reg.mat(new T.MeshBasicMaterial({
    transparent:true,opacity:.53,depthWrite:false,
  })))
  curve.position.set(0,.015,-7.1)
  const zone = new T.Mesh(reg.geo(new T.RingGeometry(1.55,1.86,40)).rotateX(-Math.PI/2),
    reg.mat(new T.MeshBasicMaterial({color:0xffca64,transparent:true,opacity:.43,depthWrite:false})))
  curve.visible = zone.visible = false
  scene.add(curve,zone)
  let lastZone: Frame['pitchZone']

  // --- Actors: Batter + Bat + Swing Smear + Fallen Cap, Runner, Fielder, Pitcher ---
  const offensePalette = {
    jersey: 0xf7f2e4,
    pants: 0xe6e0d2,
    accent: 0x1d4e89,
    cap: 0x1d4e89,
    skin: 0xdca57c,
  }
  const defensePalette = {
    jersey: 0x172b45,
    pants: 0xd8dde5,
    accent: 0xc92a35,
    cap: 0xc92a35,
    skin: 0xd2976e,
    ringColor: 0xff7847,
  }

  const ump = createHumanoidRig(reg,textures,{
    role:'umpire', jersey:0x152537,pants:0x454e59,cap:0x0d1828,accent:0xeff0da,skin:0xb97250,
  },low)
  // Positioned behind left-back home plate in a low crouch so all 5 plate band labels (3B, HR, 2B, HR, 1B) stay clear at 1280x800 and 390x844.
  const UMP_HOME_X = -0.92
  const UMP_HOME_Z = 5.85
  ump.root.position.set(UMP_HOME_X,0,UMP_HOME_Z)
  ump.root.rotation.y = Math.PI
  ump.leftLeg.position.x = -.24
  ump.rightLeg.position.x = .24
  scene.add(ump.root)
  const officiate = (result: Frame['play'], seconds:number) => {
    const call = result?.result
    const grief = call === 'death' ? T.MathUtils.smoothstep(seconds,0,.58) : 0
    const point = call === 'whiff' || call === 'taken' || call === 'foul' || call === 'out'
      ? T.MathUtils.smoothstep(seconds,0,.154) : 0
    const stand = result ? T.MathUtils.smoothstep(seconds, 0, .18) : 0
    const crouch = 1 - stand
    if (call === 'death') {
      ump.root.position.x = T.MathUtils.lerp(UMP_HOME_X, 0.28, grief)
      ump.root.position.z = T.MathUtils.lerp(UMP_HOME_Z, 3.45, grief)
      ump.root.rotation.y = T.MathUtils.lerp(Math.PI, -3.02, grief)
    } else {
      ump.root.position.z = UMP_HOME_Z
      ump.root.rotation.y = Math.PI
    }
    ump.body.position.y = -0.10 * crouch
    ump.body.rotation.x = 0.28 * crouch
    ump.body.rotation.z = result ? 0 : .032*Math.sin(seconds*3.3)
    ump.leftLeg.rotation.set(-0.34 * crouch, 0, -0.34 * crouch)
    ump.rightLeg.rotation.set(-0.34 * crouch, 0, 0.34 * crouch)
    ump.head.rotation.x = .13 - .24 * crouch + grief*.65
    ump.rightArm.rotation.set(-.42*crouch-.19*stand-point*1.34-grief*1.11,0,point*.51-grief*.58)
    ump.leftArm.rotation.x = -.42*crouch-.18*stand-point*.59
    // Move the same cap between head and breast pocket.
    const parent = grief > 0 ? ump.body : ump.head
    if (ump.hat.parent !== parent) parent.add(ump.hat)
    ump.hat.position.set(.12*grief,grief ? 1.79-.55*grief : 0,.38*grief+.35*Math.sin(grief*Math.PI))
    ump.hat.rotation.x = grief*1.4
  }

  const batter = createHumanoidRig(reg, textures, {...offensePalette,role:'batter'}, low)
  batter.root.position.set(-1.28, 0, 0.24)
  batter.root.rotation.y = Math.PI * 0.52
  scene.add(batter.root)

  const slugger = createBatterActor(batter,reg,low)

  // Deadpan fallen baseball cap (shown on HBP death, zero gore)
  const fallenCap = createFallenCap(reg, low)
  const capShadow = new T.Mesh(
    reg.geo(new T.PlaneGeometry(0.7, 0.7)),
    reg.mat(
      new T.MeshBasicMaterial({
        map: textures.shadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
    ),
  )
  capShadow.rotation.x = -Math.PI / 2
  capShadow.position.y = 0.016
  scene.add(capShadow)
  capShadow.visible = false
  fallenCap.position.set(-1.32, 0, 0.62)
  fallenCap.rotation.set(0.06, 0.65, -0.08)
  fallenCap.visible = false
  scene.add(fallenCap)

  // Runner (continuous visibility across diamond & phone viewports)
  const runner = createHumanoidRig(
    reg,
    textures,
    { ...offensePalette, ringColor: 0x35e8ff, overheadMarker: true },
    low,
  )
  runner.root.name = 'Active runner'
  runner.root.traverse(o => {if(o!==runner.ring)o.layers.enable(AIM_LAYER)})
  runner.marker?.traverse(o => o.layers.disable(AIM_LAYER))
  runner.root.visible = false
  scene.add(runner.root)

  // Fielder + flying crimson cap for line-drive knockouts
  const fielder = createHumanoidRig(reg, textures, {...defensePalette,role:'fielder'}, low)
  fielder.root.name = 'Fielder'
  if (fielder.ring) fielder.ring.name = 'Fielder ring'
  fielder.root.position.set(5, 0, -18)
  scene.add(fielder.root)

  const fielderCap = new T.Group()
  const fCapCrownMat = reg.mat(
    low
      ? new T.MeshLambertMaterial({ color: 0xc92a35 })
      : new T.MeshStandardMaterial({ color: 0xc92a35, roughness: 0.7, metalness: 0.05 }),
  )
  const fCapBrimMat = reg.mat(
    low
      ? new T.MeshLambertMaterial({ color: 0x8c1620 })
      : new T.MeshStandardMaterial({ color: 0x8c1620, roughness: 0.66, metalness: 0.06 }),
  )
  const fCapBtnMat = reg.mat(new T.MeshBasicMaterial({ color: 0xffefd2 }))
  const fCapCrown = new T.Mesh(
    reg.geo(new T.SphereGeometry(0.21, low ? 10 : 14, low ? 8 : 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    fCapCrownMat,
  )
  fCapCrown.scale.set(1.0, 0.78, 1.08)
  fCapCrown.position.y = 0.01
  const fCapBrim = new T.Mesh(
    reg.geo(new T.CylinderGeometry(0.19, 0.2, 0.024, low ? 10 : 14, 1, false, -0.9, 1.8)),
    fCapBrimMat,
  )
  fCapBrim.position.set(0, 0.02, 0.14)
  fCapBrim.rotation.x = 0.08
  const fCapBtn = new T.Mesh(reg.geo(new T.SphereGeometry(0.025, 6, 6)), fCapBtnMat)
  fCapBtn.position.set(0, 0.175, 0)
  fielderCap.add(fCapCrown, fCapBrim, fCapBtn)
  fielderCap.visible = false
  scene.add(fielderCap)

  const fielderCapShadow = new T.Mesh(
    reg.geo(new T.PlaneGeometry(0.68, 0.68)),
    reg.mat(
      new T.MeshBasicMaterial({
        map: textures.shadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.64,
      }),
    ),
  )
  fielderCapShadow.rotation.x = -Math.PI / 2
  fielderCapShadow.position.y = 0.017
  fielderCapShadow.visible = false
  scene.add(fielderCapShadow)

  // Pitcher at top of center lane
  const pitcher = createPitcherActor(scene, reg, textures, low)

  // --- 3 Pooled Base Occupant Slots (1st / 2nd / 3rd: Living Baserunner OR Deadpan Memorial Cap) ---
  const mourningRingGeo = reg.geo(new T.RingGeometry(0.32, 0.48, low ? 14 : 22))
  mourningRingGeo.rotateX(-Math.PI / 2)
  const mourningRingMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xb92232,
      transparent: true,
      opacity: 0.82,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  const baseCapShadowGeo = reg.geo(new T.PlaneGeometry(0.68, 0.68))
  baseCapShadowGeo.rotateX(-Math.PI / 2)
  const baseCapShadowMat = reg.mat(
    new T.MeshBasicMaterial({
      map: textures.shadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.66,
    }),
  )

  const baseSpecs: {
    base: Base
    localX: number
    localZ: number
    tuckX: number
    tuckZ: number
    nextTarget: [number, number]
  }[] = [
    // Positioned cleanly beside each white base bag outside the pin deck (zero pin clipping)
    { base: 1, localX: -1.25, localZ: 2.52, tuckX: -1.8, tuckZ: 2.88, nextTarget: [0, -24] },
    { base: 2, localX: -1.35, localZ: 2.58, tuckX: -1.95, tuckZ: 2.92, nextTarget: [-12, -12] },
    { base: 3, localX: 1.25, localZ: 2.52, tuckX: 1.8, tuckZ: 2.88, nextTarget: [0, 0] },
  ]

  const baseSlots: BaseOccupantSlot[] = []
  for (let i = 0; i < baseSpecs.length; i++) {
    const spec = baseSpecs[i]
    const c = center(spec.base)
    const yaw = -Math.atan2(c.x, -c.z)
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)

    const restX = c.x + spec.localX * cos + spec.localZ * sin
    const restZ = c.z - spec.localX * sin + spec.localZ * cos
    const tuckX = c.x + spec.tuckX * cos + spec.tuckZ * sin
    const tuckZ = c.z - spec.tuckX * sin + spec.tuckZ * cos
    const facingYaw = Math.atan2(spec.nextTarget[0] - restX, spec.nextTarget[1] - restZ)

    const living = createHumanoidRig(
      reg,
      textures,
      { ...offensePalette, ringColor: 0xffd54a },
      low,
    )
    living.root.position.set(restX, 0, restZ)
    living.root.rotation.y = facingYaw
    living.root.visible = false
    living.root.userData.bag = spec.base
    scene.add(living.root)

    // Solemn deadpan fallen baseball cap resting inside a subtle crimson mourning ring
    const memorial = new T.Group()
    const cap = createFallenCap(reg, low)
    cap.rotation.set(0.05, facingYaw + 0.55, -0.06)
    cap.position.y = 0.015
    memorial.add(cap)

    const mShadow = new T.Mesh(baseCapShadowGeo, baseCapShadowMat)
    mShadow.position.y = 0.018
    memorial.add(mShadow)

    const mRing = new T.Mesh(mourningRingGeo, mourningRingMat)
    mRing.position.y = 0.022
    memorial.add(mRing)

    memorial.position.set(restX, 0, restZ)
    memorial.visible = false
    scene.add(memorial)

    baseSlots.push({
      base: spec.base,
      living,
      memorial,
      restX,
      restZ,
      tuckX,
      tuckZ,
      facingYaw,
      state: 'empty',
    })
  }

  // --- Impact Particle Pool (1 draw call) & Shockwaves ---
  const particles: Particle[] = []
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push({
      active: false,
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      life: 1,
      size: 0.1,
      color: 0xffffff,
    })
  }
  const particleMesh = new T.InstancedMesh(
    reg.geo(new T.BoxGeometry(.058,.067,.215)),
    reg.mat(new T.MeshBasicMaterial({ color: 0xffffff })),
    PARTICLE_COUNT,
  )
  particleMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  particleMesh.visible = false
  scene.add(particleMesh)

  // Soft alpha sprites for low clay clouds, plus an additive contact hot spot.
  const puffGeo = reg.geo(new T.PlaneGeometry(1,1))
  const puffCount = low ? 7 : 19
  const puffs = Array.from({length:puffCount},()=>({x:0,z:0,age:1,clay:0,dx:0,dz:0}))
  const dust = new T.InstancedMesh(puffGeo,reg.mat(new T.MeshBasicMaterial({
    alphaMap:textures.falloff,transparent:true,depthWrite:false,opacity:.57,side:T.DoubleSide,
  })),puffCount)
  dust.material.forceSinglePass = true
  dust.instanceMatrix.setUsage(T.DynamicDrawUsage)
  dust.visible = false
  const flash = new T.Mesh(puffGeo,reg.mat(new T.MeshBasicMaterial({
    alphaMap:textures.falloff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  })))
  flash.rotation.x = -.68
  flash.visible = false
  let puffHead = 0, flashAge = 1
  const impact = (x:number,y:number,z:number,clay=0,yaw=0) => {
    if (!clay) {
      flashAge = 0
      flash.position.set(x,y,z)
      flash.visible = true
    }
    for(let i=0;i<(low ? 2 : 4);i++) {
      const p = puffs[puffHead]
      puffHead = (puffHead+1)%puffCount
      p.age = 0
      p.clay = clay
      const spread = clay ? .28 : .88
      p.x = x+(nextRand()-.5)*spread
      p.z = z+(nextRand()-.5)*spread
      const direction = yaw+(nextRand()-.5)*1.2
      p.dx = clay ? -Math.sin(direction)*clay : .39
      p.dz = clay ? -Math.cos(direction)*clay : .13
    }
  }
  dust.frustumCulled = particleMesh.frustumCulled = runnerWakeMesh.frustumCulled = false
  scene.add(dust,flash)
  const shockwaves: Shockwave[] = []
  const waveGeo = reg.geo(new T.RingGeometry(0.9, 1.0, low ? 16 : 28))
  waveGeo.rotateX(-Math.PI / 2)
  for (let i = 0; i < 6; i++) {
    const mat = reg.mat(
      new T.MeshBasicMaterial({
        color: 0xffe484,
        transparent: true,
        opacity: 0,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    const mesh = new T.Mesh(waveGeo, mat)
    mesh.visible = false
    scene.add(mesh)
    shockwaves.push({ mesh, mat, age: 1, life: 1, maxScale: 3 })
  }

  // --- Scratch Math Objects (Zero Per-Frame GC Allocations) ---
  const dummy = new T.Object3D()
  const tmpQuat = new T.Quaternion()
  const tmpUp = new T.Vector3()
  const tmpAxis = new T.Vector3()
  const tmpStepQuat = new T.Quaternion()
  const tmpCol = new T.Color()

  // --- Persistent Play Animation State ---
  let prevTick = -1
  let coastSteps = 0, previousCoast = 0
  let prevBallX = 0
  let prevBallZ = -14
  let prevRunnerX = 0
  let prevRunnerZ = 0
  let prevFielderX = 5
  let prevFielderZ = -18
  let runnerYaw = Math.PI * .75
  let fielderYaw = 0
  let aimShot: AimShot | null = null
  let fielderStride = 0
  let hasSwung = false
  let swingAge = 999
  let hasContact = false
  let contactTick = 0
  let contactAge = 999
  let contactQuality = 0
  let contactPower = 0
  let isCleanExit = false
  let fireworkBurstIdx = 0
  let lastAftermathSec = -1
  let fielderKoActive = false
  let fielderKoTick = -1
  let fielderKoAge = 0
  const fielderKoPos = new T.Vector3()
  const fielderKoDir = new T.Vector3(0, 0, -1)
  let pachinkoCombo = 0
  let diveActive = false
  let diveTick = 0
  let diveQuality: 'perfect' | 'early' = 'early'
  let braveDodgeTick = -1
  let popupActive = false
  let hasCaught = false
  let catchAge = 999
  let isDead = false
  let pickupAge = 999
  let returnAge = 999
  let foulFlashSide: -1 | 0 | 1 = 0
  let foulFlashAge = 999
  let celebrateAge = 999
  let particleSeed = 5151
  let lastBoard: BoardState = { runs: 0, outs: 0, strikes: 0, deaths: 0, batter: 1 }
  let lastStandingMask = 0x3ff

  const nextRand = () => {
    particleSeed = (particleSeed * 16807) % 2147483647
    return (particleSeed - 1) / 2147483646
  }

  const spawnBurst = (
    x: number,
    y: number,
    z: number,
    count: number,
    speed: number,
    colorA: number,
    colorB: number,
    dirX = 0, dirZ = 0,
  ) => {
    let spawned = 0
    for (let i = 0; i < PARTICLE_COUNT && spawned < count; i++) {
      const p = particles[i]
      if (p.active) continue
      const ang = nextRand() * Math.PI * 2
      const spd = speed * (0.45 + nextRand() * 0.85)
      p.active = true
      p.x = x
      p.y = y
      p.z = z
      p.vx = Math.cos(ang) * spd + dirX
      p.vy = speed * (0.24 + nextRand() * 0.52)
      p.vz = Math.sin(ang) * spd + dirZ
      p.age = 0
      p.life = 0.28 + nextRand() * 0.26
      p.size = 0.65 + nextRand() * 0.85
      p.color = spawned % 2 === 0 ? colorA : colorB
      spawned++
    }
  }

  const scuff = (x:number,z:number,yaw:number,strength:number) => {
    impact(x,.07,z,strength,yaw)
    spawnBurst(x,.06,z,low ? 2 : 4,1.6*strength,0x9f4b25,0xf9c488,
      -Math.sin(yaw)*strength*1.75,-Math.cos(yaw)*strength*1.75)
  }
  const runnerMotion = createRunnerActor(runner,scuff)

  const spawnShockwave = (x: number, z: number, color: number, maxScale: number, life = 0.34) => {
    for (let w=0;w<shockwaves.length;w++) {
      const sw = shockwaves[w]
      if (sw.age >= sw.life) {
        sw.mesh.position.set(x, 0.028, z)
        sw.mat.color.setHex(color)
        sw.age = 0
        sw.life = life
        sw.maxScale = maxScale
        sw.mesh.visible = true
        return
      }
    }
  }

  // Recycle hats and quick impact pulses across cascades.
  const flights = Array.from({length:20},()=>({x:0,y:0,z:0,age:1,sign:1,seat:-1,tick:-1}))
  const souvenirs = new T.InstancedMesh(createSouvenirGeometry(reg),
    reg.mat(new T.MeshLambertMaterial({vertexColors:true})),flights.length)
  const rings = new T.InstancedMesh(reg.geo(new T.RingGeometry(.942,1,30)),
    reg.mat(new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true,opacity:.56,depthWrite:false})),flights.length*2)
  souvenirs.name = 'Flying souvenirs'
  rings.name = 'Pachinko impacts'
  souvenirs.frustumCulled = rings.frustumCulled = false
  souvenirs.count = rings.count = 0
  scene.add(souvenirs,rings)
  let flightHead = 0
  const fanHit = (seat:number,tick:number,x:number,y:number,z:number) => {
    for (let i=0;i<flights.length;i++) {
      if (flights[i].seat===seat && flights[i].tick===tick) return
    }
    stadium.hitFan(seat,tick)
    pachinkoCombo++
    const f = flights[flightHead]
    flightHead = (flightHead+1)%flights.length
    f.x=x
    f.y=y
    f.z=z
    f.tick=tick
    f.seat=seat
    f.age=0
    f.sign=seat%2 ? -1 : 1
    const colA = pachinkoCombo >= 3 ? 0xff4568 : pachinkoCombo === 2 ? 0xff9f2e : 0xffda38
    const colB = pachinkoCombo >= 3 ? 0xfff5b0 : 0xff2241
    spawnBurst(x,y,z,low ? 6 : Math.min(16, 9 + pachinkoCombo * 2),5.8 + pachinkoCombo * 0.45,colA,colB)
  }
  const updateFlights = (dt:number) => {
    let caps=0, waves=0
    for(let i=0;i<flights.length;i++) {
      const f=flights[i]
      if (f.age>=.75) continue
      const t = f.age += dt
      dummy.position.set(f.x+f.sign*2*t,f.y+8*t-10*t*t,f.z+1.46*t)
      dummy.rotation.set(t*10,t*7*f.sign,t*4)
      dummy.scale.setScalar(1.27*(1-T.MathUtils.smoothstep(t,.54,.75)))
      dummy.updateMatrix()
      souvenirs.setMatrixAt(caps++,dummy.matrix)
      if (t>.18) continue
      dummy.position.set(f.x,f.y,f.z)
      dummy.rotation.set(-.43,Math.atan2(-f.x,-f.z),0)
      for (let j=0;j<2;j++) {
        dummy.scale.setScalar((.27+4.68*t)*(j===0 ? 1 : .73))
        dummy.updateMatrix()
        rings.setMatrixAt(waves,dummy.matrix)
        rings.setColorAt(waves++,tmpCol.setHex(j===0 ? 0xff2445 : 0xffdf3d))
      }
    }
    souvenirs.count=caps
    rings.count=waves
    if (caps) souvenirs.instanceMatrix.needsUpdate=true
    if (waves) {
      rings.instanceMatrix.needsUpdate=true
      rings.instanceColor!.needsUpdate=true
    }
  }

  const crew = createGroundCrew(scene,reg,textures,low,offensePalette,batter,baseSlots)
  const setInning = (inning: Inning): void => {
    crew.sync(inning)
    stadium.caps.count = Math.min(9,inning.deaths.length)
    for (let i = 0; i < baseSlots.length; i++) {
      const slot = baseSlots[i]
      const occupant = inning.bases[i] ?? null
      if (occupant === null) {
        slot.state = 'empty'
        slot.living.root.visible = false
        slot.memorial.visible = false
      } else if (inning.deaths.includes(occupant)) {
        slot.state = 'dead'
        crew.seated(i)
      } else {
        slot.state = 'living'
        const r = slot.living
        r.root.position.set(slot.restX,0,slot.restZ)
        r.root.rotation.y = slot.facingYaw
        r.hat.visible = true
        if (r.ring) r.ring.visible = true
        r.body.rotation.set(.14,0,0)
        r.leftArm.rotation.set(-.38,0,0)
        r.rightArm.rotation.set(-.38,0,0)
        r.leftLeg.rotation.set(0,0,0)
        r.rightLeg.rotation.set(0,0,0)
        r.head.rotation.set(0,0,0)
        r.shadow.position.z = 0
        r.shadow.scale.setScalar(1)
        slot.living.root.visible = true
        slot.memorial.visible = false
      }
    }
  }

  const renderBoardSurface = () => {
    if (lastBoard.line && lineScoreSurface.texture) {
      if (sbFaceMat.map !== lineScoreSurface.texture) {
        sbFaceMat.map = lineScoreSurface.texture
        sbFaceMat.needsUpdate = true
      }
      lineScoreSurface.draw(lastBoard, lastBoard.line, lastStandingMask)
    } else {
      if (textures.scoreboard && sbFaceMat.map !== textures.scoreboard) {
        sbFaceMat.map = textures.scoreboard
        sbFaceMat.needsUpdate = true
      }
      textures.scoreboardSurface?.draw(lastBoard, lastStandingMask)
    }
  }

  const setBoard = (board: BoardState): void => {
    lastBoard = { ...board }
    if(!aimShot)renderBoardSurface()
  }

  const setStakes = (stakes: Stakes): void => {
    stakesTension = clamp(stakes.tension, 0, 1)
    stakesRage = clamp(stakes.rage, 0, 1)
    pitcher.setStakesRage(stakesRage)
    if (!isDead) stadium.updateCrowd(0, prevTick > 0 ? prevTick : 0, stakesTension)
  }

  const triggerFielderKo = (pos: Vec, dir: Vec | undefined, tick: number, animTick: number) => {
    fielderKoActive = true
    fielderKoTick = tick
    fielderKoAge = Math.max(0, (animTick - tick) / HZ)
    fielderKoPos.set(pos.x, 0, pos.z)
    const dx = dir?.x ?? 0
    const dz = dir?.z ?? -1
    const dl = Math.hypot(dx, dz)
    if (dl > 1e-4) fielderKoDir.set(dx / dl, 0, dz / dl)
    else fielderKoDir.set(0, 0, -1)
    fielder.hat.visible = false
    if (fielder.ring) fielder.ring.visible = false
    fielderCap.visible = true
    fielderCapShadow.visible = true
    const koYaw = Math.atan2(fielderKoDir.x, fielderKoDir.z)
    impact(pos.x, 0.3, pos.z, 1.65, koYaw)
    spawnBurst(
      pos.x,
      0.45,
      pos.z,
      low ? 6 : 12,
      6.4,
      0x3da84a,
      0xd99252,
      fielderKoDir.x * 3.8,
      fielderKoDir.z * 3.8,
    )
    spawnShockwave(pos.x, pos.z, 0xffe45c, 3.4, 0.38)
    spawnShockwave(pos.x, pos.z, 0xff523b, 2.2, 0.28)
    effects.triggerFielderHit({ x: pos.x, y: 1.0, z: pos.z }, fielderKoDir)
  }

  const updateFielderKo = (t: number) => {
    const safeT = Math.max(0, t)
    const TUMBLE = 0.35
    const u = clamp(safeT / TUMBLE, 0, 1)
    const ease = 1 - Math.pow(1 - u, 2.4)
    const dist = ease * 2.15
    const arcY = Math.sin(u * Math.PI) * 0.88
    const afterT = Math.max(0, safeT - TUMBLE)
    const bounceY = afterT > 0 ? Math.abs(Math.sin(afterT * 16)) * Math.exp(-afterT * 10) * 0.14 : 0
    const koYaw = Math.atan2(fielderKoDir.x, fielderKoDir.z)
    const fx = fielderKoPos.x + fielderKoDir.x * dist
    const fz = fielderKoPos.z + fielderKoDir.z * dist

    fielder.root.visible = true
    fielder.root.position.set(fx, arcY + bounceY, fz)
    fielder.root.rotation.set(0, koYaw, 0)
    const fall = clamp(u * 1.18, 0, 1)
    const airLift = Math.sin(u * Math.PI) * 0.85
    const airStride = Math.sin(u * Math.PI * 2.5)
    sprawl(fielder, fall, airLift, airStride)
    fielder.body.rotation.x += Math.sin(u * Math.PI) * 0.35
    fielder.body.rotation.z = Math.sin(u * Math.PI) * 0.45
    fielder.shadow.position.y = 0.02 - (arcY + bounceY)
    const shAtten = 1 / (1 + (arcY + bounceY) * 0.45)
    fielder.shadow.scale.set((1 + 0.64 * fall) * shAtten, (1 + 1.27 * fall) * shAtten, 1)

    // Flying crimson cap spinning out through the air and bouncing once on the infield grass
    const px = -fielderKoDir.z
    const pz = fielderKoDir.x
    const capVx = fielderKoDir.x * 4.8 + px * 2.1
    const capVz = fielderKoDir.z * 4.8 + pz * 2.1
    const tFlight = Math.min(safeT, 1.18)
    let capY = 0.045
    if (safeT < 0.865) {
      capY = Math.max(0.045, 1.82 + 4.8 * safeT - 8.0 * safeT * safeT)
    } else if (safeT < 1.18) {
      const b = (safeT - 0.865) / 0.315
      capY = 0.045 + Math.sin(b * Math.PI) * 0.42
    }
    const capX = fielderKoPos.x + capVx * tFlight
    const capZ = fielderKoPos.z + capVz * tFlight
    fielderCap.visible = true
    fielderCap.position.set(capX, capY, capZ)
    if (safeT < 1.18) {
      fielderCap.rotation.set(safeT * 13.5, safeT * 9.2 + koYaw, safeT * 10.4)
    } else {
      fielderCap.rotation.set(Math.PI - 0.14, 1.18 * 9.2 + koYaw, 0.12)
    }
    fielderCapShadow.visible = true
    fielderCapShadow.position.set(capX, 0.017, capZ)
    const capShScale = 1 / (1 + capY * 0.32)
    fielderCapShadow.scale.setScalar(capShScale)

    // Subtle comic spinning dizzy stars above the unconscious fielder's head
    const headX = fx + fielderKoDir.x * 1.72
    const headZ = fz + fielderKoDir.z * 1.72
    effects.updateFielderStars(safeT >= 0.25, headX, 0.72 + arcY + bounceY, headZ, safeT)
  }

  const FIREWORK_SPOTS: readonly [number, number, number][] = [
    [-12, 22, -45],
    [13, 24, -46],
    [0, 26, -48],
    [-20, 19, -43],
    [20, 20, -44],
    [-6, 25, -49],
    [7, 23, -47],
    [0, 21, -44],
  ]

  const launchFireworkVolley = (idx: number) => {
    const spot = FIREWORK_SPOTS[idx % FIREWORK_SPOTS.length]
    effects.triggerFireworks(spot[0], spot[1], spot[2], idx)
  }

  const resetPlayVisuals = (frame: Frame) => {
    crew.clear()
    fieldIdentity.reset()
    effects.reset()
    pitcher.reset()
    ump.root.position.set(UMP_HOME_X, 0, UMP_HOME_Z)
    ump.root.rotation.y = Math.PI
    plateShiftZ = 0
    plateScaleZ = 1
    batter.hat.visible = slugger.bat.visible = true
    batter.root.rotation.y = Math.PI*.52
    batter.leftArm.rotation.set(0,0,0)
    batter.rightArm.rotation.set(0,0,0)
    batter.leftLeg.rotation.set(0,0,0)
    batter.rightLeg.rotation.set(0,0,0)
    batter.head.rotation.set(0,0,0)
    batter.shadow.scale.setScalar(1)
    batter.shadow.position.z = 0
    fielderKoActive = false
    fielderKoTick = -1
    fielderKoAge = 0
    fielderCap.visible = fielderCapShadow.visible = false
    fielder.hat.visible = true
    if (fielder.ring) fielder.ring.visible = true
    fielder.root.position.set(frame.fielder.x, frame.fielder.y, frame.fielder.z)
    fielder.root.rotation.set(0, 0, 0)
    fielder.body.rotation.set(0, 0, 0)
    fielder.body.position.set(0, 0, 0)
    fielder.head.rotation.set(0, 0, 0)
    fielder.leftLeg.rotation.set(0, 0, 0)
    fielder.rightLeg.rotation.set(0, 0, 0)
    fielder.leftArm.rotation.set(0, 0, 0)
    fielder.rightArm.rotation.set(0, 0, 0)
    fielder.shadow.position.set(0, 0.02, 0)
    fielder.shadow.scale.setScalar(1)
    isCleanExit = false
    fireworkBurstIdx = 0
    lastAftermathSec = -1
    coastSteps = 0
    for(let i=0;i<flights.length;i++) {
      flights[i].age = 1
      flights[i].seat = -1
    }
    lockedPower = null
    lockAge = 999
    aimGlow = 0
    currentAimStrip = null
    hasSwung = false
    swingAge = 999
    hasContact = false
    contactTick = 0
    contactAge = 999
    contactQuality = 0
    contactPower = 0
    pachinkoCombo = 0
    runnerMotion.reset()
    diveActive = false
    diveTick = 0
    diveQuality = 'early'
    braveDodgeTick = -1
    popupActive = false
    hasCaught = false
    catchAge = 999
    isDead = false
    pickupAge = 999
    returnAge = 999
    foulFlashSide = 0
    foulFlashAge = 999
    celebrateAge = 999
    fallenCap.visible = capShadow.visible = false
    trailMesh.visible = false
    trailSize = 0
    batter.root.visible = true
    runner.root.visible = false
    runner.body.rotation.x = 0
    runner.body.position.set(0,0,0)
    runner.shadow.position.z = 0
    runner.head.rotation.x = 0
    runner.shadow.scale.set(1, 1, 1)
    runnerWakeMesh.visible = false
    aimLaneMesh.visible = false
    aimCenterMesh.visible = false
    aimReticle.visible = false
    aimDot.visible = false
    ballHalo.visible = false
    dangerPlate.visible = false
    insideStreak.visible = false
    ballMesh.quaternion.identity()
    stadium.updateCrowd(0, 0, stakesTension)
    prevBallX = frame.ball.x
    prevBallZ = frame.ball.z
    prevRunnerX = frame.runner.x
    prevRunnerZ = frame.runner.z
    prevFielderX = frame.fielder.x
    prevFielderZ = frame.fielder.z
    fielderStride = 0
    flashAge = 1
    flash.visible = false
    for (const p of puffs) p.age = 1
    for (const p of particles) p.active = false
    for (let w=0;w<shockwaves.length;w++) {
      const sw = shockwaves[w]
      sw.age = sw.life
      sw.mesh.visible = false
    }
    runnerYaw = Math.PI * .75
    fielderYaw = 0
  }

  const triggerDive = (frame: Frame, quality: 'perfect' | 'early') => {
    diveActive = true
    diveTick = frame.dive?.tick ?? frame.tick
    diveQuality = quality
  }

  const centers = [center(1),center(2),center(3)]
  const lockPower = (power:number,frame:Frame) => {
    lockedPower = clamp(power,0,1)
    lockAge = 0
    spawnShockwave(frame.ball.x,frame.ball.z,0xffcd29,lockedPower >= .95 ? 2.15 : 1.45,.30)
    if (lockedPower >= .95) {
      spawnShockwave(batter.root.position.x,batter.root.position.z,0xfff2a6,1.65,.28)
    }
  }
  const activeStanding = new Array<Pin>(10)
  const lights = new Uint8Array(MAX_PINS).fill(1)
  /** Bowling windup: crouch, backswing, then the whip forward. Leaves the ball's place in his hand in `tmpUp`. */
  const bowlingPose = (wProgress: number) => {
    const crouch = .18 + T.MathUtils.smoothstep(wProgress,.36,.95)*.39
    const armAngle = -.25+T.MathUtils.smoothstep(wProgress,0,.63)*1.62
      -T.MathUtils.smoothstep(wProgress,.63,1)*2.38
    fielder.root.rotation.y = fielderYaw
    fielder.body.rotation.x = crouch
    fielder.body.position.y = -crouch * 0.12
    fielder.rightArm.rotation.x = armAngle
    fielder.leftArm.rotation.x = -0.35 - Math.sin(wProgress * Math.PI) * 0.55
    fielder.leftLeg.rotation.x = -0.34 * wProgress
    fielder.rightLeg.rotation.x = 0.28 * wProgress
    // Anchor the ball to the actual swinging hand even while the torso bends.
    tmpUp.set(0,-.79,.08)
    fielder.rightArm.localToWorld(tmpUp)
  }
  /** Where in the windup he waits while the player points. Ball behind him, or out in front when there are pins at his back to see. */
  const drawnBack = (aim: AimShot) => (aim.half > 1.1 || aim.near < 1.3 ? .93 : .63) - .1*aim.left
  /** Feet either side of the line, so the ball leaves his hand from where it really is. */
  const standBehind = ({from, angle}: AimShot) => {
    const sin = Math.sin(angle), cos = Math.cos(angle)
    fielder.root.position.set(from.x-sin*.62-cos*.36, 0, from.z-cos*.62+sin*.36)
  }
  const showBody = (aim: AimShot) => {
    for (const {base,living} of baseSlots) living.root.traverse((o) => {
      if (o === living.ring) return
      if (aim.body && base === aim.base) o.layers.enable(AIM_LAYER)
      else o.layers.disable(AIM_LAYER)
    })
  }
  const setAim = (aim: AimShot | null, picture?:Frame) => {
    if (aim && !aimShot) showBody(aim)
    if (!aim && aimShot) renderBoardSurface()
    aimShot = aim
    if (!aim || !picture) return
    const {x,z,heading}=approach(picture,aim.base,aim.run)
    runner.root.position.set(x,0,z)
    runner.root.rotation.y=heading
    runner.root.visible=true
    const stride=Math.hypot(picture.runner.x-prevRunnerX,picture.runner.z-prevRunnerZ)
    runnerMotion.move(picture,stride,-1,false)
    prevRunnerX=picture.runner.x
    prevRunnerZ=picture.runner.z
    fielderYaw = aim.angle
    standBehind(aim)
    const age=aim.drawTick===undefined?0:(picture.coastTick??picture.tick)-aim.drawTick
    const progress=Math.min(1,age/RELAY_DRAW)
    bowlingPose(T.MathUtils.lerp(drawnBack(aim),1,progress))
    if(age<RELAY_DRAW){
      ballMesh.position.set(tmpUp.x,Math.max(BALL_RADIUS,tmpUp.y),tmpUp.z)
    }else{
      returnAge=(age-RELAY_DRAW)/HZ
      const follow=clamp(returnAge/.38,0,1)
      fielder.body.rotation.x*=1-.64*follow
      fielder.rightArm.rotation.x-=.52*Math.sin(follow*Math.PI)
      const {x,y,z}=picture.ball
      const dx=x-prevBallX,dz=z-prevBallZ,d=Math.hypot(dx,dz)
      if(d>.0001)ballMesh.quaternion.premultiply(tmpStepQuat.setFromAxisAngle(tmpAxis.set(dz/d,0,-dx/d),d/BALL_RADIUS))
      ballMesh.position.set(x,y,z)
    }
    prevBallX=picture.ball.x
    prevBallZ=picture.ball.z
  }

  const update = (frame: Frame): void => {
    // Only reset on a genuine new pitch (tick drops or returns to 0), never during post-play coast()
    const isReset = prevTick < 0 || frame.tick < prevTick || (frame.tick === 0 && prevTick > 0)
    if (isReset) resetPlayVisuals(frame)

    const dtTicks = isReset ? 1 : Math.max(0, Math.min(12, frame.tick - prevTick))
    if (!isReset && dtTicks === 0 && frame.play) coastSteps++
    const dt = frame.coastTick ? Math.max(0,frame.coastTick-frame.tick-previousCoast)/120
      : dtTicks > 0 ? dtTicks / 120 : frame.play ? 1 / 60 : 0
    previousCoast = frame.coastTick ? frame.coastTick-frame.tick : 0
    const animTick = frame.coastTick ?? (frame.tick + coastSteps * 2)
    prevTick = frame.tick

    // --- Process Current-Tick Events ---
    for (let e=0;e<frame.events.length;e++) {
      const ev = frame.events[e]
      if (ev.kind === 'fanHit' && ev.seat != null) {
        const p = ev.pos ?? frame.ball
        fanHit(ev.seat,ev.tick,p.x,p.y,p.z)
      } else if (ev.kind === 'lightHit' && ev.light != null) {
        stadium.lights.shatterLight(ev.light)
        const spec = STADIUM_LIGHTS[ev.light]
        const lp = ev.pos ?? spec?.bankPos ?? frame.ball
        effects.triggerLightExplosion(lp)
        brownoutAge = 0
        lightExplosionAge = 0
      } else if (ev.kind === 'powerLock' && lockedPower === null) {
        lockPower(ev.power ?? frame.powerLocked ?? frame.lean,frame)
      } else if (ev.kind === 'swing') {
        hasSwung = true
        swingAge = 0
      } else if (ev.kind === 'contact') {
        hasContact = true
        hasSwung = true
        contactTick = ev.tick
        contactAge = 0
        contactPower = clamp(ev.power ?? 1, 0, 2)
        contactQuality = clamp(ev.quality ?? 0.5, 0, 1)
        const cleanExit = Boolean(ev.cleanExit || frame.cleanExit)
        if (cleanExit) isCleanExit = true
        const hitWeight = ev.weight ?? frame.weight ?? frameWeight
        const strike = slugger.strike(frame.ball,hitWeight,contactPower,contactQuality,cleanExit)
        const pwr = clamp(ev.power ?? 1, 0.5, 2.0)
        const squared = cleanExit || (contactQuality >= 0.7 && contactPower >= 0.85)
        const heavy = hitWeight === 16
        effects.triggerContact(strike, frame.ballVel, pwr, contactQuality, hitWeight, cleanExit)
        spawnBurst(
          strike.x,strike.y,strike.z,
          low ? (cleanExit ? 8 : 4) : cleanExit ? 16 : squared || heavy ? 10 : 6,
          (cleanExit ? 10.6 : squared ? 8.2 : 6.4) * pwr * (heavy ? 1.15 : 1),
          cleanExit ? 0xffffff : heavy ? 0xff932e : squared ? 0xffdc42 : 0xffe484,
          cleanExit ? 0xffe44d : squared ? 0xfff8d6 : 0xffffff,
          (frame.ballVel?.x ?? 0)*.22,(frame.ballVel?.z ?? -18)*.22,
        )
        trailSize = 0
        if (cleanExit) {
          impact(strike.x, strike.y, strike.z)
          spawnShockwave(frame.ball.x, frame.ball.z, 0xffffff, 4.2, 0.34)
          spawnShockwave(frame.ball.x, frame.ball.z, 0xffd93d, 5.8, 0.46)
        } else {
          if (squared || heavy) spawnShockwave(frame.ball.x,frame.ball.z,heavy ? 0xffa642 : 0xfff7cd,2.25,.28)
          spawnShockwave(frame.ball.x, frame.ball.z, squared ? 0xffdc42 : 0xffe47a, 2.6 + pwr * 1.25, 0.36)
        }
      } else if (ev.kind === 'corpseHit') {
        if (ev.base) crew.triggerJolt(ev.base)
        const cp = ev.pos ?? (ev.base ? deadBodyPose(ev.base).pos : frame.ball)
        const cyaw = ev.base ? deadBodyPose(ev.base).yaw : 0
        impact(cp.x, Math.max(0.22, cp.y), cp.z, 1.5, cyaw)
        spawnBurst(cp.x, Math.max(0.26, cp.y), cp.z, low ? 6 : 12, 5.4, 0xd88848, 0xffe44d)
        spawnShockwave(cp.x, cp.z, 0xffd24a, 2.2, 0.30)
        effects.triggerCorpseHit(cp)
      } else if (ev.kind === 'fielderHit') {
        if (!fielderKoActive) {
          const fPos = frame.fielderDown?.pos ?? ev.pos ?? frame.fielder
          const fDir = frame.fielderDown?.dir ?? frame.ballVel
          triggerFielderKo(fPos, fDir, frame.fielderDown?.tick ?? ev.tick, animTick)
        }
      } else if (ev.kind === 'pitcherHit') {
        const pPos = frame.pitcherDown?.pos ?? ev.pos ?? { x: pitcher.root.position.x, y: 0, z: pitcher.root.position.z }
        const pDir = frame.pitcherDown?.dir ?? frame.ballVel
        const fatal = Boolean(frame.pitcherDown?.fatal)
        pitcher.onHit(pPos, pDir, fatal, frame.pitcherDown?.tick ?? ev.tick, animTick)
        const pdx = pDir?.x ?? 0
        const pdz = pDir?.z ?? -1
        const pdl = Math.hypot(pdx, pdz) || 1
        const pyaw = Math.atan2(pdx / pdl, pdz / pdl)
        impact(pPos.x, 0.35, pPos.z, fatal ? 1.8 : 1.45, pyaw)
        spawnBurst(
          pPos.x,
          0.6,
          pPos.z,
          low ? 6 : 12,
          fatal ? 7.2 : 5.8,
          fatal ? 0xffe45c : 0xd99252,
          0xffefcc,
          (pdx / pdl) * 3.6,
          (pdz / pdl) * 3.6,
        )
        spawnShockwave(pPos.x, pPos.z, fatal ? 0xff4c3b : 0xffe45c, fatal ? 3.5 : 2.6, 0.36)
        if (!fatal) {
          effects.triggerFielderHit({ x: pPos.x, y: 1.0, z: pPos.z }, { x: pdx / pdl, y: 0, z: pdz / pdl })
        }
      } else if (ev.kind === 'rack') {
        const hitBase = ev.base ?? frame.base ?? 2
        fieldIdentity.onRackHit(hitBase)
        effects.triggerRackCrash(frame.ball, frame.ballVel, frame.weight ?? frameWeight)
        impact(frame.ball.x, Math.max(0.45, frame.ball.y), frame.ball.z)
        spawnShockwave(frame.ball.x, frame.ball.z, 0xffe266, 2.65, 0.32)
      } else if (ev.kind === 'pin') {
        for (let i=0;i<frame.pins.length;i++) {
          const hit = frame.pins[i]
          if (hit.base !== ev.base || hit.id !== ev.id) continue
          const pos = hit.pos
          fieldIdentity.onRackHit(hit.base)
          effects.triggerPinBurst(pos, hit.vel, frameWeight === 16 || returnAge < 2)
          impact(pos.x,pos.y,pos.z)
          spawnBurst(pos.x,pos.y,pos.z,low ? 3 : 6,4.8,0xffebaf,0xd8323c,
            (hit.vel?.x ?? 0)*.46,(hit.vel?.z ?? 0)*.46)
          if (i%2 === 0 || returnAge < 2) spawnShockwave(pos.x,pos.z,returnAge < 2 ? 0xff8c42 : 0xfaf2d6,1.45,.25)
          break
        }
      } else if (ev.kind === 'pickup') {
        pickupAge = 0
      } else if (ev.kind === 'return') {
        returnAge = 0
        spawnShockwave(frame.fielder.x, frame.fielder.z, 0xff702b, 2.1, 0.30)
      } else if (ev.kind === 'dodge') {
        const isBrave = frame.dodge?.quality === 'brave' || (ev.quality ?? 0) >= 0.7
        if (isBrave) {
          braveDodgeTick = frame.dodge?.tick ?? ev.tick
          spawnShockwave(-1.05, 0.24, 0x62f2ff, 1.85, 0.28)
          spawnBurst(-1.02, 0.85, 0.22, low ? 4 : 8, 3.6, 0x62f2ff, 0xfff3c4)
        }
      } else if (ev.kind === 'popup') {
        popupActive = true
      } else if (ev.kind === 'catch') {
        popupActive = true
        hasCaught = true
        catchAge = 0
        const cp = ev.pos ?? frame.fielder
        spawnShockwave(cp.x, cp.z, 0xffe46b, 2.2, 0.34)
        spawnBurst(cp.x, 1.55, cp.z, low ? 5 : 10, 4.8, 0xfff7cc, 0xffd24a)
      } else if (ev.kind === 'dive') {
        if (!diveActive) {
          const q: 'perfect' | 'early' =
            frame.dive?.quality ?? ((ev.quality ?? 0) >= 0.7 ? 'perfect' : 'early')
          triggerDive(frame,q)
        }
      } else if (ev.kind === 'death') {
        isDead = true
        fallenCap.visible = true
      } else if (ev.kind === 'foul') {
        foulFlashSide = frame.ball.x < 0 ? -1 : 1
        foulFlashAge = 0
      } else if (ev.kind === 'safe') {
        const sb = ev.base ?? frame.base
        if (sb) {
          const sc = centers[sb - 1]
          const ang = Math.atan2(sc.x, -sc.z)
          const bx = sc.x + 1.98 * Math.sin(-ang)
          const bz = sc.z + 1.98 * Math.cos(-ang)
          spawnShockwave(bx, bz, 0x4dff9e, 3.1, 0.42)
          spawnBurst(bx, 0.35, bz, low ? 6 : 12, 5.4, 0x35e8ff, 0x4dff9e)
        }
      } else if (ev.kind === 'out') {
        const ob = ev.base ?? frame.base
        if (ob) {
          const oc = centers[ob - 1]
          spawnShockwave(oc.x, oc.z, 0xff523b, 3.4, 0.42)
          spawnBurst(oc.x, 0.55, oc.z, low ? 6 : 12, 5.6, 0xff6b45, 0xffd54a)
        }
      } else if (ev.kind === 'homer' || ev.kind === 'clear') {
        celebrateAge = 0
        if (ev.kind === 'homer') {
          const cleanHomer = Boolean(ev.cleanExit || frame.cleanExit || isCleanExit)
          if (cleanHomer) {
            isCleanExit = true
            if (fireworkBurstIdx === 0) {
              launchFireworkVolley(0)
              launchFireworkVolley(1)
              launchFireworkVolley(2)
              fireworkBurstIdx = 3
            }
          }
          spawnBurst(
            frame.ball.x,
            Math.min(8, Math.max(1.5, frame.ball.y)),
            frame.ball.z,
            cleanHomer ? 24 : 20,
            cleanHomer ? 10.6 : 9.4,
            cleanHomer ? 0xffffff : 0xffd54a,
            cleanHomer ? 0xffe44d : 0x3ef28f,
          )
          spawnShockwave(frame.ball.x, frame.ball.z, cleanHomer ? 0xffe44d : 0x3ef28f, cleanHomer ? 5.4 : 4.4, 0.48)
        } else {
          const rc = centers[(ev.base ?? frame.base ?? 2)-1]
          // A sweep supersedes the individual pin ripples.
          for (const wave of shockwaves) { wave.age = wave.life; wave.mesh.visible = false }
          impact(rc.x,1,rc.z)
          spawnBurst(rc.x, 1.1, rc.z, low ? 12 : 20, 7.2, 0xffd54a, 0x3ef28f)
          spawnBurst(rc.x, 0.65, rc.z, low ? 5 : 10, 5.6, 0xfaf2dd, 0xd8323c)
          spawnShockwave(rc.x, rc.z, 0x3ef28f, 4.1, 0.44)
          spawnShockwave(rc.x, rc.z, 0xffdc4e, 2.8, 0.34)
        }
      }
    }

    if (frame.play) fieldIdentity.onResult(frame.play, frame.base)

    updateFlights(dt)
    if (frame.powerLocked != null && lockedPower === null) {
      lockPower(frame.powerLocked,frame)
    }

    if (frame.cleanExit) isCleanExit = true
    if (frame.fielderDown && !fielderKoActive) {
      triggerFielderKo(frame.fielderDown.pos, frame.fielderDown.dir, frame.fielderDown.tick, animTick)
    }
    crew.tickJolt(dt)
    if (frame.dive && !diveActive) {
      triggerDive(frame,frame.dive.quality)
    }
    if (frame.dodge?.quality === 'brave' && braveDodgeTick < 0) {
      braveDodgeTick = frame.dodge.tick
    }
    if (frame.popup) popupActive = true
    if (frame.play?.caught && !hasCaught) {
      popupActive = true
      hasCaught = true
      catchAge = 0
    }

    if (frame.play?.result === 'death') {
      isDead = true
      fallenCap.visible = true
    } else if ((frame.play?.result === 'homer' || frame.play?.result === 'clear') && celebrateAge > 10) {
      celebrateAge = 0
    }

    if (hasContact) {
      contactAge = (animTick-contactTick)/HZ
      swingAge = contactAge
    } else swingAge += dt
    lockAge += dt
    pickupAge += dt
    returnAge += dt
    catchAge += dt
    foulFlashAge += dt
    celebrateAge += dt

    // --- 1. Update All 30 Instanced Pins + Grounded Contact Shadows ---
    const activeBase = frame.base
    let standing = 0
    let standingMask = activeBase ? 0 : 0x3ff
    const pinCount = Math.min(MAX_PINS, frame.pins.length)
    for (let i = 0; i < MAX_PINS; i++) {
      if (i >= pinCount) {
        dummy.position.set(0, -50, 0)
        dummy.scale.set(0.001, 0.001, 0.001)
        dummy.updateMatrix()
        pinMesh.setMatrixAt(i, dummy.matrix)
        pinShadows.setMatrixAt(i, dummy.matrix)
        continue
      }

      const p = frame.pins[i]
      const index = (p.base-1)*10+p.id-1
      const lit = p.down ? 0 : 1
      if (lights[index] !== lit) {
        lights[index] = lit
        stadium.deckLights.setColorAt(index,tmpCol.setHex(lit ? 0xffde7e : 0x432a28))
        stadium.deckLights.instanceColor!.needsUpdate = true
      }
      if (activeBase && p.base === activeBase && !p.down) {
        activeStanding[standing++] = p
        if (p.id >= 1 && p.id <= 10) standingMask |= 1 << (p.id - 1)
      }

      // Pin mesh transform
      tmpQuat.set(p.rot.x, p.rot.y, p.rot.z, p.rot.w)
      if (tmpQuat.lengthSq() < 1e-6) tmpQuat.identity()
      else tmpQuat.normalize()

      dummy.position.set(p.pos.x, p.pos.y, p.pos.z)
      dummy.quaternion.copy(tmpQuat)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      pinMesh.setMatrixAt(i, dummy.matrix)

      // Grounded Contact Shadow: circular when upright, elongated along tilt axis when fallen
      tmpUp.set(0, 1, 0).applyQuaternion(tmpQuat)
      const upright = Math.abs(tmpUp.y)

      // Standing vs live-toppling vs knocked-down visual contrast
      if (p.down) {
        tmpCol.setHex(0x9aa4b0)
      } else if (activeBase === p.base && upright < 0.94) {
        // Warm highlight on a live tipping/wobbling pin so players feel pin-action suspense!
        tmpCol.setHex(0xfff1b8)
      } else if (activeBase === p.base) {
        tmpCol.setHex(0xffffff)
      } else {
        tmpCol.setHex(0xf4f0e4)
      }
      pinMesh.setColorAt(i, tmpCol)
      const lift = Math.max(0, p.pos.y - PIN_HEIGHT * 0.5)
      const liftAtten = 1 / (1 + lift * 0.45)
      const sx = (0.72 - (1 - upright) * 0.14) * liftAtten
      const sz = (0.72 + (1 - upright) * 0.88) * liftAtten
      const yaw = upright < 0.98 ? Math.atan2(tmpUp.x, tmpUp.z) : 0

      dummy.position.set(p.pos.x, 0.015, p.pos.z)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.set(sx, 1, sz)
      dummy.updateMatrix()
      pinShadows.setMatrixAt(i, dummy.matrix)
    }
    pinMesh.instanceMatrix.needsUpdate = true
    if (pinMesh.instanceColor) pinMesh.instanceColor.needsUpdate = true
    pinShadows.instanceMatrix.needsUpdate = true

    // Redraw 3D jumbotron ONLY when active standing-pin bitmask changes (never per-frame!)
    if (standingMask !== lastStandingMask) {
      lastStandingMask = standingMask
      renderBoardSurface()
    }

    // --- 2. Active Rack Perimeter Glow & Last-Pin Broadcast Beacons ---
    const pulse = 0.5 + 0.5 * Math.sin(animTick * 0.14)
    for (let g=0;g<deckHighlightGroups.length;g++) {
      const grp = deckHighlightGroups[g]
      const base = grp.userData.base as Base
      const isActive = activeBase === base
      const frameMesh = grp.userData.frameMesh as T.Mesh
      const goalRing = grp.userData.goalRing as T.Mesh
      frameMesh.visible = isActive
      // Crisp diamond bag frame + clutch-dive timing halo is handled by fieldIdentity (never overlaps pin #1)
      goalRing.visible = false
      if (isActive) {
        deckGlowMats.get(base)!.opacity = 0.58 + pulse * 0.34
      }
    }

    const showStandingHints = !frame.play && Boolean(activeBase) && standing > 0 && standing < 10
    const showLastPinBeacons = showStandingHints && standing <= 4
    for (let i = 0; i < 10; i++) {
      const p = showStandingHints && i < standing ? activeStanding[i] : undefined
      const ring = standingRings[i]
      const beacon = standingBeacons[i]
      if (p) {
        ring.visible = true
        ring.position.set(p.pos.x, 0.022, p.pos.z)
        const s = 0.92 + pulse * 0.22
        ring.scale.set(s, 1, s)

        if (showLastPinBeacons) {
          beacon.visible = true
          beacon.position.set(p.pos.x, 0.02, p.pos.z)
          beacon.rotation.y = animTick * 0.05
          const bScale = standing === 1 ? 1.18 + pulse * 0.2 : 0.95 + pulse * 0.12
          beacon.scale.set(bScale, 1, bScale)
        } else {
          beacon.visible = false
        }
      } else {
        ring.visible = false
        beacon.visible = false
      }
    }

    // --- 3. Fielder Posture, Knockout Ragdoll, Windup & Spare-Attempt Aim Telegraph ---
    const windup = !frame.play && !fielderKoActive ? frame.windup : undefined
    const fdx = frame.fielder.x - prevFielderX
    const fdz = frame.fielder.z - prevFielderZ
    const fSpeed = Math.hypot(fdx, fdz)
    if (!fielderKoActive) {
      fielder.root.position.set(frame.fielder.x, frame.fielder.y, frame.fielder.z)
      fielder.root.visible = frame.tick > 42 || !!frame.shift
      effects.updateFielderStars(false, 0, 0, 0, 0)
    } else {
      fielderKoAge = fielderKoTick >= 0 ? Math.max(fielderKoAge + dt, (animTick - fielderKoTick) / HZ) : fielderKoAge + dt
      updateFielderKo(fielderKoAge)
    }
    const reading = batting && !lane.guide.visible && !hasContact && !frame.play && frame.tick <= (frame.contactTick ?? CONTACT)
    zone.visible = reading && !!frame.shift && !fielderKoActive
    if (zone.visible) {
      // Centre over the fielder. Bias the ellipse toward the covered side.
      const bias = frame.shift === 'left' ? -.64 : frame.shift === 'right' ? .64 : 0
      zone.position.set(frame.fielder.x+bias,.017,frame.fielder.z)
      zone.scale.set(1.42,1,.88)
      zone.material.opacity = .35+pulse*.16
    }
    curve.visible = reading && !!frame.pitchZone
    if (curve.visible && lastZone !== frame.pitchZone) {
      lastZone = frame.pitchZone
      const sign = lastZone === 'inside' ? -1 : lastZone === 'outside' ? 1 : 0
      curve.material.color.setHex(sign < 0 ? 0xe93731 : sign ? 0x66cafa : 0xfff8cf)
      const points = curveGeo.attributes.position
      for (let i=0;i<points.count;i++) {
        const t = (points.getZ(i)+5.5)/11
        points.setX(i,(i%2 ? .095 : -.095)+sign*.77*t*t)
      }
      points.needsUpdate = true
    }
    if (!frame.play) officiate(undefined,animTick/120)

    let windupHoldBall = false
    let holdBallX = frame.ball.x
    let holdBallY = frame.ball.y
    let holdBallZ = frame.ball.z

    if (fielderKoActive) {
      aimLaneMesh.visible = false
      aimCenterMesh.visible = false
      aimReticle.visible = false
      aimDot.visible = false
    } else if (windup) {
      const drawn = clamp(
        (frame.tick - windup.startTick) / Math.max(1, windup.releaseTick - windup.startTick),
        0,
        1,
      )
      const wProgress = drawn
      const aimDx = windup.target.x - frame.fielder.x
      const aimDz = windup.target.z - frame.fielder.z
      const aimDist = Math.hypot(aimDx, aimDz)
      const aimYaw = aimDist > 0.05 ? Math.atan2(aimDx, aimDz) : fielderYaw
      fielderYaw = lerpAngle(fielderYaw, aimYaw, 0.45)

      bowlingPose(wProgress)
      holdBallX = tmpUp.x
      holdBallY = Math.max(BALL_RADIUS,tmpUp.y)
      holdBallZ = tmpUp.z
      windupHoldBall = true

      // Broadcast ground bowling aim line + tightening target reticle
      if (aimDist > 0.3) {
        const midX = (frame.fielder.x + windup.target.x) * 0.5
        const midZ = (frame.fielder.z + windup.target.z) * 0.5
        const intensity = 0.35 + wProgress * 0.45 + pulse * 0.14

        aimLaneMesh.visible = true
        aimLaneMesh.position.set(midX, 0.023, midZ)
        aimLaneMesh.rotation.set(0, aimYaw, 0)
        aimLaneMesh.scale.set(0.56, 1, aimDist)
        aimLaneMat.opacity = clamp(intensity * 0.52, 0.18, 0.48)

        aimCenterMesh.visible = true
        aimCenterMesh.position.set(midX, 0.025, midZ)
        aimCenterMesh.rotation.set(0, aimYaw, 0)
        aimCenterMesh.scale.set(0.11, 1, aimDist)
        aimCenterMat.opacity = clamp(intensity * 0.92, 0.45, 0.95)
      } else {
        aimLaneMesh.visible = false
        aimCenterMesh.visible = false
      }

      aimReticle.visible = true
      aimReticle.position.set(windup.target.x, 0.026, windup.target.z)
      const rScale = 1.38 - wProgress * 0.44 + pulse * 0.08
      aimReticle.scale.set(rScale, rScale, 1)
      aimReticleMat.color.setHex(0xffa630)
      aimReticleMat.opacity = 0.62 + wProgress * 0.34

      aimDot.visible = true
      aimDot.position.set(windup.target.x, 0.027, windup.target.z)
    } else {
      aimLaneMesh.visible = false
      aimCenterMesh.visible = false
      aimReticle.visible = false
      aimDot.visible = false

      if (fSpeed > 0.004) {
        fielderYaw = lerpAngle(fielderYaw, Math.atan2(fdx, fdz), 0.3)
        fielderStride += fSpeed * 2.4
      } else {
        const lookX = popupActive ? -frame.fielder.x : frame.ball.x - frame.fielder.x
        const lookZ = popupActive ? -frame.fielder.z : frame.ball.z - frame.fielder.z
        if (Math.hypot(lookX, lookZ) > 0.2) {
          fielderYaw = lerpAngle(fielderYaw, Math.atan2(lookX, lookZ), 0.18)
        }
      }
      fielder.root.rotation.y = fielderYaw
      const isFielderRunning = fSpeed > 0.004
      const fSwing = isFielderRunning ? Math.sin(fielderStride) * 0.78 : 0
      fielder.leftLeg.rotation.x = fSwing
      fielder.rightLeg.rotation.x = -fSwing
      if (popupActive && !hasCaught) {
        // Settle under the high popup: look straight up at the sky with glove raised high!
        const camp = clamp(1 - fSpeed * 12, 0, 1)
        const campShuffle = isFielderRunning ? 0 : Math.sin(animTick * 0.18) * 0.08 * camp
        fielder.body.position.y = isFielderRunning ? Math.abs(Math.cos(fielderStride)) * 0.06 : 0.03 * Math.abs(campShuffle)
        fielder.body.rotation.x = T.MathUtils.lerp(0.08, -0.14, camp)
        fielder.head.rotation.x = T.MathUtils.lerp(-0.25, -0.72, camp)
        fielder.leftArm.rotation.set(T.MathUtils.lerp(-fSwing * 0.8, -2.35, camp), 0, -0.26 * camp)
        fielder.rightArm.rotation.set(T.MathUtils.lerp(fSwing * 0.8, -2.05, camp), 0, 0.24 * camp)
        // Subtle landing shadow ring where the fielder camps under the descending popup
        aimReticle.visible = true
        aimReticle.position.set(frame.fielder.x, 0.026, frame.fielder.z)
        const pScale = 0.88 + pulse * 0.12
        aimReticle.scale.set(pScale, pScale, 1)
        aimReticleMat.color.setHex(0xffe27a)
        aimReticleMat.opacity = 0.48 + pulse * 0.24
      } else if (hasCaught) {
        // Heavy weight-absorbing catch squat, cradling the bowling ball in the left glove!
        const absorb = Math.sin(clamp(catchAge / 0.26, 0, 1) * Math.PI)
        const settle = T.MathUtils.smoothstep(catchAge, 0.22, 0.52)
        fielder.body.position.y = -0.18 * absorb
        fielder.body.rotation.x = 0.22 * absorb - 0.06 * settle
        fielder.head.rotation.x = -0.35 * (1 - settle) - 0.1 * settle
        fielder.leftLeg.rotation.x = -0.32 * absorb
        fielder.rightLeg.rotation.x = 0.28 * absorb
        fielder.leftArm.rotation.set(-2.2 + 0.72 * absorb - 0.12 * settle, 0, -0.24)
        fielder.rightArm.rotation.set(-1.75 + 0.55 * absorb, 0, 0.34)
        // Cradle the caught bowling ball cleanly in the fielder's left glove
        fielder.root.updateWorldMatrix(true, false)
        tmpUp.set(0, -0.62, 0.16)
        fielder.leftArm.localToWorld(tmpUp)
        holdBallX = tmpUp.x
        holdBallY = Math.max(BALL_RADIUS, tmpUp.y)
        holdBallZ = tmpUp.z
        windupHoldBall = true
      } else if (isFielderRunning) {
        fielder.leftArm.rotation.set(-fSwing * 0.8, 0, 0)
        fielder.rightArm.rotation.set(fSwing * 0.8, 0, 0)
        fielder.body.rotation.x = 0.08
        fielder.head.rotation.x = 0
        fielder.body.position.y = Math.abs(Math.cos(fielderStride)) * 0.06
      } else {
        // Subtle ready-infielder breathing & athletic knee weight-shift while waiting
        const readyShift = Math.abs(Math.sin(animTick * 0.055 + 1.4)) * 0.032
        fielder.body.position.y = readyShift
        fielder.body.rotation.x = 0.09
        fielder.head.rotation.x = 0
        fielder.leftArm.rotation.set(-0.22 - readyShift * 1.4, 0, 0)
        fielder.rightArm.rotation.set(-0.22 - readyShift * 1.4, 0, 0)
      }

      if (!popupActive && pickupAge < 0.35) {
        const crouch = Math.sin((pickupAge / 0.35) * Math.PI)
        fielder.body.rotation.x = crouch * 0.65
        fielder.rightArm.rotation.x = -crouch * 1.1
      } else if (!popupActive && returnAge < 0.45) {
        const bowl = 1 - returnAge / 0.45
        fielder.body.rotation.x = bowl * 0.35
        fielder.rightArm.rotation.x = -1.65 * bowl
      }
    }
    prevFielderX = frame.fielder.x
    prevFielderZ = frame.fielder.z

    // --- 4. Bowling Ball, Physical Roll Spin, Shadow, Contrast Halo & Motion Trail ---
    frameWeight = frame.weight ?? lastBoard.weight ?? 12
    chooseBall(previewWeight ?? frameWeight)
    const spin = clamp(frame.spin ?? 0,-1,1)
    const targetBallX = windupHoldBall ? holdBallX : frame.ball.x
    const targetBallY = windupHoldBall ? holdBallY : frame.ball.y
    const targetBallZ = windupHoldBall ? holdBallZ : frame.ball.z

    const bdx = targetBallX - prevBallX
    const bdz = targetBallZ - prevBallZ
    const planarDist = Math.hypot(bdx, bdz)
    ballMesh.position.set(targetBallX, targetBallY, targetBallZ)
    if (!windupHoldBall && planarDist > 1e-4) {
      tmpAxis.set(bdz / planarDist, spin*.79, -bdx / planarDist+spin*.32).normalize()
      tmpStepQuat.setFromAxisAngle(tmpAxis, planarDist / BALL_RADIUS)
      ballMesh.quaternion.premultiply(tmpStepQuat)
    }

    const ballAlt = Math.max(0, targetBallY - BALL_RADIUS)
    const radius=Math.hypot(targetBallX,targetBallZ)
    const deck=frame.coastTick && radius>=39.2 ? 1.9+1.25*Math.min(4,Math.floor((radius-39.2)/2.5)) : 0
    ballShadow.position.set(targetBallX, deck+0.017, targetBallZ)
    const shScale = 1 + ballAlt * 0.14
    ballShadow.scale.set(shScale, shScale, 1)
    ;(ballShadow.material as T.MeshBasicMaterial).opacity = clamp(0.84 / (1 + ballAlt * 0.42), 0.12, 0.84)

    const insideTrailActive = frame.inside && frame.tick >= 42 && !frame.play && !hasContact
    if (windupHoldBall || planarDist < .012 || planarDist > 2.5) trailSize = 0
    else {
      trailHead = (trailHead+1)%TRAIL_COUNT
      trailPos[trailHead].copy(ballMesh.position)
      trailSize = Math.min(trailSize+1,low ? 10 : TRAIL_COUNT)
    }
    trailMesh.visible = trailSize > 2
    if (trailMesh.visible) {
      const spareInFlight = returnAge < 3.5 && !frame.play
      const isHomerBall = ballAlt > 1.5 || frame.play?.result === 'homer'
      const cleanComet = isCleanExit && hasContact && !spareInFlight
      trailMat.color.setHex(
        insideTrailActive
          ? 0xff3046
          : spareInFlight
            ? 0xff5a22
            : cleanComet
              ? animTick % 6 < 3
                ? 0xfff8cc
                : 0xffdf4d
              : isHomerBall
                ? pachinkoCombo >= 2
                  ? 0xff5268
                  : pachinkoCombo === 1
                    ? 0xffda45
                    : 0x4af59b
                : hasContact && frameWeight === 16
                  ? 0xff8524
                  : hasContact && frameWeight === 8
                      ? 0xffd872
                    : contactQuality > .7
                      ? 0xffdc42
                      : 0xffac62,
      )
      const planStuff = frame.plan?.stuff
      const planBreak = frame.plan?.breakX ?? 0
      const planBean = Boolean(frame.plan?.bean)
      if (!hasContact && !insideTrailActive) {
        if (planBean) trailMat.color.setHex(0xff3046)
        else if (planStuff === 'curve') trailMat.color.setHex(0x52dcff)
        else if (planStuff === 'slider') trailMat.color.setHex(0x7ef2ff)
        else if (Math.abs(spin) > 0.04) trailMat.color.setHex(0x54dbff)
      }
      trailMat.opacity = cleanComet ? .96 : spareInFlight ? .86 : hasContact ? .66+.24*contactQuality : planBean ? .62 : .52
      const weightWidth = frameWeight === 16 ? 1.24 : frameWeight === 8 ? 0.9 : 1.0
      const radius = (spareInFlight ? .21 : (.145+.085*contactQuality+.055*Math.min(1,ballAlt))) * weightWidth * (cleanComet ? 1.42 : 1.0)
      const effectiveBend = Math.abs(planBreak) > 0.02 ? clamp(planBreak * 0.42, -0.55, 0.55) : spin * 0.22
      for (let i=0;i<trailSize;i++) {
        const idx = (trailHead-i+TRAIL_COUNT)%TRAIL_COUNT
        const tp = trailPos[idx]
        const a = trailPos[(idx+1)%TRAIL_COUNT]
        const dx = i ? a.x-tp.x : bdx, dz = i ? a.z-tp.z : bdz
        const bend = hasContact ? 0 : effectiveBend*(i/trailSize)**2
        const r = radius*(1-i/trailSize)
        const scale = r/Math.max(.001,Math.hypot(dx,dz))
        trailVertices.setXYZ(i*4,tp.x+bend+dz*scale,tp.y,tp.z-dx*scale)
        trailVertices.setXYZ(i*4+1,tp.x+bend-dz*scale,tp.y,tp.z+dx*scale)
        trailVertices.setXYZ(i*4+2,tp.x+bend,tp.y+r,tp.z)
        trailVertices.setXYZ(i*4+3,tp.x+bend,tp.y-r,tp.z)
      }
      trailGeo.setDrawRange(0,12*(trailSize-1))
      trailVertices.needsUpdate = true
    }

    prevBallX = targetBallX
    prevBallZ = targetBallZ

    // --- 5. Home-Plate Release Cue, Timing Window, Inside Danger & Lean Arc ---
    const rv = releaseVisualForFrame(frame)
    const runnerDistFromHome = Math.hypot(frame.runner.x, frame.runner.z)
    const maxBallZ = frame.plate ? 3.2 : 2.25
    const isPitchIncoming = batting && !lane.guide.visible &&
      !hasContact &&
      !hasSwung &&
      !frame.dodge &&
      !frame.play &&
      runnerDistFromHome < 0.3 &&
      frame.ball.z > -15.5 &&
      frame.ball.z < maxBallZ &&
      rv.releaseOffset <= 26 &&
      Math.abs(frame.ball.x) < 2.2

    const lean = clamp(frame.lean, 0, 1)
    // Engage high-urgency inside-pitch danger cue once pitch visibly breaks inside (tick >= 42)
    const insideAlert = frame.inside && frame.tick >= 42 && !frame.play && !hasContact

    const locked = lockedPower !== null
    const laneHudZ = locked && rv.releaseOffset < -30 ? Math.max(ARROW_TARGET_Z, rv.hudZ) : rv.hudZ
    lane.update(laneHudZ,isPitchIncoming,locked)
    dressLane(rv,lockedPower,pulse,dt,frame.tick,frame.plate,frame.contactTick)
    cueGroup.visible = ballHalo.visible = isPitchIncoming
    if (isPitchIncoming) {
      ballHalo.position.set(targetBallX,.061,targetBallZ)
      if (lockedPower !== null) {
        ballHaloMat.color.setHex(0x21e4ff).lerp(auraGold,T.MathUtils.smoothstep(lockedPower,.42,.88))
        if (lockedPower >= .95) ballHaloMat.color.lerp(auraWhite,.91)
        // Full for the lock itself, then out of the way of the timing line.
        const settle = T.MathUtils.smoothstep(lockAge,.12,.3)
        ballHaloMat.opacity = .98-.76*settle
        ballHalo.scale.setScalar(1.03+lockedPower*.16+pulse*.04-.14*settle)
      } else {
        ballHaloMat.color.setHex(insideAlert ? 0xff3b52 : 0xffde69)
        ballHaloMat.opacity = .66+pulse*.19
        ballHalo.scale.setScalar(.98)
      }
    }

    if (insideAlert) {
      dangerPlate.visible = true
      dangerMat.opacity = clamp(0.38 + lean * 0.32 + pulse * 0.16, 0.34, 0.78)
      dangerPlate.scale.setScalar(0.96 + pulse * 0.08)

      insideStreak.visible = true
      insideStreakMat.opacity = 0.24 + pulse * 0.26
    } else {
      dangerPlate.visible = false
      insideStreak.visible = false
    }

    // World-space Lean / Power gauge arc (instanced)
    const showLean = !locked && !hasContact && !isDead && !frame.play && runnerDistFromHome < 0.3 && lean > 0.02
    leanGaugeMesh.visible = showLean
    if (showLean) {
      for (let i = 0; i < LEAN_SEGMENTS; i++) {
        const coords = leanBasePos[i]
        const threshold = (i + 0.5) / LEAN_SEGMENTS
        const lit = lean >= threshold
        dummy.position.set(coords[0], 0.006, coords[1])
        dummy.rotation.set(0, coords[2], 0)
        dummy.scale.set(lit ? 1.1 : 0.72, 1, lit ? 1.15 : 0.72)
        dummy.updateMatrix()
        leanGaugeMesh.setMatrixAt(i, dummy.matrix)
        if (lit) {
          if (insideAlert && lean > 0.4) tmpCol.setHex(0xff364c)
          else if (threshold > 0.72) tmpCol.setHex(0xff9f2e)
          else tmpCol.setHex(0x3ce8ff)
        } else {
          tmpCol.setHex(0x6e8599)
        }
        leanGaugeMesh.setColorAt(i, tmpCol)
      }
      leanGaugeMesh.instanceMatrix.needsUpdate = true
      if (leanGaugeMesh.instanceColor) leanGaugeMesh.instanceColor.needsUpdate = true
    }

    // --- 6. Keep the existing handoff ticks for loaded and quick swings. ---
    const handoff = lockedPower !== null ? .19-.048 : .105
    const showRunner = runnerDistFromHome > .35 && swingAge+1/HZ >= handoff
    if (!isDead) batter.root.visible = !showRunner && !frame.play?.base && frame.play?.result!=='homer'
    else if (slugger.bat.visible) {
      slugger.release()
      batter.hat.visible = false
    }
    const atBat = batter.root.visible && !isDead
    if (atBat) {
      const wind = locked ? clamp(lockAge/.13,0,1) : 0
      const coil = (wind+.32*Math.sin(wind*Math.PI))*(.65+.35*(lockedPower ?? 0))
      let braveDodge = 0
      if (braveDodgeTick >= 0) {
        const dAge = Math.max(0, (animTick - braveDodgeTick) / HZ)
        braveDodge = T.MathUtils.smoothstep(dAge, 0, 0.13) * (1 - T.MathUtils.smoothstep(dAge, 0.52, 1.05))
      }
      const barrel = slugger.animate(frame.ball,animTick,lean,coil,swingAge,hasContact,braveDodge)
      if (hasContact && contactAge===0) {
        const foot = batter.leftLeg.localToWorld(tmpAxis.set(0,-.81,0))
        scuff(foot.x,foot.z,batter.root.rotation.y,frameWeight===16 ? 1.3 : .96)
      }
      if (lockedPower !== null && !hasSwung && lockAge >= .06 && lockAge-dt < .06) {
        const full = lockedPower >= .95
        spawnBurst(barrel.x,barrel.y,barrel.z,(full ? 28 : 12)>>(low ? 1 : 0),full ? 4.6 : 2.8,0xffc425,full ? 0xfffbe0 : 0xffe27a)
      }
    }
    effects.updateSwingArc(atBat && swingAge < .24,batter.root.position.x,batter.root.position.z,
      swingAge,lockedPower,contactQuality,frameWeight,isCleanExit)

    // --- 7. Active Runner & Cyan Basepath Progress Wake ---
    runner.root.visible = showRunner && !isDead
    const rdx = frame.runner.x - prevRunnerX
    const rdz = frame.runner.z - prevRunnerZ
    const rSpeed = Math.hypot(rdx, rdz)
    if (runner.root.visible) {
      let drawX = frame.runner.x
      let drawZ = frame.runner.z
      if (activeBase && activeBase === 1) {
        // Smoothly pull visual arrival cleanly onto the front white base bag (1.98m nearer home than rack center).
        const bagScale = 1 - 1.98 / Math.hypot(12, -12)
        const d1 = Math.hypot(drawX - 12, drawZ + 12)
        const blend1 = clamp(1 - d1 / 12, 0, 1)
        const s1 = 1 + (bagScale - 1) * blend1
        drawX *= s1
        drawZ *= s1
      } else if (activeBase) {
        const tc = centers[activeBase-1]
        const dToRack = Math.hypot(drawX - tc.x, drawZ - tc.z)
        if (dToRack < 8) {
          const pull = 1.98 * clamp(1 - dToRack / 8, 0, 1)
          const toHomeLen = Math.hypot(tc.x, tc.z) || 1
          drawX -= (tc.x / toHomeLen) * pull
          drawZ -= (tc.z / toHomeLen) * pull
        }
      }
      const breakAway = T.MathUtils.smoothstep(swingAge,handoff-.025,handoff+.175)
      drawX = T.MathUtils.lerp(batter.root.position.x,drawX,breakAway)
      drawZ = T.MathUtils.lerp(batter.root.position.z,drawZ,breakAway)
      runner.root.position.set(drawX, frame.runner.y, drawZ)
      if (rSpeed > .004) runnerYaw = lerpAngle(runnerYaw, Math.atan2(rdx,rdz),.32)
      runner.root.rotation.y = runnerYaw
      const perfect = diveQuality === 'perfect'
      const diveAge = diveActive ? (animTick-diveTick+1)/HZ : -1
      if (diveActive && frame.tick === diveTick && !frame.coastTick) {
        scuff(drawX,drawZ,runnerYaw,1.32)
        if (perfect) spawnBurst(drawX,.31,drawZ,low ? 4 : 8,5.6,0x35e8ff,0xffe46b)
        spawnShockwave(drawX,drawZ,perfect ? 0x35e8ff : 0xd89f6a,perfect ? 2.75 : 2.15,.36)
      }
      const reach = runnerMotion.move(frame,rSpeed,diveAge,perfect)
      if (runner.marker) {
        runner.marker.position.y = (2.68-1.36*reach) + Math.sin(animTick * .12)*.12
        runner.marker.scale.setScalar(.74-.32*reach)
        runner.marker.rotation.y = animTick * 0.06
      }

      // Project runner position onto the diamond basepaths (Home -> 1B -> 2B -> 3B -> Home)
      const maxSeg = frame.play?.result === 'homer' ? 3 : Math.min(3, (activeBase ?? 3) - 1)
      let bestSeg = 0
      let bestU = 0
      let bestDistSq = Infinity
      for (let s = 0; s <= maxSeg; s++) {
        const ax = DIAMOND_PATH[s][0], az = DIAMOND_PATH[s][1]
        const bx = DIAMOND_PATH[s+1][0], bz = DIAMOND_PATH[s+1][1]
        const sx = bx - ax
        const sz = bz - az
        const lenSq = sx * sx + sz * sz
        const u = clamp(((frame.runner.x - ax) * sx + (frame.runner.z - az) * sz) / lenSq, 0, 1)
        const px = ax + sx * u
        const pz = az + sz * u
        const dSq = (frame.runner.x - px) ** 2 + (frame.runner.z - pz) ** 2
        if (dSq < bestDistSq) {
          bestDistSq = dSq
          bestSeg = s
          bestU = u
        }
      }

      runnerWakeMesh.visible = true
      wakeMat.opacity = 0.52 + pulse * 0.18
      for (let s = 0; s < 4; s++) {
        const ax = DIAMOND_PATH[s][0], az = DIAMOND_PATH[s][1]
        const bx = DIAMOND_PATH[s+1][0], bz = DIAMOND_PATH[s+1][1]
        const sx = bx - ax
        const sz = bz - az
        const segLen = Math.hypot(sx, sz)
        const segYaw = Math.atan2(sx, sz)
        const fill = s < bestSeg ? 1 : s === bestSeg ? bestU : 0
        if (fill > 0.015) {
          const drawLen = segLen * fill
          dummy.position.set(ax + sx * fill * 0.5, 0.021, az + sz * fill * 0.5)
          dummy.rotation.set(0, segYaw, 0)
          dummy.scale.set(s === bestSeg ? 0.64 : 0.48, 1, drawLen)
          dummy.updateMatrix()
          runnerWakeMesh.setMatrixAt(s, dummy.matrix)
        } else {
          dummy.position.set(0, -50, 0)
          dummy.rotation.set(0, 0, 0)
          dummy.scale.set(0.001, 0.001, 0.001)
          dummy.updateMatrix()
          runnerWakeMesh.setMatrixAt(s, dummy.matrix)
        }
      }
      runnerWakeMesh.instanceMatrix.needsUpdate = true
      const remTicksRace = frame.arrivalTick != null ? frame.arrivalTick - frame.tick : Infinity
      effects.updateRunnerChevrons(
        !frame.play && rSpeed > 0.002,
        DIAMOND_PATH[bestSeg][0],
        DIAMOND_PATH[bestSeg][1],
        DIAMOND_PATH[bestSeg + 1][0],
        DIAMOND_PATH[bestSeg + 1][1],
        bestU,
        animTick,
        remTicksRace <= 80,
        diveActive,
      )
    } else {
      runnerWakeMesh.visible = false
      effects.updateRunnerChevrons(false, 0, 0, 0, 0, 0, animTick, false, false)
    }
    prevRunnerX = frame.runner.x
    prevRunnerZ = frame.runner.z

    // --- 8. Living and posthumous base occupants ---
    for (let i = 0; i < baseSlots.length; i++) {
      const slot = baseSlots[i]
      if (slot.state === 'empty') continue
      if (slot.state === 'dead') {
        crew.seated(i)
        continue
      }
      const hideArrivalDuplicate = (frame.play?.result === 'safe' || frame.play?.result === 'clear') && showRunner && activeBase === slot.base && slot.state === 'living'
      slot.living.root.visible = !hideArrivalDuplicate
      if (hideArrivalDuplicate) continue
      const tuck = showRunner && activeBase === slot.base
      const targetX = tuck ? slot.tuckX : slot.restX
      const targetZ = tuck ? slot.tuckZ : slot.restZ
      slot.living.root.position.x += (targetX-slot.living.root.position.x)*.2
      slot.living.root.position.z += (targetZ-slot.living.root.position.z)*.2
      const readyBounce = Math.abs(Math.sin(animTick*.065+i*1.9))*.055
      slot.living.body.position.y = readyBounce
      slot.living.body.rotation.x = .14
      slot.living.leftArm.rotation.x = slot.living.rightArm.rotation.x = -.38-readyBounce*2
    }

    // --- 9. Pitcher Delivery, Tells, Step-Aside & Subtle Idle Life ---
    pitcher.update(frame, { dt, animTick, batting, previewActive: lane.guide.visible, windup: batting ? delivery ?? undefined : undefined })
    if (batting && delivery !== null && delivery < 1) {
      // He still has it. It meets the lane as his arm comes through.
      pitcher.hand(ballMesh.position)
      const drop = T.MathUtils.smoothstep(delivery, .84, 1)
      ballMesh.position.x += (frame.ball.x - ballMesh.position.x) * drop
      ballMesh.position.y += (frame.ball.y - ballMesh.position.y) * drop
      ballMesh.position.z += (frame.ball.z - ballMesh.position.z) * drop
    }
    effects.updateMistake(batting && (delivery ?? 1) >= 1 && frame.tick > 0 && !hasContact && !frame.play && hittable(frame), ballMesh.position, animTick, dt)

    // --- 10. Particles, Shockwaves, Foul Gutter Glow, Crowd Wave & Scoreboard Life ---
    let chips = 0
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = particles[i]
      if (!p.active) continue
      p.age += dt
      if (p.age >= p.life) {
        p.active = false
        continue
      }
      p.vy -= 14 * dt
      p.x += p.vx * dt
      p.y = Math.max(0.05, p.y + p.vy * dt)
      p.z += p.vz * dt
      const k = (1 - p.age / p.life) * p.size
      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(p.age * 8, p.age * 6, 0)
      dummy.scale.set(k, k, k)
      dummy.updateMatrix()
      particleMesh.setMatrixAt(chips, dummy.matrix)
      tmpCol.setHex(p.color)
      particleMesh.setColorAt(chips++, tmpCol)
    }
    particleMesh.count = chips
    particleMesh.visible = chips > 0
    particleMesh.instanceMatrix.needsUpdate = true
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true

    for (let w=0;w<shockwaves.length;w++) {
      const sw = shockwaves[w]
      if (sw.age < sw.life) {
        sw.age += dt
        const t = clamp(sw.age / sw.life, 0, 1)
        const s = 0.4 + t * sw.maxScale
        sw.mesh.scale.set(s, 1, s)
        sw.mat.opacity = (1 - t) * 0.85
        if (t >= 1) sw.mesh.visible = false
      }
    }

    // Foul gutter flash
    const foulOpacity = foulFlashAge < 0.7 ? (1 - foulFlashAge / 0.7) * 0.75 : 0
    stadium.gutterGlowLeft.opacity = foulFlashSide === -1 ? foulOpacity : 0
    stadium.gutterGlowRight.opacity = foulFlashSide === 1 ? foulOpacity : 0

    // Swaying outfield pennants
    for (let i = 0; i < stadium.pennants.length; i++) {
      const f = stadium.pennants[i]
      const baseYaw = (f.userData.baseYaw as number) ?? 0.5
      f.rotation.y = baseYaw + Math.sin(animTick * 0.055 + i * 1.1) * 0.22
    }

    // Outfield crowd celebration wave & late-game tension standing. Freeze for the obituary.
    const crowdEnergy = isDead ? 0 : celebrateAge < 3.0 ? clamp(1 - celebrateAge / 3.0, 0, 1) : 0
    if(!frame.coastTick)stadium.updateCrowd(crowdEnergy, isDead ? 0 : animTick, isDead ? 0 : stakesTension)

    // Scoreboard 10-bulb marquee reactivity (1 instanced draw call)
    for (let i = 0; i < 10; i++) {
      if (isDead) {
        tmpCol.setHex(0x45352b)
      } else if (celebrateAge < 2.6) {
        const chase = Math.floor(animTick / 5 + i) % 2 === 0
        tmpCol.setHex(chase ? 0xffe45e : 0x3ef28f)
      } else if (activeBase) {
        tmpCol.setHex(i < standing ? 0xffd24c : 0x26343c)
      } else if (stakesTension >= 0.7) {
        const hot = Math.floor(animTick / 10 + i) % 2 === 0
        tmpCol.setHex(hot ? 0xff623b : 0xffe178)
      } else {
        tmpCol.setHex(0xffe184)
      }
      stadium.scoreboardLampMesh.setColorAt(i, tmpCol)
    }
    if (stadium.scoreboardLampMesh.instanceColor) stadium.scoreboardLampMesh.instanceColor.needsUpdate = true

    flashAge += dt
    if (flash.visible) {
      flash.visible = flashAge < .143
      flash.material.opacity = clamp(1-flashAge/.143,0,1)
      flash.scale.setScalar(1.46+flashAge*6)
    }
    let clouds = 0
    for (let i=0;i<puffCount;i++) {
      const p = puffs[i]
      if (p.age >= 1) continue
      p.age = Math.min(1,p.age+dt*(p.clay ? 2.95 : 2.4))
      const t = p.age, drift = 1-(1-t)**2
      const size = (p.clay ? .58*p.clay+2.18*t : .65+1.75*t)*Math.sqrt(1-t)
      dummy.position.set(p.x+p.dx*drift,.12+(.28+.17*p.clay)*drift,p.z+p.dz*drift)
      // Fan overlapping clouds in different planes for both foul-line and overhead views.
      dummy.rotation.set(-.85,p.clay ? (i%3-1)*1.04 : 0,p.clay ? p.dx*.25 : 0,'YXZ')
      dummy.scale.set(size,size*.69,1)
      dummy.updateMatrix()
      dust.setMatrixAt(clouds,dummy.matrix)
      dust.setColorAt(clouds++,tmpCol.setHex(p.clay ? (i%2 ? 0xf7bd86 : 0xd78144) : 0xfff1c5))
    }
    dust.count = clouds
    dust.visible = clouds > 0
    dust.instanceMatrix.needsUpdate = true
    if (dust.instanceColor) dust.instanceColor.needsUpdate = true

    // --- 11. Field Identity Signifiers & Dynamic Kinetic Effects ---
    fieldIdentity.update(frame, {
      dt,
      animTick,
      pulse,
      batting,
      aimStrip: currentAimStrip,
      lockedPower,
      lockAge,
      activeStanding,
      standingCount: standing,
      diveActive,
      showRunner,
      contactTick,
      weight: frameWeight,
    })
    const spareInFlightNow = !frame.play && returnAge < 4 && !windupHoldBall
    effects.updateSpareBallMarker(
      spareInFlightNow,
      targetBallX,
      targetBallY,
      targetBallZ,
      frame.ballVel,
      pulse,
    )
    const showShell =
      !windupHoldBall &&
      ((hasContact && contactAge > .04 && contactAge < (isCleanExit ? 2.8 : 0.7) && !frame.base) ||
        isCleanExit ||
        frame.play?.result === 'homer' ||
        spareInFlightNow)
    effects.updateBallShell(
      showShell,
      ballMesh.position,
      frame.ballVel,
      frameWeight,
      frame.play?.result === 'homer' || ballAlt > 1.8,
      pachinkoCombo,
      isCleanExit && hasContact && !spareInFlightNow,
    )
    const seamInFlight =
      !windupHoldBall &&
      !hasContact &&
      !frame.play &&
      Boolean(frame.plan) &&
      frame.tick > 0 &&
      targetBallZ > -14.8 &&
      targetBallZ < 2.2
    effects.updatePitchSeam(seamInFlight, ballMesh.position, frame.plan, animTick)
    effects.step(dt)
    syncFieldLighting(dt)
  }

  const dispose = (): void => {
    scene.traverse(obj => {
      if (obj instanceof T.InstancedMesh) obj.dispose()
    })
    sun.dispose()
    scene.environment = scene.background = null
    reg.dispose()
    scene.clear()
  }

  // The score is final. Let the ball roll out and the cap land on its own
  // clock so the next pitch can begin immediately.
  function aftermath(frame: Frame, seconds: number) {
    const safeSec = Number.isFinite(seconds) ? Math.max(0, seconds) : 0
    const aftermathDt =
      lastAftermathSec < 0 || safeSec < lastAftermathSec ? 0 : clamp(safeSec - lastAftermathSec, 0, 0.08)
    lastAftermathSec = safeSec
    officiate(frame.play,safeSec)
    pitcher.aftermath(frame,safeSec)
    crew.animate(safeSec,frame.play?.result==='death')
    if (crew.scoring()) ump.root.position.x = UMP_HOME_X+2.35*T.MathUtils.smoothstep(safeSec,.44,1.22)
    if (fielderKoActive) {
      updateFielderKo(fielderKoAge + safeSec)
    } else if (hasCaught && !fielderKoActive) {
      // Keep the caught ball proudly cradled in the fielder's raised left glove during aftermath
      const t = catchAge + safeSec
      const absorb = Math.sin(clamp(t / 0.26, 0, 1) * Math.PI)
      const settle = T.MathUtils.smoothstep(t, 0.22, 0.52)
      fielder.body.position.y = -0.18 * absorb
      fielder.body.rotation.x = 0.22 * absorb - 0.06 * settle
      fielder.leftArm.rotation.set(-2.2 + 0.72 * absorb - 0.12 * settle, 0, -0.24)
      fielder.rightArm.rotation.set(-1.75 + 0.55 * absorb, 0, 0.34)
      fielder.root.updateWorldMatrix(true, false)
      tmpUp.set(0, -0.62, 0.16)
      fielder.leftArm.localToWorld(tmpUp)
      ballMesh.position.set(tmpUp.x, Math.max(BALL_RADIUS, tmpUp.y), tmpUp.z)
      ballShadow.position.set(tmpUp.x, 0.017, tmpUp.z)
    }
    if (frame.play?.result === 'death') {
      trailMesh.visible = false
      const t = Math.min(safeSec, 0.62)
      const fall = Math.min(t, 0.46)
      const bounce = Math.max(0, t - 0.46)
      fallenCap.position.set(
        -.84 + .94 * fall,
        4.9 * (0.46 * 0.46 - fall * fall) + Math.max(0, 4.9 * bounce * (0.15 - bounce)) + 0.055,
        .35 + 2.21 * fall,
      )
      // Deflect the stopped pitch clear of the collapsed torso. Only the
      // presentation rolls out, leaving the recorded simulation untouched.
      const deflect = 1-(1-clamp(safeSec/.57,0,1))**2
      ballMesh.position.set(frame.ball.x+1.59*deflect,frame.ball.y,frame.ball.z-.39*deflect)
      ballMesh.rotation.set(0,.27*deflect,-4.06*deflect)
      ballShadow.position.set(ballMesh.position.x,.017,ballMesh.position.z)
      fallenCap.rotation.y = 2.7 - 5.3 * fall
      capShadow.visible = true
      capShadow.position.set(fallenCap.position.x,.016,fallenCap.position.z)
      stadium.updateCrowd(0, 0, 0)
      return
    }
    if (aftermathDt > 0) syncFieldLighting(aftermathDt)
    if (frame.play?.result === 'homer' || frame.play?.result === 'clear') {
      const energy = clamp(1 - safeSec / 2.8, 0, 1)
      stadium.updateCrowd(energy, frame.coastTick ?? frame.tick + Math.floor(safeSec * 120), stakesTension)
      if (frame.play?.result === 'homer' && (isCleanExit || frame.cleanExit)) {
        const volleyTimes = [0.05, 0.25, 0.55, 0.95, 1.45, 2.0, 2.6, 3.25]
        while (fireworkBurstIdx < volleyTimes.length && safeSec >= volleyTimes[fireworkBurstIdx]) {
          launchFireworkVolley(fireworkBurstIdx++)
        }
        if (aftermathDt > 0) effects.step(aftermathDt)
      } else if (aftermathDt > 0 && stadium.lights.brokenCount() > 0) {
        effects.step(aftermathDt)
      }
    }
  }

  const setBrokenLights = (ids: ReadonlySet<number> | readonly number[]) => {
    stadium.lights.setBrokenLights(ids)
    brownoutAge = 99
    syncFieldLighting(0)
  }

  return { scene, update, aftermath, setInning, setBoard, setPlayMode, setPitchPreview, setDeadFans:stadium.setDeadFans, setBrokenLights, setPitcher: pitcher.setLook, setDelivery: windup => { delivery = windup }, setStakes, setAim, dispose }
}
