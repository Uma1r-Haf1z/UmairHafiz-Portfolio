import * as THREE from 'three'
import { skillGroups } from '../../content/skills'
import { SKILLS, STOPS, lerp, smoothstep } from '../../lib/layout'

export type SkillSpot = {
  label: string; group: string; radius: number; phase: number
  wide: THREE.Vector3; phone: THREE.Vector3
}
type Rect = [left: number, top: number, right: number, bottom: number]

const zOf = (id: string) => STOPS.find((s) => s.id === id)!.pos[2]
/** Scrolling pauses halfway through the hall, so that view matters most. */
const HOLD = lerp(zOf('skills-in'), zOf('skills-out'), 0.51)
const VIEWS = [HOLD, ...Array.from({ length: 17 }, (_, i) => zOf('skills-in') - i * 3)].map((z, i) => ({ z, weight: i ? 1 : 9 }))
const EYE = 1.85

/** The view the layout is judged in: a 1440 x 810 window and what the interface covers in it. */
const SCREEN = { w: 1440, h: 810, lens: 405 / Math.tan(THREE.MathUtils.degToRad(23)) }
const COVERED: Rect[] = [[0, 85, 450, 340], [1005, 285, 1440, 595], [340, 0, 1440, 72]]

const overlap = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))

/** Small repeatable generator, so the constellation is the same on every visit. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

/** The sphere and its label on screen from each view, or null where it does not show. */
function footprints(label: string, p: THREE.Vector3) {
  return VIEWS.map(({ z }): { rect: Rect; shown: number } | null => {
    const ahead = z - p.z
    const shown = smoothstep(26, 16, ahead) * smoothstep(0.8, 2.5, ahead)
    if (shown < 0.05) return null
    const x = SCREEN.w / 2 + (p.x / ahead) * SCREEN.lens
    const y = SCREEN.h / 2 - ((p.y - EYE) / ahead - 0.012) * SCREEN.lens
    if (x < -40 || x > SCREEN.w + 40 || y < -30 || y > SCREEN.h + 30) return null
    const scale = THREE.MathUtils.clamp(6 / ahead, 0.6, 1.15)
    return { shown, rect: [x - 14, y - 19 * scale, x + (46 + label.length * 8.6) * scale + 8, y + 19 * scale] }
  })
}

/**
 * Places every skill along the hall: alternating sides, the middle left clear, and of many candidate
 * positions the one whose label is least covered by the interface or by labels already placed.
 */
export function placeSkills() {
  const random = seeded(11)
  const spots: SkillSpot[] = []
  const prints: ReturnType<typeof footprints>[] = []
  const links: [number, number][] = []

  skillGroups.forEach((group, g) => {
    const first = spots.length
    const count = group.skills.length
    group.skills.forEach((label, i) => {
      const side = (i + g) % 2 ? 1 : -1
      const slot = SKILLS.start - g * SKILLS.spacing + 4.2 - ((i + 0.5) / count) * 8.4
      let wide = new THREE.Vector3(), print: ReturnType<typeof footprints> = [], least = Infinity
      for (let n = 0; n < 90; n++) {
        const p = new THREE.Vector3(side * (1.75 + random() * 2.75), 0.75 + random() * 3.6, slot + (random() - 0.5) * 1.6)
        const seen = footprints(label, p)
        let cost = 0
        seen.forEach((at, v) => {
          if (!at) return
          const area = (at.rect[2] - at.rect[0]) * (at.rect[3] - at.rect[1])
          let hidden = 0
          for (const r of COVERED) hidden += overlap(at.rect, r)
          for (const other of prints) if (other[v]) hidden += overlap(at.rect, other[v].rect) * 1.6 * other[v].shown
          if (at.rect[2] > SCREEN.w) hidden += (at.rect[2] - SCREEN.w) * 20
          cost += (hidden / area) * at.shown * VIEWS[v].weight
        })
        for (let j = first; j < spots.length; j++) cost += Math.max(0, 1.3 - spots[j].wide.distanceTo(p)) * 4
        if (cost < least) { least = cost; wide = p; print = seen }
      }
      prints.push(print)
      spots.push({
        label, group: group.id, wide, radius: 0.055 + random() * 0.03, phase: random() * Math.PI * 2,
        phone: new THREE.Vector3(wide.x * 0.45 - 0.2, 2.35 + ((wide.y - 0.75) / 3.6) * 2.6, wide.z),
      })
      // Tie each new sphere to the closest earlier one on its own side, so no line crosses the walk.
      let near = -1, best = Infinity
      for (let j = first; j < spots.length - 1; j++) {
        const d = spots[j].wide.distanceTo(wide)
        if (Math.sign(spots[j].wide.x) === side && d < best) { best = d; near = j }
      }
      if (near >= 0) links.push([near, spots.length - 1])
    })
  })
  return { spots, links }
}
