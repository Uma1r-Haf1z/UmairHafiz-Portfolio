import * as THREE from 'three'

const outline = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.beginPath()
  g.moveTo(0.02 * w, 0.62 * h)
  g.bezierCurveTo(0.25 * w, 0.12 * h, 0.72 * w, -0.04 * h, 0.94 * w, 0.2 * h)
  g.bezierCurveTo(1.06 * w, 0.42 * h, 0.86 * w, 0.92 * h, 0.55 * w, 0.95 * h)
  g.bezierCurveTo(0.3 * w, 0.97 * h, 0.14 * w, 0.8 * h, 0.02 * w, 0.62 * h)
  g.closePath()
}

/** One membrane wing drawn white on black; brightness becomes both colour and opacity. */
function wingTexture() {
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 512), h = (canvas.height = 256)
  const g = canvas.getContext('2d')!
  outline(g, w, h)
  g.save()
  g.clip()
  const fill = g.createLinearGradient(0, 0, w, 0)
  fill.addColorStop(0, 'rgba(255,255,255,.62)')
  fill.addColorStop(1, 'rgba(255,255,255,.26)')
  g.fillStyle = fill
  g.fillRect(0, 0, w, h)
  g.strokeStyle = 'rgba(255,255,255,.75)'
  g.lineCap = 'round'
  for (const [ex, ey, cy, width] of [[0.9, 0.22, 0.2, 5], [0.98, 0.42, 0.42, 4], [0.86, 0.7, 0.58, 3.5], [0.62, 0.92, 0.7, 3]]) {
    g.lineWidth = width
    g.beginPath()
    g.moveTo(0.02 * w, 0.62 * h)
    g.quadraticCurveTo(0.42 * w, cy * h, ex * w, ey * h)
    g.stroke()
  }
  g.restore()
  g.lineWidth = 7
  g.strokeStyle = '#fff'
  g.save()
  g.scale(0.985, 0.96)
  g.translate(4, 6)
  outline(g, w, h)
  g.stroke()
  g.restore()
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 4
  return texture
}

/** The hind wings, folded away under the wing cases until the last scene. */
export function createWings(torso: THREE.Object3D, torsoRest: THREE.Vector3Like) {
  const material = new THREE.MeshBasicMaterial({
    map: wingTexture(), color: new THREE.Color(1.5, 1.05, 0.55), transparent: true, side: THREE.DoubleSide, depthWrite: false,
  })
  const geometry = new THREE.PlaneGeometry(0.84, 0.42, 8, 4).translate(0.4, 0.05, 0)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) p.setZ(i, -0.16 * p.getX(i) ** 2 + 0.05 * Math.sin(p.getY(i) * 9))
  const wings = [1, -1].map((m) => {
    const pivot = new THREE.Group()
    pivot.position.set(m * 0.05 - torsoRest.x, 0.46 - torsoRest.y, -0.185 - torsoRest.z)
    pivot.scale.x = m
    const wing = new THREE.Mesh(geometry, material)
    pivot.add(wing)
    torso.add(pivot)
    return { pivot, wing, m }
  })
  return {
    /** open 0..1 unfolds; flap is the current beat, -1..1. */
    update(open: number, flap: number) {
      for (const { pivot, wing, m } of wings) {
        pivot.visible = open > 0.01
        pivot.scale.set(m * (0.25 + 0.75 * open), 0.3 + 0.7 * open, 1)
        pivot.rotation.set(0, m * (0.32 + flap * 0.42), 0)
        wing.rotation.z = -1.15 * (1 - open) + 0.3 * open + flap * 0.1
      }
      material.opacity = open
    },
  }
}
