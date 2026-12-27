import { describe, expect, it } from 'vitest'
import { Player } from './player'
import type { Track } from './types'

const track = (id: string): Track => ({ id, name: id, file: null, size: 1, meta: null, failed: false })
const ids = (p: Player) => p.state.get().tracks.map((t) => t.id)

describe('a list taken out whole', () => {
  it('goes back in order, paused where it was', () => {
    const p = new Player()
    p.restore([track('a'), track('b')], 'b', 42)
    const list = p.takeAll()
    expect(ids(p)).toEqual([])
    expect(p.state.get()).toMatchObject({ currentId: null, status: 'idle' })
    expect(p.position()).toBe(0)
    p.putBack(list)
    expect(ids(p)).toEqual(['a', 'b'])
    expect(p.state.get()).toMatchObject({ currentId: 'b', status: 'paused' })
    expect(p.position()).toBe(42)
  })

  it('goes before the tracks added since, which keep the current one', () => {
    const p = new Player()
    p.restore([track('a')], 'a', 5)
    const list = p.takeAll()
    p.restore([track('n')], 'n', 7)
    p.putBack(list)
    expect(ids(p)).toEqual(['a', 'n'])
    expect(p.state.get().currentId).toBe('n')
    expect(p.position()).toBe(7)
  })

  it('does not go back once let go, or once another was taken', () => {
    const p = new Player()
    p.restore([track('a')], 'a', 0)
    const first = p.takeAll()
    expect([...p.keptIds()]).toEqual(['a'])
    p.restore([track('b')], 'b', 0)
    const second = p.takeAll()
    p.putBack(first)
    expect(ids(p)).toEqual([])
    p.letGo(second)
    p.putBack(second)
    expect(ids(p)).toEqual([])
    expect(p.keptIds().size).toBe(0)
  })
})
