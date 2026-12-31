import * as THREE from 'three'
import { DOOR, NAME, TERRACE, contactZ } from '../../lib/layout'
import { bracketGeometry, concrete, SINK, stripGeometry, type BracketSize } from './bracket'
import type { Frame } from '../types'
import type { PhaseUniforms } from './phase'

const PORTAL: BracketSize = { half: DOOR.halfWidth + 1, height: DOOR.height, thickness: 1, radius: 2.6, depth: 2.4, reach: 2.35 }
const FRAME: BracketSize = { half: TERRACE.halfWidth + 0.95, height: TERRACE.height + 0.7, thickness: 0.95, radius: 2.4, depth: 1.7, reach: 2.3 }

function bracket(phase: PhaseUniforms, size: BracketSize, name: string, strip: THREE.Material) {
  const group = new THREE.Group()
  group.add(
    new THREE.Mesh(bracketGeometry(size, 14), concrete(phase, size, name)),
    new THREE.Mesh(stripGeometry(size, 0.13, 18), strip),
  )
  group.position.y = -SINK
  return group
}

export function createPortal(phase: PhaseUniforms, strip: THREE.Material) {
  const group = bracket(phase, PORTAL, 'portal', strip)
  group.position.z = NAME.frontZ - 0.35 - PORTAL.depth / 2
  return group
}

export function createTerraceFrame(phase: PhaseUniforms, strip: THREE.Material) {
  const group = bracket(phase, FRAME, 'terrace', strip)
  group.position.z = TERRACE.z
  return {
    group,
    /** Shrinks on narrow screens until both sides are in view from the contact stop. */
    fit({ camera, narrow }: Frame) {
      const distance = contactZ(narrow) - TERRACE.z - FRAME.depth / 2
      const halfView = distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect
      group.scale.setScalar(Math.min(1, (halfView * 0.93) / FRAME.half))
    },
  }
}
