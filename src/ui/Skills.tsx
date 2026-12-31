import { useEffect, useRef, useState } from 'react'
import { allSkills, skillGroups } from '../content/skills'
import { workUsing } from '../content/work'
import { SKILLS, STOPS } from '../lib/layout'
import { openRoute } from '../lib/router'
import { bus, skillScreen, walk } from '../lib/walk'
import { Card, Lines } from './Card'
import { useFrame, useMedia } from './hooks'
import { ArrowOut } from './icons'

/** Metres between the visitor and a cluster they asked to see. */
const VIEWING_DISTANCE = 8

/** Stands the visitor in front of a cluster. The section is sticky, so only the camera is seen to move. */
function walkToGroup(section: HTMLElement, id: string) {
  const i = skillGroups.findIndex((g) => g.id === id)
  const z = SKILLS.start - i * SKILLS.spacing + VIEWING_DISTANCE
  const from = STOPS.find((s) => s.id === 'skills-in')!.pos[2], to = STOPS.find((s) => s.id === 'skills-out')!.pos[2]
  const part = Math.min(1, Math.max(0, (z - from) / (to - from)))
  const top = section.getBoundingClientRect().top + window.scrollY
  window.scrollTo(0, top + part * (section.offsetHeight - window.innerHeight))
}

/** The first cluster still in front of the camera. */
const groupAhead = () => {
  const i = Math.ceil((SKILLS.start - walk.z + 1) / SKILLS.spacing)
  return skillGroups[Math.min(skillGroups.length - 1, Math.max(0, i))].id
}
const groupOf = (skill: string) => allSkills.find((s) => s.label === skill)?.group

