import { CURVES, SMOOTHING_MAX, normalizeSource, type Modulation } from '../modulation/modulation'
import { MAX_EFFECTS, getEffect } from '../effects/registry'
import { normalizeModulators, type SharedModulator } from '../modulation/shared'
import { emptyPanel, normalizePanel, type PanelControl } from './panel'
import { CLIP_COLUMNS, MAX_LAYERS, MAX_PAGES } from './limits'
import { LEVEL_KNOBS, PANEL_KNOBS, emptyKnobs, normalizeKnobs, normalizeVariations, type Knob, type Variation } from './knobs'
import { defaultOverlays, normalizeOverlays, type OverlaySettings } from '../overlay/settings'
import { clampParam, defaultParams, getVisual, paramsOf } from '../render/registry'
import type { ParamDef, Params } from '../render/visual'

// What is on screen, as in a VJ composition: a stack of layers, each blended onto the ones
// below with its opacity, the crossfader between the layers of side A and side B, and the
// effects applied to the result. Each layer keeps a row of clips to launch.

export const BLEND_MODES = ['normal', 'add', 'screen', 'multiply', 'difference', 'lighten'] as const
export type BlendMode = (typeof BLEND_MODES)[number]

// 2 added the effect chain, 3 the overlays, 4 the layer stack and the clips, 5 the knobs
// and the variations; clip and column names, the shared modulators and my panel came later, without
// a new version. Older scenes load as two layers, A and B, with the old blend on B.
export const SCENE_VERSION = 5

export { CLIP_COLUMNS, MAX_LAYERS, MAX_PAGES } from './limits'
export const SIDES = ['a', 'b'] as const
export type Side = (typeof SIDES)[number]
export const DEFAULT_VISUAL = 'kaleido'
// The visualization that shows the layer's visual input.
export const INPUT_VISUAL = 'media'

// Tweaks per visualization, kept when the layer switches away and back.
export interface VisualSettings {
  params: Params
  // Parameter id → modulations.
  mods: Record<string, Modulation[]>
}

// One entry of an effect chain. `id` tells two entries of the same effect apart, in the
// whole scene.
export interface EffectState extends VisualSettings {
  id: string
  type: string
  enabled: boolean
}

// What a clip holds, and a preset too: a visualization with its settings and the layer's effects.
export interface Clip {
  visual: string
  settings: VisualSettings
  effects: EffectState[]
  // 'beat' waits for the next beat; missing launches at once. Presets leave it out.
  launch?: LaunchMode
  // Given in the clip menu; missing shows the visualization's name.
  name?: string
}

export const LAUNCH_MODES = ['press', 'beat'] as const
export type LaunchMode = (typeof LAUNCH_MODES)[number]

export interface LayerState {
  // Stable while layers are added, removed and moved.
  id: string
  visual: string
  perVisual: Record<string, VisualSettings>
  opacity: number
  // How the layer is drawn onto the layers below.
  blend: BlendMode
  // Off: not drawn.
  bypass: boolean
  // While any layer is solo, only solo layers are drawn.
  solo: boolean
  // Side of the crossfader; null: the crossfader does not touch it.
  side: Side | null
  // Applied to this layer before it is blended.
  effects: EffectState[]
  // CLIP_COLUMNS cells for each page, the same on every layer; null is empty.
  clips: (Clip | null)[]
  // Column of the clip last launched on this layer; null after a change by hand.
  active: number | null
  // LEVEL_KNOBS knobs of its own, shown in the Inspector.
  knobs: Knob[]
}

export interface SceneState {
  version: typeof SCENE_VERSION
  // Bottom first.
  layers: LayerState[]
  // 0: side A at full and B hidden; 0.5: both at full; 1: B at full and A hidden.
  crossfade: number
  // Index of the layer the panels edit.
  selected: number
  // Composition effects, applied in order after the layers are blended.
  effects: EffectState[]
  // The layer whose visual source the composition effects read; '' is the topmost layer that has one.
  effectsSource: string
  // Seconds a layer takes to fade from one visualization to the next; 0 cuts.
  transition: number
  overlays: OverlaySettings
  // PANEL_KNOBS on the knob panel, LEVEL_KNOBS of the composition.
  knobs: Knob[]
  compKnobs: Knob[]
  variations: Variation[]
  // CLIP_COLUMNS names for each page; '' shows the number alone.
  columns: string[]
  // Shared modulators, each mapped onto any number of parameters.
  modulators: SharedModulator[]
  // My panel: PANEL_CELLS cells, each with a control or null.
  panel: (PanelControl | null)[]
}

