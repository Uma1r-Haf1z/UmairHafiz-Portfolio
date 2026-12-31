// Umair as a cartoon toy, modelled after photos he supplied. 1.8 m tall, facing +Z, feet on y = 0, arms held away from
// the body so they can be posed. His left side is +X.
import { CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, Quaternion, SphereGeometry, TubeGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { ellipsoid, join, limb, mix, ring, smax, smin, smooth } from './sdf.mjs'
import { Model, fromGeometry, nearest } from './mesh.mjs'

const PART = { skin: 0, hair: 1, hoodie: 2, trousers: 3, shoe: 4, sole: 5, laptop: 6, string: 7, eye: 8, lid: 9, hand: 10, frame: 11, lens: 12, strap: 13, dial: 14 }
const sides = [['L', 1], ['R', -1]]
const mirror = (m, p) => [m * p[0], p[1], p[2]]

const SHOULDER = [0.152, 1.232, -0.005], ELBOW = [0.29, 1.068, -0.005], WRIST = [0.418, 0.915, 0.003]
const LAPTOP = { pos: [0.215, 0.945, 0.03], w: 0.016, h: 0.205, d: 0.29 }

// ---- head ----
const face = join([
  { d: ellipsoid(0, 1.606, -0.008, 0.123, 0.137, 0.14) },
  { d: ellipsoid(0, 1.505, 0.02, 0.101, 0.115, 0.11), k: 0.07 },
  // Jaw: from below each ear to a firm chin.
  { d: limb([0.074, 1.468, 0], [0.026, 1.41, 0.082], 0.03, 0.024), k: 0.04 },
  { d: limb([-0.074, 1.468, 0], [-0.026, 1.41, 0.082], 0.03, 0.024), k: 0.04 },
  { d: ellipsoid(0, 1.405, 0.092, 0.036, 0.026, 0.026), k: 0.035 },
  { d: ellipsoid(0, 1.451, 0.112, 0.036, 0.017, 0.013), k: 0.025 },
  { d: limb([-0.055, 1.592, 0.108], [0.055, 1.592, 0.108], 0.016), k: 0.035 },
])
/** Short beard: 0..1 how dense it is. The same shape is painted in figure/material.ts. */
const beard = (x, y, z) => {
  const side = Math.abs(x), t = Math.min(1, Math.max(0, (side - 0.043) / 0.066))
  const cheek = side < 0.043 ? 1.424 : 1.45 + 0.105 * t ** 1.4
  return smooth(0, 0.03, cheek - y) * smooth(1.36, 1.385, y) * smooth(-0.03, 0.01, z)
}
const nose = join([
  { d: limb([0, 1.586, 0.124], [0, 1.519, 0.154], 0.0105, 0.0145) },
  { d: ellipsoid(0, 1.511, 0.155, 0.0165, 0.0145, 0.0165), k: 0.012 },
  { d: ellipsoid(0.0145, 1.506, 0.139, 0.0105, 0.0095, 0.013), k: 0.012 },
  { d: ellipsoid(-0.0145, 1.506, 0.139, 0.0105, 0.0095, 0.013), k: 0.012 },
])
const ear = (m) => (x, y, z) => smax(ellipsoid(m * 0.121, 1.545, -0.012, 0.017, 0.04, 0.026)(x, y, z), -ellipsoid(m * 0.139, 1.548, -0.002, 0.011, 0.024, 0.014)(x, y, z), 0.009)
const neck = limb([0, 1.25, -0.014], [0, 1.44, -0.008], 0.053, 0.053)
const ears = sides.map(([, m]) => ear(m))
const head = (x, y, z) => {
  let d = smin(face(x, y, z) - 0.0035 * beard(x, y, z), nose(x, y, z), 0.016)
  d = smin(smin(d, ears[0](x, y, z), 0.012), ears[1](x, y, z), 0.012)
  return smin(d, neck(x, y, z), 0.028)
}
/** z of the face at (x, y), seen from the front. */
const faceZ = (x, y) => {
  let z = 0.3
  for (let i = 0; i < 40; i++) z -= face(x, y, z)
  return z
}
const EYE = { x: 0.05, y: 1.564, r: 0.036 }
EYE.z = faceZ(EYE.x, EYE.y) - 0.0245

const PARTING = [-0.045, 1.775, 0.035], CROWN = [0, 1.62, -0.005]
/** A flat, tapering lock of hair along a bend, lying against the head: a and c are its ends, b pulls it into shape. */
const lock = (a, b, c, ra, rb, rc, flat = 2.1) => {
  const at = (t) => a.map((v, i) => v * (1 - t) ** 2 + 2 * b[i] * t * (1 - t) + c[i] * t * t)
  const N = 14, spine = [...Array(N + 1)].map((_, i) => at(i / N))
  const mid = at(0.5), far = Math.hypot(...a.map((v, i) => v - c[i])) * 0.8 + rb
  return (x, y, z) => {
    const near = Math.hypot(x - mid[0], y - mid[1], z - mid[2]) - far
    if (near > 0.05) return near
    let best = Infinity
    for (let i = 0; i < N; i++) {
      const p = spine[i], q = spine[i + 1], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2]
      const t = Math.min(1, Math.max(0, ((x - p[0]) * dx + (y - p[1]) * dy + (z - p[2]) * dz) / (dx * dx + dy * dy + dz * dz)))
      const cx = p[0] + dx * t, cy = p[1] + dy * t, cz = p[2] + dz * t, u = (i + t) / N
      const nx = cx - CROWN[0], ny = cy - CROWN[1], nz = cz - CROWN[2], nl = Math.hypot(nx, ny, nz)
      const vx = x - cx, vy = y - cy, vz = z - cz, out = (vx * nx + vy * ny + vz * nz) / nl
      const across2 = Math.max(0, vx * vx + vy * vy + vz * vz - out * out)
      const thick = u < 0.45 ? mix(ra, rb, smooth(0, 0.45, u)) : mix(rb, rc, ((u - 0.45) / 0.55) ** 1.35)
      best = Math.min(best, Math.sqrt(across2 + (out * flat) ** 2) - thick)
    }
    return best
  }
}
const both = (make) => sides.map(([, m]) => make((p) => mirror(m, p)))
const locks = [
  // The fringe, swept from the parting on his right across the forehead and over his left temple.
  lock([-0.04, 1.768, 0.045], [-0.01, 1.785, 0.172], [0.062, 1.617, 0.146], 0.034, 0.041, 0.006),
  lock([-0.035, 1.774, 0.03], [0.045, 1.805, 0.16], [0.1, 1.602, 0.119], 0.036, 0.043, 0.006),
  lock([-0.03, 1.776, 0.01], [0.098, 1.808, 0.12], [0.125, 1.59, 0.08], 0.038, 0.045, 0.006),
  lock([-0.03, 1.774, -0.01], [0.135, 1.8, 0.065], [0.134, 1.58, 0.036], 0.04, 0.046, 0.005),
  lock([-0.045, 1.762, 0.06], [-0.035, 1.765, 0.168], [0.017, 1.662, 0.153], 0.018, 0.02, 0.002),
  // The shorter side of the parting.
  lock([-0.05, 1.766, 0.045], [-0.065, 1.785, 0.155], [-0.106, 1.63, 0.117], 0.03, 0.036, 0.006),
  lock([-0.05, 1.77, 0.02], [-0.125, 1.79, 0.105], [-0.127, 1.602, 0.074], 0.036, 0.042, 0.006),
  lock([-0.05, 1.77, -0.005], [-0.15, 1.78, 0.045], [-0.135, 1.584, 0.03], 0.038, 0.044, 0.005),
  // Over the tops of the ears, and a little length at the nape.
  ...both((p) => lock(p([0.1, 1.7, -0.02]), p([0.152, 1.66, -0.03]), p([0.133, 1.557, -0.036]), 0.036, 0.036, 0.004)),
  ...both((p) => lock(p([0.075, 1.62, -0.1]), p([0.105, 1.54, -0.115]), p([0.082, 1.468, -0.078]), 0.036, 0.034, 0.003)),
  lock([-0.03, 1.62, -0.125], [-0.036, 1.52, -0.14], [-0.03, 1.448, -0.092], 0.036, 0.034, 0.003),
  lock([0.03, 1.62, -0.125], [0.034, 1.52, -0.142], [0.042, 1.455, -0.092], 0.036, 0.034, 0.003),
]
const mass = join([
  { d: ellipsoid(0.004, 1.668, -0.022, 0.134, 0.122, 0.136) },
  { d: ellipsoid(0, 1.6, -0.045, 0.127, 0.115, 0.108), k: 0.04 },
])
const hair = (x, y, z) => {
  // Under the locks: hairline arching over the forehead, sideburns, round the ears, down to the nape.
  let d = smin(mass(x, y, z), face(x, y, z) - 0.01, 0.01)
  const brow = 1.706 - 2.6 * x * x
  const line = mix(brow, 1.556, smooth(0.1, 0.035, z)) + 0.045 * smooth(0.012, -0.012, z) * smooth(-0.05, -0.03, z) - 0.07 * smooth(-0.03, -0.08, z)
  d = smax(d, line - y, 0.014)
  d = smax(d, -(Math.hypot(Math.abs(x) - 0.128, y - 1.542, z + 0.012) - 0.04), 0.012)
  for (const l of locks) d = smin(d, l(x, y, z), 0.006)
  // Fine combing: shallow ridges running away from the parting.
  const X = x - PARTING[0], Y = y - PARTING[1], Z = z - PARTING[2], far = Math.hypot(X, Y, Z)
  const round = Math.atan2(X, Z + 0.35 * (Y + 0.1))
  return d - 0.0013 * Math.sin(round * 23) * smooth(0.02, 0.07, far)
}

