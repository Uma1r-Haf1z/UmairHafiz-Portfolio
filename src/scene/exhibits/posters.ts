import * as THREE from 'three'
import { notes, type Note } from '../../content/notes'
import { POSTERS } from '../../lib/layout'
import { openRoute } from '../../lib/router'
import type { Frame, SceneContext } from '../types'
import type { Hover } from './hover'
import { createDrawing, type Drawing } from './drawing'
import { ART_H, ART_W, posterArt } from './posterArt'
import { glassEdge, glassMaterial, glow } from './screens'
import { BLUE, MONO, createSheet, drawText, setText, toTexture } from './sheet'
import { FACE_Z, type Pose, type Stand, type Stands } from './stand'
import { createWake, type Wake } from './wake'

const H = 1024
const MARGIN = 50

function drawPoster(note: Note, width: number, density: number) {
  const c = createSheet(width, H, density)
  const bg = c.createLinearGradient(0, 0, width * 0.5, H)
  bg.addColorStop(0, '#0a1140')
  bg.addColorStop(0.5, '#050a2a')
  bg.addColorStop(1, '#040720')
  c.fillStyle = bg
  c.fillRect(0, 0, width, H)

  const inner = width - MARGIN * 2
  const big = { weight: 800, tracking: -0.055, color: '#0e1747' }
  setText(c, { ...big, size: 100 })
  const size = (100 * (inner + 24)) / c.measureText('Notes').width
  setText(c, { ...big, size })
  c.fillText('Notes', MARGIN - 14, H - 34)

  setText(c, { size: 19, family: MONO, color: '#b4bdd8' })
  c.fillText(note.project, MARGIN, 84)
  c.fillStyle = BLUE
  c.fillRect(MARGIN, 106, 42, 3.5)
  const title = drawText(c, note.title, MARGIN - 2, 184, { size: 58, weight: 600, tracking: -0.035, color: '#f4f2ec' }, inner, 4, 1.1)
  setText(c, { size: 18, family: MONO, color: '#a4aecb' })
  c.fillText(`${note.minutes} min read`, MARGIN, title + 46)

  return { sheet: c, top: title + 80, bottom: H - 205 }
}

/** Two flank the note list at the stop; the third stands between them further on, seen before and after it. */
const POSES: { z: number; wide: Pose; phone: Pose }[] = [
  { z: -196.2, wide: { x: -2.52, y: 1.6, scale: 0.76, yaw: 0.34 }, phone: { x: -1.12, y: 1.25, scale: 0.52, yaw: 0.3 } },
  { z: -196.9, wide: { x: 2.82, y: 1.69, scale: 0.8, yaw: -0.34 }, phone: { x: 1.14, y: 1.25, scale: 0.52, yaw: -0.3 } },
  { z: POSTERS[2].z, wide: { x: -1.6, y: 1.85, scale: 0.9, yaw: 0.12 }, phone: { x: 1.5, y: 1.3, scale: 0.55, yaw: -0.2 } },
]

export async function createPosters(ctx: SceneContext, stands: Stands, hover: Hover, slice: () => Promise<void>) {
  const density = ctx.quality.tier === 'low' ? 0.75 : 1
  const edge = glassEdge()
  const posters: { stand: Stand; face: THREE.MeshStandardMaterial; art: Drawing; hover: number; wake: Wake }[] = []

  for (const [i, spot] of POSTERS.entries()) {
    const note = notes[i]
    const width = Math.round((H * spot.w) / spot.h)
    const { sheet, top, bottom } = drawPoster(note, width, density)
    const face = glassMaterial(toTexture(sheet, ctx.renderer))
    const stand = stands.add({ w: spot.w, h: spot.h, face, edge, posts: [-0.36, 0.36], spill: 0.9, ...POSES[i] })
    await slice()

    const art = createDrawing(posterArt[note.slug], ART_W, ART_H, density, 0.3, ctx.renderer)
    const unit = spot.h / H, k = unit * Math.min(1, (bottom - top) / ART_H)
    art.mesh.scale.set(ART_W * k, ART_H * k, 1)
    art.mesh.position.set(0, spot.h / 2 - ((top + bottom) / 2) * unit, FACE_Z + 0.012)
    stand.group.add(art.mesh)

    const wake = createWake('notes', POSES[i].z, { delay: i * 0.25, seconds: 1.6 })
    hover.add(stand.group, 'Read', () => wake.awake, () => openRoute('notes', note.slug))
    posters.push({ stand, face, art, hover: 0, wake })
    await slice()
  }

  return (f: Frame) => {
    for (const p of posters) {
      p.wake.update(f)
      if (!p.stand.group.visible) continue
      p.art.set(p.wake.drawn, glow(p.face, f, hover.current === p.stand.group, p))
    }
  }
}
