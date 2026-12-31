import Lenis from 'lenis'
import { createHolds } from './holds'
import { STOPS, lerp, type StopId } from './layout'

/**
 * Shared, mutable, per-frame state. Written by the scroll engine and World,
 * read by anything that animates. React components should read it inside onFrame.
 */
export const walk = {
  /** Fractional index into STOPS: 0 = home, STOPS.length - 1 = contact. */
  t: 0,
  /** Whole page, 0..1. */
  progress: 0,
  /** Camera z, set by World each frame. */
  z: 52,
  /** Camera z on the home stop after fitting, set by World. */
  startZ: 52,
  velocity: 0,
  /** Camera speed in metres a second, set by World. */
  speed: 0,
  /** Pointer, -1..1, +y up. */
  px: 0,
  py: 0,
  storm: 1,
  dusk: 0,
  night: 0,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
}

/** Screen positions the scene publishes for DOM labels. x/y in CSS px. */
export type ScreenPoint = { x: number; y: number; scale: number; opacity: number }
export const skillScreen = new Map<string, ScreenPoint>()
export const mascotScreen: ScreenPoint & { finale: boolean } = { x: 0, y: 0, scale: 1, opacity: 0, finale: false }

type Handler = (payload?: unknown) => void
const handlers = new Map<string, Set<Handler>>()
/**
 * Events: 'loaded' (scene compiled), 'enter' (preloader finished, start intro),
 * 'cursor' ({ label: string } | null: a clickable 3D object is under the pointer),
 * 'celebrate' (mascot has transformed: launch fireworks),
 * 'sound' ({ name, pan?, distance?, level?, delay? }: play an effect, see lib/sound).
 */
export const bus = {
  on(name: string, fn: Handler) {
    if (!handlers.has(name)) handlers.set(name, new Set())
    handlers.get(name)!.add(fn)
    return () => void handlers.get(name)!.delete(fn)
  },
  emit(name: string, payload?: unknown) {
    handlers.get(name)?.forEach((fn) => fn(payload))
  },
}

// ---- one requestAnimationFrame loop for the whole page ----
type FrameFn = (dt: number, time: number) => void
const frameFns = new Set<{ fn: FrameFn; order: number }>()
let ordered: { fn: FrameFn; order: number }[] = []
/** Lower order runs first. World is 10; DOM followers should use 20. */
export function onFrame(fn: FrameFn, order = 20) {
  const entry = { fn, order }
  frameFns.add(entry)
  ordered = [...frameFns].sort((a, b) => a.order - b.order)
  return () => {
    frameFns.delete(entry)
    ordered = [...frameFns].sort((a, b) => a.order - b.order)
  }
}

let lenis: Lenis | null = null
const holds = createHolds(() => walk.speed)
/** Passed through without stopping: the opening shot, the doorway and the ends of the skills hall. */
const NO_HOLD: StopId[] = ['home', 'door', 'skills-in', 'skills-out']
let anchors: number[] = []
/** Furthest the page scrolls. Kept from measure(), as asking the browser each frame forces a layout. */
let furthest = 1
let stopScroll: Partial<Record<StopId, number>> = {}

/**
 * Finds each `[data-stop="id"]` element and the scroll offset at which it is centred.
 * `data-stop-align="start" | "end"` uses the point where the element's top/bottom meets
 * the viewport's top/bottom instead (for the tall sticky skills section).
 */
export function measure() {
  const vh = window.innerHeight
  const max = (furthest = Math.max(1, document.documentElement.scrollHeight - vh))
  let last = -1
  anchors = STOPS.map(({ id }) => {
    const el = document.querySelector<HTMLElement>(`[data-stop="${id}"]`)
    if (!el) return (last += 1)
    const r = el.getBoundingClientRect()
    const top = r.top + window.scrollY
    const align = el.dataset.stopAlign
    let y = align === 'start' ? top : align === 'end' ? top + r.height - vh : top + r.height / 2 - vh / 2
    if (id === 'home') y = 0
    if (id === 'contact') y = max
    y = Math.min(max, Math.max(y, last + 1))
    stopScroll[id] = y
    return (last = y)
  })
  const at = STOPS.flatMap(({ id }) => (NO_HOLD.includes(id) || stopScroll[id] === undefined ? [] : [stopScroll[id]]))
  if (stopScroll['skills-in'] !== undefined) at.push((stopScroll['skills-in'] + stopScroll['skills-out']!) / 2)
  holds.set(at.map(Math.round).filter((y) => y > 4 && y < max - 4))
}

function readScroll() {
  const y = lenis?.isScrolling === 'smooth' ? lenis.animatedScroll : window.scrollY
  walk.progress = Math.min(1, y / furthest)
  let i = 0
  while (i < anchors.length - 2 && y > anchors[i + 1]) i++
  const span = anchors[i + 1] - anchors[i] || 1
  walk.t = i + Math.min(1, Math.max(0, (y - anchors[i]) / span))
}

export function scrollToStop(id: StopId, immediate = false) {
  measure()
  const y = stopScroll[id] ?? 0
  holds.release()
  if (lenis) lenis.scrollTo(y, { immediate, duration: 1.6, easing: (t) => 1 - (1 - t) ** 4 })
  else window.scrollTo({ top: y, behavior: 'auto' })
}
/** Remembers where the page is scrolled to. Call the result to go back there. */
export function markPlace() {
  const y = window.scrollY, width = innerWidth
  return () => {
    // After turning the phone the old offset means nothing; keepPlace() finds the stop again.
    if (innerWidth !== width || Math.abs(window.scrollY - y) < 2) return
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
    else window.scrollTo(0, y)
  }
}
/** Locks page scroll while an overlay or the preloader is up. */
export function lockScroll(locked: boolean) {
  document.documentElement.classList.toggle('is-locked', locked)
  if (locked) lenis?.stop()
  else lenis?.start()
}

let started = false
export function startWalk() {
  if (started) return
  started = true
  if (!walk.reduced) {
    const nested = (n: Element) => !!n.closest?.('.overlay')
    lenis = new Lenis({
      lerp: 0.085, wheelMultiplier: 0.9, prevent: nested,
      virtualScroll: ({ event, deltaY }) =>
        !(event instanceof WheelEvent) || nested(event.target as Element) || holds.onWheel(lenis!, event, deltaY),
    })
  }
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return
    walk.px = (e.clientX / innerWidth) * 2 - 1
    walk.py = 1 - (e.clientY / innerHeight) * 2
  }, { passive: true })
  new ResizeObserver(measure).observe(document.body)
  addEventListener('resize', measure)
  document.fonts?.ready.then(measure)
  measure()
  if (import.meta.env.DEV) {
    // Used by tools/shot.mjs: jump to a fractional stop.
    Object.assign(window, {
      __goto: (s: number) => {
        measure()
        const i = Math.min(anchors.length - 2, Math.floor(s))
        const y = lerp(anchors[i], anchors[i + 1], s - i)
        if (lenis) lenis.scrollTo(y, { immediate: true, force: true })
        else window.scrollTo(0, y)
      },
    })
  }
  let prev = performance.now()
  let prevT = 0
  const loop = (now: number) => {
    // Booked first, so an error in one callback cannot stop the page.
    requestAnimationFrame(loop)
    const dt = Math.min(0.05, (now - prev) / 1000)
    prev = now
    if (lenis) {
      lenis.raf(now)
      holds.tick(lenis)
    }
    readScroll()
    walk.velocity = dt > 0 ? (walk.t - prevT) / dt : 0
    prevT = walk.t
    for (const f of ordered) f.fn(dt, now / 1000)
  }
  requestAnimationFrame(loop)
}
