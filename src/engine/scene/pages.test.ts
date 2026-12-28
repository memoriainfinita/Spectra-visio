import { describe, expect, it } from 'vitest'
import { DEFAULT_KEYS, normalizeLive } from '../live/live'
import { clip } from './pieces'
import { CLIP_COLUMNS, MAX_PAGES, defaultScene, normalizeScene, pageCount, withPage, withoutPage, type SceneState } from './scene'

// Three pages, with a clip and a name at the start of each.
function three(): SceneState {
  const s = withPage(withPage(defaultScene()))
  const at = [0, CLIP_COLUMNS, 2 * CLIP_COLUMNS]
  return {
    ...s,
    columns: s.columns.map((_, c) => (at.includes(c) ? `p${at.indexOf(c) + 1}` : '')),
    layers: s.layers.map((l) => ({ ...l, clips: l.clips.map((_, c) => (at.includes(c) ? clip('plasma', undefined, { name: `p${at.indexOf(c) + 1}` }) : null)) })),
  }
}
const names = (s: SceneState) => s.layers[1].clips.filter((c) => c !== null).map((c) => c.name)

describe('clip pages', () => {
  it('a scene keeps its pages when stored; an older one has one', () => {
    const s = normalizeScene(JSON.parse(JSON.stringify(three())))
    expect(pageCount(s)).toBe(3)
    expect(names(s)).toEqual(['p1', 'p2', 'p3'])
    expect(s.columns).toEqual(three().columns)
    expect(pageCount(normalizeScene({ version: 4, layers: [{ id: 'a' }] }))).toBe(1)
  })

  it('every layer gets as many cells as the longest row, up to the limit', () => {
    const s = normalizeScene({ version: 5, layers: [{ id: 'a', clips: new Array(12).fill(null) }, { id: 'b' }], columns: ['x'] })
    expect(s.layers.map((l) => l.clips.length)).toEqual([18, 18])
    expect(s.columns).toHaveLength(18)
    expect(pageCount(normalizeScene({ version: 5, layers: [{ id: 'a', clips: new Array(5000).fill(null) }] }))).toBe(MAX_PAGES)
  })

  it('no more pages than the limit, and the last one stays', () => {
    let s = defaultScene()
    for (let i = 0; i < 20; i++) s = withPage(s)
    expect(pageCount(s)).toBe(MAX_PAGES)
    expect(withoutPage(defaultScene(), 0)).toEqual(defaultScene())
  })

  it('taking one out moves the later ones and the clip that plays', () => {
    const s = three()
    const playing = (active: number | null) => withoutPage({ ...s, layers: s.layers.map((l) => ({ ...l, active })) }, 1)
    expect(names(playing(null))).toEqual(['p1', 'p3'])
    expect(playing(0).layers[0].active).toBe(0)
    expect(playing(CLIP_COLUMNS).layers[0].active).toBeNull()
    expect(playing(2 * CLIP_COLUMNS).layers[0].active).toBe(CLIP_COLUMNS)
    expect(playing(null).columns.filter(Boolean)).toEqual(['p1', 'p3'])
  })

  it('keys saved before there were pages get the two new ones, unless taken', () => {
    const { pagePrevious: _, pageNext: __, ...old } = DEFAULT_KEYS
    expect(normalizeLive({ keys: old }).keys).toMatchObject({ pagePrevious: ',', pageNext: '.' })
    expect(normalizeLive({ keys: { ...old, tap: ',' } }).keys).toMatchObject({ tap: ',', pageNext: '.' })
  })
})
