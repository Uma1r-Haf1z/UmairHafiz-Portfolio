import { STOPS, damp, type StopId } from '../../lib/layout'
import { bus, walk } from '../../lib/walk'
import type { Frame } from '../types'

/** How close to its viewing position the visitor must be for an exhibit to wake, in metres. */
const REACH = 3.6
/** A little further before it sleeps again, so standing on the line does not flicker. */
const SLACK = 0.7
/** Faster than this, in metres a second, the visitor is being carried past by the menu: wake in silence. */
const RUSH = 25

export type Wake = {
  awake: boolean
  /** 0 asleep .. 1 lit. */
  light: number
  /** 0 nothing drawn .. 1 the drawing is finished. */
  drawn: number
  update: (f: Frame) => void
}

/**
 * An exhibit wakes as the visitor reaches its stop and stays lit until they have walked past it.
 * It depends only on where the camera is, so it plays the same way in either direction.
 */
export function createWake(stop: StopId, z: number, { delay = 0, seconds = 1.6, sound = false } = {}): Wake {
  const from = STOPS.find((s) => s.id === stop)!.pos[2]
  let near = false, waited = 0
  const wake: Wake = {
    awake: false, light: 0, drawn: 0,
    update(f) {
      const at = f.camera.position.z, slack = near ? SLACK : 0
      near = at < from + REACH + slack && at > z - slack
      waited = f.reduced ? (near ? delay : 0) : Math.min(delay, Math.max(0, waited + (near ? f.dt : -f.dt)))
      const awake = near ? waited >= delay : wake.awake && waited > 0
      if (awake && !wake.awake && sound && f.entered && walk.speed < RUSH) bus.emit('sound', { name: 'tick', level: 0.4, distance: Math.max(1, at - z) })
      wake.awake = awake
      const target = awake ? 1 : 0
      if (f.reduced) { wake.light = wake.drawn = target; return }
      wake.light += (target - wake.light) * damp(awake ? 3.2 : 4.5, f.dt)
      wake.drawn = Math.min(1, Math.max(0, wake.drawn + (awake ? f.dt : -f.dt * 2) / seconds))
    },
  }
  return wake
}
