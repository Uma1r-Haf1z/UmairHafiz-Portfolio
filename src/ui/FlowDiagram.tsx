import type { Flow, FlowNode } from '../content/work'
import { walk } from '../lib/walk'
import { useMedia } from './hooks'

const NODE = { w: 172, h: 44, tall: 62 }
type Point = [number, number]

/** Breaks a long label into two lines at the space nearest its middle. */
function split(label: string) {
  if (label.length <= 16) return [label]
  const spaces = [...label.matchAll(/ /g)].map((m) => m.index)
  const cut = spaces.sort((a, b) => Math.abs(a - label.length / 2) - Math.abs(b - label.length / 2))[0]
  return cut === undefined ? [label] : [label.slice(0, cut), label.slice(cut + 1)]
}

/** A polyline with rounded corners. */
function rounded(points: Point[], radius: number) {
  let d = `M${points[0]}`
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]]
    const toward = (p: Point): Point => {
      const length = Math.hypot(p[0] - b[0], p[1] - b[1])
      const k = Math.min(radius, length / 2) / length
      return [b[0] + (p[0] - b[0]) * k, b[1] + (p[1] - b[1]) * k]
    }
    d += `L${toward(a)}Q${b} ${toward(c)}`
  }
  return `${d}L${points[points.length - 1]}`
}

/** Runs left to right on wide screens and top to bottom on phones. */
export function FlowDiagram({ flow, title }: { flow: Flow; title: string }) {
  const upright = useMedia('(max-width: 760px)')
  const pitch = upright ? 96 : 201
  const rowPitch = upright ? 192 : 104
  const cols = Math.max(...flow.nodes.map((n) => n.col)) + 1
  const rows = Math.max(...flow.nodes.map((n) => n.row)) + 1
  const lines = new Map(flow.nodes.map((n) => [n.id, split(n.label)]))
  const height = (n: FlowNode) => (lines.get(n.id)!.length > 1 ? NODE.tall : NODE.h)

  // "along" is the direction of the flow, "across" is perpendicular to it.
  const margin = 6
  const firstAlong = (upright ? NODE.tall : NODE.w) / 2 + margin
  const firstAcross = (upright ? NODE.w : NODE.tall) / 2 + margin
  const along = (n: FlowNode) => firstAlong + n.col * pitch
  const across = (n: FlowNode) => firstAcross + n.row * rowPitch
  const place = (a: number, c: number): Point => (upright ? [c, a] : [a, c])
  const [width, tall] = place(firstAlong * 2 + (cols - 1) * pitch, firstAcross * 2 + (rows - 1) * rowPitch)

  const path = ([from, to]: [string, string]) => {
    const a = flow.nodes.find((n) => n.id === from)!, b = flow.nodes.find((n) => n.id === to)!
    const halfAlong = (n: FlowNode) => (upright ? height(n) : NODE.w) / 2
    const halfAcross = (n: FlowNode) => (upright ? NODE.w : height(n)) / 2
    if (a.col === b.col) {
      const s = Math.sign(b.row - a.row)
      return rounded([place(along(a), across(a) + s * halfAcross(a)), place(along(b), across(b) - s * halfAcross(b))], 0)
    }
    const start = place(along(a) + halfAlong(a), across(a)), end = place(along(b) - halfAlong(b), across(b))
    if (a.row === b.row) return rounded([start, end], 0)
    const bend = along(b) - pitch / 2
    return rounded([start, place(bend, across(a)), place(bend, across(b)), end], 14)
  }

  return (
    <figure className="flow">
      <svg viewBox={`0 0 ${width} ${tall}`} style={{ maxWidth: width * 1.05 }} role="img" aria-label={`${title}: ${flow.nodes.map((n) => n.label).join(', ')}`}>
        {flow.links.map((l) => <path key={l.join()} className="flow__link" d={path(l)} />)}
        {!walk.reduced && flow.links.map((l, i) => (
          <circle key={l.join()} className="flow__pulse" r="4">
            <animateMotion path={path(l)} dur="1.9s" begin={`${-i * 0.55}s`} repeatCount="indefinite" calcMode="spline" keyTimes="0;1" keySplines=".5 0 .5 1" />
          </circle>
        ))}
        {flow.nodes.map((n) => {
          const [cx, cy] = place(along(n), across(n))
          const h = height(n), text = lines.get(n.id)!
          return (
            <g key={n.id} className="flow__node">
              <rect x={cx - NODE.w / 2} y={cy - h / 2} width={NODE.w} height={h} rx="20" />
              {text.map((t, i) => <text key={t} x={cx} y={cy + 4.5 + (i - (text.length - 1) / 2) * 17}>{t}</text>)}
            </g>
          )
        })}
      </svg>
      <figcaption className="mono">{flow.note}</figcaption>
    </figure>
  )
}
