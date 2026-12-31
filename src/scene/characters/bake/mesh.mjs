// Collects polygonised parts into one skinned mesh and writes the compact .bin read by ../model.ts.
import { writeFileSync } from 'node:fs'
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import { clamp, surfaceNets } from './sdf.mjs'

await MeshoptSimplifier.ready

export class Model {
  /** bones: [{ name, parent, pos }] with pos in model space. occluder: distance to the whole figure, for baked occlusion. */
  constructor(bones, occluder) {
    this.bones = bones
    this.occluder = occluder
    this.positions = []; this.normals = []; this.extra = []; this.joints = []; this.weights = []; this.index = []
    this.details = Infinity
  }

  /** Triangles added after this go into the second range, see `split` in the header. */
  beginDetails() { this.details = this.index.length }

  boneId(name) {
    const id = this.bones.findIndex((b) => b.name === name)
    if (id < 0) throw new Error(`unknown bone ${name}`)
    return id
  }

  /** Adds raw triangles. `weigh(x, y, z)` returns [[bone, weight], ...]. */
  add(mesh, part, weigh, occluded = true) {
    const base = this.positions.length / 3
    for (let i = 0; i < mesh.positions.length; i += 3) {
      const p = mesh.positions.slice(i, i + 3), n = mesh.normals.slice(i, i + 3)
      this.positions.push(...p)
      this.normals.push(...n)
      this.extra.push(occluded ? this.occlusion(p, n) : 1, part)
      const w = weigh(...p).filter((e) => e[1] > 0.01).sort((a, b) => b[1] - a[1]).slice(0, 4)
      const total = w.reduce((s, e) => s + e[1], 0)
      let left = 255
      for (let k = 3; k >= 0; k--) {
        const value = k === 0 ? left : w[k] ? Math.round((w[k][1] / total) * 255) : 0
        left -= value
        this.joints[(base + i / 3) * 4 + k] = w[k] ? this.boneId(w[k][0]) : 0
        this.weights[(base + i / 3) * 4 + k] = value
      }
    }
    for (const i of mesh.index) this.index.push(base + i)
  }

  /** Polygonises a distance function finely, then simplifies to about `triangles`. */
  addField(d, part, { min, max, step, triangles, weigh, soften }) {
    const fine = surfaceNets(d, min, max, step, soften)
    this.add(simplify(fine, triangles), part, weigh)
  }

  occlusion([x, y, z], [nx, ny, nz]) {
    let shade = 0, weight = 1
    for (let s = 1; s <= 5; s++) {
      const h = 0.012 + s * 0.022
      shade += Math.max(0, h - this.occluder(x + nx * h, y + ny * h, z + nz * h)) * weight
      weight *= 0.72
    }
    return clamp(1 - shade * 6, 0.22, 1)
  }

  write(file) {
    const count = this.positions.length / 3
    if (count > 65535) throw new Error('too many vertices for 16-bit indices')
    let min = Infinity, max = -Infinity
    for (const v of this.positions) { min = Math.min(min, v); max = Math.max(max, v) }
    const scale = (max - min) / 65535
    const header = Buffer.from(JSON.stringify({ count, indexCount: this.index.length, split: Math.min(this.details, this.index.length), min, scale, bones: this.bones }))
    const pad = Buffer.alloc((4 - (header.length % 4)) % 4, 32)
    const length = Buffer.alloc(4)
    length.writeUInt32LE(header.length + pad.length)
    const bytes = (array) => { const b = Buffer.from(array.buffer); return Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]) }
    const out = Buffer.concat([
      length, header, pad,
      bytes(Uint16Array.from(this.positions, (v) => Math.round((v - min) / scale))),
      bytes(Uint16Array.from(this.index)),
      bytes(Int8Array.from(this.normals, (v) => Math.round(v * 127))),
      bytes(Uint8Array.from(this.extra, (v, i) => (i % 2 ? v : Math.round(v * 255)))),
      bytes(Uint8Array.from(this.joints)),
      bytes(Uint8Array.from(this.weights)),
    ])
    writeFileSync(file, out)
    return { file: file.toString().split('/').pop(), vertices: count, triangles: this.index.length / 3, kB: Math.round(out.length / 1024) }
  }
}

function simplify(mesh, triangles) {
  const positions = Float32Array.from(mesh.positions), normals = Float32Array.from(mesh.normals)
  const [index] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(mesh.index), positions, 3, normals, 3, [0.35, 0.35, 0.35], null, triangles * 3, 0.02, ['LockBorder'],
  )
  const seen = new Map(), out = { positions: [], normals: [], index: [] }
  for (const i of index) {
    if (!seen.has(i)) {
      seen.set(i, seen.size)
      out.positions.push(...positions.subarray(i * 3, i * 3 + 3))
      out.normals.push(...normals.subarray(i * 3, i * 3 + 3))
    }
    out.index.push(seen.get(i))
  }
  return out
}

/** Turns a three.js geometry into the plain arrays used here. */
export const fromGeometry = (g) => ({
  positions: [...g.attributes.position.array], normals: [...g.attributes.normal.array], index: [...g.index.array],
})
/** Weights that follow whichever bones' shapes are nearest. */
export const nearest = (parts, spread) => (x, y, z) => {
  const best = new Map()
  for (const p of parts) if (p.bone) best.set(p.bone, Math.min(best.get(p.bone) ?? Infinity, p.d(x, y, z)))
  const low = Math.min(...best.values())
  return [...best].map(([bone, d]) => [bone, Math.exp(-(d - low) / spread)])
}
