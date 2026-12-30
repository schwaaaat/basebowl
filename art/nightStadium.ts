import * as T from 'three'
import { FENCE, STADIUM_LIGHTS } from '../src/contracts'
import {shaftMaterial} from '../src/shade/air'
import { BLEACHER_TIERS } from '../src/bleachers'
import type { ArtRegistry, ParkTextures } from './textures'

export type FloodlightRig = {
  setBrokenLights: (ids: ReadonlySet<number> | readonly number[]) => void
  shatterLight: (id: number) => void
  update: (dt: number) => void
  brokenCount: () => number
  brokenIds: () => readonly number[]
}

/**
 * Polar-grid outfield turf geometry centered on Home Plate (0, 0, 0) with world-space UVs
 * and vertex-colored Major League sunburst/concentric mowing + night stadium floodlight pool.
 * Keeps 1 draw call while making high-angle broadcast views look richly sculpted and illuminated.
 */
export function createPatternedOutfieldGeometry(reg: ArtRegistry, low: boolean): T.BufferGeometry {
  const radii = low
    ? [0, 4, 8, 13, 18, 23, 28, 33, 36.8, 39, 46, 56, 72, 98]
    : [0, 2.5, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 34.5, 36.8, 38.5, 42, 48, 56, 66, 80, 98]
  const slices = low ? 40 : 64
  const ringCount = radii.length

  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  const tmpCol = new T.Color()
  const outerCol = new T.Color(0x07161e)
  const warmLit = new T.Color(0xf0fde8)
  const coolShadow = new T.Color(0x699f94)

  const pushVertex = (x: number, z: number) => {
    positions.push(x, 0, z)
    normals.push(0, 1, 0)
    uvs.push(x, -z)

    const r = Math.hypot(x, z)
    const ang = Math.atan2(x, -z)

    // Field illumination pool centered over the diamond/outfield bowl (0, -15.5)
    const dPool = Math.hypot(x * 0.85, (z + 15.5) * 0.78)
    const inField = 1 - T.MathUtils.smoothstep(r, FENCE - 1.5, FENCE + 2.5)
    const pool = 1 - T.MathUtils.smoothstep(dPool, 11, 33)

    // Striking high-angle ballpark sunburst + concentric ring mow pattern layered over tiled stripes
    const sunburst = Math.sin(ang * 14)
    const rings = Math.sin((r - 3.5) * (Math.PI / 5.4))
    const fairMask = 1 - T.MathUtils.smoothstep(Math.abs(ang), Math.PI * 0.24, Math.PI * 0.30)
    const mow = (sunburst * 0.09 + rings * 0.055) * inField * (0.45 + 0.55 * fairMask)

    // Warm-emerald scoreboard & centerfield wall spill along deep centerfield grass
    const sbSpill =
      Math.exp(-((x * x) / 160 + ((z + 32.5) * (z + 32.5)) / 56)) * 0.22 * inField

    const fieldGain = 0.88 + pool * 0.24 + fairMask * 0.08 + mow
    tmpCol.copy(coolShadow).lerp(warmLit, 0.50 + pool * 0.50)
    tmpCol.multiplyScalar(fieldGain)
    tmpCol.r += sbSpill * 0.52
    tmpCol.g += sbSpill * 0.68
    tmpCol.b += sbSpill * 0.50

    // Deep midnight-forest drop outside the stadium perimeter (behind side stands & outfield wall)
    const outsideBowls = Math.max(
      T.MathUtils.smoothstep(r, FENCE + 0.5, 52),
      T.MathUtils.smoothstep(Math.abs(x) - Math.max(0, -z) * 0.45, 16, 30) * 0.75,
    )
    tmpCol.lerp(outerCol, outsideBowls * 0.88)
    colors.push(tmpCol.r, tmpCol.g, tmpCol.b)
  }

  pushVertex(0, 0)

  for (let ri = 1; ri < ringCount; ri++) {
    const r = radii[ri]
    for (let si = 0; si < slices; si++) {
      const a = (si / slices) * Math.PI * 2
      pushVertex(Math.sin(a) * r, -Math.cos(a) * r)
    }
  }

  for (let si = 0; si < slices; si++) {
    const next = (si + 1) % slices
    indices.push(0, 1 + next, 1 + si)
  }

  for (let ri = 1; ri < ringCount - 1; ri++) {
    const baseA = 1 + (ri - 1) * slices
    const baseB = 1 + ri * slices
    for (let si = 0; si < slices; si++) {
      const next = (si + 1) % slices
      const a0 = baseA + si
      const a1 = baseA + next
      const b0 = baseB + si
      const b1 = baseB + next
      indices.push(a0, a1, b1, a0, b1, b0)
    }
  }

  const geo = reg.geo(new T.BufferGeometry())
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  return geo
}

/**
 * Multi-vane crossed volumetric floodlight ray geometry with feathered warm-to-cool
 * vertex-alpha falloff so hazy light cones feel lush and atmospheric from every angle.
 */
