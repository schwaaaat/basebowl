import * as T from 'three'
import { BASES, center, type Base, type BallWeight, type Frame, type Pin } from './contracts'
import type { ArtRegistry, ParkTextures } from '../art/textures'

export const BASE_COLORS: Record<Base, number> = {
  3: 0x12dbff,
  2: 0x19ec91,
  1: 0xff6652,
}

const BASE_LABELS: Record<Base, string> = {
  3: '3B',
  2: '2B',
  1: '1B',
}

type CrestState = 'idle' | 'target' | 'active' | 'split' | 'clear' | 'out' | 'safe'

type CrestCard = {
  base: Base
  mesh: T.Mesh
  mat: T.MeshBasicMaterial
  canvas?: HTMLCanvasElement
  ctx?: CanvasRenderingContext2D
  tex?: T.CanvasTexture
  stateKey: string
}

export type FieldIdentity = {
  update: (
    frame: Frame,
    opts: {
      dt: number
      animTick: number
      pulse: number
      batting: boolean
      aimStrip: number | null
      lockedPower: number | null
      lockAge: number
      activeStanding: readonly Pin[]
      standingCount: number
      diveActive: boolean
      showRunner: boolean
      contactTick: number
      weight: BallWeight
    },
  ) => void
  onRackHit: (base: Base) => void
  onResult: (result: Frame['play'] | undefined, base?: Base) => void
  reset: () => void
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  return ctx ? [c, ctx] : null
}

function hexCss(hex: number): string {
  return '#' + hex.toString(16).padStart(6, '0')
}

function drawCrest(card: CrestCard, state: CrestState, standing: number, isTarget: boolean) {
  const key = `${state}:${standing}:${isTarget ? 1 : 0}`
  if (card.stateKey === key) return
  card.stateKey = key
  const { ctx, canvas, tex, base } = card
  if (!ctx || !canvas || !tex) {
    card.mat.color.setHex(
      state === 'clear'
        ? 0x3ef28f
        : state === 'out'
          ? 0xff5a45
          : state === 'split'
            ? 0xffd23f
            : isTarget
              ? BASE_COLORS[base]
              : 0xd8e2ec,
    )
    return
  }

  const w = canvas.width
  const h = canvas.height
  const accent = BASE_COLORS[base]
  const accentCss = hexCss(accent)

  ctx.clearRect(0, 0, w, h)

  // Retro AMF-inspired enamel crest body
  const bg =
    state === 'clear'
      ? '#0d3f2b'
      : state === 'out'
        ? '#4c161d'
        : state === 'split'
          ? '#3b2908'
          : state === 'safe'
            ? '#0c3948'
            : isTarget
              ? '#112940'
              : '#0e1d2c'

  const border =
    state === 'clear'
      ? '#62ffad'
      : state === 'out'
        ? '#ff6b57'
        : state === 'split'
          ? '#ffd54a'
          : state === 'safe'
            ? '#47ecff'
            : isTarget
              ? '#fff2a6'
              : accentCss

  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(6, 6, w - 12, h - 12, 16)
  ctx.fill()

  ctx.strokeStyle = border
  ctx.lineWidth = isTarget || state !== 'idle' ? 7 : 4.5
  ctx.stroke()

  // Left color tab stripe
  ctx.fillStyle = state === 'clear' ? '#3ef28f' : state === 'out' ? '#ff553b' : accentCss
  ctx.fillRect(14, 14, 14, h - 28)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  if (state === 'clear') {
    ctx.fillStyle = '#89ffbe'
    ctx.font = '900 54px Impact, "Arial Narrow", sans-serif'
    ctx.fillText('✕  ALL 10', w * 0.53, h * 0.52)
  } else if (state === 'out') {
    ctx.fillStyle = '#ff9884'
    ctx.font = '900 52px Impact, "Arial Narrow", sans-serif'
    ctx.fillText('/  SPARE', w * 0.53, h * 0.52)
  } else if (state === 'safe') {
    ctx.fillStyle = '#6cf2ff'
    ctx.font = '900 54px Impact, "Arial Narrow", sans-serif'
    ctx.fillText(`${BASE_LABELS[base]} SAFE`, w * 0.53, h * 0.52)
  } else if (state === 'split') {
    ctx.fillStyle = '#ffe052'
    ctx.font = '900 50px Impact, "Arial Narrow", sans-serif'
    ctx.fillText('SPLIT!', w * 0.53, h * 0.52)
  } else if (state === 'active' && standing > 0 && standing < 10) {
    ctx.fillStyle = accentCss
    ctx.font = '900 50px Impact, "Arial Narrow", sans-serif'
    ctx.fillText(BASE_LABELS[base], w * 0.34, h * 0.53)
    ctx.fillStyle = standing <= 3 ? '#ffe052' : '#fff7e0'
    ctx.font = '900 48px Impact, "Arial Narrow", sans-serif'
    ctx.fillText(`${standing} UP`, w * 0.72, h * 0.53)
  } else {
    ctx.fillStyle = isTarget ? '#fff9d6' : accentCss
    ctx.font = '900 62px Impact, "Arial Narrow", sans-serif'
    ctx.fillText(BASE_LABELS[base], w * 0.52, h * 0.54)
  }

  tex.needsUpdate = true
}

