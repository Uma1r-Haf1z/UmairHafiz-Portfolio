import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { damp } from '../lib/layout'
import { sound } from '../lib/sound'
import { bus, walk } from '../lib/walk'
import { load } from './boot'
import { useFrame, useScrollLock } from './hooks'
import { Logo, SoundBars } from './icons'

const MIN_SECONDS = 1.6
/** The counter fades first; the panels start to part this much later. */
const PART_MS = 200
const PANELS_MS = 1100
const STATUS = [
  { from: 0, text: 'Laying the floor' },
  { from: 34, text: 'Raising the letters' },
  { from: 68, text: 'Waking the bug' },
  { from: 100, text: 'Ready' },
]
/** 'ask' offers the walk with or without sound. Browsers only allow sound after a click, so it cannot simply start. */
type Phase = 'load' | 'ready' | 'ask' | 'open' | 'gone'

export function Preloader() {
  const [phase, setPhase] = useState<Phase>('load')
  const count = useRef<HTMLParagraphElement>(null)
  const bar = useRef<HTMLElement>(null)
  const status = useRef<HTMLParagraphElement>(null)
  const firstChoice = useRef<HTMLButtonElement>(null)
  const state = useRef({ value: 0, shown: -1, start: 0 })
  useScrollLock('preloader', phase !== 'open' && phase !== 'gone')

  useFrame((dt, time) => {
    const s = state.current
    s.start ||= time
    const age = time - s.start
    // Between real milestones the number keeps creeping, more and more slowly.
    const creep = load.progress + (1 - load.progress) * 0.75 * (1 - Math.exp(-age / 6))
    const target = Math.min(load.ready ? 1.01 : creep, (age / MIN_SECONDS) * 1.05)
    s.value += (target - s.value) * damp(6, dt)
    const n = Math.min(load.ready ? 100 : 99, Math.floor(s.value * 100))
    if (n !== s.shown) {
      s.shown = n
      count.current!.textContent = String(n).padStart(3, '0')
      bar.current!.style.transform = `scaleX(${n / 100})`
      status.current!.textContent = STATUS[STATUS.filter((l) => n >= l.from).length - 1].text
    }
    if (n === 100) setPhase('ready')
  }, phase === 'load')

  useEffect(() => {
    if (phase === 'ask') firstChoice.current?.focus({ preventScroll: true })
    if (phase === 'ready') {
      const t = setTimeout(() => setPhase('ask'), 160)
      return () => clearTimeout(t)
    }
    if (phase === 'open') {
      const enter = setTimeout(() => bus.emit('enter'), walk.reduced ? 0 : PART_MS)
      const done = setTimeout(() => setPhase('gone'), walk.reduced ? 320 : PART_MS + PANELS_MS + 60)
      return () => { clearTimeout(enter); clearTimeout(done) }
    }
  }, [phase])

  const choose = (withSound: boolean) => (e: MouseEvent) => {
    e.stopPropagation()
    sound.set(withSound)
    setPhase('open')
  }

  if (phase === 'gone') return null
  return (
    // Sound is the default: a click anywhere but on the quiet choice walks in with it.
    <div className="preloader" data-phase={phase} data-sound onClick={phase === 'ask' ? choose(true) : undefined} role={phase === 'ask' ? 'dialog' : 'status'} aria-label={phase === 'ask' ? 'Ready to enter' : 'Loading'}>
      <i className="preloader__half" /><i className="preloader__half preloader__half--right" />
      <div className="preloader__body">
        <Logo className="preloader__logo" />
        <p className="preloader__count" ref={count} aria-hidden="true">000</p>
        <div className="preloader__bar" aria-hidden="true"><i ref={bar} /></div>
        <p ref={status} className="mono preloader__status" aria-hidden="true">{STATUS[0].text}</p>
        {phase === 'ask' && (
          <div className="preloader__ask">
            <button ref={firstChoice} className="pill pill--ink" onClick={choose(true)}><SoundBars />Enter with sound</button>
            <button className="tag tag--link" onClick={choose(false)}>Enter without sound</button>
          </div>
        )}
      </div>
    </div>
  )
}