function createVolumetricShaftGeometry(reg: ArtRegistry, low: boolean): T.BufferGeometry {
  const vanes = low ? [0] : [-0.52, 0, 0.52]
  const segX = low ? 6 : 10
  const segY = low ? 5 : 8

  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const stride = (segX + 1) * (segY + 1)

  for (let vi = 0; vi < vanes.length; vi++) {
    const tilt = vanes[vi]
    const cosT = Math.cos(tilt)
    const sinT = Math.sin(tilt)
    const vaneGain = tilt === 0 ? 1.0 : 0.64
    const baseVert = vi * stride

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY
      // Sweep wide, atmospheric hazy beam from floodlight head (y=20.9) down across the upper stadium air
      const width = 5.4 + v * 18.5
      const yCenter = 20.9 - v * 19.8
      const zCenter = 0.65 + v * 36.5
      const axial = T.MathUtils.smoothstep(v, 0.0, 0.07) * Math.pow(1 - v, 1.65)
      const cr = T.MathUtils.lerp(1.0, 0.72, v * 0.68)
      const cg = T.MathUtils.lerp(0.94, 0.88, v * 0.68)
      const cb = T.MathUtils.lerp(0.78, 1.0, v * 0.68)

      for (let ix = 0; ix <= segX; ix++) {
        const u = (ix / segX) * 2 - 1
        const lateral = Math.pow(Math.max(0, 1 - u * u), 2.15)
        const lx = u * width * 0.5
        const px = lx * cosT
        const py = yCenter + lx * sinT * 0.44
        const pz = zCenter + lx * sinT * 0.34
        positions.push(px, py, pz)
        const alpha = (low ? 0.165 : 0.135) * vaneGain * lateral * axial
        colors.push(cr, cg, cb, alpha)
      }
    }

    for (let iy = 0; iy < segY; iy++) {
      for (let ix = 0; ix < segX; ix++) {
        const a = baseVert + iy * (segX + 1) + ix
        const b = a + 1
        const c = a + (segX + 1)
        const d = c + 1
        indices.push(a, c, b, b, c, d)
      }
    }
  }

  const geo = reg.geo(new T.BufferGeometry())
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  geo.setIndex(indices)
  return geo
}

/**
 * Adds night-park floodlights (soft luminous glow + volumetric hazy rays), lit stadium
 * architecture (flanking upper concourse wings with realistic glass suite windows, full LED
 * ribbon fascia, wall uplights, bleacher LED aisle steps, lit dugouts, side-stand fascia,
 * soft organic deep-forest horizon treeline), and scoreboard light spill.
 */
