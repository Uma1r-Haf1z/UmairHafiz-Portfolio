import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react'
import { site } from '../content/site'
import type { StopId } from '../lib/layout'
import { sound } from '../lib/sound'
import { scrollToStop, walk } from '../lib/walk'
import { useFrame } from './hooks'
import { Logo, SoundBars, TAB_ICONS } from './icons'

/** `from` is the walk position (index into STOPS) at which the link becomes the active one. */
export const NAV_LINKS: { id: string; stop: StopId; label: string; from: number }[] = [
  { id: 'home', stop: 'home', label: 'Home', from: 0 },
  { id: 'about', stop: 'about', label: 'About', from: 1.5 },
  { id: 'skills', stop: 'skills-in', label: 'Skills', from: 2.5 },
  { id: 'journey', stop: 'now', label: 'Journey', from: 4.5 },
  { id: 'work', stop: 'work-1', label: 'Projects', from: 6.5 },
  { id: 'contact', stop: 'contact', label: 'Contact', from: 12.5 },
]
const num = (i: number) => String(i + 1).padStart(2, '0')

function SoundToggle() {
  const state = useSyncExternalStore(sound.subscribe, sound.state)
  const label = { off: 'Sound off', on: 'Sound on', waiting: 'Click for sound' }[state]
  return (
    <button className="pill nav__sound" data-sound aria-pressed={state === 'on'} aria-label={label} onClick={sound.toggle}>
      <SoundBars /><span>{label}</span>
    </button>
  )
}

/** The header, and on phones and tablets a bar of the same links along the bottom, in reach of a thumb. */
export function Nav({ inert }: { inert: boolean }) {
  const [active, setActive] = useState(0)
  const line = useRef<HTMLElement>(null)
  const bar = useRef<HTMLUListElement>(null)
  const marker = useRef<HTMLElement>(null)
  const header = useRef<HTMLElement>(null)
  const current = useRef(0)

  useFrame(() => {
    line.current!.style.transform = `scaleX(${walk.progress.toFixed(4)})`
    const next = NAV_LINKS.filter((l) => walk.t >= l.from).length - 1
    if (next !== current.current) setActive((current.current = next))
  })

  useLayoutEffect(() => {
    const place = () => {
      const link = bar.current?.children[active] as HTMLElement | undefined
      if (!link || !marker.current) return
      marker.current.style.transform = `translateX(${link.offsetLeft}px)`
      marker.current.style.width = `${link.offsetWidth}px`
    }
    place()
    const seen = new ResizeObserver(place)
    seen.observe(bar.current!)
    return () => seen.disconnect()
  }, [active])

  useEffect(() => {
    const under = new Set<Element>()
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) under[e.isIntersecting ? 'add' : 'delete'](e.target)
      header.current!.toggleAttribute('data-over', under.size > 0)
    }, { rootMargin: '0px 0px -91% 0px' })
    document.querySelectorAll('.hero__title, .hero__statement, main .card').forEach((el) => seen.observe(el))
    return () => seen.disconnect()
  }, [])

  const go = (stop: StopId) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    scrollToStop(stop)
  }

  return (
    <>
      <header className="nav" ref={header} inert={inert}>
        <div className="nav__progress" aria-hidden="true"><i ref={line} /></div>
        <a className="pill nav__brand" href="#home" onClick={go('home')} aria-label={`${site.name}, back to the start`}>
          <Logo /><span>{site.name}</span>
        </a>
        <nav className="nav__bar" aria-label="Sections">
          <i className="nav__marker" ref={marker} aria-hidden="true" />
          <ul ref={bar}>
            {NAV_LINKS.map((l, i) => (
              <li key={l.id}>
                <a href={`#${l.id}`} onClick={go(l.stop)} aria-current={i === active ? 'location' : undefined}><b aria-hidden="true">{num(i)}</b>{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <SoundToggle />
        <p className="pill nav__status"><i aria-hidden="true" />{site.status}</p>
      </header>
      <nav className="tabs" aria-label="Sections" inert={inert}>
        <ul>
          {NAV_LINKS.map((l, i) => {
            const Icon = TAB_ICONS[l.id]
            return (
              <li key={l.id}>
                <a href={`#${l.id}`} onClick={go(l.stop)} aria-current={i === active ? 'location' : undefined}><i><Icon /></i>{l.label}</a>
              </li>
            )
          })}
        </ul>
      </nav>
    </>
  )
}
