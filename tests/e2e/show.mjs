// A whole show: saved with an image, a video, a shader, the logo and a text; opened in a clean
// browser from the zip and from the folder; undone with the notice; and files that are not
// one, refused without touching anything.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { unzipSync, zipSync } from 'fflate'
import { open, pickLayer, sourceBox, FIXTURES, OUT } from './lib.mjs'

const kind = process.argv[2] ?? 'firefox'
const log = (...a) => console.log(`[${kind}]`, ...a)
const check = (name, ok) => log(ok ? 'PASS' : 'FAIL', name)
const text = (d) => new TextDecoder().decode(d)

const ui = (page) => {
  const panel = page.locator('.panel.presets')
  const ov = page.locator('.panel.overlays')
  return {
    panel,
    ov,
    choose: async (button, files) => {
      const chooser = page.waitForEvent('filechooser')
      await button.click()
      await (await chooser).setFiles(files)
      await page.waitForTimeout(1500)
    },
    openZip: panel.getByRole('button', { name: 'Abrir show' }),
    openFolder: panel.getByRole('button', { name: 'Abrir carpeta' }),
    notice: () => page.locator('.notices p').first().textContent({ timeout: 3000 }).catch(() => ''),
    source: async (n) => {
      await pickLayer(page, n)
      return sourceBox(page).getByRole('status').textContent()
    },
    visual: async (n) => {
      await pickLayer(page, n)
      return page.locator('.layer.selected .layer-pick').textContent()
    },
    words: () => ov.getByRole('textbox', { name: 'Texto' }).inputValue(),
    logo: () => ov.locator('fieldset').filter({ hasText: 'Logo o imagen' }).textContent(),
    shaders: () => page.locator('.panel.shaders').getByRole('button', { name: 'Borrar Túnel de espectro' }).count(),
  }
}

// Made in one browser.
const a = await open(kind)
const m = ui(a.page)
await a.page.locator('.panel.shaders').getByRole('button', { name: 'Copiar Túnel de espectro a tus shaders' }).click()
await a.page.waitForTimeout(500)
await pickLayer(a.page, 1)
await m.choose(sourceBox(a.page).getByRole('button', { name: 'Imagen o vídeo' }), join(FIXTURES, 'test-image.png'))
await pickLayer(a.page, 2)
await m.choose(sourceBox(a.page).getByRole('button', { name: 'Imagen o vídeo' }), join(FIXTURES, 'test-video.webm'))
await a.page.locator('.panel.visuals').getByRole('button', { name: 'Añadir capa' }).click()
await a.page.locator('.panel.browser').getByRole('button', { name: /^Poner Túnel de espectro/ }).click()
await m.ov.getByRole('textbox', { name: 'Texto' }).fill('Hola, show')
await m.choose(m.ov.getByRole('button', { name: 'Elegir imagen' }), join(FIXTURES, 'test-image.png'))
log('made: sources', await m.source(1), '|', await m.source(2), '| third layer', await m.visual(3), '| logo', (await m.logo()).includes('test-image.png'))
check('it says what the files weigh', /Incluir vídeos e imágenes \([\d.]+ MB\)/.test(await m.panel.textContent()))
const save = async (name) => {
  await m.panel.getByLabel('Nombre del show').fill(name)
  const d = a.page.waitForEvent('download')
  await m.panel.getByRole('button', { name: 'Guardar show' }).click()
  const file = await d
  const path = join(OUT, `${kind}-${file.suggestedFilename()}`)
  await file.saveAs(path)
  return path
}
const whole = await save('Gira 2027')
check('file name', whole.endsWith('Gira 2027.spectra.zip'))
const files = unzipSync(readFileSync(whole))
log('inside:', Object.keys(files).join(', '))
check('media, shader, logo and scene inside', ['show.json', 'visio/scene.json', 'visio/logo.png', 'media/test-image.png', 'media/test-video.webm'].every((p) => files[p]) && Object.keys(files).some((p) => /^visio\/shaders\/.*\.glsl$/.test(p)))
check('no password, keys or settings', !/password|"keys"/.test(Object.entries(files).filter(([p]) => p.endsWith('.json')).map(([, d]) => text(d)).join()))
await m.panel.getByLabel(/Incluir vídeos e imágenes/).uncheck()
const bare = await save('Sin medios')
check('without the files when unticked', !Object.keys(unzipSync(readFileSync(bare))).some((p) => p.startsWith('media/')))
log('errors:', a.errors.length ? '\n  ' + a.errors.join('\n  ') : 'none')
await a.browser.close()

// Opened in another, clean one.
const b = await open(kind)
const o = ui(b.page)
const layers = () => b.page.locator('.panel.visuals .layer').count()
const opened = async (label) => {
  check(`${label}: three layers, the third with the shader`, (await layers()) === 3 && (await o.visual(3)).includes('Túnel de espectro'))
  check(`${label}: the image and the video on their layers`, (await o.source(1)).includes('test-image.png') && (await o.source(2)).includes('test-video.webm'))
  check(`${label}: text, logo and shader`, (await o.words()) === 'Hola, show' && (await o.logo()).includes('test-image.png') && (await o.shaders()) === 1)
}
await o.choose(o.openZip, whole)
const said = await o.notice()
check('notice', said.startsWith('Show abierto: Gira 2027'))
await opened('zip')

// Undone while the notice is up: open again, to have a fresh one.
await o.choose(o.openZip, bare)
const lacks = await o.notice()
check('it says what has to be opened again', /Falta volver a abrir: .*test-image\.png en la capa 1.*test-video\.webm en la capa 2/.test(lacks))
check('the same shader is not added twice', (await o.shaders()) === 1)
await b.page.locator('.notices button').click()
await b.page.waitForTimeout(1500)
await opened('undone')

// What is not a show changes nothing.
const bad = join(OUT, 'bad.spectra.zip')
for (const [name, data] of [['text', Buffer.from('hello')], ['other zip', Buffer.from(zipSync({ 'a.txt': new Uint8Array(3) }))]]) {
  writeFileSync(bad, data)
  await o.choose(o.openZip, bad)
  check(`${name} refused`, (await o.notice()).includes('no es un show') && (await layers()) === 3)
}

// The folder unpacked.
const dir = join(OUT, `${kind}-folder`)
rmSync(dir, { recursive: true, force: true })
for (const [p, d] of Object.entries(files)) {
  mkdirSync(dirname(join(dir, p)), { recursive: true })
  writeFileSync(join(dir, p), d)
}
await b.page.locator('.panel.visuals').getByRole('button', { name: 'Añadir capa' }).click()
check('a change before the folder', (await layers()) === 4)
await o.choose(o.openFolder, dir)
await opened('folder')
rmSync(dir, { recursive: true, force: true })

log('errors:', b.errors.length ? '\n  ' + b.errors.join('\n  ') : 'none')
await b.browser.close()
