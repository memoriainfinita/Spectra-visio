import type { Lang } from '../../i18n'
import { defaultOverlays } from '../overlay/settings'
import type { Params } from '../render/visual'
import { COMP, PANEL_KNOBS } from './knobs'
import { CLIP_COLUMNS } from './limits'
import { PALETTE, band, beat, clip, drift, effect, lfo, mod, row, settings, tint, uid } from './pieces'
import { build, dest, fx, knob, knobs, layer, modulator, opacity, to } from './sceneParts'
import type { Clip, EffectState, SceneState } from './scene'

// The example scenes other than the show: each one a place of its own, for a use, and not the
// demonstration of a function.

// The id an example shader gets among the user's when a scene brings it, and the
// visualization it is there.
export const exampleShaderId = (id: string) => `example-${id}`
const exampleShader = (id: string) => `user:${exampleShaderId(id)}`

const P = PALETTE
// Column names in one language.
const say = (lang: Lang, es: string[], en: string[]) => (lang === 'es' ? es : en)
const withFx = (c: Clip, ...effects: EffectState[]): Clip => ({ ...c, effects })
const again = (c: Clip) => c.effects.map((e) => ({ ...e, id: uid('e') }))
// Column names filled up to whole pages.
const names = (list: string[]) => Array.from({ length: Math.ceil(list.length / CLIP_COLUMNS) * CLIP_COLUMNS }, (_, i) => list[i] ?? '')

// Ambience: nothing jumps. A wash of color, lines or shapes over it and dust in front, all of
// them breathing at their own pace, with fades of eight seconds between columns.
function driftScene(lang: Lang): SceneState {
  const [a, b, c] = [uid('l'), uid('l'), uid('l')]
  const wash = (palette: number, scale: number) => withFx(clip('plasma', settings({ scale, speed: 0.2 }, { scale: [mod(drift('sine', 40), 0.12)] })), effect('color', { contrast: 1.6, brightness: -0.25 }), tint(palette))
  const dust = (palette: number, warp: number) => withFx(clip('starfield', settings({ particles: 1100, warp, speed: 0.35 })), effect('trails', { length: 0.8 }), tint(palette, 0.35))
  const col = {
    a: [wash(P.ocean, 0.6), wash(P.ice, 0.4), wash(P.forest, 0.8), wash(P.sunset, 0.5)],
    b: [
      withFx(clip('ribbons', settings({ rows: 4, speed: 0.3 }, { amplitude: [mod(drift('sine', 18), 0.35)] })), effect('trails', { length: 2.2 }), tint(P.ocean, 0.3)),
      withFx(clip('radialWave', settings({ rings: 5, gain: 0.6, speed: 0.4 })), effect('feedback', { length: 1.6, zoom: 0.25, rotation: 4 }), tint(P.ice, 0.1)),
      withFx(clip('orbitals', settings({ particles: 120, speed: 0.3 })), effect('trails', { length: 2.4 }), tint(P.forest, 0.35)),
      withFx(clip('polygons', settings({ sides: 6, rings: 6, speed: 0.25 })), effect('trails', { length: 1.6 }), tint(P.sunset, 0.25)),
    ],
    c: [dust(P.ocean, 0.2), dust(P.ice, 0.5), dust(P.forest, 0.2), dust(P.sunset, 0.3)],
  }
  const light = fx(COMP, 'bloom', 'strength')
  const [breath, sway, glow, depth] = say(lang, ['Respiración', 'Vaivén', 'Luz', 'Fondo'], ['Breath', 'Sway', 'Light', 'Backdrop'])
  return build({
    layers: [
      layer(a, { visual: 'plasma', opacity: 0.45, clips: row(...col.a), active: 0, settings: col.a[0].settings, effects: again(col.a[0]) }),
      layer(b, { visual: 'ribbons', blend: 'screen', opacity: 0.8, clips: row(...col.b), active: 0, settings: col.b[0].settings, effects: again(col.b[0]) }),
      layer(c, { visual: 'starfield', blend: 'screen', opacity: 0.6, clips: row(...col.c), active: 0, settings: col.c[0].settings, effects: again(col.c[0]) }),
    ],
    transition: 8,
    columns: names(say(lang, ['Marea', 'Escarcha', 'Bosque', 'Ocaso'], ['Tide', 'Frost', 'Forest', 'Dusk'])),
    effects: [effect('bloom', { threshold: 0.45, strength: 0.6, radius: 3 })],
    modulators: [modulator(breath, drift('sine', 26), [to(opacity(a), 0.15), to(light, 0.15)]), modulator(sway, drift('sine', 17), [to(opacity(b), -0.3), to(opacity(c), 0.2)])],
    knobs: knobs(PANEL_KNOBS, [knob(glow, 0.2, dest(light, 0, 1)), knob(depth, 0.45, dest(opacity(a), 0, 1))]),
  })
}

