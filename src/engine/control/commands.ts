import { isAction, type ActionId } from '../live/live'
import { PANEL_KNOBS } from '../scene/knobs'
import { MAX_LAYERS, MAX_PAGES, CLIP_COLUMNS } from '../scene/limits'
import { TEXT_MAX } from '../overlay/settings'

// What another program may ask of the app: an address in the manner of OSC and its values,
// the same whatever way they came. Numbers of layers, columns, pages and knobs start at 1.
// The rest of an address counts as values: `/visio/clip/2/5` is `/visio/clip 2 5`.

export interface ControlMessage {
  address: string
  args: (string | number | boolean)[]
}

export type Command =
  | { do: 'action'; id: ActionId }
  | { do: 'clip'; layer: number; column: number }
  | { do: 'column'; column: number }
  | { do: 'page'; page: number }
  | { do: 'opacity'; layer: number; value: number }
  | { do: 'crossfader'; value: number }
  | { do: 'knob'; knob: number; value: number }
  | { do: 'switch'; key: 'blackout' | 'freeze' | 'strobe'; on: boolean }
  | { do: 'scene'; name: string }
  | { do: 'text'; text: string }

const PREFIX = 'visio'
const NAME_MAX = 200
const ARGS_MAX = 16
// Writing a file to the disk is for whoever is at the app.
const NOT_FROM_OUTSIDE: readonly ActionId[] = ['record']

export function readMessage(raw: unknown): ControlMessage | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { address, args = [] } = raw as Record<string, unknown>
  if (typeof address !== 'string' || address.length > 300) return null
  const list = Array.isArray(args) ? args : [args]
  if (list.length > ARGS_MAX || !list.every((a) => typeof a === 'string' || typeof a === 'number' || typeof a === 'boolean')) return null
  return { address, args: list }
}

type Value = string | number | boolean
const number = (v: Value | undefined): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'boolean' ? Number(v) : typeof v === 'string' && v.trim() ? Number(v) : NaN
  return Number.isFinite(n) ? n : null
}
const place = (v: Value | undefined, max: number): number | null => {
  const n = number(v)
  return n !== null && Number.isInteger(n) && n >= 1 && n <= max ? n - 1 : null
}
const share = (v: Value | undefined): number | null => {
  const n = number(v)
  return n === null ? null : Math.max(0, Math.min(1, n))
}
// A button on a surface sends 1 when pressed and 0 when let go; without a value it is a press.
const pressed = (v: Value | undefined) => v === undefined || number(v) !== 0

// Null for what is not an order the app knows.
export function parseCommand(m: ControlMessage): Command | null {
  const [root, name, ...rest] = m.address.split('/').filter(Boolean)
  if (root !== PREFIX || !name) return null
  const v: Value[] = [...rest, ...m.args]
  switch (name) {
    case 'action': {
      const id = v[0]
      return isAction(id) && !NOT_FROM_OUTSIDE.includes(id) && pressed(v[1]) ? { do: 'action', id } : null
    }
    case 'clip': {
      const layer = place(v[0], MAX_LAYERS)
      const column = place(v[1], MAX_PAGES * CLIP_COLUMNS)
      return layer !== null && column !== null && pressed(v[2]) ? { do: 'clip', layer, column } : null
    }
    case 'column': {
      const column = place(v[0], MAX_PAGES * CLIP_COLUMNS)
      return column !== null && pressed(v[1]) ? { do: 'column', column } : null
    }
    case 'page': {
      const page = place(v[0], MAX_PAGES)
      return page !== null && pressed(v[1]) ? { do: 'page', page } : null
    }
    case 'layer': {
      const layer = place(v[0], MAX_LAYERS)
      const value = share(v[2])
      return layer !== null && v[1] === 'opacity' && value !== null ? { do: 'opacity', layer, value } : null
    }
    case 'crossfader': {
      const value = share(v[0])
      return value !== null ? { do: 'crossfader', value } : null
    }
    case 'knob': {
      const knob = place(v[0], PANEL_KNOBS)
      const value = share(v[1])
      return knob !== null && value !== null ? { do: 'knob', knob, value } : null
    }
    case 'blackout':
    case 'freeze':
    case 'strobe':
      return number(v[0]) !== null ? { do: 'switch', key: name, on: number(v[0]) !== 0 } : null
    case 'scene':
      return v.length === 1 && String(v[0]).trim() ? { do: 'scene', name: String(v[0]).trim().slice(0, NAME_MAX) } : null
    case 'text':
      return v.length <= 1 ? { do: 'text', text: String(v[0] ?? '').slice(0, TEXT_MAX) } : null
    default:
      return null
  }
}
