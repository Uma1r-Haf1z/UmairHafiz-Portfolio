import { work } from '../content/work'
import { openRoute } from '../lib/router'
import { FlowDiagram } from './FlowDiagram'
import { ArrowOut } from './icons'

export function CasePage({ index }: { index: number }) {
  const w = work[index]
  const following = work[(index + 1) % work.length]
  const meta = [['Category', w.category], ['Role', w.role], ['Architecture', w.architecture]]
  return (
    <article className="case">
      <header className="case__head">
        <p className="mono">{w.category}</p>
        <h2 id="page-title" className="case__title">{w.title[0]} <span className="soft">{w.title[1]}</span></h2>
        <dl className="case__meta">{meta.map(([k, v]) => <div key={k}><dt className="mono">{k}</dt><dd>{v}</dd></div>)}</dl>
      </header>
      <FlowDiagram flow={w.flow} title={`How ${w.title[0]} works`} />
      <section className="case__row">
        <h3 className="mono">Overview</h3>
        <p className="case__overview">{w.overview}</p>
      </section>
      <div className="case__row">
        <div className="case__pair">
          <section><h3 className="mono">The challenge</h3><p>{w.challenge}</p></section>
          <section><h3 className="mono">The solution</h3><p>{w.solution}</p></section>
        </div>
      </div>
      <div className="case__row">
        <div className="case__pair case__pair--built">
          <section>
            <h3 className="mono">What was built</h3>
            <ol className="case__built">{w.built.map((b) => <li key={b}>{b}</li>)}</ol>
          </section>
          <section>
            <h3 className="mono">Technology</h3>
            <ul className="case__tech">{w.stack.map((s) => <li key={s} className="mono">{s}</li>)}</ul>
            {w.credit && <><h3 className="mono">Credit</h3><p className="case__credit">{w.credit}</p></>}
            {w.link && <a className="pill pill--solid" href={w.link.url} target="_blank" rel="noreferrer">{w.link.label}<ArrowOut /></a>}
          </section>
        </div>
      </div>
      <button className="case__next" data-cursor="Next" onClick={() => openRoute('work', following.slug)}>
        <span className="mono">Next project — {String(((index + 1) % work.length) + 1).padStart(2, '0')}</span>
        <strong>{following.title[0]}<br />{following.title[1]}</strong>
      </button>
    </article>
  )
}
