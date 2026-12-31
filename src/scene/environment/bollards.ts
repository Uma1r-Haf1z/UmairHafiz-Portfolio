import * as THREE from 'three'
import type { PhaseUniforms } from './phase'
import { inSunlight } from './sunlight'

/** Knee-high lights either side of the path to the door. */
export function createBollards(phase: PhaseUniforms, strip: THREE.IUniform<THREE.Color>) {
  const zs = [6.5, 11, 16, 22, 29, 37]
  const count = zs.length * 2
  const post = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.17, 1, 0.17).translate(0, 0.5, 0),
    inSunlight(new THREE.MeshLambertMaterial({ color: 0xb4b5b4 }), phase),
    count,
  )
  const glow = new THREE.MeshBasicMaterial()
  glow.color = strip.value
  const lamp = new THREE.InstancedMesh(new THREE.BoxGeometry(0.19, 0.07, 0.19).translate(0, 0.985, 0), glow, count)
  const m = new THREE.Matrix4()
  zs.forEach((z, i) => [1, -1].forEach((side, j) => {
    m.makeTranslation(side * 3.5, 0, z)
    post.setMatrixAt(i * 2 + j, m)
    lamp.setMatrixAt(i * 2 + j, m)
  }))
  const group = new THREE.Group()
  group.add(post, lamp)
  return group
}