// ---- hoodie ----
const fold = (x, y, z, c, radius, pitch, depth, slant = 0) => {
  const near = 1 - smooth(radius * 0.35, radius, Math.hypot(x - c[0], y - c[1], z - c[2]))
  return near === 0 ? 0 : near * depth * Math.sin((y - c[1] + slant * (x - c[0]) + 0.25 * (z - c[2])) * (Math.PI * 2 / pitch))
}
const torso = join([
  { d: ellipsoid(0, 1.12, -0.004, 0.15, 0.165, 0.112) },
  { d: ellipsoid(0, 0.94, 0.004, 0.15, 0.2, 0.118), k: 0.09 },
  { d: limb([-0.098, 1.23, -0.008], [0.098, 1.23, -0.008], 0.062), k: 0.06 },
])
const collar = limb([0, 1.24, -0.012], [0, 1.3, -0.012], 0.084, 0.068)
const upperSleeve = (m) => limb(mirror(m, SHOULDER), mirror(m, ELBOW), 0.061, 0.052)
const lowerSleeve = (m) => limb(mirror(m, ELBOW), mirror(m, WRIST), 0.052, 0.043)
const cuff = (m) => limb(mirror(m, [0.392, 0.946, 0.002]), mirror(m, [0.409, 0.926, 0.003]), 0.042, 0.039)
const sleeve = (m) => {
  const upper = upperSleeve(m), lower = lowerSleeve(m), end = cuff(m), e = mirror(m, ELBOW)
  return (x, y, z) => {
    const d = smin(smin(upper(x, y, z), lower(x, y, z), 0.03) - fold(x, y, z, e, 0.1, 0.05, 0.0032, m * -0.9), end(x, y, z), 0.005)
    // Cut square just above the wrist.
    return smax(d, (m * x - WRIST[0]) * 0.643 - (y - WRIST[1]) * 0.766 + 0.014, 0.01)
  }
}
const sleeves = sides.map(([, m]) => sleeve(m))
const waistband = ring(0, 0.808, 0.003, 0.126, 0.096, 0.026)
const hoodBack = ellipsoid(0, 1.285, -0.106, 0.122, 0.08, 0.066), hoodRim = ring(0, 1.312, -0.008, 0.092, 0.102, 0.026, -0.34)
/** Kangaroo pocket: the torso surface raised inside a trapezoid with slanted openings. */
const pocket = (x, y, z) => {
  const outline = smax(smax(Math.abs(x) - 0.115 + smooth(0.87, 0.97, y) * 0.05, y - 0.98, 0.012), 0.858 - y, 0.012)
  return smax(smax(torso(x, y, z) - 0.012, outline, 0.012), -z, 0.01)
}
const inside = limb([0, 1.3, -0.012], [0, 1.44, 0.01], 0.064, 0.098)
/** The little V where the two sides of the hood meet. */
const notch = (x, y, z) => smax(Math.abs(x) * 0.93 - (y - 1.258) * 0.4, 0.04 - z, 0.01)
const hoodie = (x, y, z) => {
  let d = smin(torso(x, y, z), collar(x, y, z), 0.04)
  d -= fold(x, y, z, [-0.1, 0.89, 0.03], 0.15, 0.055, 0.0032, -0.4) + fold(x, y, z, [0.11, 0.9, -0.03], 0.15, 0.06, 0.003, 0.4)
  d = smin(smax(d, 0.808 - y, 0.012), waistband(x, y, z), 0.012)
  d = smin(d, pocket(x, y, z), 0.006)
  for (const s of sleeves) d = smin(d, s(x, y, z), 0.03)
  d = smin(smin(d, hoodBack(x, y, z), 0.028), hoodRim(x, y, z), 0.016)
  d = smax(d, -notch(x, y, z), 0.01)
  return smax(d, -inside(x, y, z), 0.014)
}