// A set to play live: everything goes with the kick. Two sides for the crossfader and a layer
// of accents over both, columns that come in on the beat, and My panel with what a hand needs.
function clubScene(lang: Lang): SceneState {
  const [a, b, c] = [uid('l'), uid('l'), uid('l')]
  const hit = (decay = 250) => beat('kick', decay)
  const onBeat = (x: Clip): Clip => ({ ...x, launch: 'beat' })
  const col = {
    a: [
      withFx(clip('tunnel', settings({ rings: 22, twist: 1.6, speed: 1.4, intensity: 1.4 }, { rings: [mod(hit(400), 0.4)] })), effect('feedback', { length: 0.35, zoom: 0.9, rotation: 0 }), tint(P.neon, 0.15)),
      withFx(clip('bars', settings({ bars: 64, gap: 0.3, layout: 1, sensitivity: 0.8, intensity: 0.7 })), tint(P.neon)),
      withFx(clip('polygons', settings({ sides: 3, rings: 10, speed: 1.4 }, { sides: [mod(lfo('square', 0.25), 0.35)] })), effect('kaleido', { segments: 8, rotation: 30 }), tint(P.fire, 0.15)),
      withFx(clip('warpTunnel', settings({ tiles: 18, speed: 2 }, { twist: [mod(lfo('sine', 0.25), 0.4)] })), effect('color', { contrast: 1.4 }), tint(P.rainbow)),
    ],
    b: [
      withFx(clip('gridWarp', settings({ density: 1.2, warp: 0.8, sensitivity: 0.7 }, { warp: [mod(hit(300), 0.3)] })), tint(P.neon, 0.1)),
      withFx(clip('radialBars', settings({ bars: 90, radius: 0.22, rotation: 0.4, sensitivity: 0.7, intensity: 0.7 }, { radius: [mod(hit(200), 0.15)] })), tint(P.neon)),
      withFx(clip('cells', settings({ scale: 7, speed: 1.6 }, { scale: [mod(hit(300), -0.25)] })), effect('mirror', { mode: 2 }), tint(P.fire)),
      withFx(clip('kifs', settings({ depth: 9, speed: 1.4, intensity: 0.9 }, { offset: [mod(hit(350), 0.2)] })), tint(P.rainbow)),
    ],
    c: [
      withFx(clip('lissajous', settings({ gain: 1.8, thickness: 2 })), tint(P.neon, 0.2)),
      withFx(clip('starfield', settings({ particles: 1400, warp: 1.4, speed: 1.4 }, { warp: [mod(hit(300), 0.5)] })), tint(P.neon, 0.25)),
      withFx(clip('fireworks', settings({ particles: 220, gravity: 0.8, sensitivity: 1.4 })), tint(P.fire, 0.2)),
      withFx(clip('strobeBloom', settings({ petals: 16, flash: 0.15, speed: 1.4 })), effect('trails', { length: 0.3 }), tint(P.rainbow)),
    ],
  }
  const light = fx(COMP, 'bloom', 'strength')
  const hue = fx(COMP, 'color', 'hue')
  const [kick, sub, energy, color, accents, mix, low, high] = say(lang, ['Bombo', 'Graves', 'Energía', 'Color', 'Acentos', 'Mezcla', 'Bajar', 'Subir'], ['Kick', 'Bass', 'Energy', 'Color', 'Accents', 'Mix', 'Down', 'Up'])
  return build({
    layers: [
      layer(a, { visual: 'tunnel', side: 'a', clips: row(...col.a.map(onBeat)), active: 0, settings: col.a[0].settings, effects: again(col.a[0]) }),
      layer(b, { visual: 'gridWarp', side: 'b', blend: 'screen', opacity: 0.8, clips: row(...col.b.map(onBeat)), active: 0, settings: col.b[0].settings, effects: again(col.b[0]) }),
      layer(c, { visual: 'lissajous', blend: 'add', opacity: 0.5, clips: row(...col.c.map(onBeat)), active: 0, settings: col.c[0].settings, effects: again(col.c[0]) }),
    ],
    crossfade: 0.5,
    transition: 0.4,
    columns: names(say(lang, ['Entrada', 'Subida', 'Golpe', 'Vértigo'], ['Way in', 'Build', 'Drop', 'Vertigo'])),
    effects: [effect('bloom', { threshold: 0.5, strength: 0.5 }), effect('color', { saturation: 1.25, contrast: 1.1 })],
    modulators: [modulator(kick, hit(220), [to(light, 0.25), to(opacity(c), 0.3)]), modulator(sub, band('bass'), [to(hue, 0.08)], 'smooth', 60)],
    knobs: knobs(PANEL_KNOBS, [
      knob(energy, 0.35, dest(light, 0, 0.8)),
      knob(color, 0, dest(hue, 0, 1)),
      knob(accents, 0.5, dest(opacity(c), 0, 1)),
      knob(mix, 0.5, dest({ kind: 'crossfade' })),
    ]),
    variations: [
      { id: uid('v'), name: low, values: [0.05, 0, 0.1, 0.1, 0, 0, 0, 0], beats: 8 },
      { id: uid('v'), name: high, values: [0.8, 0.2, 0.9, 0.5, 0, 0, 0, 0], beats: 4 },
    ],
    panel: [
      { kind: 'action', id: 'column1' },
      { kind: 'action', id: 'column2' },
      { kind: 'action', id: 'column3' },
      { kind: 'action', id: 'column4' },
      { kind: 'knob', ref: { bank: 'panel', i: 0 } },
      { kind: 'knob', ref: { bank: 'panel', i: 1 } },
      { kind: 'knob', ref: { bank: 'panel', i: 2 } },
      { kind: 'knob', ref: { bank: 'panel', i: 3 } },
      { kind: 'action', id: 'variation1' },
      { kind: 'action', id: 'variation2' },
      { kind: 'action', id: 'tap' },
      { kind: 'action', id: 'blackout' },
      ...Array.from({ length: 4 }, () => null),
    ],
  })
}

