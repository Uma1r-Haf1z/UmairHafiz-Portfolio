import { useRef, useState, type RefObject } from 'react'
import { site } from '../content/site'
import { mascotScreen, walk } from '../lib/walk'
import { useCopy, useFrame, useMedia } from './hooks'

const EDGE = 26
const RAIL = 64 // keep clear of the wayfinder
const hits = (a: DOMRect, x: number, y: number, w: number, h: number) =>
  x < a.right + EDGE && x + w > a.left - EDGE && y < a.bottom + EDGE && y + h > a.top - EDGE

/**
 * What the mascot says at the end. Follows it on wide screens as long as there is room
 * beside the text in `avoid`; otherwise it sits in the page, below the links.
 */
export function Bubble({ avoid }: { avoid: RefObject<HTMLDivElement | null> }) {
  const roomy = useMedia('(min-width: 1100px) and (min-height: 600px)')
  const [shown, setShown] = useState(false)
  const [fits, setFits] = useState(true)
  const el = useRef<HTMLDivElement>(null)
  const last = useRef({ shown: false, fits: true })
  const [copied, copy] = useCopy(site.email)

  const settle = (fitsNow: boolean, shownNow: boolean) => {
    if (fitsNow !== last.current.fits) setFits((last.current.fits = fitsNow))
    if (shownNow !== last.current.shown) setShown((last.current.shown = shownNow))
  }

  useFrame(() => {
    const arrived = walk.t > 12.6
    // Nobody transforms without the scene or its motion, so there the bubble comes with the page.
    const alone = walk.reduced || document.documentElement.classList.contains('no-webgl')
    const speaks = arrived && (alone || mascotScreen.finale)
    if (!roomy || alone) return settle(false, speaks)
    if (!mascotScreen.finale) return settle(last.current.fits, false)

    const { offsetWidth: w, offsetHeight: h } = el.current!
    const y = Math.min(Math.max(mascotScreen.y - h - 22, 84), innerHeight - h - 90)
    const max = innerWidth - w - RAIL
    let x = Math.min(max, Math.max(EDGE, mascotScreen.x - w / 2))
    for (const block of avoid.current!.querySelectorAll('h2, .contact__body, .contact__email a, .contact__email button')) {
      const box = block.getBoundingClientRect()
      if (hits(box, x, y, w, h)) x = Math.max(x, box.right + EDGE)
    }
    const style = el.current!.style
    style.setProperty('--x', `${Math.min(x, max).toFixed(1)}px`)
    style.setProperty('--y', `${y.toFixed(1)}px`)
    style.setProperty('--tail', `${Math.min(w - 28, Math.max(28, mascotScreen.x - x)).toFixed(1)}px`)
    settle(x <= max, speaks)
  })

  const mail = `mailto:${site.email}?subject=${encodeURIComponent(site.finale.subject)}`
  return (
    <div className="bubble" ref={el} data-shown={shown || undefined} data-floating={(roomy && fits) || undefined} inert={!shown}>
      <p>{site.finale.text}</p>
      <div>
        <button className="tag tag--link" onClick={copy}>{copied ? 'Copied' : site.finale.copy}</button>
        <a className="pill pill--ink" href={mail}>{site.finale.action}</a>
      </div>
    </div>
  )
}
