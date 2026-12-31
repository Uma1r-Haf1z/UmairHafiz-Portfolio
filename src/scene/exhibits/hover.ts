import * as THREE from 'three'
import { bus, walk } from '../../lib/walk'
import type { SceneContext } from '../types'

type Target = { object: THREE.Object3D; label: string; open: () => boolean }

/**
 * Registers clickable panels and knows which one is under the pointer. World only announces the label,
 * which stays the same between two neighbouring screens, so the panel itself is looked up here.
 */
export function createHover(ctx: SceneContext) {
  const targets: Target[] = []
  const ray = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  ray.far = 26
  let label = '', tick = 0
  bus.on('cursor', (payload) => { label = (payload as { label: string } | null)?.label ?? '' })

  const hover = {
    current: null as THREE.Object3D | null,
    add(object: THREE.Object3D, name: string, open: () => boolean, onClick: () => void) {
      targets.push({ object, label: name, open })
      ctx.addPick({ object, label: () => (open() ? name : ''), onClick })
    },
    update() {
      if (++tick % 4) return
      hover.current = null
      if (!label) return
      ray.setFromCamera(pointer.set(walk.px, walk.py), ctx.camera)
      let best = Infinity
      for (const t of targets) {
        if (t.label !== label || !t.object.visible || !t.open()) continue
        const hit = ray.intersectObject(t.object, true)[0]
        if (hit && hit.distance < best) { best = hit.distance; hover.current = t.object }
      }
    },
  }
  return hover
}
export type Hover = ReturnType<typeof createHover>
