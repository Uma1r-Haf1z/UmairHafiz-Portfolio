import * as THREE from 'three'
import { bus } from '../../lib/walk'

/** Where the bug is, so the figure can look at it. */
export const bugAt = new THREE.Vector3(0, 0, 40)

const local = new THREE.Vector3()
/** Plays a named effect as heard from the camera. */
export function play(name: string, at: THREE.Vector3, camera: THREE.Camera, extra: { level?: number; delay?: number } = {}) {
  local.copy(at).applyMatrix4(camera.matrixWorldInverse)
  const distance = local.length()
  bus.emit('sound', { name, distance, pan: THREE.MathUtils.clamp(local.x / Math.max(1.5, distance * 0.7), -1, 1), ...extra })
}
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const anyOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]
