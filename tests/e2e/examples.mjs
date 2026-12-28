// The example scenes other than the show: every column draws and moves, with sound and in
// silence, none burnt nor almost black; overlays and shader where they are part of the scene,
// and Ctrl Z brings back what there was. Leaves a contact sheet of each run in out/.
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { open, loadTrack, grab, stats, OUT } from './lib.mjs'

const kind = process.argv[2] ?? 'firefox'
const log = (...a) => console.log(`[${kind}]`, ...a)
const { browser, page, errors } = await open(kind)
const check = (name, ok) => log(ok ? 'PASS' : 'FAIL', name)
const panel = page.locator('.panel.presets')
const text = page.locator('.panel.overlays').getByRole('textbox', { name: 'Texto' })
const shown = (name) => page.locator('.panel.overlays').getByLabel(`Mostrar ${name}`).isChecked()
const load = (name) => panel.getByRole('button', { name: new RegExp(`^${name}`) }).first().click()
const diff = (a, b) => { let m = 0; for (let k = 0; k < a.length; k += 4) m += Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); return m / (a.length / 4) / 3 }
const picture = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => {
  const c = document.createElement('canvas'); c.width = 480; c.height = 270
  const x = c.getContext('2d'); x.drawImage(document.querySelector('.stage canvas'), 0, 0, 480, 270)
  const d = x.getImageData(0, 0, 480, 270).data
  let lit = 0, white = 0
  for (let i = 0; i < d.length; i += 4) { if (Math.max(d[i], d[i + 1], d[i + 2]) > 40) lit++; if (Math.min(d[i], d[i + 1], d[i + 2]) > 225) white++ }
  r({ lit: +(lit / 1296).toFixed(1), white: +(white / 1296).toFixed(1), img: c.toDataURL('image/jpeg', 0.85) })
})))

const SCENES = [
  { name: 'Deriva', columns: 4, settle: 9500 },
  { name: 'Club', columns: 4, settle: 2500 },
  { name: 'Canción', columns: 4, settle: 5500 },
  { name: 'Cartel', columns: 3, pages: 2, settle: 6500 },
]

await page.locator('.panel.overlays').getByLabel('Mostrar Texto').check()
await text.fill('Mío')
await page.waitForTimeout(800)

async function round(label) {
  const cells = []
  for (const s of SCENES) {
    await load(s.name)
    for (let p = 0; p < (s.pages ?? 1); p++) {
      if (p) await page.keyboard.press('.')
      for (let c = 1; c <= s.columns; c++) {
        await page.keyboard.press(String(c))
        await page.waitForTimeout(s.settle)
        const a = await grab(page)
        await page.waitForTimeout(1000)
        const b = await grab(page)
        const { img, ...light } = await picture()
        const m = { ...light, mean: stats(b).mean, motion: +diff(a, b).toFixed(2) }
        cells.push({ name: `${s.name} ${p + 1}·${c}`, img })
        log(m.lit > 2 && m.white < 25 && m.motion > 0.05 ? 'PASS' : 'FAIL', label, s.name, `${p + 1}·${c}`, JSON.stringify(m))
      }
    }
  }
  const sheet = await page.context().newPage()
  await sheet.setViewportSize({ width: 1940, height: 1500 })
  await sheet.setContent(`<body style="margin:0;background:#222;color:#fff;font:13px sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:4px">${cells.map((c) => `<div><img src="${c.img}" style="width:100%;display:block">${c.name}</div>`).join('')}</body>`)
  await sheet.waitForTimeout(300)
  writeFileSync(join(OUT, `examples-${label}-${kind}.png`), await sheet.screenshot())
  await sheet.close()
}

await load('Deriva')
check('an ambience leaves the text of the user', (await text.inputValue()) === 'Mío' && (await shown('Texto')))
await load('Cartel')
check('the poster brings its own', (await text.inputValue()) === 'Empezamos en breve' && (await shown('Texto')))
const shaders = () => page.locator('.panel.shaders').getByRole('button', { name: 'Borrar Flujo de ruido' }).count()
check('and its shader', (await shaders()) === 1)
await page.waitForTimeout(800)
await page.keyboard.press('Control+z')
await page.waitForTimeout(300)
check('Ctrl Z brings the text back', (await text.inputValue()) === 'Mío')
await load('Cartel')
check('the shader is not repeated', (await shaders()) === 1)
await load('Canción')
check('the song shows title and lyrics', (await shown('Título de la canción')) && (await shown('Letra sincronizada').catch(() => shown('Letra'))) && !(await shown('Texto')))

await load('Cartel')
await load('Club')
check('the text of the poster goes with it', !(await shown('Texto')))

await round('silence')
log('playing:', await loadTrack(page))
const repeat = page.getByRole('button', { name: /^Repetir:/ }).first()
for (let k = 0; k < 3 && !/pista/.test((await repeat.getAttribute('aria-label')) ?? ''); k++) await repeat.click()
await round('sound')
check('still playing at the end', (await page.getByRole('button', { name: 'Pausa', exact: true }).count()) > 0)

log('errors:', errors.length ? '\n  ' + errors.join('\n  ') : 'none')
await browser.close()
