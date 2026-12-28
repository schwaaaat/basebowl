import * as T from 'three'
import { BASES, FENCE, PIN_HEIGHT, center, rack } from '../src/contracts'
import type { ArtRegistry, ParkTextures } from './textures'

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
  head: T.Group
  shadow: T.Mesh
  marker?: T.Group
  ring?: T.Mesh
}

export type UniformPalette = {
  jersey: number
  pants: number
  accent: number
  cap: number
  skin: number
  ringColor?: number
  overheadMarker?: boolean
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

  const makeMat = (color: number, rough = 0.65) =>
    reg.mat(
      low
        ? new T.MeshLambertMaterial({ color })
        : new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 }),
    )

  const jerseyMat = makeMat(palette.jersey, 0.6)
  const pantsMat = makeMat(palette.pants, 0.72)
  const accentMat = makeMat(palette.accent, 0.5)
  const capMat = makeMat(palette.cap, 0.45)
  const skinMat = makeMat(palette.skin, 0.62)

  // Legs (hips at y = 0.84, feet touching y = 0)
  const legGeo = reg.geo(new T.BoxGeometry(0.22, 0.84, 0.25))
  legGeo.translate(0, -0.42, 0)
  const leftLeg = new T.Mesh(legGeo, pantsMat)
  leftLeg.position.set(-0.16, 0.84, 0)
  const rightLeg = new T.Mesh(legGeo, pantsMat)
  rightLeg.position.set(0.16, 0.84, 0)
  body.add(leftLeg, rightLeg)
  const shoeGeo = reg.geo(new T.BoxGeometry(.245,.14,.36))
  for(const leg of [leftLeg,rightLeg]){
    const shoe = new T.Mesh(shoeGeo,capMat)
    shoe.position.set(0,-.76,.045)
    leg.add(shoe)
  }

  // Torso with bold chest band
  const torso = new T.Mesh(reg.geo(new T.BoxGeometry(0.64, 0.76, 0.36)), jerseyMat)
  torso.position.set(0, 1.22, 0)
  if (!low) torso.castShadow = true
  body.add(torso)

  const stripe = new T.Mesh(reg.geo(new T.BoxGeometry(0.66, 0.16, 0.38)), accentMat)
  stripe.position.set(0, 1.36, 0)
  body.add(stripe)

  // Pivoted arms
  const armGeo = reg.geo(new T.BoxGeometry(0.18, 0.64, 0.19))
  armGeo.translate(0, -0.26, 0)
  const leftArm = new T.Group()
  leftArm.position.set(-0.41, 1.5, 0)
  leftArm.add(new T.Mesh(armGeo, jerseyMat))
  const rightArm = new T.Group()
  rightArm.position.set(0.41, 1.5, 0)
  rightArm.add(new T.Mesh(armGeo, jerseyMat))
  body.add(leftArm, rightArm)
  const mittGeo=reg.geo(new T.SphereGeometry(.118,8,6))
  for(const arm of [leftArm,rightArm]){
    const mitt=new T.Mesh(mittGeo,accentMat)
    mitt.position.y=-.58
    arm.add(mitt)
  }

  // Head + peaked stadium cap/helmet
  const head = new T.Group()
  head.position.set(0, 1.78, 0)
  const skull = new T.Mesh(reg.geo(new T.SphereGeometry(0.22, low ? 8 : 12, low ? 6 : 10)), skinMat)
  head.add(skull)
  const shades=new T.Mesh(reg.geo(new T.BoxGeometry(.31,.067,.08)),capMat)
  shades.position.set(0,-.045,.18)
  head.add(shades)
  const cap = new T.Mesh(
    reg.geo(new T.SphereGeometry(0.24, low ? 8 : 12, low ? 6 : 8, 0, Math.PI * 2, 0, Math.PI * 0.56)),
    capMat,
  )
  cap.position.y = 0.03
  head.add(cap)
  const visor = new T.Mesh(reg.geo(new T.BoxGeometry(0.32, 0.048, 0.23)), capMat)
  visor.position.set(0, 0.05, 0.2)
  head.add(visor)
  body.add(head)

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

  return { root, body, leftLeg, rightLeg, leftArm, rightArm, head, shadow, marker, ring }
}

