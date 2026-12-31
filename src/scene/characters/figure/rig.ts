import * as THREE from 'three'
import type { Figure } from '../model'

/** Where a hand is and how it is turned, in the chest's rest space (model metres). */
export type Reach = {
  wrist: THREE.Vector3
  /** Which way the elbow points. */
  elbow: THREE.Vector3
  fingers: THREE.Vector3
  palm: THREE.Vector3
}
type V = [number, number, number]
const reach = (wrist: V, elbow: V, fingers: V, palm: V): Reach => ({
  wrist: new THREE.Vector3(...wrist), elbow: new THREE.Vector3(...elbow),
  fingers: new THREE.Vector3(...fingers).normalize(), palm: new THREE.Vector3(...palm).normalize(),
})

/** Hand positions for the right (R, -X) and left (L, +X) arm. */
export const REACH = {
  /** Fingertips on the corner of the glasses. */
  glasses: reach([-0.158, 1.478, 0.205], [-0.8, -0.6, 0], [0.42, 0.86, -0.12], [0.2, 0.1, -1]),
  hang: reach([-0.25, 0.848, 0.035], [-0.75, 0, -0.65], [0.02, -1, 0.14], [0.95, 0, -0.3]),
  wave: reach([-0.325, 1.47, 0.12], [-0.8, -0.6, -0.15], [-0.12, 1, 0.05], [0.12, 0, 1]),
  belly: reach([-0.135, 0.965, 0.197], [-0.9, -0.35, 0.1], [1, 0.12, -0.02], [0, 0.05, -1]),
  hold: reach([0.292, 0.962, 0.112], [0.55, 0, -0.85], [-0.42, -0.72, 0.5], [-0.765, 0, -0.644]),
  hug: reach([0.15, 0.93, 0.2], [0.9, -0.35, 0.1], [-1, 0.1, 0.02], [0, 0.05, -1]),
}
export const copyReach = (r: Reach): Reach => ({ wrist: r.wrist.clone(), elbow: r.elbow.clone(), fingers: r.fingers.clone(), palm: r.palm.clone() })
export function mixReach(out: Reach, to: Reach, t: number) {
  out.wrist.lerp(to.wrist, t)
  out.elbow.lerp(to.elbow, t)
  out.fingers.lerp(to.fingers, t).normalize()
  out.palm.lerp(to.palm, t).normalize()
}

const xAxis = new THREE.Vector3(), yAxis = new THREE.Vector3(), zAxis = new THREE.Vector3(), basis = new THREE.Matrix4()
/** Rotation whose x points along `dir` and whose y leans toward `up`. */
function frameOf(out: THREE.Quaternion, dir: THREE.Vector3, up: THREE.Vector3) {
  xAxis.copy(dir).normalize()
  zAxis.crossVectors(xAxis, up).normalize()
  yAxis.crossVectors(zAxis, xAxis)
  return out.setFromRotationMatrix(basis.makeBasis(xAxis, yAxis, zAxis))
}

/** An arm posed by where its hand should be. Works in the chest's space, where the collar bone only slides. */
function createArm({ bone, rest }: Figure, s: 'L' | 'R') {
  const upper = bone(`upper${s}`), fore = bone(`fore${s}`), hand = bone(`hand${s}`), collar = bone(`clav${s}`)
  const at = (name: string) => rest.get(name)!.clone()
  const collarRest = collar.position.clone()
  const shoulder = at(`upper${s}`), elbow = at(`fore${s}`), wrist = at(`hand${s}`)
  const upperLength = elbow.distanceTo(shoulder), foreLength = wrist.distanceTo(elbow)
  const inward = new THREE.Vector3(s === 'L' ? -0.766 : 0.766, -0.643, 0)
  const undo = [frameOf(new THREE.Quaternion(), elbow.clone().sub(shoulder), inward).invert(), frameOf(new THREE.Quaternion(), wrist.clone().sub(elbow), inward).invert()]

  const from = new THREE.Vector3(), dir = new THREE.Vector3(), pole = new THREE.Vector3(), bent = new THREE.Vector3()
  const upperDir = new THREE.Vector3(), foreDir = new THREE.Vector3(), normal = new THREE.Vector3()
  const qUpper = new THREE.Quaternion(), qFore = new THREE.Quaternion(), qHand = new THREE.Quaternion()
  return (target: Reach, lift: number) => {
    collar.position.copy(collarRest)
    collar.position.y += lift
    from.copy(shoulder)
    from.y += lift
    dir.copy(target.wrist).sub(from)
    const distance = Math.min(dir.length(), upperLength + foreLength - 0.004)
    dir.normalize()
    pole.copy(target.elbow).addScaledVector(dir, -target.elbow.dot(dir)).normalize()
    const cos = (upperLength ** 2 + distance ** 2 - foreLength ** 2) / (2 * upperLength * distance)
    const angle = Math.acos(THREE.MathUtils.clamp(cos, -1, 1))
    upperDir.copy(dir).multiplyScalar(Math.cos(angle)).addScaledVector(pole, Math.sin(angle))
    bent.copy(from).addScaledVector(upperDir, upperLength)
    foreDir.copy(from).addScaledVector(dir, distance).sub(bent).normalize()

    // The inside of the elbow faces away from the pole; the forearm shares its twist with the palm.
    normal.copy(pole).negate()
    frameOf(qUpper, upperDir, normal).multiply(undo[0])
    frameOf(qFore, foreDir, normal.lerp(target.palm, 0.5)).multiply(undo[1])
    frameOf(qHand, target.fingers, target.palm).multiply(undo[1])
    upper.quaternion.copy(qUpper)
    fore.quaternion.copy(qUpper).invert().multiply(qFore)
    hand.quaternion.copy(qFore).invert().multiply(qHand)
  }
}

