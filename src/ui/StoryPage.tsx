import { useEffect, useRef } from 'react'
import { site } from '../content/site'
import { story } from '../content/story'
import { openRoute } from '../lib/router'
import { Lines } from './Card'
import { Email } from './Email'
import { useCopy } from './hooks'
import { ArrowOut } from './icons'
import { Loop } from './Loop'

const github = site.links.find((l) => l.label === 'GitHub')!

export function StoryPage() {
  const page = useRef<HTMLElement>(null)
  const [copied, copy] = useCopy(site.email)

  useEffect(() => {
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); seen.unobserve(e.target) }
    }, { rootMargin: '0px 0px -12% 0px' })
    page.current!.querySelectorAll('.reveal').forEach((el) => seen.observe(el))
    return () => seen.disconnect()
  }, [])

  return (
    <article className="case story" ref={page}>
      <header className="case__head story__head reveal">
        <div>
          <p className="mono">About me</p>
          <h2 id="page-title" className="case__title story__title"><Lines of={story.title} /></h2>
          <p className="story__intro">{story.intro}</p>
        </div>
        <img className="story__portrait" src="/umair-portrait.webp" width="900" height="1100" alt="Cartoon of Umair with swept black hair, a short beard and a grey hoodie, looking over lowered sunglasses" />
      </header>

      <section className="story__loop reveal">
        <div>
          <h3 className="story__heading">{story.loop.title}</h3>
          <p>{story.loop.text}</p>
        </div>
        <Loop />
      </section>

      <section className="case__row reveal">
        <h3 className="mono">{story.now.title}</h3>
        <div>
          <p className="case__overview">{story.now.text}</p>
          <div className="story__actions">
            <button className="pill pill--solid" data-cursor="Open" onClick={() => openRoute('work', 'cognistream')}>Open CogniStream<ArrowOut /></button>
            <a className="tag tag--link" href={github.url} target="_blank" rel="noreferrer">See my GitHub<ArrowOut /></a>
          </div>
        </div>
      </section>

      <section className="case__row reveal">
        <h3 className="mono">{story.improving.title}</h3>
        <div>
          <ul className="meters">
            {story.improving.levels.map((l, i) => (
              <li key={l.label} style={{ '--level': l.level, '--n': i } as React.CSSProperties}>
                <span id={`meter-${i}`}>{l.label}</span>
                <b aria-hidden="true">{Math.round(l.level * 100)}%</b>
                <div role="meter" aria-labelledby={`meter-${i}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(l.level * 100)}><i /></div>
              </li>
            ))}
          </ul>
          <p className="mono">{story.improving.note}</p>
        </div>
      </section>

      <section className="case__row reveal">
        <h3 className="mono">{story.study.title}</h3>
        <div>
          <p className="story__study">{story.study.text}</p>
          <ul className="case__tech">{story.study.subjects.map((s) => <li key={s} className="mono">{s}</li>)}</ul>
        </div>
      </section>

      <section className="story__goal reveal">
        <h3 className="mono">{story.goal.title}</h3>
        <blockquote>
          {story.goal.quote.split(' ').map((word, i) => <span key={i} style={{ '--n': i } as React.CSSProperties}>{word} </span>)}
        </blockquote>
        <p>{story.goal.text}</p>
      </section>

      <section className="case__row reveal">
        <h3 className="mono">{story.habits.title}</h3>
        <ol className="case__built story__habits">{story.habits.list.map((h) => <li key={h}>{h}</li>)}</ol>
      </section>

      <footer className="story__end reveal">
        <p>{story.open}</p>
        <div className="contact__email">
          <Email />
          <button className="tag tag--link" onClick={copy}>{copied ? 'Copied' : 'Copy email'}</button>
          <span className="sr" role="status">{copied ? 'Email address copied' : ''}</span>
        </div>
      </footer>
    </article>
  )
}
