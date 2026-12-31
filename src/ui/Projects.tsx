import { notes } from '../content/notes'
import { featuredWork, moreWork, type Work } from '../content/work'
import { SCREENS } from '../lib/layout'
import { openRoute } from '../lib/router'
import { Card, Lines } from './Card'
import { ArrowOut } from './icons'

export const Stack = ({ items }: { items: string[] }) => (
  <ul className="stack mono">{items.map((s) => <li key={s}>{s}</li>)}</ul>
)

function ProjectCard({ work }: { work: Work }) {
  return (
    <article className="project">
      <p className="mono">{work.category}</p>
      <h3 className="title title--lg">{work.title[0]}<br />{work.title[1]}</h3>
      <p className="project__role">{work.role}</p>
      <p className="project__summary">{work.summary}</p>
      <Stack items={work.stack} />
      <button className="pill pill--solid" data-cursor="Open" onClick={() => openRoute('work', work.slug)} aria-label={`Open project: ${work.title[0]}`}>
        Open project<ArrowOut />
      </button>
    </article>
  )
}

export function Projects() {
  return (
    <section id="work" aria-labelledby="work-title">
      {featuredWork.map((w, i) => (
        <div className="room" data-stop={`work-${i + 1}`} key={w.slug}>
          <Card side={SCREENS[i].side > 0 ? 'left' : 'right'}>
            {i === 0 && <h2 id="work-title" className="title title--xl work__heading"><Lines of={['Selected', 'work.']} /></h2>}
            <ProjectCard work={w} />
          </Card>
        </div>
      ))}
      <div className="room" data-stop="more">
        <Card side="left">
          <h2 className="title title--lg"><Lines of={['More projects']} /></h2>
          <ul className="rows">
            {moreWork.map((w) => (
              <li key={w.slug}>
                <button data-cursor="Open" onClick={() => openRoute('work', w.slug)}>
                  <strong>{w.title.join(' · ')}</strong><span className="mono">{w.category}</span><ArrowOut />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </section>
  )
}

export function Notebook() {
  return (
    <section className="room" data-stop="notes" aria-labelledby="notes-title">
      <Card side="center" className="notebook">
        <h2 id="notes-title" className="title title--xl"><Lines of={['From the', 'notebook']} soft={false} /></h2>
        <ul className="rows rows--notes">
          {notes.map((n) => (
            <li key={n.slug}>
              <button data-cursor="Read" onClick={() => openRoute('notes', n.slug)}>
                <span className="mono">{n.project} · {n.minutes} min read</span><strong>{n.title}</strong><span>{n.summary}</span><ArrowOut />
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}
