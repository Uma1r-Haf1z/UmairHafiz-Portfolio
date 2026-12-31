import { bus } from '../lib/walk'

/** Real loading progress, 0..1, read by the preloader. */
export const load = { progress: 0.05, ready: false }

/** Generous, because a slow computer still gets the full site in the end; a broken one fails at once. */
const TIMEOUT = 25000
const reach = (p: number) => { load.progress = Math.max(load.progress, p) }
const finish = () => { reach(1); load.ready = true }

function hasWebGL() {
  const gl = document.createElement('canvas').getContext('webgl2')
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return !!gl
}

/** Starts the 3D scene. If that is impossible or too slow the page opens without it. */
export async function bootWorld(canvas: HTMLCanvasElement) {
  const root = document.documentElement
  let entered = false
  bus.on('enter', () => { entered = true })
  document.fonts.ready.then(() => reach(0.25))

  const openWithout = (reason: unknown) => {
    console.warn('Opening without the 3D scene:', reason)
    root.classList.add('no-webgl')
    finish()
  }
  if (!hasWebGL()) return openWithout('WebGL 2 is not available')

  const timer = setTimeout(() => openWithout('it took too long to load'), TIMEOUT)
  bus.on('loaded', () => {
    clearTimeout(timer)
    root.classList.remove('no-webgl')
    finish()
    if (entered) bus.emit('enter') // the scene arrived after the page had opened without it
  })
  canvas.addEventListener('webglcontextlost', () => root.classList.add('no-webgl'))
  canvas.addEventListener('webglcontextrestored', () => root.classList.remove('no-webgl'))
  try {
    const { startWorld } = await import('../scene/World')
    reach(0.55)
    await startWorld(canvas)
  } catch (err) {
    clearTimeout(timer)
    openWithout(err)
  }
}
