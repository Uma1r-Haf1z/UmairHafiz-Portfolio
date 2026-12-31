import { smoothstep } from '../../../lib/layout'
import type { Pose } from './rig'

/** `u` runs 0..1 over `seconds`, `w` eases in and out at the ends. `lift` is height off the floor. */
type Gesture = {
  seconds: number
  /** What to look at while doing it. */
  gaze: 'visitor' | 'sight' | 'around'
  play: (pose: Pose, u: number, w: number) => number
}

const hopArc = (u: number, from: number, to: number) => {
  const q = (u - from) / (to - from)
  return q > 0 && q < 1 ? 4 * q * (1 - q) : 0
}

export const GESTURES: Record<'wave' | 'scratch' | 'hop' | 'sight' | 'around' | 'visitor', Gesture> = {
  wave: {
    seconds: 2.1, gaze: 'visitor',
    play(pose, u, w) {
      pose.armL.out += 1.42 * w
      pose.armL.swing += 0.25 * w
      pose.armL.wag += (0.75 + Math.sin(u * Math.PI * 9) * 0.45) * w
      pose.headRoll -= 0.13 * w
      pose.roll -= 0.05 * w
      return 0
    },
  },
  scratch: {
    seconds: 2.5, gaze: 'around',
    play(pose, u, w) {
      pose.armR.out += 1.3 * w
      pose.armR.swing += 0.2 * w
      pose.armR.wag += (1.5 + Math.sin(u * Math.PI * 17) * 0.13) * w
      pose.headRoll += (0.16 + Math.sin(u * Math.PI * 17) * 0.018) * w
      pose.lid += 0.18 * w
      return 0
    },
  },
  hop: {
    seconds: 1.5, gaze: 'visitor',
    play(pose, u) {
      const lift = hopArc(u, 0.14, 0.42) * 0.2 + hopArc(u, 0.52, 0.76) * 0.11
      pose.crouch -= (smoothstep(0, 0.1, u) * (1 - smoothstep(0.12, 0.17, u)) + smoothstep(0.4, 0.45, u) * (1 - smoothstep(0.48, 0.54, u))) * 0.05
      for (const arm of [pose.armL, pose.armR]) arm.out += lift * 5
      return lift
    },
  },
  sight: { seconds: 2.8, gaze: 'sight', play: (pose, _u, w) => { pose.armL.swing += 0.1 * w; pose.headRoll += 0.09 * w; return 0 } },
  around: { seconds: 2.6, gaze: 'around', play: () => 0 },
  visitor: { seconds: 2.4, gaze: 'visitor', play: () => 0 },
}
export type GestureName = keyof typeof GESTURES

const LOOP: GestureName[] = ['visitor', 'scratch', 'sight', 'visitor', 'hop', 'around', 'wave', 'visitor']
/** Picks what to do next after the visitor has stopped: look at the exhibit, greet, then loop. */
export function createIdle() {
  let name: GestureName = 'visitor', age = 0, count = 0, still = 0
  return {
    reset(nearSight: boolean) {
      name = nearSight ? 'sight' : 'visitor'
      age = count = still = 0
    },
    /** Seconds since the last movement. */
    get still() { return still },
    get gaze() { return GESTURES[name].gaze },
    get age() { return age },
    play(dt: number, pose: Pose, nearSight: boolean, seated: boolean) {
      still += dt
      age += dt
      const gesture = GESTURES[name]
      if (age > gesture.seconds) {
        count++
        age = 0
        name = count === 1 ? 'wave' : LOOP[count % LOOP.length]
        if (name === 'sight' && !nearSight) name = 'around'
        if (seated && name === 'hop') name = 'visitor'
        return 0
      }
      const u = age / gesture.seconds
      return gesture.play(pose, u, smoothstep(0, 0.16, u) * (1 - smoothstep(0.84, 1, u)))
    },
  }
}
