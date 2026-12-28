import { describe, expect, it } from 'vitest'
import { defaultScene } from '../scene/scene'
import { parseCommand, readMessage, type ControlMessage } from './commands'
import { normalizeControl } from './settings'
import { controlState } from './state'

const order = (address: string, ...args: ControlMessage['args']) => parseCommand({ address, args })

describe('orders from outside', () => {
  it('reads each one, counting from 1', () => {
    expect(order('/visio/action/crossSwap')).toEqual({ do: 'action', id: 'crossSwap' })
    expect(order('/visio/clip', 2, 5)).toEqual({ do: 'clip', layer: 1, column: 4 })
    expect(order('/visio/column', 12)).toEqual({ do: 'column', column: 11 })
    expect(order('/visio/page', 2)).toEqual({ do: 'page', page: 1 })
    expect(order('/visio/layer/2/opacity', 0.5)).toEqual({ do: 'opacity', layer: 1, value: 0.5 })
    expect(order('/visio/crossfader', 0.3)).toEqual({ do: 'crossfader', value: 0.3 })
    expect(order('/visio/knob/3', 0.8)).toEqual({ do: 'knob', knob: 2, value: 0.8 })
    expect(order('/visio/blackout', 1)).toEqual({ do: 'switch', key: 'blackout', on: true })
    expect(order('/visio/blackout', false)).toEqual({ do: 'switch', key: 'blackout', on: false })
    expect(order('/visio/scene', ' Club ')).toEqual({ do: 'scene', name: 'Club' })
    expect(order('/visio/text', 'Descanso')).toEqual({ do: 'text', text: 'Descanso' })
    expect(order('/visio/text')).toEqual({ do: 'text', text: '' })
  })

  it('takes the values in the address, as a web request has them', () => {
    expect(order('/visio/clip/2/5')).toEqual(order('/visio/clip', 2, 5))
    expect(order('/visio/crossfader/0.3')).toEqual(order('/visio/crossfader', 0.3))
  })

  it('acts on the press of a button and not on its release', () => {
    expect(order('/visio/column/3', 1)).toEqual({ do: 'column', column: 2 })
    expect(order('/visio/column/3', 0)).toBeNull()
    expect(order('/visio/action/blackout', 0)).toBeNull()
    expect(order('/visio/clip/1/2', 0)).toBeNull()
  })

  it('keeps values within range and drops places that are not there', () => {
    expect(order('/visio/crossfader', 7)).toEqual({ do: 'crossfader', value: 1 })
    expect(order('/visio/column', 0)).toBeNull()
    expect(order('/visio/column', 73)).toBeNull()
    expect(order('/visio/column', 1.5)).toBeNull()
    expect(order('/visio/knob/9', 1)).toBeNull()
    expect(order('/visio/crossfader', 'x')).toBeNull()
    expect(order('/visio/crossfader')).toBeNull()
  })

  it('does not record, nor know anything else', () => {
    expect(order('/visio/action/record')).toBeNull()
    expect(order('/visio/action/constructor')).toBeNull()
    expect(order('/visio/settings', 1)).toBeNull()
    expect(order('/cue/action/blackout')).toBeNull()
  })

  it('refuses what is not a message', () => {
    expect(readMessage({ address: '/visio/page', args: 2 })).toEqual({ address: '/visio/page', args: [2] })
    expect(readMessage({ address: '/visio/page' })).toEqual({ address: '/visio/page', args: [] })
    expect(readMessage({ address: '/visio/page', args: [{}] })).toBeNull()
    expect(readMessage({ args: [1] })).toBeNull()
    expect(readMessage('hello')).toBeNull()
  })
})

describe('state told', () => {
  it('counts from 1, with 0 for no clip', () => {
    const s = defaultScene()
    s.layers[1] = { ...s.layers[1], active: 10, opacity: 0.33333 }
    expect(controlState(s, { blackout: true, freeze: false, strobe: false }, 1, 2)).toMatchObject({ layers: [{ column: 0 }, { column: 11, opacity: 0.333 }], page: 2, pages: 2, blackout: true })
  })
})

describe('settings', () => {
  it('is off until switched on', () => {
    expect(normalizeControl({})).toEqual({ obs: false, bridge: false, url: 'ws://127.0.0.1:8091' })
    expect(normalizeControl({ bridge: true, url: 'http://x' })).toEqual({ obs: false, bridge: true, url: 'ws://127.0.0.1:8091' })
  })
})
