import type { Curve, ModSource } from '../modulation/modulation'
import type { ModDest, ModTarget, SharedModulator } from '../modulation/shared'
import { emptyKnobs, type Knob, type KnobDest, type KnobTarget } from './knobs'
import { uid } from './pieces'
import { defaultScene, newLayer, type BlendMode, type Clip, type EffectState, type LayerState, type SceneState, type Side, type VisualSettings } from './scene'

// The larger pieces the example scenes are written with.

export interface LayerSpec {
  visual: string
  blend?: BlendMode
  opacity?: number
  side?: Side | null
  settings?: VisualSettings
  effects?: EffectState[]
  clips?: (Clip | null)[]
  // Column of the clip it starts on.
  active?: number
}

export function layer(id: string, s: LayerSpec): LayerState {
  const base = newLayer(id, s.visual, s.side ?? null)
  return { ...base, blend: s.blend ?? 'normal', opacity: s.opacity ?? 1, effects: s.effects ?? [], perVisual: s.settings ? { [s.visual]: s.settings } : {}, clips: s.clips ?? base.clips, active: s.active ?? null }
}

export const fx = (owner: string, type: string, p: string, nth = 0): ModTarget => ({ kind: 'effect', owner, type, nth, param: p })
export const opacity = (layerId: string): ModTarget => ({ kind: 'opacity', layer: layerId })
export const dest = (target: KnobTarget, from = 0, to = 1): KnobDest => ({ target, from, to })
export const knobs = (n: number, list: Knob[]): Knob[] => [...list, ...emptyKnobs(n)].slice(0, n)
export const knob = (name: string, value: number, ...dests: KnobDest[]): Knob => ({ name, value, dests })
export const to = (target: ModTarget, amount: number): ModDest => ({ target, amount })
export const modulator = (name: string, source: ModSource, dests: ModDest[], curve: Curve = 'linear', smoothing = 0): SharedModulator => ({ id: uid('s'), name, source, curve, smoothing, dests })

// Not checked yet: a scene with a shader can only be once the shader is there.
export function build(parts: Partial<SceneState> & { layers: LayerState[] }): SceneState {
  return { ...defaultScene(), ...parts }
}
