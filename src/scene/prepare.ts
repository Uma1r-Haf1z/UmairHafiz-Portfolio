import * as THREE from 'three'

const SLICE = 12

/**
 * Hands every material and texture to the graphics card while the preloader is still up.
 * Otherwise each would be prepared the first time it comes into view, freezing the walk.
 * `target` must be the buffer the scene is drawn into: materials compile differently for the screen.
 */
export async function prepare(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget) {
  renderer.setRenderTarget(target)
  const compiled = renderer.compileAsync(scene, camera)
  renderer.setRenderTarget(null)
  await compiled

  const textures = new Set<THREE.Texture>()
  const collect = (value: unknown) => {
    // Render targets are filled by drawing, not uploaded.
    if (value instanceof THREE.Texture && value.image && !(value as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) textures.add(value)
  }
  scene.traverse((object) => {
    const { material } = object as THREE.Mesh
    for (const m of Array.isArray(material) ? material : material ? [material] : []) {
      Object.values(m).forEach(collect)
      if (m instanceof THREE.ShaderMaterial) Object.values(m.uniforms).forEach((u) => collect(u.value))
    }
  })
  let since = performance.now()
  for (const texture of textures) {
    renderer.initTexture(texture)
    if (performance.now() - since > SLICE) {
      await new Promise(requestAnimationFrame)
      since = performance.now()
    }
  }
  drawEverything(renderer, scene, camera, target)
}

/**
 * Draws every object once, seen or not, into a corner of the buffer. Shapes are only sent to the
 * graphics card, and shaders only truly finished by the driver, when something is first drawn.
 */
function drawEverything(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: THREE.WebGLRenderTarget) {
  const before: [THREE.Object3D, boolean, boolean][] = []
  scene.traverse((o) => {
    before.push([o, o.visible, o.frustumCulled])
    o.visible = true
    o.frustumCulled = false
  })
  target.viewport.set(0, 0, 8, 8)
  renderer.setRenderTarget(target)
  renderer.render(scene, camera)
  // Reading one pixel makes the browser wait until the work is really done.
  const gl = renderer.getContext()
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4))
  renderer.setRenderTarget(null)
  for (const [o, visible, culled] of before) {
    o.visible = visible
    o.frustumCulled = culled
  }
}
