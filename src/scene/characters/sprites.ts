import * as THREE from 'three'

export const canvasTexture = (width: number, height: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/** A round glow of one colour ("r,g,b"), fading to nothing at the edge. */
export const softDot = (rgb: string) => canvasTexture(128, 128, (g) => {
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [at, alpha] of [[0, 1], [0.2, 0.78], [0.4, 0.43], [0.6, 0.17], [0.8, 0.04], [0.92, 0.006], [1, 0]]) fade.addColorStop(at, `rgba(${rgb},${alpha})`)
  g.fillStyle = fade
  g.fillRect(0, 0, 128, 128)
})

const FONT = 58, PAD = 17, POOL = 10, INK = '#12141b', CREAM = '#f7f0df'
const textures = new Map<string, THREE.Texture>()
function wordTexture(text: string) {
  const known = textures.get(text)
  if (known) return known
  const font = `800 ${FONT}px "Sora Variable", sans-serif`
  const probe = document.createElement('canvas').getContext('2d')!
  probe.font = font
  const width = Math.min(512, Math.ceil(probe.measureText(text).width) + PAD * 2), height = FONT + PAD * 2
  const texture = canvasTexture(width, height, (g) => {
    g.font = font
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.lineJoin = 'round'
    g.lineWidth = PAD
    g.strokeStyle = INK
    g.strokeText(text, width / 2, height / 2 + 3)
    g.fillStyle = CREAM
    g.fillText(text, width / 2, height / 2 + 3)
  })
  textures.set(text, texture)
  return texture
}

type Say = { x: number; y: number; z: number; /** Height of the lettering in metres. */ size?: number; seconds?: number; /** Metres it floats up. */ rise?: number; drift?: number }

/** Cream words with a dark outline that pop up, float away and fade. `vocabulary` is drawn ahead, so speaking never costs a frame. */
export function createWords(parent: THREE.Object3D, vocabulary: readonly string[]) {
  const words = Array.from({ length: Math.max(POOL, vocabulary.length) }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: wordTexture(vocabulary[i % vocabulary.length]), transparent: true, depthWrite: false, depthTest: false }))
    sprite.renderOrder = 8
    sprite.visible = false
    sprite.raycast = () => {}
    parent.add(sprite)
    return { sprite, age: Infinity, x: 0, y: 0, z: 0, size: 0.3, seconds: 1.9, rise: 0.55, drift: 0, aspect: 1 }
  })
  return {
    say(text: string, { x, y, z, size = 0.26, seconds = 1.9, rise = 0.55, drift = 0 }: Say) {
      const word = words.reduce((oldest, w) => (w.age > oldest.age ? w : oldest))
      const map = wordTexture(text), image = map.image as HTMLCanvasElement
      word.sprite.material.map = map
      Object.assign(word, { age: 0, x, y, z, size, seconds, rise, drift, aspect: image.width / image.height })
    },
    update(dt: number) {
      for (const w of words) {
        if (w.age > w.seconds) { w.sprite.visible = false; continue }
        w.age += dt
        const u = w.age / w.seconds, height = w.size * (1 - Math.exp(-w.age * 14) * Math.cos(w.age * 22))
        w.sprite.visible = true
        w.sprite.scale.set(height * w.aspect, height, 1)
        w.sprite.position.set(w.x + w.drift * u + Math.sin(w.age * 2.4) * 0.03, w.y + (1 - (1 - u) ** 2) * w.rise, w.z)
        w.sprite.material.rotation = Math.sin(w.age * 3 + w.x * 9) * 0.05
        w.sprite.material.opacity = 1 - THREE.MathUtils.smoothstep(u, 0.7, 1)
      }
    },
  }
}
