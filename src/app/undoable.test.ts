import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { noticeStore, notify } from './notices'
import { sceneStore } from './scene'
import { offerUndo, putBack, undoOffered } from './undoable'

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', globalThis)
})
afterEach(() => {
  vi.runAllTimers()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const offer = () => {
  const restore = vi.fn()
  const gone = vi.fn()
  offerUndo('scenes.deleted', { name: 'x' }, restore, gone)
  return { restore, gone }
}

describe('offerUndo', () => {
  it('restores once with Ctrl Z and does not let go', () => {
    const { restore, gone } = offer()
    expect(undoOffered()).toBe(true)
    expect(undoOffered()).toBe(false)
    vi.runAllTimers()
    expect(restore).toHaveBeenCalledTimes(1)
    expect(gone).not.toHaveBeenCalled()
  })

  it('lets go when its time ends or another notice takes its place', () => {
    const a = offer()
    vi.advanceTimersByTime(8000)
    expect(noticeStore.get()).toBeNull()
    expect(a.gone).toHaveBeenCalledTimes(1)
    const b = offer()
    notify('other')
    expect(b.gone).toHaveBeenCalledTimes(1)
    expect(undoOffered()).toBe(false)
    expect(b.restore).not.toHaveBeenCalled()
  })

  it('leaves Ctrl Z to the scene once it was edited', () => {
    offer()
    sceneStore.set((s) => ({ ...s, crossfade: 0.4 }))
    expect(undoOffered()).toBe(false)
  })
})

it('putBack returns an item to its place, once', () => {
  const list = [{ id: 'a' }, { id: 'c' }]
  const back = putBack(list, { id: 'b' }, 1)
  expect(back.map((x) => x.id)).toEqual(['a', 'b', 'c'])
  expect(putBack(back, { id: 'b' }, 0).map((x) => x.id)).toEqual(['a', 'b', 'c'])
})
