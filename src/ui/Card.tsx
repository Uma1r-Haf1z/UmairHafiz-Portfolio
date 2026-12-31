import { useEffect, useRef, type ReactNode } from 'react'
import { walk } from '../lib/walk'
import { useFrame } from './hooks'

/** A heading whose lines slide up from behind an edge, one after the other. Later lines are set softer. */
export function Lines({ of, soft = true }: { of: readonly string[]; soft?: boolean }) {
  return of.map((text, i) => (
    <span key={text} className={soft && i ? 'line line--soft' : 'line'} style={{ '--n': i } as React.CSSProperties}><span>{text} </span></span>
  ))
}

type CardProps = { side: 'left' | 'right' | 'center'; className?: string; children: ReactNode; onFirstSeen?: () => void }

/** Text laid straight onto the scene over a patch of mist. Fades in when walked up to, drifts with the pointer. */
export function Card({ side, className = '', children, onFirstSeen }: CardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const visible = useRef(false)
  const first = useRef(onFirstSeen)

  useEffect(() => {
    const el = ref.current!
    const seen = new IntersectionObserver(([e]) => {
      visible.current = e.isIntersecting
      if (e.isIntersecting) {
        el.classList.add('is-in')
        first.current?.()
        first.current = undefined
      } else if (e.boundingClientRect.top > 0) el.classList.remove('is-in')
    }, { rootMargin: '0px 0px -14% 0px' })
    seen.observe(el)
    return () => seen.disconnect()
  }, [])

  useFrame(() => {
    if (visible.current && !walk.reduced) ref.current!.style.translate = `${(walk.px * -5).toFixed(1)}px ${(walk.py * 4).toFixed(1)}px`
  })

  return <div ref={ref} className={`card card--${side} ${className}`}>{children}</div>
}
