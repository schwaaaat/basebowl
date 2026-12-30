import * as T from 'three'
import { BASES, FENCE, PIN_HEIGHT, center, rack } from '../src/contracts'
import { allBleacherSeats, BLEACHER_TIERS, SEATS_PER_TIER } from '../src/bleachers'
import { timingColors, timingStops, type ArtRegistry, type ParkTextures } from './textures'
import { buildNightStadiumExtras, createPatternedOutfieldGeometry, type FloodlightRig } from './nightStadium'
import type { PitchPreview } from '../src/contracts'
import { sampleLaneCurve } from '../src/swipe'

/**
 * Hand-crafted USBC bowling pin silhouette centered at y = 0 (-PIN_HEIGHT/2 .. +PIN_HEIGHT/2)
 * so contract pin.pos (resting at y = PIN_HEIGHT/2) places the base flush on y = 0.
 */
export function createPinGeometry(reg: ArtRegistry, radialSegments: number): T.BufferGeometry {
  const h = PIN_HEIGHT
  const half = h * 0.5
  const profile: [number, number][] = [
    [0.0, 0.0],
    [0.095, 0.0],
    [0.108, 0.03],
    [0.158, 0.13],
    [0.202, 0.24],
    [0.214, 0.33],
    [0.194, 0.44],
    [0.146, 0.55],
    [0.094, 0.64],
    [0.074, 0.70],
    [0.075, 0.76],
    [0.088, 0.81],
    [0.112, 0.87],
    [0.114, 0.92],
    [0.094, 0.965],
    [0.052, 0.99],
    [0.0, 1.0],
  ]

  const pts = profile.map(([r, t]) => new T.Vector2(r, t * h - half))
  const geo = new T.LatheGeometry(pts, radialSegments)

  // Remap V linearly to physical height 0..1 so crimson neck bands stay exact across any LOD
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    uv.setY(i, (pos.getY(i) + half) / h)
  }
  uv.needsUpdate = true
  geo.computeVertexNormals()
  return reg.geo(geo)
}

/** Regulation pentagon home plate pointing toward +Z (catcher), flat edge facing -Z (pitcher). */
export function createHomePlateGeometry(reg: ArtRegistry): T.BufferGeometry {
  const s = new T.Shape()
  const w = 0.38
  s.moveTo(-w, -0.34)
  s.lineTo(w, -0.34)
  s.lineTo(w, 0.04)
  s.lineTo(0, 0.38)
  s.lineTo(-w, 0.04)
  s.closePath()
  const geo = new T.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false })
  geo.rotateX(Math.PI / 2)
  geo.translate(0, 0.022, 0)
  return reg.geo(geo)
}

/** Lathe-turned ash wood bat with grip knob, slim handle, and heavy barrel along +Y. */
export function createBatGeometry(reg: ArtRegistry, low: boolean): T.BufferGeometry {
  const profile: [number, number][] = [
    [0.0, 0.0],
    [0.045, 0.0],
    [0.045, 0.035],
    [0.024, 0.055],
    [0.025, 0.36],
    [0.042, 0.62],
    [0.068, 0.92],
    [0.072, 1.18],
    [0.064, 1.26],
    [0.0, 1.28],
  ]
  const pts = profile.map(([r, y]) => new T.Vector2(r, y))
  const geo = new T.LatheGeometry(pts, low ? 8 : 14)
  geo.computeVertexNormals()
  return reg.geo(geo)
}

/** Annular ring-sector prism for curved stadium seating tiers strictly between rInner and rOuter. */
function createArcTierGeometry(
  reg: ArtRegistry,
  rInner: number,
  rOuter: number,
  height: number,
  arcHalfAngle: number,
  segments: number,
): T.BufferGeometry {
  // Shape in XY where +Y maps to world -Z after rotateX(-PI/2)
  const start = Math.PI * 0.5 - arcHalfAngle
  const end = Math.PI * 0.5 + arcHalfAngle
  const shape = new T.Shape()
  shape.absarc(0, 0, rOuter, start, end, false)
  shape.absarc(0, 0, rInner, end, start, true)
  shape.closePath()

  const geo = new T.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: segments,
  })
  // Extrude is along +Z; rotateX(-PI/2) maps +Y -> -Z (outfield) and +Z -> +Y (up)!
  geo.rotateX(-Math.PI / 2)
  return reg.geo(geo)
}

/** Hollow rectangular border frame in XZ plane for active pin-deck perimeter highlight (1 draw call). */
export function createRectFrameGeometry(
  reg: ArtRegistry,
  outerW: number,
  outerD: number,
  thickness: number,
): T.BufferGeometry {
  const hw = outerW * 0.5
  const hd = outerD * 0.5
  const shape = new T.Shape()
  shape.moveTo(-hw, -hd)
  shape.lineTo(hw, -hd)
  shape.lineTo(hw, hd)
  shape.lineTo(-hw, hd)
  shape.closePath()

  const hole = new T.Path()
  hole.moveTo(-hw + thickness, -hd + thickness)
  hole.lineTo(-hw + thickness, hd - thickness)
  hole.lineTo(hw - thickness, hd - thickness)
  hole.lineTo(hw - thickness, -hd + thickness)
  hole.closePath()
  shape.holes.push(hole)

  const geo = new T.ShapeGeometry(shape)
  geo.rotateX(-Math.PI / 2)
  return reg.geo(geo)
}