export const TRANSITION_MAX = 10
export const CLIP_NAME_MAX = 40

// Spaces collapsed and trimmed, cut to CLIP_NAME_MAX.
export const cleanClipName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, CLIP_NAME_MAX)
export const emptyColumns = () => new Array<string>(CLIP_COLUMNS).fill('')
export const pageCount = (s: Pick<SceneState, 'columns'>) => Math.max(1, Math.ceil(s.columns.length / CLIP_COLUMNS))

// An empty page after the last one.
export function withPage(s: SceneState): SceneState {
  if (pageCount(s) >= MAX_PAGES) return s
  const cells = new Array<null>(CLIP_COLUMNS).fill(null)
  return { ...s, columns: [...s.columns, ...emptyColumns()], layers: s.layers.map((l) => ({ ...l, clips: [...l.clips, ...cells] })) }
}

// Page `page` (from 0) taken out, with its clips and names; the later ones move up. The last
// one left stays.
export function withoutPage(s: SceneState, page: number): SceneState {
  if (pageCount(s) <= 1 || page < 0 || page >= pageCount(s)) return s
  const from = page * CLIP_COLUMNS
  const to = from + CLIP_COLUMNS
  const cut = <T>(list: T[]) => [...list.slice(0, from), ...list.slice(to)]
  const layers = s.layers.map((l) => ({
    ...l,
    clips: cut(l.clips),
    active: l.active === null || l.active < from ? l.active : l.active < to ? null : l.active - CLIP_COLUMNS,
  }))
  return { ...s, columns: cut(s.columns), layers }
}

