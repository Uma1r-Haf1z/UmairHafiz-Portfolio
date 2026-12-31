import * as THREE from 'three'
import { BLUE, createSheet } from './sheet'

/** A route for a light to travel, in panel metres. `delay` counts steps from the start of the flow. */
export type Route = { points: [number, number][]; delay: number }

const SAMPLES = 24
const PERIOD = 3.4

let disc: THREE.CanvasTexture | null = null
function discTexture() {
  if (disc) return disc
  const c = createSheet(64, 64)
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.3, 'rgba(255,255,255,1)')
  g.addColorStop(0.42, 'rgba(255,255,255,.32)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  return (disc = new THREE.CanvasTexture(c.canvas))
}

const material = (gain: number) => new THREE.MeshBasicMaterial({
  map: discTexture(), color: new THREE.Color(BLUE).multiplyScalar(gain), transparent: true, depthWrite: false,
})
const quad = new THREE.PlaneGeometry(1, 1)
let glowing: THREE.Material | null = null
let inked: THREE.Material | null = null

/** Evenly spaced points along a polyline, so a pulse keeps a steady speed. */
function resample(points: [number, number][]) {
  const lengths = [0]
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  }
  const out = new Float32Array(SAMPLES * 2)
  for (let s = 0, i = 1; s < SAMPLES; s++) {
    const want = (s / (SAMPLES - 1)) * lengths[lengths.length - 1]
    while (i < points.length - 1 && lengths[i] < want) i++
    const f = (want - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1)
    out[s * 2] = points[i - 1][0] + (points[i][0] - points[i - 1][0]) * f
    out[s * 2 + 1] = points[i - 1][1] + (points[i][1] - points[i - 1][1]) * f
  }
  return out
}

/** Blue lights that run along routes on a panel's face. */
export function createPulses(parent: THREE.Object3D, routes: Route[], size: number, z: number, onPaper: boolean) {
  const mesh = new THREE.InstancedMesh(quad, onPaper ? (inked ??= material(1)) : (glowing ??= material(2.4)), routes.length)
  const paths = routes.map((r) => resample(r.points))
  mesh.frustumCulled = false
  mesh.raycast = () => undefined
  mesh.renderOrder = 3
  mesh.visible = false
  parent.add(mesh)
  const matrix = mesh.instanceMatrix.array as Float32Array

  /** strength 0..1 fades them in once the drawing they run along is finished. */
  return (time: number, strength: number) => {
    mesh.visible = strength > 0
    if (!mesh.visible) return
    for (let i = 0; i < routes.length; i++) {
      const u = (((time * 0.95 - routes[i].delay) % PERIOD) + PERIOD) % PERIOD
      const o = i * 16
      const scale = u < 1 ? size * Math.min(1, strength) * Math.min(1, Math.sin(u * Math.PI) * 2.5) : 0
      const at = Math.min(u, 0.9999) * (SAMPLES - 1), k = Math.floor(at), f = at - k
      const path = paths[i]
      matrix[o] = matrix[o + 5] = matrix[o + 10] = scale
      matrix[o + 12] = path[k * 2] + (path[k * 2 + 2] - path[k * 2]) * f
      matrix[o + 13] = path[k * 2 + 1] + (path[k * 2 + 3] - path[k * 2 + 1]) * f
      matrix[o + 14] = z
      matrix[o + 15] = 1
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}
