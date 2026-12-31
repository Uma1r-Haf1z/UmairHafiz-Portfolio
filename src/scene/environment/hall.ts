import * as THREE from 'three'
import { HALL, smoothstep } from '../../lib/layout'
import { bracketGeometry, concrete, SINK, stripGeometry, type BracketSize } from './bracket'
import { FIN, RIB, ROOF } from './dimensions'
import type { PhaseUniforms } from './phase'
import { inSunlight } from './sunlight'

const SIZE: BracketSize = { half: RIB.outerHalf, height: HALL.height, thickness: RIB.thickness, radius: RIB.radius, depth: RIB.depth, reach: RIB.reach }

/** How many ribs ahead of the visitor are drawn in full detail. */
const NEAR = 9

/** Instances run from the far end to the door, so lowering `count` drops what the visitor has passed. */
function row(geometry: THREE.BufferGeometry, material: THREE.Material, zs: number[], xs = [0]) {
  const mesh = new THREE.InstancedMesh(geometry, material, zs.length * xs.length)
  const m = new THREE.Matrix4()
  zs.forEach((z, i) => xs.forEach((x, j) => mesh.setMatrixAt(i * xs.length + j, m.makeTranslation(x, 0, z))))
  mesh.frustumCulled = false
  const trim = (behind: number) => {
    let n = zs.length
    while (n > 0 && zs[n - 1] > behind) n--
    mesh.count = n * xs.length
  }
  return { mesh, trim }
}

export function createHall(phase: PhaseUniforms, strip: THREE.Material, low: boolean) {
  const group = new THREE.Group()
  const ribs: number[] = [], fins: number[] = []
  for (let n = RIB.last; n >= RIB.first; n--) {
    const z = RIB.phase - n * HALL.pitch
    ribs.push(z)
    if (n > RIB.first) for (let i = 1; i < FIN.perBay; i++) fins.push(z + i * FIN.pitch)
  }

  const finMaterial = inSunlight(new THREE.MeshLambertMaterial({ color: 0x061230 }), phase, {
    key: 'fins',
    // Satin metal: the low sun leaves a warm bar on it that plain navy paint would swallow, and at night it keeps a little blue.
    final: 'outgoingLight += vec3(0.0005, 0.0022, 0.013) * uNight; outgoingLight += uSunColor * mix(vec3(1.0), vec3(1.15, 0.72, 0.5), uDusk) * sunMask(vWorld) * step(0.0, vWorld.x) * 0.07;',
  })
  const stone = concrete(phase, SIZE, 'rib')
  const far = row(bracketGeometry(SIZE, 5, false), stone, ribs)
  const near = new THREE.InstancedMesh(bracketGeometry(SIZE, low ? 6 : 9), stone, NEAR)
  near.frustumCulled = false
  near.position.y = -SINK
  group.add(near)
  const rows = [
    far,
    row(stripGeometry(SIZE, 0.09, low ? 8 : 12), strip, ribs),
    row(new THREE.BoxGeometry(FIN.depth, ROOF.bottom, FIN.width).translate(0, ROOF.bottom / 2, 0), finMaterial, fins, [FIN.x, -FIN.x]),
  ]
  for (const r of rows) r.mesh.position.y = -SINK
  group.add(...rows.map((r) => r.mesh))

  const length = ROOF.front - HALL.end
  const middle = (ROOF.front + HALL.end) / 2
  const slab = new THREE.BoxGeometry(ROOF.half - ROOF.slot, ROOF.thickness, length)
  const roof = inSunlight(new THREE.MeshLambertMaterial({ color: 0x6f7278 }), phase, {
    key: 'roof', final: 'outgoingLight = mix(outgoingLight, vec3(0.005, 0.0075, 0.016), uNight);',
  })
  const trim = new THREE.BoxGeometry(0.05, ROOF.thickness + 0.06, length)
  const metal = new THREE.MeshLambertMaterial({ color: 0xb9bcc2 })
  for (const side of [1, -1]) {
    const s = new THREE.Mesh(slab, roof)
    s.position.set((side * (ROOF.half + ROOF.slot)) / 2, ROOF.bottom + ROOF.thickness / 2, middle)
    const t = new THREE.Mesh(trim, metal)
    t.position.set(side * (ROOF.slot - 0.02), ROOF.bottom + ROOF.thickness / 2, middle)
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(ROOF.half - ROOF.slot, ROOF.thickness + 0.1, 0.12), metal)
    fascia.position.set(s.position.x, s.position.y, ROOF.front + 0.06)
    group.add(s, t, fascia)
  }

  // A single line of light in the skylight, switched on after sunset.
  const lineLength = 118
  const lineMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, lineLength), lineMaterial)
  line.position.set(0, ROOF.bottom + 0.06, HALL.end + lineLength / 2)
  group.add(line)

  const spot = new THREE.Matrix4()
  let placed = -1
  function update(z: number, night: number) {
    group.visible = z > HALL.end - 6
    for (const r of rows) r.trim(z + 1.2)
    // The closest ribs swap to the bevelled geometry.
    const last = far.mesh.count, first = Math.max(0, last - NEAR)
    far.mesh.count = first
    near.count = last - first
    if (last !== placed) {
      placed = last
      for (let i = first; i < last; i++) near.setMatrixAt(i - first, spot.makeTranslation(0, 0, ribs[i]))
      near.instanceMatrix.needsUpdate = true
    }
    const on = smoothstep(0.15, 0.8, night)
    line.visible = on > 0.01
    lineMaterial.color.setRGB(2.6 * on, 2.1 * on, 1.6 * on)
  }
  return { group, update }
}