// ---- trousers and shoes ----
const HIP = [0.072, 0.8, 0], KNEE = [0.09, 0.44, 0.012], ANKLE = [0.1, 0.115, 0]
const leg = (m) => {
  const thigh = limb(mirror(m, HIP), mirror(m, KNEE), 0.08, 0.063), shin = limb(mirror(m, KNEE), mirror(m, ANKLE), 0.062, 0.058)
  return (x, y, z) => smin(thigh(x, y, z), shin(x, y, z), 0.05)
    - fold(x, y, z, mirror(m, [0.1, 0.16, 0]), 0.12, 0.062, 0.0045, m * 0.5)
}
const legs = sides.map(([, m]) => leg(m)), seat = ellipsoid(0, 0.8, -0.004, 0.137, 0.1, 0.103)
const trousers = (x, y, z) => {
  const d = smin(smin(legs[0](x, y, z), legs[1](x, y, z), 0.02), seat(x, y, z), 0.05)
  return smax(smax(d, 0.078 - y, 0.014), y - 0.812, 0.012)
}
const SHOE = 1.2
const shoeSpace = (m) => {
  const turn = m * 0.24, c = Math.cos(turn), s = Math.sin(turn)
  return (x, y, z) => { const X = x - m * ANKLE[0], Z = z - ANKLE[2] + 0.012; return [(X * c - Z * s) / SHOE, y / SHOE, (X * s + Z * c) / SHOE] }
}
const upper = join([
  { d: ellipsoid(0, 0.06, -0.03, 0.045, 0.056, 0.055) },
  { d: ellipsoid(0, 0.048, 0.07, 0.051, 0.046, 0.088), k: 0.05 },
  { d: limb([0, 0.1, -0.01], [0, 0.075, 0.05], 0.036, 0.035), k: 0.035 },
])
const shoe = (m) => {
  const at = shoeSpace(m)
  return (x, y, z) => {
    const [X, Y, Z] = at(x, y, z)
    const laces = 0.0028 * Math.sin(Z * 300) * smooth(0.03, 0.014, Math.abs(X)) * smooth(0.015, 0.03, Z) * smooth(0.1, 0.08, Z)
    return smax(upper(X, Y, Z) - laces, 0.02 - Y, 0.008) * SHOE
  }
}
const sole = (m) => {
  const at = shoeSpace(m)
  return (x, y, z) => {
    const [X, Y, Z] = at(x, y, z)
    const heel = Math.hypot(X, Z + 0.036) - 0.047, toe = Math.hypot(X / 1.02, Math.max(0, Math.abs(Z - 0.085) - 0.026)) - 0.053
    return smax(smin(heel, toe, 0.06) + 0.0015, Math.abs(Y - 0.0135) - 0.0135, 0.012) * SHOE
  }
}

