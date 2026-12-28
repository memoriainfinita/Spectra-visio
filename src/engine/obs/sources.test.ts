import { describe, expect, it } from 'vitest'
import { defaultScene, newLayer, type SceneState } from '../scene/scene'
import { normalizeObs } from './settings'
import { fitWithin, layersToSend } from './sources'

const scene = (patch: Partial<SceneState> = {}): SceneState => ({ ...defaultScene(), layers: [newLayer('a', 'media', 'a'), newLayer('b', 'media', 'b'), newLayer('c', 'media', null)], crossfade: 0.5, ...patch })
const all = () => true

describe('sources sent to OBS', () => {
  it('sends the layers on show that have one', () => {
    expect(layersToSend(scene(), all)).toEqual(['a', 'b', 'c'])
    expect(layersToSend(scene(), (id) => id === 'b')).toEqual(['b'])
  })

  it('leaves out what the crossfader, bypass or a solo hide', () => {
    expect(layersToSend(scene({ crossfade: 0 }), all)).toEqual(['a', 'c'])
    const s = scene()
    s.layers[1] = { ...s.layers[1], bypass: true }
    expect(layersToSend(s, all)).toEqual(['a', 'c'])
    const solo = scene({ effectsSource: 'a' })
    solo.layers[0] = { ...solo.layers[0], solo: true }
    expect(layersToSend(solo, all)).toEqual(['a'])
  })

  it('keeps a layer at opacity 0, which a modulation may raise, and the one the effects read', () => {
    const s = scene({ crossfade: 0, effectsSource: 'b' })
    s.layers[2] = { ...s.layers[2], opacity: 0 }
    expect(layersToSend(s, all)).toEqual(['a', 'b', 'c'])
  })

  it('fits without enlarging', () => {
    expect(fitWithin(1920, 1080, 4096, 540)).toEqual({ width: 960, height: 540 })
    expect(fitWithin(640, 360, 4096, 540)).toEqual({ width: 640, height: 360 })
    expect(fitWithin(6000, 1, 1920, 1920)).toEqual({ width: 1920, height: 1 })
  })
})

describe('OBS settings', () => {
  it('sends sources at 540p unless told otherwise, also from settings saved before', () => {
    expect(normalizeObs({ enabled: true })).toMatchObject({ sources: true, videoHeight: 540 })
    expect(normalizeObs({ sources: false, videoHeight: 720 })).toMatchObject({ sources: false, videoHeight: 720 })
    expect(normalizeObs({ videoHeight: 5000 }).videoHeight).toBe(540)
  })
})
