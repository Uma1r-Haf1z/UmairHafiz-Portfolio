import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { DOOR, NAME } from '../../lib/layout'
import { extrude, SINK } from './bracket'
import type { PhaseUniforms } from './phase'
import { inSunlight } from './sunlight'

/** Heavy grotesque capitals, drawn for this name. Units are cap heights; x starts at 0. */
type Glyph = { width: number; shape: THREE.Shape }

const STEM = 0.235, BAR = 0.2

function poly(...points: [number, number][]) {
  const s = new THREE.Shape()
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  return s
}

const glyphs: Record<string, () => Glyph> = {
  U() {
    const w = 0.64, r = w / 2, ry = 0.4, inner = r - STEM
    const s = new THREE.Shape()
    s.moveTo(0, 1)
    s.lineTo(0, ry)
    s.absellipse(r, ry, r, ry + 0.012, Math.PI, Math.PI * 2, false)
    s.lineTo(w, 1)
    s.lineTo(w - STEM, 1)
    s.lineTo(w - STEM, ry)
    s.absellipse(r, ry, inner, ry - BAR, 0, Math.PI, true)
    s.lineTo(STEM, 1)
    s.closePath()
    return { width: w, shape: s }
  },
  M() {
    const w = 0.78, m = w / 2, stem = 0.2
    return {
      width: w,
      shape: poly(
        [0, 0], [0, 1], [0.262, 1], [m, 0.47], [w - 0.262, 1], [w, 1], [w, 0], [w - stem, 0],
        [w - stem, 0.6], [m + 0.085, 0.06], [m - 0.085, 0.06], [stem, 0.6], [stem, 0],
      ),
    }
  },
  A() {
    const w = 0.8, apex = 0.27, leg = 0.242
    const slope = (w - apex) / 2 // horizontal run of the outer edge over one cap height
    const bar = [0.155, 0.32] as const
    const shape = poly(
      [0, 0], [slope, 1], [slope + apex, 1], [w, 0], [w - leg, 0], [w - leg - slope * bar[0], bar[0]], [leg + slope * bar[0], bar[0]], [leg, 0],
    )
    const peak = (w / 2 - leg) / slope
    const hole = new THREE.Path()
    hole.moveTo(leg + slope * bar[1], bar[1])
    hole.lineTo(w - leg - slope * bar[1], bar[1])
    hole.lineTo(w / 2, peak)
    hole.closePath()
    shape.holes.push(hole)
    return { width: w, shape }
  },
  I: () => ({ width: STEM, shape: poly([0, 0], [0, 1], [STEM, 1], [STEM, 0]) }),
  R() {
    const w = 0.655, r = 0.31, cx = 0.325, cy = 1 - r, end = -0.86
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(0, 1)
    s.lineTo(cx, 1)
    s.absarc(cx, cy, r, Math.PI / 2, end, true)
    s.lineTo(w, 0)
    s.lineTo(w - 0.262, 0)
    s.lineTo(0.285, 0.345)
    s.lineTo(STEM, 0.345)
    s.lineTo(STEM, 0)
    s.closePath()
    const ri = r - BAR
    const hole = new THREE.Path()
    hole.moveTo(STEM, 1 - BAR)
    hole.lineTo(cx, 1 - BAR)
    hole.absarc(cx, cy, ri, Math.PI / 2, -Math.PI / 2, true)
    hole.lineTo(STEM, cy - ri)
    hole.closePath()
    s.holes.push(hole)
    return { width: w, shape: s }
  },
  H() {
    const w = 0.72
    return {
      width: w,
      shape: poly(
        [0, 0], [0, 1], [STEM, 1], [STEM, 0.61], [w - STEM, 0.61], [w - STEM, 1], [w, 1], [w, 0], [w - STEM, 0], [w - STEM, 0.4], [STEM, 0.4], [STEM, 0],
      ),
    }
  },
  F: () => ({
    width: 0.58,
    shape: poly([0, 0], [0, 1], [0.58, 1], [0.58, 1 - BAR], [STEM, 1 - BAR], [STEM, 0.59], [0.54, 0.59], [0.54, 0.39], [STEM, 0.39], [STEM, 0]),
  }),
  Z() {
    const w = 0.69
    return {
      width: w,
      shape: poly([0, 0], [0, 0.2], [0.385, 1 - BAR], [0.025, 1 - BAR], [0.025, 1], [w - 0.01, 1], [w - 0.01, 0.8], [0.325, BAR], [w, BAR], [w, 0]),
    }
  },
}

/** Gap after each pair, in cap heights. Slanted sides sit closer than upright ones. */
const KERN: Record<string, number> = { UM: 0.05, MA: 0.02, AI: 0.025, IR: 0.05, HA: 0.035, AF: 0.04, FI: 0.06, IZ: 0.065 }

export type Letter = { x: number; half: number }

/** Lays a word out and returns one geometry per letter, starting at x = 0. */
function word(text: string) {
  const parts: { geometry: THREE.BufferGeometry; x: number; width: number }[] = []
  let x = 0
  for (let i = 0; i < text.length; i++) {
    const { width, shape } = glyphs[text[i]]()
    const geometry = extrude(scaled(shape, NAME.height), NAME.depth, 0.07, 20)
    parts.push({ geometry, x: x * NAME.height, width: width * NAME.height })
    x += width + (KERN[text.slice(i, i + 2)] ?? 0)
  }
  return { parts, width: x * NAME.height }
}

function scaled(shape: THREE.Shape, k: number) {
  const { shape: outer, holes } = shape.extractPoints(24)
  const s = new THREE.Shape(outer.map((p) => p.clone().multiplyScalar(k)))
  s.holes = holes.map((h) => new THREE.Path(h.map((p) => p.clone().multiplyScalar(k))))
  return s
}

/** The name as one mesh. `drop` holds how far each letter, left to right, is sunk into the ground. */
export function createLetters(phase: PhaseUniforms) {
  const start = DOOR.halfWidth + 1 + NAME.gap
  const left = word(NAME.left), right = word(NAME.right)
  const letters: Letter[] = []
  const parts = [...left.parts.map((p) => ({ ...p, x: p.x - start - left.width })), ...right.parts.map((p) => ({ ...p, x: p.x + start }))]
  const geometry = mergeGeometries(parts.map(({ geometry: g, x, width }, i) => {
    letters.push({ x: x + width / 2, half: width / 2 })
    g.translate(x, 0, NAME.frontZ - NAME.depth / 2)
    return g.setAttribute('letter', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1))
  }))
  const drop = { value: letters.map(() => 0) }
  const material = inSunlight(new THREE.MeshLambertMaterial({ color: 0xffffff }), phase, {
    key: 'letters', uniforms: { uDrop: drop },
    vertexPars: `attribute float letter; uniform float uDrop[${letters.length}]; varying vec3 vFacing;`,
    vertexStart: 'transformed.y -= uDrop[int(letter + 0.5)];',
    vertex: 'vFacing = normal;',
    pars: 'varying vec3 vFacing;',
    final: /* glsl */ `
      float face = smoothstep(0.55, 0.95, vFacing.z);
      vec3 navy = mix(vec3(0.05, 0.068, 0.094), vec3(0.005, 0.0165, 0.036), face);
      navy *= 0.75 + 0.25 * smoothstep(0.0, 5.0, vWorld.y);
      outgoingLight *= navy;`,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = 'name'
  mesh.position.y = -SINK
  mesh.frustumCulled = false
  return { mesh, letters, drop }
}
