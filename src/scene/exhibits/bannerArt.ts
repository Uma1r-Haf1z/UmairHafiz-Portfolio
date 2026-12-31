import type { JourneyEntry } from '../../content/journey'
import { BLUE, MONO, dot, setText, strokePath, type Ctx } from './sheet'

/** Line drawings for the banners, on a 864 x 640 field with the origin at its top left. */
export const ART_W = 864
export const ART_H = 640

type Points = [number, number][]
/** Draws the art and returns the lines its blue pulses travel, in field units. */
type Draw = (c: Ctx) => Points[]

const INK = '#3a4152'
const FAINT = 'rgba(58,65,82,.38)'
const PAPER = '#f1efe9'

const arches: Draw = (c) => {
  const cx = 432, eye = 372
  const scales = [1, 0.74, 0.55, 0.41, 0.3, 0.215, 0.15]
  const at = (k: number) => ({ half: 296 * k, foot: eye + 240 * k, spring: eye - 66 * k })
  c.strokeStyle = FAINT
  c.lineWidth = 2
  for (const x of [-1, -0.36, 0.36, 1]) strokePath(c, [[cx + x * at(1).half, at(1).foot], [cx + x * at(0.12).half, at(0.12).foot]])
  scales.forEach((k, i) => {
    const { half, foot, spring } = at(k)
    for (const inset of [0, 26 * k]) {
      c.beginPath()
      c.moveTo(cx - half + inset, foot)
      c.lineTo(cx - half + inset, spring)
      c.arc(cx, spring, half - inset, Math.PI, 0)
      c.lineTo(cx + half - inset, foot)
      c.strokeStyle = i === 2 && inset ? BLUE : INK
      c.lineWidth = Math.max(1.6, 4.6 * k) * (inset ? 0.7 : 1)
      c.stroke()
    }
    strokePath(c, [[cx - half, foot], [cx - half + 26 * k, foot]])
    strokePath(c, [[cx + half - 26 * k, foot], [cx + half, foot]])
  })
  dot(c, cx, eye - 6, 9, BLUE)
  return [[[cx, at(1).foot], [cx, at(0.12).foot]]]
}

const face: Draw = (c) => {
  const cx = 432, cy = 214
  const spokes = 20
  const rings = [0.2, 0.42, 0.63, 0.82, 1]
  // Rings bunch toward the nose so the mask reads as rounded rather than flat.
  const point = (ring: number, i: number): [number, number] => {
    const a = ((i + (ring % 2) * 0.5) / spokes) * Math.PI * 2
    const k = rings[ring], down = Math.sin(a)
    const jaw = down > 0 ? 1 - 0.2 * down * down * k : 1
    return [cx + Math.cos(a) * 168 * k * jaw, cy + 22 * (1 - k) + down * 208 * k]
  }
  c.strokeStyle = FAINT
  c.lineWidth = 1.7
  rings.forEach((_, r) => {
    strokePath(c, Array.from({ length: spokes }, (_, i) => point(r, i)), true)
    if (!r) return
    for (let i = 0; i < spokes; i++) {
      const [x, y] = point(r - 1, i)
      for (const j of r % 2 ? [i, i - 1] : [i, i + 1]) strokePath(c, [[x, y], point(r, j)])
    }
  })
  rings.forEach((_, r) => { for (let i = 0; i < spokes; i++) dot(c, ...point(r, i), 2.8, INK) })

  c.strokeStyle = INK
  c.lineWidth = 4
  for (const s of [-1, 1]) {
    c.beginPath()
    c.moveTo(cx + s * 36, cy - 26)
    c.quadraticCurveTo(cx + s * 70, cy - 54, cx + s * 108, cy - 24)
    c.quadraticCurveTo(cx + s * 70, cy - 6, cx + s * 36, cy - 26)
    c.fillStyle = PAPER
    c.fill()
    c.stroke()
    dot(c, cx + s * 71, cy - 30, 10, INK)
    const brow: Points = [[cx + s * 28, cy - 70], [cx + s * 66, cy - 88], [cx + s * 118, cy - 74]]
    c.strokeStyle = BLUE
    strokePath(c, brow)
    c.strokeStyle = INK
    for (const [x, y] of brow) dot(c, x, y, 7.5, BLUE)
  }
  c.beginPath()
  c.moveTo(cx - 24, cy + 44)
  c.quadraticCurveTo(cx - 20, cy + 60, cx, cy + 60)
  c.quadraticCurveTo(cx + 20, cy + 60, cx + 24, cy + 44)
  c.stroke()
  c.beginPath()
  c.moveTo(cx - 52, cy + 108)
  c.quadraticCurveTo(cx, cy + 96, cx + 52, cy + 108)
  c.quadraticCurveTo(cx, cy + 128, cx - 52, cy + 108)
  c.fillStyle = PAPER
  c.fill()
  c.stroke()

  // The score, and the line it has to cross before the lecture pauses.
  const floor = 624, top = 482, limit = 526
  const trace: Points = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    const rise = 1 / (1 + Math.exp(-(t - 0.66) * 17))
    trace.push([70 + t * 724, floor - 26 - Math.sin(t * 21) * 7 - Math.sin(t * 47) * 4 - rise * (floor - 40 - top)])
  }
  c.strokeStyle = FAINT
  c.lineWidth = 2
  strokePath(c, [[70, floor], [794, floor]])
  c.setLineDash([9, 11])
  strokePath(c, [[70, limit], [794, limit]])
  c.setLineDash([])
  setText(c, { size: 26, family: MONO, color: INK })
  c.fillText('0.72', 70, limit - 14)
  c.strokeStyle = INK
  c.lineWidth = 4
  strokePath(c, trace)
  dot(c, ...trace.find(([, y]) => y <= limit)!, 10, BLUE)
  return [trace]
}

