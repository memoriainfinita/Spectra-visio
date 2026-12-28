import type { BandRef, BeatRef, Curve, LfoShape, ModSource, Modulation, SYNC_RATES } from '../modulation/modulation'
import type { Params } from '../render/visual'
import { CLIP_COLUMNS } from './limits'
import type { Clip, EffectState, VisualSettings } from './scene'

// The pieces the example scenes and the factory presets are written with.

// Rows of the palette effect (src/engine/effects/palettes.ts).
export const PALETTE = { fire: 0, ice: 1, neon: 2, sunset: 3, forest: 4, ocean: 5, mono: 6, rainbow: 7 } as const

let seq = 0
// Ids are unique in a scene; a counter keeps loading the same demo twice apart.
export const uid = (prefix: string) => `${prefix}${Date.now().toString(36)}${++seq}`

// `rate` in cycles per beat, one of SYNC_RATES: any other would be read as 1.
export const lfo = (shape: LfoShape, rate: (typeof SYNC_RATES)[number]): ModSource => ({ kind: 'lfo', shape, rate, sync: true })
// Slower than the tempo allows: a cycle every `seconds`, on its own.
export const drift = (shape: LfoShape, seconds: number): ModSource => ({ kind: 'lfo', shape, rate: 1 / seconds, sync: false })
export const beat = (band: BeatRef = 'kick', decay = 250): ModSource => ({ kind: 'beat', band, decay })
export const band = (b: BandRef): ModSource => ({ kind: 'band', band: b })
export const mod = (source: ModSource, amount: number, curve: Curve = 'linear', smoothing = 0): Modulation => ({ id: uid('m'), source, amount, curve, smoothing })

export const settings = (params: Params = {}, mods: Record<string, Modulation[]> = {}): VisualSettings => ({ params, mods })
export const effect = (type: string, params: Params = {}, mods: Record<string, Modulation[]> = {}): EffectState => ({ id: uid('e'), type, enabled: true, ...settings(params, mods) })
export const clip = (visual: string, s: VisualSettings = settings(), extra: Partial<Clip> = {}): Clip => ({ visual, settings: s, effects: [], ...extra })
// A row of clips, filled up to whole pages.
export const row = (...list: (Clip | null)[]): (Clip | null)[] => Array.from({ length: Math.max(1, Math.ceil(list.length / CLIP_COLUMNS)) * CLIP_COLUMNS }, (_, i) => list[i] ?? null)

// A palette for a clip: the visualization is drawn in its colors, and the palette drifts slowly.
// `lift` moves dim drawings, such as thin lines, up to its brighter colors.
export const tint = (palette: number, lift = 0, amount = 1): EffectState => effect('palette', { palette, amount, offset: lift }, { offset: [mod(drift('sine', 16), 0.15)] })
