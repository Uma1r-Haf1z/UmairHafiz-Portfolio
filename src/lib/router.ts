import { useSyncExternalStore } from 'react'

/** Overlays live in the hash: #/work/<slug>, #/notes/<slug> and #/about/umair. Anything else is the walk. */
export type RouteKind = 'work' | 'notes' | 'about'
export type Route = { kind: RouteKind; slug: string } | null

const walkUrl = () => location.pathname + location.search

// Every load begins on the plaza. A page or section in the address only counts when someone
// arrives by a link to it, not when they reload or the browser brings an old tab back.
history.scrollRestoration = 'manual'
const visit = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
if (location.hash && ((visit && visit.type !== 'navigate') || history.state?.page)) history.replaceState(null, '', walkUrl())

const parse = (): Route => {
  const m = location.hash.match(/^#\/(work|notes|about)\/([\w-]+)$/)
  return m ? { kind: m[1] as RouteKind, slug: m[2] } : null
}
let current = parse()
let leaving = false
const subs = new Set<() => void>()
const refresh = () => {
  leaving = false
  const next = parse()
  if (next?.kind === current?.kind && next?.slug === current?.slug) return
  current = next
  subs.forEach((s) => s())
}
addEventListener('hashchange', refresh)
addEventListener('popstate', refresh)

export const getRoute = () => current
/**
 * Opening a page from the walk adds one step to the browser's history, and moving between pages
 * replaces it. So Back always returns to the walk, and never opens a page that was closed.
 */
export const openRoute = (kind: RouteKind, slug: string) => {
  const url = `#/${kind}/${slug}`
  if (current) history.replaceState(history.state, '', url)
  else history.pushState({ page: true }, '', url)
  refresh()
}
export const closeRoute = () => {
  if (!current || leaving) return
  if (history.state?.page) {
    leaving = true // until the browser has gone back, a second call would leave the site
    history.back()
  } else {
    history.replaceState(null, '', walkUrl())
    refresh()
  }
}
export const useRoute = () =>
  useSyncExternalStore((cb) => (subs.add(cb), () => void subs.delete(cb)), getRoute)