export function buildNightStadiumExtras(
  scene: T.Scene,
  sbGroup: T.Group,
  reg: ArtRegistry,
  textures: ParkTextures,
  low: boolean,
): FloodlightRig {
  const dummy = new T.Object3D()
  const tmpCol = new T.Color()
  const glowTex = textures.glow ?? textures.falloff

  // --- 1. Six Stadium Floodlight Towers (4 tall destructible outfield + 2 flanking side-stand masts) ---
  const towerSpecs = STADIUM_LIGHTS
  const hiddenMat = new T.Matrix4().makeScale(0, 0, 0)

  const placeTower = (mesh: T.InstancedMesh, i: number, spec: (typeof towerSpecs)[number]) => {
    dummy.position.set(spec.x, 0, spec.z)
    dummy.rotation.set(0, spec.yaw, 0)
    dummy.scale.set(spec.scaleW, spec.scaleY, spec.scaleW)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
  }

  const steelMat = reg.mat(
    low
      ? new T.MeshLambertMaterial({ color: 0x142333 })
      : new T.MeshStandardMaterial({ color: 0x162638, roughness: 0.56, metalness: 0.45 }),
  )
  const trimMat = reg.mat(new T.MeshLambertMaterial({ color: 0x263c50 }))

  const towers = new T.InstancedMesh(buildTowerLatticeGeo(reg), steelMat, towerSpecs.length)
  for (let i = 0; i < towerSpecs.length; i++) placeTower(towers, i, towerSpecs[i])
  towers.instanceMatrix.needsUpdate = true
  scene.add(towers)

  const banks = new T.InstancedMesh(
    buildLampGridGeo(reg),
    reg.mat(new T.MeshBasicMaterial({ vertexColors: true, fog: false })),
    towerSpecs.length,
  )
  for (let i = 0; i < towerSpecs.length; i++) {
    placeTower(banks, i, towerSpecs[i])
    banks.setColorAt(i, tmpCol.setHex(0xffffff))
  }
  banks.instanceMatrix.needsUpdate = true
  if (banks.instanceColor) banks.instanceColor.needsUpdate = true
  scene.add(banks)

  // Multi-layered soft luminous floodlight glow halos (1 draw call!)
  const haloPlane = reg.geo(new T.PlaneGeometry(1, 1))
  const layersPerTower = low ? 1 : 3
  const haloMat = reg.mat(
    new T.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: low ? 0.62 : 0.72,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      fog: false,
    }),
  )
  const halos = new T.InstancedMesh(haloPlane, haloMat, towerSpecs.length * layersPerTower)
  const haloBaseMats: T.Matrix4[] = []
  const haloBaseCols: number[] = []
  let hi = 0
  for (let i = 0; i < towerSpecs.length; i++) {
    const s = towerSpecs[i]
    const sin = Math.sin(s.yaw)
    const cos = Math.cos(s.yaw)
    const bx = s.x + sin * 0.72 * s.scaleW
    const by = 20.9 * s.scaleY
    const bz = s.z + cos * 0.72 * s.scaleW

    // Layer 1: tight warm-ivory luminous bloom hugging the halide grid
    dummy.position.set(bx, by, bz)
    dummy.rotation.set(0.32, s.yaw, 0, 'YXZ')
    dummy.scale.set((low ? 20.0 : 15.5) * s.scaleW, (low ? 12.5 : 9.2) * s.scaleY, 1)
    dummy.updateMatrix()
    haloBaseMats.push(dummy.matrix.clone())
    const c1 = low ? 0xfff0c8 : 0xfff4d6
    haloBaseCols.push(c1)
    halos.setMatrixAt(hi, dummy.matrix)
    halos.setColorAt(hi++, tmpCol.setHex(c1))

    if (!low) {
      // Layer 2: rich warm-gold intermediate atmospheric glow
      dummy.position.set(bx + sin * 0.35, by - 0.15, bz + cos * 0.35)
      dummy.rotation.set(0.38, s.yaw, 0, 'YXZ')
      dummy.scale.set(27.0 * s.scaleW, 17.5 * s.scaleY, 1)
      dummy.updateMatrix()
      haloBaseMats.push(dummy.matrix.clone())
      const c2 = s.side ? 0x766c56 : 0x8f8166
      haloBaseCols.push(c2)
      halos.setMatrixAt(hi, dummy.matrix)
      halos.setColorAt(hi++, tmpCol.setHex(c2))

      // Layer 3: wide cool-blue humid night air corona
      dummy.position.set(bx + sin * 0.55, by - 0.35, bz + cos * 0.55)
      dummy.rotation.set(0.45, s.yaw, 0, 'YXZ')
      dummy.scale.set(42.0 * s.scaleW, 27.0 * s.scaleY, 1)
      dummy.updateMatrix()
      haloBaseMats.push(dummy.matrix.clone())
      const c3 = s.side ? 0x2b4d6d : 0x38648c
      haloBaseCols.push(c3)
      halos.setMatrixAt(hi, dummy.matrix)
      halos.setColorAt(hi++, tmpCol.setHex(c3))
    }
  }
  halos.instanceMatrix.needsUpdate = true
  if (halos.instanceColor) halos.instanceColor.needsUpdate = true
  halos.renderOrder = 3
  scene.add(halos)

  // Volumetric hazy floodlight rays sweeping softly down into the ballpark night air
  const shaftGeo = low ? createVolumetricShaftGeometry(reg, true)
    : reg.geo(new T.CylinderGeometry(3,12,1,18,1,false))
  const haze=low?undefined:reg.mat(shaftMaterial())
  const still=typeof matchMedia!=='undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const shafts = new T.InstancedMesh<T.BufferGeometry,T.Material>(
    shaftGeo,
    haze??reg.mat(
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        fog: false,
      }),
    ),
    towerSpecs.length,
  )
  const shaftBaseMats: T.Matrix4[] = []
  for (let i = 0; i < towerSpecs.length; i++) {
    placeTower(shafts, i, towerSpecs[i])
    shaftBaseMats.push(dummy.matrix.clone())
  }
  shafts.instanceMatrix.needsUpdate = true
  // The full cone is oriented in the vertex shader.
  shafts.frustumCulled=low
  shafts.renderOrder = 2
  scene.add(shafts)

  const broken = new Uint8Array(towerSpecs.length)
  const shatterAge = new Float32Array(towerSpecs.length).fill(99)
  const flashMat = new T.Matrix4()
  const scaleTmp = new T.Matrix4()
  let rigClock = 0

  const applyTowerVisual = (i: number) => {
    const isBroken = broken[i] !== 0
    const age = shatterAge[i]
    if (!isBroken) {
      banks.setColorAt(i, tmpCol.setHex(0xffffff))
      shafts.setMatrixAt(i, shaftBaseMats[i])
      for (let l = 0; l < layersPerTower; l++) {
        const idx = i * layersPerTower + l
        halos.setMatrixAt(idx, haloBaseMats[idx])
        halos.setColorAt(idx, tmpCol.setHex(haloBaseCols[idx]))
      }
      return
    }
    if (age < 0.16) {
      // Blinding white-cyan electrical arc flash right on impact
      const u = age / 0.16
      const grow = 1.55 + Math.sin(u * Math.PI) * 1.15
      banks.setColorAt(i, tmpCol.setHex(0xe8fbff))
      shafts.setMatrixAt(i, hiddenMat)
      for (let l = 0; l < layersPerTower; l++) {
        const idx = i * layersPerTower + l
        scaleTmp.makeScale(grow, grow, 1)
        flashMat.copy(haloBaseMats[idx]).multiply(scaleTmp)
        halos.setMatrixAt(idx, flashMat)
        halos.setColorAt(idx, tmpCol.setHex(l === 0 ? 0xffffff : 0x7df3ff))
      }
    } else if (age < 0.85) {
      // Violent electrical stutter-flicker as bulbs pop and transformers die
      const sputter = Math.sin(age * 74 + i * 2.1) * Math.sin(age * 31 + i) > 0.28
      banks.setColorAt(i, tmpCol.setHex(sputter ? 0x9ceeff : 0x161b22))
      shafts.setMatrixAt(i, hiddenMat)
      for (let l = 0; l < layersPerTower; l++) {
        const idx = i * layersPerTower + l
        if (sputter && l === 0) {
          halos.setMatrixAt(idx, haloBaseMats[idx])
          halos.setColorAt(idx, tmpCol.setHex(0x88f0ff))
        } else {
          halos.setMatrixAt(idx, hiddenMat)
        }
      }
    } else {
      // Permanently dead charred bank with occasional tiny short-circuit blue-gold spark
      const spark = Math.sin(rigClock * 3.7 + i * 5.3) > 0.992
      banks.setColorAt(i, tmpCol.setHex(spark ? 0x4ca8c8 : 0x12171e))
      shafts.setMatrixAt(i, hiddenMat)
      for (let l = 0; l < layersPerTower; l++) {
        const idx = i * layersPerTower + l
        if (spark && l === 0) {
          scaleTmp.makeScale(0.35, 0.35, 1)
          flashMat.copy(haloBaseMats[idx]).multiply(scaleTmp)
          halos.setMatrixAt(idx, flashMat)
          halos.setColorAt(idx, tmpCol.setHex(0x6eeeff))
        } else {
          halos.setMatrixAt(idx, hiddenMat)
        }
      }
    }
  }

  const uploadTowers = () => {
    if (banks.instanceColor) banks.instanceColor.needsUpdate = true
    halos.instanceMatrix.needsUpdate = true
    if (halos.instanceColor) halos.instanceColor.needsUpdate = true
    shafts.instanceMatrix.needsUpdate = true
  }

  const setBrokenLights = (ids: ReadonlySet<number> | readonly number[]) => {
    broken.fill(0)
    shatterAge.fill(99)
    for (const id of ids) {
      if (id >= 0 && id < towerSpecs.length) broken[id] = 1
    }
    for (let i = 0; i < towerSpecs.length; i++) applyTowerVisual(i)
    uploadTowers()
  }

  const shatterLight = (id: number) => {
    if (id < 0 || id >= towerSpecs.length) return
    broken[id] = 1
    shatterAge[id] = 0
    applyTowerVisual(id)
    uploadTowers()
  }

  const updateLights = (dt: number) => {
    rigClock += dt
    if(haze && !still)haze.uniforms.time.value=rigClock
    let dirty = false
    for (let i = 0; i < towerSpecs.length; i++) {
      if (!broken[i]) continue
      if (shatterAge[i] < 0.95) shatterAge[i] += dt
      applyTowerVisual(i)
      dirty = true
    }
    if (dirty) uploadTowers()
  }

  const brokenCount = () => {
    let n = 0
    for (let i = 0; i < 4; i++) if (broken[i]) n++
    return n
  }

  const brokenIds = () => {
    const out: number[] = []
    for (let i = 0; i < towerSpecs.length; i++) if (broken[i]) out.push(i)
    return out
  }

  // --- 2. Outfield Wall Top Gooseneck Uplights & Foul Pole Glow Collars ---
  const wallLightCount = 12
  const wallArc = Math.PI * 0.54
  const wallFixtureInst = new T.InstancedMesh(
    reg.geo(new T.BoxGeometry(0.44, 0.14, 0.36)),
    trimMat,
    wallLightCount,
  )
  const wallBulbInst = new T.InstancedMesh(
    reg.geo(new T.PlaneGeometry(0.42, 0.18)).rotateX(Math.PI * 0.5),
    reg.mat(new T.MeshBasicMaterial({ color: 0xffe6a6, side: T.DoubleSide })),
    wallLightCount,
  )
  for (let i = 0; i < wallLightCount; i++) {
    const a = wallArc * ((i + 0.5) / wallLightCount - 0.5)
    const r = FENCE - 0.22
    const wx = -r * Math.sin(a)
    const wz = -r * Math.cos(a)
    dummy.position.set(wx, 2.98, wz)
    dummy.rotation.set(0, a, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    wallFixtureInst.setMatrixAt(i, dummy.matrix)

    dummy.position.set(wx, 2.89, wz)
    dummy.updateMatrix()
    wallBulbInst.setMatrixAt(i, dummy.matrix)
  }
  wallFixtureInst.instanceMatrix.needsUpdate = true
  wallBulbInst.instanceMatrix.needsUpdate = true
  scene.add(wallFixtureInst, wallBulbInst)

  // Soft golden night accent glow on both foul pole crowns & bases
  const foulPoleGlows = new T.InstancedMesh(
    haloPlane,
    reg.mat(
      new T.MeshBasicMaterial({
        map: glowTex,
        color: 0xffda68,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      }),
    ),
    4,
  )
  for (let si = 0; si < 2; si++) {
    const side = si === 0 ? -1 : 1
    const px = side * FENCE * Math.SQRT1_2
    const pz = -FENCE * Math.SQRT1_2
    dummy.position.set(px, 12.45, pz)
    dummy.rotation.set(0, side * 0.5, 0)
    dummy.scale.set(2.8, 2.8, 1)
    dummy.updateMatrix()
    foulPoleGlows.setMatrixAt(si * 2, dummy.matrix)
    dummy.position.set(px, 0.04, pz)
    dummy.rotation.set(-Math.PI / 2, 0, 0)
    dummy.scale.set(3.4, 3.4, 1)
    dummy.updateMatrix()
    foulPoleGlows.setMatrixAt(si * 2 + 1, dummy.matrix)
  }
  foulPoleGlows.instanceMatrix.needsUpdate = true
  scene.add(foulPoleGlows)

  // --- 3. Bleacher Illuminated LED Aisle Step Lights (9 aisles x 5 tiers = 45 glowing strips) ---
  const stepLights = new T.InstancedMesh(
    reg.geo(new T.BoxGeometry(0.92, 0.06, 0.08)),
    reg.mat(new T.MeshBasicMaterial({ color: 0xffd274 })),
    9 * BLEACHER_TIERS,
  )
  let sl = 0
  for (let ai = 0; ai < 9; ai++) {
    const a = -0.88 + ai * 0.22
    for (let tier = 0; tier < BLEACHER_TIERS; tier++) {
      const r = 39.25 + tier * 2.5
      const y = 1.93 + tier * 1.25
      dummy.position.set(-r * Math.sin(a), y, -r * Math.cos(a))
      dummy.rotation.set(0, a, 0)
      dummy.scale.setScalar(1)
      dummy.updateMatrix()
      stepLights.setMatrixAt(sl++, dummy.matrix)
    }
  }
  stepLights.instanceMatrix.needsUpdate = true
  scene.add(stepLights)

  // --- 4. Upper-Deck Night Concourse Wings (Split cleanly around Scoreboard!) + Continuous LED Ribbon ---
  // Continuous glowing LED ribbon fascia sits at y = 7.92 (top at 8.42m), cleanly BELOW sbFace (bottom at 8.88m)!
  const concourseHalfArc = Math.PI * 0.31
  const fullArc = concourseHalfArc * 2
  const fullStart = Math.PI - concourseHalfArc
  if (textures.ribbon) {
    const ribbonGeo = reg.geo(
      new T.CylinderGeometry(53.45, 53.45, 1.0, low ? 22 : 40, 1, true, fullStart, fullArc),
    )
    const ruv = ribbonGeo.attributes.uv
    for (let i = 0; i < ruv.count; i++) ruv.setX(i, 1 - ruv.getX(i))
    const ribbon = new T.Mesh(
      ribbonGeo,
      reg.mat(new T.MeshBasicMaterial({ map: textures.ribbon, side: T.BackSide })),
    )
    ribbon.position.set(0, 7.92, 0)
    scene.add(ribbon)
  }

  // Two symmetrical architectural press-suite & concourse wings strictly flanking the centerfield scoreboard
  // Portal gap |a| < 0.195 rad leaves 100% of the scoreboard face, runs display, outs/strikes & support legs unobstructed!
  const portalHalf = 0.195
  const wingArc = concourseHalfArc - portalHalf
  const wingWallMat = reg.mat(
    low
      ? new T.MeshLambertMaterial({ color: 0x0b1824, side: T.BackSide })
      : new T.MeshStandardMaterial({ color: 0x0b1824, roughness: 0.82, metalness: 0.18, side: T.BackSide }),
  )
  const wingRoofMat = reg.mat(new T.MeshLambertMaterial({ color: 0x0f2030, side: T.DoubleSide }))
  const winBandMat = reg.mat(
    textures.windows
      ? new T.MeshBasicMaterial({ map: textures.windows, side: T.BackSide })
      : new T.MeshBasicMaterial({ color: 0xffe09c, side: T.BackSide }),
  )

  for (const side of [-1, 1] as const) {
    const cylStart = side < 0 ? Math.PI - concourseHalfArc : Math.PI + portalHalf
    const ringStart = side < 0 ? Math.PI * 0.5 - concourseHalfArc : Math.PI * 0.5 + portalHalf

    // Structural concourse facade wall behind top bleacher row
    const wingWall = new T.Mesh(
      reg.geo(new T.CylinderGeometry(54.35, 54.35, 4.35, low ? 12 : 20, 1, true, cylStart, wingArc)),
      wingWallMat,
    )
    wingWall.position.set(0, 10.6, 0)
    scene.add(wingWall)

    // Textured realistic lit stadium suite & press-box glass window band
    const winGeo = reg.geo(
      new T.CylinderGeometry(54.1, 54.1, 2.35, low ? 12 : 20, 1, true, cylStart + 0.015, wingArc - 0.03),
    )
    const wuv = winGeo.attributes.uv
    for (let i = 0; i < wuv.count; i++) wuv.setX(i, 1 - wuv.getX(i))
    const winBand = new T.Mesh(winGeo, winBandMat)
    winBand.position.set(0, 10.55, 0)
    scene.add(winBand)

    // Sleek cantilevered roof overhang framing each upper concourse wing
    const roofGeo = reg.geo(new T.RingGeometry(52.9, 56.6, low ? 12 : 20, 1, ringStart, wingArc))
    roofGeo.rotateX(-Math.PI / 2)
    const wingRoof = new T.Mesh(roofGeo, wingRoofMat)
    wingRoof.position.set(0, 12.78, 0)
    scene.add(wingRoof)
  }

  // --- 5. Lit Dugout Interiors, Side-Stand Glowing Fascia & Backstop Press Gallery ---
  const dugoutStrips = new T.InstancedMesh(
    reg.geo(new T.BoxGeometry(7.6, 0.08, 0.22)),
    reg.mat(new T.MeshBasicMaterial({ color: 0xffe9b0 })),
    2,
  )
  const dugoutFloorGlows = new T.InstancedMesh(
    haloPlane,
    reg.mat(
      new T.MeshBasicMaterial({
        map: glowTex,
        color: 0xffc872,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      }),
    ),
    2,
  )
  const sideFascia = new T.InstancedMesh(
    reg.geo(new T.PlaneGeometry(18.6, 0.92)),
    reg.mat(
      textures.ribbon
        ? new T.MeshBasicMaterial({ map: textures.ribbon, side: T.DoubleSide })
        : new T.MeshBasicMaterial({ color: 0xf5cb52, side: T.DoubleSide }),
    ),
    2,
  )
  for (let i = 0; i < 2; i++) {
    const side = i * 2 - 1
    const dyaw = -side * Math.PI * 0.75
    const dx = side * 9.65
    const dz = -1.8
    dummy.position.set(dx - 0.35 * Math.sin(dyaw), 2.26, dz - 0.35 * Math.cos(dyaw))
    dummy.rotation.set(0, dyaw, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    dugoutStrips.setMatrixAt(i, dummy.matrix)

    dummy.position.set(dx + 0.35 * Math.sin(dyaw), 0.135, dz + 0.35 * Math.cos(dyaw))
    dummy.rotation.set(-Math.PI / 2, 0, dyaw)
    dummy.scale.set(9.6, 4.4, 1)
    dummy.updateMatrix()
    dugoutFloorGlows.setMatrixAt(i, dummy.matrix)

    const syaw = -side * Math.PI * 0.25
    const sx = side * 19.7 - side * 2.86 * Math.cos(Math.PI * 0.25)
    const sz = -5.5 - 2.86 * Math.sin(Math.PI * 0.25)
    dummy.position.set(sx, 2.25, sz)
    dummy.rotation.set(0, syaw - side * Math.PI * 0.5, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    sideFascia.setMatrixAt(i, dummy.matrix)
  }
  dugoutStrips.instanceMatrix.needsUpdate = true
  dugoutFloorGlows.instanceMatrix.needsUpdate = true
  sideFascia.instanceMatrix.needsUpdate = true
  scene.add(dugoutStrips, dugoutFloorGlows, sideFascia)

  // Realistic backlit press-box glass gallery along home-side backstop (z = 18, flanking the BASEBOWL marquee)
  if (textures.windows) {
    const pressWingGeo = reg.geo(new T.PlaneGeometry(22.5, 1.35))
    const pressMat = reg.mat(new T.MeshBasicMaterial({ map: textures.windows }))
    for (const side of [-1, 1] as const) {
      const panel = new T.Mesh(pressWingGeo, pressMat)
      panel.position.set(side * 16.0, 3.68, 17.36)
      panel.rotation.y = Math.PI
      scene.add(panel)
    }
  }

  // Cleanly placed on-deck circles in open turf behind home apron (clear of both gutters & dugouts!)
  const onDeckOuter = new T.InstancedMesh(
    reg.geo(new T.CircleGeometry(0.96, low ? 14 : 24)).rotateX(-Math.PI / 2),
    reg.mat(new T.MeshLambertMaterial({ color: 0x0b3a29 })),
    2,
  )
  const onDeckRing = new T.InstancedMesh(
    reg.geo(new T.RingGeometry(0.86, 0.94, low ? 14 : 24)).rotateX(-Math.PI / 2),
    reg.mat(new T.MeshBasicMaterial({ color: 0xddd6be, side: T.DoubleSide })),
    2,
  )
  for (let i = 0; i < 2; i++) {
    const side = i * 2 - 1
    dummy.position.set(side * 4.55, 0.004, 3.35)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.setScalar(1)
    dummy.updateMatrix()
    onDeckOuter.setMatrixAt(i, dummy.matrix)
    dummy.position.y = 0.007
    dummy.updateMatrix()
    onDeckRing.setMatrixAt(i, dummy.matrix)
  }
  onDeckOuter.instanceMatrix.needsUpdate = true
  onDeckRing.instanceMatrix.needsUpdate = true
  scene.add(onDeckOuter, onDeckRing)

  // --- 6. Organic Layered Deep-Forest Horizon Treeline (low rolling midnight pines, never spiky cones!) ---
  if (!low) {
    const treeGeo = buildLayeredPineGeo(reg)
    const treeCount = 62
    const trees = new T.InstancedMesh(
      treeGeo,
      reg.mat(new T.MeshLambertMaterial({ color: 0xffffff })),
      treeCount,
    )
    let seed = 4421
    const nextR = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    for (let i = 0; i < treeCount; i++) {
      const frac = i / (treeCount - 1)
      const a = -Math.PI * 0.96 + frac * Math.PI * 1.92
      const r = 68 + nextR() * 20
      const wScale = 1.05 + nextR() * 0.85
      const hScale = 0.62 + nextR() * 0.48
      dummy.position.set(Math.sin(a) * r, -0.3, -Math.cos(a) * r)
      dummy.rotation.set(0, nextR() * Math.PI * 2, 0)
      dummy.scale.set(wScale, hScale, wScale)
      dummy.updateMatrix()
      trees.setMatrixAt(i, dummy.matrix)
      trees.setColorAt(i, tmpCol.setHex(i % 3 === 0 ? 0x092220 : i % 3 === 1 ? 0x06191a : 0x0c2c27))
    }
    trees.instanceMatrix.needsUpdate = true
    if (trees.instanceColor) trees.instanceColor.needsUpdate = true
    scene.add(trees)
  }

  // --- 7. Scoreboard Architectural Frame & Luminous Scoreboard Spill ---
  const crownBar = new T.Mesh(
    reg.geo(new T.BoxGeometry(16.2, 0.22, 0.32)),
    reg.mat(new T.MeshBasicMaterial({ color: 0xffdf7a })),
  )
  crownBar.position.set(0, 13.48, 0.08)
  sbGroup.add(crownBar)

  // Glowing side accent sponsor light strips flanking the jumbotron frame
  const wingStripGeo = reg.geo(new T.BoxGeometry(0.24, 5.8, 0.2))
  const wingMat = reg.mat(new T.MeshBasicMaterial({ color: 0x62f0cd }))
  for (const side of [-1, 1]) {
    const wing = new T.Mesh(wingStripGeo, wingMat)
    wing.position.set(side * 8.18, 9.7, 0.02)
    sbGroup.add(wing)
  }

  // Lush multi-layer luminous scoreboard aura radiating into the night sky around the jumbotron
  const sbHaloWarm = new T.Mesh(
    haloPlane,
    reg.mat(
      new T.MeshBasicMaterial({
        map: glowTex,
        color: 0xffdb82,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        fog: false,
      }),
    ),
  )
  sbHaloWarm.position.set(0, 9.7, -0.35)
  sbHaloWarm.scale.set(30, 16.5, 1)
  sbHaloWarm.renderOrder = 2
  sbGroup.add(sbHaloWarm)

  if (!low) {
    const sbHaloCool = new T.Mesh(
      haloPlane,
      reg.mat(
        new T.MeshBasicMaterial({
          map: glowTex,
          color: 0x4ad6ca,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          blending: T.AdditiveBlending,
          side: T.DoubleSide,
          fog: false,
        }),
      ),
    )
    sbHaloCool.position.set(0, 10.1, -0.65)
    sbHaloCool.scale.set(42, 24, 1)
    sbHaloCool.renderOrder = 1
    sbGroup.add(sbHaloCool)
  }

  // Visible luminous scoreboard spill washing down across centerfield bleachers & outer turf/track
  const bleacherSpill = new T.Mesh(
    haloPlane,
    reg.mat(
      new T.MeshBasicMaterial({
        map: glowTex,
        color: 0xffe49c,
        transparent: true,
        opacity: 0.30,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      }),
    ),
  )
  bleacherSpill.position.set(0, 6.4, -46.5)
  bleacherSpill.rotation.x = -Math.PI * 0.36
  bleacherSpill.scale.set(31, 18, 1)
  bleacherSpill.renderOrder = 2
  scene.add(bleacherSpill)

  const grassSpill = new T.Mesh(
    haloPlane,
    reg.mat(
      new T.MeshBasicMaterial({
        map: glowTex,
        color: 0x9cf5dc,
        transparent: true,
        opacity: 0.17,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
      }),
    ),
  )
  grassSpill.position.set(0, 0.014, -33.0)
  grassSpill.rotation.x = -Math.PI / 2
  grassSpill.scale.set(26, 16, 1)
  grassSpill.renderOrder = 1
  scene.add(grassSpill)

  return { setBrokenLights, shatterLight, update: updateLights, brokenCount, brokenIds }
}

/** Organic rounded multi-canopy evergreen cluster (eliminates harsh single-cone triangles!). */
function buildLayeredPineGeo(reg: ArtRegistry): T.BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const index: number[] = []
  const m = new T.Object3D()
  const nm = new T.Matrix3()
  const v = new T.Vector3()
  const puff = new T.IcosahedronGeometry(1, 1)

  const add = (x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    m.position.set(x, y, z)
    m.scale.set(sx, sy, sz)
    m.rotation.set(0, 0, 0)
    m.updateMatrix()
    nm.getNormalMatrix(m.matrix)
    const offset = positions.length / 3
    const { position, normal } = puff.attributes
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(m.matrix)
      positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(nm)
      normals.push(v.x, v.y, v.z)
    }
    const idx = puff.index
    if (idx) {
      for (let i = 0; i < idx.count; i++) index.push(offset + idx.getX(i))
    } else {
      for (let i = 0; i < position.count; i++) index.push(offset + i)
    }
  }

  // Rolling deep-forest deciduous/pine crown silhouette (~9-11m tall when scaled)
  add(0, 3.6, 0, 5.2, 3.9, 4.8)
  add(-2.4, 2.8, 0.6, 3.8, 3.0, 3.6)
  add(2.3, 3.0, -0.5, 3.9, 3.2, 3.6)
  add(0.2, 6.4, 0.1, 3.4, 3.1, 3.2)

  const geo = reg.geo(new T.BufferGeometry())
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setIndex(index)
  return geo
}

