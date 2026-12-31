import * as THREE from 'three'
import { journey } from '../../content/journey'
import { BANNERS, lerp } from '../../lib/layout'
import type { Frame, SceneContext } from '../types'
import { ART_H, ART_W, bannerArt } from './bannerArt'
import { createDrawing, type Drawing } from './drawing'
import { createPulses } from './pulses'
import { BLUE, MONO, createSheet, drawText, setText, toTexture } from './sheet'
import { FACE_Z, type Stand, type Stands } from './stand'
import { createWake, type Wake } from './wake'

const W = 1024
const MARGIN = 84
/** How far the drawing floats off the paper. */
const LIFT = 0.045

function drawBanner(entry: (typeof journey)[number], height: number, density: number) {
  const c = createSheet(W, height, density)
  const paper = c.createLinearGradient(0, 0, W * 0.3, height)
  paper.addColorStop(0, '#f6f4ef')
  paper.addColorStop(1, '#e9e6df')
  c.fillStyle = paper
  c.fillRect(0, 0, W, height)

  const word = entry.when
  const big = { weight: 800, tracking: -0.055, color: '#d3d1cb' }
  setText(c, { ...big, size: 100 })
  const size = Math.min(400, (100 * (W - MARGIN * 1.6)) / c.measureText(word).width)
  setText(c, { ...big, size })
  c.fillText(word, MARGIN * 0.8 - size * 0.05, height + size * 0.07)

  setText(c, { size: 34, family: MONO, color: '#5b6270' })
  c.fillText(`${word} — ${entry.kind}`, MARGIN, 132)
  c.fillStyle = BLUE
  c.fillRect(MARGIN, 172, 84, 7)

  const inner = W - MARGIN * 2
  const title = drawText(c, entry.title, MARGIN - 5, 318, { size: 122, weight: 600, tracking: -0.04, color: '#0c0f16' }, inner, 3, 1.06)
  const role = drawText(c, entry.role, MARGIN, title + 92, { size: 43, color: '#737a88', tracking: -0.01 }, inner, 2, 1.35)
  return { sheet: c, textEnd: role }
}

type Banner = {
  stand: Stand; face: THREE.MeshStandardMaterial; art: Drawing; wake: Wake; phase: number
  pulse: (time: number, strength: number) => void
}

export async function createBanners(ctx: SceneContext, stands: Stands, slice: () => Promise<void>) {
  const density = ctx.quality.tier === 'high' ? 1 : 0.6
  const edge = new THREE.MeshStandardMaterial({ color: '#c3c6cc', roughness: 0.4, metalness: 0.2 })
  const banners: Banner[] = []

  for (const [i, spot] of BANNERS.entries()) {
    const entry = journey.find((j) => j.id === spot.id)!
    const height = Math.round((W * spot.h) / spot.w)
    const { sheet, textEnd } = drawBanner(entry, height, density)
    await slice()

    const face = new THREE.MeshStandardMaterial({ map: toTexture(sheet, ctx.renderer), roughness: 0.82, emissive: '#ffffff' })
    face.emissiveMap = face.map
    const second = i % 2 === 1
    const stand = stands.add({
      w: spot.w, h: spot.h, z: spot.z, face, edge, posts: [-0.36, 0.36], spill: 0.9,
      // Set apart sideways, and a little under full size, so both of a pair read from the stop.
      wide: { x: spot.side * (second ? 2.15 : 2.75), y: (spot.h / 2) * 0.88 + 0.05, scale: 0.88, yaw: -spot.side * 0.3 },
      phone: { x: spot.side * (second ? -0.95 : 0.9), y: second ? 3.75 : 3.6, scale: 0.66, yaw: -spot.side * (second ? -0.14 : 0.14) },
    })

    // The drawing fills what is left between the text and the big word.
    const art = createDrawing(bannerArt[entry.art], ART_W, ART_H, density, 0.2, ctx.renderer)
    const top = textEnd + 70, bottom = height - 330
    const k = (spot.w / W) * Math.min(1, (bottom - top) / ART_H)
    art.mesh.scale.set(ART_W * k, ART_H * k, 1)
    art.mesh.position.set(0, spot.h / 2 - ((top + bottom) / 2) * (spot.w / W), FACE_Z + LIFT)
    stand.group.add(art.mesh)

    const lights = new THREE.Group()
    lights.position.copy(art.mesh.position)
    stand.group.add(lights)
    const routes = art.result.map((points) => ({
      delay: i * 0.7, points: points.map(([x, y]): [number, number] => [(x - ART_W / 2) * k, (ART_H / 2 - y) * k]),
    }))
    banners.push({
      stand, face, art, phase: i * 1.9, pulse: createPulses(lights, routes, 0.13, 0.012, true),
      wake: createWake(i < 2 ? 'now' : 'before', spot.z, { delay: second ? 0.45 : 0, seconds: 2.2 }),
    })
    await slice()
  }

  return (f: Frame) => {
    const evening = Math.max(f.dusk, f.night)
    for (const b of banners) {
      b.wake.update(f)
      if (!b.stand.group.visible) continue
      b.face.emissiveIntensity = lerp(0.07, 0.24, evening) + b.wake.light * 0.07
      b.art.set(b.wake.drawn, lerp(1, 0.82, evening))
      if (!f.reduced) b.art.mesh.position.z = FACE_Z + LIFT + Math.sin(f.time * 0.8 + b.phase) * 0.014
      b.pulse(f.time, f.reduced ? 0 : (b.wake.drawn - 0.9) / 0.1)
    }
  }
}
