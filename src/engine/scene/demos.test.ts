import { describe, expect, it } from 'vitest'
import { EFFECTS } from '../effects/registry'
import { setUserVisuals, visualsStore } from '../render/registry'
import { SHADER_EXAMPLES } from '../shaders/examples'
import { userVisual } from '../shaders/userVisual'
import { DEMOS, demoOf, demoScene } from './demos'
import { exampleShaderId } from './exampleScenes'
import { INPUT_VISUAL, normalizeScene, pageCount, type SceneState } from './scene'

// The shaders the examples draw with, as loading one leaves them.
setUserVisuals(DEMOS.flatMap((d) => demoOf(d.id).shaders ?? []).map((id) => userVisual({ ...SHADER_EXAMPLES.find((s) => s.id === id)!, id: exampleShaderId(id), added: 0 })))

// All the modulations of a scene: on parameters of layers and clips, and in effects.
function allMods(s: SceneState) {
  const settings = [
    ...s.layers.flatMap((l) => [...Object.values(l.perVisual), ...l.effects, ...l.clips.flatMap((c) => (c ? [c.settings, ...c.effects] : []))]),
    ...s.effects,
  ]
  return settings.flatMap((v) => Object.values(v.mods).flat())
}

// A demo must survive the same checks as a stored scene: nothing it holds may be dropped.
describe('demo scenes', () => {
  for (const d of DEMOS) {
    for (const lang of ['es', 'en'] as const) {
      it(`${d.id} loads whole in ${lang}`, () => {
        const scene = demoScene(d.id, lang)
        expect(normalizeScene(JSON.parse(JSON.stringify(scene)))).toEqual(scene)
      })
    }
  }

  it('each one is a scene of its own, with overlays only where they are part of it', () => {
    const looks = DEMOS.map((d) => demoScene(d.id).layers.map((l) => l.visual).join())
    expect(new Set(looks).size).toBe(DEMOS.length)
    for (const d of DEMOS) {
      const o = demoScene(d.id).overlays
      expect(o.title.enabled || o.lyrics.enabled || o.text.enabled, d.id).toBe(demoOf(d.id).overlays === true)
    }
  })

  it('no clip or layer points at a visualization that is not there', () => {
    for (const d of DEMOS) {
      const known = new Set(visualsStore.get().map((v) => v.id))
      const s = demoScene(d.id)
      for (const l of s.layers) for (const v of [l.visual, ...l.clips.flatMap((c) => (c ? [c.visual] : []))]) expect(known.has(v), `${d.id} ${v}`).toBe(true)
    }
    expect(demoScene('poster').layers[0].visual).toBe('user:example-flow')
    expect(pageCount(demoScene('poster'))).toBe(2)
  })

  it('drift has no beats in it, and club does', () => {
    const kinds = (id: 'drift' | 'club') => new Set([...allMods(demoScene(id)), ...demoScene(id).modulators].map((m) => m.source.kind))
    expect(kinds('drift').has('beat')).toBe(false)
    expect(kinds('club').has('beat')).toBe(true)
  })

  it('show has all the visualizations in named columns, with the rest of the app on them', () => {
    const s = demoScene('show')
    const clips = s.layers.flatMap((l) => l.clips.filter((c) => c !== null))
    const shown = new Set(clips.map((c) => c!.visual))
    const builtin = visualsStore.get().filter((v) => v.id !== INPUT_VISUAL && !v.id.startsWith('user:'))
    for (const v of builtin) expect(shown.has(v.id), v.id).toBe(true)
    expect(s.columns.filter(Boolean)).toHaveLength(8)
    expect(demoScene('show', 'en').columns[0]).toBe('Dawn')
    expect(s.layers.map((l) => l.side)).toEqual(['a', 'b', null])
    // Every effect that draws is in a clip or in the composition.
    const types = new Set([...clips.flatMap((c) => c!.effects.map((e) => e.type)), ...s.effects.map((e) => e.type)])
    for (const id of EFFECTS.map((e) => e.id).filter((id) => id !== 'inputMix')) expect(types.has(id), id).toBe(true)
    expect(clips.some((c) => c!.launch === 'beat')).toBe(true)
    const sources = new Set(allMods(s).map((m) => m.source.kind))
    expect(sources).toEqual(new Set(['band', 'beat', 'lfo']))
    expect(s.modulators.length).toBeGreaterThan(0)
    expect(s.knobs.filter((k) => k.dests.length > 0).length).toBeGreaterThan(0)
    expect(s.variations).toHaveLength(2)
    expect(s.panel.filter(Boolean)).toHaveLength(11)
    expect(s.transition).toBeGreaterThan(0)
    expect(s.effects.length).toBeGreaterThan(0)
  })

  it('each moment has a palette of its own, and the layers start on the first moment with its effects', () => {
    const s = demoScene('show')
    const palette = (col: number) => s.layers.map((l) => l.clips[col]?.effects.find((e) => e.type === 'palette')?.params.palette)
    const used = new Set<number>()
    // The last moment is the shader's own colors, with no palette on the shader.
    for (let col = 0; col < 7; col++) {
      const p = palette(col)
      expect(new Set(p).size, `column ${col}`).toBe(1)
      expect(p[0]).toBeDefined()
      used.add(p[0]!)
    }
    expect(used.size).toBe(7)
    for (const l of s.layers) expect(l.effects.some((e) => e.type === 'palette')).toBe(true)
  })
})
