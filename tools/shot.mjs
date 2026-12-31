// Screenshots of the running dev server, using the installed Chrome with the real GPU.
// node tools/shot.mjs --out shots/env --q "only=environment" --stops 0,1,2.5 --size 1440x810 [--click ".sel"] [--hash "#/work/daybatch"] [--wait 1500] [--url http://localhost:5199/]
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1] }
const out = arg('out', 'shots/run'), [w, h] = arg('size', '1440x810').split('x').map(Number)
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: w < 600, hasTouch: w < 600 })
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 600)) })
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
await page.goto(`${arg('url', 'http://localhost:5199/')}?${arg('q', '')}${arg('hash', '')}`)
await page.waitForFunction(() => window.__world || document.querySelector('.no-webgl'), null, { timeout: 40000 }).catch(() => console.log('world did not start'))
await page.waitForTimeout(Number(arg('settle', 4500)))
for (const s of arg('stops', '0').split(',').map(Number)) {
  // Stop 2.5 = halfway between the elements for stops 2 and 3.
  await page.evaluate((s) => window.__goto?.(s), s)
  await page.waitForTimeout(Number(arg('wait', 1500)))
  await page.screenshot({ path: `${out}/${String(s).replace('.', '_')}.jpg`, type: 'jpeg', quality: 80 })
}
if (arg('click')) { await page.click(arg('click')); await page.waitForTimeout(1800); await page.screenshot({ path: `${out}/click.jpg`, type: 'jpeg', quality: 80 }) }
console.log(JSON.stringify(await page.evaluate(() => ({ calls: window.__world?.renderer.info.render.calls, tris: window.__world?.renderer.info.render.triangles, h: document.documentElement.scrollHeight, w: document.documentElement.scrollWidth }))))
await browser.close()
