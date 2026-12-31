import { BANNERS, POSTERS, SCREENS, STATUE, WALL } from '../../../lib/layout'

/** Where the bug waits before the visitor arrives. */
export const HOME = { x: 0.95, z: 5 } as const

/**
 * The line it walks, as [z, x]. Beside each exhibit it stands in the open gap between the
 * object and the page text; at each hanging screen it passes the free edge, never through it.
 */
const LINE: [number, number][] = [
  [HOME.z, HOME.x], [-3, 0.6], [-11, 0.4], [-17.2, 0.05], [-20.2, -1.0], [-25, -0.2], [-29, 0.35], [-36, -0.25], [-45, 0.6], [-54, -0.5],
  [-63, 0.55], [-72, -0.45], [-82, 0.3], [-91.5, 0.85], [-93.8, 0.8], [-101, -0.1], [-109.5, -0.8], [-111.8, -0.75], [-119, 0.1],
  ...SCREENS.flatMap(({ side, z }): [number, number][] => [[z + 3.6, side * 0.45], [z + 1.5, side * -0.28], [z - 0.4, side * -0.4], [z - 4, side * -0.4]]),
  [-180.5, -0.35], [-189, 0.5], [-197.5, 0.25], [-207, 0.3], [-218, 0.6],
]

/** Monotone cubic through LINE, so it never swings wider than the points above. */
const slopes = LINE.map(([z, x], i) => {
  if (i === 0 || i === LINE.length - 1) return 0
  const before = (x - LINE[i - 1][1]) / (z - LINE[i - 1][0]), after = (LINE[i + 1][1] - x) / (LINE[i + 1][0] - z)
  return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
})
export function pathX(z: number) {
  if (z >= LINE[0][0]) return LINE[0][1]
  const last = LINE.length - 1
  if (z <= LINE[last][0]) return LINE[last][1]
  let i = 0
  while (z < LINE[i + 1][0]) i++
  const [z0, x0] = LINE[i], [z1, x1] = LINE[i + 1], h = z1 - z0, t = (z - z0) / h, t2 = t * t, t3 = t2 * t
  return x0 * (2 * t3 - 3 * t2 + 1) + slopes[i] * h * (t3 - 2 * t2 + t) + x1 * (3 * t2 - 2 * t3) + slopes[i + 1] * h * (t3 - t2)
}

/** 0..1: how much room there is to swerve without running into something. */
export function roomAt(z: number) {
  let nearest = Math.abs(z - STATUE.pos[2]) / 3
  for (const s of SCREENS) nearest = Math.min(nearest, Math.abs(z - s.z) / 4.5)
  return Math.min(1, nearest)
}

/** Holds x clear of a hanging screen's near edge, antennae included, however fast it runs past. */
export function clearOfScreens(x: number, z: number) {
  for (const s of SCREENS) {
    const away = Math.abs(z - s.z)
    if (away < 1.8) x = s.side * Math.min(x * s.side, -0.06 + 1.5 * Math.max(0, away - 0.7))
  }
  return x
}

/** Things worth looking at, as points at about eye level of each object. */
const SIGHTS: [number, number, number][] = [
  [STATUE.pos[0], 1.65, STATUE.pos[2]],
  ...BANNERS.map((b): [number, number, number] => [b.x, 2.3, b.z]),
  ...SCREENS.map((s): [number, number, number] => [s.x, s.y, s.z]),
  [WALL.x, 2.6, WALL.startZ - WALL.columnPitch],
  ...POSTERS.map((p): [number, number, number] => [p.x, 2, p.z]),
]
export function sightNear(x: number, z: number, reach = 5) {
  let best: [number, number, number] | null = null, bestDistance = reach
  for (const s of SIGHTS) {
    const d = Math.hypot(s[0] - x, s[2] - z)
    if (d < bestDistance) { best = s; bestDistance = d }
  }
  return best
}
