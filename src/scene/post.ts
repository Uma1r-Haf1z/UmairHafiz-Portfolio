import * as THREE from 'three'

/** Half, quarter, ... of the full size. */
const LEVELS = 6

const vertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`

/** First step down: reads the used corner of the scene and keeps only what is brighter than white. */
const bright = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel, uUsed; varying vec2 vUv;
vec3 tap(vec2 o) {
  vec3 c = min(texture2D(tMap, clamp((vUv + o * uTexel) * uUsed, vec2(0.0), uUsed - uTexel)).rgb, vec3(12.0));
  // Averaging by brightness keeps a single hot pixel from sparkling.
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  return c * smoothstep(0.98, 1.16, l) / (1.0 + l * 0.25);
}
void main() {
  vec3 c = (tap(vec2(-1.0)) + tap(vec2(1.0, -1.0)) + tap(vec2(-1.0, 1.0)) + tap(vec2(1.0))) * 0.25;
  gl_FragColor = vec4(c / max(0.25, 1.0 - dot(c, vec3(0.2126, 0.7152, 0.0722)) * 0.25), 1.0);
}`

/** Dual-filter blur: each step down averages 5 taps, each step up 8. */
const down = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tMap, vUv).rgb * 4.0;
  c += texture2D(tMap, vUv - uTexel).rgb + texture2D(tMap, vUv + uTexel).rgb;
  c += texture2D(tMap, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(tMap, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0);
}`
const up = /* glsl */ `
uniform sampler2D tMap; uniform vec2 uTexel; uniform float uShare; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tMap, vUv + vec2(-uTexel.x * 2.0, 0.0)).rgb + texture2D(tMap, vUv + vec2(uTexel.x * 2.0, 0.0)).rgb;
  c += texture2D(tMap, vUv + vec2(0.0, -uTexel.y * 2.0)).rgb + texture2D(tMap, vUv + vec2(0.0, uTexel.y * 2.0)).rgb;
  c += (texture2D(tMap, vUv + vec2(-uTexel.x, uTexel.y)).rgb + texture2D(tMap, vUv + uTexel).rgb
    + texture2D(tMap, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(tMap, vUv - uTexel).rgb) * 2.0;
  gl_FragColor = vec4(c / 12.0 * uShare, 1.0);
}`

const finish = /* glsl */ `
uniform sampler2D tMap, tGlow; uniform vec2 uUsed, uTexel; uniform float uGlow, uTime, uSharpen; varying vec2 vUv;
// Khronos PBR Neutral: keeps the colours of the materials, only rolls off the highlights.
vec3 neutral(vec3 c) {
  float x = min(c.r, min(c.g, c.b));
  c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
  float peak = max(c.r, max(c.g, c.b));
  if (peak < 0.76) return c;
  float rolled = 1.0 - 0.0576 / (peak + 0.24 - 0.76);
  c *= rolled / peak;
  return mix(c, vec3(rolled), 1.0 - 1.0 / (0.15 * (peak - rolled) + 1.0));
}
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float light(vec3 c) { return sqrt(dot(c, vec3(0.299, 0.587, 0.114))); }
vec3 scene(vec2 uv) { return texture2D(tMap, clamp(uv, vec2(0.0), uUsed - uTexel * 0.5)).rgb; }
void main() {
  vec2 uv = vUv * uUsed;
  vec3 raw = scene(uv), c = neutral(raw);
  vec3 nw = neutral(scene(uv + uTexel * vec2(-0.5, 0.5))), ne = neutral(scene(uv + uTexel * 0.5));
  vec3 sw = neutral(scene(uv - uTexel * 0.5)), se = neutral(scene(uv + uTexel * vec2(0.5, -0.5)));
  // Edge smoothing on the tone-mapped picture: find the direction of the edge, average along it.
  float lc = light(c), lnw = light(nw), lne = light(ne), lsw = light(sw), lse = light(se);
  float low = min(lc, min(min(lnw, lne), min(lsw, lse))), high = max(lc, max(max(lnw, lne), max(lsw, lse)));
  if (high - low > max(0.035, high * 0.09)) {
    vec2 along = vec2((lsw + lse) - (lnw + lne), (lnw + lsw) - (lne + lse));
    along /= min(abs(along.x), abs(along.y)) + max((lnw + lne + lsw + lse) * 0.03, 0.008);
    along = clamp(along, -7.0, 7.0) * uTexel;
    vec3 inner = 0.5 * (neutral(scene(uv - along / 6.0)) + neutral(scene(uv + along / 6.0)));
    vec3 outer = inner * 0.5 + 0.25 * (neutral(scene(uv - along * 0.5)) + neutral(scene(uv + along * 0.5)));
    float lo = light(outer);
    c = lo < low || lo > high ? inner : outer;
  } else if (uSharpen > 0.0) {
    // Gives back the texture contrast lost when the scene is drawn below screen size.
    c = max(c + (c - (nw + ne + sw + se) * 0.25) * uSharpen, 0.0);
  }
  c += neutral(raw + texture2D(tGlow, vUv).rgb * uGlow) - neutral(raw);
  float edge = distance(vUv, vec2(0.5));
  c *= smoothstep(0.8, 0.32 * 0.799, edge * (0.38 + 0.32));
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  // Film grain, strongest in the mid-tones. It also hides banding in the night sky.
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  c += (hash(gl_FragCoord.xy + fract(uTime) * 713.0) - 0.5) * mix(0.012, 0.03, smoothstep(0.02, 0.4, luma));
  gl_FragColor = vec4(c, 1.0);
}`

/**
 * Glow, edge smoothing, tone mapping, vignette and grain in as little bandwidth as possible.
 * Multisampling is left out on purpose: on integrated graphics it cost more than the whole scene.
 * The scene is drawn into a corner of a fixed buffer, so its resolution can change on
 * every frame without allocating anything.
 */
export function createPost(renderer: THREE.WebGLRenderer) {
  // 32-bit packed floats: half the memory traffic of the usual 64-bit format, with range to spare.
  const packed = renderer.extensions.has('EXT_color_buffer_float')
  const format = packed
    ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type }
    : { format: THREE.RGBAFormat, type: THREE.HalfFloatType }
  const options = { ...format, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false } as const
  const input = new THREE.WebGLRenderTarget(4, 4, { ...options, depthBuffer: true })
  const glow = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(2, 2, { ...options, depthBuffer: false }))

  const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) =>
    new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader, uniforms, blending, depthTest: false, depthWrite: false, toneMapped: false })
  const used = { value: new THREE.Vector2(1, 1) }
  const inputTexel = { value: new THREE.Vector2() }
  const brightPass = pass(bright, { tMap: { value: input.texture }, uTexel: inputTexel, uUsed: used })
  const downPass = pass(down, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() } })
  const upPass = pass(up, { tMap: { value: null }, uTexel: { value: new THREE.Vector2() }, uShare: { value: 0.72 } }, THREE.AdditiveBlending)
  const finishPass = pass(finish, {
    tMap: { value: input.texture }, tGlow: { value: glow[0].texture }, uUsed: used, uTexel: inputTexel,
    uGlow: { value: 0.6 }, uTime: { value: 0 }, uSharpen: { value: 0 },
  })

  const triangle = new THREE.BufferGeometry()
  triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
  const quad = new THREE.Mesh(triangle, finishPass)
  quad.frustumCulled = false
  const stage = new THREE.Scene()
  stage.add(quad)
  const flat = new THREE.Camera()
  const draw = (material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) => {
    quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(stage, flat)
  }

  let width = 4, height = 4
  return {
    input,
    materials: [brightPass, downPass, upPass, finishPass],
    setSize(w: number, h: number) {
      width = w
      height = h
      input.setSize(w, h)
      inputTexel.value.set(1 / w, 1 / h)
      glow.forEach((g, i) => g.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))))
    },
    /** scale: share of the full resolution to draw the scene at, 0.5..1. */
    render(scene: THREE.Scene, camera: THREE.Camera, scale: number, strength: number, time: number) {
      const w = Math.max(2, Math.round(width * scale)), h = Math.max(2, Math.round(height * scale))
      input.viewport.set(0, 0, w, h)
      input.scissor.set(0, 0, w, h)
      input.scissorTest = true
      used.value.set(w / width, h / height)
      const clear = renderer.autoClear
      const shadows = renderer.shadowMap.autoUpdate
      renderer.setRenderTarget(input)
      renderer.render(scene, camera)

      renderer.autoClear = false
      renderer.shadowMap.autoUpdate = false
      draw(brightPass, glow[0])
      for (let i = 1; i < LEVELS; i++) {
        downPass.uniforms.tMap.value = glow[i - 1].texture
        downPass.uniforms.uTexel.value.set(0.5 / glow[i].width, 0.5 / glow[i].height)
        draw(downPass, glow[i])
      }
      for (let i = LEVELS - 1; i > 0; i--) {
        upPass.uniforms.tMap.value = glow[i].texture
        upPass.uniforms.uTexel.value.set(0.5 / glow[i].width, 0.5 / glow[i].height)
        draw(upPass, glow[i - 1])
      }
      finishPass.uniforms.uGlow.value = strength
      finishPass.uniforms.uTime.value = time
      finishPass.uniforms.uSharpen.value = Math.min(0.9, (1 - scale) * 2.4)
      draw(finishPass, null)
      renderer.autoClear = clear
      renderer.shadowMap.autoUpdate = shadows
    },
  }
}