export function Skills() {
  const compact = useMedia('(max-width: 900px)')
  const [ahead, setAhead] = useState(skillGroups[0].id)
  const [picked, setPicked] = useState<string | null>(null)
  const [skill, setSkill] = useState<string | null>(null)
  const [hovered, setHovered] = useState<string | null>(null)
  const [here, setHere] = useState(false)
  const last = useRef({ ahead, here })
  const section = useRef<HTMLElement>(null)
  /** A group chosen on the plaza: walk to it once the visitor has reached this hall. */
  const pending = useRef<string | null>(null)
  const waited = useRef(0)
  const areas = useRef<HTMLDivElement>(null)

  useFrame((dt) => {
    const inside = walk.t > 2.3 && walk.t < 4.6
    if (inside !== last.current.here) {
      setHere((last.current.here = inside))
      if (!inside && walk.t > 4) { setPicked(null); setSkill(null) }
    }
    const next = groupAhead()
    if (next !== last.current.ahead) {
      if (last.current.ahead === picked) setPicked(null) // walked on past the chosen group
      setAhead((last.current.ahead = next))
    }
    waited.current = pending.current && walk.t > 2.98 && walk.velocity === 0 ? waited.current + dt : 0
    if (waited.current > 0.25) {
      if (walk.t < 4.02) walkToGroup(section.current!, pending.current!)
      pending.current = null
    }
  })

  useEffect(() => bus.on('pick-group', (id) => { setPicked((pending.current = id as string)); setSkill(null) }), [])

  const groupId = (skill && groupOf(skill)) ?? picked ?? ahead
  const group = skillGroups.find((g) => g.id === groupId)!
  const focus = hovered ?? skill
  useEffect(() => {
    bus.emit('skill-focus', !here ? null : focus ? `skill:${focus}` : groupId)
  }, [here, focus, groupId])

  // On a phone the areas are one long row: bring the current one into view.
  useEffect(() => {
    const row = areas.current!, tag = row.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (tag && row.scrollWidth > row.clientWidth) row.scrollTo({ left: tag.offsetLeft - (row.clientWidth - tag.offsetWidth) / 2, behavior: walk.reduced ? 'auto' : 'smooth' })
  }, [groupId])

  const pickGroup = (id: string) => {
    setSkill(null)
    const again = picked === id && !skill
    setPicked(again ? null : id)
    if (!again) walkToGroup(section.current!, id)
  }
  const pickSkill = (label: string) => setSkill(skill === label ? null : label)
  const used = skill ? workUsing(skill) : []

  return (
    <section className="skills" id="skills" ref={section} aria-labelledby="skills-title">
      <i className="skills__span" data-stop="skills-in" data-stop-align="start" />
      <i className="skills__span" data-stop="skills-out" data-stop-align="end" />
      {!compact && <Labels selected={skill} dimOthers={picked} onPick={pickSkill} onHover={setHovered} />}
      <div className="skills__stage">
        <div className="skills__cards" data-picked={skill ? true : undefined}>
          <Card side="left" className="skills__head">
            <h2 id="skills-title" className="title title--md"><Lines of={['What I', 'build with.']} /></h2>
            <div className="skills__groups" role="group" ref={areas} aria-label="Skill areas">
              {skillGroups.map((g) => (
                <button key={g.id} className="tag" aria-pressed={g.id === groupId} onClick={() => pickGroup(g.id)}>{g.title}</button>
              ))}
            </div>
          </Card>
          <Card side="right" className="skills__panel">
            <p className="sr">{group.title}: {group.skills.join(', ')}.</p>
            <div className="skills__chips" role="group" aria-label={`Skills: ${group.title}`}>
              {group.skills.map((s) => <button key={s} className="chip" aria-pressed={s === skill} onClick={() => pickSkill(s)}>{s}</button>)}
            </div>
            <div aria-live="polite">
              {skill ? (
                <div className="skills__text" key={skill}>
                  <p className="mono">{group.title}</p>
                  <h3 className="title title--lg">{skill}</h3>
                  {used.length ? (
                    <ul className="skills__used">
                      {used.map((w) => (
                        <li key={w.slug}><button onClick={() => openRoute('work', w.slug)}><strong>{w.title[0]}</strong><span>{w.title[1]}</span><ArrowOut /></button></li>
                      ))}
                    </ul>
                  ) : <p className="skills__blurb">In my toolkit, but not in a project shown here.</p>}
                  <button className="skills__back" onClick={() => setSkill(null)}>Back to {group.title}</button>
                </div>
              ) : (
                <div className="skills__text" key={group.id}>
                  <p className="mono">{group.skills.length} skills</p>
                  <h3 className="title title--lg">{group.title}</h3>
                  <p className="skills__blurb">{group.blurb}</p>
                  <p className="skills__hint">Keep walking to meet the next group. Choose a skill to see which projects use it.</p>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </section>
  )
}

type LabelProps = { selected: string | null; dimOthers: string | null; onPick: (label: string) => void; onHover: (label: string | null) => void }

/** One button per skill, pinned each frame to its node in the 3D scene. */
function Labels({ selected, dimOthers, onPick, onHover }: LabelProps) {
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  const shown = useRef(new Set<string>())

  useFrame(() => {
    for (const { label, group } of allSkills) {
      const el = buttons.current.get(label)
      if (!el) continue
      const p = skillScreen.get(label)
      if (!p || p.opacity < 0.05) {
        if (shown.current.delete(label)) el.style.visibility = 'hidden'
        continue
      }
      if (!shown.current.has(label)) {
        shown.current.add(label)
        el.style.visibility = 'visible'
      }
      const dim = dimOthers && dimOthers !== group ? 0.3 : 1
      el.style.opacity = (p.opacity * dim).toFixed(2)
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) scale(${p.scale.toFixed(3)}) translate(1rem, -50%)`
    }
  })

  return (
    <div className="labels" role="group" aria-label="Skills in view">
      {allSkills.map(({ label }) => (
        <button
          key={label} className="label" aria-pressed={selected === label}
          ref={(el) => { if (el) buttons.current.set(label, el); else buttons.current.delete(label) }}
          onClick={() => onPick(label)}
          onPointerEnter={() => onHover(label)} onPointerLeave={() => onHover(null)}
          onFocus={() => onHover(label)} onBlur={() => onHover(null)}
        >{label}</button>
      ))}
    </div>
  )
}
