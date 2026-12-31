// Signed distance helpers and a surface-nets polygoniser, used offline by bake.mjs.
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

/** Rounded union, subtraction and intersection; k is the blend width in metres. */
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25 }
export const smax = (a, b, k) => -smin(-a, -b, k)

export const sphere = (cx, cy, cz, r) => (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - r
export const ellipsoid = (cx, cy, cz, rx, ry, rz) => (x, y, z) => {
  const X = x - cx, Y = y - cy, Z = z - cz
  const k0 = Math.hypot(X / rx, Y / ry, Z / rz)
  const k1 = Math.hypot(X / (rx * rx), Y / (ry * ry), Z / (rz * rz))
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
}
/** Capsule from a to b whose radius goes from ra to rb. */
export const limb = (a, b, ra, rb = ra) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len2 = dx * dx + dy * dy + dz * dz
  return (x, y, z) => {
    const X = x - a[0], Y = y - a[1], Z = z - a[2]
    const t = clamp((X * dx + Y * dy + Z * dz) / len2, 0, 1)
    return Math.hypot(X - dx * t, Y - dy * t, Z - dz * t) - mix(ra, rb, t)
  }
}
export const box = (cx, cy, cz, hx, hy, hz, r) => (x, y, z) => {
  const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r, qz = Math.abs(z - cz) - hz + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r
}
/** Ring lying in the plane of an ellipse (rx, rz) around +Y, tilted about X. */
export const ring = (cx, cy, cz, rx, rz, r, tilt = 0) => {
  const c = Math.cos(tilt), s = Math.sin(tilt)
  return (x, y, z) => {
    const Y = (y - cy) * c - (z - cz) * s, Z = (y - cy) * s + (z - cz) * c, X = x - cx
    const k0 = Math.hypot(X / rx, Z / rz), k1 = Math.hypot(X / (rx * rx), Z / (rz * rz))
    const radial = k1 < 1e-9 ? -Math.min(rx, rz) : (k0 * (k0 - 1)) / k1
    return Math.hypot(radial, Y) - r
  }
}

/** Joins parts in order. Each part: { d, k, bone }. */
export const join = (parts) => (x, y, z) => {
  let d = parts[0].d(x, y, z)
  for (let i = 1; i < parts.length; i++) d = smin(d, parts[i].d(x, y, z), parts[i].k)
  return d
}

export const gradient = (d, x, y, z, e = 0.0015) => {
  const gx = d(x + e, y, z) - d(x - e, y, z), gy = d(x, y + e, z) - d(x, y - e, z), gz = d(x, y, z + e) - d(x, y, z - e)
  const l = Math.hypot(gx, gy, gz) || 1
  return [gx / l, gy / l, gz / l]
}

/** Polygonises d inside [min, max]; vertices are pulled onto the exact surface. `soften` widens the reach of the normals, in steps. */
export function surfaceNets(d, min, max, step, soften = 0.3) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / step) + 1)
  const at = (i, j, k) => i + n[0] * (j + n[1] * k)
  const field = new Float32Array(n[0] * n[1] * n[2])
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++)
    field[at(i, j, k)] = d(min[0] + i * step, min[1] + j * step, min[2] + k * step)
  const cell = new Int32Array(field.length).fill(-1)
  const positions = [], normals = [], index = []
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let sx = 0, sy = 0, sz = 0, hits = 0
    const edge = (a, b, c, u, v, w) => {
      const f0 = field[at(i + a, j + b, k + c)], f1 = field[at(i + u, j + v, k + w)]
      if (f0 < 0 === f1 < 0) return
      const t = f0 / (f0 - f1)
      sx += mix(a, u, t); sy += mix(b, v, t); sz += mix(c, w, t); hits++
    }
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1) }
    if (!hits) continue
    let x = min[0] + (i + sx / hits) * step, y = min[1] + (j + sy / hits) * step, z = min[2] + (k + sz / hits) * step
    for (let s = 0; s < 3; s++) {
      const g = gradient(d, x, y, z), here = d(x, y, z), e = 0.0008
      // Fields made of stretched shapes are steeper than a true distance; divide that out.
      const slope = Math.max(1, Math.abs(d(x + g[0] * e, y + g[1] * e, z + g[2] * e) - here) / e)
      const v = clamp(here / slope, -step * 0.4, step * 0.4)
      x -= g[0] * v; y -= g[1] * v; z -= g[2] * v
    }
    cell[at(i, j, k)] = positions.length / 3
    positions.push(x, y, z)
    normals.push(...gradient(d, x, y, z, step * soften))
  }
  const quad = (a, b, c, e, flip) => {
    if (a < 0 || b < 0 || c < 0 || e < 0) return
    if (flip) index.push(a, c, b, a, e, c)
    else index.push(a, b, c, a, c, e)
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const f = field[at(i, j, k)] < 0
    if (f !== field[at(i + 1, j, k)] < 0) quad(cell[at(i, j - 1, k - 1)], cell[at(i, j, k - 1)], cell[at(i, j, k)], cell[at(i, j - 1, k)], !f)
    if (f !== field[at(i, j + 1, k)] < 0) quad(cell[at(i - 1, j, k - 1)], cell[at(i - 1, j, k)], cell[at(i, j, k)], cell[at(i, j, k - 1)], !f)
    if (f !== field[at(i, j, k + 1)] < 0) quad(cell[at(i - 1, j - 1, k)], cell[at(i, j - 1, k)], cell[at(i, j, k)], cell[at(i - 1, j, k)], !f)
  }
  return { positions, normals, index }
}
