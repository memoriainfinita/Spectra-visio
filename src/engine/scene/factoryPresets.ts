import type { Lang } from '../../i18n'
import type { Params } from '../render/visual'
import type { Modulation } from '../modulation/modulation'
import { PALETTE, band, beat, drift, effect, lfo, mod, settings, tint } from './pieces'
import { normalizePreset, type Preset } from './preset'
import type { EffectState } from './scene'

// The presets that come with the app: two for each built-in visualization, a calm one and an
// intense one. They react to the sound, and move without it wherever the visualization draws
// something of its own: bars, scopes and spectrograms are the signal, still while there is none.
// They live in the code: they are not stored, exported nor deleted, and saving a changed one
// makes one of the user's.

export type Mood = 'calm' | 'intense'

interface Spec {
  visual: string
  mood: Mood
  name: Record<Lang, string>
  params?: Params
  mods?: Record<string, Modulation[]>
  effects?: EffectState[]
}

const P = PALETTE
const glow = (strength: number, threshold = 0.4, kick = 0.3) => effect('bloom', { threshold, strength }, kick ? { strength: [mod(beat('kick', 300), kick)] } : {})
const trails = (length: number) => effect('trails', { length })
const hueTurn = (seconds: number, saturation = 1.2) => effect('color', { saturation }, { hue: [mod(drift('saw', seconds), 1)] })

const calm = (visual: string, es: string, en: string, rest: Omit<Spec, 'visual' | 'mood' | 'name'>): Spec => ({ visual, mood: 'calm', name: { es, en }, ...rest })
const intense = (visual: string, es: string, en: string, rest: Omit<Spec, 'visual' | 'mood' | 'name'>): Spec => ({ visual, mood: 'intense', name: { es, en }, ...rest })

