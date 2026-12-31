import * as THREE from 'three'
import { smoothstep } from '../../lib/layout'
import type { Frame, SceneContext } from '../types'

/** Everything that changes with the time of day. Colours are linear, as the scene is rendered. */
type Look = {
  zenith: THREE.Color; mid: THREE.Color; horizon: THREE.Color
  cloudLit: THREE.Color; cloudShade: THREE.Color; cover: number; stars: number
  fog: THREE.Color; fogDensity: number
  hemiSky: THREE.Color; hemiGround: THREE.Color; hemi: number
  sun: THREE.Color; sunPower: number; sunHeight: number
  strip: THREE.Color; glow: number
}

const rgb = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b)

const STORM: Look = {
  zenith: rgb(0.075, 0.115, 0.16), mid: rgb(0.115, 0.165, 0.22), horizon: rgb(0.4, 0.47, 0.54),
  cloudLit: rgb(0.36, 0.42, 0.48), cloudShade: rgb(0.14, 0.185, 0.235), cover: 0.52, stars: 0,
  fog: rgb(0.36, 0.43, 0.5), fogDensity: 0.0032,
  hemiSky: rgb(0.86, 0.94, 1.05), hemiGround: rgb(0.62, 0.62, 0.62), hemi: 2.1,
  sun: rgb(1, 0.95, 0.88), sunPower: 0.7, sunHeight: 0.62,
  strip: rgb(1.35, 0.86, 0.43), glow: 0.35,
}
const DAY: Look = {
  zenith: rgb(0.4, 0.47, 0.57), mid: rgb(0.52, 0.58, 0.67), horizon: rgb(0.76, 0.79, 0.84),
  cloudLit: rgb(0.86, 0.88, 0.92), cloudShade: rgb(0.52, 0.57, 0.65), cover: 0.52, stars: 0,
  fog: rgb(0.7, 0.72, 0.75), fogDensity: 0.0072,
  hemiSky: rgb(0.97, 1, 1.05), hemiGround: rgb(0.88, 0.87, 0.86), hemi: 1.95,
  sun: rgb(1, 0.94, 0.85), sunPower: 2.3, sunHeight: 0.62,
  strip: rgb(1.25, 0.77, 0.37), glow: 0.2,
}
const DUSK: Look = {
  zenith: rgb(0.13, 0.1, 0.22), mid: rgb(0.5, 0.27, 0.26), horizon: rgb(0.78, 0.54, 0.39),
  cloudLit: rgb(0.9, 0.44, 0.33), cloudShade: rgb(0.2, 0.12, 0.23), cover: 0.46, stars: 0.15,
  fog: rgb(0.58, 0.45, 0.38), fogDensity: 0.008,
  hemiSky: rgb(0.96, 0.95, 0.98), hemiGround: rgb(0.82, 0.8, 0.8), hemi: 1.5,
  sun: rgb(1, 0.56, 0.3), sunPower: 2, sunHeight: 0.36,
  strip: rgb(1.55, 0.97, 0.44), glow: 0.4,
}
const NIGHT: Look = {
  zenith: rgb(0.0035, 0.006, 0.028), mid: rgb(0.0035, 0.007, 0.032), horizon: rgb(0.008, 0.013, 0.045),
  cloudLit: rgb(0.02, 0.024, 0.06), cloudShade: rgb(0.004, 0.007, 0.028), cover: 0.62, stars: 1,
  fog: rgb(0.006, 0.01, 0.032), fogDensity: 0.011,
  hemiSky: rgb(0.95, 0.98, 1.08), hemiGround: rgb(0.62, 0.64, 0.74), hemi: 0.58,
  sun: rgb(0.6, 0.72, 1), sunPower: 0.07, sunHeight: 0.6,
  strip: rgb(1.9, 1.18, 0.6), glow: 0.42,
}

const copyLook = (l: Look): Look =>
  Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v instanceof THREE.Color ? v.clone() : v])) as Look

const SKY = ['zenith', 'mid', 'horizon', 'cloudLit', 'cloudShade', 'cover'] as const
const ROOM = (Object.keys(DAY) as (keyof Look)[]).filter((k) => !SKY.includes(k as never))

function mixInto(out: Look, to: Look, t: number, keys: readonly (keyof Look)[]) {
  if (t <= 0) return
  for (const k of keys) {
    const a = out[k], b = to[k]
    if (a instanceof THREE.Color) a.lerp(b as THREE.Color, t)
    else (out[k] as number) = a + ((b as number) - a) * t
  }
}

/** Uniforms shared by every material in the building. */
export type PhaseUniforms = ReturnType<typeof createPhase>['uniforms']

export function createPhase({ scene, quality }: SceneContext) {
  const now = copyLook(STORM)
  const uniforms = {
    uSunDir: { value: new THREE.Vector3(-1, 0.62, 0.34) },
    uSunColor: { value: new THREE.Color() },
    uStrip: { value: now.strip },
    uGlow: { value: 0 },
    uZenith: { value: now.zenith }, uMid: { value: now.mid }, uHorizon: { value: now.horizon },
    uCloudLit: { value: now.cloudLit }, uCloudShade: { value: now.cloudShade },
    uCover: { value: now.cover }, uStars: { value: 0 },
    uNight: { value: 0 }, uDusk: { value: 0 }, uStorm: { value: 1 }, uTime: { value: 0 },
  }

  const hemi = new THREE.HemisphereLight()
  const sun = new THREE.DirectionalLight()
  sun.castShadow = quality.shadows
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 70 })
  scene.add(hemi, sun, sun.target)
  const fog = new THREE.FogExp2(0, 0)
  scene.fog = fog
  scene.background = fog.color

  function update(f: Frame) {
    // Evening stays on underneath the night, so daylight never shows through between the two.
    // The last colour leaves the sky a little after the hall has gone dark.
    const z = f.camera.position.z, evening = smoothstep(-90, -106, z)
    for (const keys of [SKY, ROOM]) {
      mixInto(now, DAY, 1, keys)
      mixInto(now, STORM, f.storm, keys)
      mixInto(now, DUSK, evening, keys)
      mixInto(now, NIGHT, keys === SKY ? smoothstep(-104, -136, z) : f.night, keys)
    }
    fog.color.copy(now.fog)
    fog.density = now.fogDensity
    hemi.color.copy(now.hemiSky)
    hemi.groundColor.copy(now.hemiGround)
    hemi.intensity = now.hemi
    sun.color.copy(now.sun)
    sun.intensity = now.sunPower
    const dir = uniforms.uSunDir.value.set(-1, now.sunHeight, 0.34).normalize()
    // Snapping the shadow box to whole metres keeps shadow edges still while walking.
    sun.target.position.set(0, 0, Math.round(f.camera.position.z - 9))
    sun.position.copy(sun.target.position).addScaledVector(dir, 35)
    uniforms.uSunColor.value.copy(now.sun).multiplyScalar(now.sunPower)
    uniforms.uGlow.value = now.glow
    uniforms.uCover.value = now.cover
    uniforms.uStars.value = now.stars
    uniforms.uNight.value = f.night
    uniforms.uDusk.value = evening
    uniforms.uStorm.value = f.storm
    if (!f.reduced) uniforms.uTime.value += f.dt
  }
  return { uniforms, update }
}