function createSymbolTexture(reg: ArtRegistry, symbol: 'X' | '/'): T.CanvasTexture | undefined {
  const pair = makeCanvas(256, 256)
  if (!pair) return undefined
  const [canvas, ctx] = pair
  ctx.clearRect(0, 0, 256, 256)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  if (symbol === 'X') {
    // Classic bowling Strike X with bright inner core
    ctx.strokeStyle = 'rgba(255, 224, 92, 0.45)'
    ctx.lineWidth = 44
    ctx.beginPath()
    ctx.moveTo(46, 46)
    ctx.lineTo(210, 210)
    ctx.moveTo(210, 46)
    ctx.lineTo(46, 210)
    ctx.stroke()

    ctx.strokeStyle = '#6dffb8'
    ctx.lineWidth = 22
    ctx.stroke()

    ctx.strokeStyle = '#fffce0'
    ctx.lineWidth = 9
    ctx.stroke()
  } else {
    // Classic bowling Spare slash /
    ctx.strokeStyle = 'rgba(255, 86, 59, 0.45)'
    ctx.lineWidth = 44
    ctx.beginPath()
    ctx.moveTo(56, 210)
    ctx.lineTo(200, 46)
    ctx.stroke()

    ctx.strokeStyle = '#ff6b4a'
    ctx.lineWidth = 22
    ctx.stroke()

    ctx.strokeStyle = '#ffe9cc'
    ctx.lineWidth = 9
    ctx.stroke()
  }

  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.needsUpdate = true
  return reg.tex(tex)
}

function createDiamondFrameGeometry(
  reg: ArtRegistry,
  outerHalf: number,
  thickness: number,
): T.BufferGeometry {
  const shape = new T.Shape()
  shape.moveTo(0, -outerHalf)
  shape.lineTo(outerHalf, 0)
  shape.lineTo(0, outerHalf)
  shape.lineTo(-outerHalf, 0)
  shape.closePath()

  const inner = Math.max(0.05, outerHalf - thickness)
  const hole = new T.Path()
  hole.moveTo(0, -inner)
  hole.lineTo(-inner, 0)
  hole.lineTo(0, inner)
  hole.lineTo(inner, 0)
  hole.closePath()
  shape.holes.push(hole)

  const geo = new T.ShapeGeometry(shape)
  geo.rotateX(-Math.PI / 2)
  return reg.geo(geo)
}

