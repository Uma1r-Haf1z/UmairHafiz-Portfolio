import { useRef } from 'react'
import { site } from '../content/site'
import { scrollToStop } from '../lib/walk'
import { Bubble } from './Bubble'
import { Card, Lines } from './Card'
import { Email } from './Email'
import { useCopy } from './hooks'
import { ArrowOut } from './icons'

export function Contact() {
  const [copied, copy] = useCopy(site.email)
  const text = useRef<HTMLDivElement>(null)
  return (
    <section className="contact" id="contact" data-stop="contact" aria-labelledby="contact-title">
      <div className="contact__stage">
        <div className="contact__middle" ref={text}>
          <Card side="center" className="contact__card">
            <h2 id="contact-title" className="title title--xl"><Lines of={site.contact.heading} /></h2>
            <p className="contact__body">{site.contact.body}</p>
            <div className="contact__email">
              <Email />
              <button className="tag tag--link" onClick={copy}>{copied ? 'Copied' : 'Copy email'}</button>
              <span className="sr" role="status">{copied ? 'Email address copied' : ''}</span>
            </div>
            <ul className="contact__links">
              {site.links.map((l) => <li key={l.label}><a className="pill" href={l.url} target="_blank" rel="noreferrer">{l.label}<ArrowOut /></a></li>)}
              <li><button className="pill" onClick={() => window.print()}>Save résumé<ArrowOut /></button></li>
            </ul>
          </Card>
          <Bubble avoid={text} />
        </div>
        <footer className="footer">
          <p>© {new Date().getFullYear()} {site.name}</p>
          <p>{site.title}, {site.location}</p>
          <button onClick={() => scrollToStop('home')}>Back to top</button>
        </footer>
      </div>
    </section>
  )
}
