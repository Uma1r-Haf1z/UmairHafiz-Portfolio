/**
 * The building, in metres. Forward is -Z, up is +Y, the walk runs down x = 0.
 * Every module reads positions from here so the pieces line up.
 */
export type Vec3 = readonly [number, number, number]

/** The plaza: UMAIR and HAFIZ either side of the doorway. */
export const NAME = { left: 'UMAIR', right: 'HAFIZ', height: 8.4, depth: 2.6, frontZ: 1.6, gap: 1.1 } as const

/** The doorway. Its louvre opens as the camera walks up, see environment/louvre.ts. */
export const DOOR = { z: 0, halfWidth: 4.6, height: 8.6 } as const

/** The hall: rounded bracket-shaped ribs every `pitch` metres. */
export const HALL = {
  start: -2, end: -206, pitch: 4,
  /** Clear half-width between ribs. Nothing in the hall may sit outside this. */
  halfWidth: 5.6, height: 8.4,
} as const

/** The statue of Umair in the entrance hall. */
export const STATUE = { pos: [-1.13, 0, -17.2] as Vec3, rotationY: 0.3, height: 2.05 } as const

/** Skill clusters float along both sides of this stretch. */
export const SKILLS = { start: -37, spacing: 10 } as const

/** Career banners. `side` is which wall they stand by; they turn slightly to the visitor. */
export const BANNERS = [
  { id: 'aitm', side: 1, x: 3.0, z: -93, w: 2.5, h: 4.6 },
  { id: 'cognistream', side: 1, x: 3.35, z: -98.5, w: 2.5, h: 4.6 },
  { id: 'opensource', side: -1, x: -3.0, z: -111, w: 2.5, h: 4.6 },
  { id: 'coursework', side: -1, x: -3.35, z: -116.5, w: 2.5, h: 4.6 },
] as const

/** Four large project screens. */
export const SCREENS = [
  { side: 1, x: 2.75, z: -130, w: 5, h: 2.85, y: 2.45 },
  { side: -1, x: -2.75, z: -143, w: 5, h: 2.85, y: 2.45 },
  { side: 1, x: 2.75, z: -156, w: 5, h: 2.85, y: 2.45 },
  { side: -1, x: -2.75, z: -169, w: 5, h: 2.85, y: 2.45 },
] as const

/** "More projects": a receding wall, 3 columns x 2 rows, on the right. */
export const WALL = { x: 3.7, startZ: -180.5, columnPitch: 3.7, w: 3.3, h: 1.9, rows: [3.75, 1.6], cols: 3 } as const

/** Note posters. */
export const POSTERS = [
  { side: -1, x: -3.3, z: -198, w: 2.1, h: 4 },
  { side: 1, x: 3.3, z: -200, w: 2.1, h: 4 },
  { side: -1, x: -3.5, z: -203.5, w: 2.1, h: 4 },
] as const

/** Section names lying on the floor, read by someone walking toward -Z. */
export const FLOOR_WORDS = [
  { text: 'ABOUT', z: -23.5 },
  { text: 'SKILLS', z: -34 },
  { text: 'JOURNEY', z: -87.5 },
  { text: 'PROJECTS', z: -124.5 },
  { text: 'CONTACT', z: -218.5 },
] as const

/** The last frame, standing alone on the terrace under the stars. */
export const TERRACE = { z: -226, halfWidth: 5.6, height: 7.2 } as const

/**
 * Where the camera stands when each DOM stop is centred on screen.
 * The home pose is a placeholder: World fits it so the whole name is in frame.
 */
export const STOPS = [
  { id: 'home', pos: [0, 2.1, 52], look: [0, 6, 0] },
  { id: 'door', pos: [0, 2.0, 11], look: [0, 3.0, -20] },
  { id: 'about', pos: [0.85, 1.75, -13.2], look: [-0.5, 1.36, -17.9] },
  { id: 'skills-in', pos: [0, 1.85, -29], look: [0, 2.3, -60] },
  { id: 'skills-out', pos: [0, 1.85, -76], look: [0, 2.2, -110] },
  { id: 'now', pos: [-0.7, 1.8, -87.3], look: [0.45, 2.05, -93] },
  { id: 'before', pos: [0.7, 1.8, -105.3], look: [-0.45, 2.05, -111] },
  { id: 'work-1', pos: [-0.8, 1.8, -124.4], look: [1.2, 2.05, -130] },
  { id: 'work-2', pos: [0.8, 1.8, -137.4], look: [-1.2, 2.05, -143] },
  { id: 'work-3', pos: [-0.8, 1.8, -150.4], look: [1.2, 2.05, -156] },
  { id: 'work-4', pos: [0.8, 1.8, -163.4], look: [-1.2, 2.05, -169] },
  { id: 'more', pos: [-0.9, 1.95, -174.5], look: [0.9, 2.5, -198] },
  { id: 'notes', pos: [0, 1.85, -191.5], look: [0, 2.2, -220] },
  { id: 'contact', pos: [0, 2.0, -211.5], look: [0, 3.0, -240] },
] as const
export type StopId = (typeof STOPS)[number]['id']

/** Where a tall-screen camera aims: far down the hall, `turn` to the right and `down`, both as a slope. */
const AHEAD = 23
const tall = (x: number, z: number, turn: number, down = 0.27): { pos: Vec3; look: Vec3 } =>
  ({ pos: [x, 1.85, z], look: [x + turn * AHEAD, 1.85 - down * AHEAD, z - AHEAD] })

/**
 * On a tall screen the text fills the lower half. The camera looks down so the floor rises to
 * meet it: the exhibit stands to one side and the bug on the other, both above the text.
 */
export const TALL_STOPS: Partial<Record<StopId, { pos: Vec3; look: Vec3 }>> = {
  about: { pos: [0.25, 1.75, -12.7], look: [-0.35, -0.1, -17.9] },
  'skills-in': tall(0, -29, 0, 0.36),
  'skills-out': tall(0, -76, 0, 0.36),
  now: tall(-0.4, -86.4, 0.18),
  before: tall(0.4, -104.4, -0.18),
  'work-1': tall(-0.45, -122.6, 0.16),
  'work-2': tall(0.45, -135.6, -0.16),
  'work-3': tall(-0.45, -148.6, 0.16),
  'work-4': tall(0.45, -161.6, -0.16),
  more: tall(-0.45, -174.8, 0.13),
  notes: tall(0, -190.4, 0),
  contact: { pos: [0, 2, -206], look: [0, 0.6, -240] },
}

/** Names for the wayfinder, by camera z. */
export const ROOMS = [
  { from: Infinity, name: 'Plaza' },
  { from: 2, name: 'Entrance hall' },
  { from: -28, name: 'Skills hall' },
  { from: -82, name: 'Journey corridor' },
  { from: -119, name: 'Gallery' },
  { from: -206, name: 'Terrace' },
] as const

export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/**
 * Camera z at the contact stop. A tall screen (narrow = 1) stands further back,
 * so both sides of the last frame stay in view.
 */
export const contactZ = (narrow: number) => lerp(STOPS[STOPS.length - 1].pos[2], -206, narrow)
/** Frame-rate independent smoothing factor. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

/** Time of day along the walk. storm: plaza overcast. dusk: sunset. night: stars. */
export const dayAt = (z: number) => ({
  storm: smoothstep(-8, 10, z),
  dusk: smoothstep(-90, -106, z) * (1 - smoothstep(-116, -130, z)),
  night: smoothstep(-106, -126, z),
})
