import * as THREE from 'three'
import type { Quality } from '../../types'
import { paintMaterial } from '../model'

// Parts, in the order of PART in bake/figure.mjs: skin, hair, hoodie, trousers, shoe, sole, laptop,
// drawstring, eye, eyelid, hand, glasses frame, lens, watch strap, watch dial.
const PALETTE = [
  '#c38c69', '#0e0e13', '#a9a9ab', '#1f222b', '#cbc9c4', '#2550f4', '#aab0bc',
  '#0d0e12', '#ffffff', '#b17b58', '#c38c69', '#0c0d11', '#08090d', '#6e3b20', '#cfccc5',
]

const declare = /* glsl */ `
  uniform vec3 uPalette[15];
  uniform float uSmile, uOpen, uBlush, uSqueeze, uWide;
  float edge(float d) { float w = max(fwidth(d), 1e-5); return 1.0 - smoothstep(-w, w, d); }
  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float grain(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float capsule(vec3 p, vec3 a, vec3 b, float ra, float rb) {
    vec3 ab = b - a;
    float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    return length(p - a - ab * t) - mix(ra, rb, t);
  }
  float segment(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
`

const paint = /* glsl */ `
  float side = rest.x < 0.0 ? -1.0 : 1.0;
  float ax = abs(rest.x);
  tint = uPalette[part];
  vec3 ink = vec3(0.012, 0.011, 0.014);
  // Fine texture fades out with distance instead of shimmering.
  float close = 1.0 - smoothstep(0.0022, 0.007, fwidth(rest.y) + fwidth(rest.x));

  if (part == 0 || part == 9 || part == 10) { gloss = 0.52; coat = 0.22; }
  if (part == 1) {
    // Strands: narrow bands of light running down each lock.
    gloss = 0.36; coat = 0.45;
    vec3 q = rest - vec3(-0.045, 1.775, 0.035);
    float round = atan(q.x, q.z + 0.35 * (q.y + 0.1));
    float band = grain(vec3(round * 46.0, length(q) * 14.0, 3.0));
    tint *= 1.0 + 1.1 * (band - 0.4) * mix(0.4, 1.0, close);
    gloss += 0.16 * (band - 0.5);
  }
  if (part == 2) {
    gloss = 0.86; coat = 0.0;
    float fleck = grain(rest * vec3(420.0, 900.0, 420.0)) * 0.6 + grain(rest * vec3(170.0, 380.0, 170.0)) * 0.4;
    tint *= 1.0 + (fleck - 0.5) * mix(0.12, 0.42, close);
    float along = dot(vec3(ax, rest.yz) - vec3(0.152, 1.232, -0.005), vec3(0.6437, -0.7652, 0.0));
    // Ribbing on the hem and cuffs.
    float hem = edge(rest.y - 0.834), cuff = edge(0.342 - along) * step(0.27, ax);
    vec3 across = vec3(ax, rest.yz) - vec3(0.4, 0.936, 0.002);
    float turn = mix(atan(rest.x, rest.z) * 21.0, atan(across.z, dot(across, vec3(0.7652, 0.6437, 0.0))) * 9.0, cuff);
    tint *= 1.0 - max(hem, cuff) * (0.09 + 0.13 * (0.5 + 0.5 * cos(turn * 2.0)) * mix(0.4, 1.0, close));
    // Seams: armholes, sides, above the hem and cuffs.
    float seam = edge(abs(along - 0.012 + (rest.y - 1.232) * 0.25) - 0.0011) * step(1.13, rest.y) * step(0.1, ax);
    seam = max(seam, edge(abs(rest.y - 0.836) - 0.0011));
    seam = max(seam, edge(abs(along - 0.3405) - 0.0011) * step(0.27, ax));
    tint *= 1.0 - 0.38 * seam * mix(0.5, 1.0, close);
    // The hood is lined in black, and the lining turns over at the neckline.
    float lining = capsule(rest, vec3(0.0, 1.3, -0.012), vec3(0.0, 1.44, 0.01), 0.064, 0.098) - 0.006;
    lining = min(lining, max(ax * 0.93 - (rest.y - 1.258) * 0.4 - 0.0065, max(0.05 - rest.z, 1.25 - rest.y)));
    tint = mix(tint, ink, edge(lining));
    // A small bug on the chest.
    if (rest.z > 0.0) {
      vec2 e = (rest.xy - vec2(0.073, 1.178)) / 0.0155;
      float body = length(e * vec2(1.25, 1.0)) - 0.78, headDot = length(e - vec2(0.0, 0.92)) - 0.42;
      float mark = min(max(body, 0.075 - abs(e.x)), headDot);
      mark = min(mark, segment(vec2(abs(e.x), e.y), vec2(0.18, 1.2), vec2(0.5, 1.72)) - 0.075);
      for (float k = -1.0; k < 1.5; k += 1.0) mark = min(mark, segment(vec2(abs(e.x), e.y), vec2(0.5, k * 0.38), vec2(1.02, k * 0.62)) - 0.075);
      tint = mix(tint, uPalette[5], edge(mark * 0.0155));
    }
  }
  if (part == 3 || part == 7) { gloss = 0.78; coat = 0.05; }
  if (part == 4 || part == 5) { gloss = 0.45; coat = 0.6; }
  if (part == 6) {
    gloss = 0.32;
    tint = mix(tint, uPalette[5], edge(length(rest.yz - vec2(0.945, 0.03)) - 0.018));
  }
  if (part == 11) { gloss = 0.25; }
  if (part == 12) { gloss = 0.05; tint = mix(tint, vec3(0.03, 0.035, 0.05), smoothstep(1.57, 1.53, rest.y)); }
  if (part == 13) { gloss = 0.55; coat = 0.3; }
  if (part == 14) { gloss = 0.2; }

  if (part == 0) {
    float front = smoothstep(-0.03, 0.012, rest.z);
    tint = mix(tint, vec3(0.72, 0.24, 0.16), (0.1 + 0.34 * uBlush) * smoothstep(1.3, 0.2, length((vec2(ax, rest.y) - vec2(0.078, 1.512)) / vec2(0.034, 0.024))) * front);

    // The mouth: a curve between two lips, the lower one dropping as it opens.
    float width = 0.0285 + 0.0095 * uSmile + 0.003 * uOpen;
    float across = rest.x / width, inside = sqrt(max(0.0, 1.0 - across * across));
    float lip = 1.4505 + (0.002 + 0.0085 * uSmile) * across * across;
    float drop = uOpen * 0.034 * inside;
    float bow = 0.0088 * pow(inside, 0.8) - 0.0024 * exp(-rest.x * rest.x * 26000.0);
    float below = drop + 0.0118 * pow(inside, 0.75);
    float lips = max(max(rest.y - lip - bow, lip - below - rest.y), ax - width);

    // Beard: denser toward the jaw, soft at the cheeks, clear of the lips, joined to the moustache.
    float t = clamp((ax - 0.043) / 0.066, 0.0, 1.0);
    float cheek = 1.45 + 0.105 * pow(t, 1.4);
    float under = lip - below - 0.004 - 0.006 * exp(-rest.x * rest.x * 9000.0);
    float corner = smoothstep(width + 0.001, width + 0.012, ax);
    float grow = smoothstep(0.0, mix(0.011, 0.05, corner), mix(under, max(under, cheek), corner) - rest.y);
    float tash = smoothstep(0.0, 0.006, rest.y - lip - bow - 0.0008) * smoothstep(0.0, 0.0075, 1.4795 + 0.0015 * cos(rest.x * 160.0) - 7.0 * rest.x * rest.x - rest.y) * smoothstep(0.052, 0.034, ax);
    tash = max(tash, 0.85 * smoothstep(0.013, 0.001, abs(ax - width - 0.0075 - (1.4505 - rest.y) * 0.12)) * smoothstep(1.474, 1.462, rest.y) * smoothstep(1.41, 1.435, rest.y));
    float sideburn = smoothstep(0.018, 0.004, abs(rest.z - 0.024)) * smoothstep(1.5, 1.53, rest.y) * smoothstep(1.6, 1.58, rest.y) * step(0.08, ax);
    float dense = max(max(grow, tash * 0.86), sideburn * 0.85) * smoothstep(1.366, 1.392, rest.y + max(0.0, 0.05 - rest.z) * 0.15) * front;
    float hairs = grain(rest * vec3(900.0, 480.0, 900.0));
    float cover = dense * (0.77 + 0.17 * dense);
    cover = clamp(cover + (hairs - 0.5) * 0.5 * close * smoothstep(0.02, 0.4, dense) * (1.15 - dense), 0.0, 0.97);
    tint = mix(tint, vec3(0.016, 0.0135, 0.0135), cover);
    gloss = mix(gloss, 0.75, cover);
    coat *= 1.0 - cover;

    if (rest.z > 0.05) {
      vec3 lipTint = mix(vec3(0.42, 0.135, 0.105), vec3(0.52, 0.18, 0.145), smoothstep(lip, lip - 0.01, rest.y));
      tint = mix(tint, lipTint, edge(lips));
      gloss = mix(gloss, 0.36, edge(lips));
      float line = length(vec2(max(0.0, ax - width * 0.97), rest.y - lip)) - 0.0014;
      tint = mix(tint, vec3(0.09, 0.022, 0.02), edge(line));
      float hollow = max(max(rest.y - lip, lip - drop - rest.y), ax - width);
      vec3 mouth = mix(vec3(0.075, 0.01, 0.012), vec3(0.5, 0.09, 0.09), edge(length((rest.xy - vec2(0.0, lip - drop)) / vec2(0.8, 0.5)) - 0.02));
      mouth = mix(mouth, vec3(0.86, 0.85, 0.82), edge(lip - 0.0082 * inside - rest.y) * step(0.22, uOpen));
      tint = mix(tint, mouth, edge(hollow) * step(0.03, uOpen));
    }
  }
  if (part == 8 || part == 9) {
    vec3 look = normalize(rest - vec3(side * EYE_X, EYE_Y, EYE_Z));
    float ahead = step(0.0, look.z);
    if (part == 8) {
      float r = length(look.xy * vec2(1.06, 1.0)), size = mix(1.0, 1.07, uWide);
      vec3 iris = mix(vec3(0.03, 0.012, 0.006), vec3(0.15, 0.058, 0.022), smoothstep(0.15, -0.5, look.y));
      iris = mix(iris, ink * 0.5, edge(r - 0.3 * size));
      iris = mix(iris, ink, smoothstep(0.48, 0.56, r / size));
      tint = mix(vec3(0.9, 0.885, 0.86), iris, edge(r - 0.57 * size) * ahead);
      float lit = edge(min(length(look.xy - vec2(0.19, 0.24)) - 0.14, length(look.xy - vec2(-0.2, -0.24)) - 0.06)) * ahead;
      tint = mix(tint, vec3(1.0), lit);
      glow = vec3(0.4) * lit;
      gloss = 0.12;
    } else {
      // Lash line along the lid's edge; when squeezed shut with laughter, an upturned crease instead.
      float lash = edge(look.z - 0.17) * (1.0 - uSqueeze);
      float crease = edge(max(abs(look.y + 0.42 + look.x * look.x * 0.75) - 0.075, abs(look.x) - 0.56)) * uSqueeze * ahead;
      tint = mix(tint, ink, max(lash, crease));
    }
  }
  if (part == 14) {
    // Dial: dark ring and two hands.
    vec3 c = rest - vec3(WATCH_X, WATCH_Y, WATCH_Z);
    vec2 d = vec2(c.z, dot(c, vec3(0.6437, -0.7652, 0.0)));
    float r = length(d);
    tint = mix(tint, vec3(0.03), max(edge(0.0125 - r), edge(min(segment(d, vec2(0.0), vec2(0.0, -0.009)), segment(d, vec2(0.0), vec2(0.006, 0.002))) - 0.0011)));
  }
`

export function createFigureMaterial(tier: Quality['tier'], reflections: THREE.Texture, rest: Map<string, THREE.Vector3>) {
  const uniforms = {
    uPalette: { value: PALETTE.map((hex) => new THREE.Color(hex)) },
    uSmile: { value: 0 }, uOpen: { value: 0 }, uBlush: { value: 0 }, uSqueeze: { value: 0 }, uWide: { value: 0 },
  }
  const eye = rest.get('eyeL')!, wrist = rest.get('handL')!
  const f = (n: number) => n.toFixed(4)
  const source = paint
    .replace('EYE_X', f(eye.x)).replace('EYE_Y', f(eye.y)).replace('EYE_Z', f(eye.z))
    .replace('WATCH_X', f(wrist.x + 0.0268)).replace('WATCH_Y', f(wrist.y + 0.0147)).replace('WATCH_Z', f(wrist.z))
  const material = tier === 'high'
    ? new THREE.MeshPhysicalMaterial({ clearcoat: 0.8, clearcoatRoughness: 0.18, envMap: reflections })
    : new THREE.MeshStandardMaterial({ envMap: reflections })
  return { material: paintMaterial(material, uniforms, declare, source), uniforms }
}
