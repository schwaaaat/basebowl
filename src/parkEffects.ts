import * as T from 'three'
import type { BallWeight, Vec } from './contracts'
import type { ArtRegistry, ParkTextures } from '../art/textures'

const CHEVRON_COUNT = 6
const STREAK_COUNT = 28

type Streak = {
  active: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  age: number
  life: number
  len: number
  color: number
}

export type ParkEffects = {
  triggerContact: (
    pos: Vec,
    vel: Vec | undefined,
    power: number,
    quality: number,
    weight: BallWeight,
  ) => void
  triggerPinBurst: (pos: Vec, vel: Vec | undefined, heavy: boolean) => void
  triggerRackCrash: (pos: Vec, vel: Vec | undefined, weight: BallWeight) => void
  updateSwingArc: (
    visible: boolean,
    batterX: number,
    batterZ: number,
    swingAge: number,
    lockedPower: number | null,
    contactQuality: number,
    weight: BallWeight,
  ) => void
  updateRunnerChevrons: (
    visible: boolean,
    ax: number,
    az: number,
    bx: number,
    bz: number,
    progressU: number,
    animTick: number,
    urgent: boolean,
    diving: boolean,
  ) => void
  updateSpareBallMarker: (
    visible: boolean,
    ballX: number,
    ballY: number,
    ballZ: number,
    vel: Vec | undefined,
    pulse: number,
  ) => void
  updateBallShell: (
    visible: boolean,
    ballPos: Vec,
    ballVel: Vec | undefined,
    weight: BallWeight,
    isHomer: boolean,
    combo: number,
  ) => void
  step: (dt: number) => void
  reset: () => void
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v
}

/** Tapered crescent ribbon spanning an arc from startAngle to endAngle in the XZ plane. */
function createCrescentArcGeometry(
  reg: ArtRegistry,
  innerR: number,
  outerR: number,
  segments: number,
  spanRad: number,
): T.BufferGeometry {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const ang = -spanRad * 0.5 + t * spanRad
    // Taper smoothly at trailing tail (t -> 0) and crisp leading edge (t -> 1)
    const widthProfile = Math.sin(Math.pow(t, 0.72) * Math.PI)
    const r0 = T.MathUtils.lerp(outerR - 0.14, innerR, widthProfile)
    const r1 = outerR + widthProfile * 0.08
    const c = Math.cos(ang)
    const s = -Math.sin(ang)
    const alphaLead = Math.pow(t, 1.35)

    positions.push(c * r0, 0, s * r0)
    colors.push(alphaLead, alphaLead, alphaLead, alphaLead * 0.35)

    positions.push(c * r1, 0, s * r1)
    colors.push(alphaLead, alphaLead, alphaLead, alphaLead)

    if (i > 0) {
      const base = (i - 1) * 2
      indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3)
    }
  }

  const geo = reg.geo(new T.BufferGeometry())
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  geo.setIndex(indices)
  return geo
}

function createStarburstGeometry(reg: ArtRegistry): T.BufferGeometry {
  const shape = new T.Shape()
  const spikes = 8
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 1.0 : 0.22
    const a = (i / (spikes * 2)) * Math.PI * 2
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return reg.geo(new T.ShapeGeometry(shape))
}

function createSpeedChevronGeometry(reg: ArtRegistry): T.BufferGeometry {
  const s = new T.Shape()
  s.moveTo(0, 0.38)
  s.lineTo(0.32, -0.14)
  s.lineTo(0.18, -0.26)
  s.lineTo(0, 0.04)
  s.lineTo(-0.18, -0.26)
  s.lineTo(-0.32, -0.14)
  s.closePath()
  return reg.geo(new T.ShapeGeometry(s)).rotateX(-Math.PI / 2)
}