// A player to put on the big screen: who plays and what they sing, over one quiet layer that
// follows the music without fighting the words.
function songScene(lang: Lang): SceneState {
  const a = uid('l')
  const quiet = [effect('color', { contrast: 1.1 })]
  const col = [
    withFx(clip('gridWarp', settings({ density: 0.7, speed: 0.5, sensitivity: 0.5, intensity: 1.5 }, { warp: [mod(band('bass'), 0.25, 'smooth', 200), mod(drift('sine', 20), 0.15)] })), tint(P.sunset, 0.25)),
    withFx(clip('terrain', settings({ rows: 40, amplitude: 1.3, speed: 0.6, intensity: 1.5 })), tint(P.ice, 0.35)),
    withFx(clip('plasma', settings({ scale: 0.5, speed: 0.3 }, { scale: [mod(band('bass'), 0.08, 'smooth', 300)] })), effect('color', { contrast: 1.4, brightness: -0.05 }), tint(P.ocean, 0.05)),
    withFx(clip('starfield', settings({ particles: 1500, warp: 0.6, speed: 0.6 }, { warp: [mod(band('all'), 0.25, 'smooth', 200)] })), effect('trails', { length: 0.6 }), tint(P.mono, 0.3)),
  ]
  const o = defaultOverlays()
  return build({
    layers: [layer(a, { visual: 'gridWarp', opacity: 0.7, clips: row(...col), active: 0, settings: col[0].settings, effects: again(col[0]) })],
    transition: 4,
    columns: names(say(lang, ['Atardecer', 'Montaña', 'Agua', 'Noche'], ['Sunset', 'Mountain', 'Water', 'Night'])),
    effects: quiet,
    overlays: {
      ...o,
      title: { ...o.title, enabled: true, anchor: 6, size: 1.3, hold: 0 },
      lyrics: { ...o.lyrics, enabled: true, anchor: 4, size: 1.8 },
    },
  })
}

