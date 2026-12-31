import { useEffect, useState } from 'react'
import { site } from '../content/site'
import { skillGroups } from '../content/skills'
import { openRoute } from '../lib/router'
import { bus, scrollToStop } from '../lib/walk'
import { Lines } from './Card'
import { Bug } from './icons'

const clock = new Intl.DateTimeFormat('en-GB', { timeZone: site.timeZone, hour: '2-digit', minute: '2-digit' })
function LocalTime() {
  const [now, setNow] = useState(() => clock.format(new Date()))
  useEffect(() => {
    const id = setInterval(() => setNow(clock.format(new Date())), 5000)
    return () => clearInterval(id)
  }, [])
  return <time>{now}</time>
}

export function Hero() {
  const pick = (group: string) => {
    scrollToStop('skills-in')
    bus.emit('pick-group', group)
  }
  return (
    <section className="hero" id="home" data-stop="home" aria-label="Introduction">
      <h1 className="hero__title">
        <Lines of={site.headline} />
      </h1>
      <p className="hero__statement">{site.statement}</p>
      <button className="hero__badge" onClick={() => openRoute('work', 'cognistream')}>
        <Bug /><strong>{site.badge.title}</strong><span>{site.badge.detail}</span><small>{site.badge.note}</small>
      </button>
      <ul className="hero__areas">
        {skillGroups.slice(0, 4).map((g) => <li key={g.id}><button onClick={() => pick(g.id)}>{g.title}</button></li>)}
      </ul>
      <dl className="hero__meta">
        <div><dt>Role</dt><dd>{site.title}</dd></div>
        <div><dt>Based in</dt><dd>{site.location}</dd></div>
        <div><dt>Local time</dt><dd><LocalTime /></dd></div>
      </dl>
      <button className="hero__scroll" onClick={() => scrollToStop('about')}>Scroll<i aria-hidden="true" /></button>
    </section>
  )
}