const branches: Draw = (c) => {
  const lanes = [150, 330, 510, 690]
  const node = (x: number, y: number, blue = false) => {
    dot(c, x, y, 15, blue ? BLUE : PAPER)
    c.beginPath()
    c.arc(x, y, 15, 0, Math.PI * 2)
    c.stroke()
  }
  /** Leaves lane `a` at y0, runs up lane `b`, and joins back at y1 when given. */
  const branch = (a: number, b: number, y0: number, end: number, joins: boolean): Points => {
    const out: Points = []
    const bend = (xa: number, xb: number, y: number) => {
      for (let i = 0; i <= 12; i++) {
        const t = i / 12
        out.push([xa + (xb - xa) * t * t * (3 - 2 * t), y - 84 * t])
      }
    }
    bend(a, b, y0)
    if (joins) bend(b, a, end + 84)
    else out.push([b, end])
    return out
  }
  const [main, first, own, late] = lanes
  const plain = [branch(main, first, 560, 250, true), branch(first, late, 400, 60, false)]
  const mine = branch(main, own, 500, 110, true)
  c.strokeStyle = INK
  c.lineWidth = 4.5
  strokePath(c, [[main, 636], [main, 16]])
  plain.forEach((p) => strokePath(c, p))
  c.strokeStyle = BLUE
  c.lineWidth = 6
  strokePath(c, mine)
  c.strokeStyle = INK
  c.lineWidth = 4.5
  for (const y of [596, 530, 440, 330, 205, 62]) node(main, y)
  for (const y of [440, 362]) node(first, y)
  for (const y of [270, 178, 74]) node(late, y)
  c.strokeStyle = BLUE
  for (const y of [388, 312, 226]) node(own, y, true)
  c.strokeStyle = FAINT
  c.lineWidth = 9
  // Commit messages, too far away to read.
  for (const [x, y, w] of [[own + 40, 388, 120], [own + 40, 312, 84], [own + 40, 226, 104], [late + 38, 178, 96], [late + 38, 74, 130]] as const) {
    strokePath(c, [[x, y], [x + Math.min(w, ART_W - x - 14), y]])
  }
  return [mine]
}

const stack: Draw = (c) => {
  const cx = 432, half = 268, tilt = 0.5
  const iso = (u: number, v: number, z: number): [number, number] => [cx + (u - v) * half, z + (u + v - 1) * half * tilt]
  const slab = (z: number, thick: number, fill = PAPER) => {
    const side = (a: Points) => { strokePath(c, a, true); c.fillStyle = fill; c.fill(); c.stroke() }
    c.strokeStyle = INK
    c.lineWidth = 3.6
    side([iso(0, 1, z), iso(1, 1, z), iso(1, 1, z + thick), iso(0, 1, z + thick)])
    side([iso(1, 1, z), iso(1, 0, z), iso(1, 0, z + thick), iso(1, 1, z + thick)])
    side([iso(0, 0, z), iso(1, 0, z), iso(1, 1, z), iso(0, 1, z)])
  }
  const cell = (z: number, u: number, v: number, du: number, dv: number, color: string) => {
    c.beginPath()
    for (const p of [iso(u, v, z), iso(u + du, v, z), iso(u + du, v + dv, z), iso(u, v + dv, z)]) c.lineTo(...p)
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  // Two books, their pages showing as fine lines along one edge.
  for (const z of [484, 414]) {
    slab(z, 46)
    c.strokeStyle = FAINT
    c.lineWidth = 2
    for (const d of [13, 23, 33]) strokePath(c, [iso(0.04, 1, z + d), iso(0.98, 1, z + d)])
  }
  // Two tables joined by a key.
  const table = (z: number, column: number) => {
    slab(z, 12)
    cell(z, 0, 0, 1, 0.2, 'rgba(58,65,82,.13)')
    cell(z, column / 4, 0.2, 0.25, 0.8, 'rgba(79,123,255,.3)')
    c.strokeStyle = FAINT
    c.lineWidth = 2
    for (let i = 1; i < 5; i++) strokePath(c, [iso(0, i / 5, z), iso(1, i / 5, z)])
    for (let i = 1; i < 4; i++) strokePath(c, [iso(i / 4, 0, z), iso(i / 4, 1, z)])
    cell(z, column / 4, 0.4, 0.25, 0.2, BLUE)
  }
  table(292, 1)
  const from = iso(0.375, 0.5, 292)
  table(150, 1)
  const to = iso(0.375, 0.5, 150)
  c.setLineDash([3, 12])
  c.strokeStyle = BLUE
  c.lineWidth = 5
  strokePath(c, [from, [from[0], 158 + half * tilt * 0.9]])
  c.setLineDash([])
  return [[from, to]]
}

export const bannerArt: Record<JourneyEntry['art'], Draw> = { arches, face, branches, stack }
