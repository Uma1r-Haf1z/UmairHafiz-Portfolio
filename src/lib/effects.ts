/** Every sound effect on the site, synthesised. Each one plays into `out` at time `t` and returns its length in seconds. */
export type EffectName =
  | 'thud' | 'alert' | 'patter' | 'squeak' | 'giggle' | 'chuckle' | 'charge' | 'transform'
  | 'firework' | 'whoosh' | 'chime' | 'tick' | 'door' | 'step'
type Voice = { ctx: BaseAudioContext; out: AudioNode; noise: AudioBuffer; t: number }

export function makeNoise(ctx: BaseAudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

const between = (a: number, b: number) => a + Math.random() * (b - a)

/** A gain that jumps up over `attack` and dies away over `decay`. */
function envelope({ ctx, out }: Voice, t: number, peak: number, attack: number, decay: number) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(peak, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay)
  g.connect(out)
  return g
}

type Tone = { type?: OscillatorType; at?: number; attack?: number; decay: number; peak: number }
/** One note that glides through `pitches`, evenly spaced over its length. */
function tone(v: Voice, pitches: number[], { type = 'sine', at = 0, attack = 0.006, decay, peak }: Tone) {
  const t = v.t + at, length = attack + decay
  const osc = v.ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(pitches[0], t)
  pitches.slice(1).forEach((hz, i) => osc.frequency.exponentialRampToValueAtTime(hz, t + (length * (i + 1)) / (pitches.length - 1)))
  osc.connect(envelope(v, t, peak, attack, decay))
  osc.start(t)
  osc.stop(t + length + 0.02)
  return osc
}

type Air = { at?: number; attack?: number; decay: number; peak: number; q?: number }
/** Filtered noise whose filter sweeps through `cutoffs`. */
function air(v: Voice, type: BiquadFilterType, cutoffs: number[], { at = 0, attack = 0.004, decay, peak, q = 0.8 }: Air) {
  const t = v.t + at, length = attack + decay
  const source = v.ctx.createBufferSource(), shape = v.ctx.createBiquadFilter()
  source.buffer = v.noise
  source.loop = true
  shape.type = type
  shape.Q.value = q
  shape.frequency.setValueAtTime(cutoffs[0], t)
  cutoffs.slice(1).forEach((hz, i) => shape.frequency.exponentialRampToValueAtTime(hz, t + (length * (i + 1)) / (cutoffs.length - 1)))
  source.connect(shape).connect(envelope(v, t, peak, attack, decay))
  source.start(t, Math.random() * 1.5)
  source.stop(t + length + 0.02)
}

