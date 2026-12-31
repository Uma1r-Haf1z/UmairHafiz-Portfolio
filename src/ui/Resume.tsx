import { journey } from '../content/journey'
import { site } from '../content/site'
import { skillGroups } from '../content/skills'
import { featuredWork } from '../content/work'

const bare = (url: string) => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '')

/** Only visible on paper: one A4 page built from the same content as the site. */
export function Resume() {
  return (
    <div className="resume">
      <header>
        <h2>{site.name}</h2>
        <p>{site.title} · {site.location}</p>
        <p>{[site.email, ...site.links.map((l) => bare(l.url))].join(' · ')}</p>
      </header>
      <section><h3>Profile</h3><p>{site.about.lead} {site.statement}</p></section>
      <section>
        <h3>Education and journey</h3>
        {journey.map((e) => <div key={e.id}><h4>{e.title} <span>{e.role}</span></h4><p>{e.text}</p></div>)}
      </section>
      <section>
        <h3>Selected projects</h3>
        {featuredWork.map((w) => (
          <div key={w.slug}>
            <h4>{w.title.join(' — ')} <span>{w.role}</span></h4>
            <p>{w.summary} <em>{w.stack.join(', ')}.</em></p>
            {w.credit && <p className="resume__credit">{w.credit}</p>}
          </div>
        ))}
      </section>
      <section>
        <h3>Skills</h3>
        <dl>{skillGroups.map((g) => <div key={g.id}><dt>{g.title}</dt><dd>{g.skills.join(', ')}</dd></div>)}</dl>
      </section>
    </div>
  )
}
