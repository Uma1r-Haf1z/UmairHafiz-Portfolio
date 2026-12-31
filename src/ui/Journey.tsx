import { journey, type JourneyEntry } from '../content/journey'
import { openRoute } from '../lib/router'
import { Card, Lines } from './Card'
import { ArrowOut } from './icons'

function Entry({ entry: { kind, title, role, text, link } }: { entry: JourneyEntry }) {
  return (
    <article className="entry">
      <p className="mono">{kind}</p>
      <h3>{title}</h3>
      <p className="entry__role">{role}</p>
      <p className="entry__text">{text}</p>
      {link && ('url' in link
        ? <a className="tag tag--link" href={link.url} target="_blank" rel="noreferrer">{link.label}<ArrowOut /></a>
        : <button className="tag tag--link" onClick={() => openRoute('work', link.work)}>{link.label}<ArrowOut /></button>)}
    </article>
  )
}

export function Journey() {
  const part = (stop: string, when: JourneyEntry['when'], side: 'left' | 'right') => (
    <div className="room" data-stop={stop}>
      <Card side={side} className="journey">
        <h2 className="title title--lg"><Lines of={[when]} /></h2>
        {journey.filter((e) => e.when === when).map((e) => <Entry key={e.id} entry={e} />)}
      </Card>
    </div>
  )
  return (
    <section id="journey" aria-label="Journey">
      {part('now', 'Now', 'left')}
      {part('before', 'Also', 'right')}
    </section>
  )
}
