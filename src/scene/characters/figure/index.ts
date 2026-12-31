import * as THREE from 'three'
import { site } from '../../../content/site'
import { STATUE, STOPS, damp, lerp, smoothstep } from '../../../lib/layout'
import { walk } from '../../../lib/walk'
import type { SceneContext, SceneModule } from '../../types'
import { NO_MIRROR } from '../../environment/mirror'
import { anyOf, bugAt, play, wrap } from '../cast'
import figureUrl from '../figure.bin?url'
import { loadFigure } from '../model'
import { createWords } from '../sprites'
import { createFigureMaterial } from './material'
import { REACH, clearPose, copyReach, createRig, mixReach, restPose } from './rig'

const PLINTH_HEIGHT = 0.05, PLINTH_RADIUS = 0.5
const MODEL_HEIGHT = 1.8, EYE_HEIGHT = 1.564
const ABOUT = STOPS.findIndex((s) => s.id === 'about')
/** The greeting, in seconds: hand to the glasses, pull them down, wave, glasses back up. */
const HELLO = { touch: 0.36, lowered: 0.76, wave: 1.1, done: 2.6, end: 3.15 } as const
/** Beyond this he is a few pixels tall and stands still. */
const FAR = 40
/** Head yaw limit, and how far past it the visitor may go before he gives up looking. */
const NECK_LIMIT = 0.8, GIVE_UP = 2.3
const { clamp } = THREE.MathUtils

function createPlinth(shadows: boolean) {
  const r = PLINTH_RADIUS, h = PLINTH_HEIGHT
  const profile = [[r - 0.02, 0], [r - 0.02, 0.02], [r, 0.022], [r, h - 0.012], [r - 0.012, h], [0, h]].map(([x, y]) => new THREE.Vector2(x, y))
  const disc = new THREE.Mesh(new THREE.LatheGeometry(profile, 72), new THREE.MeshStandardMaterial({ color: '#cfccc5', roughness: 0.6 }))
  disc.receiveShadow = shadows
  const light = new THREE.Mesh(
    new THREE.CylinderGeometry(r - 0.016, r - 0.016, 0.016, 72, 1, true).translate(0, 0.011, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.93, 0.45) }),
  )
  return [disc, light]
}

