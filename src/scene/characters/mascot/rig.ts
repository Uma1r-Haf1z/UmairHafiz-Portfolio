import * as THREE from 'three'
import { damp, lerp } from '../../../lib/layout'
import type { Figure } from '../model'
import type { Foot } from './gait'

/** Everything the bug can do with its body. Angles in radians, distances in metres. */
export const restPose = () => ({
  /** Hips up or down, with the feet staying where they are. */
  crouch: 0,
  lean: 0, roll: 0, twist: 0,
  headYaw: 0, headPitch: 0, headRoll: 0,
  eyeYaw: 0, eyePitch: 0,
  /** 0 open, 1 shut. */
  lid: 0,
  /** 1 is a startled stare. */
  wide: 0,
  sit: 0,
  /** 0 closed, 1 wing cases fully raised. */
  shell: 0,
  /** swing: forward; out: sideways up to overhead; bend: elbow; twist: forearm wag. */
  armL: { swing: 0, out: 0, bend: 0, wag: 0 },
  armR: { swing: 0, out: 0, bend: 0, wag: 0 },
})
export type Pose = ReturnType<typeof restPose>
export function clearPose(pose: Pose) {
  for (const key in pose) {
    const k = key as keyof Pose
    if (k === 'armL' || k === 'armR') Object.assign(pose[k], STILL_ARM)
    else pose[k] = 0
  }
}
const STILL_ARM = { swing: 0, out: 0, bend: 0, wag: 0 }

const HIP_Y = 0.235, ANKLE_Y = 0.065, THIGH = 0.086, SHIN = 0.086

export function createRig({ bone }: Figure) {
  const hips = bone('hips'), torso = bone('torso'), head = bone('head')
  const hipsY = hips.position.y
  const side = (s: 'L' | 'R', m: number) => ({
    m,
    thigh: bone(`thigh${s}`), shin: bone(`shin${s}`), foot: bone(`foot${s}`),
    arm: bone(`arm${s}`), fore: bone(`fore${s}`), shell: bone(`shell${s}`),
    eye: bone(`eye${s}`), lid: bone(`lid${s}`),
    antennae: [bone(`antA${s}`), bone(`antB${s}`), bone(`antC${s}`)],
    /** Springy antenna: forward and sideways bend with their velocities. */
    bend: { x: 0, vx: 0, z: 0, vz: 0, stiffness: m > 0 ? 210 : 185 },
  })
  const L = side('L', 1), R = side('R', -1)
  L.thigh.rotation.order = R.thigh.rotation.order = 'XYZ'

  /** Two-bone leg in the side plane; the ankle always lands exactly on its target. */
  function leg(s: typeof L, foot: Foot, pose: Pose) {
    const drop = pose.crouch
    const y = lerp(ANKLE_Y - HIP_Y, -0.045, pose.sit) + foot.y - drop
    const z = lerp(foot.z, 0.16, pose.sit)
    const reach = Math.min(THIGH + SHIN - 0.0005, Math.hypot(y, z))
    const aim = Math.atan2(-z, -y)
    const knee = Math.acos(THREE.MathUtils.clamp(reach / (2 * THIGH), -1, 1))
    const a = aim - knee
    s.thigh.rotation.x = a + 0.14
    s.shin.rotation.x = 2 * knee - 0.28
    const kneeY = -Math.cos(a) * THIGH, kneeZ = -Math.sin(a) * THIGH
    const shinAngle = s.thigh.rotation.x + s.shin.rotation.x
    const dy = y - kneeY, dz = z - kneeZ, c = Math.cos(shinAngle), n = Math.sin(shinAngle)
    s.foot.position.set(s.foot.position.x, dy * c + dz * n, -dy * n + dz * c)
    s.foot.rotation.x = foot.pitch - shinAngle - pose.sit * 1.05
    s.thigh.rotation.z = s.m * pose.sit * 0.28
  }

  function arm(s: typeof L, pose: Pose['armL']) {
    s.arm.rotation.set(-pose.swing, 0, s.m * pose.out)
    s.fore.rotation.set(-pose.bend * 0.8, 0, s.m * (pose.bend * 0.55 + pose.wag))
  }

  function antenna(s: typeof L, dt: number, pushX: number, pushZ: number) {
    const b = s.bend, steps = Math.max(1, Math.ceil(dt / 0.012)), h = dt / steps
    for (let i = 0; i < steps; i++) {
      b.vx += (-b.stiffness * b.x - 7 * b.vx + pushX) * h
      b.vz += (-b.stiffness * b.z - 7 * b.vz + pushZ) * h
      b.x = THREE.MathUtils.clamp(b.x + b.vx * h, -0.7, 0.7)
      b.z = THREE.MathUtils.clamp(b.z + b.vz * h, -0.7, 0.7)
    }
    for (let i = 0; i < 3; i++) s.antennae[i].rotation.set(b.x * (0.5 + i * 0.32), 0, b.z * (0.5 + i * 0.32))
  }

  const smooth = { headYaw: 0, headPitch: 0, eyeYaw: 0, eyePitch: 0 }
  const both = [L, R]
  return {
    /** pushX/pushZ: accelerations felt by the antennae. */
    apply(pose: Pose, feet: { L: Foot; R: Foot }, dt: number, pushX: number, pushZ: number) {
      const slow = damp(7, dt), quick = damp(18, dt)
      smooth.headYaw += (pose.headYaw - smooth.headYaw) * slow
      smooth.headPitch += (pose.headPitch - smooth.headPitch) * slow
      smooth.eyeYaw += (pose.eyeYaw - smooth.eyeYaw) * quick
      smooth.eyePitch += (pose.eyePitch - smooth.eyePitch) * quick
      hips.position.y = hipsY + pose.crouch - pose.sit * 0.125
      torso.rotation.set(pose.lean - pose.sit * 0.12, pose.twist, pose.roll)
      head.rotation.set(smooth.headPitch - pose.lean * 0.6, smooth.headYaw, pose.headRoll, 'YXZ')
      for (const s of both) {
        s.eye.rotation.set(smooth.eyePitch, smooth.eyeYaw - s.m * 0.1, 0, 'YXZ')
        s.eye.scale.setScalar(1 + pose.wide * 0.1)
        s.lid.scale.setScalar(1 + pose.wide * 0.1)
        s.lid.rotation.set(lerp(-2.58 - pose.wide * 0.4, -0.62, pose.lid), 0, s.m * -0.16, 'ZYX')
        s.shell.rotation.set(pose.shell * 1.25, s.m * pose.shell * -0.5, s.m * pose.shell * 0.5)
      }
      leg(L, feet.L, pose); leg(R, feet.R, pose)
      arm(L, pose.armL); arm(R, pose.armR)
      antenna(L, dt, pushX, pushZ); antenna(R, dt, pushX, pushZ)
    },
  }
}
export type Rig = ReturnType<typeof createRig>
