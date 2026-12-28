import { normalizeMidi, type MidiSettings } from '../midi/midi'
import type { SceneState } from '../scene/scene'
import { USER_PREFIX, type ShaderFormat, type UserShader } from '../shaders/userVisual'

// A whole show as the files of a folder, sent around as `<name>.spectra.zip`. The folder is
// the ecosystem's: each piece keeps its own directory, `visio/` is this one's, and the ones
// of others are left alone. Here only the contents: `zip.ts` packs and unpacks them.

export const SHOW_FORMAT = 'spectra-show'
export const SHOW_VERSION = 1
export const SHOW_EXT = '.spectra.zip'
export const SHOW_NAME_MAX = 60

// Path inside the show → contents.
export type ShowFiles = Record<string, Uint8Array>

// The visual source of a layer. A file travels in `media`, when it is included; what came
// from the network carries its address; a camera, only which one it was.
export interface ShowSource {
  layer: string
  kind: 'camera' | 'video' | 'image' | 'tv'
  name: string
  url: string
  page: string
  // MIME type of the file.
  type: string
  media: string | null
  sound: boolean
  volume: number
}

export interface Show {
  name: string
  // Not checked yet: its shaders have to be known first.
  scene: unknown
  shaders: UserShader[]
  midi: MidiSettings['map']
  sources: ShowSource[]
  logo: { name: string; type: string; data: Uint8Array } | null
  // The files of `sources`, by their path.
  media: ShowFiles
}

export class NotAShow extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.slice(0, max) : '')
const text = new TextEncoder()
const json = (v: unknown) => text.encode(JSON.stringify(v, null, 2))

export const cleanShowName = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, SHOW_NAME_MAX)

// A name for a file on any system.
export function safeName(name: string, fallback: string): string {
  const clean = name
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}._ -]+/gu, '-')
    .replace(/^[.\s-]+|[.\s]+$/g, '')
    .slice(0, 100)
  return clean || fallback
}

const LOGO_EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif' }

// Shaders the scene names anywhere: on layers, clips, knobs or modulators.
export function usedShaders(scene: SceneState, all: readonly UserShader[]): UserShader[] {
  const s = JSON.stringify(scene)
  return all.filter((u) => s.includes(JSON.stringify(USER_PREFIX + u.id)))
}

// `media` holds the files to include, by layer.
export function buildShow(show: Omit<Show, 'media' | 'scene'> & { scene: SceneState }, media: ReadonlyMap<string, Uint8Array>, saved: string): ShowFiles {
  const files: ShowFiles = {}
  files['show.json'] = json({ format: SHOW_FORMAT, version: SHOW_VERSION, name: show.name, saved, pieces: ['visio'] })
  files['visio/scene.json'] = json(show.scene)
  files['visio/midi.json'] = json(show.midi)
  const taken = new Set<string>()
  // Two files with the same name are both kept.
  const free = (dir: string, name: string) => {
    const dot = name.lastIndexOf('.')
    const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, '']
    let path = `${dir}/${name}`
    for (let i = 2; taken.has(path.toLowerCase()); i++) path = `${dir}/${stem}-${i}${ext}`
    taken.add(path.toLowerCase())
    return path
  }
  files['visio/shaders/index.json'] = json(
    show.shaders.map(({ source, ...u }) => {
      const path = free('visio/shaders', `${safeName(u.name, 'shader').replace(/\.(fs|glsl)$/i, '')}.${u.format === 'isf' ? 'fs' : 'glsl'}`)
      files[path] = text.encode(source)
      return { ...u, file: path.slice('visio/shaders/'.length) }
    }),
  )
  files['visio/sources.json'] = json(
    show.sources.map((s) => {
      const data = media.get(s.layer)
      if (!data) return { ...s, media: null }
      const path = free('media', safeName(s.name, s.kind))
      files[path] = data
      return { ...s, media: path }
    }),
  )
  if (show.logo) {
    const file = `logo.${LOGO_EXT[show.logo.type] ?? 'img'}`
    files[`visio/${file}`] = show.logo.data
    files['visio/logo.json'] = json({ file, name: show.logo.name, type: show.logo.type })
  }
  return files
}

// The files counted from the folder `show.json` is in: a zip made by hand often has the
// folder itself inside. The shallowest one wins.
function fromRoot(files: ShowFiles): ShowFiles {
  const clean = Object.entries(files).map(([p, d]) => [p.replace(/\\/g, '/').replace(/^(\.?\/)+/, ''), d] as const)
  const heads = clean.map(([p]) => p).filter((p) => p === 'show.json' || p.endsWith('/show.json'))
  if (!heads.length) throw new NotAShow('no show.json')
  const root = heads.sort((a, b) => a.split('/').length - b.split('/').length)[0].slice(0, -'show.json'.length)
  return Object.fromEntries(clean.filter(([p]) => p.startsWith(root)).map(([p, d]) => [p.slice(root.length), d]))
}

