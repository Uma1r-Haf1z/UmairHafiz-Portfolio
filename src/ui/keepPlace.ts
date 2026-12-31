import { STOPS } from '../lib/layout'
import { onFrame, scrollToStop, walk } from '../lib/walk'

/** Turning a phone or resizing the window changes every section's height. A visitor standing at a stop stays at that stop. */
export function keepPlace() {
  let width = innerWidth
  let stop = -1
  const onResize = () => {
    if (innerWidth === width) return // only the height: a phone's address bar sliding away
    width = innerWidth
    const nearest = Math.round(walk.t)
    if (stop < 0 && Math.abs(walk.t - nearest) < 0.12) stop = nearest
  }
  addEventListener('resize', onResize)
  const off = onFrame(() => {
    if (stop < 0 || document.documentElement.classList.contains('is-locked')) return
    scrollToStop(STOPS[stop].id, true)
    stop = -1
  }, 0)
  return () => { off(); removeEventListener('resize', onResize) }
}
