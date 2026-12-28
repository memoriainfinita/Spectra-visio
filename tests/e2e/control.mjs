// External control: the real bridge (tools/bridge) with OSC and HTTP moving the app, its
// state coming back, orders through a fake OBS, and both switches off by default.
import { createSocket } from 'node:dgram'
import { open, APP } from './lib.mjs'
import { startFakeObs } from './obs-fake.mjs'
import { startBridge } from '../../tools/bridge/server.mjs'
import { writeMessage, readPacket } from '../../tools/bridge/osc.mjs'

const kind = process.argv[2] ?? 'firefox'
const log = (...a) => console.log(`[${kind}]`, ...a)
const check = (name, ok) => log(ok ? 'PASS' : 'FAIL', name)
const OBS_PORT = 4458
const PORT = 8191
const replies = []
const back = createSocket('udp4')
back.on('message', (b) => replies.push(...readPacket(b)))
await new Promise((r) => back.bind(0, '127.0.0.1', r))
const bridge = await startBridge({ port: PORT, oscPort: 0, origins: [new URL(APP).origin], reply: { host: '127.0.0.1', port: back.address().port } })
const obs = await startFakeObs(OBS_PORT, '')
const { browser, page, errors } = await open(kind)
const udp = createSocket('udp4')
const osc = async (address, ...args) => {
  udp.send(writeMessage(address, ...args), bridge.oscPort, '127.0.0.1')
  await page.waitForTimeout(500)
}
const http = async (path, init) => {
  const r = await fetch(`http://127.0.0.1:${PORT}${path}`, init)
  await page.waitForTimeout(500)
  return r
}
const state = async () => (await http('/visio/state')).json()

const section = page.locator('.settings-control')
const bridgeSwitch = section.getByRole('switch', { name: 'Órdenes por OSC y HTTP' })
const obsSwitch = section.getByRole('switch', { name: 'Órdenes por OBS' })
check('both off at first', !(await bridgeSwitch.isChecked()) && !(await obsSwitch.isChecked()))
check('nothing connects by itself', (await http('/visio/state')).status === 503)

await section.getByLabel('Dirección del puente').fill(`ws://127.0.0.1:${PORT}`)
await section.getByRole('button', { name: 'Guardar' }).click()
await bridgeSwitch.click()
await page.waitForTimeout(1000)
check('connected to the bridge', (await section.textContent()).includes('Conectado al puente'))

await osc('/visio/scene', 'club')
let s = await state()
check('a scene by its name', s.columns[0] === 'Entrada' && s.layers.length === 3)
await osc('/visio/column', 3)
await page.waitForTimeout(1500)
s = await state()
check('a column launches on every layer', s.layers.every((l) => l.column === 3))
await osc('/visio/clip', 2, 1)
await page.waitForTimeout(1500)
s = await state()
check('a clip on its layer only', s.layers[1].column === 1 && s.layers[0].column === 3)
await osc('/visio/clip', 2, 9)
check('an empty cell launches nothing', (await state()).layers[1].column === 1)
await osc('/visio/layer/2/opacity', 0.25)
await osc('/visio/knob/3', 0.75)
await osc('/visio/crossfader', 0.125)
s = await state()
check('opacity, knob and crossfader', s.layers[1].opacity === 0.25 && s.knobs[2].value === 0.75 && s.crossfader === 0.125)
check('the crossfader moves in the app', Math.abs(Number(await page.locator('.perform-bar input[type=range]').first().inputValue()) - 0.125) < 0.02)

const off = page.locator('.perform-bar').getByRole('button', { name: 'Apagón', exact: true })
await osc('/visio/blackout', 1)
await osc('/visio/blackout', 1)
check('blackout on, twice is on', (await off.getAttribute('aria-pressed')) === 'true' && (await state()).blackout)
await http('/visio/blackout/0')
check('blackout off by HTTP', !(await state()).blackout)
const rec = await http('/visio/action/record')
check('recording does not start', rec.status === 200 && (await page.locator('.panel.output').getByRole('button', { name: /Detener|Parar/ }).count()) === 0)

await http('/visio/scene/Cartel')
await http('/visio/page/2')
s = await state()
check('page 2', s.page === 2 && s.pages === 2)
const text = page.locator('.panel.overlays').getByRole('textbox', { name: 'Texto' })
await http('/visio/text', { method: 'POST', body: 'Descanso de 10 min' })
check('text on screen', (await text.inputValue()) === 'Descanso de 10 min' && (await page.locator('.panel.overlays').getByLabel('Mostrar Texto').isChecked()))
await osc('/visio/text', '')
check('empty text hides it', !(await page.locator('.panel.overlays').getByLabel('Mostrar Texto').isChecked()))
check('the last order is shown', (await section.textContent()).includes('/visio/text'))
check('the state comes back as OSC', replies.some((m) => m.address === '/visio/crossfader' && m.args[0] === 0.125) && replies.some((m) => m.address === '/visio/blackout' && m.args[0] === 1))

// Through OBS.
const out = page.locator('.panel.output')
await out.getByText('Conexión', { exact: true }).click()
await out.getByLabel('Dirección', { exact: true }).fill(`ws://127.0.0.1:${OBS_PORT}`)
await out.getByRole('button', { name: 'Guardar y conectar' }).click()
await out.getByLabel('Enviar a OBS').check()
await page.waitForTimeout(1000)
const viaObs = async (address, ...args) => {
  obs.broadcast({ visio: { address, args } })
  await page.waitForTimeout(500)
}
await viaObs('/visio/blackout', 1)
check('OBS orders ignored while off', !(await state()).blackout)
await obsSwitch.click()
await page.waitForTimeout(300)
await viaObs('/visio/blackout', 1)
check('OBS orders taken once on, without reconnecting', (await state()).blackout && obs.stats.identified === 1)
await viaObs('/visio/blackout', 0)
obs.broadcast({ other: 1 })
obs.broadcast(null)

// Kept, and back by itself when the bridge returns.
await page.reload()
await page.waitForSelector('.stage canvas')
await page.waitForTimeout(1500)
check('after a reload it connects again', (await http('/visio/state')).status === 200)
await bridge.close()
await page.waitForTimeout(500)
const again = await startBridge({ port: PORT, oscPort: 0, origins: [new URL(APP).origin] })
await page.waitForTimeout(4000)
check('it finds the bridge again', (await http('/visio/state')).status === 200)

// A refused connection leaves its line in the console: only those are expected.
const real = errors.filter((e) => !e.includes(String(PORT)) && !/WebSocket/i.test(e))
log('errors:', real.length ? '\n  ' + real.join('\n  ') : 'none')
udp.close()
back.close()
await browser.close()
await again.close()
await obs.close()
