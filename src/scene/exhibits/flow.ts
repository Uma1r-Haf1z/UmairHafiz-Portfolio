import * as THREE from 'three'
import type { Flow } from '../../content/work'
import type { Route } from './pulses'
import { createSheet, fitText, toTexture, type Ctx } from './sheet'

/** Lays out a project's flow on its screen and draws it node by node. Units: the 1024-wide sheet of the screen face. */
export const FACE_W = 1024
export const MARGIN = 64
const BOX_H = 66
const ROW = 94

type Box = { x: number; y: number; w: number; label: string; at: number }
type Link = { points: [number, number][]; at: number }

function layout(flow: Flow, height: number) {
  const cols = Math.max(...flow.nodes.map((n) => n.col)) + 1
  const rows = Math.max(...flow.nodes.map((n) => n.row)) + 1
  const inner = FACE_W - MARGIN * 2
  const w = Math.min(172, (inner - 30 * (cols - 1)) / cols)
  const step = (inner - w) / (cols - 1)
  const top = height - 108 - BOX_H - (rows - 1) * (ROW - 22)
  const boxes = new Map<string, Box>()
  for (const n of flow.nodes) {
    boxes.set(n.id, { x: MARGIN + n.col * step, y: top + n.row * ROW, w, label: n.label, at: n.col + n.row * 0.5 })
  }
  const links = flow.links.map(([from, to]): Link => {
    const a = boxes.get(from)!, b = boxes.get(to)!
    return { points: linkPoints(a, b, step - w), at: a.at + 0.45 }
  })
  const list = [...boxes.values()]
  return { boxes: list, links, end: Math.max(...list.map((b) => b.at)) + 1, top: top - 8, bottom: top + (rows - 1) * ROW + BOX_H + 8 }
}

/** Straight along a row, straight down a column, or along the row and then a bend in the last gap. */
function linkPoints(a: Box, b: Box, gap: number): [number, number][] {
  const ay = a.y + BOX_H / 2, by = b.y + BOX_H / 2
  if (a.x === b.x) return [[a.x + a.w / 2, a.y + (by > ay ? BOX_H : 0)], [b.x + b.w / 2, b.y + (by > ay ? 0 : BOX_H)]]
  if (ay === by) return [[a.x + a.w, ay], [b.x, by]]
  const points: [number, number][] = [[a.x + a.w, ay]]
  const x0 = b.x - gap
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, s = t * t * (3 - 2 * t)
    points.push([x0 + gap * t, ay + (by - ay) * s])
  }
  return points.filter(([x, y], i) => !i || x !== points[i - 1][0] || y !== points[i - 1][1])
}

function drawBox(c: Ctx, b: Box) {
  c.beginPath()
  c.roundRect(b.x, b.y, b.w, BOX_H, 16)
  c.fillStyle = '#060b28'
  c.fill()
  c.strokeStyle = 'rgb(82,99,160)'
  c.lineWidth = 1.8
  c.stroke()
  const { size, lines } = fitText(c, b.label, { size: 18, color: '#e4e8f6', weight: 500, align: 'center' }, b.w - 14, 3)
  lines.forEach((l, i) => c.fillText(l, b.x + b.w / 2, b.y + BOX_H / 2 + size * 0.35 + (i - (lines.length - 1) / 2) * size * 1.18))
}

/** Collects quads that carry when they appear, so one mesh can draw the whole diagram in order. */
class Quads {
  position: number[] = []; uv: number[] = []; stage: number[] = []; index: number[] = []
  /** corners: x, y, u, v, along (0..1 down a link, -1 for a box), across (-1..1). */
  add(at: number, corners: number[][], z: number) {
    const n = this.position.length / 3
    for (const [x, y, u, v, along, across] of corners) {
      this.position.push(x, y, z)
      this.uv.push(u, v)
      this.stage.push(at, along, across)
    }
    this.index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3)
  }
}

const HALF_LINE = 5

