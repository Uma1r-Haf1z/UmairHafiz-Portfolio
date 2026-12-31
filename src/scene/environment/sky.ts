import * as THREE from 'three'
import type { PhaseUniforms } from './phase'

const vert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 100.0, 1.0);
  gl_Position.z = gl_Position.w * 0.999999;
}`

const frag = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uZenith, uMid, uHorizon, uCloudLit, uCloudShade;
uniform float uCover, uStars, uStorm, uTime;
varying vec3 vDir;

float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }

float stars(vec3 d) {
  vec3 p = d * 90.0, cell = floor(p);
  float seed = hash(cell);
  if (seed < 0.965) return 0.0;
  vec3 at = 0.25 + 0.5 * vec3(hash(cell + 7.1), hash(cell + 19.7), hash(cell + 31.3));
  float r = length(fract(p) - at);
  return smoothstep(0.13, 0.0, r) * (0.35 + 1.4 * fract(seed * 417.0));
}

void main() {
  vec3 d = normalize(vDir);
  float up = max(d.y, 0.0);
  vec3 sky = mix(uHorizon, uMid, smoothstep(0.0, 0.2, up));
  sky = mix(sky, uZenith, smoothstep(0.16, 0.75, up));

  // Clouds sit on a flat layer overhead, so they crowd together toward the horizon.
  vec2 plane = d.xz / (up + 0.3);
  vec2 uv = plane * vec2(0.115, 0.15) + vec2(uTime * 0.0011, 0.31);
  vec3 n = texture2D(uNoise, uv).rgb;
  float wisps = texture2D(uNoise, uv * 2.7 + 0.37).g;
  float body = n.r * 0.72 + wisps * 0.28;
  // Over the plaza one bright mass hangs right of the door, and the sky behind the headline stays dark.
  vec2 seen = d.xy / max(-d.z, 0.05);
  float mass = exp(-dot((seen - vec2(0.24, 0.36)) * vec2(2.6, 4.2), (seen - vec2(0.24, 0.36)) * vec2(2.6, 4.2)));
  body += uStorm * (0.13 * mass - 0.075 * smoothstep(0.1, -0.25, seen.x) - 0.03) * step(d.z, 0.0);
  float density = smoothstep(uCover - 0.09, uCover + 0.17, body);
  float lit = smoothstep(uCover + 0.02, uCover + 0.24, body + (wisps - 0.5) * 0.25);
  vec3 cloud = mix(uCloudShade, uCloudLit, lit);
  sky = mix(sky, cloud, density * smoothstep(0.02, 0.2, up) * 0.92);

  if (uStars > 0.01) sky += stars(d) * uStars * (1.0 - density * 0.8) * smoothstep(0.0, 0.12, up) * vec3(0.8, 0.87, 1.0);
  gl_FragColor = vec4(sky, 1.0);
}`

/** Follows whichever camera draws it, so the mirror gets a correct sky for free. */
export function createSky(phase: PhaseUniforms, noise: THREE.Texture) {
  const { uZenith, uMid, uHorizon, uCloudLit, uCloudShade, uCover, uStars, uStorm, uTime } = phase
  const sky = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 3),
    new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, side: THREE.BackSide, depthWrite: false,
      uniforms: { uNoise: { value: noise }, uZenith, uMid, uHorizon, uCloudLit, uCloudShade, uCover, uStars, uStorm, uTime },
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 5 // after the building, so covered sky costs nothing
  return sky
}
