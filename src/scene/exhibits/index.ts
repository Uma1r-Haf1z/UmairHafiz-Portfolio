import * as THREE from 'three'
import type { CreateModule } from '../types'
import { createBanners } from './banners'
import { createConstellation } from './constellation'
import { createHover } from './hover'
import { createPosters } from './posters'
import { createScreens } from './screens'
import { createSlicer } from './sheet'
import { createStands } from './stand'

/** Panels further ahead than this are too small to read as anything. */
const FAR = 100

const create: CreateModule = async (ctx) => {
  const group = new THREE.Group()
  const stands = createStands(group, ctx.quality.shadows)
  const hover = createHover(ctx)
  const slice = createSlicer()

  const constellation = createConstellation(group, ctx)
  const parts = [
    constellation.update,
    await createBanners(ctx, stands, slice),
    await createScreens(ctx, stands, hover, slice),
    await createPosters(ctx, stands, hover, slice),
  ]
  stands.finish()
  ctx.scene.add(group)

  let arranged = -1
  return {
    resize: constellation.resize,
    update(f) {
      if (f.narrow !== arranged) stands.arrange((arranged = f.narrow))
      stands.light(f.dusk, f.night)
      const z = f.camera.position.z
      for (const s of stands.stands) s.group.visible = z > s.z - 4 && z < s.z + FAR
      hover.update()
      for (const update of parts) update(f)
    },
  }
}
export default create