/** Deadpan fallen baseball cap placed on the dirt when a hit-by-pitch kills the batter. */
export function createFallenCap(reg: ArtRegistry, low: boolean): T.Group {
  const group = new T.Group()
  const crownMat = reg.mat(
    low
      ? new T.MeshLambertMaterial({ color: 0x1d4e89 })
      : new T.MeshStandardMaterial({ color: 0x1d4e89, roughness: 0.72, metalness: 0.05 }),
  )
  const brimMat = reg.mat(
    low
      ? new T.MeshLambertMaterial({ color: 0x102e54 })
      : new T.MeshStandardMaterial({ color: 0x102e54, roughness: 0.68, metalness: 0.06 }),
  )
  const badgeMat = reg.mat(new T.MeshBasicMaterial({ color: 0xf4c842 }))

  const crown = new T.Mesh(
    reg.geo(new T.SphereGeometry(0.21, low ? 10 : 14, low ? 8 : 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    crownMat,
  )
  crown.scale.set(1.0, 0.78, 1.08)
  crown.position.y = 0.01
  group.add(crown)

  const brim = new T.Mesh(
    reg.geo(new T.CylinderGeometry(0.19, 0.2, 0.024, low ? 10 : 14, 1, false, -0.9, 1.8)),
    brimMat,
  )
  brim.position.set(0, 0.02, 0.14)
  brim.rotation.x = 0.08
  group.add(brim)

  const button = new T.Mesh(reg.geo(new T.SphereGeometry(0.025, 6, 6)), badgeMat)
  button.position.set(0, 0.175, 0)
  group.add(button)

  return group
}

export type HumanoidRig = {
  root: T.Group
  body: T.Group
  leftLeg: T.Mesh
  rightLeg: T.Mesh
  leftArm: T.Group
  rightArm: T.Group
  hat: T.Mesh
  head: T.Group
  shadow: T.Mesh
  marker?: T.Group
  ring?: T.Mesh
}

export type UniformPalette = {
  role?: "batter" | "fielder" | "pitcher" | "umpire"
  jersey: number
  pants: number
  accent: number
  cap: number
  skin: number
  ringColor?: number
  overheadMarker?: boolean
}

// Bake the local pieces of one rigid part into a single indexed, vertex-tinted draw.
class Parts {
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private index: number[] = []
  private transform = new T.Object3D()
  private normal = new T.Matrix3()
  private vec = new T.Vector3()
  private tint = new T.Color()
  private cube = new T.BoxGeometry()
  private oval = new T.SphereGeometry(.5, 10, 7)

  add(color: number, x: number, y: number, z: number, w: number, h: number, d: number,
      rx = 0, ry = 0, rz = 0, shape: T.BufferGeometry = this.cube) {
    const m = this.transform
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.set(rx, ry, rz, 'YXZ')
    m.updateMatrix()
    this.normal.getNormalMatrix(m.matrix)
    const c = this.tint.setHex(color)
    const offset = this.positions.length / 3
    const {position, normal} = shape.attributes
    for (let i = 0; i < position.count; i++) {
      const v = this.vec.fromBufferAttribute(position, i).applyMatrix4(m.matrix)
      this.positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(this.normal)
      this.normals.push(v.x, v.y, v.z)
      this.colors.push(c.r, c.g, c.b)
    }
    const indices = shape.index
    for (let i = 0; i < (indices?.count ?? position.count); i++) this.index.push(offset + (indices?.getX(i) ?? i))
  }

  round(color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    this.add(color, x, y, z, w, h, d, 0, 0, 0, this.oval)
  }

  bake(reg: ArtRegistry) {
    const g = reg.geo(new T.BufferGeometry())
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.index)
    this.positions.length = this.normals.length = this.colors.length = this.index.length = 0
    return g
  }
}

export function createSouvenirGeometry(reg:ArtRegistry) {
  const parts = new Parts()
  parts.add(0xde2f37,0,0,0,1,.87,1,0,0,0,new T.SphereGeometry(.26,10,6,0,Math.PI*2,0,Math.PI/2))
  parts.round(0xffcb40,0,.022,.221,.451,.047,.326)
  parts.round(0xfff2ba,0,.228,0,.067,.04,.067)
  return parts.bake(reg)
}

/** Articulated stylized baseball/bowling athlete rig with feet planted cleanly at y = 0. */
export function createHumanoidRig(
  reg: ArtRegistry,
  textures: ParkTextures,
  palette: UniformPalette,
  low: boolean,
): HumanoidRig {
  const root = new T.Group()
  const body = new T.Group()
  root.add(body)

  const {jersey, pants, cap, accent, skin, role} = palette
  const ump = role === 'umpire'
  const shell = role === 'batter'
  const piping = role === 'fielder' || role === 'pitcher' || ump ? 0xffefd2 : accent
  const navy = 0x0d1828
  const parts = new Parts()
  const fabric = reg.mat(low ? new T.MeshLambertMaterial({vertexColors:true})
    : new T.MeshStandardMaterial({vertexColors:true, roughness:.63}))
  const piece = (parent: T.Group) => {
    const mesh = new T.Mesh(parts.bake(reg), fabric)
    mesh.castShadow = !low
    parent.add(mesh)
    return mesh
  }
  const leg = (side: number) => {
    parts.add(pants, 0,-.17,0, .245,.51,.27, 0,0,0,new T.CylinderGeometry(.55,.44,1,9))
    parts.add(cap, 0,-.56,0, .163,.34,.19)
    parts.add(piping, 0,-.51,0, .17,.065,.2)
    parts.add(pants, 0,-.62,.098, .095,.15,.01)
    parts.round(navy, 0,-.75,.054, .235,.155,.38)
    parts.add(accent, 0,-.805,.055, .206,.035,.32)
    for (const toe of [-.055,.16]) parts.add(navy, 0,-.831,toe, .19,.018,.04)
    parts.add(piping, 0,-.707,.149, .14,.022,.056)
    const joint = piece(body)
    joint.position.set(side * .155,.84,0)
    return joint
  }
  const leftLeg = leg(-1), rightLeg = leg(1)
  const shirt = new T.CylinderGeometry(.36,.263,.71,12)
  parts.add(jersey,0,1.2,0, 1,1,.62, 0,0,0,shirt)
  parts.round(jersey,0,1.514,0, .76,.23,.438)
  parts.add(navy,0,.88,0, .56,.084,.35)
  parts.add(0xeeb357,0,.88,.18, .1,.064,.023)
  parts.round(piping,0,1.595,0, .385,.078,.326)
  parts.add(piping,0,1.27,.204, .028,.51,.026)
  parts.add(accent,.143,1.39,.195, .17,.086,.037)
  // Block numerals, stitched across the back.
  const digit = ump ? 1 : role === 'fielder' ? 4 : role === 'pitcher' ? 7 : 8
  const mask = digit === 1 ? 6 : digit === 4 ? 102 : digit === 7 ? 7 : 127
  for (let i = 0; i < 7; i++) {
    if (!(mask & (1 << i))) continue
    const flat = i % 3 === 0
    const y = i === 0 ? .16 : i === 3 ? -.16 : i === 6 ? 0 : i === 1 || i === 5 ? .08 : -.08
    parts.add(piping, flat ? 0 : i < 3 ? -.085 : .085,1.275+y,-.194-y*.083,
      flat ? .206 : .048,flat ? .045 : .174,.036,-.083)
  }
  piece(body)

  const arm = (side: number) => {
    const joint = new T.Group()
    joint.position.set(side * .385,1.5,0)
    body.add(joint)
    parts.round(jersey,0,-.07,0, .25,.365,.3)
    parts.add(accent,0,-.195,0, .218,.067,.238)
    parts.add(ump ? navy : skin,0,-.36,.023, .152,.34,.162,-.135)
    parts.add(cap,0,-.485,.041, .171,.088,.18)
    if (side < 0 && (role === 'fielder' || role === 'pitcher' || ump)) {
      parts.round(0x743715,0,-.596,.073,.335,.356,.22)
      parts.round(0x411f16,0,-.59,.158,.232,.24,.092)
      for (let i = -2; i <= 2; i++) parts.add(0xdb9247,i*.056,-.672,.18,.022,.132,.035,0,0,i*.18)
    } else {
      parts.round(ump ? skin : piping,0,-.575,.057,.211,.21,.214)
      parts.round(ump ? skin : cap,-side*.084,-.55,.132,.072,.15,.08)
    }
    piece(joint)
    return joint
  }
  const leftArm = arm(-1), rightArm = arm(1)
  const head = new T.Group()
  head.position.set(0,1.79,0)
  body.add(head)
  parts.round(skin,0,0,0,.463,.505,.457)
  parts.round(navy,0,-.029,.179,.434,.104,.151)
  parts.add(0x5497aa,-.084,-.019,.249,.079,.018,.012)
  parts.add(navy,0,-.134,.189,.108,.019,.022)
  if (ump) {
    for (const y of [-.163,-.084,.038]) parts.add(0xa6b6bc,0,y,.274,.428,.021,.03)
    for (const x of [-.18,0,.18]) parts.add(navy,x,-.059,.28,.028,.27,.034)
    parts.add(navy,0,-.192,.225,.302,.068,.122)
  }
  piece(head)
  parts.add(cap,0,.04,0,1,1,1,0,0,0,new T.SphereGeometry(.256,14,8,0,Math.PI*2,0,Math.PI*.56))
  parts.round(cap,0,.055,.218,.403,.061,.332)
  parts.add(0xffdb7c,0,.14,.235,.071,.089,.031)
  parts.round(accent,0,.294,0,.064,.038,.064)
  if (shell) {
    parts.round(cap,-.214,-.04,0,.117,.32,.296)
    parts.round(navy,-.267,-.063,0,.025,.083,.085)
  }
  const hat = piece(head)
  if (shell && !low) hat.material = reg.mat(new T.MeshStandardMaterial({vertexColors:true, roughness:.19}))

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

  let ring: T.Mesh | undefined
  if (palette.ringColor !== undefined) {
    ring = new T.Mesh(
      reg.geo(new T.RingGeometry(0.62, 0.9, low ? 16 : 24)),
      reg.mat(
        new T.MeshBasicMaterial({
          color: palette.ringColor,
          transparent: true,
          opacity: 0.94,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      ),
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.026
    root.add(ring)
  }

  let marker: T.Group | undefined
  if (palette.overheadMarker) {
    // High-contrast broadcast chevron floating above runner for continuous phone-size tracking
    marker = new T.Group()
    marker.position.y = 2.95
    const diamond = new T.Mesh(
      reg.geo(new T.OctahedronGeometry(0.42, 0)),
      reg.mat(new T.MeshBasicMaterial({ color: palette.ringColor ?? 0x35e8ff })),
    )
    diamond.scale.set(0.88, 1.4, 0.88)
    marker.add(diamond)
    const rim = new T.Mesh(
      reg.geo(new T.RingGeometry(0.48, 0.64, 16)),
      reg.mat(new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide })),
    )
    rim.rotation.x = Math.PI / 2
    marker.add(rim)
    root.add(marker)
  }

  return { root, body, leftLeg, rightLeg, leftArm, rightArm, head, hat, shadow, marker, ring }
}

/** Physical z is the common timing scale, including deliveries at nonstandard speeds. */
export function createLaneHud(scene:T.Scene, reg:ArtRegistry, textures:ParkTextures) {
  const hud = new T.Group()
  hud.visible = false
  hud.name = 'Maple timing'
  scene.add(hud)
  const plane = reg.geo(new T.PlaneGeometry(1,1)).rotateX(-Math.PI/2)
  const ink = (opacity:number) => reg.mat(new T.MeshBasicMaterial({transparent:true,opacity,depthWrite:false}))
  const overlay = (opacity:number) => {
    const mesh = new T.Mesh(plane,ink(opacity))
    hud.add(mesh)
    return mesh
  }
  const bands = overlay(1)
  bands.material.map = textures.timing ?? null
  bands.visible = !!textures.timing
  bands.position.set(0,.037,-.15)
  bands.scale.set(2.4,1,4.1)
  bands.renderOrder = 3
  const hot = overlay(.85)
  hot.renderOrder = 2
  const leadingEdge = overlay(.95)
  leadingEdge.renderOrder = 4
  leadingEdge.scale.set(1.03,1,.053)
  // Repeat the current target at the tip. The page HUD can crop the last
  // strip and a leaning batter can obscure one edge of the physical plate.
  const readout = new T.Mesh(reg.geo(new T.PlaneGeometry(1,1)).rotateX(-Math.PI/2),ink(1))
  readout.material.map = textures.timing ?? null
  readout.renderOrder = 6
  hud.add(readout)
  let displayed = -1
  const chevron = new T.Shape()
  chevron.moveTo(0,-.35)
  chevron.lineTo(-.145,.12)
  chevron.lineTo(-.145,.34)
  chevron.lineTo(0,.067)
  chevron.lineTo(.145,.34)
  chevron.lineTo(.145,.12)
  chevron.closePath()
  const chevronGeo = reg.geo(new T.ShapeGeometry(chevron)).rotateX(-Math.PI/2)
  const outline = new T.InstancedMesh(chevronGeo,reg.mat(new T.MeshBasicMaterial({color:0x422108,transparent:true,depthWrite:false})),7)
  hud.add(outline)
  const arrows = new T.InstancedMesh(chevronGeo,reg.mat(new T.MeshBasicMaterial({transparent:true,depthWrite:false})),7)
  const bloom = new T.InstancedMesh(plane,ink(.7),7)
  bloom.material.alphaMap = textures.falloff
  bloom.material.blending = T.AdditiveBlending
  hud.add(arrows,bloom)
  const pose = new T.Object3D()
  const tint = new T.Color()
  for(let i=0;i<7;i++) {
    const d = i-3
    pose.position.set(d*.322,.015,-3.96-Math.abs(d)*.685)
    pose.scale.setScalar(1)
    pose.updateMatrix()
    arrows.setMatrixAt(i,pose.matrix)
    pose.position.y = .012
    pose.scale.set(1.16,1,1.22)
    pose.updateMatrix()
    outline.setMatrixAt(i,pose.matrix)
    pose.position.y = .018
    pose.scale.set(.85,1,1.68)
    pose.updateMatrix()
    bloom.setMatrixAt(i,pose.matrix)
  }

  // Aim starts just beyond the target bands. A bright spine remains visible
  // over both the terracotta and the luminous maple boards.
  const fan = new T.Group()
  hud.add(fan)
  const cone = new T.Shape()
  cone.moveTo(-.21,2.19)
  cone.lineTo(.21,2.19)
  cone.lineTo(1.46,9)
  cone.lineTo(0,9.85)
  cone.lineTo(-1.46,9)
  cone.closePath()
  const wedge = new T.Mesh(reg.geo(new T.ShapeGeometry(cone)).rotateX(-Math.PI/2),ink(.31))
  const spine = new T.Mesh(plane,ink(.91))
  spine.position.set(0,.003,-5.62)
  spine.scale.set(.093,1,6.84)
  const pointer = new T.Mesh(chevronGeo,ink(.98))
  pointer.scale.set(5.3,1,2.32)
  pointer.rotation.y = Math.PI
  pointer.position.set(0,.005,-9.19)
  fan.add(wedge,spine,pointer)
  fan.position.y = .046
  fan.renderOrder = 0

  const update = (z:number, live:boolean, locked:boolean) => {
    hud.visible = live
    if (!live) return
    const crossing = z>=timingStops[0] && z<=timingStops[5]
    let strip = 0
    while(strip<4 && z>timingStops[strip+1]) strip++
    const start = timingStops[strip], end = timingStops[strip+1]
    hot.visible = leadingEdge.visible = crossing
    hot.position.set(0,.034,(start+end)/2)
    hot.scale.set(2.39,1,end-start)
    hot.material.color.setHex(timingColors[strip])
    leadingEdge.position.set(0,.04,z)
    fan.visible = z>=-5.05 && z<=1.9
    fan.rotation.y = -clampAngle(z)
    // Shorten the throw at wide angles so the live tag stays inside the
    // portrait camera without changing the projected direction.
    const range = Math.min(1,.41/Math.max(.01,Math.abs(Math.sin(fan.rotation.y))))
    fan.scale.z = range
    readout.visible = fan.visible && !!textures.timing
    if (readout.visible) {
      readout.position.set(-Math.sin(fan.rotation.y)*7.1*range,.062,-Math.cos(fan.rotation.y)*7.1*range)
      if (displayed!==strip) {
        displayed = strip
        const mid = (start+end)/2, radius = strip%2 ? .203 : .313
        const uv = readout.geometry.attributes.uv
        for (let i=0;i<4;i++) uv.setXY(i,(.851+(i%2 ? .334 : -.334)+1.2)/2.4,
          1-(mid+(i<2 ? -radius : radius)+2.2)/4.1)
        uv.needsUpdate = true
        readout.scale.set(strip%2 ? 1.75 : 1.31,1,1.32)
      }
    }
    wedge.material.color.copy(hot.material.color)
    spine.material.color.copy(hot.material.color)
    pointer.material.color.copy(hot.material.color)
    const near = T.MathUtils.smoothstep(z,-7.5,-5.1)*(1-T.MathUtils.smoothstep(z,-5,-3))
    const flash = 1-T.MathUtils.smoothstep(Math.abs(z+5.05),.15,.48)
    for(let i=0;i<7;i++) {
      const wave = Math.max(0,1-Math.abs(z+3.96+Math.abs(i-3)*.685))
      tint.setHex(locked ? 0xffdb54 : 0x673015)
      tint.lerp(gold,Math.max(near*.81,wave))
      tint.lerp(white,flash)
      arrows.setColorAt(i,tint)
      bloom.setColorAt(i,tint)
    }
    bloom.material.opacity = .08+.23*near
    arrows.instanceColor!.needsUpdate = bloom.instanceColor!.needsUpdate = true
  }
  const gold = new T.Color(0xffb100), white = new T.Color(0xfffdea)
  // One base direction per 18/180 of the 14 metre pitch, gaps at half steps.
  function clampAngle(z:number) {
    return Math.PI/4 * T.MathUtils.clamp(z/1.4,-1.25,1.25)
  }

  const guide = new T.Group()
  guide.name = 'Swipe preview'
  guide.visible = false
  scene.add(guide)
  const count = 32
  const dotGeo = reg.geo(new T.CircleGeometry(1,16)).rotateX(-Math.PI/2)
  const dots = new T.InstancedMesh(dotGeo,ink(.98),count+1)
  const segments = new T.InstancedMesh(plane,ink(.55),count)
  const target = new T.Mesh(reg.geo(new T.RingGeometry(.34,.43,32)).rotateX(-Math.PI/2),ink(.98))
  dots.frustumCulled = segments.frustumCulled = false
  guide.add(dots,segments,target)
  // sampleLaneCurve is linear in aim and spin. Sample its two basis curves
  // once per weight so pointer movement never constructs arrays of points.
  const straight = sampleLaneCurve({aimX:1,spin:0,weight:12,speed:1},count)
  const bends = {
    8:sampleLaneCurve({aimX:0,spin:1,weight:8,speed:1},count),
    12:sampleLaneCurve({aimX:0,spin:1,weight:12,speed:1},count),
    16:sampleLaneCurve({aimX:0,spin:1,weight:16,speed:1},count),
  }
  const preview = (p:PitchPreview|null) => {
    guide.visible = !!p?.active
    if (!p?.active) return
    hud.visible = false
    const bend = bends[p.weight]
    let x0 = 0,z0 = straight[0].z
    for(let i=0;i<=count;i++) {
      const x = straight[i].x*p.aimX+bend[i].x*p.spin
      const z = straight[i].z
      pose.position.set(x,.054,z)
      pose.rotation.set(0,0,0)
      pose.scale.setScalar(i%4===0 ? .126 : .081)
      pose.updateMatrix()
      dots.setMatrixAt(i,pose.matrix)
      if (i>0) {
        pose.position.set((x+x0)*.5,.048,(z+z0)*.5)
        pose.rotation.y = Math.atan2(x-x0,z-z0)
        pose.scale.set(.061,1,Math.hypot(x-x0,z-z0))
        pose.updateMatrix()
        segments.setMatrixAt(i-1,pose.matrix)
      }
      x0 = x
      z0 = z
    }
    target.position.set(x0,.052,z0)
    target.material.color.setHex(x0<=-.46 ? 0xff163d : 0x00eaff)
    dots.material.color.copy(target.material.color)
    segments.material.color.copy(target.material.color)
    dots.instanceMatrix.needsUpdate = segments.instanceMatrix.needsUpdate = true
  }
  return { update, preview, guide, hud }
}

export type StadiumHandles = {
  deckLights: T.InstancedMesh
  caps: T.InstancedMesh
  pennants: T.Mesh[]
  scoreboardLampMesh: T.InstancedMesh
  sbFace: T.Mesh
  gutterGlowLeft: T.MeshBasicMaterial
  gutterGlowRight: T.MeshBasicMaterial
  lights: FloodlightRig
  setDeadFans: (seats: ReadonlySet<number> | readonly number[]) => void
  hitFan: (seat:number,tick:number) => void
  updateCrowd: (energy: number, tick: number, tension?: number) => void
}

/**
 * Constructs the entire Dead Ball League ballpark using instancing and clean annular geometry:
 * mowed emerald outfield, warm clay diamond, maple bowling center lane + 3 angled pin decks,
 * recessed foul gutters, 37m outfield wall & foul poles, tiered grandstands, floodlight towers, and scoreboard.
 */
export function buildStadium(
  scene: T.Scene,
  reg: ArtRegistry,
  textures: ParkTextures,
  low: boolean,
): StadiumHandles {
  const matStandard = (opts: T.MeshStandardMaterialParameters) => {
    const cleanOpts: T.MeshStandardMaterialParameters = { ...opts }
    if (cleanOpts.map === undefined) delete cleanOpts.map
    if (low) {
      const lambertOpts: T.MeshLambertMaterialParameters = { color: cleanOpts.color }
      if (cleanOpts.map) lambertOpts.map = cleanOpts.map
      if (cleanOpts.side !== undefined) lambertOpts.side = cleanOpts.side
      if (cleanOpts.vertexColors !== undefined) lambertOpts.vertexColors = cleanOpts.vertexColors
      return reg.mat(new T.MeshLambertMaterial(lambertOpts))
    }
    return reg.mat(new T.MeshStandardMaterial(cleanOpts))
  }

  const dummy = new T.Object3D()

  // Cool inky night ballpark atmosphere + HDR night floodlight reflection environment
  scene.background = new T.Color(0x050e1c)
  if (textures.sky) {
    scene.environment = textures.sky
    scene.environmentIntensity = 0.74
  }
  if (textures.sunset) {
    const dome = new T.Mesh(
      reg.geo(new T.SphereGeometry(126, low ? 18 : 32, low ? 12 : 20)),
      reg.mat(
        new T.MeshBasicMaterial({
          map: textures.sunset,
          side: T.BackSide,
          depthWrite: false,
          fog: false,
        }),
      ),
    )
    scene.add(dome)
  }
  scene.fog = new T.Fog(0x081626, 36, 118)

  // ShapeGeometry UVs are metres, while circle/plane UVs default to [0,1].
  const fieldUV = (mesh: T.Mesh) => {
    mesh.updateMatrix()
    const {position, uv} = mesh.geometry.attributes
    const v = new T.Vector3()
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position,i).applyMatrix4(mesh.matrix)
      uv.setXY(i, v.x, -v.z)
    }
  }
  // 2. Outfield Rich Patterned Emerald/Forest Turf with High-Angle Sunburst & Night Floodlight Pool (y = -0.025)
  const grassMat = matStandard({
    color: textures.turf ? 0xffffff : 0x165e3b,
    map: textures.turf,
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.0,
  })
  const outfield = new T.Mesh(createPatternedOutfieldGeometry(reg, low), grassMat)
  outfield.position.set(0, -0.025, 0)
  if (!low) outfield.receiveShadow = true
  scene.add(outfield)

  // 3. Warning Track Clay Band just inside the 37m fence (y = -0.012)
  const clayMat = matStandard({
    color: textures.clay ? 0xffffff : 0x9e5232,
    map: textures.clay,
    roughness: 0.93,
    metalness: 0.0,
  })
  const warnTrack = new T.Mesh(
    reg.geo(new T.RingGeometry(33.2, FENCE + 0.6, low ? 24 : 44, 1, Math.PI * 0.21, Math.PI * 0.58)),
    clayMat,
  )
  warnTrack.rotation.x = -Math.PI / 2
  warnTrack.position.set(0, -0.012, 0)
  if (!low) warnTrack.receiveShadow = true
  fieldUV(warnTrack)
  scene.add(warnTrack)

  // 4. Warm Terracotta Infield Diamond Clay Apron (y = -0.008)
  const infieldShape = new T.Shape()
  infieldShape.absarc(0, 0, 3.8, Math.PI * 0.78, Math.PI * 2.22, false)
  infieldShape.lineTo(16.2, 12.0)
  infieldShape.absarc(0, 12, 16.2, 0, Math.PI, false)
  infieldShape.closePath()
  const infieldGeo = reg.geo(new T.ShapeGeometry(infieldShape, low ? 16 : 32))
  infieldGeo.rotateX(-Math.PI / 2)
  const infieldDirt = new T.Mesh(infieldGeo, clayMat)
  infieldDirt.position.y = -0.008
  if (!low) infieldDirt.receiveShadow = true
  scene.add(infieldDirt)
  const lip = reg.geo(new T.ExtrudeGeometry(infieldShape, {
    depth: .01, bevelSegments: 1, bevelSize: .075, bevelThickness: .022, curveSegments: low ? 16 : 32,
  }))
  lip.rotateX(-Math.PI / 2)
  const edging = new T.Mesh(lip,reg.mat(new T.MeshLambertMaterial({color:0x522a15})))
  edging.position.y = -.044
  scene.add(edging)
  const wear = new T.InstancedMesh(reg.geo(new T.RingGeometry(2.66,2.82,48)).rotateX(-Math.PI/2),
    reg.mat(new T.MeshBasicMaterial({color:0xe8a872,transparent:true,opacity:.24,depthWrite:false})),4)
  for (let i = 0; i < 4; i++) {
    const c = i === 3 ? {x:0,z:0} : center(BASES[i])
    wear.setMatrixAt(i,new T.Matrix4().makeTranslation(c.x,-.005,c.z))
  }
  scene.add(wear)

  // 5. Lush Inner Diamond Grass Square with 45° Diamond-Cut Mowing Contrast (centered at (0, 0, -12), y = -0.002)
  const innerGrassBorder = new T.Mesh(
    reg.geo(new T.PlaneGeometry(13.68, 13.68)),
    matStandard({ color: 0x0b3c25, roughness: 0.94, metalness: 0.0 }),
  )
  innerGrassBorder.rotation.set(-Math.PI / 2, 0, Math.PI / 4)
  innerGrassBorder.position.set(0, -0.004, -12)
  if (!low) innerGrassBorder.receiveShadow = true
  scene.add(innerGrassBorder)

  const innerGeo = reg.geo(new T.PlaneGeometry(13.15, 13.15))
  // Map UVs in diamond-aligned metres (13.15m x 13.15m) so stripes cut crisply at 45° along the basepaths!
  const innerUv = innerGeo.attributes.uv
  for (let i = 0; i < innerUv.count; i++) {
    innerUv.setXY(i, (innerUv.getX(i) - 0.5) * 15.2, (innerUv.getY(i) - 0.5) * 15.2)
  }
  innerUv.needsUpdate = true
  const innerGrass = new T.Mesh(
    innerGeo,
    matStandard({
      color: textures.turf ? 0xf2fff4 : 0x1d7548,
      map: textures.turf,
      roughness: 0.87,
      metalness: 0.0,
    }),
  )
  innerGrass.rotation.set(-Math.PI / 2, 0, Math.PI / 4)
  innerGrass.position.set(0, -0.002, -12)
  if (!low) innerGrass.receiveShadow = true
  scene.add(innerGrass)

  // 6. Center Warm Amber Maple Hardwood Bowling Lane (Pitcher at z=-14.8 through Home Plate z=0, y = 0.004)
  const mapleMat = matStandard({
    color: textures.maple ? 0xffffff : 0xd99244,
    map: textures.maple,
    roughness: textures.oil ? 1 : .24,
    ...(textures.oil && { roughnessMap: textures.oil }),
    metalness: .18,
    envMapIntensity: 1.25,
  })
  const laneTrimMat = matStandard({ color: 0x26150a, roughness: 0.62, metalness: 0.16 })

  const laneLength = 17.6
  const laneWidth = 2.35
  const laneMat = reg.mat(mapleMat.clone())
  laneMat.map = textures.lane ?? null
  const centerLane = new T.Mesh(reg.geo(new T.PlaneGeometry(laneWidth, laneLength)), laneMat)
  centerLane.name = 'Pitch maple'
  centerLane.rotation.x = -Math.PI / 2
  centerLane.position.set(0, 0.004, -6.9)
  if (!low) centerLane.receiveShadow = true
  scene.add(centerLane)

  // Instanced walnut trim rails framing the center bowling lane (1 draw call)
  const trimInst = new T.InstancedMesh(reg.geo(new T.BoxGeometry(0.14, 0.04, laneLength)), laneTrimMat, 2)
  for (let i = 0; i < 2; i++) {
    const sx = i === 0 ? -1 : 1
    dummy.position.set(sx * (laneWidth * 0.5 + 0.07), 0.015, -6.9)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    trimInst.setMatrixAt(i, dummy.matrix)
  }
  trimInst.instanceMatrix.needsUpdate = true
  scene.add(trimInst)

  // 7. Three Hardwood Pin Decks at Bases 1, 2, 3 (instanced across the 3 bases!)
  const deckBorderMat = matStandard({ color: 0x131d28, roughness: 0.55, metalness: 0.22 })
  const whiteMat = reg.mat(new T.MeshLambertMaterial({ color: 0xf9fafc }))

  const deckSurrounds = new T.InstancedMesh(reg.geo(new T.BoxGeometry(4.4, 0.036, 4.7)), deckBorderMat, 3)
  const deckMaples = new T.InstancedMesh(
    reg.geo(new T.PlaneGeometry(3.85, 4.15)).rotateX(-Math.PI / 2),
    mapleMat,
    3,
  )
  deckMaples.name = 'Rack maple'
  const baseBags = new T.InstancedMesh(reg.geo(new T.BoxGeometry(0.72, 0.065, 0.72)), whiteMat, 3)
  if (!low) {
    deckSurrounds.receiveShadow = true
    deckMaples.receiveShadow = true
  }

  for (let bi = 0; bi < BASES.length; bi++) {
    const base = BASES[bi]
    const c = center(base)
    const angleToHome = Math.atan2(c.x, -c.z)
    const cos = Math.cos(-angleToHome)
    const sin = Math.sin(-angleToHome)

    // Local (0, y, -0.35) rotated by -angleToHome
    const dx = -0.35 * sin
    const dz = -0.35 * cos
    // Surround top face sits at y = 0.010; maple deck sits cleanly above at y = 0.013
    dummy.position.set(c.x + dx, -0.008, c.z + dz)
    dummy.rotation.set(0, -angleToHome, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    deckSurrounds.setMatrixAt(bi, dummy.matrix)

    dummy.position.set(c.x + dx, 0.013, c.z + dz)
    dummy.updateMatrix()
    deckMaples.setMatrixAt(bi, dummy.matrix)

    // White baseball bag perched on the home-facing front edge of the deck
    const bx = 1.98 * sin
    const bz = 1.98 * cos
    dummy.position.set(c.x + bx, 0.032, c.z + bz)
    dummy.rotation.set(0, -angleToHome + Math.PI / 4, 0)
    dummy.updateMatrix()
    baseBags.setMatrixAt(bi, dummy.matrix)
  }
  deckSurrounds.instanceMatrix.needsUpdate = true
  deckMaples.instanceMatrix.needsUpdate = true
  baseBags.instanceMatrix.needsUpdate = true
  scene.add(deckSurrounds, deckMaples, baseBags)

  // All 30 pin-spot markers in ONE InstancedMesh (1 draw call!)
  const spotGeo = reg.geo(new T.CircleGeometry(0.11, low ? 8 : 12))
  spotGeo.rotateX(-Math.PI / 2)
  const spotInst = new T.InstancedMesh(spotGeo, reg.mat(new T.MeshBasicMaterial({ color: 0x26170b })), 30)
  const allPins = BASES.flatMap(rack)
  for (let i = 0; i < allPins.length; i++) {
    dummy.position.set(allPins[i].pos.x, 0.016, allPins[i].pos.z)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    spotInst.setMatrixAt(i, dummy.matrix)
  }
  spotInst.instanceMatrix.needsUpdate = true
  scene.add(spotInst)

  // 8. Chalk Foul Lines, Batter's Boxes & Pitcher's Rubber (instanced into ONE draw call!)
  const chalkMat = reg.mat(new T.MeshBasicMaterial({ color: 0xf7f7f2 }))
  const unitPlane = reg.geo(new T.PlaneGeometry(1, 1))
  unitPlane.rotateX(-Math.PI / 2)
  // 2 foul lines + 8 batter box bars + 1 pitcher rubber = 11 chalk quads -> 1 draw call
  const chalkInst = new T.InstancedMesh(unitPlane, chalkMat, 11)
  let ci = 0
  const foulLen = FENCE - 0.3
  for (const side of [-1, 1] as const) {
    const dirX = side * Math.SQRT1_2
    const dirZ = -Math.SQRT1_2
    const yaw = side === 1 ? -Math.PI / 4 : Math.PI / 4
    dummy.position.set(dirX * foulLen * 0.5, 0.011, dirZ * foulLen * 0.5)
    dummy.rotation.set(0, yaw, 0)
    dummy.scale.set(0.18, 1, foulLen)
    dummy.updateMatrix()
    chalkInst.setMatrixAt(ci++, dummy.matrix)
  }
  for (const cx of [-1.22, 1.22]) {
    const w = 1.12
    const l = 2.02
    const t = 0.07
    const bars: [number, number, number, number][] = [
      [cx, -l * 0.5, w, t],
      [cx, l * 0.5, w, t],
      [cx - w * 0.5, 0, t, l],
      [cx + w * 0.5, 0, t, l],
    ]
    for (const [bx, bz, sw, sl] of bars) {
      dummy.position.set(bx, 0.012, bz)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(sw, 1, sl)
      dummy.updateMatrix()
      chalkInst.setMatrixAt(ci++, dummy.matrix)
    }
  }
  // Pitcher's rubber at z = -14.85
  dummy.position.set(0, 0.014, -14.85)
  dummy.rotation.set(0, 0, 0)
  dummy.scale.set(0.88, 1, 0.22)
  dummy.updateMatrix()
  chalkInst.setMatrixAt(ci++, dummy.matrix)
  chalkInst.instanceMatrix.needsUpdate = true
  scene.add(chalkInst)

  // Physical Recessed Bowling Foul Gutters (starting at 3.2m down each foul line so home plate stays wide open!)
  const gutterBedMat = matStandard({ color: 0x161b22, roughness: 0.78, metalness: 0.25 })
  const gutterRailMat = matStandard({ color: 0x627082, roughness: .19, metalness: .8 })
  const gutterGlowLeft = reg.mat(
    new T.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.0, depthWrite: false }),
  )
  const gutterGlowRight = reg.mat(
    new T.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.0, depthWrite: false }),
  )

  const gStart = 3.2
  const gEnd = FENCE - 0.8
  const gLen = gEnd - gStart
  const gMid = (gStart + gEnd) * 0.5
  const gutterChannels = new T.InstancedMesh(reg.geo(new T.BoxGeometry(0.95, 0.06, gLen)), gutterBedMat, 2)
  const gutterCurbs = new T.InstancedMesh(reg.geo(new T.BoxGeometry(0.18, 0.16, gLen)), gutterRailMat, 4)

  let curbIdx = 0
  for (let si = 0; si < 2; si++) {
    const side = si === 0 ? -1 : 1
    const dirX = side * Math.SQRT1_2
    const dirZ = -Math.SQRT1_2
    const outX = side * Math.SQRT1_2
    const outZ = Math.SQRT1_2
    const yaw = side === 1 ? -Math.PI / 4 : Math.PI / 4
    const gOffset = 2.95
    const gx = dirX * gMid + outX * gOffset
    const gz = dirZ * gMid + outZ * gOffset

    dummy.position.set(gx, -0.01, gz)
    dummy.rotation.set(0, yaw, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    gutterChannels.setMatrixAt(si, dummy.matrix)

    // Inner lip & outer curb
    for (const railOff of [-0.55, 0.55]) {
      const rx = gx + outX * (railOff * side)
      const rz = gz + outZ * (railOff * side)
      dummy.position.set(rx, railOff * side > 0 ? 0.06 : 0.025, rz)
      dummy.rotation.set(0, yaw, 0)
      dummy.scale.set(1, railOff * side > 0 ? 1 : 0.45, 1)
      dummy.updateMatrix()
      gutterCurbs.setMatrixAt(curbIdx++, dummy.matrix)
    }

    const glowStrip = new T.Mesh(
      reg.geo(new T.PlaneGeometry(0.84, gLen)),
      side === -1 ? gutterGlowLeft : gutterGlowRight,
    )
    glowStrip.rotation.set(-Math.PI / 2, 0, yaw)
    glowStrip.position.set(gx, 0.025, gz)
    scene.add(glowStrip)
  }
  gutterChannels.instanceMatrix.needsUpdate = true
  gutterCurbs.instanceMatrix.needsUpdate = true
  scene.add(gutterChannels, gutterCurbs)

  // 9. Home Plate
  const homePlate = new T.Mesh(createHomePlateGeometry(reg), whiteMat)
  homePlate.position.set(0, 0.008, 0)
  scene.add(homePlate)

  // 10. Curved Outfield Homerun Wall at exact FENCE = 37m + Tall Yellow Foul Poles
  const wallArc = Math.PI * 0.56
  const wallStart = Math.PI - wallArc * 0.5
  const wallGeo = reg.geo(
    new T.CylinderGeometry(FENCE, FENCE, 2.85, low ? 24 : 44, 1, true, wallStart, wallArc),
  )
  const wallUV = wallGeo.attributes.uv
  for (let i = 0; i < wallUV.count; i++) wallUV.setX(i, 1-wallUV.getX(i))
  const wall = new T.Mesh(
    wallGeo,
    matStandard({
      color: textures.wall ? 0xffffff : 0x19523b,
      map: textures.wall,
      roughness: 0.72,
      metalness: 0.05,
      side: T.BackSide,
    }),
  )
  wall.position.set(0, 1.425, 0)
  scene.add(wall)

  // Solid bright yellow homerun top-rail torus arc flush on crest of 37m fence
  const railGeo = reg.geo(new T.TorusGeometry(FENCE, 0.14, 6, low ? 24 : 44, wallArc))
  railGeo.rotateX(-Math.PI / 2)
  railGeo.rotateY(Math.PI * 0.5 - wallArc * 0.5)
  const topRail = new T.Mesh(railGeo, reg.mat(new T.MeshLambertMaterial({ color: 0xf7ca36 })))
  topRail.position.set(0, 2.86, 0)
  scene.add(topRail)

  // Tall yellow foul poles + mesh screens at (±26.16, 0, -26.16) (2 instanced draw calls)
  const poleInst = new T.InstancedMesh(
    reg.geo(new T.CylinderGeometry(0.14, 0.18, 12.5, 8)),
    reg.mat(new T.MeshLambertMaterial({ color: 0xffd12e })),
    2,
  )
  const finInst = new T.InstancedMesh(
    reg.geo(new T.PlaneGeometry(1.1, 8.2)),
    reg.mat(new T.MeshBasicMaterial({ color: 0xffd12e, transparent: true, opacity: 0.45, side: T.DoubleSide })),
    2,
  )
  for (let si = 0; si < 2; si++) {
    const side = si === 0 ? -1 : 1
    const px = side * FENCE * Math.SQRT1_2
    const pz = -FENCE * Math.SQRT1_2
    dummy.position.set(px, 6.25, pz)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    poleInst.setMatrixAt(si, dummy.matrix)

    dummy.position.set(px - side * 0.45, 7.6, pz + 0.45)
    dummy.rotation.set(0, side * (Math.PI / 4), 0)
    dummy.updateMatrix()
    finInst.setMatrixAt(si, dummy.matrix)
  }
  poleInst.instanceMatrix.needsUpdate = true
  finInst.instanceMatrix.needsUpdate = true
  scene.add(poleInst, finInst)

  // 11. Curved Stadium Outfield Bleachers (True Annular Ring Sectors strictly behind FENCE = 37m!)
  const concreteMat = matStandard({ color: 0x202e3e, roughness: 0.85, metalness: 0.10 })
  const seatTierMat = matStandard({ color: 0x102234, roughness: 0.78, metalness: 0.08 })
  const roofTrimMat = matStandard({ color: 0xc2b69a, roughness: 0.62, metalness: 0.14 })

  const tierCount = BLEACHER_TIERS
  const bleacherHalfArc = Math.PI * 0.31
  for (let i = 0; i < tierCount; i++) {
    const rInner = 39.2 + i * 2.5
    const rOuter = rInner + 2.5
    const h = 1.9 + i * 1.25
    const tier = new T.Mesh(
      createArcTierGeometry(reg, rInner, rOuter, h, bleacherHalfArc, low ? 16 : 28),
      i % 2 === 0 ? seatTierMat : concreteMat,
    )
    scene.add(tier)
  }

  // Flanking side stands along 1B and 3B foul territory (instanced -> 2 draw calls!)
  const parts = new Parts()
  const painted = reg.mat(new T.MeshLambertMaterial({vertexColors:true}))
  const enamel = low ? painted : reg.mat(new T.MeshStandardMaterial({vertexColors:true,roughness:.30,metalness:.26}))
  const steel = 0x142435, cream = 0xf4dca4, red = 0x9e232d, teal = 0x0d3d45
  const inst = (count: number, mat: T.Material = painted) => {
    const mesh = new T.InstancedMesh(parts.bake(reg),mat,count)
    scene.add(mesh)
    return mesh
  }
  const place = (mesh:T.InstancedMesh, i:number, x:number,y:number,z:number,yaw:number) => {
    dummy.position.set(x,y,z)
    dummy.rotation.set(0,yaw,0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    mesh.setMatrixAt(i,dummy.matrix)
  }

  // Recesses face the foul lines. Keep the near rail outside the gutter.
  parts.add(steel,0,1.22,-1.43, 9,2.44,.24)
  parts.add(0x635749,0,.04,0,9,.14,2.85)
  parts.add(0x102236,0,2.42,-.23,9.45,.24,3.16)
  parts.add(teal,0,2.575,-.23,9.36,.08,3.12)
  parts.add(cream,0,2.414,1.36,9.46,.128,.032)
  parts.add(0xc98344,-.63,.54,-.68,6.52,.12,.57)
  parts.add(0xc98344,-.63,.92,-1,6.52,.34,.09)
  for (const x of [-4.4,-2,0,2,4.4]) {
    parts.add(steel,x,.48,1.78,.1,1,.1)
  }
  parts.add(teal,0,1,1.78,9,.15,.27)
  for (const x of [-4.43,4.43]) parts.add(steel,x,1.22,0,.16,2.44,2.92)
  // Brace the seat back and anchor the bat rack to the concrete floor.
  for (const x of [-3.67,-1.32,1.06,2.38]) {
    parts.add(steel,x,.77,-1.027,.077,.62,.095)
    parts.add(steel,x,.302,-.78,.098,.4,.47)
  }
  for (const x of [2.74,4.09]) parts.add(red,x,.27,-.74,.112,.35,.69)
  parts.add(red,3.42,.49,-.74,1.48,.19,.7)
  const bat = createBatGeometry(reg,true)
  for (let i=0;i<6;i++) parts.add(i%2 ? cream : 0xcb7835,2.88+i*.2,.11,-.64,1,1,1,-.22,0,0,bat)
  for (const side of [-1,1]) {
    for(const y of [.23,1.86,2.19]) parts.add(y===1.86 ? red : cream,side*4.52,y,0,.045,.13,2.85)
    for(let z=-1.2;z<1.36;z+=.39) parts.add(0x344456,side*4.514,1,z,.036,1.35,.043)
  }
  const dugout = inst(2)
  const roofs = new T.InstancedMesh(reg.geo(new T.PlaneGeometry(9.34,3.1)).rotateX(-Math.PI/2),
    reg.mat(new T.MeshLambertMaterial({map:textures.canopy ?? null,color:textures.canopy ? 0xffffff : teal})),2)
  scene.add(roofs)
  dugout.castShadow = dugout.receiveShadow = !low
  parts.add(steel,0,1.5,0,5.5,3,23)
  // Rich dark ribbed night-ballpark terraced stand top with warm brass edge coping (no bright cream slab!)
  parts.add(0x11202e,0,3.08,0,5.72,.18,23.2)
  for (let s = 0; s < 3; s++) {
    parts.add(s % 2 ? 0x162b3b : 0x0d1c29, 0, 3.22 + s * 0.16, 0, 5.2 - s * 1.4, 0.14, 22.6)
  }
  parts.add(0xd9b563,-2.84,3.16,0,.12,.09,23.25)
  parts.add(0xd9b563,2.84,3.16,0,.12,.09,23.25)
  for(let z=-11;z<11;z+=2) {
    parts.add(teal,-2.77,1.35,z,.1,2.67,1.97)
    parts.add(teal,2.77,1.35,z,.1,2.67,1.97)
  }
  const stands = inst(2)
  for (let i = 0; i < 2; i++) {
    const side = i*2-1
    place(dugout,i,side*9.65,0,-1.8,-side*Math.PI*.75)
    const yaw = -side*Math.PI*.75
    place(roofs,i,side*9.65-.23*Math.sin(yaw),2.619,-1.8-.23*Math.cos(yaw),yaw)
    place(stands,i,side*19.7,0,-5.5,-side*Math.PI*.25)
  }
  parts.add(0x194b89,0,0,0,1,.82,1,0,0,0,new T.SphereGeometry(.18,10,6,0,Math.PI*2,0,Math.PI/2))
  parts.round(0x10213d,0,.013,.145,.294,.022,.215)
  parts.round(cream,0,.148,0,.046,.035,.046)
  const caps = inst(9)
  const railYaw = -.75*Math.PI
  for (let i=0;i<9;i++) {
    const x = (i-4)*.64
    place(caps,i,9.65+x*Math.cos(railYaw)+1.78*Math.sin(railYaw),1.075,
      -1.8-x*Math.sin(railYaw)+1.78*Math.cos(railYaw),railYaw)
  }
  caps.count = 0
  caps.frustumCulled = false

  // Retro enamel hoods. The sloping lamp face is below ball centre height.
  parts.add(steel,0,.14,0,4.3,.29,.65)
  parts.add(teal,0,.303,0,4.33,.15,.69)
  parts.add(cream,0,.29,.27,4.34,.36,.1,-.75)
  parts.add(0x102336,0,.3,.325,2.87,.244,.062,-.75)
  for (const side of [-1,1]) {
    parts.add(red,side*1.82,.31,.326,.66,.075,.06,-.75)
    parts.add(red,side*1.82,.25,.261,.66,.037,.061,-.75)
  }
  const hoods = inst(3,enamel)
  hoods.receiveShadow = !low
  const deckLights = new T.InstancedMesh(reg.geo(new T.SphereGeometry(.079,8,5)),
    reg.mat(new T.MeshBasicMaterial()),30)
  const lampColor = new T.Color(0xffde7e)
  for (let i=0;i<3;i++) {
    const c = center(BASES[i]), yaw = Math.atan2(-c.x,-c.z)
    const x = c.x-2.98*Math.sin(yaw), z = c.z-2.98*Math.cos(yaw)
    place(hoods,i,x,0,z,yaw)
    for (let j=0;j<10;j++) {
      const u = (j-4.5)*.272
      place(deckLights,i*10+j,x+u*Math.cos(yaw)+.367*Math.sin(yaw),.335,
        z-u*Math.sin(yaw)+.367*Math.cos(yaw),yaw)
      deckLights.setColorAt(i*10+j,lampColor)
    }
  }
  scene.add(deckLights)

  for (let i=0;i<tierCount*5;i++) {
    const h = 1.96+i*.25
    parts.add(0x4f5c69,0,h/2,-39.45-i*.5,1.13,h,.5)
  }
  const aisles = inst(9)
  for (let i=0;i<9;i++) place(aisles,i,0,0,0,-.88+i*.22)
  // Repeated chrome inserts along each channel catch the lights at glancing angles.
  for (let j=0;j<25;j++) {
    parts.add(0x576979,0,.029,(j-12)*1.3,.89,.004,.027)
    parts.add(0xe6bf65,.36,.031,(j-12)*1.3,.045,.005,.69)
    parts.add(0xe6bf65,-.36,.031,(j-12)*1.3,.045,.005,.69)
  }
  const channels = inst(2,enamel)
  for (let i=0;i<2;i++) {
    const side=i*2-1
    place(channels,i,side*(gMid+2.95)*Math.SQRT1_2,0,(2.95-gMid)*Math.SQRT1_2,-side*Math.PI/4)
  }
  // Padding seams and deep forest ivy spilling just under the rail.
  parts.add(0x0c2b22,0,1.36,0,.076,2.72,.115)
  for (let i=0;i<6;i++) parts.round(i%2 ? 0x123b26 : 0x215732,
    (i-2.5)*.26,2.58+.058*Math.sin(i*3.6),.072,.4,.32+.14*Math.sin(i*5),.34)
  const ivy = inst(40)
  for (let i=0;i<40;i++) {
    const a = wallArc*((i+.5)/40-.5)
    place(ivy,i,-36.94*Math.sin(a),0,-36.94*Math.cos(a),a)
  }

  // Join the side terraces to the foul poles so the camera never looks out under the bleachers.
  parts.add(steel,0,1.38,0,2.46,2.8,15)
  parts.add(teal,0,1.3,.04,2.56,2.64,14.9)
  parts.add(0x11202e,0,2.855,0,2.68,.19,15)
  parts.add(0xd9b563,-1.28,2.95,0,.12,.06,14.95)
  parts.add(0xd9b563,1.28,2.95,0,.12,.06,14.95)
  const tunnels = inst(2)
  for(let i=0;i<2;i++) {
    const side=i*2-1
    place(tunnels,i,side*29.97,0,-20.08,-side*.083)
  }

  // Home-side backstop frames reverse-angle bowling and the first-base carry.
  // Its bounding box is behind the batting camera, outside the normal draw list.
  parts.add(steel,0,2.07,0,66,4.2,1.1)
  parts.add(teal,0,1.42,-.61,66,2.9,.22)
  parts.add(cream,0,2.9,-.66,66,.11,.32)
  for (let x=-32;x<=32;x+=2) {
    parts.add(steel,x,1.4,-.74,.048,2.85,.082)
    parts.add(0x122333,x,3.63,-.57,1.88,.9,.08)
    if (x%8===0) parts.add(steel,x,5.11,0,.21,2.1,.21)
  }
  parts.add(steel,0,6.19,0,66,.32,3.25)
  parts.add(red,0,6.22,-1.64,66,.19,.09)
  for (let x=-30;x<=30;x+=4) parts.add(cream,x,6.005,-1.36,2.8,.074,.145)
  const backstop = new T.Mesh(parts.bake(reg),painted)
  backstop.position.z = 18
  scene.add(backstop)
  const sign = new T.Mesh(reg.geo(new T.PlaneGeometry(8.4,2.6)),
    reg.mat(new T.MeshBasicMaterial({map:textures.canopy ?? null,color:textures.canopy ? 0xffffff : teal})))
  sign.rotation.y = Math.PI
  sign.position.set(0,4.51,16.98)
  scene.add(sign)

  // Aisles split the spectators into eight sections.
  const crowdCount = BLEACHER_TIERS * SEATS_PER_TIER
  const crowd = new T.InstancedMesh(
    reg.geo(new T.CylinderGeometry(.27,.214,.7,6)),
    reg.mat(new T.MeshLambertMaterial()),
    crowdCount,
  )
  const heads = new T.InstancedMesh(
    reg.geo(new T.SphereGeometry(0.22, 6, 4)),
    reg.mat(new T.MeshLambertMaterial()),
    crowdCount,
  )
  crowd.instanceMatrix.setUsage(T.DynamicDrawUsage)
  heads.instanceMatrix.setUsage(T.DynamicDrawUsage)

  const seats = allBleacherSeats()
  const fallen = new Uint8Array(crowdCount)
  const requested = new Uint8Array(crowdCount)
  const shirt = [0xd64545,0xf2c84b,0x3b82c4,0xe8edf2,0x2c6e49,0xe07a3d,0x263547]
  const skin = [0xffc588,0x9d573e,0xdb865b,0xffd7b8]
  const tint = new T.Color()
  crowd.name = 'Bleacher jerseys'
  heads.name = 'Bleacher heads'

  // One shared rig per seat. Keep the jersey and skin colors through the fall
  // so the eye can follow the same person from contact to the concrete.
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  for (const side of [-1,1]) {
    parts.add(0x1c2034,side*.079,.51,.204,.052,.073,.03)
    parts.add(0x273755,side*.106,-.31,.074,.17,.23,.32)
    parts.add(0xfff4d8,side*.106,-.405,.16,.18,.064,.27)
  }
  parts.add(0x361c24,0,.412,.203,.087,.055,.029)
  const features = inst(crowdCount)
  parts.add(0xffffff,0,.276,0,.38,.14,.36)
  parts.add(0xfff4cd,0,.222,.148,.39,.04,.29)
  const hats = inst(crowdCount)
  parts.add(0xffc088,0,-.23,0,.115,.27,.126)
  parts.add(0xffedcf,0,-.385,0,.14,.13,.15)
  const arms = inst(crowdCount*2)
  // A dropped soda, popcorn and a spreading red splat stay with each seat.
  parts.add(0x97152a,0,0,0,1.08,.018,.83,0,0,0,new T.CylinderGeometry(.5,.5,1,9))
  for(let j=0;j<10;j++){
    const a=j*2.4, r=.39+.12*(j%4)
    parts.add(j%3 ? 0xce2434 : 0xffdf74,Math.cos(a)*r,.014,Math.sin(a)*r*.74,.055+j*.011,.036,.072,0,-a)
  }
  parts.add(0xf0373b,.37,.091,.26,.16,.26,.16,1.5,.48)
  parts.add(0xffefd7,.43,.091,.38,.19,.04,.19,1.5,.48)
  const litter = inst(crowdCount)
  litter.name='Concession casualties'
  const rig=[crowd,heads,features,hats,arms,litter]
  for(const mesh of rig){
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
  }
  scene.add(crowd,heads)
  const joint = new T.Object3D()
  const struckAt = new Float64Array(crowdCount).fill(-Infinity)
  const panicAt = new Float64Array(crowdCount).fill(-Infinity)
  const shove = new Float32Array(crowdCount)
  const mount = (mesh:T.InstancedMesh,i:number,x:number,y:number,z:number,tilt=0) => {
    joint.position.set(x,y,z)
    joint.rotation.z=tilt
    joint.updateMatrix()
    mesh.setMatrixAt(i,joint.matrix.premultiply(dummy.matrix))
  }
  const pose = (i:number,age:number,hop=0,duck=0,stand=0,clap=0) => {
    const s=seats[i], p=s.pos, dead=fallen[i]!==0
    const sign=i%3===1 ? -1 : 1
    const u=dead ? Math.min(1,Math.max(0,age)/.57) : 0
    const arc=4*u*(1-u)
    const rebound=dead && age>.57 && age<.79 ? Math.sin((age-.57)*Math.PI/.22) : 0
    const yaw=s.theta+Math.PI+sign*u*(.38+i%5*.19)
    const standLift = dead ? 0 : stand * .46 * (1 - duck)
    const standLean = dead ? 0 : stand * .13 * (1 - duck)
    const roll=dead ? -u*(1.57+(i%4===1 && !reduced ? Math.PI*2 : 0))-.19*rebound : duck*.75 + standLean
    const offset=sign*(.21*u+.25*arc)
    dummy.position.set(p.x+offset*Math.cos(s.theta),p.y+standLift+hop-.075*u+arc*(.76+i%4*.135)+.135*rebound-duck*.14,p.z-offset*Math.sin(s.theta))
    dummy.rotation.set(roll,yaw,dead ? arc*sign*.95 : shove[i]*duck*.65,'YXZ')
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    crowd.setMatrixAt(i,dummy.matrix)
    mount(heads,i,0,.49,0)
    mount(features,i,0,0,0)
    if(dead)hats.setMatrixAt(i,hidden)
    else mount(hats,i,0,.409,0)
    const reach=dead ? 1.1+arc*1.4+sign*.39 : .16+hop*5+duck*2.6+stand*(.92+.58*clap)*(1-duck)
    mount(arms,i*2,-.22,.175,0,-reach)
    mount(arms,i*2+1,.22,.175,0,reach+sign*.14)
    if(dead){
      dummy.position.set(p.x,p.y-.28,p.z)
      dummy.rotation.set(0,yaw,0)
      dummy.scale.setScalar(Math.min(1,u*1.42))
      dummy.updateMatrix()
      litter.setMatrixAt(i,dummy.matrix)
    }else litter.setMatrixAt(i,hidden)
  }
  const hidden=new T.Matrix4().makeScale(0,0,0)
  const standThresh=new Float32Array(crowdCount)
  const uploadFans = () => { for(const mesh of rig)mesh.instanceMatrix.needsUpdate=true }
  for (let i=0;i<crowdCount;i++) {
    crowd.setColorAt(i,tint.setHex(shirt[(Math.imul(i+17,2654435761)>>>12)%shirt.length]))
    heads.setColorAt(i,tint.setHex(skin[i%4]))
    hats.setColorAt(i,tint.setHex([0xd53436,0x1d3d70,0xf6cf53,0x263345,0xf7e4cc][(i*17+(i>>3))%5]))
    standThresh[i]=.12+((Math.imul(i+7,2654435761)>>>16)/65536)*.72
    pose(i,0)
  }
  uploadFans()
  let lastStep = -1, lastEnergy = -1, lastTension = -1, activeUntil = -1
  const hitFan = (i:number,tick:number) => {
    fallen[i]=1
    if(reduced){pose(i,1);uploadFans();return}
    struckAt[i]=tick
    activeUntil=tick+185
    const p=seats[i].pos
    for(const s of seats){
      const dx=s.pos.x-p.x,dz=s.pos.z-p.z
      const dist=Math.hypot(dx,dz,s.pos.y-p.y)
      if (dist>3.6 || fallen[s.seat]) continue
      panicAt[s.seat]=tick+dist*6
      shove[s.seat]=Math.sign(dx*Math.cos(s.theta)-dz*Math.sin(s.theta))
    }
  }
  const setDeadFans = (ids:ReadonlySet<number> | readonly number[]) => {
    requested.fill(0)
    for(const i of ids)requested[i]=1
    activeUntil=-1
    struckAt.fill(-Infinity)
    panicAt.fill(-Infinity)
    fallen.set(requested)
    for(let i=0;i<crowdCount;i++)pose(i,1)
    uploadFans()
    lastStep=-1
  }

  const updateCrowd = (energy: number, tick: number, tension = 0) => {
    if(reduced)energy=0
    const clampedTension=Math.max(0,Math.min(1,tension))
    const step=energy>0 || activeUntil>=0 || (!reduced && clampedTension>0.12) ? tick : 0
    if(step===lastStep && energy===lastEnergy && Math.abs(clampedTension-lastTension)<0.004)return
    lastStep=step
    lastEnergy=energy
    lastTension=clampedTension
    for(let i=0;i<crowdCount;i++){
      if(fallen[i]){
        if(Number.isFinite(struckAt[i]))pose(i,(tick-struckAt[i])/120)
        continue
      }
      const s=seats[i]
      const stand=clampedTension>0.01 ? T.MathUtils.smoothstep(clampedTension,standThresh[i]-.14,standThresh[i]+.14) : 0
      const clap=!reduced && stand>0 ? .5+.5*Math.sin(step*.16+i*1.3) : stand*.5
      const wave=Math.max(0,Math.sin(step*.098-s.theta*7+i%7*.29))
      const tenseHop=!reduced && stand>0 ? stand*(.03+.05*Math.max(0,Math.sin(step*.14+i*.7))) : 0
      const t=(step-panicAt[i])/120
      const duck=t>0 && t<1.24 ? Math.min(1,t*12,(1.24-t)*2.4) : 0
      pose(i,0,(wave*wave*energy*.34+tenseHop)*(1-duck),duck,stand,clap)
    }
    if(tick>activeUntil)activeUntil=-1
    uploadFans()
  }

  const trussMat = matStandard({ color: 0x202b36, roughness: 0.6, metalness: 0.5 })
  const sbGroup = new T.Group()
  // The board and posts must sit behind all five playable tiers.
  sbGroup.position.set(0,0,-54.8)
  sbGroup.scale.set(1.13,1.32,1.12)

  const sbLegs = new T.InstancedMesh(reg.geo(new T.BoxGeometry(0.65, 6.6, 0.65)), trussMat, 3)
  for (let i = 0; i < 3; i++) {
    dummy.position.set((i - 1) * 6.4, 3.3, -0.4)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    sbLegs.setMatrixAt(i, dummy.matrix)
  }
  sbLegs.instanceMatrix.needsUpdate = true
  sbGroup.add(sbLegs)

  const sbCabinet = new T.Mesh(reg.geo(new T.BoxGeometry(16.0, 6.4, 1.0)), trussMat)
  sbCabinet.position.set(0, 9.7, -0.5)
  sbGroup.add(sbCabinet)

  const lampRail = new T.Mesh(reg.geo(new T.BoxGeometry(15.45,.44,.48)),trussMat)
  lampRail.position.set(0,13.08,-.04)
  sbGroup.add(lampRail)
  const sbFace = new T.Mesh(
    reg.geo(new T.PlaneGeometry(15.2, 5.95)),
    reg.mat(
      textures.scoreboard
        ? new T.MeshBasicMaterial({ map: textures.scoreboard })
        : new T.MeshLambertMaterial({ color: 0x163132 }),
    ),
  )
  sbFace.position.set(0, 9.7, 0.05)
  sbGroup.add(sbFace)

  // 10 live reactive scoreboard marquee lamps in ONE InstancedMesh (1 draw call!)
  const scoreboardLampMesh = new T.InstancedMesh(
    reg.geo(new T.SphereGeometry(0.28, 8, 6)),
    reg.mat(new T.MeshBasicMaterial({ color: 0xffffff })),
    10,
  )
  const initLampCol = new T.Color(0xffe184)
  for (let i = 0; i < 10; i++) {
    dummy.position.set(-6.75 + i * 1.5, 13.15, 0.15)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    scoreboardLampMesh.setMatrixAt(i, dummy.matrix)
    scoreboardLampMesh.setColorAt(i, initLampCol)
  }
  scoreboardLampMesh.instanceMatrix.needsUpdate = true
  if (scoreboardLampMesh.instanceColor) scoreboardLampMesh.instanceColor.needsUpdate = true
  sbGroup.add(scoreboardLampMesh)
  scene.add(sbGroup)

  // 13. Night Floodlight Towers (Soft Luminous Glow + Volumetric Hazy Rays), Lit Architecture & Scoreboard Spill
  const lights = buildNightStadiumExtras(scene, sbGroup, reg, textures, low)

  const pennants: T.Mesh[] = []
  if (!low) {
    const flagShape = new T.Shape()
    flagShape.moveTo(0, 0.35)
    flagShape.lineTo(1.5, 0)
    flagShape.lineTo(0, -0.35)
    flagShape.closePath()
    const flagGeo = reg.geo(new T.ShapeGeometry(flagShape))
    const flagColors = [0xd62839, 0xf4c83c, 0x1d4e89, 0xf7f5ef, 0xd62839, 0xf4c83c]
    const mastInst = new T.InstancedMesh(reg.geo(new T.CylinderGeometry(0.06, 0.08, 4.4, 6)), roofTrimMat, 6)

    for (let i = 0; i < 6; i++) {
      const angle = Math.PI + (i < 3 ? -1 : 1)*(.23+(i%3)*.22)
      const r = 37.33
      const fx = Math.sin(angle) * r
      const fz = Math.cos(angle) * r
      dummy.position.set(fx, 2.73, fz)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      mastInst.setMatrixAt(i, dummy.matrix)

      const flag = new T.Mesh(
        flagGeo,
        reg.mat(new T.MeshBasicMaterial({ color: flagColors[i % flagColors.length], side: T.DoubleSide })),
      )
      flag.position.set(fx, 4.56, fz)
      flag.userData.baseYaw = angle - Math.PI
      scene.add(flag)
      pennants.push(flag)
    }
    mastInst.instanceMatrix.needsUpdate = true
    scene.add(mastInst)
  }

  return { hitFan, setDeadFans, lights, deckLights, caps, pennants, scoreboardLampMesh, sbFace, gutterGlowLeft, gutterGlowRight, updateCrowd }
}
