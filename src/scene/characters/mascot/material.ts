import * as THREE from 'three'
import type { Quality } from '../../types'
import { paintMaterial } from '../model'

const color = (hex: string) => ({ value: new THREE.Color(hex) })

const declare = /* glsl */ `
  uniform float uIgnite, uPupil, uOpen, uBlush, uSqueeze;
  uniform vec3 uSkin, uSkinWarm, uBelly, uBellyWarm, uShell, uShellWarm, uSpot, uSpotWarm, uTip;
  float edge(float d) { float w = max(fwidth(d), 1e-5); return 1.0 - smoothstep(-w, w, d); }
`

// Parts: 0 skin, 1 wing case, 2 eye, 3 eyelid, 4 antenna tip. See PART in bake/bug.mjs.
const paint = /* glsl */ `
  // The glow starts at the belly and spreads outward, with a bright front.
  float front = uIgnite * 2.4 - distance(rest, vec3(0.0, 0.34, 0.1)) * 1.7;
  float warm = smoothstep(0.0, 0.5, front);
  float spark = warm * (1.0 - smoothstep(0.12, 0.55, front)) * step(0.001, uIgnite) * (1.0 - step(0.999, uIgnite));
  float side = rest.x < 0.0 ? -1.0 : 1.0;
  vec3 skin = mix(uSkin, uSkinWarm, warm);
  if (part == 1) {
    float spot = min(min(
      distance(rest, vec3(side * 0.128, 0.505, -0.225)) - 0.043,
      distance(rest, vec3(side * 0.172, 0.365, -0.21)) - 0.05),
      distance(rest, vec3(side * 0.066, 0.29, -0.235)) - 0.034);
    tint = mix(mix(uShell, uShellWarm, warm), mix(uSpot, uSpotWarm, warm), edge(spot));
    glow = tint * warm * 0.35;
  } else if (part == 2) {
    vec3 look = normalize(rest - vec3(side * 0.112, 0.75, 0.15));
    float pupil = length(look.xy * vec2(1.12, 1.0)) - uPupil;
    float ahead = step(0.0, look.z);
    vec3 iris = mix(vec3(0.004, 0.006, 0.02), vec3(0.02, 0.05, 0.28), smoothstep(0.1, -0.5, look.y));
    tint = mix(vec3(0.9, 0.91, 0.93), iris, edge(pupil) * ahead);
    float glint = min(length(look.xy - vec2(0.2, 0.25) * uPupil / 0.56) - 0.155 * uPupil / 0.56, length(look.xy - vec2(-0.2, -0.24) * uPupil / 0.56) - 0.07 * uPupil / 0.56);
    float lit = edge(glint) * ahead;
    tint = mix(tint, vec3(1.0), lit);
    glow = vec3(0.55) * lit + tint * warm * 0.45;
    gloss = 0.12;
  } else if (part == 4) {
    tint = uTip;
    glow = uTip * (0.12 + warm * 2.4);
  } else {
    tint = skin;
    if (part == 3) {
      // Lash line along the lid's edge; when squeezed shut with laughter, an upturned crease instead.
      vec3 look = normalize(rest - vec3(side * 0.112, 0.75, 0.15));
      float lash = edge(look.z - 0.1) * (1.0 - uSqueeze);
      float crease = edge(max(abs(look.y + 0.4 + look.x * look.x * 0.75) - 0.07, abs(look.x) - 0.56)) * uSqueeze * step(0.0, look.z);
      tint = mix(tint, vec3(0.006, 0.01, 0.05), 0.9 * max(lash, crease));
    }
    float lantern = 0.0, dim = 0.0;
    if (part == 0 && rest.y < 0.56) {
      float belly = length((rest.xy - vec2(0.0, 0.335)) / vec2(0.15, 0.175)) - 1.0;
      float onBelly = edge(belly) * step(0.02, rest.z);
      float row = abs(fract((rest.y + rest.x * rest.x * 0.9) / 0.062) - 0.5) - 0.462;
      tint = mix(tint, mix(uBelly, uBellyWarm, warm), onBelly);
      tint *= 1.0 - 0.22 * (1.0 - edge(row)) * onBelly;
      lantern = max(onBelly * 0.75, smoothstep(0.02, -0.06, rest.z) * smoothstep(0.5, 0.4, rest.y) * smoothstep(0.17, 0.12, abs(rest.x)) * smoothstep(0.14, 0.2, rest.y));
    }
    if (part == 0 && rest.z > 0.1 && rest.y > 0.52) {
      float curve = abs(rest.y - (0.592 + rest.x * rest.x * 5.0));
      float smile = max(curve - 0.0055, abs(rest.x) - 0.062);
      smile = min(smile, length(vec2(abs(rest.x) - 0.062, rest.y - 0.6112)) - 0.0085);
      tint = mix(tint, vec3(0.006, 0.01, 0.05), edge(smile));
      // Laughing, the lower lip drops away from the smile line.
      float lip = 0.592 + rest.x * rest.x * 5.0, across = rest.x / 0.062;
      float drop = uOpen * 0.062 * sqrt(max(0.0, 1.0 - across * across));
      float hollow = max(max(rest.y - lip, lip - drop - rest.y), abs(rest.x) - 0.062);
      vec3 mouth = mix(vec3(0.1, 0.012, 0.02), vec3(0.72, 0.12, 0.13), edge(length((rest.xy - vec2(0.0, lip - drop)) / vec2(0.75, 0.6)) - 0.032));
      float inMouth = edge(hollow) * step(0.03, uOpen);
      tint = mix(tint, mouth, inMouth);
      float cheek = length((vec2(abs(rest.x), rest.y) - vec2(0.165, 0.625)) / vec2(0.04, 0.028));
      tint = mix(tint, mix(vec3(0.25, 0.34, 1.0), mix(uBellyWarm, vec3(1.0, 0.16, 0.1), uBlush), warm), (0.5 + 0.35 * uBlush) * smoothstep(1.2 + uBlush * 0.4, 0.5, cheek));
      dim = inMouth;
    }
    glow = tint * warm * (0.68 + 1.3 * lantern) * (1.0 - 0.7 * dim);
  }
  if (part != 2) glow += vec3(1.0, 0.55, 0.2) * spark;
`

export function createBugMaterial(tier: Quality['tier'], reflections: THREE.Texture) {
  const uniforms = {
    /** 0 = blue bug, 1 = glowing firefly. */
    uIgnite: { value: 0 },
    uPupil: { value: 0.56 }, uOpen: { value: 0 }, uBlush: { value: 0 }, uSqueeze: { value: 0 },
    uSkin: color('#2550f4'), uSkinWarm: color('#ff8f1f'),
    uBelly: color('#d9e2ff'), uBellyWarm: color('#ffd27a'),
    uShell: color('#1735c9'), uShellWarm: color('#d96a12'),
    uSpot: color('#0a1761'), uSpotWarm: color('#8a3a08'),
    uTip: color('#ffb566'),
  }
  const material = tier === 'high'
    ? new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.85, clearcoatRoughness: 0.12, envMap: reflections })
    : new THREE.MeshStandardMaterial({ roughness: 0.3, envMap: reflections })
  return { material: paintMaterial(material, uniforms, declare, paint), uniforms }
}
