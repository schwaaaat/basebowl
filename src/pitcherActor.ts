import * as T from 'three'
import {
  CONTACT,
  HZ,
  MOUND,
  type Frame,
  type Level,
  type PitcherLook,
  type Stuff,
  type Vec,
} from './contracts'
import { createHumanoidRig, type HumanoidRig } from '../art/geometry'
import type { ArtRegistry, ParkTextures } from '../art/textures'

const { clamp, lerp, smoothstep } = T.MathUtils

const DEFAULT_LOOK: PitcherLook = {
  number: 7,
  level: 1,
  jersey: 0x172b45,
  trim: 0xc92a35,
  cap: 0x172b45,
  rage: 0,
}

type ColorTag = 'jersey' | 'trim' | 'cap' | 'pants' | 'skin' | 'dark' | 'piping' | 'glove' | 'lace' | 'gold' | 'eye'

type DynamicPart = {
  mesh: T.Mesh
  tags: Uint8Array
  shades: Float32Array
}

const TAG_LIST: readonly ColorTag[] = [
  'jersey',
  'trim',
  'cap',
  'pants',
  'skin',
  'dark',
  'piping',
  'glove',
  'lace',
  'gold',
  'eye',
]
const TAG_INDEX: Record<ColorTag, number> = {
  jersey: 0,
  trim: 1,
  cap: 2,
  pants: 3,
  skin: 4,
  dark: 5,
  piping: 6,
  glove: 7,
  lace: 8,
  gold: 9,
  eye: 10,
}

class TintedParts {
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private tags: number[] = []
  private shades: number[] = []
  private index: number[] = []
  private transform = new T.Object3D()
  private normal = new T.Matrix3()
  private vec = new T.Vector3()
  private cube = new T.BoxGeometry()
  private oval = new T.SphereGeometry(0.5, 10, 7)

  add(
    tag: ColorTag,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
    shape: T.BufferGeometry = this.cube,
    shade = 1,
  ) {
    const m = this.transform
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.set(rx, ry, rz, 'YXZ')
    m.updateMatrix()
    this.normal.getNormalMatrix(m.matrix)
    const offset = this.positions.length / 3
    const { position, normal } = shape.attributes
    const tIdx = TAG_INDEX[tag]
    for (let i = 0; i < position.count; i++) {
      const v = this.vec.fromBufferAttribute(position, i).applyMatrix4(m.matrix)
      this.positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(this.normal)
      this.normals.push(v.x, v.y, v.z)
      this.colors.push(1, 1, 1)
      this.tags.push(tIdx)
      this.shades.push(shade)
    }
    const indices = shape.index
    for (let i = 0; i < (indices?.count ?? position.count); i++) {
      this.index.push(offset + (indices?.getX(i) ?? i))
    }
  }

  round(
    tag: ColorTag,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    shade = 1,
  ) {
    this.add(tag, x, y, z, w, h, d, 0, 0, 0, this.oval, shade)
  }

  bake(reg: ArtRegistry, mat: T.Material, low: boolean): DynamicPart {
    const g = reg.geo(new T.BufferGeometry())
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    const colAttr = new T.Float32BufferAttribute(this.colors, 3)
    colAttr.setUsage(T.DynamicDrawUsage)
    g.setAttribute('color', colAttr)
    g.setIndex(this.index)
    const tags = new Uint8Array(this.tags)
    const shades = new Float32Array(this.shades)
    this.positions.length = 0
    this.normals.length = 0
    this.colors.length = 0
    this.tags.length = 0
    this.shades.length = 0
    this.index.length = 0
    const mesh = new T.Mesh(g, mat)
    mesh.castShadow = !low
    return { mesh, tags, shades }
  }

  dispose() {
    this.cube.dispose()
    this.oval.dispose()
  }
}

function makeNumberPlate(reg: ArtRegistry): {
  texture?: T.CanvasTexture
  draw: (num: number, jersey: number, trim: number) => void
} {
  if (typeof document === 'undefined') {
    return { draw: () => {} }
  }
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (!ctx) return { draw: () => {} }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  reg.tex(texture)

  const hex = (n: number) => '#' + (n & 0xffffff).toString(16).padStart(6, '0')
  let lastKey = ''

  const draw = (num: number, jersey: number, trim: number) => {
    const n = Math.max(0, Math.min(99, Math.round(num)))
    const key = `${n}:${jersey}:${trim}`
    if (key === lastKey) return
    lastKey = key

    ctx.clearRect(0, 0, 128, 128)
    // Choose bright cream or dark ink outline for crisp readability on any jersey color
    const r = (jersey >> 16) & 255
    const g = (jersey >> 8) & 255
    const b = jersey & 255
    const lum = 0.299 * r + 0.587 * g + 0.114 * b
    const outline = lum < 115 ? '#0b1420' : '#182433'
    const fill = lum < 115 ? '#fff3d6' : '#0f1c2e'

    const text = String(n)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = text.length > 1 ? '900 76px Impact, "Arial Narrow", sans-serif' : '900 84px Impact, "Arial Narrow", sans-serif'
    ctx.lineJoin = 'round'
    // Trim outer shadow glow so jersey number pops cleanly on 390px phone screens
    ctx.strokeStyle = hex(trim)
    ctx.lineWidth = 14
    ctx.strokeText(text, 64, 68)
    ctx.strokeStyle = outline
    ctx.lineWidth = 7
    ctx.strokeText(text, 64, 68)
    ctx.fillStyle = fill
    ctx.fillText(text, 64, 68)
    texture.needsUpdate = true
  }

  return { texture, draw }
}

/** Build proportions that scale from nervous Rookie (0) to imposing Legend (4). */
function buildProfile(level: Level, customLook: boolean) {
  if (!customLook) {
    return {
      height: 1,
      width: 1,
      shoulders: 1,
      armBulk: 1,
      headScale: 1,
      capTilt: 0,
      fidget: 0,
      tellAmp: 1,
      tellDelay: 0,
    }
  }
  const t = level / 4
  return {
    height: lerp(0.91, 1.19, t),
    width: lerp(0.86, 1.24, t),
    shoulders: lerp(0.86, 1.32, t),
    armBulk: lerp(0.88, 1.24, t),
    headScale: lerp(1.06, 0.94, t),
    capTilt: lerp(-0.09, 0.12, t),
    fidget: level === 0 ? 1 : level === 1 ? 0.35 : 0,
    // Harder levels disguise the tell more, but never below 48% readability.
    tellAmp: 1 - level * 0.13,
    tellDelay: level * 0.04,
  }
}

export type PitcherActor = {
  root: T.Group
  setLook: (look: PitcherLook) => void
  setStakesRage: (rage: number) => void
  onHit: (pos: Vec, dir: Vec | undefined, fatal: boolean, tick: number, animTick: number) => void
  reset: () => void
  update: (
    frame: Frame,
    opts: {
      dt: number
      animTick: number
      batting: boolean
      previewActive: boolean
      /** 0 to 1 while he winds up with the ball in his hand, 1 once it has gone. Absent, the ball leaves as he starts. */
      windup?: number
    },
  ) => void
  /** Where the ball sits in his throwing hand. */
  hand: (out: T.Vector3) => void
  aftermath: (frame: Frame, seconds: number) => void
}

