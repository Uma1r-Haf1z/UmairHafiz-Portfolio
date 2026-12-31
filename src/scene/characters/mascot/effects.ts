import * as THREE from 'three'
import { damp } from '../../../lib/layout'
import { canvasTexture, softDot } from '../sprites'

const lying = (size = 1) => new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2)

/** Soft contact shadow that thins out as the bug leaves the floor, and warms into a pool of light. */
export function createGround(parent: THREE.Object3D) {
  const plane = lying()
  const shadow = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({
    map: softDot('6,9,22'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
  }))
  const pool = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({
    map: softDot('255,160,70'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3,
  }))
  shadow.position.y = 0.014
  pool.position.y = 0.018
  shadow.renderOrder = 2
  pool.renderOrder = 3
  parent.add(shadow, pool)
  return {
    update(x: number, z: number, height: number, warm: number, scale: number) {
      const spread = (0.95 + height * 0.5) * scale
      shadow.position.x = pool.position.x = x
      shadow.position.z = pool.position.z = z
      shadow.scale.set(spread, 1, spread * 0.92)
      shadow.material.opacity = (0.85 / (1 + height * 3.2)) * (1 - warm * 0.8)
      pool.scale.setScalar(2.6 * scale)
      pool.material.opacity = 0.36 * warm
      pool.visible = warm > 0.01
    },
  }
}

/** The red "!" that pops up over the bug's head. */
export function createMark(parent: THREE.Object3D) {
  const bars = [[18, 150], [188, 50]] as const
  const texture = canvasTexture(128, 256, (g) => {
    const bar = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
    g.lineWidth = 22
    g.lineJoin = 'round'
    g.strokeStyle = '#12141b'
    for (const [y, h] of bars) { bar(38, y, 52, h, 12); g.stroke() }
    g.fillStyle = '#ff4b3e'
    for (const [y, h] of bars) { bar(38, y, 52, h, 12); g.fill() }
    g.fillStyle = 'rgba(255,255,255,.35)'
    bar(46, 28, 9, 92, 5)
    g.fill()
  })
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }))
  sprite.center.set(0.5, 0)
  sprite.renderOrder = 6
  sprite.visible = false
  parent.add(sprite)
  let size = 0, speed = 0, left = 0, age = 0
  return {
    pop(seconds: number) { left = seconds; age = 0 },
    hide() { left = 0 },
    update(dt: number, x: number, y: number, z: number, scale: number) {
      left = Math.max(0, left - dt)
      age += dt
      speed += (((left > 0 ? 1 : 0) - size) * 420 - speed * 17) * dt
      size = Math.max(0, size + speed * dt)
      sprite.visible = size > 0.02
      const jitter = Math.exp(-age * 2.2)
      sprite.position.set(x + Math.sin(age * 61) * 0.02 * jitter, y + 0.03 + Math.sin(age * 47) * 0.02 * jitter, z)
      sprite.material.rotation = Math.sin(age * 38) * 0.16 * jitter
      sprite.scale.set(0.22 * scale * size, 0.44 * scale * size, 1)
    },
  }
}

const PUFFS = 6
/** Dust kicked up when the bug bolts. */
export function createDust(parent: THREE.Object3D) {
  const map = softDot('244,241,234')
  const puffs = Array.from({ length: PUFFS }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }))
    sprite.visible = false
    sprite.renderOrder = 5
    parent.add(sprite)
    return { sprite, age: Infinity, x: 0, z: 0, vx: 0, vz: 0, size: 1 }
  })
  let next = 0
  return {
    puff(x: number, z: number, size: number) {
      const p = puffs[next++ % PUFFS]
      Object.assign(p, { age: 0, x: x + (Math.random() - 0.5) * 0.22, z, vx: (Math.random() - 0.5) * 0.9, vz: 0.5 + Math.random() * 0.8, size: size * (0.8 + Math.random() * 0.5) })
    },
    update(dt: number, night: number) {
      for (const p of puffs) {
        p.age += dt
        const u = p.age / 0.75
        p.sprite.visible = u < 1
        if (u >= 1) continue
        const grown = 1 - (1 - u) ** 3
        p.sprite.position.set(p.x + p.vx * grown * 0.5, 0.1 + grown * 0.2, p.z + p.vz * grown * 0.5)
        p.sprite.scale.setScalar(p.size * (0.16 + grown * 0.5))
        p.sprite.material.opacity = (1 - u) ** 1.4 * (1 - night * 0.6)
      }
    },
  }
}

