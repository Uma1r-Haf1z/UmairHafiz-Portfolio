import type * as THREE from 'three'

export type Quality = { tier: 'high' | 'low'; mirror: boolean; shadows: boolean; dpr: number }

export type Pick = {
  object: THREE.Object3D
  /** Shown on the cursor. An empty string means nothing to click right now. */
  label: string | (() => string)
  onClick: () => void
  /** Called while the pointer moves across the object, with how far it moved (about 0..0.25). */
  onRub?: (amount: number) => void
}

export type SceneContext = {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  quality: Quality
  /** Makes a 3D object hoverable and clickable. Returns a remover. */
  addPick: (pick: Pick) => () => void
}

/** What changes each frame. storm / dusk / night are 0..1, see dayAt() in lib/layout. */
export type Frame = {
  dt: number; time: number
  camera: THREE.PerspectiveCamera
  storm: number; dusk: number; night: number
  /** 0 = wide desktop, 1 = narrow phone. */
  narrow: number
  /** False until the preloader has opened. */
  entered: boolean
  reduced: boolean
}

export type SceneModule = {
  update: (frame: Frame) => void
  /** Drawing into other buffers, after every update and before the main picture. */
  prepass?: (frame: Frame) => void
  resize?: (width: number, height: number) => void
}

/** Each module adds its own group to ctx.scene. Fonts are already loaded when it runs. */
export type CreateModule = (ctx: SceneContext) => SceneModule | Promise<SceneModule>