export function createParkEffects(
  scene: T.Scene,
  reg: ArtRegistry,
  textures: ParkTextures,
  low: boolean,
): ParkEffects {
  const dummy = new T.Object3D()
  const tmpCol = new T.Color()
  const tmpDir = new T.Vector3()
  const tmpQuat = new T.Quaternion()
  const zAxis = new T.Vector3(0, 0, 1)

  // 1. Dynamic 3D Swept Bat Swing Crescent (replaces static flat ring)
  const swingGroup = new T.Group()
  swingGroup.visible = false
  const outerArcMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffe47a,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const innerArcMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const outerArc = new T.Mesh(
    createCrescentArcGeometry(reg, 0.62, 1.88, low ? 12 : 24, Math.PI * 1.15),
    outerArcMat,
  )
  const innerArc = new T.Mesh(
    createCrescentArcGeometry(reg, 1.32, 1.84, low ? 10 : 20, Math.PI * 0.92),
    innerArcMat,
  )
  innerArc.position.y = 0.02
  swingGroup.add(outerArc, innerArc)
  swingGroup.renderOrder = 6
  scene.add(swingGroup)

  // 2. Directional 3D Concussive Launch Ring + Secondary Shock Ring (oriented along exit velocity!)
  const launchRingGeo = reg.geo(new T.RingGeometry(0.68, 0.96, low ? 16 : 32))
  const launchRingMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xfff2b0,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const launchRing = new T.Mesh(launchRingGeo, launchRingMat)
  launchRing.visible = false
  launchRing.renderOrder = 7
  scene.add(launchRing)

  const launchRing2Mat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffa73b,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const launchRing2 = new T.Mesh(launchRingGeo, launchRing2Mat)
  launchRing2.visible = false
  launchRing2.renderOrder = 7
  scene.add(launchRing2)

  // 3. Contact Starburst Core (crossed camera-friendly planes at exact bat-ball contact)
  const starGeo = createStarburstGeometry(reg)
  const starMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xfff7cc,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const starGroup = new T.Group()
  const starA = new T.Mesh(starGeo, starMat)
  const starB = new T.Mesh(starGeo, starMat)
  starB.rotation.x = Math.PI * 0.5
  const starC = new T.Mesh(starGeo, starMat)
  starC.rotation.y = Math.PI * 0.5
  starGroup.add(starA, starB, starC)
  starGroup.visible = false
  starGroup.renderOrder = 8
  scene.add(starGroup)

  // 4. Rack Pocket Crash Ring (crisp, tight ring exploding perpendicular to ball's strike vector on rack impact)
  const rackRingGeo = reg.geo(new T.RingGeometry(0.82, 0.96, low ? 16 : 32))
  const rackRingMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffe478,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const rackRing = new T.Mesh(rackRingGeo, rackRingMat)
  rackRing.visible = false
  rackRing.renderOrder = 6
  scene.add(rackRing)

  // 5. Kinetic Velocity Streaks Pool (1 instanced draw call for contact splinters & pin explosions)
  const streakCount = low ? 14 : STREAK_COUNT
  const streaks: Streak[] = Array.from({ length: streakCount }, () => ({
    active: false,
    x: 0,
    y: -10,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 1,
    life: 0.25,
    len: 0.5,
    color: 0xffffff,
  }))
  const streakMesh = new T.InstancedMesh(
    reg.geo(new T.BoxGeometry(0.055, 0.055, 1.0)),
    reg.mat(
      new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
    streakCount,
  )
  streakMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  streakMesh.frustumCulled = false
  streakMesh.visible = false
  streakMesh.renderOrder = 7
  scene.add(streakMesh)

  // 6. Animated Basepath Speed Chevrons (1 instanced draw call)
  const chevronMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0x8ef7ff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const chevronMesh = new T.InstancedMesh(createSpeedChevronGeometry(reg), chevronMat, CHEVRON_COUNT)
  chevronMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  chevronMesh.frustumCulled = false
  chevronMesh.visible = false
  chevronMesh.renderOrder = 3
  scene.add(chevronMesh)

  // 7. Spare-Throw Ground Tracker Ring (fiery crimson-orange ring racing under the defense's return ball!)
  const spareRingMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xff4518,
      transparent: true,
      opacity: 0.92,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const spareRing = new T.Mesh(
    reg.geo(new T.RingGeometry(0.44, 0.68, low ? 14 : 24)).rotateX(-Math.PI / 2),
    spareRingMat,
  )
  spareRing.visible = false
  spareRing.renderOrder = 5
  scene.add(spareRing)

  // 8. Heavy Ball Launch / Homer Kinetic Shock Shell (open cone trailing fast-moving ball)
  const shellGeo = reg.geo(new T.ConeGeometry(0.54, 1.35, low ? 10 : 18, 1, true))
  shellGeo.rotateX(-Math.PI / 2)
  shellGeo.translate(0, 0, -0.52)
  const shellMat = reg.mat(
    new T.MeshBasicMaterial({
      alphaMap: textures.falloff,
      color: 0xffd54a,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const ballShell = new T.Mesh(shellGeo, shellMat)
  ballShell.visible = false
  ballShell.renderOrder = 6
  scene.add(ballShell)

  // Animation state
  let contactAge = 999
  let contactScale = 1
  const contactDir = new T.Vector3(0, 0, -1)
  const contactOrigin = new T.Vector3()
  let rackAge = 999
  let rackScale = 1
  let randSeed = 9187

  const nextRand = () => {
    randSeed = (randSeed * 16807) % 2147483647
    return (randSeed - 1) / 2147483646
  }

  const spawnStreaks = (
    x: number,
    y: number,
    z: number,
    count: number,
    baseSpeed: number,
    dirX: number,
    dirY: number,
    dirZ: number,
    colorA: number,
    colorB: number,
    lenScale = 1,
  ) => {
    let made = 0
    for (let i = 0; i < streakCount && made < count; i++) {
      const s = streaks[i]
      if (s.active) continue
      const ang = nextRand() * Math.PI * 2
      const elev = (nextRand() - 0.2) * 1.15
      const spd = baseSpeed * (0.55 + nextRand() * 0.75)
      s.active = true
      s.x = x
      s.y = y
      s.z = z
      s.vx = Math.cos(ang) * Math.cos(elev) * spd + dirX
      s.vy = Math.abs(Math.sin(elev)) * spd * 0.65 + dirY + 1.2
      s.vz = Math.sin(ang) * Math.cos(elev) * spd + dirZ
      s.age = 0
      s.life = 0.16 + nextRand() * 0.16
      s.len = (0.36 + nextRand() * 0.44) * lenScale
      s.color = made % 2 === 0 ? colorA : colorB
      made++
    }
  }

  const triggerContact: ParkEffects['triggerContact'] = (pos, vel, power, quality, weight) => {
    contactAge = 0
    const heavyBonus = weight === 16 ? 1.25 : weight === 8 ? 0.92 : 1.0
    const energy = clamp(power * (0.55 + quality * 0.55) * heavyBonus, 0.5, 1.85)
    contactScale = energy
    contactOrigin.set(pos.x, Math.max(0.42, pos.y), pos.z)

    if (vel && Math.hypot(vel.x, vel.y, vel.z) > 0.5) {
      contactDir.set(vel.x, vel.y * 0.65, vel.z).normalize()
    } else {
      contactDir.set(0, 0.1, -1).normalize()
    }

    tmpQuat.setFromUnitVectors(zAxis, contactDir)
    launchRing.position.copy(contactOrigin)
    launchRing.quaternion.copy(tmpQuat)
    launchRing.visible = true

    launchRing2.position.copy(contactOrigin).addScaledVector(contactDir, 0.35)
    launchRing2.quaternion.copy(tmpQuat)
    launchRing2.visible = true

    const primaryHex =
      weight === 16 ? 0xff932e : weight === 8 ? 0x42f3ff : quality >= 0.7 ? 0xffe45c : 0xfff3c4
    const accentHex = weight === 16 ? 0xff4c24 : quality >= 0.7 ? 0xffffff : 0xffbe55
    launchRingMat.color.setHex(0xfffbe0)
    launchRing2Mat.color.setHex(primaryHex)
    starMat.color.setHex(quality >= 0.7 ? 0xfffbe0 : primaryHex)

    starGroup.position.copy(contactOrigin)
    starGroup.rotation.set(nextRand() * 2, nextRand() * 2, nextRand() * 2)
    starGroup.visible = true

    spawnStreaks(
      contactOrigin.x,
      contactOrigin.y,
      contactOrigin.z,
      low ? 5 : quality >= 0.7 ? 12 : 8,
      7.2 * energy,
      contactDir.x * 8.5,
      contactDir.y * 5.0,
      contactDir.z * 8.5,
      primaryHex,
      accentHex,
      1.15 * heavyBonus,
    )
  }

  const triggerRackCrash: ParkEffects['triggerRackCrash'] = (pos, vel, weight) => {
    rackAge = 0
    rackScale = weight === 16 ? 1.38 : weight === 8 ? 0.96 : 1.15
    rackRing.position.set(pos.x, Math.max(0.5, pos.y), pos.z)
    if (vel && Math.hypot(vel.x, vel.z) > 0.5) {
      tmpDir.set(vel.x, 0.15, vel.z).normalize()
    } else {
      tmpDir.set(0, 0.15, -1).normalize()
    }
    rackRing.quaternion.setFromUnitVectors(zAxis, tmpDir)
    rackRingMat.color.setHex(weight === 16 ? 0xff9a38 : 0xffe36b)
    rackRing.visible = true

    spawnStreaks(
      pos.x,
      Math.max(0.45, pos.y),
      pos.z,
      low ? 5 : 10,
      7.5 * rackScale,
      tmpDir.x * 4.5,
      2.2,
      tmpDir.z * 4.5,
      0xfff3cc,
      0xff5242,
      1.1,
    )
  }

  const triggerPinBurst: ParkEffects['triggerPinBurst'] = (pos, vel, heavy) => {
    spawnStreaks(
      pos.x,
      Math.max(0.35, pos.y),
      pos.z,
      low ? 2 : heavy ? 4 : 3,
      heavy ? 6.4 : 4.8,
      (vel?.x ?? 0) * 0.45,
      1.4,
      (vel?.z ?? 0) * 0.45,
      0xfff6dc,
      0xe63946,
      heavy ? 0.95 : 0.72,
    )
  }

  const updateSwingArc: ParkEffects['updateSwingArc'] = (
    visible,
    batterX,
    batterZ,
    swingAge,
    lockedPower,
    contactQuality,
    weight,
  ) => {
    if (!visible || swingAge < 0 || swingAge > 0.22) {
      swingGroup.visible = false
      return
    }
    const t = clamp(swingAge / 0.22, 0, 1)
    const pwr = lockedPower ?? 0.65
    const full = pwr >= 0.95 || contactQuality >= 0.75

    swingGroup.visible = true
    swingGroup.position.set(batterX + 0.56, 0.96, batterZ - 0.14)
    // Align the blazing white leading edge directly onto the whipping ash bat barrel through contact & follow-through!
    const sweepProgress = 1 - Math.pow(1 - clamp(swingAge / 0.15, 0, 1), 1.85)
    swingGroup.rotation.set(0.08, -1.08 + sweepProgress * 1.72, -0.06)
    const arcScale = 0.92 + pwr * 0.24 + (full ? 0.1 : 0)
    swingGroup.scale.set(arcScale, 1, arcScale)

    const fade = Math.pow(1 - t, 1.3)
    outerArcMat.color.setHex(
      weight === 16 && full ? 0xff9b36 : full ? 0xffe052 : pwr >= 0.7 ? 0xffca64 : 0x8ef2ff,
    )
    outerArcMat.opacity = fade * (0.58 + pwr * 0.38)
    innerArcMat.color.setHex(0xffffff)
    innerArcMat.opacity = fade * (full ? 0.96 : 0.68)
  }

  const updateRunnerChevrons: ParkEffects['updateRunnerChevrons'] = (
    visible,
    ax,
    az,
    bx,
    bz,
    progressU,
    animTick,
    urgent,
    diving,
  ) => {
    if (!visible || progressU < 0.04) {
      chevronMesh.visible = false
      return
    }
    const sx = bx - ax
    const sz = bz - az
    const segLen = Math.hypot(sx, sz)
    if (segLen < 0.5) {
      chevronMesh.visible = false
      return
    }
    const yaw = Math.atan2(sx, sz)
    const scrollSpeed = diving ? 0.09 : urgent ? 0.068 : 0.045
    const phase = (animTick * scrollSpeed) % 1
    chevronMat.color.setHex(diving ? 0xffe45c : urgent ? 0x6ef6ff : 0x5be8ff)
    chevronMat.opacity = diving ? 0.95 : urgent ? 0.88 : 0.68

    let placed = 0
    for (let i = 0; i < CHEVRON_COUNT; i++) {
      const rawU = ((i + phase) / CHEVRON_COUNT) * progressU
      if (rawU < 0.03 || rawU > progressU - 0.02) continue
      const fadeEnd = clamp((progressU - rawU) * 6, 0.25, 1)
      dummy.position.set(ax + sx * rawU, 0.029, az + sz * rawU)
      dummy.rotation.set(0, yaw, 0)
      const wScale = (diving ? 1.18 : 0.92) * fadeEnd
      dummy.scale.set(wScale, 1, wScale)
      dummy.updateMatrix()
      chevronMesh.setMatrixAt(placed++, dummy.matrix)
    }
    chevronMesh.count = placed
    chevronMesh.visible = placed > 0
    if (placed > 0) chevronMesh.instanceMatrix.needsUpdate = true
  }

  const updateSpareBallMarker: ParkEffects['updateSpareBallMarker'] = (
    visible,
    ballX,
    ballY,
    ballZ,
    vel,
    pulse,
  ) => {
    const speedSq = vel ? vel.x * vel.x + vel.z * vel.z : 0
    if (!visible || speedSq < 1.5 || ballY > 2.2) {
      spareRing.visible = false
      return
    }
    spareRing.visible = true
    spareRing.position.set(ballX, 0.032, ballZ)
    const s = 0.96 + pulse * 0.22
    spareRing.scale.set(s, 1, s)
    spareRingMat.opacity = 0.62 + pulse * 0.32
  }

  const updateBallShell: ParkEffects['updateBallShell'] = (
    visible,
    ballPos,
    ballVel,
    weight,
    isHomer,
    combo,
  ) => {
    if (!visible || !ballVel) {
      ballShell.visible = false
      return
    }
    const speed = Math.hypot(ballVel.x, ballVel.y, ballVel.z)
    if (speed < 11) {
      ballShell.visible = false
      return
    }
    ballShell.visible = true
    ballShell.position.set(ballPos.x, ballPos.y, ballPos.z)
    tmpDir.set(ballVel.x, ballVel.y, ballVel.z).normalize()
    ballShell.quaternion.setFromUnitVectors(zAxis, tmpDir)
    const intensity = clamp((speed - 11) / 22, 0.15, 1)
    const stretch = 0.8 + intensity * 0.85
    const girth = weight === 16 ? 1.18 : weight === 8 ? 0.9 : 1.0
    ballShell.scale.set(girth, girth, stretch)
    if (isHomer) {
      shellMat.color.setHex(combo >= 2 ? 0xff4568 : combo === 1 ? 0xffd54a : 0x52ff9e)
      shellMat.opacity = 0.58 + Math.min(0.32, combo * 0.12)
    } else {
      shellMat.color.setHex(weight === 16 ? 0xff8a2b : weight === 8 ? 0x35f0ff : 0xffdc5c)
      shellMat.opacity = 0.28 + intensity * 0.42
    }
  }

  const step: ParkEffects['step'] = (dt) => {
    // Contact concussive rings + starburst (pops bold right on frame 0 so the hit-stop freeze frame is explosive!)
    if (contactAge < 0.38) {
      contactAge += dt
      const t = clamp(contactAge / 0.30, 0, 1)
      const ease = 1 - Math.pow(1 - t, 3)

      launchRing.visible = t < 1
      if (launchRing.visible) {
        launchRing.position.copy(contactOrigin).addScaledVector(contactDir, 0.18 + ease * 1.45)
        const s = (0.95 + ease * 1.95) * contactScale
        launchRing.scale.set(s, s, 1)
        launchRingMat.opacity = (1 - t) * 0.96
      }

      const t2 = clamp((contactAge - 0.02) / 0.32, 0, 1)
      launchRing2.visible = t2 > 0 && t2 < 1
      if (launchRing2.visible) {
        const ease2 = 1 - Math.pow(1 - t2, 2.4)
        launchRing2.position.copy(contactOrigin).addScaledVector(contactDir, 0.35 + ease2 * 2.15)
        const s2 = (0.75 + ease2 * 2.35) * contactScale
        launchRing2.scale.set(s2, s2, 1)
        launchRing2Mat.opacity = (1 - t2) * 0.84
      }

      const ts = clamp(contactAge / 0.16, 0, 1)
      starGroup.visible = ts < 1
      if (starGroup.visible) {
        // Immediate bold burst on contact frame 0, swelling slightly then snapping out
        const ss = (1.18 + Math.sin(ts * Math.PI) * 0.65) * (1 - ts * 0.45) * contactScale
        starGroup.scale.setScalar(ss)
        starGroup.rotation.z += dt * 12
        starMat.opacity = (1 - ts) * 0.98
      }
    } else {
      launchRing.visible = launchRing2.visible = starGroup.visible = false
    }

    // Rack pocket crash ring (tighter concussive burst centered on the pocket, never washing out the infield)
    if (rackAge < 0.34) {
      rackAge += dt
      const t = clamp(rackAge / 0.34, 0, 1)
      const ease = 1 - Math.pow(1 - t, 3)
      rackRing.visible = t < 1
      const s = (0.65 + ease * 1.75) * rackScale
      rackRing.scale.set(s, s, 1)
      rackRingMat.opacity = (1 - t) * 0.88
    } else {
      rackRing.visible = false
    }

    // Directional kinetic streaks
    let activeCount = 0
    for (let i = 0; i < streakCount; i++) {
      const s = streaks[i]
      if (!s.active) continue
      s.age += dt
      if (s.age >= s.life) {
        s.active = false
        continue
      }
      s.vy -= 12 * dt
      s.x += s.vx * dt
      s.y = Math.max(0.05, s.y + s.vy * dt)
      s.z += s.vz * dt
      const remain = 1 - s.age / s.life
      tmpDir.set(s.vx, s.vy, s.vz)
      const spd = tmpDir.length()
      if (spd > 0.01) {
        tmpDir.divideScalar(spd)
        dummy.quaternion.setFromUnitVectors(zAxis, tmpDir)
      }
      dummy.position.set(s.x, s.y, s.z)
      dummy.scale.set(remain * 1.15, remain * 1.15, s.len * (0.5 + remain * 0.85))
      dummy.updateMatrix()
      streakMesh.setMatrixAt(activeCount, dummy.matrix)
      streakMesh.setColorAt(activeCount++, tmpCol.setHex(s.color))
    }
    streakMesh.count = activeCount
    streakMesh.visible = activeCount > 0
    if (activeCount > 0) {
      streakMesh.instanceMatrix.needsUpdate = true
      if (streakMesh.instanceColor) streakMesh.instanceColor.needsUpdate = true
    }
  }

  const reset: ParkEffects['reset'] = () => {
    contactAge = 999
    rackAge = 999
    swingGroup.visible = false
    launchRing.visible = launchRing2.visible = starGroup.visible = false
    rackRing.visible = false
    chevronMesh.visible = false
    spareRing.visible = false
    ballShell.visible = false
    streakMesh.visible = false
    streakMesh.count = 0
    for (let i = 0; i < streakCount; i++) streaks[i].active = false
  }

  return {
    triggerContact,
    triggerPinBurst,
    triggerRackCrash,
    updateSwingArc,
    updateRunnerChevrons,
    updateSpareBallMarker,
    updateBallShell,
    step,
    reset,
  }
}
