import { clamp } from 'three/src/math/MathUtils.js'
import { damp, lerp } from '../../../lib/layout'

export type Foot = { z: number; y: number; pitch: number }
type Step = { foot: Foot; offset: number; planted: boolean; /** Along the walk, relative to the hip. */ at: number; from: number }

/** Furthest a planted foot may trail before it has to lift. */
const TRAIL = 0.22

/**
 * Feet driven by distance covered: a planted foot is carried back by exactly the distance the
 * body moves, so it stays put on the floor. Faster means longer, airborne strides.
 */
export class Gait {
  readonly feet: { L: Foot; R: Foot } = { L: { z: 0, y: 0, pitch: 0 }, R: { z: 0, y: 0, pitch: 0 } }
  /** 0 standing, 1 walking or running. */
  weight = 0
  /** 0 walk, 1 flat-out run. */
  run = 0
  /** Body height above standing, metres. */
  bounce = 0
  /** -1..1, left foot forward positive. */
  swing = 0
  private phase = 0
  private quiet = 0
  private steps: Step[] = [
    { foot: this.feet.L, offset: 0, planted: true, at: 0, from: 0 },
    { foot: this.feet.R, offset: 0.5, planted: true, at: 0, from: 0 },
  ]

  /** `ahead` is speed along the facing direction, `turn` the yaw rate. Returns true on a footfall. */
  update(dt: number, ahead: number, turn: number) {
    const effort = Math.min(30, Math.abs(ahead) + Math.min(4, Math.abs(turn)) * 0.14)
    const moving = effort > 0.09
    this.weight += ((moving ? 1 : 0) - this.weight) * damp(moving ? 16 : 9, dt)
    this.run += (clamp((effort - 1.8) / 4, 0, 1) - this.run) * damp(10, dt)

    const stride = effort < 1 ? lerp(0.24, 0.5, effort) : effort < 9 ? lerp(0.5, 1.2, (effort - 1) / 8) : effort / 7.5
    const reach = lerp(lerp(0.07, 0.13, clamp(effort, 0, 1)), 0.175, this.run)
    const duty = Math.min(0.6, (2 * reach) / stride)
    const travel = (duty * stride * clamp(ahead / Math.max(effort, 0.01), -1, 1)) / 2
    const lift = lerp(0.045, 0.11, this.run)
    // A foot leaves and meets the floor already moving with it, as far as the legs can stretch.
    const drag = clamp((duty - 1) * stride * clamp(ahead / Math.max(effort, 0.01), -1, 1), -0.62, 0.62)

    if (moving) this.phase = (this.phase + (effort / stride) * dt) % 1
    let landed = false
    for (const s of this.steps) {
      const p = (this.phase + s.offset) % 1, { foot } = s
      foot.y = foot.pitch = 0
      if (!moving) {
        // Standing again: shuffle back under the hips.
        s.at -= s.at * damp(9, dt)
        foot.y = Math.abs(s.at) * 0.25
      } else if (p < duty) {
        if (!s.planted) { s.planted = landed = true; s.at = travel }
        else s.at = clamp(s.at - ahead * dt, -TRAIL, TRAIL)
      } else {
        if (s.planted) { s.planted = false; s.from = s.at }
        const q = (p - duty) / (1 - duty)
        const q2 = q * q, q3 = q2 * q
        s.at = s.from * (2 * q3 - 3 * q2 + 1) + travel * (3 * q2 - 2 * q3) + drag * (2 * q3 - 3 * q2 + q)
        foot.y = Math.sin(q * Math.PI) ** 0.75 * lift * this.weight
        foot.pitch = Math.sin(q * Math.PI * 2) * lerp(0.35, 0.8, this.run) * this.weight
      }
      foot.z = s.at
    }
    this.swing = Math.sin((this.phase - duty / 2) * Math.PI * 2 + Math.PI / 2) * this.weight
    this.bounce = (0.5 - 0.5 * Math.cos((2 * this.phase - duty) * Math.PI * 2)) * lerp(0.016, 0.12, this.run) * this.weight

    this.quiet += dt
    if (!landed || this.quiet < 0.08) return false
    this.quiet = 0
    return true
  }

  /** Legs running on nothing, for when it is off the floor in a panic. */
  scramble(time: number, amount: number) {
    for (const { foot, offset } of this.steps) {
      const k = offset * Math.PI * 2
      foot.z = Math.sin(time * 38 + k) * 0.13 * amount
      foot.y = (0.03 + Math.cos(time * 38 + k) * 0.035) * amount
      foot.pitch = Math.cos(time * 38 + k) * 0.7 * amount
    }
  }
}
