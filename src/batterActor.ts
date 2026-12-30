import * as T from 'three'
import type { HumanoidRig } from '../art/geometry'
import type { ArtRegistry } from '../art/textures'
import { BALL_RADIUS, type BallWeight, type Vec } from './contracts'

const { lerp, smoothstep, clamp } = T.MathUtils
const grip = .21, sweet = 1.08, radius = .087
const bendAt = (y:number) => Math.max(0,(y-.36)/.92)**2

// Rings are dense through the taper so the grain and the shadow bend with the bat.
function makeBat(reg:ArtRegistry, low:boolean) {
  const rings = [
    [0,0],[.065,0],[.065,.04],[.038,.06],[.037,.34],[.04,.37],[.04,.39],
    [.045,.46],[.052,.55],[.06,.64],[.068,.73],[.076,.82],[.082,.91],
    [radius,1],[radius,sweet],[radius,1.16],[radius,1.19],[radius,1.21],[.08,1.26],[.06,1.28],[0,1.28],
  ]
  const geometry = reg.geo(new T.LatheGeometry(rings.map(([r,y])=>new T.Vector2(r,y)), low ? 9 : 16))
  const position = geometry.getAttribute('position') as T.BufferAttribute
  position.setUsage(T.DynamicDrawUsage)
  const rest = position.clone()
  const tint = new T.Color()
  const colors = new T.BufferAttribute(new Float32Array(position.count*3),3)
  for (let i=0;i<position.count;i++) {
    const y = rest.getY(i)
    const wrap = y>.05 && y<.35
    const stripe = y>.36 && y<.4 || y>1.15 && y<1.20
    tint.setHex(wrap ? 0x17253a : stripe ? 0xb74020 : y<.05 ? 0xeaa43a : 0xffcc89)
    tint.multiplyScalar(.93+.07*Math.sin(Math.floor(i/rings.length)*4.1))
    colors.setXYZ(i,tint.r,tint.g,tint.b)
  }
  geometry.setAttribute('color',colors)
  const bat = new T.Mesh(geometry,reg.mat(low ? new T.MeshLambertMaterial({vertexColors:true})
    : new T.MeshStandardMaterial({vertexColors:true,roughness:.32})))
  bat.castShadow = !low
  bat.name = 'Barrel'
  bat.rotation.order = 'YXZ'
  // Pre-allocated luminous sweet-spot impact flash sleeve (shown briefly on squared/clean-exit contact)
  const flashMat = reg.mat(new T.MeshBasicMaterial({
    color:0xfff6b8,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,
  }))
  const barrelFlash = new T.Mesh(
    reg.geo(new T.CylinderGeometry(radius*1.26,radius*1.04,.46,low ? 8 : 14,1,true)),
    flashMat,
  )
  barrelFlash.position.y = sweet-.04
  barrelFlash.visible = false
  bat.add(barrelFlash)
  let prior = 0
  function flex(bend:number) {
    const snapped = Math.abs(bend) < 1e-4 ? 0 : bend
    if (prior === snapped) return
    prior = snapped
    for (let i=0;i<position.count;i++) position.setX(i,rest.getX(i)-snapped*bendAt(rest.getY(i)))
    position.needsUpdate = true
    geometry.computeVertexNormals()
  }
  return {bat,flex,barrelFlash,flashMat}
}