function readJson(files: ShowFiles, path: string): unknown {
  if (!Object.hasOwn(files, path)) return undefined
  try {
    return JSON.parse(new TextDecoder().decode(files[path]))
  } catch {
    return undefined
  }
}

const KINDS: readonly ShowSource['kind'][] = ['camera', 'video', 'image', 'tv']

// Addresses are only followed over https.
function httpsUrl(v: unknown): string {
  const s = str(v)
  try {
    return new URL(s).protocol === 'https:' ? s : ''
  } catch {
    return ''
  }
}

export function parseShow(raw: ShowFiles): Show {
  const files = fromRoot(raw)
  const head = readJson(files, 'show.json')
  const scene = readJson(files, 'visio/scene.json')
  if (!isObj(head) || head.format !== SHOW_FORMAT || !isObj(scene)) throw new NotAShow('not a show with a visio piece')

  const shaders: UserShader[] = []
  const list = readJson(files, 'visio/shaders/index.json')
  for (const u of Array.isArray(list) ? list : []) {
    if (!isObj(u) || typeof u.id !== 'string' || !u.id || (u.format !== 'isf' && u.format !== 'shadertoy') || shaders.some((x) => x.id === u.id)) continue
    const path = `visio/shaders/${str(u.file)}`
    if (!Object.hasOwn(files, path)) continue
    shaders.push({ id: u.id, name: str(u.name, 60).trim() || u.id, format: u.format as ShaderFormat, source: new TextDecoder().decode(files[path]), added: typeof u.added === 'number' ? u.added : 0 })
  }

  const sources: ShowSource[] = []
  const media: ShowFiles = {}
  const from = readJson(files, 'visio/sources.json')
  for (const s of Array.isArray(from) ? from : []) {
    if (!isObj(s) || typeof s.layer !== 'string' || !KINDS.includes(s.kind as ShowSource['kind']) || sources.some((x) => x.layer === s.layer)) continue
    const path = str(s.media)
    const has = path.startsWith('media/') && Object.hasOwn(files, path)
    if (has) media[path] = files[path]
    sources.push({
      layer: s.layer,
      kind: s.kind as ShowSource['kind'],
      name: str(s.name, 300),
      url: httpsUrl(s.url),
      page: httpsUrl(s.page),
      type: str(s.type, 100),
      media: has ? path : null,
      sound: s.sound === true,
      volume: typeof s.volume === 'number' && Number.isFinite(s.volume) ? Math.max(0, Math.min(1, s.volume)) : 1,
    })
  }

  const l = readJson(files, 'visio/logo.json')
  const logoPath = isObj(l) ? `visio/${str(l.file)}` : ''
  const logo = isObj(l) && Object.hasOwn(files, logoPath) ? { name: str(l.name, 300), type: str(l.type, 100), data: files[logoPath] } : null
  return { name: cleanShowName(str(head.name)) || 'Show', scene, shaders, midi: normalizeMidi({ map: readJson(files, 'visio/midi.json') }).map, sources, logo, media }
}

// What to add to the shaders there are, and the ids that change: one with the same code is
// already here; one with the same id and other code comes in under a new id.
export function mergeShaders(here: readonly UserShader[], incoming: readonly UserShader[], newId: () => string): { add: UserShader[]; renamed: Map<string, string> } {
  const add: UserShader[] = []
  const renamed = new Map<string, string>()
  for (const u of incoming) {
    const all = [...here, ...add]
    const same = all.find((x) => x.source === u.source && x.format === u.format)
    if (same) {
      if (same.id !== u.id) renamed.set(u.id, same.id)
    } else if (all.some((x) => x.id === u.id)) {
      const id = newId()
      renamed.set(u.id, id)
      add.push({ ...u, id })
    } else add.push(u)
  }
  return { add, renamed }
}

// `value` with every mention of the renamed shaders changed: as a value, as a key (the
// settings kept per visualization) and inside the MIDI targets, which are JSON in a string.
export function renameShaders<T>(value: T, renamed: ReadonlyMap<string, string>): T {
  if (!renamed.size) return value
  const one = (s: string): string => {
    if (s.startsWith(USER_PREFIX)) {
      const id = renamed.get(s.slice(USER_PREFIX.length))
      return id ? USER_PREFIX + id : s
    }
    if (!s.startsWith('t:')) return s
    try {
      return `t:${JSON.stringify(walk(JSON.parse(s.slice(2))))}`
    } catch {
      return s
    }
  }
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return one(v)
    if (Array.isArray(v)) return v.map(walk)
    if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [one(k), walk(x)]))
    return v
  }
  return walk(value) as T
}
