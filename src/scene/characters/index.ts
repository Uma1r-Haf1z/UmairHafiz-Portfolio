import type { CreateModule } from '../types'
import { createFigure } from './figure'
import { createMascot } from './mascot'
import { bakeStudio } from './studio'

const create: CreateModule = async (ctx) => {
  const reflections = bakeStudio(ctx.renderer)
  const parts = await Promise.all([createMascot(ctx, reflections), createFigure(ctx, reflections)])
  return {
    update: (frame) => { for (const p of parts) p.update(frame) },
    resize: (w, h) => { for (const p of parts) p.resize?.(w, h) },
  }
}
export default create