/**
 * Adds readable baseball/bowling hybrid identity and on-field game-state signifiers:
 * - Retro AMF-style 3B/2B/1B lane-number crests perched cleanly atop each pin-deck hood
 * - Bowling Strike (X) / Spare (/) deck floor emblems on rack clear or defensive out
 * - Dashed amber "Split Bridge" sightline connecting split pins on the maple deck
 * - Tight diamond finish-line frame around the active base bag + diegetic shrinking Clutch Dive timing ring
 * - Subtle bowling approach foul-line accents and ball-weight identity aura
 */
export function createFieldIdentity(
  scene: T.Scene,
  reg: ArtRegistry,
  textures: ParkTextures,
  low: boolean,
): FieldIdentity {
  const dummy = new T.Object3D()
  const tmpCol = new T.Color()

  // 1. Retro Bowling Alley Base-Number Crests atop each Pin-Deck Enamel Hood
  const crestGeo = reg.geo(new T.PlaneGeometry(1.78, 0.56))
  const postGeo = reg.geo(new T.BoxGeometry(0.08, 0.52, 0.08))
  const postMat = reg.mat(new T.MeshLambertMaterial({ color: 0x1b2c3d }))
  const crests: CrestCard[] = []
  const hoodFlashMats: T.MeshBasicMaterial[] = []

  for (let i = 0; i < BASES.length; i++) {
    const base = BASES[i]
    const c = center(base)
    const yaw = Math.atan2(-c.x, -c.z)
    const hx = c.x - 2.98 * Math.sin(yaw)
    const hz = c.z - 2.98 * Math.cos(yaw)

    // Twin short steel mounting stanchions anchoring the retro crest cleanly onto the enamel hood
    for (const side of [-0.56, 0.56]) {
      const post = new T.Mesh(postGeo, postMat)
      post.position.set(hx + side * Math.cos(yaw), 0.54, hz - side * Math.sin(yaw))
      post.rotation.y = yaw
      scene.add(post)
    }

    const pair = makeCanvas(256, 80)
    let tex: T.CanvasTexture | undefined
    if (pair) {
      tex = new T.CanvasTexture(pair[0])
      tex.colorSpace = T.SRGBColorSpace
      tex.anisotropy = 4
      reg.tex(tex)
    }
    const mat = reg.mat(
      new T.MeshBasicMaterial({
        map: tex ?? null,
        color: tex ? 0xffffff : BASE_COLORS[base],
        transparent: true,
        alphaTest: 0.2,
        depthWrite: true,
      }),
    )
    const mesh = new T.Mesh(crestGeo, mat)
    // Elevated cleanly above the back-row pin heads (y = 0.94) so 3B/2B/1B read 100% clear from home plate
    mesh.position.set(hx, 0.94, hz)
    mesh.rotation.set(-0.24, yaw, 0, 'YXZ')
    mesh.renderOrder = 6
    scene.add(mesh)

    const card: CrestCard = {
      base,
      mesh,
      mat,
      canvas: pair?.[0],
      ctx: pair?.[1],
      tex,
      stateKey: '',
    }
    drawCrest(card, 'idle', 10, false)
    crests.push(card)

    // Thin top accent light strip along the enamel hood that flashes on pin/rack impact
    const flashMat = reg.mat(
      new T.MeshBasicMaterial({
        color: BASE_COLORS[base],
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    )
    const flashBar = new T.Mesh(reg.geo(new T.BoxGeometry(4.24, 0.055, 0.09)), flashMat)
    flashBar.position.set(hx + 0.22 * Math.sin(yaw), 0.42, hz + 0.22 * Math.cos(yaw))
    flashBar.rotation.y = yaw
    scene.add(flashBar)
    hoodFlashMats.push(flashMat)
  }

  // 2. Bowling Foul-Line Brass Strip & Range-Finder Approach Dots on the Maple Lane
  const foulStrip = new T.Mesh(
    reg.geo(new T.PlaneGeometry(2.34, 0.085)).rotateX(-Math.PI / 2),
    reg.mat(
      new T.MeshBasicMaterial({
        color: 0x3b1e0c,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    ),
  )
  foulStrip.position.set(0, 0.011, -13.95)
  scene.add(foulStrip)

  // Subtle metallic foul-line highlight right behind the pitcher's release edge
  const approachDots = new T.InstancedMesh(
    reg.geo(new T.CircleGeometry(0.055, low ? 6 : 10)).rotateX(-Math.PI / 2),
    reg.mat(new T.MeshBasicMaterial({ color: 0x3f230f, transparent: true, opacity: 0.78, depthWrite: false })),
    7,
  )
  for (let i = 0; i < 7; i++) {
    dummy.position.set((i - 3) * 0.31, 0.012, -11.4)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.setScalar(i === 3 ? 1.3 : 1)
    dummy.updateMatrix()
    approachDots.setMatrixAt(i, dummy.matrix)
  }
  approachDots.instanceMatrix.needsUpdate = true
  scene.add(approachDots)

  // 3. Pin-Deck Bowling Strike (X) & Spare (/) Floor Stamp
  const strikeTex = createSymbolTexture(reg, 'X')
  const spareTex = createSymbolTexture(reg, '/')
  const stampMat = reg.mat(
    new T.MeshBasicMaterial({
      map: strikeTex ?? null,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const stampMesh = new T.Mesh(reg.geo(new T.PlaneGeometry(3.2, 3.2)).rotateX(-Math.PI / 2), stampMat)
  stampMesh.visible = false
  stampMesh.renderOrder = 5
  scene.add(stampMesh)

  // 4. Split Bridge Dashed Beam (connects two widely separated standing pins so players immediately cheer a split!)
  const splitDashCount = 7
  const splitDashMesh = new T.InstancedMesh(
    reg.geo(new T.PlaneGeometry(0.14, 0.24)).rotateX(-Math.PI / 2),
    reg.mat(
      new T.MeshBasicMaterial({
        color: 0xffd54a,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
    splitDashCount,
  )
  splitDashMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  splitDashMesh.visible = false
  splitDashMesh.renderOrder = 4
  scene.add(splitDashMesh)

  // 5. Crisp Diamond Finish-Line Bag Frame + Diegetic Shrinking Clutch-Dive Timing Ring
  const bagFrameMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0x35e8ff,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  const bagFrameMesh = new T.Mesh(createDiamondFrameGeometry(reg, 0.68, 0.13), bagFrameMat)
  bagFrameMesh.visible = false
  bagFrameMesh.renderOrder = 4
  scene.add(bagFrameMesh)

  const diveRingMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffda45,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const diveRingMesh = new T.Mesh(createDiamondFrameGeometry(reg, 0.72, 0.11), diveRingMat)
  diveRingMesh.visible = false
  diveRingMesh.renderOrder = 5
  scene.add(diveRingMesh)

  // 6. Batter Power-Lock Ground Charge Arc (compact ring cleanly inside the batter's box!)
  const powerRingMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffd54a,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const powerRingMesh = new T.Mesh(
    reg.geo(new T.RingGeometry(0.46, 0.60, low ? 16 : 28)).rotateX(-Math.PI / 2),
    powerRingMat,
  )
  powerRingMesh.visible = false
  powerRingMesh.renderOrder = 4
  scene.add(powerRingMesh)

  // 7. Ball-Weight Signature Ground Glow (distinguishes 8 lb Flyer / 12 lb Curve / 16 lb Anvil on sight!)
  const weightAuraMat = reg.mat(
    new T.MeshBasicMaterial({
      alphaMap: textures.falloff,
      color: 0x1ee8ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const weightAura = new T.Mesh(reg.geo(new T.PlaneGeometry(1.55, 1.55)).rotateX(-Math.PI / 2), weightAuraMat)
  weightAura.visible = false
  weightAura.renderOrder = 3
  scene.add(weightAura)

  // Internal animation timers
  const hoodFlashes = [0, 0, 0]
  let stampAge = 999
  let stampBase: Base | undefined
  let stampKind: 'X' | '/' | null = null

  const reset = () => {
    hoodFlashes[0] = hoodFlashes[1] = hoodFlashes[2] = 0
    stampAge = 999
    stampBase = undefined
    stampKind = null
    stampMesh.visible = false
    splitDashMesh.visible = false
    bagFrameMesh.visible = false
    diveRingMesh.visible = false
    powerRingMesh.visible = false
    weightAura.visible = false
    for (let i = 0; i < crests.length; i++) {
      drawCrest(crests[i], 'idle', 10, false)
      crests[i].mesh.scale.setScalar(1)
    }
  }

  const onRackHit = (base: Base) => {
    hoodFlashes[base - 1] = 1
  }

  const onResult = (result: Frame['play'] | undefined, base?: Base) => {
    if (!result) return
    const targetBase = result.base ?? base
    if (!targetBase) return
    if (result.result === 'clear') {
      stampKind = 'X'
      stampBase = targetBase
      stampAge = 0
      hoodFlashes[targetBase - 1] = 1.35
    } else if (result.result === 'out') {
      stampKind = '/'
      stampBase = targetBase
      stampAge = 0
      hoodFlashes[targetBase - 1] = 1.15
    }
  }

  const update: FieldIdentity['update'] = (frame, opts) => {
    const {
      dt,
      pulse,
      batting,
      aimStrip,
      lockedPower,
      lockAge,
      activeStanding,
      standingCount,
      diveActive,
      showRunner,
      contactTick,
      weight,
    } = opts

    const activeBase = frame.base
    const isSplit =
      Boolean(activeBase) &&
      !frame.play &&
      standingCount === 2 &&
      Math.hypot(
        activeStanding[0].pos.x - activeStanding[1].pos.x,
        activeStanding[0].pos.z - activeStanding[1].pos.z,
      ) > 1.5

    // Determine which base is currently targeted by the plate aim band (strip 0 -> 3B, 2 -> 2B, 4 -> 1B)
    const aimedBase: Base | null =
      aimStrip === 0 ? 3 : aimStrip === 2 ? 2 : aimStrip === 4 ? 1 : null

    // Update the 3 retro bowling crests + hood accent flashes
    for (let i = 0; i < BASES.length; i++) {
      const base = BASES[i]
      const card = crests[i]
      hoodFlashes[i] = Math.max(0, hoodFlashes[i] - dt * 2.4)

      let state: CrestState = 'idle'
      if (frame.play && (frame.play.base ?? activeBase) === base) {
        if (frame.play.result === 'clear') state = 'clear'
        else if (frame.play.result === 'out') state = 'out'
        else if (frame.play.result === 'safe') state = 'safe'
      } else if (activeBase === base) {
        state = isSplit ? 'split' : 'active'
      }

      const isTarget = !activeBase && !frame.play && aimedBase === base
      drawCrest(card, state, activeBase === base ? standingCount : 10, isTarget)

      const pop =
        state === 'clear' || state === 'split'
          ? 1.12 + pulse * 0.08
          : isTarget || activeBase === base
            ? 1.07 + pulse * 0.04
            : 1.0
      card.mesh.scale.setScalar(pop)

      const fMat = hoodFlashMats[i]
      if (state === 'clear') {
        fMat.color.setHex(0x4dff9e)
        fMat.opacity = 0.78 + pulse * 0.22
      } else if (state === 'out') {
        fMat.color.setHex(0xff553b)
        fMat.opacity = 0.72 + pulse * 0.2
      } else if (isSplit) {
        fMat.color.setHex(0xffd54a)
        fMat.opacity = 0.74 + pulse * 0.24
      } else if (isTarget || activeBase === base) {
        fMat.color.setHex(BASE_COLORS[base]).lerp(tmpCol.setHex(0xffffff), hoodFlashes[i] * 0.75)
        fMat.opacity = clamp(0.55 + pulse * 0.25 + hoodFlashes[i] * 0.45, 0, 1)
      } else {
        fMat.color.setHex(BASE_COLORS[base])
        fMat.opacity = 0.22 + hoodFlashes[i] * 0.7
      }
    }

    // Strike X / Spare / floor emblem
    if (stampKind && stampBase && stampAge < 2.2) {
      stampAge += dt
      const c = center(stampBase)
      const angleToHome = Math.atan2(c.x, -c.z)
      const sin = Math.sin(-angleToHome)
      const cos = Math.cos(-angleToHome)
      stampMesh.visible = true
      stampMesh.position.set(c.x - 0.35 * sin, 0.036, c.z - 0.35 * cos)
      stampMesh.rotation.set(0, -angleToHome, 0)
      stampMat.map = (stampKind === 'X' ? strikeTex : spareTex) ?? null
      const enter = 1 - Math.pow(1 - clamp(stampAge / 0.16, 0, 1), 3)
      const fade = 1 - T.MathUtils.smoothstep(stampAge, 1.25, 2.2)
      const s = 0.65 + enter * 0.45 + Math.sin(stampAge * 10) * 0.03 * fade
      stampMesh.scale.set(s, 1, s)
      stampMat.opacity = fade * 0.88
    } else {
      stampMesh.visible = false
    }

    // Split Bridge dashed glow beam between the two split pins
    if (isSplit) {
      const a = activeStanding[0].pos
      const b = activeStanding[1].pos
      const dx = b.x - a.x
      const dz = b.z - a.z
      const dist = Math.hypot(dx, dz)
      const yaw = Math.atan2(dx, dz)
      splitDashMesh.visible = true
      for (let i = 0; i < splitDashCount; i++) {
        const u = (i + 0.5) / splitDashCount
        dummy.position.set(a.x + dx * u, 0.031, a.z + dz * u)
        dummy.rotation.set(0, yaw, 0)
        const dashLen = clamp((dist / splitDashCount) * 0.52, 0.1, 0.34)
        dummy.scale.set(0.85 + pulse * 0.25, 1, dashLen / 0.24)
        dummy.updateMatrix()
        splitDashMesh.setMatrixAt(i, dummy.matrix)
      }
      splitDashMesh.instanceMatrix.needsUpdate = true
      ;(splitDashMesh.material as T.MeshBasicMaterial).opacity = 0.58 + pulse * 0.38
    } else {
      splitDashMesh.visible = false
    }

    // Active Base Bag Finish-Line Diamond Frame & Diegetic Clutch-Dive Timing Ring
    if (activeBase && (!frame.play || frame.play.result === 'safe' || frame.play.result === 'out')) {
      const c = center(activeBase)
      const angleToHome = Math.atan2(c.x, -c.z)
      const sin = Math.sin(-angleToHome)
      const cos = Math.cos(-angleToHome)
      const bagX = c.x + 1.98 * sin
      const bagZ = c.z + 1.98 * cos

      bagFrameMesh.visible = true
      bagFrameMesh.position.set(bagX, 0.034, bagZ)
      bagFrameMesh.rotation.set(0, -angleToHome, 0)
      const bagPulse = 1 + pulse * 0.08
      bagFrameMesh.scale.set(bagPulse, 1, bagPulse)

      const remaining = frame.arrivalTick != null ? frame.arrivalTick - frame.tick : Infinity
      const inDiveWindow =
        batting &&
        !frame.play &&
        !diveActive &&
        showRunner &&
        frame.tick > contactTick + 35 &&
        remaining >= 6 &&
        remaining <= 54
      const approachingDive =
        batting &&
        !frame.play &&
        !diveActive &&
        showRunner &&
        frame.tick > contactTick + 35 &&
        remaining > 54 &&
        remaining <= 95

      if (frame.play?.result === 'safe') {
        bagFrameMat.color.setHex(0x4dff9e)
        bagFrameMat.opacity = 0.92
      } else if (frame.play?.result === 'out') {
        bagFrameMat.color.setHex(0xff563b)
        bagFrameMat.opacity = 0.85
      } else if (inDiveWindow) {
        bagFrameMat.color.setHex(0xffdc42)
        bagFrameMat.opacity = 0.88 + pulse * 0.12
      } else {
        bagFrameMat.color.setHex(0x35e8ff)
        bagFrameMat.opacity = 0.72 + pulse * 0.22
      }

      if (inDiveWindow || approachingDive) {
        diveRingMesh.visible = true
        diveRingMesh.position.set(bagX, 0.038, bagZ)
        diveRingMesh.rotation.set(0, -angleToHome, 0)
        // Closes smoothly from 2.35x -> 1.05x as runner nears the exact clutch dive window
        const frac = clamp((remaining - 6) / (95 - 6), 0, 1)
        const ringScale = 1.04 + frac * 1.4
        diveRingMesh.scale.set(ringScale, 1, ringScale)
        if (inDiveWindow) {
          diveRingMat.color.setHex(0xffde45)
          diveRingMat.opacity = 0.76 + pulse * 0.24
        } else {
          diveRingMat.color.setHex(0x4be6ff)
          diveRingMat.opacity = 0.34 + (1 - frac) * 0.28
        }
      } else {
        diveRingMesh.visible = false
      }
    } else {
      bagFrameMesh.visible = false
      diveRingMesh.visible = false
    }

    // Batter Power-Lock Ground Charge Aura kept neatly inside the left batter's box (never spills onto maple)
    if (batting && lockedPower !== null && !frame.play && !showRunner && lockAge < 1.8) {
      powerRingMesh.visible = true
      powerRingMesh.position.set(-1.32, 0.024, 0.22)
      const full = lockedPower >= 0.95
      const pop = 1 + Math.max(0, 1 - lockAge / 0.15) * 0.28 + pulse * 0.04
      powerRingMesh.scale.set(pop, 1, pop)
      powerRingMat.color.setHex(full ? 0xfff094 : lockedPower >= 0.72 ? 0xffbf2e : 0x3be5ff)
      powerRingMat.opacity = (full ? 0.56 : 0.36) + pulse * 0.14
    } else {
      powerRingMesh.visible = false
    }

    // Ball-Weight Signature Ground Glow (8 lb cyan Flyer / 16 lb molten Anvil; suppressed during spare throw so fiery crimson ring owns contrast)
    const speedSq = frame.ballVel
      ? frame.ballVel.x * frame.ballVel.x + frame.ballVel.z * frame.ballVel.z
      : 0
    const showWeightAura =
      !frame.play && !frame.base && frame.ball.y < 1.4 && (weight !== 12 || speedSq > 190)
    if (showWeightAura) {
      weightAura.visible = true
      weightAura.position.set(frame.ball.x, 0.026, frame.ball.z)
      const altFade = clamp(1 - Math.max(0, frame.ball.y - 0.39) / 1.0, 0, 1)
      if (weight === 8) {
        weightAuraMat.color.setHex(0x2cf2ff)
        weightAuraMat.opacity = (0.38 + pulse * 0.16) * altFade
        weightAura.scale.setScalar(1.0 + pulse * 0.14)
      } else if (weight === 16) {
        weightAuraMat.color.setHex(0xff8424)
        weightAuraMat.opacity = (0.46 + pulse * 0.18) * altFade
        weightAura.scale.setScalar(1.18 + pulse * 0.14)
      } else {
        weightAuraMat.color.setHex(0xffd24a)
        weightAuraMat.opacity = 0.28 * altFade
        weightAura.scale.setScalar(1.05)
      }
    } else {
      weightAura.visible = false
    }
  }

  return { update, onRackHit, onResult, reset }
}
