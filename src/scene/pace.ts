import type * as THREE from 'three'
import { clamp } from '../lib/layout'

/** Share of each screen refresh the graphics chip may use. The rest is for the browser and other apps. */
const BUDGET = 0.6
const EASE = 0.12

/**
 * Keeps the walk smooth by adjusting how many pixels the scene is drawn with.
 * It measures the time the graphics chip really spends, and moves in steps too small to see.
 * Browsers that hide that figure fall back to watching for missed frames.
 */
export function createPace(renderer: THREE.WebGLRenderer, lowest: number) {
  const gl = renderer.getContext() as WebGL2RenderingContext
  const findTimer = () => gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null
  let timer = findTimer()
  let query: WebGLQuery | null = null, waiting = false, frames = 0
  let cost = 0, refresh = 1 / 60, strain = 0, late = 0, calm = 0, scale = 1
  const recent = new Float32Array(48).fill(1 / 60)
  const sorted = new Float32Array(48)

  const collect = () => {
    if (!timer || !query || !waiting || !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return
    waiting = false
    const seconds = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e9
    if (gl.getParameter(timer.GPU_DISJOINT_EXT) || seconds <= 0 || seconds > 0.2) return
    cost = cost ? cost + (seconds - cost) * EASE : seconds
  }

  return {
    get scale() { return scale },
    /** The canvas was resized: old measurements no longer apply. */
    reset() { cost = 0 },
    /** After the browser took the graphics context away and gave it back: the old timer went with it. */
    renew() { timer = findTimer(); query = null; waiting = false; cost = 0 },
    /** Wraps the drawing of one frame. `settling` allows bigger steps while nobody is looking. */
    measure(draw: () => void) {
      collect()
      const running = !waiting && frames % 3 === 0 ? timer : null
      if (running) {
        query ??= gl.createQuery()
        gl.beginQuery(running.TIME_ELAPSED_EXT, query!)
      }
      draw()
      if (running) {
        gl.endQuery(running.TIME_ELAPSED_EXT)
        waiting = true
      }
    },
    adjust(dt: number, settling: boolean) {
      recent[frames++ % recent.length] = dt
      if (frames % 48 === 0) {
        // The quicker half of recent frames shows the screen's own rhythm: 60, 90, 120 Hz...
        sorted.set(recent)
        sorted.sort()
        refresh = clamp(sorted[12], 1 / 144, 1 / 60)
      }
      const missed = dt > refresh * 1.6
      strain += (Number(missed) - strain) * 0.02
      if (timer) {
        if (!cost || frames % 6) return
        // Missed frames despite a low cost mean something else is using the chip: leave it more room.
        const ideal = scale * Math.sqrt((refresh * BUDGET * (1 - Math.min(0.5, strain * 1.5))) / cost)
        const step = settling ? 0.08 : 0.012
        // A dead zone, so it rests instead of hunting around the target.
        if (Math.abs(ideal - scale) > 0.03) scale = clamp(scale + clamp(ideal - scale, -step, step * 0.5), lowest, 1)
        return
      }
      if (missed) { late++; calm = 0 } else calm++
      if (late > 6) { late = 0; scale = Math.max(lowest, scale - 0.03) }
      else if (calm > 240) { calm = 180; late = 0; scale = Math.min(1, scale + 0.01) }
    },
  }
}
