import * as THREE from 'three'

const frag = /* glsl */ `
varying vec2 vUv;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnoise(vec2 p, float period) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 a = mod(i, period), b = mod(i + 1.0, period);
  return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
}
float fbm(vec2 uv, float period, float seed) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 7; i++) { sum += amp * vnoise(uv * period + seed, period); period *= 2.0; amp *= 0.52; }
  return sum;
}
void main() {
  vec2 warp = vec2(fbm(vUv, 3.0, 17.0), fbm(vUv, 3.0, 41.0)) - 0.5;
  float body = fbm(vUv + warp * 0.32, 4.0, 5.0);
  float wisps = fbm(vUv + warp * 0.5, 7.0, 71.0);
  float soft = fbm(vUv, 5.0, 113.0);
  gl_FragColor = vec4(body, wisps, soft, 1.0);
}`

/** A tileable noise texture drawn once on the GPU: r = warped cloud body, g = fine wisps, b = plain. */
export function bakeNoise(renderer: THREE.WebGLRenderer, size: number) {
  const target = new THREE.WebGLRenderTarget(size, size, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 4,
  })
  const material = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: frag, depthTest: false, depthWrite: false,
  })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const camera = new THREE.Camera()
  const bake = () => {
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(quad, camera)
    renderer.setRenderTarget(previous)
  }
  bake()
  // A lost context takes the picture with it.
  renderer.domElement.addEventListener('webglcontextrestored', bake)
  return target.texture
}
