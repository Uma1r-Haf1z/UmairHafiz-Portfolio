import type { Work } from '../../content/work'
import { FACE_W, MARGIN } from './flow'
import { MONO, createSheet, drawText, setText } from './sheet'

/** The fixed part of a project screen: number, category, role and title. The flow diagram is a separate mesh. */
export function drawScreen(work: Work, number: number, w: number, h: number, density: number) {
  const height = Math.round((FACE_W * h) / w)
  const c = createSheet(FACE_W, height, density)
  const bg = c.createLinearGradient(0, 0, FACE_W * 0.4, height)
  bg.addColorStop(0, '#0a1140')
  bg.addColorStop(0.55, '#050a2a')
  bg.addColorStop(1, '#03061c')
  c.fillStyle = bg
  c.fillRect(0, 0, FACE_W, height)

  const inner = FACE_W - MARGIN * 2
  const mono = { size: 19, family: MONO, tracking: 0.01 }
  setText(c, { ...mono, color: '#ebe9e3' })
  c.fillText(String(number).padStart(2, '0'), MARGIN, 74)
  setText(c, { ...mono, color: '#aab2c8' })
  c.fillText(work.category, MARGIN + 52, 74)
  setText(c, { ...mono, color: '#aab2c8', align: 'right' })
  c.fillText(work.role, FACE_W - MARGIN, 74)
  c.fillStyle = 'rgba(140,165,255,.2)'
  c.fillRect(MARGIN, 98, inner, 1.5)

  const title = { size: 70, weight: 600, tracking: -0.035 }
  drawText(c, work.title[0], MARGIN - 3, 180, { ...title, color: '#f4f2ec' }, inner)
  drawText(c, work.title[1], MARGIN - 3, 254, { ...title, color: '#8089a3' }, inner)

  c.strokeStyle = 'rgba(120,150,255,.2)'
  c.lineWidth = 3
  c.strokeRect(1.5, 1.5, FACE_W - 3, height - 3)
  return c
}
