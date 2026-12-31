import * as THREE from 'three'
import { HALL } from '../../lib/layout'
import { FIN, RIB, ROOF } from './dimensions'
import type { PhaseUniforms } from './phase'

/**
 * The sun reaches the hall through the left fins and the skylight. Both are regular, so instead
 * of a shadow map each lit point looks back along the sun ray and asks what is in the way there.
 * The edges are box-filtered: crisp nearby, soft far from the wall, never aliased.
 */
const mask = /* glsl */ `
uniform vec3 uSunDir;
float barsIntegral(float x, float period, float width) { return floor(x / period) * width + min(mod(x, period), width); }
float bars(float x, float period, float width, float blur) {
  return (barsIntegral(x + blur * 0.5, period, width) - barsIntegral(x - blur * 0.5, period, width)) / blur;
}
float sunMask(vec3 p) {
  float reach = (p.x + ${FIN.outer.toFixed(2)}) / -uSunDir.x;
  if (reach < 0.0) return 1.0;
  vec3 hit = p + uSunDir * reach;
  float slant = uSunDir.z / -uSunDir.x;
  float blur = 0.025 + reach * 0.011 + fwidth(hit.z);
  float finWidth = ${FIN.width.toFixed(2)} + ${FIN.depth.toFixed(2)} * slant;
  float ribWidth = ${RIB.depth.toFixed(2)} + ${RIB.thickness.toFixed(2)} * slant;
  float open = 1.0 - bars(hit.z - (${RIB.phase.toFixed(2)}) + finWidth * 0.5, ${FIN.pitch.toFixed(4)}, finWidth, blur);
  open *= 1.0 - bars(hit.z - (${RIB.phase.toFixed(2)}) + ribWidth * 0.5, ${HALL.pitch.toFixed(1)}, ribWidth, blur);
  float edge = 0.06 + reach * 0.02;
  open *= 1.0 - smoothstep(${ROOF.bottom.toFixed(2)} - 0.5 - edge, ${ROOF.bottom.toFixed(2)} - 0.5 + edge, hit.y);
  float across = abs(p.x + uSunDir.x * (${ROOF.bottom.toFixed(2)} - p.y) / uSunDir.y);
  float above = (1.0 - smoothstep(${ROOF.slot.toFixed(2)} - edge, ${ROOF.slot.toFixed(2)} + edge, across)) * step(p.y, ${ROOF.bottom.toFixed(2)});
  float inside = smoothstep(${ROOF.front.toFixed(1)} + 0.2, ${ROOF.front.toFixed(1)} - 0.2, hit.z) * smoothstep(${HALL.end.toFixed(1)} - 0.2, ${HALL.end.toFixed(1)} + 0.2, hit.z);
  return mix(1.0, max(open, above), inside);
}`

const SUN_LINE = 'getDirectionalLightInfo( directionalLight, directLight );'
const lights = THREE.ShaderChunk.lights_fragment_begin.replace(SUN_LINE, `${SUN_LINE}\ndirectLight.color *= sunMask(vWorld);`)

export type Patch = {
  /** Names the shader variant for three's program cache. */
  key: string
  uniforms?: Record<string, THREE.IUniform>
  vertexPars?: string
  /** Runs on `transformed` before it is projected. */
  vertexStart?: string
  vertex?: string
  pars?: string
  /** Runs before the pixel is written; may change `outgoingLight`. `vWorld` and `normal` are available. */
  final?: string
}

/** Adds the sun mask, and optionally more, to a Lambert or Standard material. */
export function inSunlight<T extends THREE.Material>(material: T, phase: PhaseUniforms, patch: Patch = { key: 'plain' }): T {
  material.customProgramCacheKey = () => `env-${patch.key}`
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uSunDir: phase.uSunDir, uSunColor: phase.uSunColor, uStrip: phase.uStrip, uGlow: phase.uGlow, uNight: phase.uNight, uDusk: phase.uDusk }, patch.uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\n${patch.vertexPars ?? ''}`)
      .replace('#include <project_vertex>', `${patch.vertexStart ?? ''}
        #include <project_vertex>
        vec4 worldAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
        worldAt = instanceMatrix * worldAt;
        #endif
        vWorld = (modelMatrix * worldAt).xyz;
        ${patch.vertex ?? ''}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorld;\nuniform vec3 uSunColor, uStrip;\nuniform float uGlow, uNight, uDusk;\n${mask}\n${patch.pars ?? ''}`)
      .replace('#include <lights_fragment_begin>', lights)
      .replace('#include <opaque_fragment>', `${patch.final ?? ''}\n#include <opaque_fragment>`)
  }
  return material
}
