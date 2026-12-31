import * as THREE from 'three'
import { lerp } from '../../lib/layout'
import { createSheet } from './sheet'

/** Where a panel stands: centre x and y in metres, uniform scale, turn about the vertical. */
export type Pose = { x: number; y: number; scale: number; yaw: number }

export type StandSpec = {
  w: number; h: number; z: number
  wide: Pose; phone: Pose
  face: THREE.Material; edge: THREE.Material
  /** Post offsets from the centre as a fraction of the width. */
  posts: number[]
  /** Posts normally stop at the panel's underside; the wall's run on up behind it. */
  postTop?: number
  /** Strength of the light on the floor below. */
  spill: number
}

export type Stand = StandSpec & {
  /** Panel space: origin at the centre of the board, +z out of its face, metres before scaling. */
  group: THREE.Group
}

const DEPTH = 0.12
export const FACE_Z = DEPTH / 2

/** A unit board whose +z face takes the first material and every other side the second. */
function boardGeometry() {
  const g = new THREE.BoxGeometry(1, 1, 1)
  const index = Array.from(g.index!.array)
  g.setIndex([...index.slice(24, 30), ...index.slice(0, 24), ...index.slice(30)])
  g.clearGroups()
  g.addGroup(0, 6, 0)
  g.addGroup(6, 30, 1)
  return g
}

function spillTexture() {
  const c = createSheet(128, 64)
  c.scale(1, 0.5)
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,255,255,.42)')
  g.addColorStop(0.7, 'rgba(255,255,255,.09)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c.canvas)
}

const WARM = new THREE.Color('#ffb56b')

/** All the boards, plus their light lines, posts and floor glow in one instanced draw each. */
export function createStands(parent: THREE.Object3D, shadows: boolean) {
  const board = boardGeometry()
  const stands: Stand[] = []
  const cube = new THREE.BoxGeometry(1, 1, 1)
  const floor = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const barMaterial = new THREE.MeshBasicMaterial({ color: WARM })
  const postMaterial = new THREE.MeshStandardMaterial({ color: '#0b1026', roughness: 0.45, metalness: 0.5 })
  const spillMaterial = new THREE.MeshBasicMaterial({
    color: WARM, map: spillTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  })
  let bars: THREE.InstancedMesh, posts: THREE.InstancedMesh, spills: THREE.InstancedMesh

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
  const p = new THREE.Vector3(), s = new THREE.Vector3()

  function add(spec: StandSpec): Stand {
    const group = new THREE.Group()
    const body = new THREE.Mesh(board, [spec.face, spec.edge])
    body.scale.set(spec.w, spec.h, DEPTH)
    body.castShadow = body.receiveShadow = shadows
    group.add(body)
    parent.add(group)
    const stand = { ...spec, group }
    stands.push(stand)
    return stand
  }

  /** Call once every stand is added. */
  function finish() {
    bars = new THREE.InstancedMesh(cube, barMaterial, stands.length)
    posts = new THREE.InstancedMesh(cube, postMaterial, stands.reduce((n, d) => n + d.posts.length, 0))
    spills = new THREE.InstancedMesh(floor, spillMaterial, stands.length)
    posts.castShadow = shadows
    spills.renderOrder = 1
    for (const mesh of [bars, posts, spills]) parent.add(mesh)
  }

  /** Moves everything between the desktop and phone arrangement. */
  function arrange(narrow: number) {
    let post = 0
    stands.forEach((d, i) => {
      const x = lerp(d.wide.x, d.phone.x, narrow), y = lerp(d.wide.y, d.phone.y, narrow)
      const k = lerp(d.wide.scale, d.phone.scale, narrow), yaw = lerp(d.wide.yaw, d.phone.yaw, narrow)
      const cos = Math.cos(yaw), sin = Math.sin(yaw)
      d.group.position.set(x, y, d.z)
      d.group.rotation.y = yaw
      d.group.scale.setScalar(k)
      q.setFromAxisAngle(up, yaw)
      const bottom = y - (d.h * k) / 2
      m.compose(p.set(x, bottom - 0.012, d.z), q, s.set(d.w * k, 0.036, DEPTH * k + 0.03))
      bars.setMatrixAt(i, m)
      const thick = lerp(0.055, 0.038, narrow)
      const top = d.postTop === undefined ? bottom : lerp(d.postTop, d.phone.y + d.h * k * 1.55, narrow)
      for (const offset of d.posts) {
        const along = offset * d.w * k, back = -0.02
        p.set(x + along * cos + back * sin, top / 2, d.z - along * sin + back * cos)
        m.compose(p, q, top > 0.1 ? s.set(thick, top, thick) : s.setScalar(0))
        posts.setMatrixAt(post++, m)
      }
      const reach = 1.5 + bottom * 1.1
      m.compose(p.set(x + sin * 0.35, 0.014, d.z + cos * 0.35), q, s.set(d.w * k + reach, 1, reach * 1.7))
      spills.setMatrixAt(i, m)
      spills.setColorAt(i, new THREE.Color().setScalar(d.spill))
    })
    for (const mesh of [bars, posts, spills]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    spills.instanceColor!.needsUpdate = true
  }

  function light(dusk: number, night: number) {
    const evening = Math.max(dusk, night)
    barMaterial.color.copy(WARM).multiplyScalar(lerp(1.05, 2.6, evening))
    spillMaterial.opacity = lerp(0.05, 0.34, evening)
    spills.visible = evening > 0.01
  }

  return { add, finish, arrange, light, stands }
}
export type Stands = ReturnType<typeof createStands>
