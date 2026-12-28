import { zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { targetKey } from '../midi/midi'
import { defaultScene } from '../scene/scene'
import type { UserShader } from '../shaders/userVisual'
import { NotAShow, buildShow, mergeShaders, parseShow, renameShaders, safeName, usedShaders, type ShowFiles, type ShowSource } from './show'
import { packShow, unpackShow } from './zip'

const bytes = (s: string) => new TextEncoder().encode(s)
const shader = (id: string, source = `code ${id}`, name = 'Mi shader'): UserShader => ({ id, name, format: 'isf', source, added: 1 })
const source = (layer: string, over: Partial<ShowSource> = {}): ShowSource => ({ layer, kind: 'video', name: 'clip.mp4', url: '', page: '', type: 'video/mp4', media: null, sound: false, volume: 1, ...over })

function sample() {
  const scene = defaultScene()
  scene.layers[0].visual = 'user:a'
  return {
    name: 'Mi show',
    scene,
    shaders: [shader('a'), shader('b')],
    midi: { crossfader: 'cc:0:1' },
    sources: [source('l1'), source('l2'), source('l3', { kind: 'tv', url: 'https://example.org/live.m3u8', sound: true, volume: 0.4 })],
    logo: { name: 'logo.png', type: 'image/png', data: bytes('png') },
  }
}

describe('show files', () => {
  it('comes back whole through the zip', async () => {
    const s = sample()
    const files = buildShow(s, new Map([['l1', bytes('one')], ['l2', bytes('two')]]), '2026-12-28T00:00:00.000Z')
    const zipped = await packShow(files)
    const back = parseShow(await unpackShow(new Uint8Array(await zipped.arrayBuffer())))
    expect(back.name).toBe('Mi show')
    expect(back.scene).toEqual(JSON.parse(JSON.stringify(s.scene)))
    expect(back.shaders).toEqual(s.shaders)
    expect(back.midi).toEqual(s.midi)
    expect(back.logo?.name).toBe('logo.png')
    expect(new TextDecoder().decode(back.logo?.data)).toBe('png')
    // Two files called the same in two layers are both there.
    expect(back.sources.map((x) => x.media)).toEqual(['media/clip.mp4', 'media/clip-2.mp4', null])
    expect(new TextDecoder().decode(back.media['media/clip-2.mp4'])).toBe('two')
    expect(back.sources[2]).toMatchObject({ kind: 'tv', url: 'https://example.org/live.m3u8', sound: true, volume: 0.4 })
  })

  it('opens with the folder itself inside the zip, and leaves other pieces alone', () => {
    const files = buildShow(sample(), new Map(), '')
    const inside: ShowFiles = { 'mi-show/cue/show.json': bytes('{}'), 'mi-show/cue/list.json': bytes('x') }
    for (const [p, d] of Object.entries(files)) inside[`mi-show/${p}`] = d
    expect(parseShow(inside).name).toBe('Mi show')
  })

  it('refuses what is not a show', async () => {
    expect(() => parseShow({})).toThrow(NotAShow)
    expect(() => parseShow({ 'show.json': bytes('{"format":"spectra-show"}') })).toThrow(NotAShow)
    expect(() => parseShow({ 'show.json': bytes('nope'), 'visio/scene.json': bytes('{}') })).toThrow(NotAShow)
    await expect(unpackShow(bytes('not a zip at all, just some text here'))).rejects.toThrow(NotAShow)
  })

  it('refuses to unpack more than the limit', async () => {
    const zip = zipSync({ 'show.json': new Uint8Array(50_000) })
    await expect(unpackShow(zip, 10_000)).rejects.toThrow(RangeError)
  })

  it('drops addresses that are not https, media outside its folder and repeated layers', () => {
    const files = buildShow(sample(), new Map(), '')
    files['visio/sources.json'] = bytes(
      JSON.stringify([
        { layer: 'l1', kind: 'tv', url: 'http://example.org/x', page: 'javascript:alert(1)' },
        { layer: 'l1', kind: 'image' },
        { layer: 'l2', kind: 'video', media: 'visio/scene.json', volume: 9 },
        { layer: 'l3', kind: 'virus' },
      ]),
    )
    const { sources, media } = parseShow(files)
    expect(sources.map((s) => [s.layer, s.kind, s.url, s.page, s.media, s.volume])).toEqual([
      ['l1', 'tv', '', '', null, 1],
      ['l2', 'video', '', '', null, 1],
    ])
    expect(media).toEqual({})
  })

  it('names files so any system takes them', () => {
    expect(safeName('../../etc/pass:wd?.mp4', 'x')).toBe('etc-pass-wd-.mp4')
    expect(safeName('Canción ñ 1.mov', 'x')).toBe('Canción ñ 1.mov')
    expect(safeName('...', 'video')).toBe('video')
  })
})

describe('shaders of a show', () => {
  it('only those the scene uses are saved', () => {
    const s = sample()
    expect(usedShaders(s.scene, s.shaders).map((u) => u.id)).toEqual(['a'])
  })

  it('the same code is not repeated; the same id with other code gets a new one', () => {
    const here = [shader('a', 'mine'), shader('z', 'code b')]
    const { add, renamed } = mergeShaders(here, [shader('a', 'theirs'), shader('b'), shader('c')], () => 'new')
    expect(add.map((u) => [u.id, u.source])).toEqual([
      ['new', 'theirs'],
      ['c', 'code c'],
    ])
    expect([...renamed]).toEqual([
      ['a', 'new'],
      ['b', 'z'],
    ])
  })

  it('a renamed one is changed as a value, as a key and inside MIDI targets', () => {
    const renamed = new Map([['a', 'new']])
    const target = (visual: string) => targetKey({ kind: 'param', layer: 'l1', visual, param: 'speed' })
    expect(renameShaders({ visual: 'user:a', perVisual: { 'user:a': 1, 'user:ab': 2 }, name: 'a' }, renamed)).toEqual({ visual: 'user:new', perVisual: { 'user:new': 1, 'user:ab': 2 }, name: 'a' })
    expect(renameShaders({ [target('user:a')]: 'cc:0:1' }, renamed)).toEqual({ [target('user:new')]: 'cc:0:1' })
  })
})