function linkQuads(quads: Quads, link: Link) {
  const { points } = link
  const reach = [0]
  for (let i = 1; i < points.length; i++) reach.push(reach[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  const total = reach[reach.length - 1]
  // One shared normal per point keeps the ribbon closed round the bend.
  const sides = points.map((_, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy)
    return [(-dy / d) * HALF_LINE, (dx / d) * HALF_LINE]
  })
  for (let i = 1; i < points.length; i++) {
    quads.add(link.at, [i - 1, i].flatMap((k) => [-1, 1].map((s) =>
      [points[k][0] + sides[k][0] * s, points[k][1] + sides[k][1] * s, 0, 0, reach[k] / total, s])), 0)
  }
}

const vertexShader = /* glsl */`
  #include <fog_pars_vertex>
  attribute vec3 stage;
  varying vec2 vUv;
  varying vec3 vStage;
  void main() {
    vUv = uv;
    vStage = stage;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`

const fragmentShader = /* glsl */`
  #include <fog_pars_fragment>
  uniform sampler2D map;
  uniform float drawn, light;
  varying vec2 vUv;
  varying vec3 vStage;
  void main() {
    float since = drawn - vStage.x;
    if (vStage.y < 0.) {
      vec4 box = texture2D(map, vUv);
      float shown = smoothstep(0., .8, since);
      float flash = shown * (1. - shown) * 4.;
      gl_FragColor = vec4(box.rgb * light * mix(.45, 1. + flash * .5, shown), box.a * mix(.5, 1., shown));
    } else {
      float tip = clamp(since / .7, 0., 1.) - vStage.y;
      float shown = smoothstep(-.02, .02, tip) * step(.001, since);
      float line = 1. - smoothstep(.2, .2 + max(.3, fwidth(vStage.z)), abs(vStage.z));
      float head = shown * exp(-max(tip, 0.) * 9.) * step(since, .75);
      vec3 blue = vec3(.045, .13, .72);
      gl_FragColor = vec4(blue * light * (mix(.6, 1., shown) + head * 1.6), line * mix(.3, 1., shown));
    }
    #include <fog_fragment>
  }`

export type FlowDiagram = { mesh: THREE.Mesh; routes: Route[]; set: (drawn: number, light: number) => void }

/** The diagram as one mesh in panel metres, for a screen `w` metres wide. */
export function createFlow(flow: Flow, w: number, h: number, density: number, renderer: THREE.WebGLRenderer): FlowDiagram {
  const height = Math.round((FACE_W * h) / w)
  const { boxes, links, end, top, bottom } = layout(flow, height)
  const c = createSheet(FACE_W, bottom - top, density)
  c.translate(0, -top)
  for (const b of boxes) drawBox(c, b)

  const quads = new Quads()
  for (const l of links) linkQuads(quads, l)
  for (const b of boxes) {
    const pad = 3
    const corners = [[b.x - pad, b.y - pad], [b.x + b.w + pad, b.y - pad], [b.x - pad, b.y + BOX_H + pad], [b.x + b.w + pad, b.y + BOX_H + pad]]
    quads.add(b.at, corners.map(([x, y]) => [x, y, x / FACE_W, 1 - (y - top) / (bottom - top), -1, 0]), 0)
  }
  const k = w / FACE_W
  const place = ([x, y]: [number, number]): [number, number] => [x * k - w / 2, h / 2 - y * k]
  for (let i = 0; i < quads.position.length; i += 3) {
    const [x, y] = place([quads.position[i], quads.position[i + 1]])
    quads.position[i] = x
    quads.position[i + 1] = y
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(quads.position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(quads.uv, 2))
  geometry.setAttribute('stage', new THREE.Float32BufferAttribute(quads.stage, 3))
  geometry.setIndex(quads.index)

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    map: { value: toTexture(c, renderer) }, drawn: { value: 0 }, light: { value: 1 },
  }
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }))
  mesh.raycast = () => undefined
  mesh.renderOrder = 2
  return {
    mesh,
    routes: links.map((l) => ({ delay: l.at, points: l.points.map(place) })),
    set(drawn, light) { uniforms.drawn.value = drawn * end; uniforms.light.value = light },
  }
}
