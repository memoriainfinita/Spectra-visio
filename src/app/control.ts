import { createStore } from '../core/store'
import { parseCommand, readMessage, type Command } from '../engine/control/commands'
import { controlState } from '../engine/control/state'
import { DEMOS } from '../engine/scene/demos'
import { pageCount } from '../engine/scene/scene'
import { LANGS, translate } from '../i18n'
import { stopCrossfader } from './crossfader'
import { loadDemo } from './demos'
import { panelRef, turnKnobTo } from './knobs'
import { liveStore, runAction, toggleLive } from './live'
import { setOverlay } from './overlays'
import { launchClip, launchColumn, pageShown, pageStore, sceneStore, setCrossfade, setLayerOpacity, showPage } from './scene'
import { loadSavedScene, scenesStore } from './scenes'
import { settingsStore } from './settings'

// Control from other programs: orders that come through OBS or from the bridge
// (tools/bridge), and to the bridge what the app is doing, for surfaces that show it.

export type ControlStatus = 'off' | 'connecting' | 'on' | 'error'
// The connection to the bridge, and the last order carried out, for the settings.
export const controlStore = createStore<{ status: ControlStatus; last: string | null }>({ status: 'off', last: null })

const RETRY_MS = [1000, 2000, 5000, 10000]
const STATE_GAP_MS = 50
const MESSAGE_MAX = 64 * 1024

let socket: WebSocket | null = null
let retries = 0
let retryTimer = 0
let stateTimer = 0
let told = ''

function sceneByName(name: string): void {
  const same = (x: string) => x.toLowerCase() === name.toLowerCase()
  const saved = scenesStore.get().find((s) => same(s.name))
  if (saved) return loadSavedScene(saved.id)
  const demo = DEMOS.find((d) => LANGS.some((l) => same(translate(l, d.name))))
  if (demo) loadDemo(demo.id)
}

function run(c: Command): void {
  const s = sceneStore.get()
  switch (c.do) {
    case 'action':
      return runAction(c.id)
    case 'clip':
      if (s.layers[c.layer]?.clips[c.column]) launchClip(c.layer, c.column)
      return
    case 'column':
      if (c.column < s.columns.length) launchColumn(c.column)
      return
    case 'page':
      return showPage(c.page)
    case 'opacity':
      if (s.layers[c.layer]) setLayerOpacity(c.layer, c.value)
      return
    case 'crossfader':
      stopCrossfader()
      return setCrossfade(c.value)
    case 'knob':
      return turnKnobTo(panelRef(c.knob), c.value)
    case 'switch':
      if (liveStore.get()[c.key] !== c.on) toggleLive(c.key)
      return
    case 'scene':
      return sceneByName(c.name)
    case 'text':
      return setOverlay('text', { content: c.text, enabled: c.text.trim() !== '' })
  }
}

// An order from outside, already out of its envelope. Anything else is ignored.
export function takeOrder(raw: unknown): void {
  const m = readMessage(raw)
  const c = m && parseCommand(m)
  if (!m || !c) return
  run(c)
  const last = [m.address, ...m.args].join(' ').slice(0, 80)
  if (controlStore.get().last !== last) controlStore.set((s) => ({ ...s, last }))
}

// Through OBS: a custom event whose data is `{ visio: { address, args } }`.
export function takeObsEvent(data: unknown): void {
  if (settingsStore.get().control.obs) takeOrder((data as { visio?: unknown } | null)?.visio)
}

function tell(): void {
  stateTimer = 0
  if (socket?.readyState !== WebSocket.OPEN) return
  const s = sceneStore.get()
  const text = JSON.stringify({ state: controlState(s, liveStore.get(), pageShown(pageStore.get(), s), pageCount(s)) })
  if (text === told) return
  told = text
  socket.send(text)
}

const changed = () => {
  if (socket && !stateTimer) stateTimer = window.setTimeout(tell, STATE_GAP_MS)
}

export function initControl(): void {
  sceneStore.subscribe(changed)
  liveStore.subscribe(changed)
  pageStore.subscribe(changed)
  if (settingsStore.get().control.bridge) connect()
}

export function setControlObs(obs: boolean): void {
  settingsStore.set((s) => ({ ...s, control: { ...s.control, obs } }))
}

export function setControlBridge(bridge: boolean): void {
  settingsStore.set((s) => ({ ...s, control: { ...s.control, bridge } }))
  disconnect()
  if (bridge) connect()
}

export function setControlUrl(url: string): void {
  settingsStore.set((s) => ({ ...s, control: { ...s.control, url } }))
  if (!settingsStore.get().control.bridge) return
  disconnect()
  connect()
}

const setStatus = (status: ControlStatus) => controlStore.set((s) => ({ ...s, status }))

function disconnect(): void {
  clearTimeout(retryTimer)
  const s = socket
  socket = null
  retries = 0
  s?.close()
  setStatus('off')
}

function connect(): void {
  clearTimeout(retryTimer)
  setStatus('connecting')
  let s: WebSocket
  try {
    s = new WebSocket(settingsStore.get().control.url)
  } catch {
    // A malformed address.
    return setStatus('error')
  }
  socket = s
  s.onopen = () => {
    if (socket !== s) return
    retries = 0
    told = ''
    setStatus('on')
    tell()
  }
  s.onmessage = (e) => {
    if (socket !== s || typeof e.data !== 'string' || e.data.length > MESSAGE_MAX) return
    try {
      takeOrder(JSON.parse(e.data))
    } catch {
      // Not JSON.
    }
  }
  s.onclose = () => {
    if (socket !== s) return
    socket = null
    setStatus('error')
    retryTimer = window.setTimeout(connect, RETRY_MS[Math.min(retries++, RETRY_MS.length - 1)])
  }
}
