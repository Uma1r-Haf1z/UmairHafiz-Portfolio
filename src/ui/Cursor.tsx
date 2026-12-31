import { useEffect, useRef } from 'react'
import { damp } from '../lib/layout'
import { bus, walk } from '../lib/walk'
import { useFrame, useMedia } from './hooks'

export function Cursor() {
  return useMedia('(hover: hover) and (pointer: fine)') ? <FineCursor /> : null
}

/** A dot that trails the pointer, a ring over links, and a labelled disc over things that open. */
function FineCursor() {
  const el = useRef<HTMLDivElement>(null)
  /** Separate from the dot, which inverts what is under it. */
  const disc = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const at = useRef({ x: 0, y: 0, tx: 0, ty: 0, seen: false })

  useEffect(() => {
    const root = document.documentElement
    let sceneLabel = '', uiLabel = '', overLink = false, overUi = false
    const show = () => {
      const text = uiLabel || (overUi ? '' : sceneLabel)
      if (text) label.current!.textContent = text
      el.current!.dataset.mode = disc.current!.dataset.mode = text ? 'disc' : overLink ? 'ring' : 'dot'
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const p = at.current
      p.tx = e.clientX
      p.ty = e.clientY
      if (!p.seen) {
        Object.assign(p, { x: p.tx, y: p.ty, seen: true })
        root.classList.add('has-cursor')
      }
    }
    const over = (e: PointerEvent) => {
      const t = e.target as Element
      if (t.closest('.wipe')) return // the panels pass over; what they reveal decides
      uiLabel = t.closest<HTMLElement>('[data-cursor]')?.dataset.cursor ?? ''
      overLink = !!t.closest('a, button')
      overUi = !!t.closest('a, button, .card, .overlay, .menu, .bubble')
      show()
    }
    const leave = () => { at.current.seen = false; root.classList.remove('has-cursor') }
    const press = (e: PointerEvent) => [el, disc].forEach((c) => c.current!.classList.toggle('is-down', e.type === 'pointerdown'))
    addEventListener('pointermove', move, { passive: true })
    document.addEventListener('pointerover', over, { passive: true })
    root.addEventListener('pointerleave', leave)
    addEventListener('pointerdown', press)
    addEventListener('pointerup', press)
    const off = bus.on('cursor', (p) => { sceneLabel = (p as { label: string } | null)?.label ?? ''; show() })
    return () => {
      leave()
      off()
      removeEventListener('pointermove', move)
      document.removeEventListener('pointerover', over)
      root.removeEventListener('pointerleave', leave)
      removeEventListener('pointerdown', press)
      removeEventListener('pointerup', press)
    }
  }, [])

  useFrame((dt) => {
    const p = at.current
    if (!p.seen) return
    const k = walk.reduced ? 1 : damp(22, dt)
    p.x += (p.tx - p.x) * k
    p.y += (p.ty - p.y) * k
    el.current!.style.transform = disc.current!.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`
  })

  return (
    <>
      <div className="cursor cursor--dot" ref={el} data-mode="dot" aria-hidden="true"><i className="cursor__dot" /><i className="cursor__ring" /></div>
      <div className="cursor" ref={disc} data-mode="dot" aria-hidden="true"><span className="cursor__disc" ref={label} /></div>
    </>
  )
}
