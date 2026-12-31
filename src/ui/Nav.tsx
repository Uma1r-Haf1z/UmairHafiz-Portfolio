import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type MouseEvent } from 'react'
import { site } from '../content/site'
import type { StopId } from '../lib/layout'
import { sound } from '../lib/sound'
import { scrollToStop, walk } from '../lib/walk'
import { useFocusTrap, useFrame, useMedia, useScrollLock } from './hooks'
import { Logo, SoundBars } from './icons'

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

export function Nav({ inert }: { inert: boolean }) {
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(false)
  const line = useRef<HTMLElement>(null)
  const bar = useRef<HTMLUListElement>(null)
  const marker = useRef<HTMLElement>(null)
  const header = useRef<HTMLElement>(null)
  const current = useRef(0)
  const wide = useMedia('(min-width: 1020px)')
  const menuOpen = open && !wide
  useScrollLock('menu', menuOpen)
  useFocusTrap(header, menuOpen, () => setOpen(false))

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

  useEffect(() => { if (wide) setOpen(false) }, [wide])

  const go = (stop: StopId) => (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return
    e.preventDefault()
    setOpen(false)
    setTimeout(() => scrollToStop(stop)) // after the menu has released the scroll lock
  }

  return (
    <header className="nav" ref={header} inert={inert} data-open={menuOpen || undefined}>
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
      <button className="pill nav__toggle" aria-expanded={menuOpen} aria-controls="menu" onClick={() => setOpen(!open)}>
        <span>{menuOpen ? 'Close' : 'Menu'}</span><i aria-hidden="true" />
      </button>
      <nav className="menu" id="menu" aria-label="Menu" inert={!menuOpen}>
        <ul>
          {NAV_LINKS.map((l, i) => (
            <li key={l.id} style={{ '--i': i } as React.CSSProperties}>
              <a href={`#${l.id}`} onClick={go(l.stop)} aria-current={i === active ? 'location' : undefined}><b aria-hidden="true">{num(i)}</b>{l.label}</a>
            </li>
          ))}
        </ul>
        <p className="menu__foot"><a href={`mailto:${site.email}`}>{site.email}</a><span>{site.status}</span></p>
      </nav>
    </header>
  )
}
