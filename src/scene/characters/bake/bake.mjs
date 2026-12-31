// Rebuilds the character meshes: node src/scene/characters/bake/bake.mjs [bug|figure]
import { bakeBug } from './bug.mjs'
import { bakeFigure } from './figure.mjs'

const jobs = { bug: bakeBug, figure: bakeFigure }
for (const name of process.argv[2] ? [process.argv[2]] : Object.keys(jobs))
  console.log(jobs[name](new URL(`../${name}.bin`, import.meta.url)))
