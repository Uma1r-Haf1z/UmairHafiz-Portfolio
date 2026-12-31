import * as THREE from 'three'

/**
 * What the vinyl reflects: a pale room with a skylight and two warm light strips, like the hall.
 * Rendered once into a small prefiltered cube map.
 */
export function bakeStudio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene()
  const panel = (w: number, h: number, color: THREE.Color, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }))
    mesh.position.set(x, y, z)
    mesh.lookAt(0, 0, 0)
    room.add(mesh)
  }
  const walls = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 p; void main() { p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 p; void main() { gl_FragColor = vec4(mix(vec3(0.3, 0.31, 0.34), vec3(0.5, 0.54, 0.6), smoothstep(-0.4, 0.7, p.y)), 1.0); }',
  }))
  room.add(walls)
  const daylight = new THREE.Color(5, 5.2, 5.6), warm = new THREE.Color(3.4, 2.1, 1.1)
  panel(2.6, 12, daylight, 0, 7, 0)
  panel(3, 3.6, new THREE.Color(3, 3.1, 3.3), -5.5, 3.6, 4.5)
  for (const x of [-7, 7]) for (const z of [-4, 4]) panel(0.35, 5, warm, x, 1, z)
  const generator = new THREE.PMREMGenerator(renderer)
  const target = generator.fromScene(room, 0.02, 0.1, 30)
  generator.dispose()
  room.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    o.geometry.dispose()
    o.material.dispose()
  })
  return target.texture
}
