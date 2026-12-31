import * as THREE from 'three'
import { RIB } from './dimensions'
import { HALL } from '../../lib/layout'
import { createMirror, NO_MIRROR } from './mirror'
import type { SceneContext } from '../types'
import type { PhaseUniforms } from './phase'
import { inSunlight } from './sunlight'

const pars = /* glsl */ `
uniform sampler2D uMirror, uNoise;
uniform mat4 uMirrorMatrix;
uniform vec2 uTexel;`

const final = /* glsl */ `
vec3 toEye = cameraPosition - vWorld;
float eyeDistance = length(toEye);
float grazing = toEye.y / eyeDistance;

float indoors = smoothstep(1.4, -1.6, vWorld.z);
float n1 = texture2D(uNoise, vWorld.xz * 0.021).b;
float n2 = texture2D(uNoise, vWorld.xz * 0.11 + 0.4).b;

// Joints between 4 m slabs, filtered so they thin out instead of flickering in the distance.
vec2 away = fwidth(vWorld.xz) + 0.004;
vec2 joints = vec2(bars(vWorld.x + 2.0 + 0.012, 4.0, 0.026, away.x), bars(vWorld.z + 0.012, 4.0, 0.026, away.y));
float joint = max(joints.x, joints.y);
vec2 tile = floor((vWorld.xz + vec2(2.0, 0.0)) / 4.0);
float tone = fract(sin(dot(tile, vec2(12.9898, 78.233))) * 43758.5453);

outgoingLight *= mix(0.86 + 0.28 * n1, 0.97 + 0.05 * tone, indoors);
outgoingLight *= 1.0 - joint * mix(0.62, 0.42, indoors);

// The feet of the ribs: shade beside them, and lamp light in front of them.
float toRib = mod(vWorld.z - (${RIB.phase.toFixed(2)}) + ${(HALL.pitch / 2).toFixed(1)}, ${HALL.pitch.toFixed(1)}) - ${(HALL.pitch / 2).toFixed(1)};
float inHall = step(vWorld.z, -3.4) * step(${HALL.end.toFixed(1)}, vWorld.z);
float beside = smoothstep(${(RIB.reach - 0.5).toFixed(2)}, ${(RIB.reach + 0.3).toFixed(2)}, abs(vWorld.x)) * smoothstep(8.5, 6.2, abs(vWorld.x)) * inHall;
outgoingLight *= 1.0 - 0.36 * beside * smoothstep(1.15, 0.4, abs(toRib));
float front = toRib - ${(RIB.depth / 2).toFixed(2)};
outgoingLight += uStrip * uGlow * diffuseColor.rgb * beside * smoothstep(-0.3, 0.25, front) * exp(-max(front, 0.0) * 1.7) * 0.1;

// Mirror. Outside: wet and sharp with a faint ripple. Inside: polished, stretched toward the eye.
vec4 at = uMirrorMatrix * vec4(vWorld, 1.0);
vec2 uv = at.xy / at.w;
uv += (vec2(n2, n1) - 0.5) * mix(0.0007, 0.0015, indoors);
float lod = 1.5 * indoors;
float stretch = mix(0.45, 5.5, indoors) * uTexel.y;
vec3 mirrored = textureLod(uMirror, uv, lod).rgb * 0.34;
mirrored += (textureLod(uMirror, uv + vec2(0.0, stretch), lod).rgb + textureLod(uMirror, uv - vec2(0.0, stretch), lod).rgb) * 0.21;
mirrored += (textureLod(uMirror, uv + vec2(0.0, stretch * 2.4), lod + 0.5).rgb + textureLod(uMirror, uv - vec2(0.0, stretch * 2.4), lod + 0.5).rgb) * 0.12;
float base = mix(0.34, 0.17, indoors);
float fresnel = base + (1.0 - base) * pow(1.0 - grazing, 4.0);
fresnel *= mix(0.88, mix(0.72, 0.27, uNight), indoors) * (1.0 - joint * 0.45);
fresnel *= mix(0.82 + 0.36 * n1, 1.0, indoors);
outgoingLight = mix(outgoingLight, mirrored, clamp(fresnel, 0.0, 0.94));`

export function createFloor({ renderer, scene, quality }: SceneContext, phase: PhaseUniforms, noise: THREE.Texture) {
  const mirror = createMirror(quality.tier === 'high' ? 0.5 : 0.4)
  const material = inSunlight(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), phase, {
    key: 'floor',
    uniforms: { uMirror: { value: mirror.texture }, uMirrorMatrix: { value: mirror.matrix }, uNoise: { value: noise }, uTexel: { value: mirror.texel } },
    pars, final,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1300, 1300).rotateX(-Math.PI / 2), material)
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  mesh.layers.set(NO_MIRROR)

  const wet = new THREE.Color(0.56, 0.58, 0.6), pale = new THREE.Color(0.79, 0.79, 0.8), dim = new THREE.Color(0.86, 0.89, 0.98)
  return {
    mesh,
    update(z: number, storm: number, night: number) {
      mesh.position.z = z
      material.color.copy(pale).lerp(wet, storm).lerp(dim, night)
    },
    /**
     * Drawn on its own, not from inside the main picture: nested drawing makes three.js
     * re-check every material twice a frame.
     */
    reflect: (camera: THREE.PerspectiveCamera) => mirror.render(renderer, scene, camera),
    resize: () => mirror.resize(renderer),
  }
}
