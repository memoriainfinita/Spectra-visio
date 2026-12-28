import { createStore } from '../core/store'
import { normalizeScene } from '../engine/scene/scene'
import { NotAShow, SHOW_EXT, buildShow, cleanShowName, mergeShaders, parseShow, renameShaders, safeName, usedShaders, type Show, type ShowFiles, type ShowSource } from '../engine/show/show'
import { MAX_SHOW_BYTES, packShow, unpackShow } from '../engine/show/zip'
import { translate, type MessageKey, type Params } from '../i18n'
import { notify } from './notices'
import { logoStore, removeLogo, setLogo } from './overlays'
import { sceneStore, showPage } from './scene'
import { settingsStore } from './settings'
import { shadersStore } from './shaders'
import { offerUndo } from './undoable'
import { inputOf, inputsStore, openVisualFile, openVisualUrl, setSourceSound, setSourceVolume, sourceFile, startTv, stopVisualInput } from './visualInput'

// Saving and opening a whole show: the scene with its overlays, the shaders it uses, the
// logo, the MIDI assignments and the visual source of each layer. Not in it: the music and
// its list, the keys, the settings, the layouts and the OBS password.

// Packing or opening one, for the interface to wait.
export const showBusy = createStore(false)

const say = (key: MessageKey, params?: Params) => translate(settingsStore.get().lang, key, params)

interface OpenSource {
  source: ShowSource
  file: File | null
}

// The sources of the layers now, with the file of those opened from one.
function sourcesNow(): OpenSource[] {
  return sceneStore.get().layers.flatMap((l) => {
    const s = inputOf(l.id)
    if (s.kind === 'none') return []
    const file = sourceFile(l.id)
    return [{ source: { layer: l.id, kind: s.kind, name: s.name, url: s.url, page: s.page, type: file?.type ?? '', media: null, sound: s.sound, volume: s.volume }, file }]
  })
}

// Bytes of the files the show can include.
export const mediaBytes = (): number => sourcesNow().reduce((n, s) => n + (s.file?.size ?? 0), 0)
// Room left for the rest of the show.
export const mediaFits = (bytes: number): boolean => bytes < MAX_SHOW_BYTES * 0.95

const bytesOf = async (b: Blob) => new Uint8Array(await b.arrayBuffer())
const fileOf = (data: Uint8Array, name: string, type: string) => new File([data as Uint8Array<ArrayBuffer>], name, { type })

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  // A big one takes the browser a while to copy.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function saveShow(name: string, withMedia: boolean): Promise<void> {
  const clean = cleanShowName(name)
  if (!clean || showBusy.get()) return
  showBusy.set(true)
  try {
    const scene = sceneStore.get()
    const now = sourcesNow()
    const media = new Map<string, Uint8Array>()
    if (withMedia) for (const { source, file } of now) if (file) media.set(source.layer, await bytesOf(file))
    const logo = logoStore.get()
    const files = buildShow(
      {
        name: clean,
        scene,
        shaders: usedShaders(scene, shadersStore.get()),
        midi: settingsStore.get().midi.map,
        sources: now.map((s) => s.source),
        logo: logo.blob ? { name: logo.name, type: logo.blob.type, data: await bytesOf(logo.blob) } : null,
      },
      media,
      new Date().toISOString(),
    )
    download(await packShow(files), safeName(clean, 'show') + SHOW_EXT)
  } catch {
    // A file moved or deleted since it was opened, or no memory for all of it.
    notify(say('show.saveFailed'))
  } finally {
    showBusy.set(false)
  }
}

// One `.spectra.zip`, or the files of the folder unpacked.
export async function openShow(list: File[]): Promise<void> {
  if (!list.length || showBusy.get()) return
  showBusy.set(true)
  try {
    if (list.reduce((n, f) => n + f.size, 0) > MAX_SHOW_BYTES) throw new RangeError('too big')
    let files: ShowFiles = {}
    if (list.length === 1 && !list[0].webkitRelativePath) files = await unpackShow(await bytesOf(list[0]))
    else for (const f of list) files[f.webkitRelativePath || f.name] = await bytesOf(f)
    await applyShow(parseShow(files))
  } catch (err) {
    notify(say(err instanceof RangeError ? 'show.tooBig' : err instanceof NotAShow ? 'show.invalid' : 'show.openFailed'))
  } finally {
    showBusy.set(false)
  }
}

let next = 0

async function applyShow(show: Show): Promise<void> {
  const before = { scene: sceneStore.get(), midi: settingsStore.get().midi.map, logo: logoStore.get(), sources: sourcesNow() }
  const { add, renamed } = mergeShaders(shadersStore.get(), show.shaders, () => `s${Date.now().toString(36)}w${++next}`)
  // Before the scene is checked: visualizations that are not known are dropped from it.
  if (add.length) shadersStore.set((l) => [...l, ...add])

  stopSources()
  sceneStore.set(normalizeScene(renameShaders(show.scene, renamed)))
  showPage(0)
  setMidiMap(renameShaders(show.midi, renamed))
  if (show.logo) await setLogo(fileOf(show.logo.data, show.logo.name || 'logo', show.logo.type))
  else removeLogo()

  const missing = openSources(show.sources.map((source) => ({ source, file: source.media ? fileOf(show.media[source.media], source.name, source.type) : null })))
  offerUndo(missing.length ? 'show.openedMissing' : 'show.opened', { name: show.name, list: missing.join(', ') }, () => {
    stopSources()
    sceneStore.set(before.scene)
    setMidiMap(before.midi)
    if (before.logo.blob) void setLogo(new File([before.logo.blob], before.logo.name, { type: before.logo.blob.type }))
    else removeLogo()
    const added = new Set(add.map((u) => u.id))
    if (added.size) shadersStore.set((l) => l.filter((u) => !added.has(u.id)))
    openSources(before.sources)
  })
}

const setMidiMap = (map: Show['midi']) => settingsStore.set((s) => ({ ...s, midi: { ...s.midi, map } }))

function stopSources(): void {
  for (const layer of Object.keys(inputsStore.get())) stopVisualInput(layer)
}

// Opens each source on its layer. Returns the ones that need the user: a camera is never
// switched on by a file, and a video that was not included has to be chosen again.
function openSources(list: OpenSource[]): string[] {
  const missing: string[] = []
  const layers = sceneStore.get().layers
  for (const { source: s, file } of list) {
    const i = layers.findIndex((l) => l.id === s.layer)
    if (i < 0) continue
    let opening: Promise<void> | null = null
    if (file) opening = openVisualFile(file, s.layer, false)
    else if (s.url && s.kind === 'tv') opening = startTv(s.url, s.name, s.layer, false)
    else if (s.url && (s.kind === 'video' || s.kind === 'image')) opening = openVisualUrl(s.url, s.kind, s.name, s.page, s.layer, false)
    if (!opening) {
      missing.push(say(s.kind === 'camera' ? 'show.missingCamera' : 'show.missingFile', { name: s.name, n: i + 1 }))
      continue
    }
    void opening.then(() => {
      if (inputOf(s.layer).kind !== s.kind) return
      setSourceVolume(s.volume, s.layer)
      if (s.sound) setSourceSound(true, s.layer)
    })
  }
  return missing
}
