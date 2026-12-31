import * as THREE from 'three'
import type { CreateModule } from '../types'
import { createBollards } from './bollards'
import { stripMaterial } from './bracket'
import { createFireworks } from './fireworks'
import { createFloor } from './floor'
import { createHall } from './hall'
import { createLetters } from './letters'
import { createLouvre } from './louvre'
import { NO_MIRROR } from './mirror'
import { createMotes } from './motes'
import { bakeNoise } from './noise'
import { createPhase } from './phase'
import { createPortal, createTerraceFrame } from './portal'
import { createRise } from './rise'
import { createSky } from './sky'
import { createCity } from './skyline'
import { createWords } from './words'

const create: CreateModule = (ctx) => {
  const { scene, camera, renderer, quality } = ctx
  const low = quality.tier === 'low'
  const phase = createPhase(ctx)
  const noise = bakeNoise(renderer, low ? 512 : 1024)
  const strip = stripMaterial(phase.uniforms)

  const name = createLetters(phase.uniforms)
  const rise = createRise(name.letters, name.drop)
  const louvre = createLouvre(phase.uniforms)
  const hall = createHall(phase.uniforms, strip, low)
  const terrace = createTerraceFrame(phase.uniforms, strip)
  const floor = createFloor(ctx, phase.uniforms, noise)
  const words = createWords(renderer.capabilities.getMaxAnisotropy())
  const motes = createMotes(low)
  const fireworks = createFireworks()

  const plaza = new THREE.Group()
  plaza.add(name.mesh, ...rise.objects, createPortal(phase.uniforms, strip), louvre.mesh, createBollards(phase.uniforms, phase.uniforms.uStrip))

  const building = new THREE.Group()
  building.name = 'environment'
  building.add(
    plaza, hall.group, terrace.group, floor.mesh, words.group,
    createCity(phase.uniforms), createSky(phase.uniforms, noise), motes.points, fireworks.points,
  )
  scene.add(building)
  camera.layers.enable(NO_MIRROR)

  return {
    update(f) {
      const z = f.camera.position.z
      phase.update(f)
      rise.update(f)
      louvre.update(f)
      hall.update(z, f.night)
      terrace.fit(f)
      plaza.visible = z > -5
      floor.update(z, f.storm, f.night)
      words.update(z, f.night)
      motes.update(f)
      fireworks.update(f)
    },
    prepass: (f) => floor.reflect(f.camera),
    resize(_width, height) {
      floor.resize()
      /** Size in pixels of one metre at one metre's distance. */
      const pixels = (height * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
      motes.resize(pixels)
      rise.resize(pixels)
      fireworks.resize(pixels)
    },
  }
}
export default create