export const restPose = () => ({
  /** Hips over the planted feet: x sideways, y down is negative, z forward. */
  shiftX: 0, shiftY: 0, shiftZ: 0,
  /** Forward bend, side bend and twist of the whole spine, radians. */
  bend: 0, tilt: 0, twist: 0,
  breath: 0, shrug: 0,
  neckYaw: 0, neckPitch: 0,
  headYaw: 0, headPitch: 0, headRoll: 0,
  eyeYaw: 0, eyePitch: 0, lid: 0,
  /** Brows up in metres and tilt (positive lifts the inner ends). */
  brow: 0, browTilt: 0,
  /** 0 laptop at the side, 1 hugged against the belly. */
  hug: 0,
  /** Glasses: 0 on, 1 down at the tip of the nose; askew in radians. */
  peek: 0, askew: 0,
})
export type Pose = ReturnType<typeof restPose>
export function clearPose(pose: Pose) {
  for (const key in pose) pose[key as keyof Pose] = 0
}

export function createRig(figure: Figure) {
  const { bone, rest } = figure
  const chest = rest.get('chest')!
  const armL = createArm(figure, 'L'), armR = createArm(figure, 'R')
  const hips = bone('hips'), spine = [bone('spine'), bone('ribs'), bone('chest')], neck = bone('neck'), head = bone('head'), laptop = bone('laptop'), glasses = bone('glasses')
  const hipsRest = hips.position.clone(), glassesRest = glasses.position.clone()
  const laptopSide = new THREE.Vector3(0.228, 0.93, 0.112).sub(chest)
  const laptopFront = new THREE.Vector3(0.012, 0.955, 0.168).sub(chest)
  const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04, -Math.PI / 2, 0, 'YXZ')), upright = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.08, -0.7, 0, 'YXZ'))
  const faces = (['L', 'R'] as const).map((s) => ({ m: s === 'L' ? 1 : -1, eye: bone(`eye${s}`), lid: bone(`lid${s}`), brow: bone(`brow${s}`), browY: bone(`brow${s}`).position.y }))

  return (pose: Pose, left: Reach, right: Reach) => {
    hips.position.set(hipsRest.x + pose.shiftX, hipsRest.y + pose.shiftY, hipsRest.z + pose.shiftZ)
    hips.rotation.set(pose.bend * 0.25, 0, -pose.shiftX * 0.9)
    for (const b of spine) b.rotation.set(pose.bend * 0.27, pose.twist / 3, pose.tilt / 3 + pose.shiftX * 0.45)
    const swell = 1 + pose.breath
    spine[2].scale.set(1 + pose.breath * 0.5, 1, swell)
    neck.scale.set(1 / (1 + pose.breath * 0.5), 1, 1 / swell)
    neck.rotation.set(pose.neckPitch, pose.neckYaw, 0, 'YXZ')
    head.rotation.set(pose.headPitch, pose.headYaw, pose.headRoll, 'YXZ')
    glasses.position.set(glassesRest.x, glassesRest.y - pose.peek * 0.047, glassesRest.z + Math.sin(Math.min(1, pose.peek) * Math.PI * 0.5) * 0.013)
    glasses.rotation.set(pose.peek * 0.3, pose.askew * 0.35, pose.askew)
    armL(left, pose.shrug)
    armR(right, pose.shrug)
    laptop.position.lerpVectors(laptopSide, laptopFront, pose.hug)
    laptop.position.z += Math.sin(pose.hug * Math.PI) * 0.12
    laptop.quaternion.slerpQuaternions(upright, flat, pose.hug)
    for (const { m, eye, lid, brow, browY } of faces) {
      eye.rotation.set(pose.eyePitch, pose.eyeYaw - m * 0.05, 0, 'YXZ')
      lid.rotation.set(THREE.MathUtils.lerp(-2.2, -0.58, pose.lid), 0, m * -0.1, 'ZYX')
      brow.position.y = browY + pose.brow
      brow.rotation.z = -m * pose.browTilt
    }
  }
}
