import { STOPS, dayAt, lerp } from '../lib/layout'
import { onFrame, walk } from '../lib/walk'

/** Keeps the page's light or dark theme, and the CSS sky used without WebGL, in step with the time of day. */
export function startAtmosphere() {
  const root = document.documentElement
  root.dataset.theme = 'night'
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => { walk.reduced = e.matches })
  let sky = ''
  onFrame(() => {
    if (root.classList.contains('no-webgl')) {
      const i = Math.min(STOPS.length - 2, Math.floor(walk.t))
      const from = i === 0 ? walk.startZ : STOPS[i].pos[2]
      walk.z = lerp(from, STOPS[i + 1].pos[2], walk.t - i)
      Object.assign(walk, dayAt(walk.z))
      const next = [walk.storm, walk.dusk, walk.night].map((v) => v.toFixed(2)).join()
      if (next !== sky) {
        sky = next
        root.style.setProperty('--storm', walk.storm.toFixed(2))
        root.style.setProperty('--dusk', walk.dusk.toFixed(2))
        root.style.setProperty('--night', walk.night.toFixed(2))
      }
    }
    const theme = walk.storm > 0.5 || walk.night > 0.5 ? 'night' : 'day'
    if (root.dataset.theme !== theme) root.dataset.theme = theme
  })
}
