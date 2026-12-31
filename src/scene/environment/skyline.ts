import * as THREE from 'three'
import type { PhaseUniforms } from './phase'

/** Deterministic, so the skyline is the same on every visit. */
function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

type Tower = { x: number; z: number; w: number; h: number; d: number }

function layout() {
  const next = random(71)
  const towers: Tower[] = []
  // Straight ahead, beyond the terrace; a gap in the middle leaves the end of the hall open.
  for (let i = 0; i < 40; i++) {
    const x = (next() - 0.5) * 700
    towers.push({ x: x + Math.sign(x) * 34, z: -330 - next() * 170, w: 20 + next() * 34, h: 16 + next() ** 2 * 46, d: 24 })
  }
  // Both sides, two rows deep, close enough to be seen between the fins.
  for (const side of [1, -1]) {
    for (let i = 0; i < 38; i++) {
      const near = i % 2
      towers.push({
        x: side * (near ? 88 + next() * 40 : 150 + next() * 90), z: 45 - i * 9.6 - next() * 9,
        w: 14 + next() * 18, h: near ? 9 + next() ** 2 * 24 : 18 + next() ** 2 * 44, d: 10 + next() * 14,
      })
    }
  }
  return towers
}

const vert = /* glsl */ `
varying vec3 vDir; varying vec2 vFace; varying float vTone, vUp;
void main() {
  vec4 world = instanceMatrix * vec4(position, 1.0);
  vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vFace = vec2(abs(normal.x) > 0.5 ? position.z * size.z : position.x * size.x, position.y * size.y);
  float seed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.071);
  vFace.x += floor(seed * 900.0) * 3.0 + 400.0;
  vTone = seed * 0.55 + abs(normal.x) * 0.3;
  vUp = world.y;
  vDir = world.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * world;
}`

const frag = /* glsl */ `
uniform vec3 uHorizon, uMid, uZenith;
uniform float uNight, uDusk, uTime;
varying vec3 vDir; varying vec2 vFace; varying float vTone, vUp;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  float up = normalize(vDir).y;
  vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.2, up));
  float away = smoothstep(80.0, 420.0, length(vDir));
  float dark = clamp(uDusk + uNight, 0.0, 1.0);
  // By day hardly darker than the haze; from dusk on, silhouettes with a few windows lit.
  vec3 body = mix(uHorizon, uMid, (0.24 + 0.5 * vTone) * smoothstep(-8.0, 22.0, vUp) * (1.0 - 0.45 * away));
  vec3 evening = mix(mix(uMid, uZenith, 0.45 + 0.4 * vTone) * mix(0.5, 0.62, uNight), sky, 0.25 + 0.5 * away);
  vec3 color = mix(body, evening, dark);
  if (dark > 0.02) {
    vec2 grid = vFace / vec2(2.1, 2.6), cell = floor(grid), at = fract(grid);
    vec2 blur = fwidth(grid) * 0.75 + 0.02;
    vec2 pane = smoothstep(vec2(0.24) - blur, vec2(0.24) + blur, at) * smoothstep(vec2(0.76) + blur, vec2(0.76) - blur, at);
    float seed = hash(cell);
    float on = step(0.84 - 0.05 * uNight, seed) * step(1.0, cell.y) * step(0.12, hash(vec2(cell.y, floor(cell.x / 5.0))));
    float flicker = 0.86 + 0.14 * sin(uTime * (0.6 + 2.0 * hash(cell + 3.0)) + seed * 900.0);
    vec3 lamp = hash(cell + 9.0) > 0.22 ? vec3(1.0, 0.6, 0.28) : vec3(0.5, 0.72, 1.0);
    float crowd = max(blur.x, blur.y);
    color += lamp * on * pane.x * pane.y * flicker * dark * mix(0.75, 0.4, smoothstep(0.1, 0.8, crowd)) * (0.35 + 0.65 * hash(cell + 5.0)) * (1.0 - 0.45 * away);
  }
  gl_FragColor = vec4(color, 1.0);
}`

/** A pale city in the haze on three sides. */
export function createCity(phase: PhaseUniforms) {
  const towers = layout()
  const { uHorizon, uMid, uZenith, uNight, uDusk, uTime } = phase
  const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { uHorizon, uMid, uZenith, uNight, uDusk, uTime } }),
    towers.length,
  )
  const m = new THREE.Matrix4()
  towers.forEach((t, i) => mesh.setMatrixAt(i, m.makeScale(t.w, t.h, t.d).setPosition(t.x, 0, t.z)))
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  return mesh
}
