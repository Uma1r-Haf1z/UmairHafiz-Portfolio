import * as THREE from 'three'
import { NAME, STOPS, TALL_STOPS, contactZ, damp, dayAt, lerp, smoothstep, type StopId, type Vec3 } from '../lib/layout'
import { bus, onFrame, walk } from '../lib/walk'
import { getRoute } from '../lib/router'
import { createPace } from './pace'
import { createPost } from './post'
import { prepare } from './prepare'
import type { CreateModule, Frame, Pick, Quality, SceneModule } from './types'

const loaders: Record<string, () => Promise<{ default: CreateModule }>> = {
  environment: () => import('./environment'),
  characters: () => import('./characters'),
  exhibits: () => import('./exhibits'),
}

/** `?only=environment,exhibits` loads just those modules, for working on one in isolation. */
const wanted = () => {
  const only = new URLSearchParams(location.search).get('only')
  return only ? only.split(',').filter((k) => k in loaders) : Object.keys(loaders)
}

function pickQuality(): Quality {
  const small = Math.min(innerWidth, innerHeight) < 600
  const weak = (navigator.hardwareConcurrency || 4) <= 4
  const low = small || weak
  return { tier: low ? 'low' : 'high', mirror: true, shadows: !low, dpr: Math.min(devicePixelRatio || 1, 1.75) }
}

/** Half-width of the full name including the doorway, used to fit the opening shot. */
const NAME_HALF_WIDTH = 34
/** How tightly the camera follows the scroll position, per second. */
const FOLLOW = 7.7
const GLOW = { day: 0.5, night: 0.85 } as const

