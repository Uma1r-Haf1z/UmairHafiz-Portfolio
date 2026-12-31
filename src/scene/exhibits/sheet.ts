import * as THREE from 'three'

export const SANS = '"Sora Variable", system-ui, sans-serif'
export const MONO = '"DM Mono", ui-monospace, monospace'
export const BLUE = '#4f7bff'

export type Ctx = CanvasRenderingContext2D

/** A canvas drawn in its own logical units; `density` scales the real pixels. */
export function createSheet(width: number, height: number, density = 1): Ctx {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * density)
  canvas.height = Math.round(height * density)
  const c = canvas.getContext('2d')!
  c.scale(canvas.width / width, canvas.height / height)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  return c
}

/** Uploads straight away so the first frame that shows the texture does not stall. */
export function toTexture(c: Ctx, renderer: THREE.WebGLRenderer) {
  const texture = new THREE.CanvasTexture(c.canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  renderer.initTexture(texture)
  return texture
}

export type TextStyle = {
  size: number; color: string; weight?: number; family?: string
  /** Letter spacing in em. */
  tracking?: number
  align?: CanvasTextAlign
}

export function setText(c: Ctx, { size, color, weight = 400, family = SANS, tracking = 0, align = 'left' }: TextStyle) {
  c.font = `${weight} ${size}px ${family}`
  c.letterSpacing = `${(tracking * size).toFixed(2)}px`
  c.fillStyle = color
  c.textAlign = align
  c.textBaseline = 'alphabetic'
}

function wrap(c: Ctx, text: string, maxWidth: number) {
  const lines: string[] = []
  for (const word of text.split(' ')) {
    const last = lines.length - 1
    const joined = last < 0 ? word : `${lines[last]} ${word}`
    if (last < 0 || c.measureText(joined).width > maxWidth) lines.push(word)
    else lines[last] = joined
  }
  return lines
}

/** Wraps to `maxLines`, shrinking until every line fits, and leaves the font set. */
export function fitText(c: Ctx, text: string, style: TextStyle, maxWidth: number, maxLines: number) {
  for (let size = style.size; ; size -= Math.max(1, style.size * 0.04)) {
    setText(c, { ...style, size })
    const lines = wrap(c, text, maxWidth)
    const fits = lines.length <= maxLines && lines.every((l) => c.measureText(l).width <= maxWidth)
    if (fits || size < style.size * 0.4) return { size, lines }
  }
}

/** Draws wrapped text with its first baseline at `y`; returns the last baseline. */
export function drawText(c: Ctx, text: string, x: number, y: number, style: TextStyle, maxWidth: number, maxLines = 1, leading = 1.1) {
  const { size, lines } = fitText(c, text, style, maxWidth, maxLines)
  lines.forEach((line, i) => c.fillText(line, x, y + i * size * leading))
  return y + (lines.length - 1) * size * leading
}

export function strokePath(c: Ctx, points: readonly (readonly [number, number])[], close = false) {
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  if (close) c.closePath()
  c.stroke()
}

export function dot(c: Ctx, x: number, y: number, r: number, color: string) {
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  c.fillStyle = color
  c.fill()
}

/** Hands the main thread back whenever a run of texture work has used up its slice. */
export function createSlicer(budget = 14) {
  let since = performance.now()
  return async () => {
    if (performance.now() - since < budget) return
    await new Promise((done) => setTimeout(done, 0))
    since = performance.now()
  }
}
