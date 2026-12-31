import * as THREE from 'three'
import { FLOOR_WORDS, HALL, smoothstep } from '../../lib/layout'
import { NO_MIRROR } from './mirror'

/** Section names painted on the floor, read while walking toward them. */
export function createWords(maxAnisotropy: number) {
  const group = new THREE.Group()
  const color = new THREE.Color()
  const words = FLOOR_WORDS.map(({ text, z }) => {
    const canvas = document.createElement('canvas')
    const g = canvas.getContext('2d')!
    const font = (px: number) => `800 ${px}px "Sora Variable", sans-serif`
    g.font = font(200)
    const px = Math.floor((200 * 1000) / g.measureText(text).width)
    g.font = font(px)
    const box = g.measureText(text)
    const tall = Math.ceil(box.actualBoundingBoxAscent + box.actualBoundingBoxDescent) + 12
    canvas.width = 1024
    canvas.height = tall
    g.font = font(px)
    g.fillStyle = '#fff'
    g.fillText(text, 12, box.actualBoundingBoxAscent + 6)
    const map = new THREE.CanvasTexture(canvas)
    map.anisotropy = Math.min(8, maxAnisotropy)
    const width = z < HALL.end ? 8.6 : 7.5
    const material = new THREE.MeshBasicMaterial({ alphaMap: map, color, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    material.color = color
    // Taller than drawn: seen from walking height the letters would otherwise look squashed.
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, ((width * tall) / 1024) * 1.15).rotateX(-Math.PI / 2), material)
    mesh.position.set(0, 0.006, z)
    mesh.renderOrder = 6
    mesh.layers.set(NO_MIRROR)
    group.add(mesh)
    return mesh
  })
  return {
    group,
    update(z: number, night: number) {
      color.setRGB(0.095, 0.115, 0.17).multiplyScalar(1 - night * 0.86)
      for (const w of words) {
        const ahead = z - w.position.z
        w.material.opacity = 0.6 * smoothstep(78, 52, ahead)
        w.visible = ahead > -2 && w.material.opacity > 0
      }
    },
  }
}