export function createBatterActor(rig:HumanoidRig, reg:ArtRegistry, low:boolean) {
  const {root,body,head,leftLeg,rightLeg,leftArm,rightArm} = rig
  const {bat,flex,barrelFlash,flashMat} = makeBat(reg,low)
  root.add(bat)
  const hands = new T.Vector3(), axis = new T.Vector3(), palm = new T.Vector3()
  const hip = new T.Vector3(0,.84,0)
  const target = new T.Vector3()
  const normal = new T.Vector3()
  const barrel = new T.Vector3()
  const invBody = new T.Quaternion()
  let press = 0, tilt = 0, mass = 0, yaw = 0, hitClean = false, hitQuality = 0
  const plant = new T.Vector3()

  function hold(arm:T.Group, distance:number) {
    target.copy(hands).addScaledVector(axis,distance).sub(body.position)
      .applyQuaternion(invBody).sub(arm.position)
    // Glove centers in the baked rig sit just ahead of the wrist.
    arm.scale.y = Math.sqrt(Math.max(.001,target.lengthSq()-.057**2))/.575
    palm.set(0,-.575*arm.scale.y,.057).normalize()
    arm.quaternion.setFromUnitVectors(palm,target.normalize())
  }

  function pose(pitch:number, twist:number, roll:number, sink:number, shift:number) {
    body.rotation.set(pitch,twist,roll,'YXZ')
    body.position.copy(hip).applyQuaternion(body.quaternion).negate()
    body.position.y += hip.y-sink
    body.position.x += shift
    invBody.copy(body.quaternion).invert()
  }

  // The live ball can be almost two metres early or late. Solve for a tangent
  // to the bowed barrel, in stance space, on the event tick. Keep that plant
  // through the finish even as the ball leaves at full speed.
  function strike(ball:Vec, weight:BallWeight, power:number, quality:number, cleanExit = false) {
    mass = (weight-8)/8
    hitClean = cleanExit
    hitQuality = quality
    press = (.58+.42*mass)*power*(.55+.45*quality)*(cleanExit ? 1.18 : 1)
    yaw = Math.atan2(-ball.z,1.38)
    const bend = .19*press
    const slope = 2*bend*(sweet-.36)/.92**2
    const gap = (BALL_RADIUS+radius-.009)/Math.hypot(1,slope)
    pose(.42,0,0,.115,0)
    hands.set(0,1.36,.51).applyQuaternion(body.quaternion).add(body.position)
    tilt = Math.acos(clamp((ball.y-hands.y)/(sweet-grip+slope*gap),-1,1))
    normal.set(-1,-slope*Math.cos(tilt),-slope*Math.sin(tilt)).multiplyScalar(gap)
    plant.set(-bend*bendAt(sweet),0,(sweet-grip)*Math.sin(tilt)).add(hands).sub(normal)
    plant.y = 0
    root.rotation.y = Math.PI/2+yaw
    plant.applyQuaternion(root.quaternion).negate()
    plant.x += ball.x
    plant.z += ball.z
    return normal.setLength(BALL_RADIUS).applyQuaternion(root.quaternion).add(ball)
  }

  function animate(ball:Vec, tick:number, lean:number, coil:number, age:number, hit:boolean, braveDodge = 0) {
    const swing = age < .4
    const dodge = hit ? 0 : clamp(braveDodge, 0, 1)
    const approach = smoothstep(ball.z,-13,-4)
    const breath = .02*Math.sin(tick*.048)*(1-coil)*(1-dodge)
    const load = (.12*approach+.25*lean+.36*coil)*(1-dodge)
    // A miss gets the full downswing. On contact time zero IS compression.
    const down = !swing || dodge > .15 ? 0 : hit ? 1 : smoothstep(age,0,.065)
    const elapsed = Math.max(0,age-(hit ? 0 : .065))
    const recover = swing && !hit ? smoothstep(elapsed,.18,.335) : 0
    const drive = down*(1-recover)
    const recoil = hit && swing ? press*Math.exp(-elapsed*22)*Math.sin(elapsed*76) : 0
    const follow = swing ? smoothstep(elapsed,0,hit ? .089+.052*mass : .107) : 0
    const finish = follow*drive
    const lag = hit ? .19*press*Math.exp(-elapsed*24)*Math.cos(elapsed*91) : 0
    const settle = hit ? smoothstep(elapsed,.09,.15) : 0
    if (hit) {
      root.rotation.y = Math.PI/2+yaw
      root.position.copy(plant)
    } else {
      root.rotation.y = Math.PI/2
      root.position.set(-1.43+lean*.12-dodge*.06,0,.27+.26*lean*(1-dodge)*clamp(ball.z/1.65,-1,1))
    }
    const basePitch = lerp(.15+.18*load,.42,drive)-.27*finish-.1*recoil
    const baseTwist = (-.2-load)*(1-drive)+1.08*finish-.22*recoil
    const baseRoll = -.06*coil*(1-drive)+.16*finish+.1*recoil
    const baseSink = lerp(.045+.078*load-breath,.115,drive)+.06*recoil-.08*finish
    const baseShift = -.075*coil*(1-drive)+.15*finish-.091*recoil
    pose(
      lerp(basePitch, -.64, dodge),
      lerp(baseTwist, .62, dodge),
      lerp(baseRoll, -.22, dodge),
      lerp(baseSink, .135, dodge),
      lerp(baseShift, -.04, dodge),
    )
    body.position.z -= .18*dodge
    head.rotation.set(
      lerp(.11-.18*drive+.18*recoil, .22, dodge),
      1.27-body.rotation.y-yaw*drive*(hit ? 1 : 0)-.32*dodge,
      lerp(-.11*recoil-.12*finish, .16, dodge),
    )
    // Counter-rotate the legs about the hips, keeping the front spike planted.
    leftLeg.position.x = -.21
    rightLeg.position.x = .21
    leftLeg.quaternion.copy(invBody)
    rightLeg.quaternion.copy(invBody)
    leftLeg.rotateZ(-.35-.22*finish+.09*recoil-.14*dodge)
    leftLeg.rotateX(.14+.41*finish+.26*dodge)
    rightLeg.rotateZ(.31+.18*drive-.14*finish+.12*dodge)
    rightLeg.rotateX(-.6*coil*(1-drive)-.14*recoil-.28*dodge)
    rightLeg.rotateY(.28+.4*finish-.18*dodge)

    hands.set(
      lerp(-.09*(1-drive)+.08*finish, -.18, dodge),
      lerp(1.36+.14*(1-drive)+.29*finish-.06*recoil, 1.56, dodge),
      lerp(.51-.05*(1-drive)-.05*finish, .18, dodge),
    ).applyQuaternion(body.quaternion).add(body.position)
    const waggle = .074*Math.sin(tick*.082)*(1-drive)*(1-coil)*(1-dodge)
    const lift = lerp(hit ? tilt : 2.22,.78+.24*settle,follow)
    bat.rotation.set(
      lerp(lerp(.67+.32*load+waggle,lift,drive), .36, dodge),
      lerp(lerp(-2.03-.36*load+waggle,2.42*follow-.32*recoil,drive), -1.08, dodge),
      .28*dodge,
    )
    axis.set(0,1,0).applyQuaternion(bat.quaternion)
    bat.position.copy(hands).addScaledVector(axis,-grip)
    flex(lag)
    // Crisp luminous barrel flash on contact (blazing gold-white on squared/cleanExit, cool silver flash on standard hits)
    const flashDur = hitClean ? .16 : .10
    const showFlash = hit && swing && elapsed < flashDur
    barrelFlash.visible = showFlash
    if (showFlash) {
      const fFade = 1 - elapsed / flashDur
      const hot = hitClean || hitQuality >= .72
      flashMat.color.setHex(hitClean ? 0xffffff : hot ? 0xffe46b : 0xd6eeff)
      flashMat.opacity = fFade * fFade * (hitClean ? .95 : hot ? .74 : .45)
      const s = 1 + (1 - fFade) * (hitClean ? .55 : .24)
      barrelFlash.scale.set(s, 1, s)
    }
    hold(leftArm,.085)
    hold(rightArm,-.085)
    barrel.set(-lag*bendAt(sweet),sweet,0)
    bat.localToWorld(barrel)
    return barrel
  }

  function release() {
    bat.visible = false
    barrelFlash.visible = false
    hitClean = false
    hitQuality = 0
    leftArm.scale.y = rightArm.scale.y = 1
    body.position.x = body.position.z = 0
    body.rotation.order = 'XYZ'
  }
  return {bat,strike,animate,release}
}
