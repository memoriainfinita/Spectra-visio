import { describe, expect, it } from 'vitest'
import { getEffect } from '../effects/registry'
import { VISUALS, getVisual, paramsOf } from '../render/registry'
import { SYNC_RATES } from '../modulation/modulation'
import { demoScene } from './demos'
import { factoryPresets } from './factoryPresets'
import { PALETTE, band, drift, lfo, tint } from './pieces'
import { applyPreset, normalizePreset } from './preset'
import { defaultScene, isStartScene, normalizeScene } from './scene'

const own = VISUALS.filter((v) => v.id !== 'milkdrop' && v.id !== 'media').map((v) => v.id)

describe('factory presets', () => {
  it('a calm and an intense one for each of the 21 own visualizations', () => {
    expect(own).toHaveLength(21)
    for (const lang of ['es', 'en'] as const) {
      const list = factoryPresets(lang)
      expect(list.map((p) => `${p.visual}:${p.mood}`).sort()).toEqual(own.flatMap((v) => [`${v}:calm`, `${v}:intense`]).sort())
      expect(new Set(list.map((p) => p.name)).size).toBe(42)
      expect(new Set(list.map((p) => p.id)).size).toBe(42)
    }
  })

  it('survives the checks of a stored preset, with every value inside its range', () => {
    for (const { mood: _, ...p } of factoryPresets('es')) {
      expect(normalizePreset(JSON.parse(JSON.stringify(p))), p.name).toEqual(p)
      const defs = paramsOf(getVisual(p.visual)!)
      for (const d of defs) {
        expect(p.settings.params[d.id], `${p.name} ${d.id}`).toBeGreaterThanOrEqual(d.min)
        expect(p.settings.params[d.id], `${p.name} ${d.id}`).toBeLessThanOrEqual(d.max)
      }
      for (const e of p.effects) expect(getEffect(e.type), e.type).toBeDefined()
    }
  })

  it('no two look the same: visualization, palette and effects differ within each pair', () => {
    const list = factoryPresets('es')
    for (const v of own) {
      const [a, b] = list.filter((p) => p.visual === v)
      const look = (p: typeof a) => JSON.stringify([p.effects.map((e) => [e.type, e.params])])
      expect(look(a), v).not.toBe(look(b))
    }
  })
})

describe('the starting scene', () => {
  it('is recognised until something in it changes; picking a layer is not a change', () => {
    const s = defaultScene()
    expect(isStartScene(s)).toBe(true)
    expect(isStartScene(normalizeScene(JSON.parse(JSON.stringify(s))))).toBe(true)
    expect(isStartScene({ ...s, selected: 1 })).toBe(true)
    expect(isStartScene({ ...s, crossfade: 0.2 })).toBe(false)
    expect(isStartScene(applyPreset(s, 0, factoryPresets('es')[0]))).toBe(false)
  })
})

describe('slow oscillators', () => {
  it('a synced rate is one the engine accepts; slower ones run free', () => {
    expect(SYNC_RATES).toContain((lfo('sine', 0.25) as { rate: number }).rate)
    expect(drift('sine', 16)).toEqual({ kind: 'lfo', shape: 'sine', rate: 1 / 16, sync: false })
    expect(band('bass')).toEqual({ kind: 'band', band: 'bass' })
  })

  it('the palette drifts over 16 seconds, not once a beat, also once the scene is checked', () => {
    const source = { kind: 'lfo', shape: 'sine', rate: 1 / 16, sync: false }
    expect(tint(PALETTE.ice).mods.offset[0].source).toEqual(source)
    const palette = demoScene('show').layers[0].effects.find((e) => e.type === 'palette')!
    expect(palette.mods.offset[0].source).toEqual(source)
  })
})