export const effects: Record<EffectName, (v: Voice) => number> = {
  /** Something very heavy lands. */
  thud(v) {
    tone(v, [105, 40, 32], { decay: 1.1, peak: 0.66 })
    tone(v, [62, 44], { type: 'sawtooth', decay: 0.16, peak: 0.12 })
    air(v, 'lowpass', [900, 180], { decay: 0.55, peak: 0.5 })
    air(v, 'bandpass', [2400, 1200], { decay: 0.06, peak: 0.22 })
    return 1.1
  },
  alert(v) {
    tone(v, [660, 700], { type: 'triangle', decay: 0.1, peak: 0.4 })
    tone(v, [990, 1050], { type: 'triangle', at: 0.11, decay: 0.32, peak: 0.42 })
    return 0.44
  },
  patter(v) {
    air(v, 'bandpass', [between(1500, 2100), 900], { attack: 0.002, decay: 0.06, peak: 0.36, q: 1.6 })
    return 0.06
  },
  squeak(v) {
    const hz = between(780, 940)
    tone(v, [hz, hz * 2, hz * 1.25], { attack: 0.03, decay: 0.24, peak: 0.34 })
    return 0.27
  },
  giggle(v) {
    const count = 3 + Math.floor(Math.random() * 3)
    for (let i = 0; i < count; i++) {
      const hz = between(1000, 1250) * (1 - i * 0.05)
      tone(v, [hz, hz * 1.35, hz * 0.9], { at: i * 0.1, attack: 0.012, decay: 0.08, peak: 0.3 })
    }
    return count * 0.1
  },
  chuckle(v) {
    const count = 3 + Math.floor(Math.random() * 3)
    for (let i = 0; i < count; i++) {
      const hz = between(205, 235) * (1 - i * 0.045), at = i * 0.155
      tone(v, [hz * 1.12, hz * 0.82], { type: 'triangle', at, attack: 0.018, decay: 0.12, peak: 0.42 })
      tone(v, [hz * 3.2, hz * 2.5], { at, attack: 0.018, decay: 0.09, peak: 0.1 })
      air(v, 'bandpass', [1300, 800], { at, attack: 0.02, decay: 0.1, peak: 0.16 })
    }
    return count * 0.155
  },
  /** Winds up for just under a second. */
  charge(v) {
    const { ctx, t } = v
    const g = ctx.createGain(), low = ctx.createBiquadFilter(), throb = ctx.createOscillator(), depth = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.85)
    g.gain.linearRampToValueAtTime(0.0001, t + 0.95)
    low.type = 'lowpass'
    low.frequency.setValueAtTime(260, t)
    low.frequency.exponentialRampToValueAtTime(4200, t + 0.9)
    throb.frequency.setValueAtTime(9, t)
    throb.frequency.linearRampToValueAtTime(38, t + 0.9)
    depth.gain.value = 0.12
    throb.connect(depth).connect(g.gain)
    low.connect(g).connect(v.out)
    for (const detune of [-8, 7]) {
      const buzz = ctx.createOscillator()
      buzz.type = 'sawtooth'
      buzz.detune.value = detune
      buzz.frequency.setValueAtTime(92, t)
      buzz.frequency.exponentialRampToValueAtTime(610, t + 0.92)
      buzz.connect(low)
      buzz.start(t)
      buzz.stop(t + 0.96)
    }
    throb.start(t)
    throb.stop(t + 0.96)
    return 0.95
  },
  transform(v) {
    for (const [i, hz] of [523, 784, 1047, 1568].entries()) tone(v, [hz, hz * 1.01], { decay: 1.3 - i * 0.15, peak: 0.15 - i * 0.02 })
    tone(v, [160, 60], { decay: 0.35, peak: 0.22 })
    air(v, 'highpass', [3000, 6000], { decay: 0.4, peak: 0.13 })
    for (let i = 0; i < 10; i++) tone(v, [between(2000, 4600)], { at: 0.12 + i * 0.085, decay: 0.16, peak: 0.12 * (1 - i / 13) })
    return 1.3
  },
  firework(v) {
    tone(v, [130, 44], { decay: 0.5, peak: 0.6 })
    air(v, 'lowpass', [1100, 140], { decay: 0.5, peak: 0.5 })
    for (let i = 0; i < 26; i++) {
      const late = Math.random()
      air(v, 'bandpass', [between(2200, 5200)], { at: 0.32 + late * 1.05, attack: 0.001, decay: 0.03, peak: 0.42 * (1 - late * 0.7), q: 2.5 })
    }
    return 1.45
  },
  /** Air in, a moment shut, air out: as long as the panels take. */
  whoosh(v) {
    air(v, 'bandpass', [260, 1500], { attack: 0.36, decay: 0.12, peak: 0.55, q: 0.6 })
    tone(v, [84, 52], { at: 0.4, decay: 0.18, peak: 0.28 })
    air(v, 'bandpass', [1300, 240], { at: 0.72, attack: 0.2, decay: 0.42, peak: 0.42, q: 0.6 })
    return 1.35
  },
  chime(v) {
    for (const [i, hz] of [784, 1175].entries()) {
      const at = i * 0.15
      tone(v, [hz], { at, decay: 1.5, peak: 0.26 })
      tone(v, [hz * 2.76], { at, decay: 0.6, peak: 0.07 })
      tone(v, [hz * 5.4], { at, decay: 0.12, peak: 0.03 })
    }
    return 1.7
  },
  tick(v) {
    tone(v, [2100, 1500], { attack: 0.001, decay: 0.05, peak: 0.14 })
    return 0.05
  },
  door(v) {
    air(v, 'lowpass', [150, 420, 190], { attack: 0.5, decay: 1.5, peak: 0.6 })
    tone(v, [46, 58, 42], { type: 'triangle', attack: 0.4, decay: 1.6, peak: 0.3 })
    for (let i = 0; i < 9; i++) air(v, 'bandpass', [between(900, 1300)], { at: 0.15 + i * 0.19, attack: 0.002, decay: 0.025, peak: 0.16, q: 3 })
    tone(v, [70, 44], { at: 1.85, decay: 0.2, peak: 0.35 })
    return 2.1
  },
  step(v) {
    tone(v, [between(120, 140), 68], { attack: 0.003, decay: 0.14, peak: 0.3 })
    air(v, 'lowpass', [between(1000, 1300), 400], { attack: 0.002, decay: 0.12, peak: 0.34 })
    return 0.15
  },
}