/** Builds one braced steel floodlight tower lattice + catwalk + luminaire hood visor. */
function buildTowerLatticeGeo(reg: ArtRegistry): T.BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const index: number[] = []
  const m = new T.Object3D()
  const nm = new T.Matrix3()
  const v = new T.Vector3()
  const cube = new T.BoxGeometry()

  const add = (x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) => {
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.set(rx, ry, rz, 'YXZ')
    m.updateMatrix()
    nm.getNormalMatrix(m.matrix)
    const offset = positions.length / 3
    const { position, normal } = cube.attributes
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(m.matrix)
      positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(nm)
      normals.push(v.x, v.y, v.z)
    }
    const idx = cube.index!
    for (let i = 0; i < idx.count; i++) index.push(offset + idx.getX(i))
  }

  for (const sign of [-1, 1]) {
    add(sign * 0.92, 10, 0, 0.19, 20.2, 0.28)
    for (let j = 0; j < 8; j++) {
      add(0, 1.25 + j * 2.5, 0, 0.1, 3.08, 0.11, 0, 0, sign * 0.62)
      add(0, 2.5 + j * 2.5, 0, 1.86, 0.12, 0.24)
    }
    add(sign * 2.4, 20.3, -0.42, 0.14, 2.6, 0.16, 0.24, 0, sign * 0.45)
  }
  add(0, 21.0, -0.05, 6.45, 2.78, 0.62, 0.32)
  add(0, 22.35, 0.56, 6.65, 0.14, 1.15, 0.32)
  add(0, 19.48, 0.54, 6.8, 0.13, 1.75)

  const geo = reg.geo(new T.BufferGeometry())
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setIndex(index)
  return geo
}