// ---- hands: built along the forearm (u), thumb to the front (v), palm toward the body (w) ----
const along = [0.643, -0.766, 0], palmward = [-0.766, -0.643, 0]
const handSpace = (m, u, v, w) => mirror(m, [
  WRIST[0] + along[0] * u + palmward[0] * w, WRIST[1] + along[1] * u + palmward[1] * w, WRIST[2] + v,
])
const hand = (m) => {
  const p = (u, v, w) => handSpace(m, u, v, w)
  const parts = [
    { d: limb(p(-0.02, 0, 0), p(0.03, 0, 0), 0.0245, 0.027) },
    { d: limb(p(0.05, -0.016, 0.002), p(0.056, 0.016, 0.002), 0.03, 0.03), k: 0.03 },
    { d: limb(p(0.028, 0.026, 0.006), p(0.058, 0.055, 0.014), 0.0175, 0.0155), k: 0.018 },
    { d: limb(p(0.058, 0.055, 0.014), p(0.08, 0.06, 0.02), 0.0155, 0.014), k: 0.006 },
  ]
  for (const [v, length, spread] of [[-0.035, 0.036, -0.008], [-0.012, 0.047, -0.003], [0.012, 0.048, 0.003], [0.034, 0.041, 0.008]]) {
    const mid = p(0.075 + length * 0.55, v + spread * 0.5, 0.004), tip = p(0.075 + length, v + spread, 0.013)
    parts.push({ d: limb(p(0.06, v, 0.001), mid, 0.0145, 0.0138), k: 0.007 }, { d: limb(mid, tip, 0.0138, 0.0125), k: 0.004 })
  }
  return join(parts)
}

