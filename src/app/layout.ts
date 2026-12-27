import { get, set } from 'idb-keyval'
import { createStore } from '../core/store'
import type { PanelId } from '../ui/dock/panels'
import { revealOnMobile } from './mobile'
import { notify } from './notices'
import { settingsStore } from './settings'
import { translate } from '../i18n'
import {
  CUSTOM_MAX,
  activeLayout,
  addDock as addTo,
  defaultLayouts,
  defaultWidths,
  deleteLayout as deleteFrom,
  isBuiltIn,
  locate,
  moveDock as moveIn,
  normalizeLayouts,
  removeDock as removeFrom,
  replaceLayout,
  resetLayout as resetIn,
  saveAs,
  selectTab as selectIn,
  setStackSizes as setSizesIn,
  setStripHeight as setStripIn,
  setZoneSizes as setZoneIn,
  setWidth as setWidthIn,
  type DockId,
  type DropTarget,
  type Layout,
  type Layouts,
  type Side,
  type WidthClass,
  type ZoneId,
} from '../engine/layout/layout'

const KEY = 'layouts'

export const layoutsStore = createStore<Layouts>(defaultLayouts())

// What only lasts while the app is open: the layout being edited, the dock being dragged
// and the docks in a window of their own.
export interface DockUi {
  editing: boolean
  dragging: DockId | null
  windows: DockId[]
}

export const dockUi = createStore<DockUi>({ editing: false, dragging: null, windows: [] })

export async function initLayouts(): Promise<void> {
  try {
    layoutsStore.set(normalizeLayouts(await get(KEY)))
  } catch {
    // IndexedDB unavailable: layouts last for this visit only.
  }
  layoutsStore.subscribe(() => {
    set(KEY, layoutsStore.get()).catch(() => {})
  })
}

// The layout of the screen width the app is shown at; null below 800 px, with no docks.
let width: WidthClass = 'desktop'
let docked = true
export function setWidthClass(w: WidthClass | null): void {
  docked = w !== null
  if (w) width = w
}

function edit(change: (l: Layout) => Layout, evenLocked = false): void {
  layoutsStore.set((s) => {
    if (s.locked && !evenLocked) return s
    const l = activeLayout(s, width)
    const next = change(l)
    return next === l ? s : replaceLayout(s, next)
  })
}

// Showing another tab is not a change of layout: it works while locked too.
export const selectTab = (zone: ZoneId, stack: number, tab: number): void => edit((l) => selectIn(l, zone, stack, tab), true)
export const moveDock = (dock: DockId, target: DropTarget): void => edit((l) => moveIn(l, dock, target))
export const removeDock = (dock: DockId): void => edit((l) => removeFrom(l, dock))
export const addDock = (dock: DockId): void => edit((l) => addTo(l, dock))
export const setZoneWidth = (side: Side, px: number): void => edit((l) => setWidthIn(l, side, px))
export const resetZoneWidth = (side: Side): void => edit((l) => setWidthIn(l, side, defaultWidths(l.id)[side]))
export const setStackSizes = (zone: ZoneId, index: number, above: number | null, below: number | null): void =>
  edit((l) => setSizesIn(l, zone, index, above, below))
export const setStripHeight = (px: number | null): void => edit((l) => setStripIn(l, px))
// The shares of a zone's stacks; for the strip, also the height it is fixed at.
export const setZoneSizes = (zone: ZoneId, sizes: number[], strip?: number): void =>
  edit((l) => setZoneIn(strip === undefined ? l : setStripIn(l, strip), zone, sizes))

// The panel that stands for each dock in the narrow layout.
const DOCK_PANEL: Record<DockId, PanelId> = {
  layers: 'visuals',
  inspector: 'inspector',
  library: 'browser',
  clips: 'clips',
  audio: 'player',
  perform: 'perform',
  knobs: 'knobs',
  modulators: 'modulators',
  mypanel: 'mypanel',
}

// Shows `dock`'s tab, wherever it is in the layout. Below 800 px it is the tab or the sheet
// that holds it; not while the dock is in a window of its own. False when the layout does
// not have it.
export function revealDock(dock: DockId): boolean {
  if (!docked) {
    revealOnMobile(DOCK_PANEL[dock])
    return true
  }
  if (dockUi.get().windows.includes(dock)) return true
  if (!locate(activeLayout(layoutsStore.get(), width), dock)) return false
  edit((l) => {
    for (const zone of ['left', 'right', 'strip'] as const) {
      const i = l.zones[zone].findIndex((s) => s.tabs.includes(dock))
      if (i >= 0) return selectIn(l, zone, i, l.zones[zone][i].tabs.indexOf(dock))
    }
    return l
  }, true)
  return true
}

// The same for what the user asks to see: a dock the layout does not have is said, with a
// button that puts it back unless the layout is locked.
export function showDock(dock: DockId): void {
  if (revealDock(dock)) return
  const lang = settingsStore.get().lang
  const text = translate(lang, 'dock.missing', { name: translate(lang, `dock.${dock}`) })
  notify(text, undefined, layoutsStore.get().locked ? undefined : { label: translate(lang, 'dock.putBack'), run: () => addDock(dock) })
}

export function useLayout(id: string): void {
  layoutsStore.set((s) => (s.list.some((l) => l.id === id) ? { ...s, active: { ...s.active, [width]: id } } : s))
}

let seq = 0
export function saveLayoutAs(name: string): boolean {
  const s = layoutsStore.get()
  const next = saveAs(s, activeLayout(s, width), name, `u${Date.now().toString(36)}${++seq}`, width)
  if (next) layoutsStore.set(next)
  return next !== null
}

export function resetLayout(): void {
  layoutsStore.set((s) => resetIn(s, activeLayout(s, width).id))
}

export function deleteLayout(): void {
  layoutsStore.set((s) => deleteFrom(s, activeLayout(s, width).id))
}

export function setLocked(locked: boolean): void {
  layoutsStore.set((s) => ({ ...s, locked }))
  if (locked) setEditing(false)
}

export function setEditing(editing: boolean): void {
  if (editing && layoutsStore.get().locked) return
  dockUi.set((u) => ({ ...u, editing, dragging: editing ? u.dragging : null }))
}

export const setDragging = (dock: DockId | null): void => dockUi.set((u) => (u.dragging === dock ? u : { ...u, dragging: dock }))

export const canReset = (l: Layout): boolean => isBuiltIn(l.id)

// Saved layouts from a backup join the ones here, skipping those already present. Returns
// how many came in.
export function mergeLayouts(raw: unknown): number {
  const here = layoutsStore.get()
  const ids = new Set(here.list.map((l) => l.id))
  const room = CUSTOM_MAX - here.list.filter((l) => !isBuiltIn(l.id)).length
  const incoming = normalizeLayouts(raw)
    .list.filter((l) => !isBuiltIn(l.id) && !ids.has(l.id))
    .slice(0, Math.max(0, room))
  if (incoming.length) layoutsStore.set((s) => ({ ...s, list: [...s.list, ...incoming] }))
  return incoming.length
}
