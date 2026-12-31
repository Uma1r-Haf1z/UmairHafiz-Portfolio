// Renders public/umair-portrait.webp from the figure in the scene. Needs the dev server:
// node src/scene/characters/bake/portrait.mjs [http://localhost:5199]
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const server = process.argv[2] ?? 'http://localhost:5199'
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage()
await page.route('**/portrait-stage', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>portrait</title>' }))
await page.goto(`${server}/portrait-stage`)
const url = await page.evaluate(async () => {
  const { renderPortrait } = await import('/src/scene/characters/bake/portrait.ts')
  return renderPortrait(900, 1100, 0.93)
})
await browser.close()
const image = Buffer.from(url.split(',')[1], 'base64')
writeFileSync(new URL('../../../../public/umair-portrait.webp', import.meta.url), image)
console.log(`umair-portrait.webp ${Math.round(image.length / 1024)} kB`)