export function createPitcherActor(
  scene: T.Scene,
  reg: ArtRegistry,
  textures: ParkTextures,
  low: boolean,
): PitcherActor {
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const fabric = reg.mat(
    low
      ? new T.MeshLambertMaterial({ vertexColors: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.61 }),
  )

  const root = new T.Group()
  root.name = 'Pitcher'
  root.position.set(MOUND.x, MOUND.y, -15.4)
  scene.add(root)

  const body = new T.Group()
  root.add(body)

  const parts = new TintedParts()
  const dynamicParts: DynamicPart[] = []
  const mountPart = (parent: T.Group) => {
    const dp = parts.bake(reg, fabric, low)
    parent.add(dp.mesh)
    dynamicParts.push(dp)
    return dp.mesh
  }

  // Legs (same grounded foot y=0 geometry as createHumanoidRig)
  const makeLeg = (side: number) => {
    const thighGeo = new T.CylinderGeometry(0.55, 0.44, 1, 9)
    parts.add('pants', 0, -0.17, 0, 0.245, 0.51, 0.27, 0, 0, 0, thighGeo)
    thighGeo.dispose()
    parts.add('cap', 0, -0.56, 0, 0.163, 0.34, 0.19)
    parts.add('piping', 0, -0.51, 0, 0.17, 0.065, 0.2)
    parts.add('pants', 0, -0.62, 0.098, 0.095, 0.15, 0.01)
    parts.round('dark', 0, -0.75, 0.054, 0.235, 0.155, 0.38)
    parts.add('trim', 0, -0.805, 0.055, 0.206, 0.035, 0.32)
    for (const toe of [-0.055, 0.16]) parts.add('dark', 0, -0.831, toe, 0.19, 0.018, 0.04)
    parts.add('piping', 0, -0.707, 0.149, 0.14, 0.022, 0.056)
    const mesh = mountPart(body)
    mesh.position.set(side * 0.155, 0.84, 0)
    return mesh
  }
  const leftLeg = makeLeg(-1)
  const rightLeg = makeLeg(1)

  // Torso (upperChest group allows shoulder breadth to scale cleanly by level)
  const torsoGroup = new T.Group()
  body.add(torsoGroup)
  const shirtGeo = new T.CylinderGeometry(0.365, 0.265, 0.72, 12)
  parts.add('jersey', 0, 1.2, 0, 1, 1, 0.62, 0, 0, 0, shirtGeo)
  shirtGeo.dispose()
  parts.round('jersey', 0, 1.515, 0, 0.77, 0.235, 0.445)
  parts.add('dark', 0, 0.88, 0, 0.56, 0.084, 0.35)
  parts.add('gold', 0, 0.88, 0.18, 0.1, 0.064, 0.023)
  parts.round('piping', 0, 1.595, 0, 0.385, 0.078, 0.326)
  // Front trim placket & shoulder piping
  parts.add('trim', 0, 1.27, 0.204, 0.032, 0.51, 0.026)
  parts.add('trim', 0.145, 1.41, 0.196, 0.17, 0.072, 0.036)
  mountPart(torsoGroup)

  // Front & back jersey number plates (1 shared texture, 2 tiny decals)
  const numSurface = makeNumberPlate(reg)
  const numMat = reg.mat(
    new T.MeshBasicMaterial({
      map: numSurface.texture ?? null,
      color: numSurface.texture ? 0xffffff : 0xffefd2,
      transparent: true,
      alphaTest: 0.18,
      depthWrite: false,
    }),
  )
  const numGeo = reg.geo(new T.PlaneGeometry(0.34, 0.34))
  const frontNum = new T.Mesh(numGeo, numMat)
  frontNum.position.set(0, 1.26, 0.238)
  frontNum.renderOrder = 2
  const backNum = new T.Mesh(numGeo, numMat)
  backNum.position.set(0, 1.28, -0.228)
  backNum.rotation.y = Math.PI
  backNum.renderOrder = 2
  torsoGroup.add(frontNum, backNum)

  // Left arm (glove hand)
  const leftArm = new T.Group()
  leftArm.position.set(-0.385, 1.5, 0)
  body.add(leftArm)
  parts.round('jersey', 0, -0.07, 0, 0.25, 0.365, 0.3)
  parts.add('trim', 0, -0.195, 0, 0.218, 0.067, 0.238)
  parts.add('skin', 0, -0.36, 0.023, 0.152, 0.34, 0.162, -0.135)
  parts.add('cap', 0, -0.485, 0.041, 0.171, 0.088, 0.18)
  parts.round('glove', 0, -0.596, 0.073, 0.345, 0.365, 0.225)
  parts.round('glove', 0, -0.59, 0.162, 0.232, 0.24, 0.092, 0.6)
  for (let i = -2; i <= 2; i++) parts.add('lace', i * 0.056, -0.672, 0.184, 0.022, 0.132, 0.035, 0, 0, i * 0.18)
  mountPart(leftArm)

  // Right arm (articulated throwing arm: shoulder -> elbow -> wrist/hand so curve/slider/changeup tells pop!)
  const rightArm = new T.Group()
  rightArm.position.set(0.385, 1.5, 0)
  body.add(rightArm)
  parts.round('jersey', 0, -0.07, 0, 0.255, 0.365, 0.305)
  parts.add('trim', 0, -0.195, 0, 0.222, 0.072, 0.242)
  mountPart(rightArm)

  const rightForearm = new T.Group()
  rightForearm.position.set(0, -0.24, 0.01)
  rightArm.add(rightForearm)
  parts.add('skin', 0, -0.13, 0.012, 0.155, 0.28, 0.165, -0.08)
  // High-contrast pitcher's wristband makes wrist turn-over & arm slot clearly readable at 15m / 390px phone!
  parts.add('piping', 0, -0.245, 0.028, 0.188, 0.095, 0.195)
  parts.add('trim', 0, -0.245, 0.03, 0.192, 0.036, 0.198)
  mountPart(rightForearm)

  const rightHand = new T.Group()
  rightHand.position.set(0, -0.31, 0.04)
  rightForearm.add(rightHand)
  parts.round('skin', 0, -0.045, 0.015, 0.215, 0.215, 0.22)
  parts.round('skin', -0.075, -0.025, 0.08, 0.078, 0.15, 0.085, 0.94)
  // Visible pitch-tell cue fingers across top of hand (shows wrist pronation/snap on curves)
  parts.add('piping', 0.02, -0.09, 0.065, 0.15, 0.075, 0.06)
  mountPart(rightHand)

  // Head & Cap
  const head = new T.Group()
  head.position.set(0, 1.79, 0)
  body.add(head)
  parts.round('skin', 0, 0, 0, 0.463, 0.505, 0.457)
  parts.round('dark', 0, -0.029, 0.179, 0.434, 0.104, 0.151)
  // Expressive eye glints (cool neutral when calm, burning crimson at high rage)
  parts.add('eye', -0.095, -0.018, 0.252, 0.082, 0.024, 0.014)
  parts.add('eye', 0.095, -0.018, 0.252, 0.082, 0.024, 0.014)
  parts.add('dark', 0, -0.134, 0.189, 0.108, 0.019, 0.022)
  mountPart(head)

  const capGroup = new T.Group()
  head.add(capGroup)
  const crownGeo = new T.SphereGeometry(0.256, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)
  parts.add('cap', 0, 0.04, 0, 1, 1, 1, 0, 0, 0, crownGeo)
  crownGeo.dispose()
  parts.round('cap', 0, 0.055, 0.218, 0.403, 0.061, 0.332, 0.88)
  parts.add('gold', 0, 0.14, 0.235, 0.074, 0.092, 0.032)
  parts.round('trim', 0, 0.294, 0, 0.068, 0.042, 0.068)
  mountPart(capGroup)
  parts.dispose()

  // Grounded contact shadow disc
  const shadow = new T.Mesh(
    reg.geo(new T.PlaneGeometry(1.5, 1.5)),
    reg.mat(
      new T.MeshBasicMaterial({
        map: textures.shadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      }),
    ),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.02
  root.add(shadow)

  // Rage warning ring around the mound cleats (engages as rage nears 1 or on beanball)
  const rageRingMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xff2b38,
      transparent: true,
      opacity: 0,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const rageRing = new T.Mesh(
    reg.geo(new T.RingGeometry(0.68, 1.05, low ? 14 : 24)).rotateX(-Math.PI / 2),
    rageRingMat,
  )
  rageRing.position.y = 0.028
  rageRing.visible = false
  rageRing.renderOrder = 4
  root.add(rageRing)

  // Clenched white-knuckle grip glow around throwing hand at high rage / beanball
  const gripGlowMat = reg.mat(
    new T.MeshBasicMaterial({
      color: 0xff3b30,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  const gripGlow = new T.Mesh(reg.geo(new T.SphereGeometry(0.19, low ? 8 : 12, low ? 6 : 8)), gripGlowMat)
  gripGlow.position.set(0, -0.05, 0.03)
  gripGlow.visible = false
  gripGlow.renderOrder = 5
  rightHand.add(gripGlow)

  // Shared instanced puff pool (1 draw call): twin pressurized cap steam plumes + angry cleat stomp dust
  const PUFF_COUNT = low ? 10 : 20
  const puffMesh = new T.InstancedMesh(
    reg.geo(new T.PlaneGeometry(1, 1)),
    reg.mat(
      new T.MeshBasicMaterial({
        alphaMap: textures.falloff,
        color: 0xffffff,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        side: T.DoubleSide,
      }),
    ),
    PUFF_COUNT,
  )
  puffMesh.material.forceSinglePass = true
  puffMesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  puffMesh.frustumCulled = false
  puffMesh.visible = false
  puffMesh.renderOrder = 6
  scene.add(puffMesh)

  const puffDummy = new T.Object3D()
  const capWorld = new T.Vector3()
  const stompWorld = new T.Vector3()
  const puffCol = new T.Color()

  // Flying / mound-settled pitcher cap (tinted to current look.cap & look.trim, hidden when worn)
  const flyingCap = new T.Group()
  const flyCrownMat = reg.mat(
    low
      ? new T.MeshLambertMaterial({ color: DEFAULT_LOOK.cap })
      : new T.MeshStandardMaterial({ color: DEFAULT_LOOK.cap, roughness: 0.68, metalness: 0.05 }),
  )
  const flyBrimMat = reg.mat(
    low
      ? new T.MeshLambertMaterial({ color: DEFAULT_LOOK.cap })
      : new T.MeshStandardMaterial({ color: DEFAULT_LOOK.cap, roughness: 0.64, metalness: 0.06 }),
  )
  const flyBtnMat = reg.mat(new T.MeshBasicMaterial({ color: DEFAULT_LOOK.trim }))
  const flyCrown = new T.Mesh(
    reg.geo(new T.SphereGeometry(0.22, low ? 10 : 14, low ? 8 : 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    flyCrownMat,
  )
  flyCrown.scale.set(1.0, 0.78, 1.08)
  flyCrown.position.y = 0.01
  const flyBrim = new T.Mesh(
    reg.geo(new T.CylinderGeometry(0.2, 0.21, 0.024, low ? 10 : 14, 1, false, -0.9, 1.8)),
    flyBrimMat,
  )
  flyBrim.position.set(0, 0.02, 0.145)
  flyBrim.rotation.x = 0.08
  const flyBtn = new T.Mesh(reg.geo(new T.SphereGeometry(0.026, 6, 6)), flyBtnMat)
  flyBtn.position.set(0, 0.18, 0)
  flyingCap.add(flyCrown, flyBrim, flyBtn)
  flyingCap.visible = false
  scene.add(flyingCap)

  const flyingCapShadow = new T.Mesh(
    reg.geo(new T.PlaneGeometry(0.68, 0.68)).rotateX(-Math.PI / 2),
    reg.mat(
      new T.MeshBasicMaterial({
        map: textures.shadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
    ),
  )
  flyingCapShadow.position.y = 0.018
  flyingCapShadow.visible = false
  scene.add(flyingCapShadow)

  // Orbiting comic dizzy stars for non-fatal knockdown recovery (hidden unless non-fatal down)
  const starShape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 1 : 0.42
    const a = (i / 10) * Math.PI * 2 - Math.PI * 0.5
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r)
    else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  starShape.closePath()
  const dizzyGeo = reg.geo(new T.ShapeGeometry(starShape))
  const dizzyMatGold = reg.mat(
    new T.MeshBasicMaterial({ color: 0xffe44d, side: T.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false }),
  )
  const dizzyMatWhite = reg.mat(
    new T.MeshBasicMaterial({ color: 0xfff9cc, side: T.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false }),
  )
  const dizzyGroup = new T.Group()
  dizzyGroup.visible = false
  dizzyGroup.renderOrder = 8
  const dizzyStars: T.Mesh[] = []
  for (let i = 0; i < 4; i++) {
    const m = new T.Mesh(dizzyGeo, i % 2 === 0 ? dizzyMatGold : dizzyMatWhite)
    m.scale.setScalar(0.15)
    dizzyGroup.add(m)
    dizzyStars.push(m)
  }
  scene.add(dizzyGroup)

  // Two uniformed defense teammates for solemn, professional post-fatal carry-off (0 draw calls when hidden)
  const carrierPalette = {
    jersey: 0x172b45,
    pants: 0xd8dde5,
    accent: 0xc92a35,
    cap: 0xc92a35,
    skin: 0xd2976e,
  }
  const carriers: [HumanoidRig, HumanoidRig] = [
    createHumanoidRig(reg, textures, carrierPalette, low),
    createHumanoidRig(reg, textures, { ...carrierPalette, skin: 0xb97d56 }, low),
  ]
  for (const c of carriers) {
    c.root.visible = false
    c.root.name = 'Pitcher carrier'
    scene.add(c.root)
  }
  // Stand-in horizontal body used only during fatal carry-off once the relief pitcher begins walking in (0 draw calls normally)
  const carriedBody = createHumanoidRig(reg, textures, { ...carrierPalette, cap: 0x172b45 }, low)
  carriedBody.root.visible = false
  carriedBody.root.name = 'Carried pitcher'
  carriedBody.hat.visible = false
  scene.add(carriedBody.root)

  // Comebacker & relief walk-in state
  let downActive = false
  let downFatal = false
  let downTick = -1
  let downAge = 0
  let aftermathOwned = false
  const downPos = new T.Vector3(MOUND.x, 0, MOUND.z)
  const downDir = new T.Vector3(0, 0, -1)
  let pendingRelief = false
  let queuedLook: PitcherLook | null = null
  let lastFatalNumber = -1
  let walkInActive = false
  let walkInProgress = 1
  const carryOrigin = new T.Vector3()
  const carryExit = new T.Vector3(10.2, 0, -11.2)
  const carryPos = new T.Vector3()
  const bullpenStart = new T.Vector3(4.6, 0, -22.2)

  // Reusable color table
  const tmpColor = new T.Color()
  const skinCalm = new T.Color(0xdca57c)
  const skinFury = new T.Color(0xe64a3b)
  const eyeCalm = new T.Color(0x5497aa)
  const eyeFury = new T.Color(0xff3824)
  const paletteHex = new Uint32Array(TAG_LIST.length)

  let currentLook: PitcherLook = { ...DEFAULT_LOOK }
  let hasCustomLook = false
  let profile = buildProfile(currentLook.level, false)
  let lastPaintedRage = -1
  let stakesRage = 0

  const applyColors = (look: PitcherLook, rageVal = look.rage) => {
    const rClamped = clamp(rageVal, 0, 1)
    lastPaintedRage = rClamped
    paletteHex[TAG_INDEX.jersey] = look.jersey
    paletteHex[TAG_INDEX.trim] = look.trim
    paletteHex[TAG_INDEX.cap] = look.cap
    paletteHex[TAG_INDEX.pants] = 0xd8dde5
    paletteHex[TAG_INDEX.skin] = tmpColor.copy(skinCalm).lerp(skinFury, rClamped * 0.72).getHex()
    paletteHex[TAG_INDEX.dark] = 0x0d1828
    paletteHex[TAG_INDEX.piping] = 0xffefd2
    paletteHex[TAG_INDEX.glove] = 0x743715
    paletteHex[TAG_INDEX.lace] = 0xdb9247
    paletteHex[TAG_INDEX.gold] = 0xffdb7c
    paletteHex[TAG_INDEX.eye] = tmpColor.copy(eyeCalm).lerp(eyeFury, smoothstep(rClamped, 0.35, 0.95)).getHex()

    for (let p = 0; p < dynamicParts.length; p++) {
      const { mesh, tags, shades } = dynamicParts[p]
      const attr = mesh.geometry.getAttribute('color') as T.BufferAttribute
      for (let i = 0; i < tags.length; i++) {
        tmpColor.setHex(paletteHex[tags[i]]).multiplyScalar(shades[i])
        attr.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b)
      }
      attr.needsUpdate = true
    }
    numSurface.draw(look.number, look.jersey, look.trim)
    flyCrownMat.color.setHex(look.cap)
    flyBrimMat.color.setHex(look.cap).multiplyScalar(0.84)
    flyBtnMat.color.setHex(look.trim)
  }

  const applyBuild = () => {
    profile = buildProfile(currentLook.level, hasCustomLook)
    root.scale.set(profile.width, profile.height, profile.width)
    torsoGroup.scale.set(profile.shoulders / profile.width, 1, 1 + (profile.shoulders - 1) * 0.45)
    const armScale = profile.armBulk / profile.width
    leftArm.scale.set(armScale, 1, armScale)
    rightArm.scale.set(armScale, 1, armScale)
    leftArm.position.x = -0.385 * (profile.shoulders / profile.width)
    rightArm.position.x = 0.385 * (profile.shoulders / profile.width)
    head.scale.setScalar(profile.headScale)
    capGroup.rotation.x = profile.capTilt
  }

  applyColors(currentLook)
  applyBuild()

  const applyLookNow = (look: PitcherLook) => {
    hasCustomLook = true
    currentLook = { ...look }
    applyColors(currentLook)
    applyBuild()
  }

  const setLook = (look: PitcherLook) => {
    const numChanged = look.number !== currentLook.number
    // Never overwrite the dead pitcher's jersey/number while he is lying on the mound;
    // queue the relief pitcher so he walks in cleanly during aftermath / next pitch!
    if (downActive && downFatal) {
      queuedLook = { ...look }
      pendingRelief = true
      return
    }
    applyLookNow(look)
    if (pendingRelief && (numChanged || look.number !== lastFatalNumber)) {
      pendingRelief = false
      queuedLook = null
      walkInActive = !reduced
      walkInProgress = 0
    }
  }

  const setStakesRage = (rage: number) => {
    stakesRage = clamp(rage, 0, 1)
  }

  const onHit: PitcherActor['onHit'] = (pos, dir, fatal, tick, animTick) => {
    if (downActive && downTick === tick && downFatal === fatal) return
    downActive = true
    downFatal = fatal
    downTick = tick
    downAge = Math.max(0, (animTick - tick) / HZ)
    aftermathOwned = false
    downPos.set(pos.x, 0, pos.z)
    const dx = dir?.x ?? 0
    const dz = dir?.z ?? -1
    const dl = Math.hypot(dx, dz)
    if (dl > 1e-4) downDir.set(dx / dl, 0, dz / dl)
    else downDir.set(0, 0, -1)
    if (fatal) {
      pendingRelief = true
      lastFatalNumber = currentLook.number
    }
    capGroup.visible = false
    rageRing.visible = false
    gripGlow.visible = false
    puffMesh.visible = false
    puffMesh.count = 0
  }

  const reset = () => {
    const wasFatalDown = downActive && downFatal
    downActive = false
    downFatal = false
    downTick = -1
    downAge = 0
    aftermathOwned = false
    if (queuedLook) {
      const next = queuedLook
      queuedLook = null
      pendingRelief = false
      applyLookNow(next)
      if (!reduced && !walkInActive) {
        walkInActive = true
        walkInProgress = 0
      }
    } else if (wasFatalDown && pendingRelief) {
      pendingRelief = false
      if (!reduced && !walkInActive) {
        walkInActive = true
        walkInProgress = 0
      }
    }
    root.visible = true
    body.position.set(0, 0, 0)
    body.rotation.set(0, 0, 0)
    head.rotation.set(0, 0, 0)
    capGroup.visible = true
    capGroup.rotation.set(profile.capTilt, 0, 0)
    leftLeg.rotation.set(0, 0, 0)
    rightLeg.rotation.set(0, 0, 0)
    leftArm.rotation.set(0, 0, 0)
    rightArm.rotation.set(0, 0, 0)
    rightForearm.rotation.set(0, 0, 0)
    rightHand.rotation.set(0, 0, 0)
    shadow.position.set(0, 0.02, 0)
    shadow.scale.setScalar(1)
    rageRing.visible = false
    gripGlow.visible = false
    puffMesh.visible = false
    puffMesh.count = 0
    flyingCap.visible = false
    flyingCapShadow.visible = false
    dizzyGroup.visible = false
    carriers[0].root.visible = false
    carriers[1].root.visible = false
    carriedBody.root.visible = false
  }

  const poseSprawl = (fall: number, lift: number, sway: number) => {
    body.rotation.set(Math.PI * 0.49 * fall, 0, sway * 0.22, 'YXZ')
    // Keep torso, face, and arms cleanly above y = 0 (no limbs through ground)
    body.position.set(0, fall * (0.29 + 0.02 * lift), 0)
    head.rotation.set(-0.22 * fall, 0.82 * fall, 0.06 * fall)
    leftLeg.rotation.set(0.24 * lift, 0, -0.22 * fall * (1 - lift))
    rightLeg.rotation.set(0.1 * fall, 0.1, 0.26 * fall)
    leftArm.rotation.set(-0.08 * fall, 0, -1.22 * fall - 0.12 * lift)
    rightArm.rotation.set(-0.06 * fall, 0, 1.72 * fall - 0.14 * lift, 'YXZ')
    rightForearm.rotation.set(-0.14 * fall, 0, 0)
    rightHand.rotation.set(0, 0, 0)
    shadow.position.set(0, 0.02, 0.96 * fall)
    shadow.scale.set(1 + 0.6 * fall, 1 + 1.2 * fall, 1)
  }

  const poseCarriedRig = (r: HumanoidRig) => {
    r.hat.visible = false
    r.body.rotation.set(Math.PI * 0.49, 0, 0)
    r.body.position.set(0, 0.29, 0)
    r.head.rotation.set(-0.22, 0.82, 0.06)
    r.leftLeg.rotation.set(0, 0, -0.2)
    r.rightLeg.rotation.set(0.1, 0.1, 0.22)
    r.leftArm.rotation.set(-0.08, 0, -1.18)
    r.rightArm.rotation.set(-0.06, 0, 1.62)
  }

  const poseWalkIn = (progress: number, baseX: number) => {
    const u = clamp(progress, 0, 1)
    const ease = smoothstep(u, 0, 1)
    const wx = lerp(bullpenStart.x, baseX, ease)
    const wz = lerp(bullpenStart.z, -15.4, ease)
    const totalDist = Math.hypot(baseX - bullpenStart.x, -15.4 - bullpenStart.z)
    const distMoved = totalDist * ease
    // Distance-locked stride frequency so feet plant without sliding
    const stepPhase = distMoved * 3.1
    const moveMask = 1 - smoothstep(u, 0.88, 1)
    const step = Math.sin(stepPhase) * moveMask
    const walkYaw = Math.atan2(baseX - bullpenStart.x, -15.4 - bullpenStart.z)
    root.visible = true
    capGroup.visible = true
    root.position.set(wx, 0, wz)
    root.rotation.set(0, lerp(walkYaw, 0, smoothstep(u, 0.78, 1)), 0)
    body.position.set(0, Math.abs(step) * 0.05, 0)
    body.rotation.set(0.08 * moveMask, 0, step * 0.05, 'YXZ')
    head.rotation.set(0, 0, 0)
    capGroup.rotation.set(profile.capTilt, 0, 0)
    leftLeg.rotation.set(step * 0.58, 0, 0)
    rightLeg.rotation.set(-step * 0.58, 0, 0)
    leftArm.rotation.set(-step * 0.5 - 0.14, 0, 0)
    rightArm.rotation.set(step * 0.5 - 0.14, 0, 0)
    rightForearm.rotation.set(-0.18, 0, 0)
    rightHand.rotation.set(0, 0, 0)
    shadow.position.set(0, 0.02, 0)
    shadow.scale.setScalar(1)
  }

  const updateKnockdown = (t: number) => {
    const safeT = Math.max(0, t)
    const tumbleDur = downFatal ? 0.42 : 0.36
    const u = clamp(safeT / tumbleDur, 0, 1)
    const ease = 1 - Math.pow(1 - u, 2.35)
    const flyDist = (downFatal ? 1.95 : 1.55) * ease
    const arcY = Math.sin(u * Math.PI) * (downFatal ? 0.78 : 0.66)
    const afterT = Math.max(0, safeT - tumbleDur)
    const bounceY = afterT > 0 ? Math.abs(Math.sin(afterT * 15)) * Math.exp(-afterT * 9.5) * 0.12 : 0
    const yaw = Math.atan2(downDir.x, downDir.z)
    const px = downPos.x + downDir.x * flyDist
    const pz = downPos.z + downDir.z * flyDist

    capGroup.visible = false
    rageRing.visible = false
    gripGlow.visible = false
    puffMesh.visible = false
    puffMesh.count = 0

    // Cap trajectory: fatal cap arcs and settles respectfully right on the mound; non-fatal spins further off to the side
    const perpX = -downDir.z
    const perpZ = downDir.x
    const capFlight = downFatal ? 0.64 : 0.74
    const capBounce = downFatal ? 0.86 : 1.04
    const capT = Math.min(safeT, capBounce)
    let capY = 0.045
    if (safeT < capFlight) {
      const f = safeT / capFlight
      capY = Math.max(0.045, lerp(1.82, 0.045, f * f) + Math.sin(f * Math.PI) * 0.85)
    } else if (safeT < capBounce) {
      const b = (safeT - capFlight) / (capBounce - capFlight)
      capY = 0.045 + Math.sin(b * Math.PI) * 0.28
    }
    const targetCapX = downFatal ? MOUND.x + 0.14 : downPos.x + downDir.x * 2.1 + perpX * 1.45
    const targetCapZ = downFatal ? MOUND.z + 0.24 : downPos.z + downDir.z * 2.1 + perpZ * 1.45
    const capFrac = clamp(capT / capBounce, 0, 1)
    const capX = lerp(downPos.x, targetCapX, capFrac)
    const capZ = lerp(downPos.z, targetCapZ, capFrac)
    flyingCap.visible = true
    flyingCap.position.set(capX, capY, capZ)
    if (safeT < capBounce && !reduced) {
      flyingCap.rotation.set(safeT * 12.2, safeT * 8.6 + yaw, safeT * 9.4)
    } else {
      flyingCap.rotation.set(downFatal ? 0.06 : Math.PI - 0.12, yaw + 0.75, -0.05)
    }
    flyingCapShadow.visible = true
    flyingCapShadow.position.set(capX, 0.018, capZ)
    flyingCapShadow.scale.setScalar(1 / (1 + capY * 0.32))

    if (downFatal) {
      // Fatal: knocked flat and stays completely motionless (no gore, no dizzy stars)
      root.visible = true
      root.position.set(px, arcY + bounceY, pz)
      root.rotation.set(0, yaw, 0)
      const fall = clamp(u * 1.15, 0, 1)
      poseSprawl(fall, Math.sin(u * Math.PI) * 0.7, Math.sin(u * Math.PI) * 0.8)
      shadow.position.y = 0.02 - (arcY + bounceY)
      dizzyGroup.visible = false
      return
    }

    // Non-fatal: knocked flat (0..1.15s), pushes up unsteadily (1.15..2.05s), sways dizzy clutching head (2.05s+)
    const rise = smoothstep(safeT, 1.15, 2.05)
    const sway = reduced ? 0.08 : Math.sin(safeT * 5.2) * (0.2 + 0.12 * rise)
    const wobble = reduced ? 0 : Math.cos(safeT * 3.8) * 0.14 * rise
    root.visible = true
    root.position.set(px, (1 - rise) * (arcY + bounceY), pz)
    root.rotation.set(0, lerp(yaw, 0.15 + wobble, rise), 0)

    if (rise < 0.99) {
      const fall = clamp(u * 1.15, 0, 1) * (1 - rise)
      poseSprawl(fall, Math.sin(u * Math.PI) * 0.7 * (1 - rise), Math.sin(u * Math.PI) * (1 - rise))
      if (rise > 0.02) {
        // Push-up transition onto feet without clipping knees/feet below y = 0
        const midPush = Math.sin(rise * Math.PI)
        body.position.y = Math.max(0, lerp(0.29, 0, rise) - midPush * 0.06)
        body.rotation.x = lerp(Math.PI * 0.49, 0.12, rise) + midPush * 0.18
        body.rotation.z = sway * rise
        leftLeg.rotation.set(-midPush * 0.48, 0, -0.18 * midPush)
        rightLeg.rotation.set(midPush * 0.32, 0, 0.18 * midPush)
        leftArm.rotation.set(-0.85 * midPush, 0, -0.32 * (1 - rise))
        rightArm.rotation.set(-1.35 * rise - 0.45 * midPush, 0, lerp(1.4, -0.3, rise), 'YXZ')
        rightForearm.rotation.set(-1.1 * rise, 0, 0)
      }
      shadow.position.y = 0.02 - root.position.y
    } else {
      // Standing woozily, right hand rubbing head, feet firmly grounded on y = 0
      body.position.set(wobble * 0.28, -0.03 + Math.abs(sway) * 0.03, 0)
      body.rotation.set(0.14 + Math.abs(sway) * 0.16, wobble * 0.55, sway, 'YXZ')
      head.rotation.set(0.22, -sway * 1.1, -sway * 0.6)
      leftLeg.rotation.set(-0.12, 0, -0.14)
      rightLeg.rotation.set(0.12, 0, 0.14)
      leftArm.rotation.set(-0.35 + sway * 0.8, 0, -0.38)
      rightArm.rotation.set(-2.05, 0, -0.28, 'YXZ')
      rightForearm.rotation.set(-1.35, 0, -0.25)
      rightHand.rotation.set(0, 0, 0)
      shadow.position.set(0, 0.02, 0)
      shadow.scale.setScalar(1)
    }

    // Orbiting comic dizzy stars above his head
    const showStars = safeT >= 0.24
    dizzyGroup.visible = showStars
    if (showStars) {
      root.updateWorldMatrix(true, false)
      head.getWorldPosition(capWorld)
      dizzyGroup.position.set(capWorld.x, capWorld.y + 0.44, capWorld.z)
      dizzyGroup.rotation.set(0.16 * Math.sin(safeT * 2.5), 0, 0.14 * Math.cos(safeT * 2.1))
      const orbitR = 0.46
      for (let i = 0; i < dizzyStars.length; i++) {
        const a = (reduced ? 0.5 : safeT * 4.8) + (i / dizzyStars.length) * Math.PI * 2
        const m = dizzyStars[i]
        m.position.set(Math.cos(a) * orbitR, Math.sin(a * 2) * 0.055, Math.sin(a) * orbitR * 0.78)
        m.rotation.set(-0.3, -a + Math.PI * 0.5, (reduced ? 0 : safeT * 5.2) + i)
        m.scale.setScalar(0.15 + 0.025 * Math.sin(safeT * 8 + i))
      }
    }
  }

  // Updates twin pressurized cap steam plumes & angry cleat stomp dust deterministically from animTick.
  const updateRageEffects = (rage: number, bean: boolean, animTick: number, stompImpact: number, showSteam: boolean) => {
    const effRage = clamp(bean ? Math.max(rage, 0.92) : rage, 0, 1)
    if (Math.abs(effRage - lastPaintedRage) > 0.04) {
      applyColors(currentLook, effRage)
    }

    // Crimson mound warning ring at high rage (0.65..1) or beanball
    const showRing = showSteam && (effRage >= 0.65 || bean)
    rageRing.visible = showRing
    if (showRing) {
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(animTick * 0.24)
      const strength = bean ? 1 : smoothstep(effRage, 0.65, 1)
      rageRingMat.opacity = (0.34 + 0.44 * pulse) * strength
      rageRingMat.color.setHex(bean || effRage >= 0.92 ? 0xff2238 : 0xff622e)
      const rs = 0.92 + pulse * 0.26 + strength * 0.14
      rageRing.scale.set(rs, rs, 1)
    }

    // Clenched white-knuckle hand glow at high rage / beanball
    const showGrip = showSteam && (effRage >= 0.5 || bean)
    gripGlow.visible = showGrip
    if (showGrip) {
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(animTick * 0.34)
      const strength = bean ? 1 : smoothstep(effRage, 0.5, 1)
      gripGlowMat.opacity = (0.28 + 0.42 * pulse) * strength
      gripGlow.scale.setScalar(0.85 + 0.35 * strength + 0.14 * pulse)
    }

    if (!showSteam || effRage < 0.22) {
      puffMesh.visible = false
      puffMesh.count = 0
      return
    }

    // Compute cap world anchor for steam chimneys
    root.updateWorldMatrix(true, false)
    capGroup.getWorldPosition(capWorld)
    const time = reduced ? 0.45 : animTick / 120
    const steamStrength = smoothstep(effRage, 0.22, 1)
    const steamSlots = Math.max(2, Math.floor((PUFF_COUNT - 4) * steamStrength))
    let count = 0

    for (let i = 0; i < steamSlots; i++) {
      const side = i % 2 === 0 ? -1 : 1
      const phase = ((time * (1.35 + effRage * 0.95) + i / steamSlots) % 1 + 1) % 1
      const rise = phase * (0.78 + effRage * 1.35)
      const spread = side * (0.28 + phase * (0.55 + effRage * 0.45))
      const sway = reduced ? 0 : Math.sin(phase * 7 + i * 2.1) * 0.08 * phase
      const size = (0.3 + phase * (0.52 + effRage * 0.4)) * Math.sin(Math.min(1, phase * 1.05) * Math.PI)
      if (size < 0.03) continue
      puffDummy.position.set(
        capWorld.x + spread + sway,
        capWorld.y + 0.26 + rise,
        capWorld.z + 0.12 + phase * 0.16,
      )
      puffDummy.rotation.set(-0.34, 0, phase * 2.4 * side)
      puffDummy.scale.set(size, size * 0.92, 1)
      puffDummy.updateMatrix()
      puffMesh.setMatrixAt(count, puffDummy.matrix)
      // Hot crimson-orange at the cap ears cooling to bold warm smoke plumes readable even against white 2B pins
      if (effRage >= 0.7 && phase < 0.42) {
        puffCol.setHex(0xff3d2a).lerp(tmpColor.setHex(0xffcfba), phase / 0.42)
      } else {
        puffCol.setHex(0xf2e4df).lerp(tmpColor.setHex(0xff8e75), effRage * 0.45 * (1 - phase))
      }
      puffMesh.setColorAt(count++, puffCol)
    }

    // Angry cleat stomp dirt puffs around the mound rubber on stomp impact
    if (stompImpact > 0.05 && count < PUFF_COUNT) {
      root.getWorldPosition(stompWorld)
      const dustSlots = Math.min(4, PUFF_COUNT - count)
      for (let j = 0; j < dustSlots; j++) {
        const ang = (j / dustSlots) * Math.PI * 2 + 0.4
        const r = 0.28 + (1 - stompImpact) * 0.55
        const sz = (0.28 + (1 - stompImpact) * 0.38) * stompImpact
        puffDummy.position.set(
          stompWorld.x + Math.cos(ang) * r,
          0.1 + (1 - stompImpact) * 0.22,
          stompWorld.z + Math.sin(ang) * r,
        )
        puffDummy.rotation.set(-0.65, 0, ang)
        puffDummy.scale.set(sz, sz * 0.72, 1)
        puffDummy.updateMatrix()
        puffMesh.setMatrixAt(count, puffDummy.matrix)
        puffCol.setHex(j % 2 === 0 ? 0xd98a52 : 0xf4c392)
        puffMesh.setColorAt(count++, puffCol)
      }
    }

    puffMesh.count = count
    puffMesh.visible = count > 0
    if (count > 0) {
      puffMesh.instanceMatrix.needsUpdate = true
      if (puffMesh.instanceColor) puffMesh.instanceColor.needsUpdate = true
    }
  }

  // Computes the pitch delivery pose for each Stuff, returning strideZ and step-aside timing.
  const poseDelivery = (
    stuff: Stuff,
    t: number,
    amp: number,
    delay: number,
  ) => {
    // Normalize tell blend after optional higher-level disguise delay
    const tell = smoothstep(t, delay, Math.min(0.85, delay + 0.34)) * amp
    const sinP = Math.sin(t * Math.PI)

    // Default neutral baseline
    let strideZ = t * 1.35
    let strideX = 0
    let bodyY = 0
    let bodyRx = sinP * 0.42
    let bodyRy = 0
    let bodyRz = 0
    let headRx = -bodyRx * 0.65
    let headRy = 0
    let lLegRx = -0.49 * sinP
    let rLegRx = 0.38 * sinP
    let lArmRx = -0.35 * sinP
    let lArmRz = 0
    let rArmRx = -0.14 + 1.37 * sinP - 1.34 * t
    let rArmRy = 0
    let rArmRz = 0
    let elbowRx = 0
    let elbowRz = 0
    let handRx = 0
    let handRz = 0

    if (stuff === 'fastball') {
      // Long athletic stride, tall coil, straight 12-o'clock over-the-top whip (arm clearly towers over cap!)
      const kick = smoothstep(t, 0, 0.32) * (1 - smoothstep(t, 0.36, 0.64))
      const lunge = smoothstep(t, 0.34, 0.96)
      strideZ = lerp(0, 1.45 + 0.8 * amp, lunge)
      bodyY = kick * 0.1 - lunge * 0.1 * amp
      bodyRx = -0.18 * kick * amp + lunge * (0.44 + 0.14 * amp)
      bodyRy = 0.4 * kick * amp - lunge * 0.24 * amp
      bodyRz = -0.08 * lunge * amp
      headRx = -bodyRx * 0.72
      headRy = -bodyRy * 0.85
      lLegRx = -1.24 * kick * (0.7 + 0.3 * amp) - 0.64 * lunge * amp
      rLegRx = 0.15 * kick + 0.58 * lunge * amp
      lArmRx = -0.82 * kick - 0.48 * lunge
      lArmRz = -0.35 * kick * amp
      // Arm rises high straight overhead (rx -> -3.02 = crisp 12 o'clock silhouette) before whipping down late!
      const raise = smoothstep(t, 0.06, 0.44)
      const whip = smoothstep(t, 0.62, 0.98)
      rArmRx = lerp(-0.18, -3.02, raise) + whip * 2.15
      rArmRz = 0.22 * raise - 0.14 * whip
      elbowRx = -0.32 * raise * (1 - whip)
      handRx = -0.25 * whip
    } else if (stuff === 'changeup') {
      // Same tall start & overhead slot as fastball, then checks stride and finishes soft/open-palm
      const kick = smoothstep(t, 0, 0.32) * (1 - smoothstep(t, 0.36, 0.64))
      const lunge = smoothstep(t, 0.34, 0.95)
      const soft = smoothstep(t, 0.52 + delay * 0.25, 0.96) * amp
      strideZ = lerp(0, 1.45 + 0.8 * amp * (1 - 0.82 * soft), lunge)
      bodyY = kick * 0.1 + soft * 0.09
      bodyRx = -0.18 * kick * amp + lunge * (0.44 - 0.32 * soft)
      bodyRy = 0.4 * kick * amp - lunge * (0.22 - 0.16 * soft)
      headRx = -bodyRx * 0.7
      headRy = -bodyRy * 0.85
      lLegRx = -1.24 * kick * (0.7 + 0.3 * amp) - (0.48 - 0.28 * soft) * lunge
      rLegRx = 0.15 * kick + (0.44 - 0.28 * soft) * lunge
      lArmRx = -0.82 * kick - 0.22 * lunge
      // Identical overhead load, then checks & opens palm outward on a visibly softer finish
      const raise = smoothstep(t, 0.06, 0.44)
      const whip = smoothstep(t, 0.58, 0.98)
      rArmRx = lerp(-0.18, -3.0, raise) + whip * (1.85 - 0.68 * soft)
      rArmRz = 0.22 * raise + 0.45 * soft
      elbowRx = -0.32 * raise * (1 - whip) - 0.68 * soft
      handRx = 0.58 * soft
      handRz = 0.48 * soft
    } else if (stuff === 'curve') {
      // High 1-to-7 o'clock arc: wrist visibly turned over, arm sweeps across the body
      const load = smoothstep(t, 0.04, 0.44)
      const sweep = smoothstep(t, 0.42, 0.98)
      strideZ = smoothstep(t, 0.22, 0.96) * 1.42
      bodyY = 0.06 * load * (1 - sweep) - 0.08 * sweep
      bodyRx = -0.12 * load + 0.44 * sweep
      bodyRy = 0.35 * load - (0.64 * tell + 0.24) * sweep
      // Dramatic lean toward glove side as arm sweeps diagonally across
      bodyRz = -(0.38 * tell) * sweep + 0.16 * load * (1 - sweep) * tell
      headRx = -bodyRx * 0.6
      headRy = -bodyRy * 0.78
      lLegRx = -0.85 * load * (1 - sweep * 0.6) - 0.38 * sweep
      rLegRx = 0.42 * sweep
      lArmRx = -0.55 * load - 0.2 * sweep
      lArmRz = -0.45 * tell * load
      // High outward cock -> big diagonal sweep across chest to low-left
      rArmRx = lerp(-0.18, -2.72, load) + sweep * 1.92
      rArmRz = lerp(0.1, 0.78 * tell + 0.22, load) - sweep * (1.85 * tell + 0.32)
      rArmRy = -0.52 * tell * sweep
      // Bent elbow & pronounced wrist turn-over (bright wristband snaps over clearly before & at release!)
      elbowRx = -0.96 * tell * load * (1 - sweep * 0.3) - 0.38 * sweep
      elbowRz = -0.82 * tell * smoothstep(t, 0.18, 0.7)
      handRx = -0.75 * tell * smoothstep(t, 0.2, 0.72)
      handRz = -1.35 * tell * smoothstep(t, 0.16, 0.65)
    } else if (stuff === 'slider') {
      // Low side-arm sling: drops torso low, extends right arm wide horizontally and whips across the belt
      const drop = smoothstep(t, 0.05, 0.46)
      const whip = smoothstep(t, 0.46, 0.96)
      strideZ = smoothstep(t, 0.2, 0.96) * 1.48
      strideX = 0.24 * tell * drop * (1 - whip * 0.5)
      // Distinct low crouch + tilt toward throwing side
      bodyY = -(0.24 * tell + 0.06) * drop
      bodyRx = 0.22 * drop + 0.26 * whip
      bodyRy = (0.48 * tell + 0.18) * drop * (1 - whip) - (0.62 * tell + 0.2) * whip
      bodyRz = (0.34 * tell) * drop * (1 - whip * 0.6)
      headRx = -bodyRx * 0.55
      headRy = -bodyRy * 0.82
      lLegRx = -0.65 * drop - 0.25 * whip
      rLegRx = 0.35 * drop + 0.32 * whip
      lArmRx = -0.45 * drop
      lArmRz = -0.48 * tell * drop
      // Sidearm arm slot: abducted wide to +X (~90 deg), horizontal whip across waist!
      rArmRx = lerp(-0.14, 0.52, drop * (1 - whip)) - whip * 1.65
      rArmRz = lerp(0.12, 1.38 * tell + 0.32, drop) - whip * (1.22 * tell + 0.22)
      rArmRy = 0.42 * tell * drop - 0.78 * tell * whip
      elbowRx = -0.42 * tell * drop - 0.25 * whip
      handRz = 0.55 * tell * drop - 0.85 * tell * whip
    } else if (stuff === 'knuckle') {
      // A stiff dart push: hardly any kick, elbow folded by the ear, wrist locked all the way through
      const lift = smoothstep(t, 0.08, 0.5)
      const push = smoothstep(t, 0.56, 0.97)
      strideZ = push * 1.3
      bodyY = 0.04 * lift * (1 - push)
      bodyRx = -0.06 * lift + 0.28 * push
      bodyRy = 0.14 * lift * (1 - push)
      headRx = -bodyRx * 0.6
      headRy = -bodyRy * 0.8
      lLegRx = -0.3 * lift * (1 - push) - 0.28 * push
      rLegRx = 0.24 * push
      lArmRx = -0.5 * lift
      rArmRx = lerp(-0.14, -1.72, lift) + 0.5 * push
      rArmRz = 0.12 * lift
      elbowRx = -(1.25 * tell + 0.45) * lift * (1 - push) - 0.12 * push
      handRx = 0.55 * tell * lift
    } else if (stuff === 'spinner') {
      // Both hands on it in front of the chest, winding it up like a top, then a flat twist out of the hips
      const load = smoothstep(t, 0.02, 0.36)
      const rip = smoothstep(t, 0.66, 0.98)
      const held = load * (1 - rip)
      const wring = reduced ? 0 : Math.sin(t * 31) * tell * held
      strideZ = rip * 1.42
      bodyY = -(0.12 * tell + 0.03) * held - 0.06 * rip
      bodyRx = 0.14 * load + 0.2 * rip
      bodyRy = (0.5 * tell + 0.12) * held - 0.55 * rip + wring * 0.16
      headRx = -bodyRx * 0.5
      headRy = -bodyRy * 0.85
      lLegRx = -0.4 * held - 0.34 * rip
      rLegRx = 0.4 * rip
      lArmRx = -1.15 * held - 0.2 * rip
      lArmRz = (0.5 * tell + 0.1) * held
      rArmRx = -1.15 * held - 0.72 * rip
      rArmRy = wring * 0.55
      rArmRz = -0.32 * held + (0.85 * tell + 0.2) * rip
      elbowRx = -0.75 * held
      handRz = wring * 1.7 + 1.5 * rip
    } else if (stuff === 'stall') {
      // Mid-windup freeze/hitch before a sudden late snap
      const wind = smoothstep(t, 0, 0.26)
      const inHitch = smoothstep(t, 0.22, 0.3) * (1 - smoothstep(t, 0.58, 0.66))
      const fire = smoothstep(t, 0.6, 0.98)
      const pump = reduced ? 0 : Math.sin((t - 0.26) * 26) * 0.15 * tell * inHitch
      strideZ = fire * 1.52
      bodyY = 0.06 * wind * (1 - fire) + pump * 0.35 - 0.08 * fire
      bodyRx = -0.18 * wind * (1 - fire) + 0.52 * fire
      bodyRy = (0.45 * tell + 0.15) * wind * (1 - fire) - 0.32 * fire
      bodyRz = (0.12 * tell) * inHitch + pump * 0.4
      headRx = -bodyRx * 0.65
      headRy = -bodyRy * 0.85
      // High frozen leg-hang during the hitch!
      lLegRx = -(1.25 * tell + 0.45) * wind * (1 - fire) + pump * 1.4 - 0.42 * fire
      rLegRx = 0.48 * fire
      lArmRx = -0.82 * wind * (1 - fire) - 0.35 * fire
      lArmRz = -0.35 * tell * inHitch
      // Arm cocks back, pauses with a visible double-pump hitch, then snaps forward late
      rArmRx = lerp(-0.14, 1.15 * tell + 0.55, wind * (1 - fire)) + pump * 2.2 - 2.15 * fire
      rArmRz = (0.42 * tell) * inHitch - 0.12 * fire
      elbowRx = -(0.92 * tell + 0.25) * inHitch - 0.2 * fire
      handRx = 0.35 * inHitch - 0.3 * fire
    }

    return {
      strideZ,
      strideX,
      bodyY,
      bodyRx,
      bodyRy,
      bodyRz,
      headRx,
      headRy,
      lLegRx,
      rLegRx,
      lArmRx,
      lArmRz,
      rArmRx,
      rArmRy,
      rArmRz,
      elbowRx,
      elbowRz,
      handRx,
      handRz,
    }
  }

  const update: PitcherActor['update'] = (frame, { dt, animTick, batting, previewActive, windup }) => {
    if (frame.pitcherDown) {
      if (!downActive || downTick !== frame.pitcherDown.tick) {
        onHit(frame.pitcherDown.pos, frame.pitcherDown.dir, frame.pitcherDown.fatal, frame.pitcherDown.tick, animTick)
      }
    }
    if (downActive) {
      // Once aftermath() takes ownership of the fatal carry-off, don't let sim.coast() teleport the corpse back!
      if (aftermathOwned && downFatal) return
      downAge = downTick >= 0 ? Math.max(downAge + dt, (animTick - downTick) / HZ) : downAge + dt
      updateKnockdown(downAge)
      return
    }

    const plan = frame.plan
    const level: Level = plan?.level ?? currentLook.level
    const effectiveProfile = buildProfile(level, hasCustomLook || Boolean(plan))
    const rage = clamp(Math.max(currentLook.rage, stakesRage), 0, 1)
    const bean = Boolean(plan?.bean)
    const effRage = bean ? Math.max(rage, 0.92) : rage

    // Relief pitcher walks smoothly onto the mound from the bullpen between pitches (never teleports!)
    if (windup !== undefined) walkInActive = false
    if (walkInActive) {
      const baseX = batting && !previewActive ? 0 : -1.02
      if (frame.tick > 14) {
        walkInActive = false
        walkInProgress = 1
      } else {
        const stepDt = dt > 0 ? dt : 1 / 60
        walkInProgress = clamp(walkInProgress + stepDt / 1.15, 0, 1)
        poseWalkIn(walkInProgress, baseX)
        updateRageEffects(rage, false, animTick, 0, false)
        if (walkInProgress >= 1) walkInActive = false
        if (frame.tick === 0) return
      }
    }

    // Legacy behavior when no plan & no rage is active
    if (!plan && effRage <= 0.02) {
      const pitchT = clamp(frame.tick / Math.max(1, CONTACT * 0.22), 0, 1)
      const baseX = batting && !previewActive ? 0 : -1.02
      if (frame.tick === 0) {
        const pBreath = reduced ? 0 : Math.sin(animTick * 0.04 + 0.7) * 0.022
        const fidget = reduced ? 0 : effectiveProfile.fidget
        const glance = fidget > 0 ? Math.sin(animTick * 0.085) * 0.22 * fidget : 0
        const shiftX = fidget > 0 ? Math.sin(animTick * 0.052) * 0.06 * fidget : 0
        root.position.set(baseX + shiftX, 0, -15.4)
        root.rotation.set(0, 0, 0)
        body.position.set(0, pBreath, 0)
        body.rotation.set(0.06 + (fidget > 0 ? 0.04 : 0), glance * 0.25, shiftX * 0.6)
        head.rotation.set(0, glance, 0)
        capGroup.rotation.set(effectiveProfile.capTilt, 0, 0)
        leftArm.rotation.set(-0.14 + pBreath * 1.6, 0, 0)
        rightArm.rotation.set(-0.14 - pBreath * 1.6, 0, 0)
        rightForearm.rotation.set(0, 0, 0)
        rightHand.rotation.set(0, 0, 0)
        leftLeg.rotation.set(0, 0, 0)
        rightLeg.rotation.set(0, 0, 0)
      } else if (frame.tick < 42) {
        root.position.set(batting ? 0 : pitchT - 1, 0, -15.4 + pitchT * 1.35)
        root.rotation.set(0, 0, 0)
        body.position.set(0, 0, 0)
        body.rotation.set(Math.sin(pitchT * Math.PI) * 0.45, 0, 0)
        rightArm.rotation.set(-0.14 + 1.37 * Math.sin(pitchT * Math.PI) - 1.34 * pitchT, 0, 0)
        rightForearm.rotation.set(0, 0, 0)
        rightHand.rotation.set(0, 0, 0)
        head.rotation.set(-body.rotation.x * 0.7, 0, 0)
        capGroup.rotation.set(effectiveProfile.capTilt, 0, 0)
        leftArm.rotation.set(-0.35 * Math.sin(pitchT * Math.PI), 0, 0)
        leftLeg.rotation.set(-0.49 * Math.sin(pitchT * Math.PI), 0, 0)
        rightLeg.rotation.set(0.38 * Math.sin(pitchT * Math.PI), 0, 0)
      } else {
        const aside = clamp((frame.tick - 42) / 36, 0, 1)
        const battedBack =
          frame.ballVel !== undefined &&
          frame.ballVel.z < -4 &&
          frame.ball.z < -2 &&
          frame.ball.z > -18 &&
          Math.abs(frame.ball.x) < 2.2
        const dodgeDir = frame.ball.x >= 0 ? -1 : 1
        const skip = battedBack ? smoothstep(frame.ball.z, -2, -11) : 0
        const pIdle = aside >= 1 && !reduced ? Math.sin(animTick * 0.042 + 0.8) * 0.022 : 0
        root.position.set(-1.55 * aside + dodgeDir * skip * 1.15, skip * 0.14, -14.05 - 1.15 * aside)
        root.rotation.set(0, aside * 0.35 - dodgeDir * skip * 0.45, 0)
        body.position.set(0, pIdle, 0)
        body.rotation.set(0.05 * aside, 0, dodgeDir * skip * 0.28)
        rightArm.rotation.set(-1.48 * (1 - aside) ** 2 - pIdle * 2 - skip * 0.7, 0, skip * 0.5)
        rightForearm.rotation.set(0, 0, 0)
        rightHand.rotation.set(0, 0, 0)
        head.rotation.set(0, 0, 0)
        capGroup.rotation.set(effectiveProfile.capTilt, 0, 0)
        leftArm.rotation.set(pIdle * 2.0 - skip * 0.7, 0, -skip * 0.5)
        leftLeg.rotation.set(-skip * 0.55, 0, 0)
        rightLeg.rotation.set(skip * 0.55, 0, 0)
      }
      updateRageEffects(0, false, animTick, 0, false)
      return
    }

    // Plan-driven (or enraged) delivery with readable pitch tells, rage stare-down & beanball aim
    const stuff: Stuff = plan?.stuff ?? 'fastball'
    const speedMult = clamp(plan?.speed || 1, 0.75, 1.35)
    const releaseTick = bean ? 40 : stuff === 'stall' ? 54 : clamp(Math.round(42 / Math.pow(speedMult, 0.35)), 34, 48)
    const baseX = batting && !previewActive ? 0 : -1.02
    // With a windup to show, he finishes it before the ball starts to roll. Without one the two overlap.
    const tick = windup === undefined ? frame.tick : windup < 1 ? Math.max(0.01, windup * releaseTick) : releaseTick + frame.tick
    // He lets go where the ball starts, so he strides up to it and not over it.
    const back = windup === undefined ? 0 : bean ? 0.95 : 1.15

    if (tick === 0) {
      const pBreath = reduced ? 0 : Math.sin(animTick * (0.04 + effRage * 0.09) + 0.7) * (0.022 + effRage * 0.026)
      const fidget = reduced ? 0 : effectiveProfile.fidget * (1 - effRage)
      const glance = fidget > 0 ? Math.sin(animTick * 0.09) * 0.28 * fidget : 0
      const shiftX = fidget > 0 ? Math.sin(animTick * 0.055) * 0.075 * fidget : 0
      const footTap = fidget > 0 ? Math.max(0, Math.sin(animTick * 0.22)) * 0.14 * fidget : 0

      // Rage stare-down, stomping, clenched tight ball grip, and batter lock-on
      const stompCycle = reduced ? 0.65 : ((animTick * (0.014 + effRage * 0.018)) % 1 + 1) % 1
      const stompActive = effRage > 0.3
      const stompLift = stompActive && stompCycle < 0.42 ? Math.sin((stompCycle / 0.42) * Math.PI) * effRage : 0
      const stompSlam = stompActive && stompCycle >= 0.42 && stompCycle < 0.62 ? (1 - (stompCycle - 0.42) / 0.2) * effRage : 0
      const tremor = reduced ? 0 : Math.sin(animTick * 0.62) * 0.032 * effRage * effRage
      const stareBatter = smoothstep(effRage, 0.55, 1) * -0.18

      root.position.set(baseX + shiftX, 0, -15.4 + effRage * 0.16)
      root.rotation.set(0, stareBatter * 0.65, 0)
      body.position.set(0, pBreath - stompSlam * 0.09 - effRage * 0.04, 0)
      body.rotation.set(
        0.06 + (level >= 3 ? 0.05 : 0) + effRage * 0.24 + stompSlam * 0.12,
        glance * 0.25 + stareBatter * 0.35,
        shiftX * 0.55 + tremor,
        'YXZ',
      )
      head.rotation.set((level >= 3 ? 0.06 : 0) + effRage * 0.14, glance + stareBatter, -tremor * 0.8)
      capGroup.rotation.set(effectiveProfile.capTilt + effRage * 0.16, 0, 0)

      // Tighter grip: arms pulled in hard across chest, throwing forearm cocked & clenched
      const grip = smoothstep(effRage, 0.2, 1)
      leftArm.rotation.set(-0.22 - grip * 0.72 + pBreath * 1.6, 0, grip * 0.36)
      rightArm.rotation.set(-0.22 - grip * 0.88 - pBreath * 1.6, 0, -grip * 0.42 + tremor * 2.5, 'YXZ')
      rightForearm.rotation.set(-0.25 - grip * 0.85, 0, grip * 0.25)
      rightHand.rotation.set(-grip * 0.55, 0, tremor * 4)

      leftLeg.rotation.set(-footTap - stompLift * 0.92, 0, 0)
      rightLeg.rotation.set(stompSlam * 0.18, 0, 0)
      updateRageEffects(rage, bean, animTick, stompSlam, true)
      return
    }

    if (tick <= releaseTick) {
      const t = clamp(tick / releaseTick, 0, 1)
      if (bean) {
        // Unmistakable beanball delivery: turns body & head squarely at the batter (-X), crow-hops diagonally, fires head-high heater!
        const wind = smoothstep(t, 0, 0.4)
        const charge = smoothstep(t, 0.36, 0.96)
        const aimAngle = -0.34 // Visually angled straight at left batter's box (-1.28, 0.24)
        root.position.set(
          (batting ? 0 : t - 1) - 0.58 * charge,
          0.14 * Math.sin(clamp((t - 0.25) / 0.45, 0, 1) * Math.PI),
          -15.4 + (2.05 - back) * charge,
        )
        root.rotation.set(0, lerp(-0.14, aimAngle, smoothstep(t, 0, 0.65)), 0)
        body.position.set(0, 0.08 * wind * (1 - charge) - 0.06 * charge, 0)
        body.rotation.set(-0.22 * wind + 0.58 * charge, 0.46 * wind - 0.38 * charge, -0.14 * charge, 'YXZ')
        head.rotation.set(-body.rotation.x * 0.68 + 0.12, -body.rotation.y * 0.7 - 0.14, 0)
        capGroup.rotation.set(effectiveProfile.capTilt + 0.16, 0, 0)
        leftLeg.rotation.set(-1.32 * wind * (1 - charge * 0.65) - 0.52 * charge, 0, 0)
        rightLeg.rotation.set(0.55 * charge, 0, 0)
        // Glove points directly at the batter before snapping back; throwing arm blasts straight at head height!
        leftArm.rotation.set(-1.45 * wind * (1 - charge * 0.5) - 0.35 * charge, 0, -0.25 * wind)
        rightArm.rotation.set(lerp(-0.2, -2.9, wind) + charge * 2.18, 0, 0.16 * wind - 0.22 * charge, 'YXZ')
        rightForearm.rotation.set(-0.55 * wind * (1 - charge), 0, 0)
        rightHand.rotation.set(-0.35 * charge, 0, 0)
        updateRageEffects(rage, true, animTick, charge > 0.7 ? (1 - charge) * 3 : 0, true)
        return
      }

      const p = poseDelivery(stuff, t, effectiveProfile.tellAmp, effectiveProfile.tellDelay)
      root.position.set((batting ? 0 : t - 1) + p.strideX, 0, -15.4 + p.strideZ - back * smoothstep(t, 0.2, 0.96))
      root.rotation.set(0, 0, 0)
      body.position.set(0, p.bodyY, 0)
      body.rotation.set(p.bodyRx + effRage * 0.08, p.bodyRy, p.bodyRz, 'YXZ')
      head.rotation.set(p.headRx + effRage * 0.08, p.headRy, 0)
      capGroup.rotation.set(effectiveProfile.capTilt + effRage * 0.14, 0, 0)
      leftLeg.rotation.set(p.lLegRx, 0, 0)
      rightLeg.rotation.set(p.rLegRx, 0, 0)
      leftArm.rotation.set(p.lArmRx, 0, p.lArmRz)
      rightArm.rotation.set(p.rArmRx, p.rArmRy, p.rArmRz, 'YXZ')
      rightForearm.rotation.set(p.elbowRx, 0, p.elbowRz)
      rightHand.rotation.set(p.handRx, 0, p.handRz)
      updateRageEffects(rage, false, animTick, 0, effRage >= 0.25)
      return
    }

    // Post-release follow-through: stay square on MOUND (0, 0, -15.2) in ready fielding stance so comebackers
    // hit him squarely in place; only skip aside when an ordinary batted ball comes back through the box!
    const endPose = poseDelivery(stuff, 1, effectiveProfile.tellAmp, effectiveProfile.tellDelay)
    const follow = clamp((tick - releaseTick) / 28, 0, 1)
    const battedBack =
      frame.ballVel !== undefined &&
      frame.ballVel.z < -4 &&
      frame.ball.z < -1.5 &&
      frame.ball.z > -18.5 &&
      Math.abs(frame.ball.x) < 2.2
    const dodgeDir = frame.ball.x >= 0 ? -1 : 1
    const skip = battedBack ? smoothstep(frame.ball.z, -1.5, -11.5) : 0

    const startX = bean ? -0.58 : endPose.strideX
    const startZ = (bean ? -13.35 : -15.4 + endPose.strideZ) - back
    const settleX = lerp(startX, MOUND.x, follow) + dodgeDir * skip * 1.45
    const settleZ = lerp(startZ, MOUND.z, follow)
    const pIdle = follow >= 1 && !reduced ? Math.sin(animTick * 0.042 + 0.8) * 0.022 : 0

    root.position.set(settleX, skip * 0.14, settleZ)
    root.rotation.set(0, lerp(bean ? -0.34 : 0, 0, follow) - dodgeDir * skip * 0.45, 0)
    body.position.set(0, lerp(endPose.bodyY, pIdle, follow), 0)
    body.rotation.set(
      lerp(endPose.bodyRx, 0.1 + effRage * 0.1, follow),
      lerp(endPose.bodyRy, 0, follow),
      lerp(endPose.bodyRz, dodgeDir * skip * 0.28, follow),
      'YXZ',
    )
    head.rotation.set(lerp(endPose.headRx, effRage * 0.08, follow), lerp(endPose.headRy, 0, follow), 0)
    capGroup.rotation.set(effectiveProfile.capTilt + effRage * 0.12, 0, 0)
    leftLeg.rotation.set(lerp(endPose.lLegRx, -skip * 0.55, follow), 0, 0)
    rightLeg.rotation.set(lerp(endPose.rLegRx, skip * 0.55, follow), 0, 0)
    leftArm.rotation.set(lerp(endPose.lArmRx, -0.24 + pIdle * 2 - skip * 0.7, follow), 0, lerp(endPose.lArmRz, -skip * 0.5, follow))
    rightArm.rotation.set(
      lerp(endPose.rArmRx, -0.24 - pIdle * 2 - skip * 0.7, follow),
      lerp(endPose.rArmRy, 0, follow),
      lerp(endPose.rArmRz, skip * 0.5, follow),
      'YXZ',
    )
    rightForearm.rotation.set(lerp(endPose.elbowRx, -0.18, follow), 0, lerp(endPose.elbowRz, 0, follow))
    rightHand.rotation.set(lerp(endPose.handRx, 0, follow), 0, lerp(endPose.handRz, 0, follow))
    updateRageEffects(rage, bean, animTick, 0, effRage >= 0.4 && follow < 0.8)
  }

  const aftermath: PitcherActor['aftermath'] = (_frame, seconds) => {
    if (!downActive) return
    if (!downFatal) {
      updateKnockdown(downAge + seconds)
      return
    }

    aftermathOwned = true
    if (seconds < 0.35) {
      updateKnockdown(downAge + seconds)
      carriers[0].root.visible = carriers[1].root.visible = carriedBody.root.visible = false
      return
    }

    // Fatal aftermath: two teammates jog out, hoist the fallen pitcher cleanly, and march him off
    // while the queued relief pitcher walks purposefully onto the mound from the bullpen!
    const begin = 0.35
    const arrive = 0.95
    const hoistDone = 1.28
    const clearDone = 2.65
    const reliefStart = 1.32
    const reliefEnd = 2.38

    carryOrigin.set(downPos.x + downDir.x * 1.95, 0, downPos.z + downDir.z * 1.95)
    const carryYaw = Math.atan2(carryExit.x - carryOrigin.x, carryExit.z - carryOrigin.z)
    const fx = Math.sin(carryYaw)
    const fz = Math.cos(carryYaw)
    const jogDist = Math.hypot(carryExit.x - carryOrigin.x, carryExit.z - carryOrigin.z)

    const jogIn = smoothstep(seconds, begin, arrive)
    const kneel = smoothstep(seconds, arrive - 0.06, arrive + 0.14) * (1 - smoothstep(seconds, hoistDone - 0.1, hoistDone + 0.06))
    const lift = smoothstep(seconds, arrive + 0.12, hoistDone)
    const march = smoothstep(seconds, hoistDone, clearDone)

    // Hand off the carried corpse to carriedBody once the relief pitcher begins walking in!
    const reliefWalking = Boolean(queuedLook || walkInActive) && seconds >= reliefStart
    if (reliefWalking && queuedLook) {
      const next = queuedLook
      queuedLook = null
      pendingRelief = false
      applyLookNow(next)
      walkInActive = !reduced
      walkInProgress = 0
    }

    // Distance-locked carrier stride phase -> zero sliding feet!
    const travelDist = seconds < arrive ? jogDist * jogIn : jogDist * march
    const stride = reduced ? 0 : Math.sin(travelDist * 3.1)
    const moving = !reduced && (seconds < arrive || (seconds >= hoistDone && seconds < clearDone)) ? 1 : 0
    const marchBob = moving * Math.abs(stride) * 0.04

    carryPos.lerpVectors(carryOrigin, carryExit, march)
    const carriedYaw = lerp(Math.atan2(downDir.x, downDir.z), carryYaw, smoothstep(seconds, arrive, hoistDone))
    const bodyCleared = seconds >= clearDone

    if (reliefWalking) {
      walkInProgress = reduced ? 1 : clamp((seconds - reliefStart) / (reliefEnd - reliefStart), 0, 1)
      poseWalkIn(walkInProgress, 0)
      if (walkInProgress >= 1) walkInActive = false
      carriedBody.root.visible = !bodyCleared
      if (!bodyCleared) {
        carriedBody.root.position.set(carryPos.x, lift * 0.88 + marchBob * lift, carryPos.z)
        carriedBody.root.rotation.set(0, carriedYaw, 0)
        poseCarriedRig(carriedBody)
        carriedBody.shadow.position.set(0, 0.02 - carriedBody.root.position.y, 0.92)
        carriedBody.shadow.scale.set(1.5, 2.0, 1)
      }
    } else {
      carriedBody.root.visible = false
      root.visible = !bodyCleared
      if (!bodyCleared) {
        root.position.set(carryPos.x, lift * 0.88 + marchBob * lift, carryPos.z)
        root.rotation.set(0, carriedYaw, 0)
        poseSprawl(1, 0, 0)
        shadow.position.set(0, 0.02 - root.position.y, 0.92)
        shadow.scale.set(1.5, 2.0, 1)
      }
    }

    if (bodyCleared) {
      carriers[0].root.visible = carriers[1].root.visible = false
      return
    }

    for (let i = 0; i < 2; i++) {
      const c = carriers[i]
      c.root.visible = true
      const slotOffset = i === 0 ? 2.28 : -0.58
      const sideBias = i === 0 ? 0.38 : -0.38
      const targetX = carryPos.x + fx * slotOffset - fz * sideBias * (1 - lift)
      const targetZ = carryPos.z + fz * slotOffset + fx * sideBias * (1 - lift)
      const entryX = carryExit.x + (i === 0 ? -0.6 : 0.6)
      const entryZ = carryExit.z + (i === 0 ? -0.8 : 0.8)
      const cx = seconds < arrive ? lerp(entryX, targetX, jogIn) : targetX
      const cz = seconds < arrive ? lerp(entryZ, targetZ, jogIn) : targetZ

      c.root.position.set(cx, 0, cz)
      c.root.rotation.y =
        seconds < arrive
          ? Math.atan2(targetX - entryX, targetZ - entryZ)
          : carryYaw
      const legSwing = moving * stride * 0.58
      c.body.position.set(0, -kneel * 0.1 + marchBob, 0)
      c.body.rotation.set(0.1 + kneel * 0.42 + lift * 0.06, 0, 0)
      c.head.rotation.set(kneel * 0.2, 0, 0)
      c.leftLeg.rotation.set(legSwing - kneel * 0.34, 0, -kneel * 0.3)
      c.rightLeg.rotation.set(-legSwing - kneel * 0.34, 0, kneel * 0.3)
      const holdAngle = i === 0 ? 0.58 * lift + kneel * 0.82 : -1.05 * lift - kneel * 0.72
      c.leftArm.rotation.set(holdAngle - (1 - lift) * legSwing * 0.5, 0, -0.14)
      c.rightArm.rotation.set(holdAngle + (1 - lift) * legSwing * 0.5, 0, 0.14)
    }
  }

  const hand: PitcherActor['hand'] = (out) => {
    root.updateMatrixWorld(true)
    rightHand.localToWorld(out.set(0, -0.3, 0.12))
  }

  return { root, setLook, setStakesRage, onHit, reset, update, hand, aftermath }
}
