import * as THREE from 'three'
import { STOPS, contactZ, damp, lerp, smoothstep } from '../../../lib/layout'
import { bus, mascotScreen, walk } from '../../../lib/walk'
import type { SceneContext, SceneModule } from '../../types'
import bugUrl from '../bug.bin?url'
import { anyOf, bugAt, play, wrap } from '../cast'
import { loadFigure } from '../model'
import { createWords } from '../sprites'
import { ALARM, CHARGE_SECONDS, createBrain, type Mood } from './brain'
import { createBurst, createDust, createGround, createMark, createSparks } from './effects'
import { Gait } from './gait'
import { createIdle } from './idle'
import { createBugMaterial } from './material'
import { HOME, clearOfScreens, pathX, roomAt, sightNear } from './path'
import { clearPose, createRig, restPose } from './rig'
import { createWings } from './wings'

const HEAD_Y = 0.74, TOP_Y = 1.17
const CONTACT = STOPS.length - 1
const LONG_IDLE = 17
const HOVER_HEIGHT = 0.42
const JOKES = ['bug fixed!', '404', "it's a feature", 'works on my machine', 'git push', 'merge me', 'segfault?', 'semicolon;']
const LAUGHS = ['ha', 'hee', 'hi hi']
const { clamp } = THREE.MathUtils

