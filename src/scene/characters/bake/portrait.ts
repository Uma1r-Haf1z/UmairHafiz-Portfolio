import * as THREE from 'three'
import figureUrl from '../figure.bin?url'
import { createFigureMaterial } from '../figure/material'
import { REACH, createRig, restPose } from '../figure/rig'
import { loadFigure } from '../model'
import { bakeStudio } from '../studio'

/** Draws the figure from the entrance hall, head and shoulders on a transparent ground. Called in a browser by portrait.mjs. */
export async function renderPortrait(width: number, height: number, quality: number) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(width * 2, height * 2, false)
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true

  const figure = await loadFigure(figureUrl)
  const { material, uniforms } = createFigureMaterial('high', bakeStudio(renderer), figure.rest)
  const scene = new THREE.Scene()
  const turned = new THREE.Group()
  for (const part of [figure.mesh, figure.details!]) {
    part.material = material
    part.castShadow = part.receiveShadow = true
    turned.add(part)
  }
  turned.rotation.y = 0.5
  scene.add(turned)

  const key = new THREE.DirectionalLight('#fff1e0', 2.1), fill = new THREE.DirectionalLight('#dfe8ff', 0.55), edge = new THREE.DirectionalLight('#ffd9ae', 1.6)
  key.position.set(-1.6, 3, 3)
  fill.position.set(3, 1.6, 2.4)
  edge.position.set(1.8, 2.6, -2.6)
  key.target.position.set(0, 1.45, 0)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.radius = 5
  key.shadow.normalBias = 0.012
  Object.assign(key.shadow.camera, { left: -0.7, right: 0.7, top: 0.7, bottom: -0.7 })
  scene.add(key, key.target, fill, edge, new THREE.HemisphereLight('#f4f6ff', '#cfc4b8', 1.35))

  const pose = restPose()
  Object.assign(pose, { peek: 0.72, headYaw: -0.24, neckYaw: -0.12, headPitch: 0.05, headRoll: 0.05, eyeYaw: -0.08, brow: 0.007, lid: 0.12, tilt: 0.02 })
  uniforms.uSmile.value = 0.9
  uniforms.uOpen.value = 0.22
  createRig(figure)(pose, REACH.hold, REACH.hang)

  const camera = new THREE.PerspectiveCamera(17, width / height, 0.1, 20)
  camera.position.set(0, 1.56, 2.72)
  camera.lookAt(0.012, 1.452, 0)
  renderer.render(scene, camera)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(renderer.domElement, 0, 0, width, height)
  renderer.dispose()
  return canvas.toDataURL('image/webp', quality)
}
