// The presets that come with the app: every one draws and moves with sound, none burnt nor
// almost black, and the two of a visualization do not look alike. In silence too, but for the
// visualizations that draw the signal itself, still by nature. Leaves a contact sheet of
// each run in out/. Also the example button over the starting scene.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { open, loadTrack, grab, stats, OUT } from './lib.mjs'

const kind = process.argv[2] ?? 'firefox'
const log = (...a) => console.log(`[${kind}]`, ...a)
const { browser, page, errors } = await open(kind)
const check = (name, ok) => log(ok ? 'PASS' : 'FAIL', name)

const example = page.getByRole('button', { name: 'Ver un ejemplo' })
check('example button over the starting scene', await example.isVisible())
await example.click()
await page.waitForTimeout(400)
check('it loads the example and goes away', (await page.locator('.layer').count()) === 3 && !(await example.count()))
await page.keyboard.press('Control+z')
await page.waitForTimeout(400)
check('Ctrl Z brings the starting scene and the button back', (await page.locator('.layer').count()) === 2 && (await example.isVisible()))

const buttons = page.locator('.factory-btn')
const total = await buttons.count()
check('42 factory presets', total === 42)
check('no way to delete them', (await page.locator('.factory-list .icon-btn').count()) === 0)

const diff = (a, b) => { let m = 0; for (let k = 0; k < a.length; k += 4) m += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); return m / (a.length / 4) / 3 }
// Share of the picture that is lit, and that is nearly white, over 320 × 180.
const light = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => {
  const c = document.createElement('canvas'); c.width = 320; c.height = 180
  const x = c.getContext('2d'); x.drawImage(document.querySelector('.stage canvas'), 0, 0, 320, 180)
  const d = x.getImageData(0, 0, 320, 180).data
  let lit = 0, white = 0
  for (let i = 0; i < d.length; i += 4) { if (Math.max(d[i], d[i + 1], d[i + 2]) > 40) lit++; if (Math.min(d[i], d[i + 1], d[i + 2]) > 225) white++ }
  r({ lit: +(lit / 576).toFixed(1), white: +(white / 576).toFixed(1) })
})))
const SIGNAL = ['Hilo de agua', 'Descarga', 'Estantería', 'Horno', 'Reloj de sol', 'Corona', 'Sismógrafo', 'Alta tensión', 'Péndulo', 'Nudo', 'Estanque', 'Onda expansiva']
const mean = (px) => stats(px).mean
// Average colour, so that two shapes in the same place still tell apart by their palette.
const tone = (px) => [0, 1, 2].map((c) => { let m = 0; for (let k = c; k < px.length; k += 4) m += px[k]; return m / (px.length / 4) })
const toneGap = (a, b) => { const x = tone(a), y = tone(b); return Math.max(...x.map((v, c) => Math.abs(v - y[c]))) }
const small = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => {
  const c = document.createElement('canvas'); c.width = 320; c.height = 180
  c.getContext('2d').drawImage(document.querySelector('.stage canvas'), 0, 0, 320, 180)
  r(c.toDataURL('image/jpeg', 0.85))
})))

async function round(label) {
  const cells = []
  let previous = null
  for (let i = 0; i < total; i++) {
    const name = await buttons.nth(i).textContent()
    await buttons.nth(i).click()
    if (label === 'silence' && SIGNAL.includes(name)) continue
    await page.waitForTimeout(2000)
    const a = await grab(page)
    await page.waitForTimeout(600)
    const b = await grab(page)
    const s = { ...(await light()), mean: mean(b), motion: +diff(a, b).toFixed(2) }
    cells.push({ name, img: await small() })
    const ok = s.lit > 0.7 && s.white < 35 && s.motion > 0.05
    log(ok ? 'PASS' : 'FAIL', label, name, JSON.stringify(s))
    if (i % 2) check(`${label} ${name}: unlike its pair`, diff(previous, b) > 0.4 * Math.max(mean(previous), mean(b)) || toneGap(previous, b) > 30)
    previous = b
  }
  const sheet = await page.context().newPage()
  await sheet.setViewportSize({ width: 1980, height: 1330 })
  await sheet.setContent(`<body style="margin:0;background:#222;color:#fff;font:13px sans-serif;display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${cells.map((c) => `<div><img src="${c.img}" style="width:100%;display:block">${c.name}</div>`).join('')}</body>`)
  await sheet.waitForTimeout(300)
  writeFileSync(join(OUT, `factory-${label}-${kind}.png`), await sheet.screenshot())
  await sheet.close()
}

await round('silence')
log('playing:', await loadTrack(page))
// The track is shorter than the round.
const repeat = page.getByRole('button', { name: /^Repetir:/ }).first()
for (let k = 0; k < 3 && !/pista/.test((await repeat.getAttribute('aria-label')) ?? ''); k++) await repeat.click()
log('repeat:', await repeat.getAttribute('aria-label'))
await round('sound')
check('still playing at the end', (await page.getByRole('button', { name: 'Pausa', exact: true }).count()) > 0)

log('errors:', errors.length ? '\n  ' + errors.join('\n  ') : 'none')
await browser.close()
