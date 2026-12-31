import { clamp } from 'three/src/math/MathUtils.js'
import { damp, smoothstep } from '../../../lib/layout'
import { HOME } from './path'

export type Mood = 'idle' | 'alarm' | 'flee' | 'lead' | 'follow' | 'mark' | 'charge' | 'glow'

/** Seconds: crouch, then the jump that ends the alarm; and gathering light before the change. */
export const ALARM = { crouch: 0.14, land: 0.5, end: 0.55 } as const
export const CHARGE_SECONDS = 0.95

/** Metres ahead of the camera. */
const FIRST_STARTLE = 5.8, STARTLE = 4.5, TROT = 5.8, SAFE = 7.2, LONELY = 6.9, CLOSEST = 3, FARTHEST = 22
const MARK_SPEED = 9

/**
 * Decides what the bug is up to and how fast it moves. It keeps ahead of the visitor:
 * startled when they come up quickly, trotting in front when they stroll, trotting back when they retreat.
 */
export function createBrain() {
  let mood: Mood = 'idle', age = 0, z: number = HOME.z, speed = 0, goal: number = SAFE
  let met = false, sinceAlarm = 99, calm = 0, afterGlow = 0
  const enter = (next: Mood) => { mood = next; age = 0 }

  return {
    get mood() { return mood },
    get age() { return age },
    get z() { return z },
    /** Along z, metres a second; negative is away from the visitor. */
    get speed() { return speed },
    /** 1 just after the finale is undone, falling to 0 as it rejoins the walk. */
    get returning() { return afterGlow },
    get poked() { return mood === 'idle' || mood === 'lead' || mood === 'follow' || mood === 'flee' },

    scare(cameraZ: number) {
      goal = Math.min(12, cameraZ - z + 4.5)
      sinceAlarm = 0
      enter('alarm')
    },
    changed() { enter('glow') },

    /**
     * `approach` is the visitor's forward speed. `finale` asks it to take its mark; `there` says it has.
     * `floor` is the furthest z it may walk to.
     */
    update(dt: number, cameraZ: number, approach: number, floor: number, finale: boolean, there: boolean) {
      age += dt
      sinceAlarm += dt
      afterGlow = Math.max(0, afterGlow - dt / 1.4)
      if (z < cameraZ - FARTHEST) z = cameraZ - FARTHEST
      const gap = cameraZ - z
      let want = 0, rate = 13

      if (finale !== (mood === 'mark' || mood === 'charge' || mood === 'glow')) {
        if (finale) enter('mark')
        else { if (mood !== 'mark') afterGlow = 1; enter('follow') }
      }
      const startled = approach > 0.3 && gap < (met ? STARTLE : FIRST_STARTLE) + approach * 0.22 && (!met || (approach > 2.4 && sinceAlarm > 6))

      switch (mood) {
        case 'idle':
          if (startled) { goal = SAFE + Math.random() * 0.6; met = true; sinceAlarm = 0; enter('alarm') }
          else if (gap < CLOSEST + 0.5 && approach > 0.3) enter('flee')
          else if (met && gap < TROT && approach > 0.5) enter('lead')
          else if ((gap > LONELY && age > 1.7 && approach < 0.3) || (approach < -0.4 && gap > TROT + 0.7)) enter('follow')
          break
        case 'alarm':
          // The jump carries it along if the visitor is still coming.
          want = -Math.max(approach, 1.6) * smoothstep(ALARM.crouch, ALARM.crouch + 0.1, age)
          rate = 30
          if (age > ALARM.end) enter('flee')
          break
        case 'flee':
          want = -Math.max(MARK_SPEED, approach * 1.3 + 5)
          rate = 14
          if (gap > goal || z <= floor + 0.05) { goal = SAFE; enter(approach > 1.5 && z > floor + 0.05 ? 'lead' : 'idle') }
          break
        case 'lead':
          want = -Math.max(0, approach + (TROT - gap) * 1.8)
          calm = approach < 0.12 ? calm + dt : 0
          if (startled) { goal = SAFE; sinceAlarm = 0; enter('alarm') }
          else if (calm > 0.2 || approach < -0.4) enter('idle')
          break
        case 'follow':
          want = clamp(-approach + (gap - TROT - 0.3) * 1.7, 1.7, 40)
          if (approach > 0.6 || (gap < TROT + 0.5 && approach > -0.25)) enter('idle')
          if (gap < TROT + 0.2) want = Math.max(0, -approach)
          break
        case 'mark':
          if (there) enter('charge')
          break
      }

      speed += (want - speed) * damp(rate, dt)
      if (mood === 'idle' && Math.abs(speed) < 0.12) speed = 0
      const before = z
      z = clamp(Math.min(z + speed * dt, cameraZ - CLOSEST), floor, HOME.z)
      if (dt > 0 && z === before) speed = 0
    },
    /** While on its mark the bug is placed by the scene; this keeps the walk in step with it. */
    place(at: number) { z = at },
    /** Without motion it simply stands a fixed way ahead. */
    stand(cameraZ: number, floor: number, finale: boolean) {
      z = clamp(cameraZ - TROT, floor, HOME.z)
      speed = 0
      if (finale !== (mood === 'glow')) enter(finale ? 'glow' : 'idle')
    },
  }
}
