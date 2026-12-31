// The mascot in its rest pose, facing +Z, feet on y = 0.
import { CatmullRomCurve3, SphereGeometry, TubeGeometry, Vector3 } from 'three'
import { ellipsoid, join, limb, smax, sphere } from './sdf.mjs'
import { Model, fromGeometry, nearest } from './mesh.mjs'

export const PART = { skin: 0, shell: 1, eye: 2, lid: 3, tip: 4 }
const EYE = { x: 0.112, y: 0.75, z: 0.15, r: 0.108 }
const SHELL = { y: 0.4, z: -0.04, rx: 0.268, ry: 0.262, rz: 0.222, thickness: 0.013 }
const ANTENNA = [[0.085, 0.87, 0], [0.11, 0.975, -0.01], [0.155, 1.065, 0.005], [0.215, 1.12, 0.045]]

const sides = [['L', 1], ['R', -1]]
const bones = [
  { name: 'hips', parent: null, pos: [0, 0.25, 0] },
  { name: 'torso', parent: 'hips', pos: [0, 0.3, 0] },
  { name: 'head', parent: 'torso', pos: [0, 0.52, 0] },
]
for (const [s, m] of sides) bones.push(
  { name: `thigh${s}`, parent: 'hips', pos: [m * 0.095, 0.235, 0] },
  { name: `shin${s}`, parent: `thigh${s}`, pos: [m * 0.1, 0.15, 0.012] },
  { name: `foot${s}`, parent: `shin${s}`, pos: [m * 0.105, 0.065, 0] },
  { name: `arm${s}`, parent: 'torso', pos: [m * 0.165, 0.465, 0.03] },
  { name: `fore${s}`, parent: `arm${s}`, pos: [m * 0.255, 0.375, 0.05] },
  { name: `shell${s}`, parent: 'torso', pos: [m * 0.075, 0.6, -0.12] },
  { name: `eye${s}`, parent: 'head', pos: [m * EYE.x, EYE.y, EYE.z] },
  { name: `lid${s}`, parent: 'head', pos: [m * EYE.x, EYE.y, EYE.z] },
  { name: `antA${s}`, parent: 'head', pos: [m * ANTENNA[0][0], ANTENNA[0][1], ANTENNA[0][2]] },
  { name: `antB${s}`, parent: `antA${s}`, pos: [m * ANTENNA[1][0], ANTENNA[1][1], ANTENNA[1][2]] },
  { name: `antC${s}`, parent: `antB${s}`, pos: [m * ANTENNA[2][0], ANTENNA[2][1], ANTENNA[2][2]] },
)

const parts = [
  { bone: 'torso', d: ellipsoid(0, 0.375, 0, 0.205, 0.225, 0.185) },
  { bone: 'head', k: 0.06, d: ellipsoid(0, 0.715, 0, 0.262, 0.215, 0.228) },
  { bone: 'head', k: 0.09, d: ellipsoid(0, 0.635, 0.035, 0.25, 0.14, 0.205) },
]
for (const [s, m] of sides) {
  const foot = ellipsoid(m * 0.112, 0.036, 0.036, 0.078, 0.054, 0.112)
  parts.push(
    { bone: 'head', k: 0.05, d: sphere(m * EYE.x, EYE.y - 0.005, EYE.z - 0.035, EYE.r * 0.98) },
    { bone: `thigh${s}`, k: 0.06, d: limb([m * 0.095, 0.235, 0], [m * 0.1, 0.15, 0.012], 0.08, 0.066) },
    { bone: `shin${s}`, k: 0.04, d: limb([m * 0.1, 0.15, 0.012], [m * 0.105, 0.065, 0], 0.064, 0.058) },
    { bone: `foot${s}`, k: 0.035, d: (x, y, z) => smax(foot(x, y, z), 0.003 - y, 0.02) },
    { bone: `arm${s}`, k: 0.05, d: limb([m * 0.165, 0.465, 0.03], [m * 0.255, 0.375, 0.05], 0.05, 0.042) },
    { bone: `fore${s}`, k: 0.03, d: limb([m * 0.255, 0.375, 0.05], [m * 0.285, 0.285, 0.09], 0.041, 0.044) },
    { bone: `fore${s}`, k: 0.03, d: ellipsoid(m * 0.29, 0.262, 0.1, 0.05, 0.06, 0.052) },
    { bone: `fore${s}`, k: 0.022, d: limb([m * 0.262, 0.275, 0.13], [m * 0.24, 0.285, 0.15], 0.022, 0.02) },
  )
}
const skin = join(parts)

/** One wing case: a slice of a hollow egg, open to the front and split down the middle. */
const wingCase = (m) => {
  const egg = ellipsoid(0, SHELL.y, SHELL.z, SHELL.rx, SHELL.ry, SHELL.rz)
  return (x, y, z) => {
    const wall = Math.abs(egg(x, y, z)) - SHELL.thickness
    const split = 0.0045 + Math.max(0, 0.27 - y) * 0.5 - m * x
    const front = z * 0.94 + (y - 0.4) * 0.34 - 0.022
    return smax(smax(wall, split, 0.016), front, 0.03)
  }
}

export function bakeBug(file) {
  const model = new Model(bones, (x, y, z) => Math.min(skin(x, y, z), y + 0.01))
  model.addField(skin, PART.skin, { min: [-0.4, -0.03, -0.3], max: [0.4, 1, 0.34], step: 0.0085, triangles: 8200, weigh: nearest(parts, 0.013) })
  for (const [s, m] of sides) {
    const [lo, hi] = m > 0 ? [-0.02, 0.32] : [-0.32, 0.02]
    model.addField(wingCase(m), PART.shell, { min: [lo, 0.1, -0.3], max: [hi, 0.72, 0.16], step: 0.0065, triangles: 1900, weigh: () => [[`shell${s}`, 1]] })

    const eye = new SphereGeometry(EYE.r, 28, 18).rotateX(Math.PI / 2).translate(m * EYE.x, EYE.y, EYE.z)
    model.add(fromGeometry(eye), PART.eye, () => [[`eye${s}`, 1]], false)
    const lid = new SphereGeometry(EYE.r * 1.055, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(m * EYE.x, EYE.y, EYE.z)
    model.add(fromGeometry(lid), PART.lid, () => [[`lid${s}`, 1]], false)

    const points = ANTENNA.map((p) => new Vector3(m * p[0], p[1], p[2]))
    const curve = new CatmullRomCurve3([new Vector3(m * 0.075, 0.82, 0), ...points])
    const joints = [`antA${s}`, `antB${s}`, `antC${s}`].map((bone, i) => ({ bone, d: limb(ANTENNA[i].map((v, a) => (a ? v : v * m)), ANTENNA[i + 1].map((v, a) => (a ? v : v * m)), 0.01) }))
    model.add(fromGeometry(new TubeGeometry(curve, 16, 0.0135, 8)), PART.skin, nearest(joints, 0.02), false)
    const tip = points.at(-1)
    model.add(fromGeometry(new SphereGeometry(0.043, 16, 12).translate(tip.x, tip.y, tip.z)), PART.tip, () => [[`antC${s}`, 1]], false)
  }
  return model.write(file)
}