export async function createMascot(ctx: SceneContext, reflections: THREE.Texture): Promise<SceneModule> {
  const { material, uniforms } = createBugMaterial(ctx.quality.tier, reflections)
  const figure = await loadFigure(bugUrl)
  figure.mesh.material = material
  figure.mesh.castShadow = figure.mesh.receiveShadow = ctx.quality.shadows
  figure.mesh.raycast = () => {}

  const group = new THREE.Group(), body = new THREE.Group()
  group.name = 'mascot'
  const touch = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.55, 4, 10).translate(0, 0.6, 0), new THREE.MeshBasicMaterial({ visible: false }))
  body.add(figure.mesh, touch)
  group.add(body)
  ctx.scene.add(group)

  const wings = createWings(figure.bone('torso'), { x: 0, y: 0.3, z: 0 })
  const ground = createGround(group), mark = createMark(group), dust = createDust(group), burst = createBurst(group), sparks = createSparks(group), words = createWords(group, [...JOKES, ...LAUGHS])
  const rig = createRig(figure), gait = new Gait(), idle = createIdle(), brain = createBrain()

  const pose = restPose(), arms = [pose.armL, pose.armR], feet = [gait.feet.L, gait.feet.R]

  // ---- state ----
  const pos = new THREE.Vector3(HOME.x, 0, HOME.z), last = pos.clone(), spot = new THREE.Vector3()
  const center = new THREE.Vector3(), top = new THREE.Vector3(), gaze = new THREE.Vector3()
  let camZ = NaN, approach = 0, floorZ = 0, mood: Mood = 'idle'
  let yaw = 0, yawSpeed = 0, spinFrom = 0, stride = 0, weave = 0, wag = 0, glance = 2, still = 0, wasMoving = false
  let sit = 0, height = 0, heightSpeed = 0, squash = 0, squashSpeed = 0, lastLift = 0, falling = 0
  let glow = 0, hover = 0, size = 1, scale = 1, scaleSpeed = 0, hoverSize = 2.1, wide = 1, viewHeight = 1, shiver = 0
  let blink = 2, longWait = 9, nextPuff = 0, laugh = 0, giggle = 0, wriggle = 0, nextLaugh = 0, sinceBurst = 99, nextJoke = 0

  const transformed = () => mood === 'glow'
  const tickle = (amount: number) => { if (transformed() && !walk.reduced) laugh = Math.min(1.6, laugh + amount) }
  ctx.addPick({
    object: touch,
    label: () => (transformed() ? 'Tickle' : brain.poked && mood === brain.mood ? 'Boo' : ''),
    onClick() {
      if (transformed()) { tickle(0.9); return }
      if (!brain.poked || walk.reduced) return
      play('squeak', pos, ctx.camera)
      words.say(JOKES[nextJoke++ % JOKES.length], { x: pos.x, y: TOP_Y * scale + 1, z: pos.z })
      brain.scare(camZ)
    },
    onRub: (amount) => tickle(amount * 1.6),
  })

  /** The bug's mark for the last scene: right of the last frame on wide screens, low and central on tall ones. */
  function placeSpot() {
    const narrow = 1 - wide, stop = STOPS[CONTACT]
    const eye = new THREE.Vector3(stop.pos[0], stop.pos[1], contactZ(narrow))
    const forward = new THREE.Vector3(...stop.look).sub(eye).normalize()
    const depth = lerp(4.3, 9.6, wide), tan = Math.tan(THREE.MathUtils.degToRad(ctx.camera.fov / 2))
    spot.copy(eye).addScaledVector(forward, depth)
    spot.x += lerp(0, 0.66, wide) * depth * tan * ctx.camera.aspect
    spot.y = 0
    floorZ = eye.z - 6
  }

  function enter(next: Mood, camera: THREE.Camera) {
    if (next === 'alarm') {
      play('alert', pos, camera)
      mark.pop(1.15)
      squashSpeed -= 3.4
      spinFrom = yaw
    }
    if (next === 'flee') { squashSpeed -= 1.8; nextPuff = 0; glance = 0.7 }
    if (next === 'idle' && mood === 'flee') heightSpeed = 1.3
    if (next === 'idle' && mood === 'follow') heightSpeed = 1.9
    if (next === 'charge') play('charge', pos, camera)
    if (next === 'mark') mark.hide()
    if (next === 'glow' && !walk.reduced) {
      play('transform', pos, camera)
      bus.emit('celebrate')
      burst.fire(center.set(pos.x, 0.9, pos.z), lerp(0.45, 1, wide))
      scaleSpeed = 14
      heightSpeed = height = 0
    }
    mood = next
  }

  function update(frame: Parameters<SceneModule['update']>[0]) {
    const { dt, time, camera, reduced, entered } = frame
    const cam = camera.position
    if (Number.isNaN(camZ)) camZ = cam.z
    const jumped = Math.abs(cam.z - camZ) > 12
    if (dt > 0 && !jumped) approach += ((camZ - cam.z) / dt - approach) * damp(14, dt)
    camZ = cam.z

    // ---- what it is doing ----
    const finale = walk.t > CONTACT - 0.2 && Math.abs(cam.z - contactZ(1 - wide)) < 2.5
    const there = Math.hypot(spot.x - pos.x, spot.z - pos.z) < 0.12
    if (reduced) brain.stand(cam.z, floorZ, finale)
    else if (entered) {
      brain.update(dt, cam.z, approach, floorZ, finale, there)
      if (brain.mood === 'charge' && brain.age >= CHARGE_SECONDS) brain.changed()
    }
    if (brain.mood !== mood) enter(brain.mood, camera)
    const onMark = mood === 'mark' || mood === 'charge' || mood === 'glow'

    // ---- where it is ----
    last.copy(pos)
    if (onMark) {
      const dx = spot.x - pos.x, dz = spot.z - pos.z, left = Math.hypot(dx, dz)
      const step = reduced || left < 0.02 ? left : Math.min(left, clamp(left * 7, 1.2, 9) * dt)
      if (left > 0) { pos.x += (dx / left) * step; pos.z += (dz / left) * step }
      brain.place(pos.z)
    } else {
      pos.z = brain.z
      stride += Math.abs(pos.z - last.z)
      weave += (((mood === 'flee' ? 0.8 : mood === 'lead' ? 0.3 : 0) * roomAt(pos.z)) - weave) * damp(4, dt)
      const line = clamp(pathX(pos.z, wide) + Math.sin(stride * 0.62) * weave * lerp(0.4, 1, wide), -1.45, 1.45)
      pos.x += (line - pos.x) * (reduced || jumped ? 1 : damp(brain.returning > 0 ? 2.4 : 7 + Math.abs(brain.speed) * 1.3, dt))
      pos.x = clearOfScreens(pos.x, pos.z)
    }
    const vx = dt > 0 && !jumped ? (pos.x - last.x) / dt : 0, vz = dt > 0 && !jumped ? (pos.z - last.z) / dt : 0
    const speed = Math.hypot(vx, vz)
    still = speed > 0.14 ? 0 : still + dt
    const moving = still < 0.1 && mood !== 'alarm' && mood !== 'charge' && mood !== 'glow'
    const sight = sightNear(pos.x, pos.z)
    if (wasMoving && !moving) idle.reset(!!sight)
    wasMoving = moving

    clearPose(pose)
    let lift = 0
    const idling = mood === 'idle' && !moving && !reduced && entered
    if (idling) lift = idle.play(dt, pose, !!sight, sit > 0.3)
    sit += ((idling && idle.still > LONG_IDLE ? 1 : 0) - sit) * damp(5, dt)
    pose.sit = sit

    // ---- heading ----
    const facing = Math.atan2(cam.x - pos.x, cam.z - pos.z)
    let wantYaw = facing
    if (moving) wantYaw = Math.atan2(vx * 0.8, vz)
    else if (idling && sight && idle.gaze === 'sight') wantYaw = facing + clamp(wrap(Math.atan2(sight[0] - pos.x, sight[2] - pos.z) - facing) * 0.55, -1.5, 1.5)
    const before = yaw
    if (reduced) yaw = wantYaw
    else if (mood === 'alarm') yaw = spinFrom + wrap(Math.PI - spinFrom) * smoothstep(ALARM.crouch, ALARM.land, brain.age)
    else yaw += wrap(wantYaw - yaw) * damp(moving ? 10 : 6, dt)
    yaw = wrap(yaw)
    const turn = dt > 0 ? wrap(yaw - before) / dt : 0
    const turnPush = clamp(turn - yawSpeed, -6, 6)
    yawSpeed = turn

    // ---- feet and body ----
    const airborne = mood === 'alarm' || mood === 'glow'
    const footfall = gait.update(dt, airborne ? 0 : (vx * Math.sin(yaw) + vz * Math.cos(yaw)) / scale, airborne ? 0 : turn)
    if (footfall && entered && moving) play('patter', pos, camera, { level: 0.5 + gait.run * 0.5 })
    const { swing, weight, run } = gait
    pose.crouch -= 0.012 * weight
    pose.lean += (0.07 + run * 0.24) * weight
    pose.twist += swing * 0.14
    pose.roll -= swing * 0.045 * (1 - run * 0.6)
    pose.headRoll += swing * 0.03
    pose.armL.swing -= swing * lerp(0.6, 1.25, run)
    pose.armR.swing += swing * lerp(0.6, 1.25, run)
    const breath = reduced ? 0 : Math.sin(time * 1.9)
    pose.crouch += breath * 0.004 * (1 - weight)
    if (idling) pose.headRoll += Math.sin(time * 0.7) * 0.07
    for (const arm of arms) {
      arm.bend += run * weight * 0.95
      arm.out += 0.06 * weight + run * weight * 0.25 + breath * 0.025
    }

    // Coming back to the visitor, the whole bug wags.
    wag += ((mood === 'follow' && moving ? 1 : 0) - wag) * damp(6, dt)
    const wagging = Math.sin(time * 15) * wag
    pose.twist += wagging * 0.26
    pose.roll += wagging * 0.07
    pose.shell += (0.13 + Math.sin(time * 30) * 0.07) * wag

    // ---- eyes and head ----
    gaze.copy(cam)
    if (moving) {
      glance -= dt
      if (glance < -0.65) glance = 1.4 + Math.random() * 2.2
      const lookingBack = glance < 0 || vz > 0 || mood === 'mark'
      if (!lookingBack) {
        if (sight && mood === 'lead') gaze.set(...sight)
        else gaze.set(pos.x + Math.sin(yaw) * 4, 0.9, pos.z + Math.cos(yaw) * 4)
      } else if (vz < 0) pose.twist += clamp(wrap(facing - yaw), -0.55, 0.55)
    } else if (idling && idle.gaze === 'sight' && sight) gaze.set(...sight)
    else if (idling && idle.gaze === 'around') gaze.set(pos.x + Math.sin(idle.age * 2.4) * 4, 1.9, cam.z)
    const gx = gaze.x - pos.x, gz = gaze.z - pos.z
    const headYaw = wrap(Math.atan2(gx, gz) - yaw - pose.twist)
    const headPitch = -Math.atan2(gaze.y - (pos.y + HEAD_Y * scale), Math.hypot(gx, gz))
    pose.headYaw = clamp(headYaw, -1.2, 1.2)
    pose.headPitch = clamp(headPitch, -0.55, 0.3) * 0.8
    pose.eyeYaw = clamp((headYaw - pose.headYaw) * 0.6 + headYaw * 0.18, -0.36, 0.36)
    pose.eyePitch = clamp(headPitch * 0.35, -0.25, 0.25)
    if (!reduced) {
      blink -= dt
      if (blink < -0.16) blink = Math.random() < 0.2 ? 0.12 : 2 + Math.random() * 3.2
      if (blink < 0) pose.lid = Math.max(pose.lid, Math.sin((-blink / 0.16) * Math.PI) ** 0.6)
      pose.lid = Math.max(pose.lid, smoothstep(24, 27, idle.still) * sit * 0.36)
    }

    // ---- alarm ----
    let panic = 0
    if (mood === 'alarm') {
      const u = clamp((brain.age - ALARM.crouch) / (ALARM.land - ALARM.crouch), 0, 1), jump = 4 * u * (1 - u)
      panic = smoothstep(0, 0.08, brain.age)
      lift += jump * 0.42
      pose.crouch -= smoothstep(0, 0.1, brain.age) * (1 - smoothstep(ALARM.crouch, ALARM.crouch + 0.06, brain.age)) * 0.075
      gait.scramble(time, jump)
      for (const arm of arms) { arm.out += jump * 1.5; arm.wag += Math.sin(time * 44) * 0.4 * jump }
      pose.headYaw = pose.headPitch = 0
    } else if (mood === 'flee') panic = 1 - smoothstep(0.35, 0.8, brain.age)
    pose.wide = panic
    if (panic > 0.4) pose.lid = 0
    if (mood === 'flee') {
      nextPuff -= dt
      if (nextPuff < 0 && brain.age < 0.62) { nextPuff = 0.09; dust.puff(pos.x, pos.z + 0.15, 1.25) }
    }
    if (idling && idle.still > 9 && sit < 0.1 && (longWait -= dt) < 0) { longWait = 14 + Math.random() * 10; mark.pop(1.2); heightSpeed = 1.5 }

    // ---- gathering light, then the change ----
    const charge = mood === 'charge' ? clamp(brain.age / CHARGE_SECONDS, 0, 1) : 0
    shiver += dt * lerp(30, 95, charge)
    const tremble = Math.sin(shiver) * charge
    glow += ((mood === 'glow' ? 1 : 0) - glow) * (reduced ? 1 : damp(mood === 'glow' ? 22 : 5, dt))
    const flicker = charge * 0.36 * (0.72 + 0.28 * Math.sin(shiver * 1.7) * Math.sin(shiver * 0.31))
    uniforms.uIgnite.value = Math.max(glow > 0.995 ? 1 : glow, flicker)
    pose.crouch -= smoothstep(0, 0.5, charge) * 0.085
    pose.roll += tremble * 0.06
    pose.lid = Math.max(pose.lid, smoothstep(0.1, 0.4, charge) * 0.8)
    pose.headPitch += charge * 0.3
    for (const arm of arms) { arm.bend += charge * 1.1; arm.swing += charge * 0.5 }

    // ---- ticklish firefly ----
    laugh = Math.max(0, laugh - 1.05 * dt)
    const wantGiggle = transformed() ? Math.min(1, laugh * 1.5) : 0
    giggle += (wantGiggle - giggle) * damp(wantGiggle > giggle ? 14 : 5, dt)
    wriggle += dt * (14 + 7 * giggle)
    sinceBurst += dt
    if (transformed() && laugh > 0.12 && (nextLaugh -= dt) < 0) {
      nextLaugh = 0.16 + Math.random() * 0.2
      const s = Math.random() < 0.5 ? -1 : 1
      words.say(anyOf(LAUGHS), { x: pos.x + s * (0.3 + Math.random() * 0.3) * scale, y: pos.y + 0.8 * scale, z: pos.z + 0.4, size: 0.19 * scale, seconds: 0.95, rise: 0.6, drift: s * 0.35 })
      play('giggle', pos, camera)
    }
    if (laugh > 1.25 && sinceBurst > 3.5) {
      sinceBurst = 0
      burst.fire(center, lerp(0.4, 0.8, wide))
      scaleSpeed += 7
      bus.emit('celebrate')
    }

    if (glow > 0.01) {
      const w1 = Math.sin(wriggle), w2 = Math.sin(wriggle * 0.63 + 1)
      pose.shell = Math.max(pose.shell, glow)
      for (let i = 0; i < 2; i++) {
        const arm = arms[i], k = i * 1.3
        arm.out += (1.2 + breath * 0.09 + Math.sin(time * 2.3 + k) * 0.06 + Math.sin(wriggle + k * 2) * 0.45 * giggle) * glow
        arm.swing += 0.25 * glow
      }
      for (let i = 0; i < 2; i++) {
        const foot = feet[i], k = i * Math.PI
        const kick = Math.sin(wriggle + k) * giggle
        foot.z += (-0.03 + (reduced ? 0 : Math.sin(time * 1.9 + k * 0.4) * 0.022) + kick * 0.1) * glow
        foot.y += (-0.012 + Math.max(0, kick) * 0.06) * glow
        foot.pitch += (0.5 - kick * 0.5) * glow
      }
      pose.roll += (w1 * 0.13 + clamp(-vx * 0.06, -0.2, 0.2)) * giggle
      pose.twist += w2 * 0.3 * giggle
      pose.lean += (0.1 * w2 - 0.12) * giggle
      pose.headPitch -= (0.42 + w2 * 0.12) * giggle
      pose.headRoll += w2 * 0.2 * giggle
      pose.lid = Math.max(pose.lid, smoothstep(0.25, 0.7, giggle))
    }
    uniforms.uSqueeze.value = smoothstep(0.3, 0.7, giggle)
    uniforms.uBlush.value = giggle
    uniforms.uOpen.value = Math.max(0.5 * glow, giggle * (0.85 + 0.15 * Math.sin(wriggle * 1.3)), panic * 0.55)
    uniforms.uPupil.value = lerp(0.56, 0.3, panic)
    wings.update(smoothstep(0.1, 0.9, glow), reduced ? 0.2 : Math.sin(time * 46) * glow)

    // ---- off the floor, and landing ----
    if (height > 0 || heightSpeed > 0) {
      heightSpeed -= 9.8 * dt
      height += heightSpeed * dt
      if (height <= 0) height = heightSpeed = 0
    }
    lift += height
    if (lift > 0.005) falling = Math.max(0, (lastLift - lift) / Math.max(dt, 0.001))
    else if (falling > 0) { if (!reduced && glow < 0.1) squashSpeed -= Math.min(3, falling * 0.9); falling = 0 }
    lastLift = lift
    hover += ((mood === 'glow' ? 1 : 0) - hover) * (reduced ? 1 : damp(mood === 'glow' ? 7 : 4, dt))
    const bobbing = reduced ? 0 : (Math.sin(time * 1.9) * 0.07 + Math.abs(Math.sin(wriggle * 0.5)) * 0.09 * giggle) * hover
    pos.y = (HOVER_HEIGHT * lerp(0.3, 1, wide)) * hover + bobbing

    squashSpeed += (-squash * 340 - squashSpeed * 17) * dt
    squash = clamp(squash + squashSpeed * dt, -0.24, 0.22)
    const stretch = 1 + squash - charge * 0.13 + clamp(lift * 0.35, 0, 0.13) + (gait.bounce - 0.03) * 0.5 * run
    const wantScale = lerp(size, hoverSize, mood === 'glow' ? 1 : 0)
    if (reduced) scale = wantScale
    else {
      scaleSpeed += ((wantScale - scale) * 190 - scaleSpeed * 13) * dt
      scale = Math.max(size * 0.6, scale + scaleSpeed * dt)
    }

    // ---- write the pose ----
    const up = (lift + gait.bounce) * scale, thin = 1 / Math.sqrt(stretch)
    group.visible = touch.visible = pos.z < cam.z + 1 && cam.z - pos.z < 170
    body.position.set(pos.x + tremble * 0.03, pos.y + up, pos.z)
    body.rotation.set(0, yaw, 0)
    body.scale.set(scale * thin, scale * stretch, scale * thin)
    // The hips ride the bounce; a planted foot must not, so take the bounce back out of its target.
    if (lift < 0.005 && glow < 0.05) { gait.feet.L.y -= gait.bounce; gait.feet.R.y -= gait.bounce }
    rig.apply(pose, gait.feet, dt, clamp(-heightSpeed * 2 + gait.bounce * 60 * run - speed * 2.2 * weight + tremble * 40, -60, 60), clamp(turnPush * 9 + turn * 3 + wagging * 60 + Math.sin(wriggle) * 50 * giggle, -70, 70))

    ground.update(pos.x, pos.z, pos.y + up, Math.max(glow, flicker), scale)
    mark.update(dt, pos.x, pos.y + up + TOP_Y * scale * stretch, pos.z, scale)
    dust.update(dt, frame.night)
    burst.update(dt)
    words.update(dt)
    center.set(pos.x, pos.y + 0.55 * scale, pos.z)
    sparks.update(reduced ? 1 : dt, reduced ? 0 : time, charge, glow, center, scale)
    bugAt.copy(pos)

    // ---- tell the page where the speech bubble goes ----
    top.set(pos.x, pos.y + (TOP_Y + 0.05) * scale, pos.z).project(camera)
    mascotScreen.x = (top.x * 0.5 + 0.5) * innerWidth
    mascotScreen.y = (0.5 - top.y * 0.5) * viewHeight
    mascotScreen.scale = scale
    mascotScreen.opacity = group.visible && entered && Math.abs(top.x) < 1.1 ? 1 : 0
    mascotScreen.finale = mood === 'glow' && (reduced || brain.age > 0.7)
  }

  return {
    update,
    resize(width, height) {
      viewHeight = height
      wide = smoothstep(0.6, 1.15, width / height)
      size = lerp(0.86, 1, wide)
      hoverSize = lerp(0.78, 2.1, wide)
      placeSpot()
    },
  }
}
