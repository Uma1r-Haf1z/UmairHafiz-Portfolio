import * as THREE from 'three'
import { BLUE, createSheet, toTexture, type Ctx } from './sheet'

const PAINT = new Set<PropertyKey>(['stroke', 'fill', 'fillText', 'fillRect', 'strokeRect'])

/** Wraps a 2D context so every painting call goes through `paint` along with its place in the sequence. */
function staged(c: Ctx, paint: (index: number, kind: string, run: () => void) => void): Ctx {
  let index = 0
  return new Proxy(c, {
    get(target, key) {
      const value: unknown = Reflect.get(target, key, target)
      if (typeof value !== 'function') return value
      if (!PAINT.has(key)) return value.bind(target)
      return (...args: unknown[]) => paint(index++, key as string, () => value.apply(target, args))
    },
    set: (target, key, value) => Reflect.set(target, key, value, target),
  })
}

const vertexShader = /* glsl */`
  #include <fog_pars_vertex>
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`

const fragmentShader = /* glsl */`
  #include <fog_pars_fragment>
  uniform sampler2D map, order;
  uniform vec3 pen;
  uniform float drawn, light, ghost;
  varying vec2 vUv;
  void main() {
    vec4 ink = texture2D(map, vUv);
    const float feather = .09;
    float start = texture2D(order, vUv).r * (1. - feather);
    float shown = smoothstep(start, start + feather, drawn);
    // The newest strokes carry a trace of the pen's blue before they settle.
    vec3 color = mix(ink.rgb, pen, shown * (1. - shown) * 2.4) * light;
    gl_FragColor = vec4(color, ink.a * mix(ghost, 1., shown));
    #include <fog_fragment>
  }`

const plane = new THREE.PlaneGeometry(1, 1)

export type Drawing = {
  mesh: THREE.Mesh
  /** drawn 0..1: how much of the sequence is on the page. light: brightness of the ink. */
  set: (drawn: number, light: number) => void
}

/**
 * A line drawing that can draw itself. The art runs twice: once for its looks, and once onto a small map
 * where each stroke's shade says when it was made.
 */
export function createDrawing<T>(
  draw: (c: Ctx) => T, width: number, height: number, density: number, ghost: number, renderer: THREE.WebGLRenderer,
): Drawing & { result: T } {
  const looks = createSheet(width, height, density)
  let total = 0
  const result = draw(staged(looks, (_, __, run) => { total++; run() }))

  const order = createSheet(width, height, Math.min(density, 0.6))
  draw(staged(order, (index, kind, run) => {
    const { strokeStyle, fillStyle, lineWidth } = order
    const shade = Math.round((index / Math.max(1, total - 1)) * 255)
    order.setLineDash([])
    order.strokeStyle = order.fillStyle = `rgb(${shade},${shade},${shade})`
    // Wider than the ink, so soft edges take the same shade as the line they belong to.
    order.lineWidth = kind === 'stroke' ? lineWidth + 6 : 6
    run()
    if (kind === 'fill') order.stroke()
    Object.assign(order, { strokeStyle, fillStyle, lineWidth })
  }))
  const orderMap = new THREE.CanvasTexture(order.canvas)
  orderMap.generateMipmaps = false
  orderMap.minFilter = THREE.LinearFilter
  renderer.initTexture(orderMap)

  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    map: { value: toTexture(looks, renderer) }, order: { value: orderMap },
    pen: { value: new THREE.Color(BLUE) }, drawn: { value: 0 }, light: { value: 1 }, ghost: { value: ghost },
  }
  const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader, fog: true, transparent: true, depthWrite: false,
  }))
  mesh.raycast = () => undefined
  mesh.renderOrder = 2
  return { mesh, result, set(drawn, light) { uniforms.drawn.value = drawn; uniforms.light.value = light } }
}
