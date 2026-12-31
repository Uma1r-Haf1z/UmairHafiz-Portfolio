import { BLUE, MONO, SANS, dot, setText, strokePath, type Ctx } from './sheet'

/** Blueprint drawings for the note posters, on this field, keyed by note slug. */
export const ART_W = 438
export const ART_H = 330

const LINE = '#8d9bd0'
const FAINT = 'rgba(141,155,208,.38)'

const box = (c: Ctx, x: number, y: number, w: number, h: number, r = 8) => {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
}

/** A score dial with the pause zone marked. */
function gauge(c: Ctx) {
  const cx = 219, cy = 236, r = 178
  const angle = (v: number) => Math.PI * (1 + v)
  const at = (v: number, k: number): [number, number] => [cx + Math.cos(angle(v)) * k, cy + Math.sin(angle(v)) * k]
  c.lineWidth = 3
  c.strokeStyle = LINE
  c.beginPath()
  c.arc(cx, cy, r, Math.PI, 0)
  c.stroke()
  c.lineWidth = 12
  c.strokeStyle = BLUE
  c.beginPath()
  c.arc(cx, cy, r - 20, angle(0.72), 0)
  c.stroke()
  c.lineCap = 'butt'
  for (let i = 0; i <= 20; i++) {
    c.strokeStyle = i % 5 ? FAINT : LINE
    c.lineWidth = i % 5 ? 2 : 3
    strokePath(c, [at(i / 20, r - 34), at(i / 20, r - (i % 5 ? 46 : 58))])
  }
  c.lineCap = 'round'
  c.strokeStyle = '#eceaf2'
  c.lineWidth = 4
  strokePath(c, [at(0.72, -26), at(0.72, r - 4)])
  dot(c, cx, cy, 10, '#eceaf2')
  setText(c, { size: 20, family: MONO, color: LINE, align: 'center' })
  c.fillText('0', cx - r, cy + 32)
  c.fillText('1', cx + r, cy + 32)
  setText(c, { size: 50, weight: 600, family: SANS, color: '#f4f2ec', align: 'center', tracking: -0.03 })
  c.fillText('0.72', cx, cy + 74)
}

/** Boxes in the order they will be used, the nearest date lifted out first. */
function batches(c: Ctx) {
  const w = 96, h = 104, gap = 18, y = 160
  ;['1 day', '2 days', '4 days', '7 days'].forEach((label, i) => {
    const x = i * (w + gap), top = i ? y : y - 74
    if (!i) {
      c.strokeStyle = FAINT
      c.lineWidth = 2
      c.setLineDash([5, 7])
      box(c, x, y, w, h)
      c.stroke()
      c.setLineDash([])
    }
    c.strokeStyle = i ? LINE : BLUE
    c.lineWidth = i ? 2.5 : 4
    box(c, x, top, w, h)
    c.fillStyle = i ? 'rgba(141,155,208,.06)' : 'rgba(79,123,255,.24)'
    c.fill()
    c.stroke()
    strokePath(c, [[x, top + 30], [x + w, top + 30]])
    strokePath(c, [[x + w / 2 - 12, top], [x + w / 2 - 12, top + 30]])
    strokePath(c, [[x + w / 2 + 12, top], [x + w / 2 + 12, top + 30]])
    setText(c, { size: 20, family: MONO, color: i ? '#b9c2e2' : '#ffffff', align: 'center' })
    c.fillText(label, x + w / 2, top + 74)
  })
  c.strokeStyle = BLUE
  c.lineWidth = 4
  strokePath(c, [[48, 66], [48, 22]])
  strokePath(c, [[34, 38], [48, 22], [62, 38]])
  c.strokeStyle = FAINT
  c.lineWidth = 2
  strokePath(c, [[0, 292], [438, 292]])
  for (let i = 0; i <= 8; i++) strokePath(c, [[i * 54.75, 292], [i * 54.75, i % 2 ? 300 : 306]])
}

/** A table whose missing column is drawn dashed and marked as an estimate. */
function table(c: Ctx) {
  const x = 8, y = 26, col = 84.4, row = 42, cols = 5, rows = 6, gone = 3
  c.lineWidth = 2.5
  c.fillStyle = 'rgba(141,155,208,.12)'
  c.fillRect(x, y, col * gone, row)
  c.fillRect(x + col * (gone + 1), y, col, row)
  c.strokeStyle = LINE
  c.strokeRect(x, y, col * gone, row * rows)
  c.strokeRect(x + col * (gone + 1), y, col, row * rows)
  c.strokeStyle = FAINT
  for (const [from, to] of [[0, gone], [gone + 1, cols]]) {
    for (let r = 1; r < rows; r++) strokePath(c, [[x + from * col, y + r * row], [x + to * col, y + r * row]])
    for (let k = from + 1; k < to; k++) strokePath(c, [[x + k * col, y], [x + k * col, y + rows * row]])
  }
  c.lineWidth = 7
  for (let k = 0; k < cols; k++) for (let r = 0; r < rows; r++) {
    if (k === gone) continue
    c.strokeStyle = r ? FAINT : LINE
    const cx = x + k * col + 18
    strokePath(c, [[cx, y + (r + 0.5) * row], [cx + 24 + ((k * 7 + r * 5) % 4) * 7, y + (r + 0.5) * row]])
  }
  c.strokeStyle = BLUE
  c.lineWidth = 4
  c.setLineDash([9, 9])
  box(c, x + gone * col + 7, y - 14, col - 14, rows * row + 28, 6)
  c.fillStyle = 'rgba(79,123,255,.14)'
  c.fill()
  c.stroke()
  c.setLineDash([])
  setText(c, { size: 26, family: MONO, color: '#a9beff', align: 'center' })
  for (let r = 1; r < rows; r++) c.fillText('?', x + (gone + 0.5) * col, y + (r + 0.5) * row + 9)
  setText(c, { size: 20, family: MONO, color: '#a9beff', align: 'center' })
  c.fillText('estimated', x + (gone + 0.5) * col, y + rows * row + 46)
}

export const posterArt: Record<string, (c: Ctx) => void> = {
  'why-0-72': gauge, 'nearest-date-first': batches, 'honest-imports': table,
}
