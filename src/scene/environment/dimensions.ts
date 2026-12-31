import { HALL } from '../../lib/layout'

/** Sizes shared by the hall geometry and the sunlight shader. Metres. */
export const RIB = {
  outerHalf: HALL.halfWidth + 0.7, thickness: 0.7, depth: 0.95, radius: 2.3,
  /** Inner end of the floor and ceiling arms. */
  reach: 3.75,
  /** World z of rib n is phase - n * pitch. Keeps the feet clear of the banners and posters in layout.ts. */
  phase: -1.5, first: 1, last: 51,
} as const
/** Thin and well apart, so daylight shows between them. The fin that would sit inside each rib is left out. */
export const FIN = { width: 0.2, depth: 0.14, pitch: HALL.pitch / 7, perBay: 7, x: 6.05, outer: 6.12 } as const
/** `front`: far enough behind the portal that the hall never shows round its corners. */
export const ROOF = { front: -5, bottom: HALL.height + 0.06, thickness: 0.22, slot: 1.35, half: 6.45 } as const
