import { effects, makeNoise, type EffectName } from './effects'
import { lerp } from './layout'
import { getRoute } from './router'
import { bus, onFrame, walk } from './walk'

/** Silent until the visitor asks for it. Nothing here is a recording. */
export type SoundState = 'off' | 'on' | 'waiting'
type Request = { name: EffectName; pan?: number; distance?: number; level?: number; delay?: number }

const KEY = 'sound'
const FADE = 0.6
const LEVEL = 0.8
/** Shortest time between two plays of the same effect, in seconds. */
const GAP: Partial<Record<EffectName, number>> = { patter: 0.045, step: 0.18, tick: 0.05, squeak: 0.12, giggle: 0.35, chuckle: 0.45, firework: 0.07, thud: 0.05, door: 1.5, whoosh: 0.5 }

const remember = (value: string) => { try { localStorage.setItem(KEY, value) } catch { /* private mode: the choice just isn't kept */ } }
const remembered = () => { try { return localStorage.getItem(KEY) } catch { return null } }

let wanted = remembered() === 'on'
let ctx: AudioContext | null = null
let master: GainNode
let noise: AudioBuffer
let bed: ReturnType<typeof buildBed>
let sleeping = 0
const subs = new Set<() => void>()
const notify = () => subs.forEach((s) => s())
const playing = () => wanted && ctx?.state === 'running'

/** The room itself: a soft low chord, and wind through a filter. */
function buildBed(c: AudioContext, out: AudioNode) {
  const chord = c.createGain(), chordTone = c.createBiquadFilter(), voices: OscillatorNode[] = []
  chord.gain.value = 0
  chordTone.type = 'lowpass'
  chordTone.frequency.value = 420
  chordTone.connect(chord).connect(out)
  for (const [hz, level] of [[65.41, 0.3], [98, 0.2], [130.81, 0.14], [196, 0.09], [246.94, 0.05]]) {
    const g = c.createGain()
    g.gain.value = level
    g.connect(chordTone)
    for (const drift of [-4, 5]) {
      const osc = c.createOscillator()
      osc.type = 'triangle'
      osc.frequency.value = hz * 2 ** (drift / 1200)
      osc.connect(g)
      osc.start()
      voices.push(osc)
    }
  }
  const wind = c.createGain(), windTone = c.createBiquadFilter(), air = c.createBufferSource()
  wind.gain.value = 0
  windTone.type = 'lowpass'
  windTone.Q.value = 1.1
  windTone.frequency.value = 300
  air.buffer = noise
  air.loop = true
  air.connect(windTone).connect(wind).connect(out)
  air.start()
  return { chord, chordTone, voices, wind, windTone }
}

function start() {
  ctx = new AudioContext()
  const limit = ctx.createDynamicsCompressor()
  limit.threshold.value = -16
  limit.ratio.value = 5
  limit.release.value = 0.2
  limit.connect(ctx.destination)
  master = ctx.createGain()
  master.gain.value = 0
  master.connect(limit)
  noise = makeNoise(ctx)
  bed = buildBed(ctx, master)
  ctx.addEventListener('statechange', notify)
}

function fadeTo(level: number) {
  const now = ctx!.currentTime
  master.gain.cancelScheduledValues(now)
  master.gain.setValueAtTime(master.gain.value, now)
  master.gain.linearRampToValueAtTime(level, now + FADE)
}
/** Call from a click or key press: browsers refuse to start audio at any other time. */
function turnOn(chime: boolean) {
  wanted = true
  clearTimeout(sleeping)
  if (!ctx) start()
  void ctx!.resume().then(() => {
    if (!wanted) return
    fadeTo(LEVEL)
    if (chime) play({ name: 'chime', delay: 0.15 })
    notify()
  })
  notify()
}
function turnOff() {
  wanted = false
  if (ctx) {
    fadeTo(0)
    sleeping = window.setTimeout(() => ctx!.suspend(), FADE * 1000 + 100)
  }
  notify()
}

const last = new Map<EffectName, number>()
function play({ name, pan = 0, distance = 0, level = 1, delay = 0 }: Request) {
  if (!playing() || !(name in effects)) return
  const t = ctx!.currentTime + delay
  if (Math.abs(t - (last.get(name) ?? -9)) < (GAP[name] ?? 0.03)) return
  last.set(name, t)
  const volume = ctx!.createGain(), place = ctx!.createStereoPanner()
  volume.gain.value = level / (1 + Math.max(0, distance) / 8)
  place.pan.value = Math.min(1, Math.max(-1, pan)) * 0.85
  volume.connect(place).connect(master)
  const length = effects[name]({ ctx: ctx!, out: volume, noise, t })
  setTimeout(() => place.disconnect(), (delay + length + 0.5) * 1000)
}
bus.on('sound', (request) => play(request as Request))

// ---- the visitor's own footsteps, and the air around them ----
let since = 0, walked = 0, foot = 1
onFrame((dt) => {
  if (!playing()) return
  const { storm, dusk, night } = walk
  const speed = getRoute() ? 0 : walk.speed // the walk stands still behind an overlay
  if (speed > 0.35 && speed < 13) {
    walked += speed * dt
    if (walked > lerp(0.75, 1.4, speed / 13)) {
      walked = 0
      foot = -foot
      play({ name: 'step', pan: foot * 0.22, level: lerp(0.3, 0.6, Math.min(1, speed / 6)) })
    }
  }
  if ((since += dt) < 0.12) return
  since = 0
  const now = ctx!.currentTime, rush = Math.min(1, speed / 20)
  bed.chord.gain.setTargetAtTime(0.34 - storm * 0.2, now, 1.2)
  bed.chordTone.frequency.setTargetAtTime(480 + dusk * 260 - night * 210, now, 1.2)
  for (const v of bed.voices) v.detune.setTargetAtTime(night * -300, now, 2.5)
  bed.wind.gain.setTargetAtTime(0.012 + storm * 0.05 + rush * 0.075, now, 0.35)
  bed.windTone.frequency.setTargetAtTime(240 + storm * 320 + rush * 1900 - night * 90, now, 0.3)
})

// ---- small ticks under the pointer ----
document.addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return
  const target = (e.target as Element).closest('.pill, .label, .tag, .chip, .round, .rows button, .nav__bar a')
  if (target && !target.contains(e.relatedTarget as Node | null)) play({ name: 'tick', level: 0.5 })
}, { passive: true })
addEventListener('click', (e) => {
  if ((e.target as Element).closest?.('a, button')) play({ name: 'tick' })
})

document.addEventListener('visibilitychange', () => {
  if (!wanted || !ctx) return
  if (document.hidden) void ctx.suspend()
  else void ctx.resume()
})
/** Someone who left sound on gets it back with their first click or key press. Controls marked data-sound decide for themselves. */
const wake = (e: Event) => {
  if (!wanted || document.hidden || ctx?.state === 'running') return
  if ((e.target as Element).closest?.('[data-sound]') || (e instanceof KeyboardEvent && e.key === 'Escape')) return
  turnOn(false)
}
addEventListener('pointerup', wake)
addEventListener('keydown', wake)

export const sound = {
  state: (): SoundState => (!wanted ? 'off' : ctx?.state === 'running' ? 'on' : 'waiting'),
  toggle() {
    if (sound.state() === 'on') sound.set(false)
    else sound.set(true)
  },
  set(on: boolean) {
    remember(on ? 'on' : 'off')
    if (on) turnOn(true)
    else turnOff()
  },
  subscribe: (cb: () => void) => (subs.add(cb), () => void subs.delete(cb)),
}
