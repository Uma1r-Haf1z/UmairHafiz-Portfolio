import { useEffect, useRef, useState } from 'react'
import { notes } from '../content/notes'
import { site } from '../content/site'
import { work } from '../content/work'
import { closeRoute, getRoute, openRoute, useRoute, type Route } from '../lib/router'
import { bus, markPlace, walk } from '../lib/walk'
import { CasePage } from './CasePage'
import { useFocusTrap, useScrollLock } from './hooks'
import { Arrow, Cross } from './icons'
import { NotePage } from './NotePage'
import { StoryPage } from './StoryPage'

/** Panels close, stay shut for a moment while the page behind them changes, then open. Matches .wipe in overlay.css. */
const CLOSE_MS = 450
const SHUT_MS = 270
const OPEN_MS = 640

function resolve(route: Route) {
  if (!route) return null
  if (route.kind === 'about') return route.slug === 'umair' ? { kind: route.kind, index: 0 } : null
  const list: { slug: string }[] = route.kind === 'work' ? work : notes
  const index = list.findIndex((i) => i.slug === route.slug)
  if (index < 0) return null
  const slug = (step: number) => list[(index + step + list.length) % list.length].slug
  return { kind: route.kind, index, count: list.length, previous: slug(-1), next: slug(1) }
}
/** Safe to call twice, and while the panels are still moving: the page closes as soon as they have finished. */
const close = () => { if (getRoute()) closeRoute() }
const two = (n: number) => String(n).padStart(2, '0')

/** Full-screen reader for projects and notes. Two panels slide shut, the page swaps behind them, they open again. */
export function Overlay() {
  const route = useRoute()
  const [shown, setShown] = useState(route)
  const [wipe, setWipe] = useState<'idle' | 'shut' | 'open'>('idle')
  const dialog = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const comeBack = useRef<(() => void) | null>(null)
  const page = resolve(shown)
  const key = page && `${page.kind}/${page.index}`

  useScrollLock('overlay', !!route || !!shown)
  useFocusTrap(dialog, !!route || !!page, close)

  useEffect(() => {
    const remember = (e: FocusEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('main')) opener.current = el
    }
    addEventListener('focusin', remember)
    return () => removeEventListener('focusin', remember)
  }, [])

  useEffect(() => {
    if (route) comeBack.current ??= markPlace()
    if (route && !resolve(route)) {
      // A link to nothing: replace it, so that Back does not lead here again.
      history.replaceState(null, '', location.pathname + location.search)
      dispatchEvent(new PopStateEvent('popstate'))
    }
    if (wipe !== 'idle' || (route?.kind === shown?.kind && route?.slug === shown?.slug)) return
    if (walk.reduced) return setShown(route)
    setWipe('shut')
    bus.emit('sound', { name: 'whoosh' })
    setTimeout(() => setShown(getRoute()), CLOSE_MS + 20)
    setTimeout(() => setWipe('open'), CLOSE_MS + SHUT_MS)
    setTimeout(() => setWipe('idle'), CLOSE_MS + SHUT_MS + OPEN_MS)
  }, [route, shown, wipe])

  const wasOpen = useRef(false)
  useEffect(() => {
    if (page) {
      dialog.current!.scrollTop = 0
      closeButton.current!.focus({ preventScroll: true })
      const title = { work: work[page.index]?.title[0], notes: notes[page.index]?.title, about: 'My story' }[page.kind]
      document.title = `${title} — ${site.name}`
    } else {
      document.title = site.seo.title
      if (wasOpen.current) {
        opener.current?.focus({ preventScroll: true })
        comeBack.current?.()
        comeBack.current = null
      }
    }
    wasOpen.current = !!page
  }, [key])

  return (
    <>
      {page && (
        <div className="overlay" ref={dialog} role="dialog" aria-modal="true" aria-labelledby="page-title" data-theme="night">
          <div className="overlay__bar">
            <button className="pill pill--solid overlay__close" ref={closeButton} onClick={close}><Cross />Close</button>
            {page.kind !== 'about' && <>
              <p className="mono" aria-label={`${page.index + 1} of ${page.count}`}>{two(page.index + 1)} / {two(page.count)}</p>
              <button className="round" aria-label={page.kind === 'work' ? 'Previous project' : 'Previous note'} onClick={() => openRoute(page.kind, page.previous)}><Arrow back /></button>
              <button className="round" aria-label={page.kind === 'work' ? 'Next project' : 'Next note'} onClick={() => openRoute(page.kind, page.next)}><Arrow /></button>
            </>}
          </div>
          {page.kind === 'work' && <CasePage key={key} index={page.index} />}
          {page.kind === 'notes' && <NotePage key={key} index={page.index} />}
          {page.kind === 'about' && <StoryPage key={key} />}
        </div>
      )}
      <div className="wipe" data-phase={wipe} aria-hidden="true"><i /><i /></div>
    </>
  )
}
