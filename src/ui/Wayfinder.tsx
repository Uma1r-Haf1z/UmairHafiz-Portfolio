import { useEffect, useRef } from 'react'
import { ROOMS, STOPS } from '../lib/layout'
import { walk } from '../lib/walk'
import { useFrame, useMedia } from './hooks'

const END_Z = STOPS[STOPS.length - 1].pos[2]
const metres = (n: number) => String(Math.max(0, Math.round(n))).padStart(3, '0')

export function Wayfinder() {
  return useMedia('(min-width: 1100px)') ? <Rail /> : null
}

function Rail() {
  const root = useRef<HTMLElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const room = useRef<HTMLElement>(null)
  const distance = useRef<HTMLSpanElement>(null)
  const shown = useRef('')
  const height = useRef(0)

  useEffect(() => {
    const size = new ResizeObserver(([e]) => { height.current = e.contentRect.height })
    size.observe(root.current!)
    return () => size.disconnect()
  }, [])

  useFrame(() => {
    const total = walk.startZ - END_Z
    const p = Math.min(1, Math.max(0, (walk.startZ - walk.z) / total))
    rail.current!.style.transform = `translateY(${(p * height.current).toFixed(1)}px)`
    const text = `${metres(p * total)} / ${metres(total)} m`
    if (text === shown.current) return
    shown.current = text
    distance.current!.textContent = text
    room.current!.textContent = ROOMS[ROOMS.filter((r) => walk.z <= r.from).length - 1].name
    root.current!.dataset.half = p > 0.5 ? 'second' : 'first'
  })

  return (
    <aside className="wayfinder" ref={root} aria-hidden="true">
      <div className="wayfinder__at" ref={rail}>
        <i />
        <p className="mono"><b ref={room}>{ROOMS[0].name}</b><span ref={distance} /></p>
      </div>
    </aside>
  )
}
