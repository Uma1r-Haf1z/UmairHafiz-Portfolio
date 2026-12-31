import * as THREE from 'three'

/** Objects only on this layer are drawn for the visitor but left out of the floor's reflection. */
export const NO_MIRROR = 1
const ONE = new THREE.Vector2(1, 1)

/** Renders the scene as seen through the floor (y = 0) into a small, mipmapped target. */
export function createMirror(share: number) {
  const target = new THREE.WebGLRenderTarget(16, 16, {
    type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  })
  const eye = new THREE.PerspectiveCamera()
  const matrix = new THREE.Matrix4()
  const forward = new THREE.Vector3(), clip = new THREE.Vector4(), q = new THREE.Vector4()
  const floor = new THREE.Plane()
  const size = new THREE.Vector2(), texel = new THREE.Vector2()

  function render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    eye.position.setFromMatrixPosition(camera.matrixWorld)
    eye.position.y *= -1
    camera.getWorldDirection(forward)
    forward.y *= -1
    eye.up.set(0, 1, 0).transformDirection(camera.matrixWorld)
    eye.up.y *= -1
    eye.lookAt(forward.add(eye.position))
    eye.far = camera.far
    eye.updateMatrixWorld()
    eye.projectionMatrix.copy(camera.projectionMatrix)
    matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse)

    // Oblique near plane (Lengyel): cuts away everything under the floor.
    floor.set(forward.set(0, 1, 0), 0).applyMatrix4(eye.matrixWorldInverse)
    clip.set(floor.normal.x, floor.normal.y, floor.normal.z, floor.constant)
    const p = eye.projectionMatrix.elements
    q.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14])
    clip.multiplyScalar(2 / clip.dot(q))
    p[2] = clip.x
    p[6] = clip.y
    p[10] = clip.z + 1
    p[14] = clip.w

    const previous = renderer.getRenderTarget()
    const shadows = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(target)
    renderer.state.buffers.depth.setMask(true)
    renderer.render(scene, eye)
    renderer.shadowMap.autoUpdate = shadows
    renderer.setRenderTarget(previous)
  }

  function resize(renderer: THREE.WebGLRenderer) {
    renderer.getDrawingBufferSize(size).multiplyScalar(share).floor()
    size.max(ONE)
    target.setSize(size.x, size.y)
    texel.set(1 / size.x, 1 / size.y)
  }
  return { texture: target.texture, matrix, texel, render, resize }
}
