import * as THREE from 'three'
import { TERRACE } from '../../lib/layout'
import { bus } from '../../lib/walk'
import type { Frame } from '../types'

const SHELLS = 7, SPARKS = 230, SPREAD = 1.8, LIFE = 2.9
const COLORS = [[2.6, 1.35, 0.42], [0.45, 0.75, 2.9], [2.3, 2, 1.5], [1.2, 1.7, 2.6]]

/** Seven shells around the last frame when the mascot lights up. Sparks are flown by the GPU. */
export function createFireworks() {
  const count = SHELLS * SPARKS
  const origin = new Float32Array(count * 4), velocity = new Float32Array(count * 4), color = new Float32Array(count * 3)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('origin', new THREE.BufferAttribute(origin, 4))
  geometry.setAttribute('velocity', new THREE.BufferAttribute(velocity, 4))
  geometry.setAttribute('tint', new THREE.BufferAttribute(color, 3))
  const uniforms = { uTime: { value: 99 }, uPixels: { value: 1 } }
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute vec4 origin, velocity;
      attribute vec3 tint;
      uniform float uTime, uPixels;
      varying vec3 vColor;
      void main() {
        float t = uTime - origin.w, life = t / ${LIFE.toFixed(1)} / (0.7 + 0.3 * velocity.w);
        // Drag stops the burst quickly; after that sparks hang and sink.
        vec3 p = origin.xyz + velocity.xyz * (1.0 - exp(-t * 2.3)) / 2.3;
        p.y -= 0.62 * t * t;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = t < 0.0 || life > 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
        gl_PointSize = clamp(uPixels * (0.36 - 0.14 * life) / -mv.z, 1.5, 24.0);
        float twinkle = mix(1.0, 0.35 + 0.65 * step(0.45, fract(velocity.w * 37.0 + t * (5.0 + 6.0 * velocity.w))), smoothstep(0.35, 0.6, life));
        vColor = mix(vec3(3.0), tint, smoothstep(0.0, 0.14, life)) * twinkle * pow(1.0 - clamp(life, 0.0, 1.0), 1.1);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      void main() { gl_FragColor = vec4(vColor * smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5)), 1.0); }`,
  }))
  points.frustumCulled = false
  points.renderOrder = 9
  points.visible = false

  function launch() {
    for (let s = 0; s < SHELLS; s++) {
      const side = s % 2 ? 1 : -1
      // The higher the shell the further off it is, so every one opens inside the picture.
      const y = 11 + Math.random() * 12, away = 14 + (y - 11) * 2.1
      const x = side * (3 + Math.random() * away * 0.55), z = TERRACE.z - away
      const delay = (s / (SHELLS - 1)) * SPREAD
      const speed = 14 + Math.random() * 7
      const main = COLORS[s % COLORS.length], other = COLORS[(s + 2) % COLORS.length]
      for (let i = 0; i < SPARKS; i++) {
        const k = s * SPARKS + i
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u)
        const v = speed * (0.72 + 0.28 * Math.random())
        origin.set([x, y, z, delay], k * 4)
        velocity.set([Math.cos(a) * r * v, u * v, Math.sin(a) * r * v, Math.random()], k * 4)
        color.set(i % 5 ? main : other, k * 3)
      }
      bus.emit('sound', { name: 'firework', delay, pan: Math.max(-1, Math.min(1, x / 16)), distance: Math.hypot(x, y, away), level: 0.8 + Math.random() * 0.2 })
    }
    for (const name of ['origin', 'velocity', 'tint']) geometry.attributes[name].needsUpdate = true
    uniforms.uTime.value = 0
    points.visible = true
  }

  let reduced = false
  bus.on('celebrate', () => { if (!reduced) launch() })
  return {
    points,
    update(f: Frame) {
      reduced = f.reduced
      if (!points.visible) return
      uniforms.uTime.value += f.dt
      if (uniforms.uTime.value > SPREAD + LIFE) points.visible = false
    },
    resize: (pixels: number) => { uniforms.uPixels.value = pixels },
  }
}
