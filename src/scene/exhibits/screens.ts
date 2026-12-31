import * as THREE from 'three'
import { featuredWork, moreWork, type Work } from '../../content/work'
import { SCREENS, WALL, damp, lerp, type StopId } from '../../lib/layout'
import { openRoute } from '../../lib/router'
import type { Frame, SceneContext } from '../types'
import { createFlow, type FlowDiagram } from './flow'
import type { Hover } from './hover'
import { createPulses } from './pulses'
import { drawScreen } from './screenFace'
import { toTexture } from './sheet'
import { FACE_Z, type Pose, type Stand, type Stands } from './stand'
import { createWake, type Wake } from './wake'

/** Lit by the hall in daylight, and by its own map at night. White text stays under the bloom threshold. */
export const glassMaterial = (map: THREE.Texture) =>
  new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', color: '#8a8a8a', roughness: 0.34, metalness: 0.1 })
export const glassEdge = () => new THREE.MeshStandardMaterial({ color: '#141b3d', roughness: 0.35, metalness: 0.6 })

/** Follows the time of day, whether the panel is awake, and the pointer. Returns the brightness. */
export function glow(face: THREE.MeshStandardMaterial, f: Frame, hovered: boolean, state: { hover: number; wake: Wake }) {
  state.hover += ((hovered ? 1 : 0) - state.hover) * (f.reduced ? 1 : damp(8, f.dt))
  const evening = Math.max(f.night, f.dusk * 0.7)
  const light = lerp(0.36, lerp(0.7, 0.86, evening), state.wake.light) * (1 + state.hover * 0.28)
  face.emissiveIntensity = light
  return light
}

type Place = { wide: Pose; phone: Pose; posts: number[]; postTop?: number; spill: number }
type Screen = {
  stand: Stand; face: THREE.MeshStandardMaterial; hover: number; wake: Wake; flow: FlowDiagram
  pulse: (time: number, strength: number) => void
}

/** The wall stands a little apart from the layout's grid so its near column fits the frame and its posts miss the ribs. */
const WALL_FIT = { startZ: WALL.startZ - 2.4, pitch: 3.9, scale: 0.93, rows: [3.72, 1.76] }

const wallPose = (col: number, row: number): { wide: Pose; phone: Pose } => ({
  wide: { x: WALL.x - 0.4 - col * 0.42, y: WALL_FIT.rows[row], scale: WALL_FIT.scale, yaw: -0.45 },
  phone: { x: 0.2 - col * 0.8, y: row ? 3.6 : 5.2, scale: 0.76, yaw: -0.24 },
})

export async function createScreens(ctx: SceneContext, stands: Stands, hover: Hover, slice: () => Promise<void>) {
  const low = ctx.quality.tier === 'low'
  const edge = glassEdge()
  const screens: Screen[] = []

  async function add(work: Work, size: { w: number; h: number; z: number }, density: number, place: Place, wake: Wake) {
    const sheet = drawScreen(work, screens.length + 1, size.w, size.h, density)
    await slice()
    const face = glassMaterial(toTexture(sheet, ctx.renderer))
    const stand = stands.add({ w: size.w, h: size.h, z: size.z, ...place, face, edge })
    const flow = createFlow(work.flow, size.w, size.h, density, ctx.renderer)
    flow.mesh.position.z = FACE_Z + 0.012
    stand.group.add(flow.mesh)
    hover.add(stand.group, 'Open', () => wake.awake, () => openRoute('work', work.slug))
    screens.push({ stand, face, hover: 0, wake, flow, pulse: createPulses(stand.group, flow.routes, size.w * 0.022, FACE_Z + 0.03, false) })
    await slice()
  }

  for (const [i, spot] of SCREENS.entries()) {
    // The camera swings left after the last screen, so that one stands further out.
    const last = i === SCREENS.length - 1
    await add(featuredWork[i], spot, low ? 0.75 : 1, {
      wide: { x: last ? spot.x - 0.2 : spot.x - spot.side * 0.15, y: spot.y - 0.38, scale: last ? 0.8 : 0.84, yaw: -spot.side * 0.24 },
      phone: { x: spot.side * 0.04, y: 4.45, scale: 0.75, yaw: -spot.side * 0.1 },
      posts: [-0.31, 0.31], spill: 1,
    }, createWake(`work-${i + 1}` as StopId, spot.z, { sound: true }))
  }
  for (const [i, work] of moreWork.entries()) {
    const col = Math.floor(i / 2), row = i % 2
    const z = WALL_FIT.startZ - col * WALL_FIT.pitch
    await add(work, { w: WALL.w, h: WALL.h, z }, low ? 0.6 : 1, {
      ...wallPose(col, row),
      // One pair of posts per column carries both rows.
      posts: row ? [-0.485, 0.485] : [], postTop: WALL_FIT.rows[0] + (WALL.h * WALL_FIT.scale) / 2, spill: row ? 0.9 : 0,
    }, createWake('more', z, { delay: i * 0.17, seconds: 1.4, sound: true }))
  }

  return (f: Frame) => {
    for (const s of screens) {
      s.wake.update(f)
      if (!s.stand.group.visible) continue
      const light = glow(s.face, f, hover.current === s.stand.group, s)
      s.flow.set(s.wake.drawn, light)
      s.pulse(f.time, f.reduced ? 0 : (s.wake.drawn - 0.85) / 0.15)
    }
  }
}
