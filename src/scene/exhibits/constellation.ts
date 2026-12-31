import * as THREE from 'three'
import { SKILLS, damp, lerp, smoothstep } from '../../lib/layout'
import { bus, skillScreen, type ScreenPoint } from '../../lib/walk'
import type { Frame, SceneContext } from '../types'
import { placeSkills, type SkillSpot } from './skillLayout'

type Node = SkillSpot & {
  now: THREE.Vector3
  /** 0 = at rest, 1 = singled out, and how far it has faded because another one is. */
  lit: number; dim: number; fade: number
  screen: ScreenPoint
}

const REST = new THREE.Color('#8b95a9')
const LIT = new THREE.Color('#3f6dff')
const DIM = new THREE.Color('#c4c8cf')
const LINE = new THREE.Color('#5d6880')

export function createConstellation(parent: THREE.Object3D, ctx: SceneContext) {
  const { spots, links } = placeSkills()
  const nodes = spots.map((s): Node => ({
    ...s, now: s.wide.clone(), lit: 0, dim: 0, fade: 0, screen: { x: 0, y: 0, scale: 1, opacity: 0 },
  }))
  const group = new THREE.Group()
  parent.add(group)

  const detail = ctx.quality.tier === 'high' ? 24 : 14
  const spheres = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, detail, detail / 2),
    new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.05 }),
    nodes.length,
  )
  spheres.castShadow = ctx.quality.shadows
  spheres.frustumCulled = false
  const matrix = spheres.instanceMatrix.array as Float32Array
  const tint = new THREE.Color()
  nodes.forEach((n, i) => { spheres.setColorAt(i, REST); skillScreen.set(n.label, n.screen) })

  const geometry = new THREE.BufferGeometry()
  const linePosition = new THREE.BufferAttribute(new Float32Array(links.length * 6), 3)
  const lineColor = new THREE.BufferAttribute(new Float32Array(links.length * 8), 4)
  geometry.setAttribute('position', linePosition)
  geometry.setAttribute('color', lineColor)
  const lines = new THREE.LineSegments(
    geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  )
  lines.frustumCulled = false
  // A light that runs along each link of whatever is singled out.
  const sparks = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5c86ff').multiplyScalar(1.7) }), links.length,
  )
  sparks.frustumCulled = false
  const sparkMatrix = sparks.instanceMatrix.array as Float32Array
  group.add(spheres, lines, sparks)

  let focus: string | null = null
  bus.on('skill-focus', (payload) => { focus = typeof payload === 'string' ? payload : null })
  const isFocused = (n: Node) => focus === n.group || focus === `skill:${n.label}`

  let width = 1, height = 1
  const projected = new THREE.Vector3()
  const last = Math.min(...nodes.map((n) => n.wide.z)) - 1

  function writeLines() {
    links.forEach(([a, b], i) => {
      const from = nodes[a], to = nodes[b]
      from.now.toArray(linePosition.array, i * 6)
      to.now.toArray(linePosition.array, i * 6 + 3)
      const lit = Math.min(from.lit, to.lit)
      tint.copy(LINE).lerp(LIT, lit)
      const alpha = lerp(0.42, 0.95, lit) * (1 - 0.7 * Math.max(from.dim, to.dim))
      tint.toArray(lineColor.array, i * 8)
      tint.toArray(lineColor.array, i * 8 + 4)
      lineColor.array[i * 8 + 3] = alpha * from.fade
      lineColor.array[i * 8 + 7] = alpha * to.fade
    })
    linePosition.needsUpdate = lineColor.needsUpdate = true
  }

  function writeSparks(time: number, still: boolean) {
    let any = false
    links.forEach(([a, b], i) => {
      const from = nodes[a], to = nodes[b], o = i * 16
      const u = (time * 0.55 + i * 0.37) % 1.35
      const lit = Math.min(from.lit * from.fade, to.lit * to.fade)
      const size = still || u >= 1 || lit < 0.05 ? 0 : 0.024 * lit * Math.min(1, Math.sin(u * Math.PI) * 3)
      if (size) any = true
      const t = Math.min(1, u)
      sparkMatrix[o] = sparkMatrix[o + 5] = sparkMatrix[o + 10] = size
      sparkMatrix[o + 12] = lerp(from.now.x, to.now.x, t)
      sparkMatrix[o + 13] = lerp(from.now.y, to.now.y, t)
      sparkMatrix[o + 14] = lerp(from.now.z, to.now.z, t)
    })
    sparks.visible = any
    sparks.instanceMatrix.needsUpdate = true
  }

  function update(f: Frame) {
    const cam = f.camera.position
    group.visible = cam.z < SKILLS.start + 34 && cam.z > last - 2
    if (!group.visible) {
      for (const n of nodes) n.screen.opacity = 0
      return
    }
    // CSS pixels covered by one metre at one metre away.
    const lens = height / 2 / Math.tan(THREE.MathUtils.degToRad(f.camera.fov / 2))
    const ease = f.reduced ? 1 : damp(7, f.dt)
    const time = f.reduced ? 0 : f.time

    nodes.forEach((n, i) => {
      const on = isFocused(n)
      n.lit += ((on ? 1 : 0) - n.lit) * ease
      n.dim += ((focus && !on ? 1 : 0) - n.dim) * ease
      n.now.lerpVectors(n.wide, n.phone, f.narrow)
      n.now.y += Math.sin(time * 0.7 + n.phase) * 0.06
      n.now.x += Math.sin(time * 0.43 + n.phase * 1.7) * 0.03

      const ahead = cam.z - n.now.z
      n.fade = smoothstep(lerp(26, 18, f.narrow), lerp(16, 11, f.narrow), ahead)
      const r = n.radius * lerp(0.45, 1, n.fade) * (1 + n.lit * 0.7 - n.dim * 0.2)
      const o = i * 16
      matrix[o] = matrix[o + 5] = matrix[o + 10] = r
      matrix[o + 12] = n.now.x
      matrix[o + 13] = n.now.y
      matrix[o + 14] = n.now.z
      spheres.setColorAt(i, tint.copy(REST).lerp(DIM, n.dim * 0.8).lerp(LIT, n.lit))

      const screen = n.screen
      if (ahead < 0.6) { screen.opacity = 0; return }
      projected.copy(n.now).project(f.camera)
      const distance = Math.max(0.6, cam.distanceTo(n.now))
      screen.scale = THREE.MathUtils.clamp(6 / distance, 0.6, 1.15)
      screen.x = (projected.x * 0.5 + 0.5) * width + (r / ahead) * lens
      screen.y = (0.5 - projected.y * 0.5) * height
      const inView = screen.x < width + 40 && screen.x > -160 && screen.y > -40 && screen.y < height + 40
      screen.opacity = inView ? n.fade * smoothstep(0.8, 2.5, ahead) * (1 - n.dim * 0.4) : 0
    })
    spheres.instanceMatrix.needsUpdate = true
    spheres.instanceColor!.needsUpdate = true
    writeLines()
    writeSparks(time, f.reduced)
  }

  return { update, resize(w: number, h: number) { width = w; height = h } }
}