let seq = 0
// Unique enough across visits: time plus a counter.
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${++seq}`

export function newLayer(id: string, visual = DEFAULT_VISUAL, side: Side | null = null, columns = CLIP_COLUMNS): LayerState {
  return { id, visual, perVisual: {}, opacity: 1, blend: 'normal', bypass: false, solo: false, side, effects: [], clips: new Array(columns).fill(null), active: null, knobs: emptyKnobs(LEVEL_KNOBS) }
}

export function defaultScene(): SceneState {
  return {
    version: SCENE_VERSION,
    layers: [newLayer('l1', 'kaleido', 'a'), newLayer('l2', 'tunnel', 'b')],
    crossfade: 0,
    selected: 0,
    effects: [],
    effectsSource: '',
    transition: 1.5,
    overlays: defaultOverlays(),
    knobs: emptyKnobs(PANEL_KNOBS),
    compKnobs: emptyKnobs(LEVEL_KNOBS),
    variations: [],
    columns: emptyColumns(),
    modulators: [],
    panel: emptyPanel(),
  }
}

// The scene the app starts with, as it comes. The selected layer does not count: picking one
// changes nothing that is drawn.
export function isStartScene(scene: SceneState): boolean {
  const plain = (s: SceneState) => JSON.stringify({ ...s, selected: 0 })
  return scene.layers.length === 2 && plain(normalizeScene(scene)) === plain(normalizeScene(defaultScene()))
}

// How much of the layer is drawn, 0 to 1: opacity, bypass, solo and the crossfader.
export function layerAmount(scene: SceneState, i: number, opacity = scene.layers[i]?.opacity ?? 0): number {
  const l = scene.layers[i]
  if (!l || l.bypass || (!l.solo && scene.layers.some((x) => x.solo))) return 0
  const x = scene.crossfade
  const side = l.side === 'a' ? Math.min(1, 2 * (1 - x)) : l.side === 'b' ? Math.min(1, 2 * x) : 1
  return opacity * side
}

// Settings of `visual` in this layer: the current one unless told otherwise.
export function visualSettings(layer: LayerState, visual = layer.visual): VisualSettings {
  const saved = layer.perVisual[visual]
  if (saved) return saved
  const def = getVisual(visual)
  return { params: def ? defaultParams(def) : {}, mods: {} }
}

export function clipOf(layer: LayerState): Clip {
  return { visual: layer.visual, settings: visualSettings(layer), effects: layer.effects }
}

// Puts a clip on a layer. Its effects get new ids, so the same clip on two layers keeps
// two histories. `column` marks the layer as playing that cell.
export function applyClip(scene: SceneState, i: number, clip: Clip, column: number | null = null): SceneState {
  const l = scene.layers[i]
  if (!l || !getVisual(clip.visual)) return scene
  const layers = [...scene.layers]
  layers[i] = {
    ...l,
    visual: clip.visual,
    perVisual: { ...l.perVisual, [clip.visual]: clip.settings },
    effects: clip.effects.map((e) => ({ ...e, id: newId('fx') })),
    active: column,
  }
  return { ...scene, layers }
}

// --- Normalization of stored data ---

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown, min: number, max: number, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback)
const oneOf = <T>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback)

export function normalizeModulation(raw: unknown): Modulation | null {
  if (!isObj(raw) || typeof raw.id !== 'string') return null
  const source = normalizeSource(raw.source)
  if (!source) return null
  return {
    id: raw.id,
    source,
    amount: num(raw.amount, -1, 1, 0.5),
    curve: oneOf(raw.curve, CURVES, 'linear'),
    smoothing: num(raw.smoothing, 0, SMOOTHING_MAX, 0),
  }
}

// Parameters clamped to their ranges and modulations checked, against `defs`.
function normalizeSettings(defs: ParamDef[], raw: Record<string, unknown>): VisualSettings {
  const params: Params = Object.fromEntries(defs.map((p) => [p.id, p.default]))
  const mods: Record<string, Modulation[]> = {}
  const rawParams = isObj(raw.params) ? raw.params : {}
  const rawMods = isObj(raw.mods) ? raw.mods : {}
  for (const p of defs) {
    const v = rawParams[p.id]
    if (typeof v === 'number' && Number.isFinite(v)) params[p.id] = clampParam(p, v)
    const list = rawMods[p.id]
    if (Array.isArray(list)) {
      const valid = list.map(normalizeModulation).filter((m): m is Modulation => m !== null)
      if (valid.length) mods[p.id] = valid
    }
  }
  return { params, mods }
}

export function normalizeVisualSettings(visualId: string, raw: unknown): VisualSettings | null {
  const def = getVisual(visualId)
  if (!def || !isObj(raw)) return null
  return normalizeSettings(paramsOf(def), raw)
}

export function normalizeEffect(raw: unknown): EffectState | null {
  if (!isObj(raw) || typeof raw.id !== 'string' || typeof raw.type !== 'string') return null
  const def = getEffect(raw.type)
  if (!def) return null
  return { id: raw.id, type: raw.type, enabled: raw.enabled !== false, ...normalizeSettings(def.params, raw) }
}

// Unknown effects and repeated ids are dropped.
export function normalizeEffects(raw: unknown): EffectState[] {
  if (!Array.isArray(raw)) return []
  const out: EffectState[] = []
  for (const r of raw) {
    const e = normalizeEffect(r)
    if (e && !out.some((x) => x.id === e.id)) out.push(e)
    if (out.length === MAX_EFFECTS) break
  }
  return out
}

export function defaultEffectParams(type: string): Params {
  const def = getEffect(type)
  return def ? Object.fromEntries(def.params.map((p) => [p.id, p.default])) : {}
}

function normalizeClip(raw: unknown): Clip | null {
  if (!isObj(raw) || typeof raw.visual !== 'string') return null
  const settings = normalizeVisualSettings(raw.visual, isObj(raw.settings) ? raw.settings : {})
  if (!settings) return null
  const clip: Clip = { visual: raw.visual, settings, effects: normalizeEffects(raw.effects) }
  if (raw.launch === 'beat') clip.launch = 'beat'
  const name = typeof raw.name === 'string' ? cleanClipName(raw.name) : ''
  if (name) clip.name = name
  return clip
}

function normalizeLayer(raw: unknown, fallback: LayerState): LayerState {
  if (!isObj(raw)) return fallback
  const visual = typeof raw.visual === 'string' && getVisual(raw.visual) ? raw.visual : fallback.visual
  const perVisual: Record<string, VisualSettings> = {}
  if (isObj(raw.perVisual)) {
    for (const [id, v] of Object.entries(raw.perVisual)) {
      const s = normalizeVisualSettings(id, v)
      if (s) perVisual[id] = s
    }
  }
  const rawClips = Array.isArray(raw.clips) ? raw.clips : []
  const clips = Array.from({ length: fallback.clips.length }, (_, c) => normalizeClip(rawClips[c]))
  const active = typeof raw.active === 'number' && Number.isInteger(raw.active) && clips[raw.active] ? raw.active : null
  return {
    id: fallback.id,
    visual,
    perVisual,
    opacity: num(raw.opacity, 0, 1, fallback.opacity),
    blend: oneOf(raw.blend, BLEND_MODES, fallback.blend),
    bypass: raw.bypass === true,
    solo: raw.solo === true,
    side: raw.side === 'a' || raw.side === 'b' ? raw.side : raw.side === null ? null : fallback.side,
    effects: normalizeEffects(raw.effects),
    clips,
    active,
    knobs: fallback.knobs,
  }
}

// Scenes before version 4 had two layers, A and B, and one blend mode between them.
function legacyLayers(raw: Record<string, unknown>): LayerState[] {
  const d = defaultScene().layers
  const old = Array.isArray(raw.layers) ? raw.layers : []
  const a = normalizeLayer(isObj(old[0]) ? { ...old[0], side: 'a', blend: 'normal' } : null, d[0])
  const b = normalizeLayer(isObj(old[1]) ? { ...old[1], side: 'b', blend: raw.blend } : null, d[1])
  return [a, b]
}

// The layer the composition effects read: the one chosen if it has a source, none when the
// chosen one has lost it, and with no choice the topmost layer that has one.
export function effectsSourceLayer(scene: SceneState, hasSource: (layer: string) => boolean): string | null {
  if (scene.effectsSource) return scene.layers.some((l) => l.id === scene.effectsSource) && hasSource(scene.effectsSource) ? scene.effectsSource : null
  return scene.layers.findLast((l) => hasSource(l.id))?.id ?? null
}

export function normalizeScene(raw: unknown): SceneState {
  const d = defaultScene()
  if (!isObj(raw)) return d
  let layers: LayerState[]
  let list: unknown[] = []
  let columns = CLIP_COLUMNS
  // Version 4 is version 5 without knobs.
  if (raw.version === SCENE_VERSION || raw.version === 4) {
    list = Array.isArray(raw.layers) ? raw.layers.slice(0, MAX_LAYERS) : []
    // As many whole pages as the longest row takes.
    const longest = Math.max(1, ...[raw.columns, ...list.map((r) => (isObj(r) ? r.clips : null))].map((v) => (Array.isArray(v) ? v.length : 0)))
    columns = Math.min(MAX_PAGES, Math.ceil(longest / CLIP_COLUMNS)) * CLIP_COLUMNS
    const ids = new Set<string>()
    layers = []
    list.forEach((r, i) => {
      // Missing or repeated ids get a fresh one.
      let id = isObj(r) && typeof r.id === 'string' && r.id && !ids.has(r.id) ? r.id : `l${i + 1}`
      while (ids.has(id)) id += 'x'
      ids.add(id)
      layers.push(normalizeLayer(r, newLayer(id, DEFAULT_VISUAL, null, columns)))
    })
    if (!layers.length) {
      layers = d.layers
      columns = CLIP_COLUMNS
    }
  } else {
    layers = legacyLayers(raw)
  }
  // Knobs once every layer is known: destinations on missing layers go.
  const ids = new Set(layers.map((l) => l.id))
  layers = layers.map((l, i) => {
    const r = list[i]
    return { ...l, knobs: normalizeKnobs(isObj(r) ? r.knobs : null, LEVEL_KNOBS, ids) }
  })
  const selected = typeof raw.selected === 'number' && Number.isInteger(raw.selected) ? Math.max(0, Math.min(layers.length - 1, raw.selected)) : 0
  return {
    version: SCENE_VERSION,
    layers,
    crossfade: num(raw.crossfade, 0, 1, d.crossfade),
    selected,
    effects: normalizeEffects(raw.effects),
    effectsSource: typeof raw.effectsSource === 'string' && ids.has(raw.effectsSource) ? raw.effectsSource : '',
    transition: num(raw.transition, 0, TRANSITION_MAX, d.transition),
    overlays: normalizeOverlays(raw.overlays),
    knobs: normalizeKnobs(raw.knobs, PANEL_KNOBS, ids),
    compKnobs: normalizeKnobs(raw.compKnobs, LEVEL_KNOBS, ids),
    variations: normalizeVariations(raw.variations),
    columns: Array.from({ length: columns }, (_, c) => {
      const v = Array.isArray(raw.columns) ? raw.columns[c] : undefined
      return typeof v === 'string' ? cleanClipName(v) : ''
    }),
    modulators: normalizeModulators(raw.modulators, ids),
    panel: normalizePanel(raw.panel, ids),
  }
}
