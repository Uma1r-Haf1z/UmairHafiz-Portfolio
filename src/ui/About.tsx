import { useRef } from 'react'
import { site } from '../content/site'
import { openRoute } from '../lib/router'
import { walk } from '../lib/walk'
import { Card, Lines } from './Card'
import { useFrame } from './hooks'
import { ArrowOut } from './icons'

const COUNT_SECONDS = 1.3
const numbers = site.about.facts.map((f) => parseInt(f.value, 10))
/** Years roll up from a few before; counting from zero would show the year 1386. */
const starts = numbers.map((n) => (n > 1900 ? n - 9 : 0))
const suffixes = site.about.facts.map((f) => f.value.replace(/^\d+/, ''))

export function About() {
  const { heading, lead, text, action, facts, listLabel, list } = site.about
  const values = useRef<(HTMLElement | null)[]>([])
  const counting = useRef(-1)

  useFrame((dt) => {
    if (counting.current < 0) return
    counting.current += dt / COUNT_SECONDS
    values.current.forEach((el, i) => {
      const t = Math.min(1, Math.max(0, counting.current * 1.3 - i * 0.1))
      el!.textContent = Math.round(numbers[i] - (numbers[i] - starts[i]) * (1 - t) ** 4) + suffixes[i]
    })
    if (counting.current >= 1) counting.current = -1
  })

  return (
    <section className="room" id="about" data-stop="about" aria-labelledby="about-title">
      <Card side="right" className="about" onFirstSeen={() => { if (!walk.reduced) counting.current = 0 }}>
        <h2 id="about-title" className="title title--md"><Lines of={heading} /></h2>
        <p className="about__lead">{lead}</p>
        <p className="about__text">{text}</p>
        <button className="pill pill--solid" onClick={() => openRoute('about', 'umair')}>{action}<ArrowOut /></button>
        <dl className="about__facts">
          {facts.map((f, i) => (
            <div key={f.label}>
              <dt>{f.label}</dt>
              <dd><span className="sr">{f.value}</span><span aria-hidden="true" ref={(el) => { values.current[i] = el }}>{f.value}</span></dd>
            </div>
          ))}
        </dl>
        <h3 className="mono about__label">{listLabel}</h3>
        <p className="about__list">{list}</p>
      </Card>
    </section>
  )
}
