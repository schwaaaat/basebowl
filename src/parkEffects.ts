import * as T from 'three'
import { BALL_RADIUS, type BallWeight, type PitchPlan, type Vec } from './contracts'
import type { ArtRegistry, ParkTextures } from '../art/textures'

const CHEVRON_COUNT = 6
const STREAK_COUNT = 44
const FIREWORK_COUNT_HIGH = 168
const FIREWORK_COUNT_LOW = 72
const COMIC_STAR_COUNT = 12
const DIZZY_STAR_COUNT = 4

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

type FireworkSpark = {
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
  phase: number
}

type ComicStar = {
  active: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  age: number
  life: number
  spin: number
  size: number
  color: number
}

export type ParkEffects = {
  triggerContact: (
    pos: Vec,
    vel: Vec | undefined,
    power: number,
    quality: number,
    weight: BallWeight,
    cleanExit?: boolean,
  ) => void
  triggerPinBurst: (pos: Vec, vel: Vec | undefined, heavy: boolean) => void
  triggerRackCrash: (pos: Vec, vel: Vec | undefined, weight: BallWeight) => void
  triggerCorpseHit: (pos: Vec) => void
  triggerFielderHit: (pos: Vec, dir: Vec) => void
  triggerFireworks: (x: number, y: number, z: number, paletteIdx?: number) => void
  triggerLightExplosion: (pos: Vec) => void
  triggerLightSparks: (pos: Vec) => void
  updateFielderStars: (visible: boolean, x: number, y: number, z: number, age: number) => void
  updateSwingArc: (
    visible: boolean,
    batterX: number,
    batterZ: number,
    swingAge: number,
    lockedPower: number | null,
    contactQuality: number,
    weight: BallWeight,
    cleanExit?: boolean,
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
    cleanExit?: boolean,
  ) => void
  updatePitchSeam: (
    active: boolean,
    ballPos: Vec,
    plan: PitchPlan | undefined,
    animTick: number,
  ) => void
  /** The gold diamond riding on a ball that can leave the yard. */
  updateMistake: (active: boolean, ballPos: Vec, animTick: number, dt: number) => void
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

function createFiveStarGeometry(reg: ArtRegistry): T.BufferGeometry {
  const shape = new T.Shape()
  const spikes = 5
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? 1.0 : 0.42
    const a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI * 0.5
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

/** A gold diamond outline on a soft glow. Null where there is no canvas to draw it on. */
function mistakeTexture(): T.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')
  if (!g) return null
  const glow = g.createRadialGradient(64, 64, 14, 64, 64, 64)
  glow.addColorStop(0, 'rgba(255,196,40,.2)')
  glow.addColorStop(0.5, 'rgba(255,170,20,.3)')
  glow.addColorStop(1, 'rgba(255,150,0,0)')
  g.fillStyle = glow
  g.fillRect(0, 0, 128, 128)
  g.translate(64, 64)
  g.rotate(Math.PI / 4)
  for (const [width, ink] of [[13, '#2a1703'], [7.5, '#ffd83d']] as const) {
    g.lineWidth = width
    g.strokeStyle = ink
    g.strokeRect(-31, -31, 62, 62)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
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

  // 1. Crisp 3-Layer Luminous Swept Bat-Swing Motion Smear Arc
  const swingGroup = new T.Group()
  swingGroup.visible = false
  const outerArcMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xd8ecff,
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
  const leadArcMat = reg.mat(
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
    createCrescentArcGeometry(reg, 0.88, 1.58, low ? 14 : 26, 2.04),
    outerArcMat,
  )
  const innerArc = new T.Mesh(
    createCrescentArcGeometry(reg, 1.36, 1.58, low ? 12 : 22, 2.04),
    innerArcMat,
  )
  const leadArc = new T.Mesh(
    createCrescentArcGeometry(reg, 1.50, 1.60, low ? 10 : 20, 1.96),
    leadArcMat,
  )
  innerArc.position.y = 0.018
  leadArc.position.y = 0.036
  swingGroup.add(outerArc, innerArc, leadArc)
  swingGroup.renderOrder = 6
  scene.add(swingGroup)

  // 2. Directional 3D Concussive Launch Ring + Secondary Shock Ring (oriented along exit velocity!)
  const launchRingGeo = reg.geo(new T.RingGeometry(0.86, 0.94, low ? 16 : 32))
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
  const streakCount = low ? 20 : STREAK_COUNT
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
    reg.geo(new T.BoxGeometry(0.042, 0.042, 1.0)),
    reg.mat(
      new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.94,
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

  // 5b. Cartoon 5-Point Impact Stars Pool (corpse ricochets & fielder knockouts, 1 draw call)
  const fiveStarGeo = createFiveStarGeometry(reg)
  const comicStars: ComicStar[] = Array.from({ length: COMIC_STAR_COUNT }, () => ({
    active: false,
    x: 0,
    y: -10,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 1,
    life: 0.35,
    spin: 1,
    size: 0.2,
    color: 0xffe44d,
  }))
  const comicStarMesh = new T.InstancedMesh(
    fiveStarGeo,
    reg.mat(
      new T.MeshBasicMaterial({
        color: 0xffffff,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
    ),
    COMIC_STAR_COUNT,
  )
  comicStarMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  comicStarMesh.frustumCulled = false
  comicStarMesh.visible = false
  comicStarMesh.renderOrder = 8
  scene.add(comicStarMesh)

  // 5c. Orbiting Comic Dizzy Stars Halo (above knocked-out fielder's head)
  const dizzyGroup = new T.Group()
  dizzyGroup.visible = false
  dizzyGroup.renderOrder = 8
  const dizzyMatGold = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffe44d,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  )
  const dizzyMatWhite = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xfff9cc,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    }),
  )
  const dizzyStars: T.Mesh[] = []
  for (let i = 0; i < DIZZY_STAR_COUNT; i++) {
    const m = new T.Mesh(fiveStarGeo, i % 2 === 0 ? dizzyMatGold : dizzyMatWhite)
    m.scale.setScalar(0.16)
    dizzyGroup.add(m)
    dizzyStars.push(m)
  }
  scene.add(dizzyGroup)

  // 5d. Celebratory Multi-Color Night-Sky Fireworks Pool (1 instanced draw call)
  const fireworkCount = low ? FIREWORK_COUNT_LOW : FIREWORK_COUNT_HIGH
  const fireworks: FireworkSpark[] = Array.from({ length: fireworkCount }, () => ({
    active: false,
    x: 0,
    y: -50,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 2,
    life: 1.2,
    size: 0.25,
    color: 0xffe44d,
    phase: 0,
  }))
  const fireworkMesh = new T.InstancedMesh(
    reg.geo(new T.OctahedronGeometry(0.24, 0)),
    reg.mat(
      new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
    fireworkCount,
  )
  fireworkMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  fireworkMesh.frustumCulled = false
  fireworkMesh.visible = false
  fireworkMesh.renderOrder = 7
  scene.add(fireworkMesh)
  let fireworkCursor = 0

  // Opaque slivers tumble independently of the luminous streaks. A torn,
  // pointed prism gives each chip a broad face and a thin dark edge.
  const chips = Array.from({length:low ? 6 : 14},()=>({
    p:new T.Vector3(),v:new T.Vector3(),spin:0,angle:0,length:0,
  }))
  const shard = reg.geo(new T.CylinderGeometry(.06,.55,1,3).toNonIndexed())
  shard.computeVertexNormals()
  const wood = new T.InstancedMesh(shard,reg.mat(new T.MeshLambertMaterial()),chips.length)
  wood.frustumCulled = wood.visible = false
  wood.instanceMatrix.setUsage(T.DynamicDrawUsage)
  wood.name = 'Bat splinters'
  scene.add(wood)
  let chipAge = 1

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

  // Blazing white-gold inner core aura for clean-exit homers
  const cometCoreMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const cometCore = new T.Mesh(reg.geo(new T.SphereGeometry(0.56, low ? 10 : 16, low ? 8 : 12)), cometCoreMat)
  cometCore.visible = false
  cometCore.renderOrder = 7
  scene.add(cometCore)

  // 9. Faint Pitch Seam Streak (twin rotating seam ribbons bending with curve / slider flight; 1 draw call)
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const SEAM_STEPS = low ? 12 : 22
  const seamPos: T.Vector3[] = Array.from({ length: SEAM_STEPS }, () => new T.Vector3())
  let seamHead = 0
  let seamSize = 0
  const seamGeo = reg.geo(new T.BufferGeometry())
  const seamVerts = new T.Float32BufferAttribute(new Float32Array(2 * SEAM_STEPS * 2 * 3), 3)
  seamVerts.setUsage(T.DynamicDrawUsage)
  const seamCols = new T.Float32BufferAttribute(new Float32Array(2 * SEAM_STEPS * 2 * 4), 4)
  const seamIndices: number[] = []
  for (let r = 0; r < 2; r++) {
    const baseOff = r * SEAM_STEPS * 2
    for (let i = 0; i < SEAM_STEPS; i++) {
      const u = i / Math.max(1, SEAM_STEPS - 1)
      const alpha = Math.pow(1 - u, 1.35) * (i === 0 ? 0.5 : 1) * (r === 0 ? 1 : 0.78)
      const vi = baseOff + i * 2
      seamCols.setXYZW(vi, 1, 1, 1, alpha)
      seamCols.setXYZW(vi + 1, 1, 1, 1, alpha)
      if (i > 0) {
        seamIndices.push(vi - 2, vi - 1, vi, vi, vi - 1, vi + 1)
      }
    }
  }
  seamGeo.setIndex(seamIndices)
  seamGeo.setAttribute('position', seamVerts)
  seamGeo.setAttribute('color', seamCols)
  // NormalBlending keeps the curved cyan/crimson seam crisp over bright honey-maple reflections
  const seamMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0x0ec6ff,
      vertexColors: true,
      transparent: true,
      opacity: 0.56,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  seamMat.forceSinglePass = true
  const seamMesh = new T.Mesh(seamGeo, seamMat)
  seamMesh.frustumCulled = false
  seamMesh.visible = false
  seamMesh.renderOrder = 7
  scene.add(seamMesh)

  // Animation state
  let contactAge = 999
  let contactScale = 1
  let contactClean = false
  const contactDir = new T.Vector3(0, 0, -1)
  const contactOrigin = new T.Vector3()
  let rackAge = 999
  let rackScale = 1
  let cometSparkCooldown = 0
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

  const spawnComicStars = (
    x: number,
    y: number,
    z: number,
    count: number,
    speed: number,
    colorA: number,
    colorB: number,
  ) => {
    let made = 0
    for (let i = 0; i < COMIC_STAR_COUNT && made < count; i++) {
      const st = comicStars[i]
      if (st.active) continue
      const ang = (made / Math.max(1, count)) * Math.PI * 2 + nextRand() * 0.7
      const spd = speed * (0.65 + nextRand() * 0.6)
      st.active = true
      st.x = x
      st.y = y
      st.z = z
      st.vx = Math.cos(ang) * spd
      st.vy = 2.6 + nextRand() * 2.8
      st.vz = Math.sin(ang) * spd
      st.age = 0
      st.life = 0.34 + nextRand() * 0.16
      st.spin = (made % 2 === 0 ? 1 : -1) * (9 + nextRand() * 6)
      st.size = 0.19 + nextRand() * 0.11
      st.color = made % 2 === 0 ? colorA : colorB
      made++
    }
  }

  const triggerContact: ParkEffects['triggerContact'] = (
    pos,
    vel,
    power,
    quality,
    weight,
    cleanExit = false,
  ) => {
    contactAge = 0
    contactClean = cleanExit
    const heavyBonus = weight === 16 ? 1.25 : weight === 8 ? 0.92 : 1.0
    const cleanBoost = cleanExit ? 1.55 : 1.0
    const energy = clamp(power * (0.55 + quality * 0.55) * heavyBonus * cleanBoost, 0.5, cleanExit ? 2.5 : 1.85)
    contactScale = energy
    contactOrigin.set(pos.x, pos.y, pos.z)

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

    const primaryHex = cleanExit
      ? 0xffe45c
      : weight === 16
        ? 0xff6437
        : weight === 8
          ? 0xffcf5b
          : quality >= 0.7
            ? 0xffe45c
            : 0xd8ecff
    const accentHex = cleanExit
      ? 0xffffff
      : weight === 16
        ? 0xff4c24
        : quality >= 0.7
          ? 0xffffff
          : 0xffe296
    launchRingMat.color.setHex(cleanExit ? 0xffffff : 0xfffbe0)
    launchRing2Mat.color.setHex(primaryHex)
    starMat.color.setHex(cleanExit ? 0xffffff : quality >= 0.7 ? 0xfffbe0 : primaryHex)

    starGroup.position.copy(contactOrigin)
    starGroup.rotation.set(nextRand() * 2, nextRand() * 2, nextRand() * 2)
    starGroup.visible = true

    if (cleanExit || (power >= .93 && quality >= .78)) {
      chipAge = 0
      for (let i=0;i<chips.length;i++) {
        const chip = chips[i]
        const side = (i%2 ? -1 : 1)*(2+nextRand()*5)
        const forward = nextRand()*6-2
        chip.v.set(-contactDir.z*side+contactDir.x*forward,1+nextRand()*4,
          contactDir.x*side+contactDir.z*forward).multiplyScalar(heavyBonus*(cleanExit ? 1.25 : 1))
        chip.p.copy(contactOrigin).addScaledVector(chip.v,.028)
        chip.spin = side*(3+nextRand()*4)
        chip.angle = nextRand()*Math.PI
        chip.length = .14+nextRand()*.24
        wood.setColorAt(i,tmpCol.setHex(i%3===0 ? 0xa7481b : i%3===1 ? 0xffc179 : 0xffedbe))
      }
      if (wood.instanceColor) wood.instanceColor.needsUpdate = true
    }

    spawnStreaks(
      contactOrigin.x,
      contactOrigin.y,
      contactOrigin.z,
      low ? (cleanExit ? 10 : 5) : cleanExit ? 20 : quality >= 0.7 ? 12 : 8,
      (cleanExit ? 10.5 : 7.2) * energy,
      contactDir.x * (cleanExit ? 11.5 : 8.5),
      contactDir.y * (cleanExit ? 7.5 : 5.0),
      contactDir.z * (cleanExit ? 11.5 : 8.5),
      primaryHex,
      accentHex,
      (cleanExit ? 1.55 : 1.15) * heavyBonus,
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
    const spd = vel ? Math.hypot(vel.x, vel.y, vel.z) : 0
    const violent = heavy || spd > 7.5
    spawnStreaks(
      pos.x,
      Math.max(0.35, pos.y),
      pos.z,
      low ? (violent ? 4 : 2) : violent ? 7 : 4,
      violent ? 8.4 : 5.2,
      (vel?.x ?? 0) * 0.52,
      violent ? 2.1 : 1.4,
      (vel?.z ?? 0) * 0.52,
      violent ? 0xffffff : 0xfff6dc,
      violent ? 0xffe45c : 0xe63946,
      violent ? 1.22 : 0.78,
    )
  }

  const triggerCorpseHit: ParkEffects['triggerCorpseHit'] = (pos) => {
    const y = Math.max(0.32, pos.y)
    spawnComicStars(pos.x, y, pos.z, low ? 4 : 6, 3.8, 0xffe44d, 0xffffff)
    spawnStreaks(pos.x, y, pos.z, low ? 5 : 9, 6.4, 0, 2.2, 0, 0xffe45c, 0xffa042, 0.95)
  }

  const triggerFielderHit: ParkEffects['triggerFielderHit'] = (pos, dir) => {
    const y = Math.max(0.85, pos.y)
    spawnComicStars(pos.x, y, pos.z, low ? 5 : 7, 4.4, 0xffe44d, 0xff623b)
    spawnStreaks(
      pos.x,
      y,
      pos.z,
      low ? 7 : 13,
      8.2,
      dir.x * 5.2,
      2.6,
      dir.z * 5.2,
      0xfff6c4,
      0xff5935,
      1.2,
    )
  }

  const FIREWORK_PALETTES: readonly [number, number, number][] = [
    [0xffe44d, 0xffffff, 0xffaa2b],
    [0x35e8ff, 0x4dff9e, 0xffffff],
    [0xff3864, 0xffae24, 0xfff2a6],
    [0xc44dff, 0xff52b8, 0x70f8ff],
  ]

  const triggerFireworks: ParkEffects['triggerFireworks'] = (x, y, z, paletteIdx = 0) => {
    const pal = FIREWORK_PALETTES[((paletteIdx % FIREWORK_PALETTES.length) + FIREWORK_PALETTES.length) % FIREWORK_PALETTES.length]
    const burstSize = low ? 22 : 42
    for (let i = 0; i < burstSize; i++) {
      const f = fireworks[fireworkCursor]
      fireworkCursor = (fireworkCursor + 1) % fireworkCount
      // Uniform-ish spherical shell distribution for authentic aerial starbursts
      const u = nextRand() * 2 - 1
      const theta = nextRand() * Math.PI * 2
      const rad = Math.sqrt(Math.max(0, 1 - u * u))
      const speed = 7.5 + nextRand() * 8.5
      f.active = true
      f.x = x
      f.y = y
      f.z = z
      f.vx = rad * Math.cos(theta) * speed
      f.vy = u * speed * 0.92 + 2.2
      f.vz = rad * Math.sin(theta) * speed * 0.72
      f.age = 0
      f.life = 0.85 + nextRand() * 0.55
      f.size = 0.85 + nextRand() * 0.85
      f.color = pal[i % pal.length]
      f.phase = nextRand() * Math.PI * 2
    }
  }

  // Roy Hobbs / The Natural incandescent floodlight explosion: blinding arc burst + showering sparks & glass shards
  const LIGHT_PALETTE = [0xffffff, 0xfff5c0, 0xffc83d, 0x62f2ff, 0xff9224] as const
  const triggerLightExplosion: ParkEffects['triggerLightExplosion'] = (pos) => {
    const { x, y, z } = pos
    const burstSize = low ? 48 : 112
    for (let i = 0; i < burstSize; i++) {
      const f = fireworks[fireworkCursor]
      fireworkCursor = (fireworkCursor + 1) % fireworkCount
      const theta = nextRand() * Math.PI * 2
      const spread = 2.5 + nextRand() * 14.5
      const shower = i >= burstSize * 0.45
      f.active = true
      f.x = x + (nextRand() - 0.5) * 5.2
      f.y = y + (nextRand() - 0.5) * 2.2
      f.z = z + (nextRand() - 0.5) * 1.4
      f.vx = Math.cos(theta) * spread * (shower ? 0.55 : 1.0)
      f.vy = shower ? -1.5 + nextRand() * 7.5 : 3.5 + nextRand() * 12.5
      f.vz = Math.sin(theta) * spread * (shower ? 0.55 : 0.85) + 4.5
      f.age = 0
      f.life = shower ? 1.5 + nextRand() * 1.15 : 0.65 + nextRand() * 0.55
      f.size = shower ? 0.85 + nextRand() * 0.95 : 1.15 + nextRand() * 1.05
      f.color = LIGHT_PALETTE[i % LIGHT_PALETTE.length]
      f.phase = nextRand() * Math.PI * 2
    }
    spawnStreaks(
      x,
      y,
      z,
      low ? 12 : 24,
      16.5,
      0,
      3.5,
      7.5,
      0xffffff,
      0x62f2ff,
      2.6,
    )
    // Pop oversized electric starburst right on the shattered bank
    contactAge = 0
    contactClean = true
    contactScale = 3.8
    contactOrigin.set(x, y, z)
    contactDir.set(-x, -4, -z).normalize()
    launchRing.quaternion.setFromUnitVectors(zAxis, contactDir)
    launchRing2.quaternion.setFromUnitVectors(zAxis, contactDir)
    launchRingMat.color.setHex(0xffffff)
    launchRing2Mat.color.setHex(0x62f2ff)
    starMat.color.setHex(0xfffbe0)
    starGroup.position.set(x, y, z)
    starGroup.visible = true
  }

  const triggerLightSparks: ParkEffects['triggerLightSparks'] = (pos) => {
    const count = low ? 3 : 6
    for (let i = 0; i < count; i++) {
      const f = fireworks[fireworkCursor]
      fireworkCursor = (fireworkCursor + 1) % fireworkCount
      f.active = true
      f.x = pos.x + (nextRand() - 0.5) * 4.0
      f.y = pos.y + (nextRand() - 0.5) * 1.4
      f.z = pos.z + (nextRand() - 0.5) * 0.8
      f.vx = (nextRand() - 0.5) * 5.2
      f.vy = -1.2 - nextRand() * 2.5
      f.vz = (nextRand() - 0.5) * 4.2 + 1.5
      f.age = 0
      f.life = 0.75 + nextRand() * 0.65
      f.size = 0.45 + nextRand() * 0.45
      f.color = i % 2 === 0 ? 0x7ef4ff : 0xffd452
      f.phase = nextRand() * Math.PI * 2
    }
  }

  const updateFielderStars: ParkEffects['updateFielderStars'] = (visible, x, y, z, age) => {
    dizzyGroup.visible = visible
    if (!visible) return
    dizzyGroup.position.set(x, y, z)
    dizzyGroup.rotation.set(0.18 * Math.sin(age * 2.4), 0, 0.14 * Math.cos(age * 2.1))
    const orbitR = 0.44
    for (let i = 0; i < DIZZY_STAR_COUNT; i++) {
      const a = age * 4.6 + (i / DIZZY_STAR_COUNT) * Math.PI * 2
      const m = dizzyStars[i]
      m.position.set(Math.cos(a) * orbitR, Math.sin(a * 2) * 0.06, Math.sin(a) * orbitR * 0.76)
      m.rotation.set(-0.35, -a + Math.PI * 0.5, age * 5.2 + i)
      const pulse = 0.145 + 0.03 * Math.sin(age * 8 + i * 1.5)
      m.scale.setScalar(pulse)
    }
  }

  const updateSwingArc: ParkEffects['updateSwingArc'] = (
    visible,
    batterX,
    batterZ,
    swingAge,
    lockedPower,
    contactQuality,
    weight,
    cleanExit = false,
  ) => {
    const dur = cleanExit ? 0.24 : 0.20
    if (!visible || swingAge < 0 || swingAge > dur) {
      swingGroup.visible = false
      return
    }
    const t = clamp(swingAge / dur, 0, 1)
    const pwr = lockedPower ?? 0.65
    const hit = contactAge < .3
    const squared = cleanExit || (hit && (contactQuality >= 0.72 || pwr >= 0.95))

    swingGroup.visible = true
    // Start at the actual early/late contact point, then whip cleanly through the hitting zone.
    const angle = hit ? Math.atan2(batterZ-contactOrigin.z,contactOrigin.x-batterX) : -1.8
    const sweep = T.MathUtils.smoothstep(swingAge,0,hit ? .082+.046*(weight-8)/8 : .145)
    swingGroup.position.set(batterX,.52+sweep*1.14,batterZ)
    swingGroup.rotation.set(.11,angle-.94+sweep*2.38,-.11,'YXZ')
    const arcScale = (cleanExit ? 1.14 : squared ? 1.05 : 0.98) * (1 - 0.22 * sweep)
    swingGroup.scale.set(arcScale, 1, arcScale)

    const fade = Math.pow(1 - t, 1.45)
    if (cleanExit) {
      outerArcMat.color.setHex(0xffe04a)
      innerArcMat.color.setHex(0xfff7c4)
      leadArcMat.color.setHex(0xffffff)
      outerArcMat.opacity = fade * 0.72
      innerArcMat.opacity = fade * 0.92
      leadArcMat.opacity = fade * 0.98
    } else if (squared) {
      outerArcMat.color.setHex(weight === 16 ? 0xff9b36 : 0xffe45c)
      innerArcMat.color.setHex(0xfff8d2)
      leadArcMat.color.setHex(0xffffff)
      outerArcMat.opacity = fade * 0.56
      innerArcMat.opacity = fade * 0.80
      leadArcMat.opacity = fade * 0.92
    } else {
      // Crisp cool-silver smear on normal swings
      outerArcMat.color.setHex(0xc8e4ff)
      innerArcMat.color.setHex(0xebf6ff)
      leadArcMat.color.setHex(0xffffff)
      outerArcMat.opacity = fade * (hit ? 0.40 : 0.28)
      innerArcMat.opacity = fade * (hit ? 0.58 : 0.42)
      leadArcMat.opacity = fade * (hit ? 0.74 : 0.56)
    }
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
    cleanExit = false,
  ) => {
    if (!visible || !ballVel) {
      ballShell.visible = false
      cometCore.visible = false
      return
    }
    const speed = Math.hypot(ballVel.x, ballVel.y, ballVel.z)
    if (speed < (cleanExit ? 6 : 11)) {
      ballShell.visible = false
      cometCore.visible = false
      return
    }
    ballShell.visible = true
    ballShell.position.set(ballPos.x, ballPos.y, ballPos.z)
    tmpDir.set(ballVel.x, ballVel.y, ballVel.z).normalize()
    ballShell.quaternion.setFromUnitVectors(zAxis, tmpDir)
    const intensity = clamp((speed - 11) / 22, 0.2, 1)
    const stretch = (0.8 + intensity * 0.85) * (cleanExit ? 1.52 : 1.0)
    const girth = (weight === 16 ? 1.18 : weight === 8 ? 0.9 : 1.0) * (cleanExit ? 1.24 : 1.0)
    ballShell.scale.set(girth, girth, stretch)
    if (cleanExit) {
      shellMat.color.setHex(0xfff5b8)
      shellMat.opacity = 0.86
      cometCore.visible = true
      cometCore.position.set(ballPos.x, ballPos.y, ballPos.z)
      const pulse = 1.02 + 0.14 * Math.sin(cometSparkCooldown * 40)
      cometCore.scale.setScalar(pulse)
      cometCoreMat.color.setHex(0xfff9d6)
      cometCoreMat.opacity = 0.52
      if (cometSparkCooldown <= 0) {
        cometSparkCooldown = low ? 0.055 : 0.028
        spawnStreaks(
          ballPos.x,
          ballPos.y,
          ballPos.z,
          low ? 1 : 2,
          2.6,
          -tmpDir.x * 5.2,
          -tmpDir.y * 3.5,
          -tmpDir.z * 5.2,
          0xffffff,
          0xffe44d,
          1.25,
        )
      }
    } else {
      cometCore.visible = false
      if (isHomer) {
        shellMat.color.setHex(combo >= 2 ? 0xff4568 : combo === 1 ? 0xffd54a : 0x52ff9e)
        shellMat.opacity = 0.58 + Math.min(0.32, combo * 0.12)
      } else {
        shellMat.color.setHex(weight === 16 ? 0xff5935 : weight === 8 ? 0xffd053 : 0x4ef5ac)
        shellMat.opacity = 0.15 + intensity * 0.29
      }
    }
  }

  // The same gold diamond as the HR band, so shape says it as well as colour. Embers follow it unless motion is reduced.
  const mistakeMap = mistakeTexture()
  const mistakeMat = reg.mat(new T.SpriteMaterial({ map: mistakeMap, color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, opacity: 0, toneMapped: false }))
  if (mistakeMap) reg.tex?.(mistakeMap)
  const mistake = new T.Sprite(mistakeMat)
  mistake.visible = false
  mistake.renderOrder = 8
  scene.add(mistake)
  let emberWait = 0

  const updateMistake: ParkEffects['updateMistake'] = (active, ballPos, animTick, dt) => {
    mistakeMat.opacity += ((active ? 1 : 0) - mistakeMat.opacity) * (dt > 0 ? 1 - Math.exp(-dt * 16) : 1)
    mistake.visible = active && mistakeMat.opacity > 0.02
    if (!mistake.visible) return
    mistake.position.set(ballPos.x, ballPos.y + 0.06, ballPos.z)
    mistake.scale.setScalar(2.05 + (reduced ? 0 : Math.sin(animTick * 0.33) * 0.13))
    emberWait -= dt
    if (reduced || emberWait > 0) return
    emberWait = low ? 0.07 : 0.035
    spawnStreaks(ballPos.x, ballPos.y + 0.1, ballPos.z - 0.2, low ? 1 : 2, 1.7, 0, 1.6, -3.4, 0xfff3b0, 0xffa51f, 0.8)
  }

  const updatePitchSeam: ParkEffects['updatePitchSeam'] = (active, ballPos, plan, animTick) => {
    if (!active || !plan) {
      seamSize = 0
      seamMesh.visible = false
      return
    }
    if (seamSize > 0) {
      const last = seamPos[seamHead]
      const dist = Math.hypot(ballPos.x - last.x, ballPos.y - last.y, ballPos.z - last.z)
      if (dist > 2.6) {
        seamSize = 0
      } else if (dist > 0.012) {
        seamHead = (seamHead + 1) % SEAM_STEPS
        seamPos[seamHead].set(ballPos.x, ballPos.y, ballPos.z)
        seamSize = Math.min(seamSize + 1, SEAM_STEPS)
      }
    } else {
      seamHead = 0
      seamPos[0].set(ballPos.x, ballPos.y, ballPos.z)
      seamSize = 1
    }

    if (seamSize < 3) {
      seamMesh.visible = false
      return
    }

    const stuff = plan.stuff
    const bean = Boolean(plan.bean)
    const isCurve = stuff === 'curve'
    const isSlider = stuff === 'slider'
    const breakDir = Math.abs(plan.breakX) > 0.02 ? Math.sign(plan.breakX) : isSlider ? 1 : -1
    const breakMag = clamp(Math.abs(plan.breakX), 0, 1.4)

    if (bean) {
      seamMat.color.setHex(0xe81e38)
      seamMat.opacity = 0.68
    } else if (isCurve) {
      seamMat.color.setHex(0x0096f2)
      seamMat.opacity = 0.62
    } else if (isSlider) {
      seamMat.color.setHex(0x00c2d8)
      seamMat.opacity = 0.58
    } else if (stuff === 'changeup') {
      seamMat.color.setHex(0xd99b38)
      seamMat.opacity = 0.3
    } else if (stuff === 'spinner') {
      seamMat.color.setHex(0x74ff9c)
      seamMat.opacity = 0.62
    } else if (stuff === 'knuckle') {
      seamMat.color.setHex(0xf2ecff)
      seamMat.opacity = 0.22
    } else if (stuff === 'stall') {
      seamMat.color.setHex(0x9a6be8)
      seamMat.opacity = 0.34
    } else {
      seamMat.color.setHex(0xd8ecff)
      seamMat.opacity = 0.28
    }

    const spinRate = reduced ? 0 : isCurve ? 0.38 : isSlider ? 0.52 : stuff === 'fastball' ? 0.42 : stuff === 'spinner' ? 0.86 : stuff === 'knuckle' ? 0 : 0.2
    const helixTwist = isCurve ? 4.8 : isSlider ? 5.8 : stuff === 'spinner' ? 8.5 : stuff === 'knuckle' ? 0 : 1.8
    const helixR = BALL_RADIUS * (isCurve ? 0.85 : isSlider ? 0.72 : stuff === 'spinner' ? 0.95 : 0.44)
    const ribHalfW = isCurve || isSlider || bean ? 0.068 : 0.036
    const phase0 = animTick * spinRate * breakDir

    // Rebuild both twin seam ribbons inside the single dynamic buffer
    for (let r = 0; r < 2; r++) {
      const baseOff = r * SEAM_STEPS * 2
      const rPhase = r * Math.PI
      for (let i = 0; i < SEAM_STEPS; i++) {
        const clampedI = i < seamSize ? i : seamSize - 1
        const idx = (seamHead - clampedI + SEAM_STEPS) % SEAM_STEPS
        const p = seamPos[idx]
        const nextIdx = (seamHead - Math.max(0, clampedI - 1) + SEAM_STEPS) % SEAM_STEPS
        const prevIdx = (seamHead - Math.min(seamSize - 1, clampedI + 1) + SEAM_STEPS) % SEAM_STEPS
        const pNext = seamPos[nextIdx]
        const pPrev = seamPos[prevIdx]
        let dx = pNext.x - pPrev.x
        let dz = pNext.z - pPrev.z
        const len = Math.hypot(dx, dz)
        if (len > 1e-4) {
          dx /= len
          dz /= len
        } else {
          dx = 0
          dz = 1
        }
        // Horizontal perpendicular to travel direction
        const rx = -dz
        const rz = dx

        const u = clampedI / Math.max(1, seamSize - 1)
        const taper = 1 - u * 0.75
        const ang = phase0 + u * helixTwist * breakDir + rPhase

        // Subtle arc exaggeration so curve (sweeping high-to-low) and slider (sharp lateral bite) read clearly
        const lateralArc = (isCurve ? 0.34 : isSlider ? 0.4 : 0.04) * (0.5 + breakMag * 0.55) * breakDir * u * u
        const verticalArc = isCurve ? Math.sin(u * Math.PI) * 0.34 : stuff === 'changeup' ? Math.sin(u * Math.PI) * 0.1 : 0

        const hRad = helixR * taper * (reduced ? 0.4 : 1)
        const hx = Math.cos(ang) * hRad * (isSlider ? 1.15 : 0.95)
        const hy = Math.sin(ang) * hRad * (isSlider ? 0.42 : 0.95)

        const cx = p.x + rx * (hx + lateralArc)
        const cy = Math.max(0.06, p.y + hy + verticalArc)
        const cz = p.z + rz * (hx + lateralArc)

        const w = i < seamSize ? ribHalfW * (1 - u * 0.65) : 0
        const vi = baseOff + i * 2
        seamVerts.setXYZ(vi, cx + rx * w, cy + w * 0.35, cz + rz * w)
        seamVerts.setXYZ(vi + 1, cx - rx * w, cy - w * 0.35, cz - rz * w)
      }
    }
    seamVerts.needsUpdate = true
    seamMesh.visible = true
  }

  const step: ParkEffects['step'] = (dt) => {
    if (cometSparkCooldown > 0) cometSparkCooldown -= dt
    wood.visible = chipAge < .86
    if (wood.visible) {
      chipAge += dt
      const shrink = 1-T.MathUtils.smoothstep(chipAge,.58,.86)
      for (let i=0;i<chips.length;i++) {
        const chip = chips[i]
        chip.v.y -= 17*dt
        chip.p.addScaledVector(chip.v,dt)
        if (chip.p.y < .045) {
          chip.p.y = .045
          chip.v.multiplyScalar(.62)
          chip.v.y *= -.54
          chip.spin *= .55
        }
        chip.angle += chip.spin*dt
        dummy.position.copy(chip.p)
        const air = T.MathUtils.smoothstep(chip.p.y,.045,.21)
        dummy.rotation.set(chip.angle*air,chip.angle*.7,T.MathUtils.lerp(Math.PI/2,chip.angle*.53,air))
        dummy.scale.set(.061,chip.length,.038).multiplyScalar(shrink)
        dummy.updateMatrix()
        wood.setMatrixAt(i,dummy.matrix)
      }
      wood.instanceMatrix.needsUpdate = true
    }
    // Contact concussive rings + starburst (pops bold right on frame 0 so the hit-stop freeze frame is explosive!)
    const contactDur = contactClean ? 0.44 : 0.38
    if (contactAge < contactDur) {
      contactAge += dt
      const t = clamp(contactAge / (contactClean ? 0.36 : 0.30), 0, 1)
      const ease = 1 - Math.pow(1 - t, 3)

      launchRing.visible = t < 1
      if (launchRing.visible) {
        launchRing.position.copy(contactOrigin).addScaledVector(contactDir, 0.18 + ease * (contactClean ? 2.1 : 1.45))
        const s = (0.95 + ease * (contactClean ? 2.65 : 1.95)) * contactScale
        launchRing.scale.set(s, s, 1)
        launchRingMat.opacity = (1 - t) * (contactClean ? 1.0 : 0.96)
      }

      const t2 = clamp((contactAge - 0.02) / (contactClean ? 0.38 : 0.32), 0, 1)
      launchRing2.visible = t2 > 0 && t2 < 1
      if (launchRing2.visible) {
        const ease2 = 1 - Math.pow(1 - t2, 2.4)
        launchRing2.position.copy(contactOrigin).addScaledVector(contactDir, 0.35 + ease2 * (contactClean ? 2.9 : 2.15))
        const s2 = (0.75 + ease2 * (contactClean ? 3.2 : 2.35)) * contactScale
        launchRing2.scale.set(s2, s2, 1)
        launchRing2Mat.opacity = (1 - t2) * (contactClean ? 0.95 : 0.84)
      }

      const ts = clamp(contactAge / (contactClean ? 0.22 : 0.16), 0, 1)
      starGroup.visible = ts < 1
      if (starGroup.visible) {
        // Immediate bold burst on contact frame 0, swelling slightly then snapping out
        const ss = ((contactClean ? 0.62 : 0.38) + Math.sin(ts * Math.PI) * (contactClean ? 0.62 : 0.41)) * (1 - ts * .42) * contactScale
        starGroup.scale.setScalar(ss)
        starGroup.rotation.z += dt * (contactClean ? 16 : 12)
        starMat.opacity = (1 - ts) * (contactClean ? 0.96 : 0.69)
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

    // Cartoon 5-point impact stars
    let starsActive = 0
    for (let i = 0; i < COMIC_STAR_COUNT; i++) {
      const st = comicStars[i]
      if (!st.active) continue
      st.age += dt
      if (st.age >= st.life) {
        st.active = false
        continue
      }
      st.vy -= 11 * dt
      st.x += st.vx * dt
      st.y = Math.max(0.08, st.y + st.vy * dt)
      st.z += st.vz * dt
      const remain = 1 - st.age / st.life
      const s = st.size * (0.45 + Math.sin(Math.min(1, st.age / 0.08) * Math.PI * 0.5) * 0.85) * remain
      dummy.position.set(st.x, st.y, st.z)
      dummy.rotation.set(-0.28, st.age * st.spin * 0.5, st.age * st.spin)
      dummy.scale.setScalar(Math.max(0.001, s))
      dummy.updateMatrix()
      comicStarMesh.setMatrixAt(starsActive, dummy.matrix)
      comicStarMesh.setColorAt(starsActive++, tmpCol.setHex(st.color))
    }
    comicStarMesh.count = starsActive
    comicStarMesh.visible = starsActive > 0
    if (starsActive > 0) {
      comicStarMesh.instanceMatrix.needsUpdate = true
      if (comicStarMesh.instanceColor) comicStarMesh.instanceColor.needsUpdate = true
    }

    // Multi-color celebratory night-sky fireworks
    let fwActive = 0
    const drag = Math.exp(-dt * 1.85)
    for (let i = 0; i < fireworkCount; i++) {
      const f = fireworks[i]
      if (!f.active) continue
      f.age += dt
      if (f.age >= f.life) {
        f.active = false
        continue
      }
      f.vx *= drag
      f.vz *= drag
      f.vy = f.vy * drag - 6.8 * dt
      f.x += f.vx * dt
      f.y = Math.max(0.5, f.y + f.vy * dt)
      f.z += f.vz * dt
      const remain = 1 - f.age / f.life
      const twinkle = 0.65 + 0.35 * Math.sin(f.age * 28 + f.phase)
      const s = Math.max(0.001, f.size * remain * twinkle)
      dummy.position.set(f.x, f.y, f.z)
      dummy.rotation.set(f.age * 5, f.age * 7, 0)
      dummy.scale.set(s, s * 1.45, s)
      dummy.updateMatrix()
      fireworkMesh.setMatrixAt(fwActive, dummy.matrix)
      fireworkMesh.setColorAt(fwActive++, tmpCol.setHex(f.color))
    }
    fireworkMesh.count = fwActive
    fireworkMesh.visible = fwActive > 0
    if (fwActive > 0) {
      fireworkMesh.instanceMatrix.needsUpdate = true
      if (fireworkMesh.instanceColor) fireworkMesh.instanceColor.needsUpdate = true
    }
  }

  const reset: ParkEffects['reset'] = () => {
    chipAge = 1
    wood.visible = false
    randSeed = 9187
    contactAge = 999
    contactClean = false
    rackAge = 999
    cometSparkCooldown = 0
    swingGroup.visible = false
    launchRing.visible = launchRing2.visible = starGroup.visible = false
    rackRing.visible = false
    chevronMesh.visible = false
    spareRing.visible = false
    ballShell.visible = false
    cometCore.visible = false
    seamSize = 0
    seamMesh.visible = false
    dizzyGroup.visible = false
    streakMesh.visible = false
    streakMesh.count = 0
    for (let i = 0; i < streakCount; i++) streaks[i].active = false
    comicStarMesh.visible = false
    comicStarMesh.count = 0
    for (let i = 0; i < COMIC_STAR_COUNT; i++) comicStars[i].active = false
    fireworkMesh.visible = false
    fireworkMesh.count = 0
    fireworkCursor = 0
    for (let i = 0; i < fireworkCount; i++) fireworks[i].active = false
  }

  return {
    triggerContact,
    triggerPinBurst,
    triggerRackCrash,
    triggerCorpseHit,
    triggerFielderHit,
    triggerFireworks,
    triggerLightExplosion,
    triggerLightSparks,
    updateFielderStars,
    updateSwingArc,
    updateRunnerChevrons,
    updateSpareBallMarker,
    updateBallShell,
    updatePitchSeam,
    updateMistake,
    step,
    reset,
  }
}