/** The instant of the change: a white-gold flash and a ring of light running out across the floor. */
export function createBurst(parent: THREE.Object3D) {
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softDot('255,240,205'), color: new THREE.Color(2.2, 1.8, 1.2), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  }))
  const ring = new THREE.Mesh(lying(), new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 256, (g) => {
      const band = g.createRadialGradient(128, 128, 78, 128, 128, 127)
      band.addColorStop(0, 'rgba(255,190,100,0)')
      band.addColorStop(0.72, 'rgba(255,205,130,.85)')
      band.addColorStop(0.86, 'rgba(255,245,220,1)')
      band.addColorStop(1, 'rgba(255,190,100,0)')
      g.fillStyle = band
      g.fillRect(0, 0, 256, 256)
    }),
    color: new THREE.Color(1.8, 1.4, 0.9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4,
  }))
  ring.position.y = 0.022
  flash.renderOrder = 9
  ring.renderOrder = 4
  flash.visible = ring.visible = false
  parent.add(flash, ring)
  let age = Infinity, power = 1
  return {
    fire(at: THREE.Vector3, strength: number) {
      age = 0
      power = strength
      flash.position.copy(at)
      ring.position.x = at.x
      ring.position.z = at.z
    },
    update(dt: number) {
      age += dt
      flash.visible = age < 0.6
      ring.visible = age < 1
      if (flash.visible) {
        flash.scale.setScalar(power * (1.2 + 5.2 * (1 - Math.exp(-age * 16))))
        flash.material.opacity = Math.min(1, power) * Math.max(0, 1 - age / 0.6) ** 2
      }
      if (ring.visible) {
        ring.scale.setScalar(power * (0.6 + 9 * (1 - (1 - age) ** 2.6)))
        ring.material.opacity = (1 - age) ** 1.5
      }
    },
  }
}

const SPARKS = 16
/** Glowing motes: they spiral into the bug while it charges, then circle the firefly. */
export function createSparks(parent: THREE.Object3D) {
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.5, 0.45) })
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), material, SPARKS)
  mesh.frustumCulled = false
  parent.add(mesh)
  const m = new THREE.Matrix4()
  let shown = 0
  return {
    /** charge 0..1 while gathering light; glow 1 once changed. */
    update(dt: number, time: number, charge: number, glow: number, center: THREE.Vector3, scale: number) {
      const gathering = charge > 0 && charge < 1
      shown += (Math.max(glow, gathering ? 1 : 0) - shown) * damp(gathering ? 9 : 4, dt)
      mesh.visible = shown > 0.01
      if (!mesh.visible) return
      for (let i = 0; i < SPARKS; i++) {
        const k = i * 2.399, speed = 0.45 + (i % 4) * 0.17
        let a = time * speed * (i % 2 ? 1 : -1) + k
        let radius = (0.66 + ((i * 0.37) % 1) * 0.5) * scale * (0.4 + 0.6 * shown), rise = 1
        let size = (0.013 + ((i * 0.61) % 1) * 0.024) * (0.6 + scale * 0.35) * shown * (0.8 + 0.2 * Math.sin(time * 5 + k))
        if (gathering) {
          // Each one falls in on its own turn, round and round, over and over.
          const u = (charge * 1.7 + ((i * 0.618) % 1)) % 1
          a = k + u * u * 9
          radius = (1 - u * u) * 1.7
          rise = 1 - u
          size = 0.034 * (0.35 + u * 0.65) * shown
        }
        m.makeScale(size, size, size)
        m.setPosition(
          center.x + Math.cos(a) * radius,
          center.y + (Math.sin(a * 0.7 + k) * 0.55 * scale + Math.sin(time * 1.3 + k) * 0.06) * rise,
          center.z + Math.sin(a) * radius * 0.6,
        )
        mesh.setMatrixAt(i, m)
      }
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