/** Umair in the entrance hall: notices visitors, lowers his sunglasses to say hello, and is ticklish. */
export async function createFigure(ctx: SceneContext, reflections: THREE.Texture): Promise<SceneModule> {
  const figure = await loadFigure(figureUrl)
  const { material, uniforms } = createFigureMaterial(ctx.quality.tier, reflections, figure.rest)
  const mesh = figure.mesh, details = figure.details!
  const size = (STATUE.height - PLINTH_HEIGHT) / MODEL_HEIGHT
  for (const part of [mesh, details]) {
    part.material = material
    part.receiveShadow = ctx.quality.shadows
    part.raycast = () => {}
    part.scale.setScalar(size)
    part.position.y = PLINTH_HEIGHT
  }
  mesh.castShadow = ctx.quality.shadows
  details.layers.set(NO_MIRROR)

  const group = new THREE.Group(), body = new THREE.Group()
  group.name = 'figure'
  group.position.set(...STATUE.pos)
  const touch = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.35, 4, 10).translate(0, STATUE.height / 2, 0), new THREE.MeshBasicMaterial({ visible: false }))
  body.add(mesh, details, touch)
  group.add(body, ...createPlinth(ctx.quality.shadows))
  ctx.scene.add(group)
  const words = createWords(ctx.scene, [...site.figure.hello, ...site.figure.tickled])

  const rig = createRig(figure), left = copyReach(REACH.hold), right = copyReach(REACH.hang)
  const pose = restPose(), hands = [left, right]
  const at = new THREE.Vector3(), face = new THREE.Vector3()

  let yaw: number = STATUE.rotationY, headYaw = 0, headPitch = 0, eyeYaw = 0, eyePitch = 0
  let settled = 0, greeted = false, greeting: number = HELLO.end, posed = false
  let laugh = 0, giggle = 0, shake = 0, nextWord = 0
  let blink = 2, glance = 7, glanceAtBug = false, smile = 0.35, open = 0

  const tickle = (amount: number) => {
    if (laugh < 0.15) nextWord = Math.min(nextWord, 0.12)
    laugh = Math.min(1.7, laugh + amount)
  }
  ctx.addPick({ object: touch, label: 'Tickle', onClick: () => tickle(1.1), onRub: (amount) => tickle(amount * 1.6) })

  function update({ dt, time, camera, narrow, reduced, entered }: Parameters<SceneModule['update']>[0]) {
    const cam = camera.position
    const z = STATUE.pos[2]
    group.visible = cam.z < 34 && cam.z > z - 1.2
    touch.visible = group.visible
    words.update(dt)
    if (!group.visible) {
      greeted = greeted && cam.z < 6 && cam.z > z - 12
      return
    }
    if (posed && cam.z - z > FAR) return
    posed = true
    group.position.x = lerp(STATUE.pos[0], STATUE.pos[0] * 0.75, narrow)
    const { x } = group.position
    at.set(x, 1.5, z)

    // ---- facing the visitor ----
    const toVisitor = Math.atan2(cam.x - x, cam.z - z)
    if (cam.z - z > 1.5) yaw += wrap(toVisitor - yaw) * (reduced ? 1 : damp(4, dt))
    body.rotation.y = yaw

    // ---- the visitor has arrived ----
    settled = Math.abs(walk.t - ABOUT) < 0.4 && walk.speed < 0.35 ? settled + dt : 0
    if (cam.z > 6) greeted = false
    if (!greeted && settled > 0.12 && entered && !reduced) {
      greeted = true
      greeting = 0
    }
    if (greeting < 0.5 && greeting + dt >= 0.5) words.say(anyOf(site.figure.hello), { x, y: STATUE.height + 0.2, z, size: 0.27, seconds: 2.7, rise: 0.14 })
    greeting = Math.min(HELLO.end, greeting + dt)
    const lowered = smoothstep(HELLO.touch + 0.04, HELLO.lowered, greeting) * (1 - smoothstep(HELLO.done + 0.12, HELLO.end - 0.1, greeting))
    const reaching = smoothstep(0, HELLO.touch, greeting), waving = smoothstep(HELLO.lowered, HELLO.wave, greeting)
    const ended = smoothstep(HELLO.done, HELLO.end - 0.1, greeting), wave = waving * (1 - ended)

    // ---- tickled ----
    laugh = Math.max(0, laugh - 0.8 * dt)
    const wantGiggle = reduced ? 0 : Math.min(1, laugh * 1.4)
    giggle += (wantGiggle - giggle) * damp(wantGiggle > giggle ? 12 : 4.5, dt)
    shake += dt * (12 + 6 * Math.min(1, laugh))
    if (laugh > 0.15 && !reduced && (nextWord -= dt) < 0) {
      nextWord = 0.85 + Math.random() * 0.35
      const s = Math.random() < 0.5 ? -1 : 1
      words.say(anyOf(site.figure.tickled), { x: x + s * 0.34, y: STATUE.height - 0.12, z: z + 0.2, size: 0.17, seconds: 1.4, rise: 0.5, drift: s * 0.18 })
      play('chuckle', at, camera)
    }

    // ---- where to look ----
    face.set(x, PLINTH_HEIGHT + EYE_HEIGHT * size, z)
    const idleTime = reduced ? 0 : time
    let wantYaw = wrap(toVisitor - yaw), wantPitch = -Math.atan2(cam.y - face.y, Math.hypot(cam.x - x, cam.z - z))
    if (Math.abs(wantYaw) > GIVE_UP) wantYaw = wantPitch = 0
    glance -= dt
    if (glance < -1.5) { glance = 5 + Math.random() * 5; glanceAtBug = !glanceAtBug }
    if (glance < 0 && settled > 3 && giggle < 0.1 && wave < 0.1 && !reduced) {
      if (glanceAtBug) {
        wantYaw = wrap(Math.atan2(bugAt.x - x, bugAt.z - z) - yaw)
        wantPitch = Math.atan2(face.y - 0.7, Math.hypot(bugAt.x - x, bugAt.z - z))
      } else { wantYaw = 0.6; wantPitch = 0.55 }
    }
    const aimYaw = clamp(wantYaw, -NECK_LIMIT, NECK_LIMIT), aimPitch = clamp(wantPitch, -0.4, 0.5)
    headYaw += (aimYaw - headYaw) * (reduced ? 1 : damp(5.5, dt))
    headPitch += (aimPitch - headPitch) * (reduced ? 1 : damp(5.5, dt))
    eyeYaw += (clamp(wantYaw - headYaw, -0.42, 0.42) - eyeYaw) * damp(20, dt)
    eyePitch += (clamp(wantPitch - headPitch, -0.3, 0.3) - eyePitch) * damp(20, dt)

    // ---- pose ----
    clearPose(pose)
    const slow = idleTime * 0.62, breath = Math.sin(idleTime * 1.7)
    pose.shiftX = Math.sin(slow) * 0.02
    pose.shiftY = -Math.abs(Math.sin(slow)) * 0.004
    pose.tilt = Math.sin(slow) * -0.02
    pose.twist = Math.sin(idleTime * 0.41) * 0.035
    pose.breath = breath * 0.014
    pose.shrug = breath * 0.0028
    pose.neckYaw = headYaw * 0.4 + Math.sin(idleTime * 0.53) * 0.025
    pose.headYaw = headYaw * 0.6 - pose.twist
    pose.neckPitch = headPitch * 0.4
    pose.headPitch = headPitch * 0.6 + Math.sin(idleTime * 0.9) * 0.014
    pose.headRoll = Math.sin(idleTime * 0.47 + 1) * 0.03
    pose.eyeYaw = eyeYaw
    pose.eyePitch = eyePitch
    if (!reduced) {
      blink -= dt
      if (blink < -0.17) blink = Math.random() < 0.15 ? 0.1 : 2 + Math.random() * 3
      if (blink < 0) pose.lid = Math.sin((-blink / 0.17) * Math.PI) ** 0.6
    }

    mixReach(left, REACH.hold, 1)
    mixReach(right, REACH.hang, 1)
    right.wrist.z += Math.sin(slow + 0.5) * 0.012

    pose.peek = lowered
    if (greeting < HELLO.end) {
      const beat = Math.sin((greeting - HELLO.wave) * Math.PI * 2 * 2.3) * wave
      const swing = Math.sin(reaching * Math.PI) + Math.sin(waving * Math.PI) * 0.5 + Math.sin(ended * Math.PI)
      mixReach(right, REACH.glasses, reaching)
      right.wrist.y -= lowered * 0.045 * (1 - waving)
      mixReach(right, REACH.wave, waving)
      right.wrist.x += beat * 0.045
      right.fingers.x += beat * 0.34
      mixReach(right, REACH.hang, ended)
      right.wrist.z += swing * 0.08
      right.fingers.normalize()
      const lively = reaching * (1 - ended)
      pose.shrug += 0.012 * lively
      pose.tilt += 0.045 * wave
      pose.headRoll += 0.08 * wave + beat * 0.02
      pose.headPitch += 0.1 * lowered - 0.09 * Math.sin(ended * Math.PI)
      pose.brow += 0.011 * lowered
      pose.lid = Math.max(pose.lid, 0.1 * lowered)
    }

    if (giggle > 0.002) {
      const g = giggle, fast = Math.sin(shake), sway = Math.sin(shake * 0.21)
      pose.bend += (0.3 + sway * 0.1 + fast * 0.035) * g
      pose.shiftZ -= 0.045 * g
      pose.shiftY += (-0.012 + fast * 0.004) * g
      pose.shiftX += sway * 0.02 * g
      pose.tilt += Math.sin(shake * 0.17 + 1) * 0.1 * g
      pose.shrug += (0.028 + fast * 0.007) * g
      pose.hug = smoothstep(0, 1, g)
      mixReach(left, REACH.hug, pose.hug)
      mixReach(right, REACH.belly, pose.hug)
      for (const r of hands) r.wrist.z += Math.sin(pose.hug * Math.PI) * 0.1 + fast * 0.004 * g
      pose.headPitch += (-0.42 - sway * 0.16 + fast * 0.04) * g
      pose.headRoll += Math.sin(shake * 0.27) * 0.16 * g
      pose.headYaw *= 1 - 0.5 * g
      pose.lid = Math.max(pose.lid, smoothstep(0.25, 0.7, g))
      pose.brow += 0.01 * g
      pose.browTilt += 0.22 * g
      pose.askew += (0.13 + Math.sin(shake * 0.5) * 0.035) * g
      pose.peek = Math.max(pose.peek, (0.22 + Math.abs(fast) * 0.1) * g)
    }
    rig(pose, left, right)

    smile += (Math.max(settled > 0 ? 0.7 : 0.5, lowered, giggle) - smile) * damp(9, dt)
    open += (Math.max(lowered * 0.5, giggle * (0.8 + 0.2 * Math.sin(shake * 0.5))) - open) * damp(16, dt)
    uniforms.uSmile.value = smile
    uniforms.uOpen.value = open < 0.03 ? 0 : open
    uniforms.uBlush.value = giggle
    uniforms.uSqueeze.value = smoothstep(0.3, 0.75, giggle)
    uniforms.uWide.value = lowered
  }
  return { update }
}