export async function startWorld(canvas: HTMLCanvasElement) {
  const quality = pickQuality()
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: 'high-performance' })
  // Reading shader logs back stalls the graphics chip on first use of each material.
  renderer.debug.checkShaderErrors = import.meta.env.DEV
  renderer.toneMapping = THREE.NoToneMapping // done once, in post.ts
  renderer.shadowMap.enabled = quality.shadows
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 700)
  scene.add(camera)

  const post = createPost(renderer)
  const pace = createPace(renderer, 0.66)

  const picks: Pick[] = []
  let rubbable = false
  const ctx = {
    scene, camera, renderer, quality,
    addPick(pick: Pick) {
      picks.push(pick)
      if (pick.onRub) rubbable = true
      return () => void picks.splice(picks.indexOf(pick), 1)
    },
  }

  const positions = STOPS.map((s) => new THREE.Vector3(...s.pos))
  const targets = STOPS.map((s) => new THREE.Vector3(...s.look))
  const posCurve = new THREE.CatmullRomCurve3(positions, false, 'centripetal')
  const corner = new THREE.Vector3()
  const lookCurve = new THREE.CatmullRomCurve3(targets, false, 'centripetal')

  let narrow = 0
  const modules: SceneModule[] = []

  /** The canvas in CSS pixels. On a phone it is taller than the window while the address bar shows. */
  let w = 0, h = 0
  function resize() {
    const width = Math.max(1, innerWidth), height = Math.max(1, canvas.clientHeight || innerHeight)
    if (width === w && height === h) return // only the address bar moved
    w = width
    h = height
    renderer.setPixelRatio(quality.dpr)
    renderer.setSize(w, h, false)
    post.setSize(canvas.width, canvas.height)
    pace.reset()
    const aspect = w / h
    narrow = 1 - smoothstep(0.6, 1.15, aspect)
    camera.aspect = aspect
    camera.fov = lerp(64, 46, smoothstep(0.6, 1.5, aspect))
    camera.updateProjectionMatrix()
    STOPS.forEach(({ id, pos, look }: { id: StopId; pos: Vec3; look: Vec3 }, i) => {
      const tall = TALL_STOPS[id]
      if (!tall) return
      positions[i].set(...pos).lerp(corner.set(...tall.pos), narrow)
      targets[i].set(...look).lerp(corner.set(...tall.look), narrow)
    })
    // Step back until the whole name fits, and place the horizon low so the sky has room.
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const dist = THREE.MathUtils.clamp((NAME_HALF_WIDTH * 1.1) / (tan * aspect), 36, 150)
    const horizon = lerp(0.72, 0.6, narrow)
    const pitch = Math.atan((2 * horizon - 1) * tan)
    positions[0].set(0, 2.1, NAME.frontZ + dist)
    targets[0].set(0, 2.1 + Math.tan(pitch) * dist, NAME.frontZ)
    walk.startZ = positions[0].z
    positions[positions.length - 1].z = contactZ(narrow)
    for (const m of modules) m.resize?.(w, h)
  }

  // Sized before anything is drawn: later on it would have to wait for the graphics card to catch up.
  resize()
  // Downloads overlap; building runs one module after another.
  const incoming = new Map(wanted().map((key) => [key, loaders[key]()]))
  for (const arriving of incoming.values()) arriving.catch(() => undefined) // reported below
  await document.fonts.load('800 80px "Sora Variable"', 'UMAIRHAFIZ')
  await document.fonts.load('400 20px "DM Mono"', 'abc')
  for (const [key, arriving] of incoming) {
    try {
      modules.push(await (await arriving).default(ctx))
    } catch (err) {
      console.error(`[scene] "${key}" failed to start`, err)
    }
  }
  for (const m of modules) m.resize?.(w, h)

  // ---- pointer picking ----
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  let hover = ''
  let overUi = true
  const isUi = (t: EventTarget | null) => t instanceof Element && !!t.closest('a, button, .card, .nav, .tabs, .overlay, .bubble')
  const labelOf = (p: Pick | null) => (!p ? '' : typeof p.label === 'string' ? p.label : p.label())
  let lastX = 0, lastY = 0, rubbed = 0
  addEventListener('pointermove', (e) => {
    const distance = Math.hypot(e.clientX - lastX, e.clientY - lastY)
    lastX = e.clientX
    lastY = e.clientY
    const ui = isUi(e.target)
    overUi = ui || e.pointerType === 'touch'
    if (!ui && rubbable && distance < 400) rubbed += distance
  }, { passive: true })
  document.addEventListener('pointerleave', () => { overUi = true })
  const pickAt = (x: number, y: number) => {
    ndc.set(x, y)
    ray.setFromCamera(ndc, camera)
    ray.far = 26
    let best: Pick | null = null, bestDistance = Infinity
    for (const p of picks) {
      if (!p.object.visible || !labelOf(p)) continue
      const hit = ray.intersectObject(p.object, true)[0]
      if (hit && hit.distance < bestDistance) { best = p; bestDistance = hit.distance }
    }
    return best
  }
  addEventListener('click', (e) => {
    if (isUi(e.target) || getRoute()) return
    pickAt((e.clientX / w) * 2 - 1, 1 - (e.clientY / h) * 2)?.onClick()
  })

  // ---- frame ----
  const look = new THREE.Vector3(), pos = new THREE.Vector3(), before = new THREE.Vector3()
  let entered = false, intro = 0, px = 0, py = 0, t = walk.t, drift = 0, tick = 0
  bus.on('enter', () => { entered = true })

  const frame: Frame = { dt: 0, time: 0, camera, storm: 1, dusk: 0, night: 0, narrow, entered, reduced: walk.reduced }

  /** Moves the camera and everything in the scene to this moment. */
  function pose(dt: number, time: number) {
    if (walk.reduced) t = walk.t
    else {
      // Critically damped spring: gathers speed and settles without overshoot.
      const decay = Math.exp(-FOLLOW * dt), gap = t - walk.t, push = (drift + FOLLOW * gap) * dt
      t = walk.t + (gap + push) * decay
      drift = (drift - FOLLOW * push) * decay
    }
    const u = THREE.MathUtils.clamp(t / (STOPS.length - 1), 0, 1)
    posCurve.getPoint(u, pos)
    lookCurve.getPoint(u, look)
    if (walk.reduced) intro = 1
    else {
      if (entered) intro = Math.min(1, intro + dt / 2.8)
      px += (walk.px - px) * damp(3, dt)
      py += (walk.py - py) * damp(3, dt)
      const back = (1 - (1 - (1 - intro) ** 3)) * (1 - smoothstep(0, 0.6, t))
      pos.z += back * 16
      pos.y += back * 2.4
    }
    camera.position.copy(pos)
    camera.lookAt(look)
    // The pointer turns the visitor's head rather than moving their feet.
    camera.rotateY(-px * 0.075)
    camera.rotateX(py * 0.04)
    camera.updateMatrixWorld()

    const day = dayAt(camera.position.z)
    const moved = camera.position.distanceTo(before)
    before.copy(camera.position)
    if (dt > 0) walk.speed = moved / dt
    Object.assign(walk, day, { z: camera.position.z })
    Object.assign(frame, day, { dt, time, narrow, entered })
    for (const m of modules) m.update(frame)

    if (++tick % 4 === 0) {
      const under = overUi ? null : pickAt(walk.px, walk.py), next = labelOf(under)
      if (rubbed) under?.onRub?.(Math.min(0.25, rubbed / 300))
      rubbed = 0
      if (next !== hover) { hover = next; bus.emit('cursor', next ? { label: next } : null) }
    }
  }

  function draw(time: number) {
    pace.measure(() => {
      for (const m of modules) m.prepass?.(frame)
      post.render(scene, camera, pace.scale, lerp(GLOW.day, GLOW.night, frame.night), time)
    })
  }

  // Everything is prepared before the preloader opens, so the first walk through does not hitch.
  pose(0.016, 0)
  await prepare(renderer, scene, camera, post.input).catch((err) => console.error('[scene] could not prepare everything ahead', err))
  draw(0)
  bus.emit('loaded')

  // Resizing clears the canvas, so it happens just before drawing, never between frames.
  let stale = false
  canvas.addEventListener('webglcontextrestored', () => pace.renew())
  addEventListener('resize', () => { stale = true })
  onFrame((dt, time) => {
    if (stale) {
      stale = false
      resize()
    }
    if (getRoute() && entered) return // hidden behind an overlay
    if (renderer.getContext().isContextLost()) return
    pose(dt, time)
    draw(time)
    pace.adjust(dt, !entered)
  }, 10)
  if (import.meta.env.DEV) Object.assign(window, { __world: { scene, camera, renderer, modules, post, pace, composer: { render: () => post.render(scene, camera, pace.scale, GLOW.day, 0) } } })
}