// ---- skeleton ----
const bones = [
  { name: 'feet', parent: null, pos: [0, 0, 0] },
  { name: 'hips', parent: 'feet', pos: [0, 0.8, 0] },
  { name: 'spine', parent: 'hips', pos: [0, 0.9, 0] },
  { name: 'ribs', parent: 'spine', pos: [0, 1.02, 0] },
  { name: 'chest', parent: 'ribs', pos: [0, 1.13, 0] },
  { name: 'neck', parent: 'chest', pos: [0, 1.3, -0.01] },
  { name: 'head', parent: 'neck', pos: [0, 1.405, -0.006] },
  { name: 'glasses', parent: 'head', pos: [0, 1.572, 0.15] },
  { name: 'laptop', parent: 'chest', pos: LAPTOP.pos },
]
for (const [s, m] of sides) bones.push(
  { name: `clav${s}`, parent: 'chest', pos: mirror(m, [0.05, 1.23, -0.005]) },
  { name: `upper${s}`, parent: `clav${s}`, pos: mirror(m, SHOULDER) },
  { name: `fore${s}`, parent: `upper${s}`, pos: mirror(m, ELBOW) },
  { name: `hand${s}`, parent: `fore${s}`, pos: mirror(m, WRIST) },
  { name: `eye${s}`, parent: 'head', pos: [m * EYE.x, EYE.y, EYE.z] },
  { name: `lid${s}`, parent: 'head', pos: [m * EYE.x, EYE.y, EYE.z] },
  { name: `brow${s}`, parent: 'head', pos: [m * 0.054, 1.612, faceZ(0.054, 1.612)] },
)

const trunk = (y) => {
  const a = smooth(0.82, 0.92, y), b = smooth(0.94, 1.05, y), c = smooth(1.06, 1.17, y)
  return [['hips', 1 - a], ['spine', a * (1 - b)], ['ribs', a * b * (1 - c)], ['chest', a * b * c]]
}
const armShapes = sides.flatMap(([s, m]) => [
  { bone: `upper${s}`, d: upperSleeve(m) }, { bone: `fore${s}`, d: lowerSleeve(m) },
])
const arms = nearest([{ bone: 'trunk', d: (x, y, z) => smin(torso(x, y, z), collar(x, y, z), 0.04) }, ...armShapes], 0.022)
const hoodieWeights = (x, y, z) => {
  const out = []
  for (const [bone, w] of arms(x, y, z)) {
    if (bone !== 'trunk') { out.push([bone, w]); continue }
    const shoulder = smooth(0.07, 0.15, Math.abs(x)) * smooth(1.14, 1.2, y)
    for (const [b, k] of trunk(y)) out.push([b, w * k * (b === 'chest' ? 1 - shoulder : 1)])
    if (shoulder > 0) out.push([`clav${x > 0 ? 'L' : 'R'}`, w * shoulder])
  }
  return out
}