/** Builds the 11x5 warm/cool-white halide lamp array + twin red aviation beacon pips. */
function buildLampGridGeo(reg: ArtRegistry): T.BufferGeometry {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const index: number[] = []
  const m = new T.Object3D()
  const nm = new T.Matrix3()
  const v = new T.Vector3()
  const col = new T.Color()
  const cube = new T.BoxGeometry()

  const add = (hex: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0) => {
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.rotation.set(rx, 0, 0, 'YXZ')
    m.updateMatrix()
    nm.getNormalMatrix(m.matrix)
    col.setHex(hex)
    const offset = positions.length / 3
    const { position, normal } = cube.attributes
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(m.matrix)
      positions.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyNormalMatrix(nm)
      normals.push(v.x, v.y, v.z)
      colors.push(col.r, col.g, col.b)
    }
    const idx = cube.index!
    for (let i = 0; i < idx.count; i++) index.push(offset + idx.getX(i))
  }

  for (let y = -2; y <= 2; y++) {
    for (let x = -5; x <= 5; x++) {
      const dist = Math.hypot(x * 0.2, y * 0.4)
      const hex = dist < 0.72 ? 0xfff8e6 : dist < 1.15 ? 0xfff2d6 : 0xedf6ff
      add(hex, x * 0.535, 20.88 + y * 0.46, 0.42 + y * 0.15, 0.425, 0.348, 0.12, 0.32)
    }
  }
  add(0xff3b3b, -3.1, 22.65, 0.18, 0.22, 0.22, 0.22, 0)
  add(0xff3b3b, 3.1, 22.65, 0.18, 0.22, 0.22, 0.22, 0)

  const geo = reg.geo(new T.BufferGeometry())
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(index)
  return geo
}
