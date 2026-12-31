import * as THREE from 'three'
import type { Frame } from '../types'
import { NO_MIRROR } from './mirror'

const BOX = new THREE.Vector3(15, 7.5, 34)

/** Dust that catches the warm light from dusk on. The cloud wraps around the walking camera. */
export function createMotes(low: boolean) {
  const count = low ? 110 : 260
  const position = new Float32Array(count * 3), seed = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    position.set([Math.random() * BOX.x, Math.random() * BOX.y, Math.random() * BOX.z], i * 3)
    seed[i] = Math.random()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
  const uniforms = { uTime: { value: 0 }, uAmount: { value: 0 }, uAt: { value: new THREE.Vector3() }, uBox: { value: BOX }, uSize: { value: 1 } }
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform vec3 uAt, uBox;
      uniform float uTime, uAmount, uSize;
      varying float vAlpha;
      void main() {
        vec3 drift = vec3(sin(uTime * 0.19 + seed * 40.0) * 0.5, uTime * (0.03 + seed * 0.05), cos(uTime * 0.15 + seed * 70.0) * 0.5);
        vec3 corner = vec3(-uBox.x * 0.5, 0.15, uAt.z - uBox.z + 1.0);
        vec3 p = corner + mod(position + drift - vec3(0.0, 0.0, corner.z), uBox);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(uSize * (0.5 + seed) / -mv.z, 1.5, 9.0);
        float blink = 0.55 + 0.45 * sin(uTime * (0.4 + seed) + seed * 90.0);
        vAlpha = uAmount * blink * smoothstep(0.8, 2.5, -mv.z) * smoothstep(33.0, 18.0, -mv.z) * smoothstep(0.15, 0.6, p.y) * smoothstep(7.6, 6.6, p.y);
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * 1.15, vAlpha * smoothstep(0.5, 0.12, d));
      }`,
  }))
  points.frustumCulled = false
  points.renderOrder = 8
  points.layers.set(NO_MIRROR)
  return {
    points,
    update(f: Frame) {
      uniforms.uAmount.value = Math.max(f.dusk * 0.8, f.night)
      points.visible = uniforms.uAmount.value > 0.02
      if (!f.reduced) uniforms.uTime.value += f.dt
      uniforms.uAt.value.copy(f.camera.position)
    },
    resize(pixels: number) {
      uniforms.uSize.value = pixels * 0.03
    },
  }
}
