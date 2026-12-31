import type Lenis from 'lenis'

/** The pause at each stop: once the walk has settled there, how long before the wheel works again. */
const PAUSE = 0.3
const NEAR = 6
/** Camera speed, in metres a second, that counts as standing still. */
const STILL = 0.12
/** Never hold longer than this, whatever the camera is doing. */
const LIMIT = 3

/**
 * Makes the wheel stop at every place worth looking at. A scroll that would carry the visitor
 * past a hold ends exactly on it, and further wheel input is ignored until the camera has
 * arrived and a short pause has passed, so a fast flick cannot skip the introduction.
 */
export function createHolds(speed: () => number) {
  let spots: number[] = []
  let held: { at: number; since: number; settled: number } | null = null

  const nextBetween = (from: number, to: number) =>
    to > from ? spots.find((s) => s > from + 1 && s <= to) : spots.findLast((s) => s < from - 1 && s >= to)

  return {
    set(next: number[]) { spots = [...next].sort((a, b) => a - b) },
    release() { held = null },
    /** Returns false when Lenis should ignore the event. */
    onWheel(lenis: Lenis, event: WheelEvent, delta: number) {
      if (event.ctrlKey || lenis.isStopped) return true
      if (held) {
        if (event.cancelable) event.preventDefault()
        return false
      }
      const from = lenis.targetScroll
      const at = nextBetween(from, from + delta)
      if (at === undefined) return true
      if (event.cancelable) event.preventDefault()
      held = { at, since: performance.now(), settled: 0 }
      lenis.scrollTo(at, { lerp: lenis.options.lerp })
      return false
    },
    tick(lenis: Lenis) {
      if (!held) return
      const now = performance.now()
      // Something else took over: a menu link, the scrollbar, the keyboard.
      if (Math.abs(lenis.targetScroll - held.at) > 2 || now - held.since > LIMIT * 1000) held = null
      else if (held.settled) { if (now - held.settled > PAUSE * 1000) held = null }
      else if (Math.abs(lenis.animatedScroll - held.at) < NEAR && speed() < STILL) held.settled = now
    },
  }
}
