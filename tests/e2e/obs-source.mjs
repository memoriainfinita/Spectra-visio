// The visual source in OBS, through the fake obs-websocket: the image of a layer looks the
// same there as in the app, a video moves, only the layers on show travel, a source opened
// late catches up, and the switch and the stop take the picture away. The analysis keeps its
// rate meanwhile. The app runs in the browser given; the source in Chrome, as in OBS.
import { chromium } from 'playwright'
import { join } from 'node:path'
import { open, loadTrack, pickLayer, useSource, sourceBox, APP, FIXTURES } from './lib.mjs'
import { startFakeObs, browserShim } from './obs-fake.mjs'

const kind = process.argv[2] ?? 'firefox'
const PORT = 4457
const log = (...a) => console.log(`[${kind}]`, ...a)
const check = (name, ok) => log(ok ? 'PASS' : 'FAIL', name)
const obs = await startFakeObs(PORT, '')
const { browser, page, errors } = await open(kind)
const srcBrowser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const srcErrors = []
const openSource = async () => {
  const p = await (await srcBrowser.newContext({ viewport: { width: 960, height: 540 } })).newPage()
  p.on('pageerror', (e) => srcErrors.push('pageerror ' + e.message))
  p.on('console', (m) => { if (m.type() === 'error') srcErrors.push(m.text()) })
  await p.addInitScript(browserShim(PORT))
  await p.goto(APP + '?source&background=black')
  return p
}
// The image in 16 × 9 cells, averaged here: Firefox and Chrome do not shrink a canvas alike.
const cells = (p, selector) => p.evaluate((sel) => new Promise((resolve) => requestAnimationFrame(() => {
  const c = document.createElement('canvas')
  const from = document.querySelector(sel)
  const [w, h] = [c.width = from.width, c.height = from.height]
  const x = c.getContext('2d', { willReadFrequently: true })
  x.fillStyle = '#000'
  x.fillRect(0, 0, w, h)
  x.drawImage(from, 0, 0)
  const d = x.getImageData(0, 0, w, h).data
  const sum = new Array(16 * 9 * 3).fill(0)
  const count = new Array(16 * 9).fill(0)
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const cell = Math.floor((py * 9) / h) * 16 + Math.floor((px * 16) / w)
    count[cell]++
    for (let k = 0; k < 3; k++) sum[cell * 3 + k] += d[(py * w + px) * 4 + k]
  }
  resolve(sum.map((v, i) => v / count[Math.floor(i / 3)]))
})), selector)
const inApp = () => cells(page, '.stage canvas')
const inSource = (p) => cells(p, 'canvas')
const diff = (a, b) => +(a.reduce((n, v, i) => n + Math.abs(v - b[i]), 0) / a.length).toFixed(1)
const mean = (a) => +(a.reduce((n, v) => n + v, 0) / a.length).toFixed(1)

const panel = page.locator('.panel.output')
const openFile = async (name) => {
  const chooser = page.waitForEvent('filechooser')
  await sourceBox(page).getByRole('button', { name: 'Imagen o vídeo' }).click()
  await (await chooser).setFiles(join(FIXTURES, name))
  await page.waitForTimeout(1500)
}
const solo = (n) => page.getByRole('button', { name: `Solo la capa ${n}`, exact: true }).click()
const sources = () => obs.stats.events['spectravisio-source'] ?? 0

await panel.getByText('Conexión', { exact: true }).click()
await panel.getByLabel('Dirección', { exact: true }).fill(`ws://127.0.0.1:${PORT}`)
await panel.getByRole('button', { name: 'Guardar y conectar' }).click()
await panel.getByLabel('Enviar a OBS').check()
// One size for both, and both sides of the crossfader through.
await panel.getByLabel('Resolución', { exact: true }).selectOption('720')
await page.locator('.perform-bar input[type=range]').first().fill('0.5')
const src = await openSource()
await pickLayer(page, 1)
await useSource(page)
await openFile('test-image.png')
await solo(1)
await page.waitForTimeout(1500)

const app = await inApp()
const there = await inSource(src)
log('image: mean', mean(app), mean(there), '| difference', diff(app, there))
check('the image is the same in OBS', mean(app) > 5 && diff(app, there) < 6)
const n0 = sources()
await page.waitForTimeout(3500)
check('a still image is only repeated now and then', sources() - n0 >= 1 && sources() - n0 <= 2)
const late = await openSource()
await late.waitForTimeout(4500)
check('a source opened late gets it', diff(app, await inSource(late)) < 6)
await late.close()

// A video on layer 2, hidden by the solo of layer 1: only the image travels.
await pickLayer(page, 2)
await useSource(page)
await openFile('test-video.webm')
const n1 = sources()
await page.waitForTimeout(2000)
// Layer 2 is the topmost with a source, so the composition effects would read it.
log('with layer 2 hidden:', ((sources() - n1) / 2).toFixed(1), 'pictures/s')
await solo(1)
await solo(2)
log('playing:', await loadTrack(page))
await page.waitForTimeout(1500)
const [n2, f2, b2] = [sources(), obs.stats.events['spectravisio-frame'], obs.stats.bytes]
const t0 = performance.now()
const v1 = await inSource(src)
await page.waitForTimeout(3000)
const v2 = await inSource(src)
const seconds = (performance.now() - t0) / 1000
const rate = (sources() - n2) / seconds
const frames = (obs.stats.events['spectravisio-frame'] - f2) / seconds
log('in the app: mean', mean(await inApp()))
log('video:', rate.toFixed(1), 'pictures/s |', frames.toFixed(0), 'frames/s |', ((obs.stats.bytes - b2) / seconds / 1024).toFixed(0), 'KB/s | mean', mean(v2), '| moves', diff(v1, v2))
check('the video moves in OBS', mean(v2) > 5 && diff(v1, v2) > 0.5)
check('its rate stays at or under 25', rate > 5 && rate <= 26)
check('the analysis keeps going out', frames > 20)

// Quality, then off, then without a source.
await panel.getByLabel('Vídeo de la fuente visual').selectOption('360')
await page.waitForTimeout(800)
check('the video still moves at 360p', mean(await inSource(src)) > 5)
await panel.getByLabel('Enviar la fuente visual').uncheck()
await page.waitForTimeout(3000)
const n3 = sources()
await page.waitForTimeout(1500)
check('switched off: nothing travels and the source is black', sources() === n3 && mean(await inSource(src)) < 1)
await panel.getByLabel('Enviar la fuente visual').check()
await page.waitForTimeout(1500)
check('switched on again: it is back', mean(await inSource(src)) > 5)
await sourceBox(page).getByRole('button', { name: /^(Parar|Detener|Quitar)/ }).first().click()
await page.waitForTimeout(1500)
check('a source that stops leaves OBS too', mean(await inSource(src)) < 1)

log('errors:', errors.length ? '\n  ' + errors.join('\n  ') : 'none')
log('source errors:', srcErrors.length ? '\n  ' + srcErrors.join('\n  ') : 'none')
await browser.close()
await srcBrowser.close()
await obs.close()
