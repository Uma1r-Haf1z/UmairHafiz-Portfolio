import { notes, type Block } from '../content/notes'
import { openRoute } from '../lib/router'
import { ArrowOut } from './icons'

function Prose({ block }: { block: Block }) {
  if ('h' in block) return <h3>{block.h}</h3>
  if ('p' in block) return <p>{block.p}</p>
  if ('quote' in block) return <blockquote>{block.quote}</blockquote>
  if ('code' in block) return <pre className="mono"><code>{block.code}</code></pre>
  return <ul>{block.list.map((item) => <li key={item}>{item}</li>)}</ul>
}

export function NotePage({ index }: { index: number }) {
  const note = notes[index]
  const following = notes[(index + 1) % notes.length]
  return (
    <article className="case note">
      <header className="case__head">
        <p className="mono">{note.project} · {note.minutes} min read</p>
        <h2 id="page-title" className="note__title">{note.title}</h2>
        <p className="note__summary">{note.summary}</p>
      </header>
      <div className="note__body">
        {note.body.map((b, i) => <Prose key={i} block={b} />)}
        <button className="pill pill--solid" onClick={() => openRoute('work', note.workSlug)}>Open {note.project}<ArrowOut /></button>
      </div>
      <button className="case__next" data-cursor="Read" onClick={() => openRoute('notes', following.slug)}>
        <span className="mono">Next note</span>
        <strong>{following.title}</strong>
      </button>
    </article>
  )
}
