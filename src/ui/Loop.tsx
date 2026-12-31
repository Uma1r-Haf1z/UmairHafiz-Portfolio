import { useEffect, useRef } from 'react'
import { story } from '../content/story'
import { walk } from '../lib/walk'
import { useFrame } from './hooks'

const LAP_SECONDS = 11
const R = 170
const SIZE = 480
const steps = story.loop.steps
const angle = (i: number) => (i / steps.length) * 360 - 90
const spot = (i: number) => {
  const a = (angle(i) * Math.PI) / 180
  return { left: `${50 + (Math.cos(a) * R * 100) / SIZE}%`, top: `${50 + (Math.sin(a) * R * 100) / SIZE}%` }
}

/** The five steps on a ring, with a bug that walks round it and lights each one as it goes by. */
export function Loop() {
  const root = useRef<HTMLDivElement>(null)
  const bug = useRef<SVGGElement>(null)
  const trail = useRef<SVGCircleElement>(null)
  const number = useRef<HTMLElement>(null)
  const items = useRef<(HTMLLIElement | null)[]>([])
  const state = useRef({ lap: 0, at: -1, visible: false })

  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => { state.current.visible = e.isIntersecting })
    seen.observe(root.current!)
    return () => seen.disconnect()
  }, [])

  useFrame((dt) => {
    const s = state.current
    if (!s.visible && s.at >= 0) return
    if (!walk.reduced) s.lap = (s.lap + dt / LAP_SECONDS) % 1
    const at = Math.floor(s.lap * steps.length)
    bug.current!.setAttribute('transform', `rotate(${(s.lap * 360).toFixed(2)})`)
    trail.current!.style.strokeDashoffset = walk.reduced ? '0' : (1 - s.lap).toFixed(4)
    if (at === s.at) return
    s.at = at
    number.current!.textContent = String(at + 1)
    items.current.forEach((el, i) => {
      el!.classList.toggle('is-lit', walk.reduced || i <= at)
      el!.classList.toggle('is-now', !walk.reduced && i === at)
    })
  })

  return (
    <div className="loop" ref={root}>
      <svg viewBox={`${-SIZE / 2} ${-SIZE / 2} ${SIZE} ${SIZE}`} aria-hidden="true">
        <circle className="loop__ring" r={R} />
        <circle className="loop__trail" r={R} pathLength="1" transform="rotate(-90)" ref={trail} />
        <g ref={bug}>
          {/* Drawn at the top of the ring, facing the way it walks. */}
          <g transform={`translate(0 ${-R}) rotate(90)`} className="loop__bug">
            <path className="legs" d="M-9-6-13 4M9-6 13 4M-10 1h-6M10 1h6M-9 8l-5 5M9 8l5 5" />
            <path className="feelers" d="M-4-13-8-20M4-13 8-20" />
            <ellipse rx="10" ry="13" />
            <path className="shell" d="M0-9v22" />
          </g>
        </g>
      </svg>
      <p className="loop__centre" aria-hidden="true"><b ref={number}>1</b><span>of {steps.length}, then again</span></p>
      <ol>
        {steps.map((s, i) => (
          <li key={s} style={spot(i)} ref={(el) => { items.current[i] = el }}><i aria-hidden="true">{i + 1}</i><span>{s}</span></li>
        ))}
      </ol>
    </div>
  )
}
