import * as THREE from 'three'
import { NAME, smoothstep } from '../../lib/layout'
import { bus } from '../../lib/walk'
import type { Frame } from '../types'
import type { Letter } from './letters'
import { NO_MIRROR } from './mirror'

const WAIT = 0.35, STAGGER = 0.09, RISE = 1.1
/** Share of the rise after which a letter counts as standing. */
const LANDS = 0.72
const DEEP = NAME.height + 0.4
const CENTRE_Z = NAME.frontZ - NAME.depth / 2
const PUFFS = 22
const MARGIN = 5

/**
 * The opening: letters come up through the plaza one after another, each with a thud, a breath of
 * dust and a ring on the wet floor, and leave a contact shadow behind.
 */
export function createRise(letters: Letter[], drop: { value: number[] }) {
  const n = letters.length
  /** Seconds since each letter landed; negative before that. */
  const uSince = { value: letters.map(() => -1) }
  const uShade = { value: letters.map(() => 0) }
  const uPixels = { value: 1 }
  const uHaze = { value: new THREE.Color(0.5, 0.56, 0.62) }

  const plane = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const quads = new THREE.InstancedBufferGeometry()
  quads.index = plane.index
  quads.setAttribute('position', plane.attributes.position)
  quads.setAttribute('foot', new THREE.InstancedBufferAttribute(new Float32Array(letters.flatMap((l, i) => [l.x, l.half, i])), 3))
  quads.instanceCount = n
  const feet = new THREE.Mesh(quads, new THREE.ShaderMaterial({
    uniforms: { uSince, uShade }, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
      attribute vec3 foot;
      uniform float uSince[${n}], uShade[${n}];
      varying vec2 vAt; varying vec2 vHalf; varying float vSince, vShade;
      void main() {
        int i = int(foot.z + 0.5);
        vSince = uSince[i];
        vShade = uShade[i];
        vHalf = vec2(foot.y, ${(NAME.depth / 2).toFixed(2)});
        vAt = position.xz * (vHalf + ${MARGIN.toFixed(1)});
        gl_Position = projectionMatrix * viewMatrix * vec4(foot.x + vAt.x, 0.008, ${CENTRE_Z.toFixed(2)} + vAt.y, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt; varying vec2 vHalf; varying float vSince, vShade;
      void main() {
        float d = length(max(abs(vAt) - vHalf, 0.0));
        float shade = 0.42 * vShade * exp(-d * 1.5) * smoothstep(${MARGIN.toFixed(1)}, 2.0, d);
        float ring = 0.0;
        if (vSince > 0.0 && vSince < 1.6) {
          float r = 4.6 * (1.0 - exp(-vSince * 2.2));
          ring = smoothstep(0.5, 0.0, abs(d - r)) - 0.5 * smoothstep(0.5, 0.0, abs(d - r + 0.6));
          ring *= 0.3 * (1.0 - vSince / 1.6);
        }
        gl_FragColor = vec4(vec3(0.75, 0.85, 0.95) * max(ring, 0.0), shade + max(-ring, 0.0));
      }`,
  }))
  feet.frustumCulled = false
  feet.renderOrder = 6
  feet.layers.set(NO_MIRROR)

  const from: number[] = [], away: number[] = []
  letters.forEach((l, i) => {
    for (let k = 0; k < PUFFS; k++) {
      const side = Math.random() * 2 - 1, front = Math.random() < 0.75 ? 1 : -1
      from.push(l.x + side * l.half, 0.1, CENTRE_Z + front * (NAME.depth / 2))
      away.push(side * 1.6 + Math.random() - 0.5, 0.5 + Math.random() * 1.3, front * (0.7 + Math.random() * 1.8), i)
    }
  })
  const cloud = new THREE.BufferGeometry()
  cloud.setAttribute('position', new THREE.Float32BufferAttribute(from, 3))
  cloud.setAttribute('away', new THREE.Float32BufferAttribute(away, 4))
  const dust = new THREE.Points(cloud, new THREE.ShaderMaterial({
    uniforms: { uSince, uPixels, uHaze }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 away;
      uniform float uSince[${n}], uPixels;
      varying float vAlpha;
      void main() {
        float s = uSince[int(away.w + 0.5)], life = clamp(s / 1.5, 0.0, 1.0);
        vec4 mv = viewMatrix * vec4(position + away.xyz * (1.0 - exp(-s * 2.6)) * 0.9, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uPixels * (0.6 + 1.9 * life) / -mv.z;
        vAlpha = s < 0.0 ? 0.0 : 0.26 * smoothstep(0.0, 0.08, life) * (1.0 - life) * (1.0 - life);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uHaze;
      varying float vAlpha;
      void main() { gl_FragColor = vec4(uHaze, vAlpha * smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5))); }`,
  }))
  dust.frustumCulled = false
  dust.renderOrder = 7

  let clock = -1, done = false
  function settle() {
    done = true
    drop.value.fill(0)
    uShade.value.fill(1)
    uSince.value.fill(9)
    dust.visible = false
  }
  drop.value.fill(DEEP)
  dust.visible = false

  function update(f: Frame) {
    if (done) return
    if (clock < 0) {
      // Loaded somewhere down the hall, or motion is unwelcome: the name has always been there.
      if (f.reduced || f.camera.position.z < NAME.frontZ + 24) return settle()
      if (!f.entered) return
      clock = 0
      dust.visible = true
    }
    clock += f.dt
    for (let i = 0; i < n; i++) {
      const t = (clock - WAIT - i * STAGGER) / RISE
      const left = 1 - Math.min(1, Math.max(0, t))
      drop.value[i] = DEEP * left ** 4
      const since = (t - LANDS) * RISE
      if (since >= 0 && uSince.value[i] < 0 && f.camera.position.z > 0) {
        bus.emit('sound', { name: 'thud', pan: Math.max(-1, Math.min(1, letters[i].x / 34)), distance: 6 })
      }
      uSince.value[i] = since
      uShade.value[i] = smoothstep(0.35, 1, t)
    }
    if (uSince.value[n - 1] > 1.7) settle()
  }
  return { objects: [feet, dust], update, resize: (pixels: number) => { uPixels.value = pixels } }
}
