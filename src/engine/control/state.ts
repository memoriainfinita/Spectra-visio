import type { SceneState } from '../scene/scene'

// What the app tells of itself, for a surface to show where things are. Counted from 1, as
// the orders are; 0 is none.

export interface ControlState {
  layers: { opacity: number; column: number }[]
  columns: string[]
  page: number
  pages: number
  crossfader: number
  knobs: { name: string; value: number }[]
  blackout: boolean
  freeze: boolean
  strobe: boolean
}

const round = (v: number) => Math.round(v * 1000) / 1000

export function controlState(scene: SceneState, live: { blackout: boolean; freeze: boolean; strobe: boolean }, page: number, pages: number): ControlState {
  return {
    layers: scene.layers.map((l) => ({ opacity: round(l.opacity), column: l.active === null ? 0 : l.active + 1 })),
    columns: [...scene.columns],
    page: page + 1,
    pages,
    crossfader: round(scene.crossfade),
    knobs: scene.knobs.map((k) => ({ name: k.name, value: round(k.value) })),
    blackout: live.blackout,
    freeze: live.freeze,
    strobe: live.strobe,
  }
}