export type StadiumHandles = {
  pennants: T.Mesh[]
  scoreboardLampMesh: T.InstancedMesh
  gutterGlowLeft: T.MeshBasicMaterial
  gutterGlowRight: T.MeshBasicMaterial
  updateCrowd: (energy: number, tick: number) => void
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
      return reg.mat(new T.MeshLambertMaterial(lambertOpts))
    }
    return reg.mat(new T.MeshStandardMaterial(cleanOpts))
  }

  const dummy = new T.Object3D()

  // 1. Sky Dome (high mode) + crisp stadium backdrop color
  scene.background = new T.Color(low ? 0x8ad0f6 : 0x7bc2ef)
  if (!low && textures.sky) {
    const sky = new T.Mesh(
      reg.geo(new T.SphereGeometry(165, 20, 14)),
      reg.mat(new T.MeshBasicMaterial({ map: textures.sky, side: T.BackSide, fog: false, depthWrite: false })),
    )
    sky.position.set(0, -10, -18)
    scene.add(sky)
  }
  scene.fog = new T.Fog(0xb9dcf2, low ? 78 : 66, low ? 170 : 160)

  // 2. Outfield Emerald Turf Base Plane (y = -0.025)
  const grassMat = matStandard({
    color: textures.turf ? 0xffffff : 0x2d8a4b,
    map: textures.turf,
    roughness: 0.92,
    metalness: 0.0,
  })
  const outfield = new T.Mesh(reg.geo(new T.CircleGeometry(96, low ? 24 : 44)), grassMat)
  outfield.rotation.x = -Math.PI / 2
  outfield.position.set(0, -0.025, -18)
  if (!low) outfield.receiveShadow = true
  scene.add(outfield)

  // 3. Warning Track Clay Band just inside the 37m fence (y = -0.012)
  const clayMat = matStandard({
    color: textures.clay ? 0xffffff : 0xc68b55,
    map: textures.clay,
    roughness: 0.94,
    metalness: 0.0,
  })
  const warnTrack = new T.Mesh(
    reg.geo(new T.RingGeometry(33.2, FENCE + 0.6, low ? 24 : 44, 1, Math.PI * 0.21, Math.PI * 0.58)),
    clayMat,
  )
  warnTrack.rotation.x = -Math.PI / 2
  warnTrack.position.set(0, -0.012, 0)
  if (!low) warnTrack.receiveShadow = true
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

  // 5. Lush Inner Diamond Grass Square (rotated 45°, centered at (0, 0, -12), y = -0.002)
  const innerGrass = new T.Mesh(
    reg.geo(new T.PlaneGeometry(13.2, 13.2)),
    matStandard({
      color: textures.turf ? 0xf6fff6 : 0x339652,
      map: textures.turf,
      roughness: 0.88,
      metalness: 0.0,
    }),
  )
  innerGrass.rotation.set(-Math.PI / 2, 0, Math.PI / 4)
  innerGrass.position.set(0, -0.002, -12)
  if (!low) innerGrass.receiveShadow = true
  scene.add(innerGrass)

  // 6. Center Maple Hardwood Bowling Lane (Pitcher at z=-14.8 through Home Plate z=0, y = 0.004)
  const mapleMat = matStandard({
    color: textures.maple ? 0xffffff : 0xdfb270,
    map: textures.maple,
    roughness: 0.34,
    metalness: 0.06,
  })
  const laneTrimMat = matStandard({ color: 0x3b2617, roughness: 0.72, metalness: 0.08 })

  const laneLength = 17.6
  const laneWidth = 2.35
  const centerLane = new T.Mesh(reg.geo(new T.PlaneGeometry(laneWidth, laneLength)), mapleMat)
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
  const deckBorderMat = matStandard({ color: 0x1b242f, roughness: 0.65, metalness: 0.14 })
  const whiteMat = reg.mat(new T.MeshLambertMaterial({ color: 0xf9fafc }))

  const deckSurrounds = new T.InstancedMesh(reg.geo(new T.BoxGeometry(4.4, 0.036, 4.7)), deckBorderMat, 3)
  const deckMaples = new T.InstancedMesh(
    reg.geo(new T.PlaneGeometry(3.85, 4.15)).rotateX(-Math.PI / 2),
    mapleMat,
    3,
  )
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
  const gutterRailMat = matStandard({ color: 0x627082, roughness: 0.42, metalness: 0.55 })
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
  wallGeo.scale(-1, 1, 1)
  const wall = new T.Mesh(
    wallGeo,
    matStandard({
      color: textures.wall ? 0xffffff : 0x19523b,
      map: textures.wall,
      roughness: 0.72,
      metalness: 0.05,
      side: T.FrontSide,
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
  const concreteMat = matStandard({ color: 0x3b4856, roughness: 0.85, metalness: 0.08 })
  const seatTierMat = matStandard({ color: 0x1e354a, roughness: 0.78, metalness: 0.06 })
  const roofTrimMat = matStandard({ color: 0xd9cdb2, roughness: 0.65, metalness: 0.1 })

  const tierCount = low ? 2 : 4
  const bleacherHalfArc = Math.PI * 0.31
  for (let i = 0; i < tierCount; i++) {
    const rInner = 39.2 + i * 2.5
    const rOuter = rInner + 2.55
    const h = 1.9 + i * 1.25
    const tier = new T.Mesh(
      createArcTierGeometry(reg, rInner, rOuter, h, bleacherHalfArc, low ? 16 : 28),
      i % 2 === 0 ? seatTierMat : concreteMat,
    )
    scene.add(tier)
  }

  // Flanking side stands along 1B and 3B foul territory (instanced -> 2 draw calls!)
  const sideStandInst = new T.InstancedMesh(reg.geo(new T.BoxGeometry(5.5, 3.6, 26)), seatTierMat, 2)
  const sideRoofInst = new T.InstancedMesh(reg.geo(new T.BoxGeometry(6.4, 0.35, 26.8)), roofTrimMat, 2)
  for (let si = 0; si < 2; si++) {
    const side = si === 0 ? -1 : 1
    const yaw = side === 1 ? -Math.PI / 4 : Math.PI / 4
    const cos = Math.cos(yaw)
    const sin = Math.sin(yaw)
    const ox = side * 4.5
    const wx = side * 16.5 + ox * cos
    const wz = -10.5 - ox * sin
    dummy.position.set(wx, 1.8, wz)
    dummy.rotation.set(0, yaw, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    sideStandInst.setMatrixAt(si, dummy.matrix)

    dummy.position.set(wx, 3.75, wz)
    dummy.updateMatrix()
    sideRoofInst.setMatrixAt(si, dummy.matrix)
  }
  sideStandInst.instanceMatrix.needsUpdate = true
  sideRoofInst.instanceMatrix.needsUpdate = true
  scene.add(sideStandInst, sideRoofInst)

  // Two rows per tier, alternating seats. Two draws even on a full house.
  // Store base coordinates in flat typed arrays for zero-allocation celebration waves.
  const crowdCount = tierCount * 240
  const crowd = new T.InstancedMesh(
    reg.geo(new T.BoxGeometry(0.49, 0.7, 0.45)),
    reg.mat(new T.MeshBasicMaterial()),
    crowdCount,
  )
  const heads = new T.InstancedMesh(
    reg.geo(new T.SphereGeometry(0.22, 6, 4)),
    reg.mat(new T.MeshLambertMaterial()),
    crowdCount,
  )
  crowd.instanceMatrix.setUsage(T.DynamicDrawUsage)
  heads.instanceMatrix.setUsage(T.DynamicDrawUsage)

  const crowdBaseX = new Float32Array(crowdCount)
  const crowdBaseY = new Float32Array(crowdCount)
  const crowdBaseZ = new Float32Array(crowdCount)
  const crowdBaseTheta = new Float32Array(crowdCount)
  {
    const col = new T.Color()
    const palette = [0xd64545, 0xf2c84b, 0x3b82c4, 0xe8edf2, 0x2c6e49, 0xe07a3d, 0x263547]
    const skinPalette = [0xffc588, 0x9d573e, 0xdb865b, 0xffd7b8]
    let s = 9001
    const nextR = () => {
      s = (s * 16807) % 2147483647
      return (s - 1) / 2147483646
    }
    for (let i = 0; i < crowdCount; i++) {
      const tier = Math.floor(i / 240)
      const row = i % 2
      const radius = 39.8 + tier * 2.5 + row
      const theta = Math.PI + ((i % 240) / 240 - 0.5) * Math.PI * 0.56
      const bx = Math.sin(theta) * radius
      const by = 2.16 + tier * 1.25 + row * 0.36 + nextR() * 0.18
      const bz = Math.cos(theta) * radius
      crowdBaseX[i] = bx
      crowdBaseY[i] = by
      crowdBaseZ[i] = bz
      crowdBaseTheta[i] = theta

      dummy.position.set(bx, by, bz)
      dummy.rotation.set(0, theta + Math.PI, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      crowd.setMatrixAt(i, dummy.matrix)
      col.setHex(palette[Math.floor(nextR() * palette.length)])
      crowd.setColorAt(i, col)

      dummy.position.y = by + 0.49
      dummy.updateMatrix()
      heads.setMatrixAt(i, dummy.matrix)
      heads.setColorAt(i, col.setHex(skinPalette[i % 4]))
    }
    crowd.instanceMatrix.needsUpdate = true
    if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true
    heads.instanceMatrix.needsUpdate = true
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true
    scene.add(crowd, heads)
  }

  let crowdDirty = false
  const crowdDummy = new T.Object3D()
  const updateCrowd = (energy: number, tick: number): void => {
    if (energy <= 0.005) {
      if (!crowdDirty) return
      for (let i = 0; i < crowdCount; i++) {
        const bx = crowdBaseX[i]
        const by = crowdBaseY[i]
        const bz = crowdBaseZ[i]
        crowdDummy.position.set(bx, by, bz)
        crowdDummy.rotation.set(0, crowdBaseTheta[i] + Math.PI, 0)
        crowdDummy.scale.set(1, 1, 1)
        crowdDummy.updateMatrix()
        crowd.setMatrixAt(i, crowdDummy.matrix)
        crowdDummy.position.y = by + 0.49
        crowdDummy.updateMatrix()
        heads.setMatrixAt(i, crowdDummy.matrix)
      }
      crowd.instanceMatrix.needsUpdate = true
      heads.instanceMatrix.needsUpdate = true
      crowdDirty = false
      return
    }

    crowdDirty = true
    const phase = tick * 0.24
    for (let i = 0; i < crowdCount; i++) {
      const theta = crowdBaseTheta[i]
      const wave = Math.sin(phase - theta * 6.0 + (i % 7) * 0.28)
      const hop = wave > 0 ? wave * wave * 0.78 * energy : 0
      const bx = crowdBaseX[i]
      const by = crowdBaseY[i] + hop
      const bz = crowdBaseZ[i]
      crowdDummy.position.set(bx, by, bz)
      crowdDummy.rotation.set(0, theta + Math.PI, 0)
      crowdDummy.scale.set(1, 1 + hop * 0.14, 1)
      crowdDummy.updateMatrix()
      crowd.setMatrixAt(i, crowdDummy.matrix)

      crowdDummy.position.y = by + 0.49 + hop * 0.08
      crowdDummy.scale.set(1, 1, 1)
      crowdDummy.updateMatrix()
      heads.setMatrixAt(i, crowdDummy.matrix)
    }
    crowd.instanceMatrix.needsUpdate = true
    heads.instanceMatrix.needsUpdate = true
  }

  // 12. Iconic Centerfield Broadcast Scoreboard (elevated cleanly clear of the desktop #board HUD)
  const trussMat = matStandard({ color: 0x202b36, roughness: 0.6, metalness: 0.5 })
  const sbGroup = new T.Group()
  sbGroup.position.set(0, 0, -42.4)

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

  // 13. Four Stadium Floodlight Towers (instanced -> 3-4 draw calls total!)
  const towerPositions: [number, number][] = [
    [-31, -33],
    [-16, -43],
    [16, -43],
    [31, -33],
  ]
  const towerPoles = new T.InstancedMesh(reg.geo(new T.CylinderGeometry(0.28, 0.48, 22, 6)), trussMat, 4)
  const towerBanks = new T.InstancedMesh(reg.geo(new T.BoxGeometry(5.2, 2.4, 0.7)), trussMat, 4)
  const towerFaces = new T.InstancedMesh(
    reg.geo(new T.PlaneGeometry(4.6, 1.85)),
    reg.mat(new T.MeshBasicMaterial({ color: 0xfff8e2 })),
    4,
  )
  const towerHalos = !low
    ? new T.InstancedMesh(
        reg.geo(new T.PlaneGeometry(9.5, 9.5)),
        reg.mat(
          new T.MeshBasicMaterial({
            map: textures.shadow,
            color: 0xfff3cc,
            transparent: true,
            opacity: 0.28,
            blending: T.AdditiveBlending,
            depthWrite: false,
          }),
        ),
        4,
      )
    : null

  const tmpVec = new T.Vector3()
  for (let i = 0; i < 4; i++) {
    const [tx, tz] = towerPositions[i]
    const yaw = Math.atan2(-tx, -10 - tz)
    dummy.position.set(tx, 11, tz)
    dummy.rotation.set(0, yaw, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    towerPoles.setMatrixAt(i, dummy.matrix)

    const fwdX = Math.sin(yaw)
    const fwdZ = Math.cos(yaw)
    dummy.position.set(tx + fwdX * 0.25, 21.8, tz + fwdZ * 0.25)
    dummy.rotation.set(0.24, yaw, 0, 'YXZ')
    dummy.updateMatrix()
    towerBanks.setMatrixAt(i, dummy.matrix)

    dummy.position.set(tx + fwdX * 0.64, 21.8, tz + fwdZ * 0.64)
    dummy.updateMatrix()
    towerFaces.setMatrixAt(i, dummy.matrix)

    if (towerHalos) {
      tmpVec.set(tx + fwdX * 0.78, 21.8, tz + fwdZ * 0.78)
      dummy.position.copy(tmpVec)
      dummy.updateMatrix()
      towerHalos.setMatrixAt(i, dummy.matrix)
    }
  }
  towerPoles.instanceMatrix.needsUpdate = true
  towerBanks.instanceMatrix.needsUpdate = true
  towerFaces.instanceMatrix.needsUpdate = true
  scene.add(towerPoles, towerBanks, towerFaces)
  if (towerHalos) {
    towerHalos.instanceMatrix.needsUpdate = true
    scene.add(towerHalos)
  }

  // 14. Swaying Stadium Pennant Flags along the outfield concourse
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
      const angle = Math.PI + ((i - 2.5) / 3.2) * Math.PI * 0.44
      const r = 38.6
      const fx = Math.sin(angle) * r
      const fz = Math.cos(angle) * r
      dummy.position.set(fx, 4.8, fz)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      mastInst.setMatrixAt(i, dummy.matrix)

      const flag = new T.Mesh(
        flagGeo,
        reg.mat(new T.MeshBasicMaterial({ color: flagColors[i % flagColors.length], side: T.DoubleSide })),
      )
      flag.position.set(fx, 6.75, fz)
      flag.userData.baseYaw = 0.4 + i * 0.15
      scene.add(flag)
      pennants.push(flag)
    }
    mastInst.instanceMatrix.needsUpdate = true
    scene.add(mastInst)
  }

  return { pennants, scoreboardLampMesh, gutterGlowLeft, gutterGlowRight, updateCrowd }
}