// A screen for a venue: a message over a shader that flows. The first page of clips is for
// before it starts and the second for the break.
function posterScene(lang: Lang): SceneState {
  const [a, b] = [uid('l'), uid('l')]
  const flow = (p: Params, ...effects: EffectState[]) => withFx(clip(exampleShader('flow'), settings({ 'in.flow': 0.25, ...p }, { 'in.zoom': [mod(drift('sine', 45), 0.15)] })), ...effects)
  const dust = (palette: number) => withFx(clip('starfield', settings({ particles: 700, warp: 0.2, speed: 0.4 })), effect('trails', { length: 0.6 }), tint(palette, 0.4))
  const before = { a: [flow({ 'in.palette': 2, 'in.zoom': 1.6 }), flow({ 'in.palette': 0, 'in.zoom': 2.4 }), flow({ 'in.palette': 1, 'in.zoom': 1.2 })], b: [dust(P.neon), dust(P.fire), dust(P.ocean)] }
  const pause = {
    a: [flow({ 'in.zoom': 1, 'in.flow': 0.12 }, tint(P.ice)), flow({ 'in.zoom': 1, 'in.flow': 0.12 }, tint(P.sunset)), flow({ 'in.zoom': 1, 'in.flow': 0.12 }, effect('color', { saturation: 0 }))],
    b: [dust(P.ice), dust(P.sunset), dust(P.mono)],
  }
  // The first column of the second page follows the last of the first.
  const pages = (x: { a: Clip[]; b: Clip[] }, y: { a: Clip[]; b: Clip[] }, k: 'a' | 'b') => row(...x[k], ...new Array<null>(CLIP_COLUMNS - x[k].length).fill(null), ...y[k])
  const o = defaultOverlays()
  return build({
    layers: [
      layer(a, { visual: exampleShader('flow'), opacity: 0.7, clips: pages(before, pause, 'a'), active: 0, settings: before.a[0].settings }),
      layer(b, { visual: 'starfield', blend: 'screen', opacity: 0.5, clips: pages(before, pause, 'b'), active: 0, settings: before.b[0].settings, effects: again(before.b[0]) }),
    ],
    transition: 5,
    columns: names([...say(lang, ['Neón', 'Brasa', 'Océano'], ['Neon', 'Ember', 'Ocean']), '', '', '', '', '', '', ...say(lang, ['Hielo', 'Ocaso', 'Gris'], ['Ice', 'Dusk', 'Grey'])]),
    overlays: { ...o, text: { ...o.text, enabled: true, anchor: 4, size: 2.4, content: lang === 'es' ? 'Empezamos en breve' : 'Starting soon' } },
  })
}

export const EXAMPLES = { drift: driftScene, club: clubScene, song: songScene, poster: posterScene } as const satisfies Record<string, (lang: Lang) => SceneState>