// ---- glasses: a slightly wrapped front, rounded rectangles, a double bridge ----
const GLASSES = { x: 0.0535, y: 1.5555, w: 0.0435, h: 0.031 }
const wrapZ = (x) => 0.1545 - 2.3 * x * x
const rim = (m, t, grow = 0) => {
  const c = Math.cos(t), s = Math.sin(t), n = 0.5
  const y = Math.sign(s) * Math.abs(s) ** n * (GLASSES.h + grow)
  const x = GLASSES.x + Math.sign(c) * Math.abs(c) ** n * (GLASSES.w + grow) * (1 + 2.2 * y)
  return new Vector3(m * x, GLASSES.y + y, wrapZ(x))
}
const tube = (points, radius, segments, closed = false, sides = 6) =>
  fromGeometry(new TubeGeometry(new CatmullRomCurve3(points, closed), segments, radius, sides, closed))
/** The lens as rings shrinking to the middle, gently domed so it sweeps up reflections. */
const lens = (m) => {
  const mesh = { positions: [], normals: [], index: [] }, rings = 5, around = 28
  for (let r = 0; r <= rings; r++) for (let i = 0; i < around; i++) {
    const p = rim(m, (i / around) * Math.PI * 2, -0.0005), k = r / rings
    const x = mix(m * GLASSES.x, p.x, k), y = mix(GLASSES.y, p.y, k), dome = 0.0035 * (1 - k * k)
    mesh.positions.push(x, y, wrapZ(x) + dome)
    const n = new Vector3(4.6 * x + (x - m * GLASSES.x) * 5, (y - GLASSES.y) * 6, 1).normalize()
    mesh.normals.push(n.x, n.y, n.z)
    if (r === rings) continue
    const a = r * around + i, b = r * around + ((i + 1) % around)
    if (m > 0) mesh.index.push(a, a + around, b + around, a, b + around, b)
    else mesh.index.push(a, b + around, a + around, a, b, b + around)
  }
  return mesh
}