const SPECS: Spec[] = [
  calm('kaleido', 'Rosetón', 'Rose window', { params: { segments: 8, speed: 0.4, intensity: 1.2 }, mods: { bars: [mod(drift('sine', 24), 0.4)] }, effects: [glow(1.2, 0.05, 0), tint(P.sunset, 0.2)] }),
  intense('kaleido', 'Vidriera rota', 'Shattered glass', { params: { segments: 18, speed: 1.6, intensity: 2, sensitivity: 0.4 }, mods: { segments: [mod(lfo('triangle', 0.25), -0.4)] }, effects: [hueTurn(12, 1.6), effect('feedback', { length: 0.4, zoom: 0.4, rotation: 30 }), glow(1, 0.05, 0)] }),
  calm('orbitals', 'Luciérnagas', 'Fireflies', { params: { particles: 90, speed: 0.4 }, effects: [tint(P.forest, 0.25), trails(1.2)] }),
  intense('orbitals', 'Enjambre', 'Swarm', { params: { particles: 380, speed: 1.4, intensity: 0.8 }, mods: { speed: [mod(beat('kick', 300), 0.5)] }, effects: [trails(0.3), tint(P.fire, 0.2), glow(0.4, 0.6)] }),
  calm('gridWarp', 'Marea', 'Tide', { params: { density: 0.8, speed: 0.4 }, mods: { warp: [mod(drift('sine', 14), 0.35)] }, effects: [tint(P.ocean, 0.2)] }),
  intense('gridWarp', 'Red eléctrica', 'Power grid', { params: { density: 1.8, warp: 1.6, intensity: 0.8, sensitivity: 0.7 }, mods: { warp: [mod(band('bass'), 0.4, 'smooth', 80), mod(lfo('sine', 0.5), 0.2)] }, effects: [tint(P.neon, 0.1), glow(0.4, 0.6, 0.1)] }),
  calm('strobeBloom', 'Flor nocturna', 'Night flower', { params: { petals: 8, flash: 0, speed: 0.4 }, effects: [tint(P.ice, 0.35), trails(1.4)] }),
  intense('strobeBloom', 'Girándula', 'Pinwheel', { params: { petals: 22, flash: 0.15, speed: 1.6, intensity: 0.8 }, mods: { petals: [mod(lfo('triangle', 0.25), -0.5)] }, effects: [effect('feedback', { length: 0.25, zoom: 0.5, rotation: -40 }), tint(P.rainbow)] }),
  calm('tunnel', 'Pozo', 'Well', { params: { rings: 10, twist: 0.3, speed: 0.4, intensity: 1.5 }, mods: { twist: [mod(drift('sine', 20), 0.25)] }, effects: [tint(P.ice, 0.35)] }),
  intense('tunnel', 'Hiperespacio', 'Hyperspace', { params: { rings: 30, twist: 2.2, speed: 2, intensity: 1.3 }, mods: { rings: [mod(beat('kick', 400), 0.3)] }, effects: [effect('feedback', { length: 0.35, zoom: 1, rotation: 0 }), tint(P.neon, 0.15), glow(0.7)] }),
  calm('plasma', 'Aurora', 'Aurora', { params: { scale: 0.7, speed: 0.5 }, effects: [effect('color', { contrast: 1.5, brightness: -0.05 }), tint(P.forest, 0.05)] }),
  intense('plasma', 'Lava', 'Lava', { params: { scale: 2.2, speed: 1.4 }, mods: { scale: [mod(band('bass'), 0.3, 'smooth', 120)] }, effects: [effect('color', { contrast: 1.7, brightness: -0.1 }), tint(P.fire, 0.05)] }),
  calm('ribbons', 'Seda', 'Silk', { params: { rows: 4, speed: 0.4 }, mods: { amplitude: [mod(drift('sine', 12), 0.3)] }, effects: [tint(P.sunset), trails(1.8)] }),
  intense('ribbons', 'Látigos', 'Whips', { params: { rows: 11, speed: 1.6, amplitude: 1.6 }, mods: { amplitude: [mod(beat('kick', 250), 0.4), mod(lfo('sine', 0.5), 0.2)] }, effects: [tint(P.neon), effect('mirror', { mode: 0 })] }),
  calm('oscilloscope', 'Hilo de agua', 'Thread of water', { params: { thickness: 1.5, gain: 0.8 }, effects: [tint(P.ocean), trails(1.2)] }),
  intense('oscilloscope', 'Descarga', 'Discharge', { params: { thickness: 1.5, gain: 1.4 }, effects: [effect('feedback', { length: 0.25, zoom: 0.6, rotation: 12 }), tint(P.neon), glow(0.6, 0.5)] }),
  calm('bars', 'Estantería', 'Shelves', { params: { bars: 24, gap: 0.4 }, effects: [tint(P.mono)] }),
  intense('bars', 'Horno', 'Furnace', { params: { bars: 80, gap: 0.1, layout: 1 }, effects: [tint(P.fire), glow(0.5, 0.5, 0.15)] }),
  calm('radialBars', 'Reloj de sol', 'Sundial', { params: { bars: 40, radius: 0.3, rotation: 0.05 }, effects: [tint(P.sunset)] }),
  intense('radialBars', 'Corona', 'Corona', { params: { bars: 110, radius: 0.16, rotation: 0.5, sensitivity: 1.5 }, effects: [effect('feedback', { length: 0.35, zoom: 0.7, rotation: 25 }), tint(P.rainbow)] }),
  calm('spectrogram', 'Sismógrafo', 'Seismograph', { params: { gain: 1, speed: 0.5 }, effects: [tint(P.ice)] }),
  intense('spectrogram', 'Alta tensión', 'High voltage', { params: { gain: 2.2, speed: 1.6 }, effects: [tint(P.fire), effect('mirror', { mode: 1 })] }),
  calm('lissajous', 'Péndulo', 'Pendulum', { params: { length: 0.8, thickness: 1.5, speed: 0.5 }, effects: [effect('feedback', { length: 1.4, zoom: 0, rotation: 25 }), tint(P.mono, 0.15)] }),
  intense('lissajous', 'Nudo', 'Knot', { params: { gain: 2, thickness: 2.5, length: 0.6 }, effects: [effect('feedback', { length: 0.5, zoom: 0.4, rotation: 170, hueShift: 90 }), effect('mirror', { mode: 2 }), tint(P.neon, 0.1), glow(0.7)] }),
  calm('radialWave', 'Estanque', 'Pond', { params: { rings: 5, gain: 0.7 }, effects: [tint(P.ocean), trails(1)] }),
  intense('radialWave', 'Onda expansiva', 'Shock wave', { params: { rings: 3, gain: 2.4, thickness: 2.5 }, effects: [tint(P.fire), effect('feedback', { length: 1, zoom: 0.9, rotation: 0 })] }),
  calm('starfield', 'Cielo abierto', 'Open sky', { params: { particles: 1400, warp: 0.4, speed: 0.5, intensity: 1.5 }, effects: [trails(0.5), tint(P.ice, 0.35)] }),
  intense('starfield', 'Salto', 'Jump', { params: { particles: 2000, warp: 2.4, speed: 1.6 }, mods: { warp: [mod(beat('kick', 400), 0.4)] }, effects: [hueTurn(20, 1.8), trails(0.15), glow(0.6, 0.5)] }),
  calm('fireworks', 'Verbena', 'Summer fair', { params: { particles: 160, gravity: 0.3, speed: 0.7, intensity: 1.5 }, effects: [trails(1.2), tint(P.sunset, 0.25)] }),
  intense('fireworks', 'Traca', 'Finale', { params: { particles: 400, gravity: 0.7, sensitivity: 1.6 }, effects: [effect('feedback', { length: 0.6, zoom: 0.3, rotation: 0 }), tint(P.rainbow), glow(1, 0.4)] }),
  calm('terrain', 'Duna', 'Dune', { params: { rows: 24, amplitude: 1, speed: 0.4 }, effects: [tint(P.sunset, 0.2)] }),
  intense('terrain', 'Cordillera', 'Mountain range', { params: { rows: 60, amplitude: 2.2, speed: 1.4 }, effects: [tint(P.neon), glow(0.9)] }),
  calm('warpTunnel', 'Claustro', 'Cloister', { params: { tiles: 8, twist: 0.4, speed: 0.4 }, effects: [tint(P.forest, 0.1)] }),
  intense('warpTunnel', 'Vértigo', 'Vertigo', { params: { tiles: 24, speed: 1.8 }, mods: { twist: [mod(lfo('sine', 0.25), 0.5)] }, effects: [tint(P.fire, 0.15)] }),
  calm('polygons', 'Origami', 'Origami', { params: { sides: 4, rings: 7, speed: 0.4 }, effects: [trails(0.8), tint(P.mono, 0.1)] }),
  intense('polygons', 'Mandala', 'Mandala', { params: { sides: 3, rings: 12, speed: 1.3 }, mods: { sides: [mod(lfo('triangle', 0.25), 0.5)] }, effects: [tint(P.rainbow), effect('kaleido', { segments: 10, rotation: 25 })] }),
  calm('cells', 'Guijarros', 'Pebbles', { params: { scale: 4, speed: 0.4 }, effects: [tint(P.ocean)] }),
  intense('cells', 'Colmena', 'Hive', { params: { scale: 11, speed: 1.4 }, mods: { scale: [mod(beat('kick', 300), -0.2)] }, effects: [tint(P.fire), effect('mirror', { mode: 2 })] }),
  calm('julia', 'Helecho', 'Fern', { params: { zoom: 1, depth: 32, speed: 1, intensity: 1.4 }, effects: [tint(P.forest, 0.05)] }),
  intense('julia', 'Relámpago', 'Lightning', { params: { zoom: 0.9, depth: 60, speed: 2 }, mods: { zoom: [mod(lfo('sine', 0.25), 0.06)] }, effects: [effect('mirror', { mode: 2 }), hueTurn(15, 1.6)] }),
  calm('kifs', 'Catedral', 'Cathedral', { params: { depth: 6, speed: 0.4 }, effects: [tint(P.ice, 0.15)] }),
  intense('kifs', 'Reactor', 'Reactor', { params: { depth: 11, speed: 1.2 }, mods: { offset: [mod(lfo('sine', 0.25), 0.25)] }, effects: [tint(P.fire), glow(0.7, 0.6)] }),
]

export interface FactoryPreset extends Preset {
  mood: Mood
}

const cache = new Map<Lang, readonly FactoryPreset[]>()

// Checked like a stored preset, so each one holds every value of its visualization.
export function factoryPresets(lang: Lang): readonly FactoryPreset[] {
  let list = cache.get(lang)
  if (!list) {
    list = SPECS.flatMap((s) => {
      const p = normalizePreset({ id: `factory:${s.visual}:${s.mood}`, name: s.name[lang], created: 0, visual: s.visual, settings: settings(s.params, s.mods), effects: s.effects ?? [] })
      return p ? [{ ...p, mood: s.mood }] : []
    })
    cache.set(lang, list)
  }
  return list
}
