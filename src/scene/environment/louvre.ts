import * as THREE from 'three'
import { DOOR, lerp, smoothstep } from '../../lib/layout'
import { bus } from '../../lib/walk'
import type { Frame } from '../types'
import type { PhaseUniforms } from './phase'
import { inSunlight } from './sunlight'

const PER_SIDE = 20
const PITCH = DOOR.halfWidth / PER_SIDE
const WIDTH = 0.52
const STACKED = 0.072
const SHUT = THREE.MathUtils.degToRad(64)
/** Camera z at which the first fin turns and the last one is home. */
const FROM = 34, TO = 12
/** Position of the curtain's inner edge: just short of the middle, and fully drawn back. */
const EDGE = [-0.42, DOOR.halfWidth - 0.05 - PER_SIDE * STACKED] as const

/** The clear opening inside the bracket. Fins are cut to its rounded corners in the shader, wherever they stand. */
const SILL = 0.93, LINTEL = DOOR.height - 0.99, CORNER = 1.6

/**
 * Forty upright fins, closed like a blind. The middle pair turns edge-on first and glides outward,
 * gathering its neighbours on the way until both halves stand stacked against the bracket.
 */
export function createLouvre(phase: PhaseUniforms) {
  const material = inSunlight(new THREE.MeshLambertMaterial({ color: 0xffffff }), phase, {
    key: 'louvre',
    final: /* glsl */ `
      vec2 corner = max(abs(vec2(vWorld.x, vWorld.y - ${((SILL + LINTEL) / 2).toFixed(3)})) - vec2(${(DOOR.halfWidth - CORNER + 0.02).toFixed(3)}, ${((LINTEL - SILL) / 2 - CORNER + 0.02).toFixed(3)}), 0.0);
      if (length(corner) > ${CORNER.toFixed(3)}) discard;
      outgoingLight *= 0.7 + 0.45 * smoothstep(0.0, 8.0, vWorld.y);`,
  })
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, LINTEL - SILL, WIDTH), material, PER_SIDE * 2)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false
  const tone = new THREE.Color()
  for (let i = 0; i < PER_SIDE * 2; i++) {
    const k = 0.75 + 0.6 * ((i * 0.618034) % 1)
    mesh.setColorAt(i, tone.setRGB(0.011 * k, 0.02 * k, 0.042 * k))
  }

  const m = new THREE.Matrix4(), at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(1, 1, 1)
  const up = new THREE.Vector3(0, 1, 0)
  let started = false, drawn = -1

  function update(f: Frame) {
    const z = f.camera.position.z
    const open = Math.min(1, Math.max(0, (FROM - z) / (FROM - TO)))
    if (open > 0 !== started) {
      started = open > 0
      if (started && z > 0) bus.emit('sound', { name: 'door', pan: 0, distance: Math.max(2, z) })
    }
    if (open === drawn && (f.reduced || open === 1)) return
    drawn = open
    const edge = lerp(EDGE[0], EDGE[1], open)
    for (let i = 0; i < PER_SIDE; i++) {
      const rest = (i + 0.5) * PITCH
      const pushed = edge + i * STACKED
      const x = Math.max(rest, pushed)
      const shut = 1 - smoothstep(-0.4, 0.12, pushed - rest)
      const sway = f.reduced ? 0 : Math.sin(f.time * 0.8 + i * 0.55) * 0.035 * shut
      for (const side of [1, -1]) {
        turn.setFromAxisAngle(up, side * (SHUT * shut + sway))
        mesh.setMatrixAt(side > 0 ? i : PER_SIDE + i, m.compose(at.set(x * side, (SILL + LINTEL) / 2, DOOR.z - 0.05), turn, size))
      }
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  return { mesh, update }
}