export function bakeFigure(file) {
  const [lx, ly, lz] = LAPTOP.pos
  const hands = sides.map(([, m]) => hand(m))
  const all = (x, y, z) => Math.min(head(x, y, z), hair(x, y, z), hoodie(x, y, z), trousers(x, y, z), hands[0](x, y, z), hands[1](x, y, z), y + 0.002)
  const model = new Model(bones, all)
  const on = (bone) => () => [[bone, 1]]
  const neckWeights = (_x, y) => {
    const a = smooth(1.27, 1.32, y), b = smooth(1.35, 1.4, y)
    return [['chest', 1 - a], ['neck', a * (1 - b)], ['head', a * b]]
  }

  model.addField(head, PART.skin, { min: [-0.17, 1.24, -0.18], max: [0.17, 1.77, 0.2], step: 0.0052, triangles: 4600, weigh: neckWeights })
  model.addField(hair, PART.hair, { min: [-0.2, 1.42, -0.21], max: [0.2, 1.84, 0.2], step: 0.0052, triangles: 5600, soften: 1.1, weigh: on('head') })
  model.addField(hoodie, PART.hoodie, { min: [-0.5, 0.76, -0.2], max: [0.5, 1.42, 0.2], step: 0.0066, triangles: 6200, weigh: hoodieWeights })
  model.addField(trousers, PART.trousers, {
    min: [-0.24, 0.05, -0.15], max: [0.24, 0.86, 0.15], step: 0.0078, triangles: 1700,
    weigh: (_x, y) => { const t = Math.min(1, Math.max(0, (y - 0.13) / 0.6)); return [['hips', t], ['feet', 1 - t]] },
  })
  sides.forEach(([s, m], i) => {
    const w = mirror(m, WRIST), pad = 0.17
    model.addField(hands[i], PART.hand, { min: w.map((v, a) => v - (a === 2 ? 0.08 : pad)), max: w.map((v, a) => v + (a === 2 ? 0.1 : pad)), step: 0.0042, triangles: 1250, weigh: on(`hand${s}`) })
    const min = [m * 0.1 - 0.17, -0.01, -0.15], max = [m * 0.1 + 0.17, 0.24, 0.27]
    model.addField(shoe(m), PART.shoe, { min, max, step: 0.006, triangles: 760, weigh: on('feet') })
    model.addField(sole(m), PART.sole, { min, max, step: 0.006, triangles: 360, weigh: on('feet') })
  })
  const slab = (w, r, x) => indexed(new RoundedBoxGeometry(w, LAPTOP.h, LAPTOP.d, 2, r).translate(lx + x, ly, lz))
  for (const x of [-0.0044, 0.0044]) model.add(fromGeometry(slab(0.0078, 0.0036, x)), PART.laptop, on('laptop'), false)

  // Small parts from here on: drawn, but left out of shadows and reflections.
  model.beginDetails()
  sides.forEach(([s, m]) => {
    const eye = new SphereGeometry(EYE.r, 22, 14).rotateX(Math.PI / 2).translate(m * EYE.x, EYE.y, EYE.z)
    model.add(fromGeometry(eye), PART.eye, on(`eye${s}`), false)
    const lid = new SphereGeometry(EYE.r * 1.05, 22, 7, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(m * EYE.x, EYE.y, EYE.z)
    model.add(fromGeometry(lid), PART.lid, on(`lid${s}`), false)

    // Straight, full brows, thicker toward the nose.
    const brow = [[0.02, 1.6085], [0.042, 1.612], [0.066, 1.6125], [0.089, 1.604]].map(([x, y]) => new Vector3(m * x, y, faceZ(x, y) + 0.0015))
    const thick = tube(brow, 0.0072, 12, false, 7)
    model.add(thick, PART.hair, on(`brow${s}`), false)
    model.add(fromGeometry(new SphereGeometry(0.0072, 7, 5).translate(...brow[0])), PART.hair, on(`brow${s}`), false)
    model.add(fromGeometry(new SphereGeometry(0.0072, 7, 5).translate(...brow[3])), PART.hair, on(`brow${s}`), false)

    const path = [[0.034, 1.282, 0.11], [0.038, 1.24, 0.115], [0.044, 1.15, 0.12], [0.043, 1.0, 0.13]].map(([x, y, z]) => {
      const p = [m * x, y + (m > 0 && y < 1.1 ? 0.03 : 0), z]
      for (let k = 0; k < 5; k++) p[2] -= (hoodie(...p) - 0.0045) * 0.9
      return new Vector3(...p)
    })
    // The cord comes out of the cloth rather than starting on top of it.
    path.unshift(path[0].clone().add(new Vector3(0, 0.006, -0.016)))
    const hang = (_x, y) => trunk(y)
    model.add(tube(path, 0.0055, 14), PART.string, hang, false)
    model.add(fromGeometry(new CapsuleGeometry(0.0068, 0.024, 2, 7).translate(...path.at(-1))), PART.string, hang, false)

    model.add(tube([...Array(24)].map((_, i) => rim(m, (i / 24) * Math.PI * 2)), 0.0034, 40, true), PART.frame, on('glasses'), false)
    model.add(lens(m), PART.lens, on('glasses'), false)
    const hinge = rim(m, 0.62)
    const temple = [hinge, new Vector3(m * 0.108, hinge.y + 0.001, hinge.z - 0.012), new Vector3(m * 0.124, 1.572, 0.05), new Vector3(m * 0.128, 1.57, -0.02)]
    model.add(tube(temple, 0.0032, 12), PART.frame, on('glasses'), false)
  })
  const inner = rim(1, 2.35), low = rim(1, 2.95)
  model.add(tube([new Vector3(-inner.x, inner.y, inner.z), new Vector3(0, inner.y + 0.001, 0.157), inner], 0.0028, 8), PART.frame, on('glasses'), false)
  model.add(tube([new Vector3(-low.x, low.y, low.z), new Vector3(0, low.y + 0.007, 0.159), low], 0.0028, 8), PART.frame, on('glasses'), false)

  // Watch on the left wrist, dial on the back of the hand's side.
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...along))
  const strap = new CylinderGeometry(0.0288, 0.0288, 0.017, 20, 1, true).applyQuaternion(turn).translate(...handSpace(1, 0.006, 0, 0))
  model.add(fromGeometry(strap), PART.strap, on('handL'), false)
  const outward = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...palmward).negate())
  model.add(fromGeometry(new CylinderGeometry(0.0155, 0.0165, 0.007, 20).applyQuaternion(outward).translate(...handSpace(1, 0.006, 0, -0.03))), PART.dial, on('handL'), false)
  return model.write(file)
}

/** RoundedBoxGeometry has no index; give it the trivial one. */
function indexed(g) {
  return g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()])
}
