import { useSyncExternalStore } from 'react'

/** Overlays live in the hash: #/work/<slug>, #/notes/<slug> and #/about/umair. Anything else is the walk. */
export type RouteKind = 'work' | 'notes' | 'about'
export type Route = { kind: RouteKind; slug: string } | null

const parse = (): Route => {
  const m = location.hash.match(/^#\/(work|notes|about)\/([\w-]+)$/)
  return m ? { kind: m[1] as RouteKind, slug: m[2] } : null
}
let current = parse()
const subs = new Set<() => void>()
const refresh = () => {
  const next = parse()
  if (next?.kind === current?.kind && next?.slug === current?.slug) return
  current = next
  subs.forEach((s) => s())
}
addEventListener('hashchange', refresh)
addEventListener('popstate', refresh)

export const getRoute = () => current
export const openRoute = (kind: RouteKind, slug: string) => {
  location.hash = `#/${kind}/${slug}`
}
export const closeRoute = () => {
  history.pushState(null, '', location.pathname + location.search)
  refresh()
}
export const useRoute = () =>
  useSyncExternalStore((cb) => (subs.add(cb), () => void subs.delete(cb)), getRoute)
