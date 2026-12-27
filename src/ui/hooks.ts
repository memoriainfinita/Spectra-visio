import { useEffect, useState } from 'react'
import { addPicked, player } from '../app/engine'
import { redo, undo } from '../app/history'
import { runAction } from '../app/live'
import { notify } from '../app/notices'
import { searchStore, settingsUi } from '../app/ui'
import { settingsStore } from '../app/settings'
import { undoOffered } from '../app/undoable'
import { actionForKey, keyCombo } from '../engine/live/live'
import { fromDrop } from '../engine/player/pick'
import { translate } from '../i18n'
import { focusByKeyboard, setFocusByKeyboard } from './focus'
import { useStore } from './useStore'

// Playback position, to the tenth of a second the seek bar moves by: refreshed while playing
// and on state changes otherwise.
const tenth = () => Math.floor(player.position() * 10) / 10
export function usePosition(): number {
  const state = useStore(player.state)
  const [position, setPosition] = useState(tenth)
  useEffect(() => {
    setPosition(tenth())
    if (state.status !== 'playing') return
    let raf = 0
    const tick = () => {
      setPosition(tenth())
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [state])
  return position
}

const LOOK_MS = 250

// Calls `draw` every frame while `el` shows: what a closed tab holds stays mounted, and
// drawing it is work nobody sees.
export function whileShown(el: Element, draw: (now: number) => void): () => void {
  let raf = 0
  let shown = false
  let looked = -Infinity
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    if (now - looked >= LOOK_MS) {
      looked = now
      shown = el.getClientRects().length > 0
    }
    if (shown) draw(now)
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}

const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']

// Whether the focused control uses this key itself: text fields and selects use every key,
// checkboxes Space, sliders the arrows, and buttons reached with the keyboard Space and
// Enter. Anything else is left to the player shortcuts.
// By tag name, not instanceof: a dock in a window of its own has elements of that window.
function ownsKey(target: EventTarget | null, key: string): boolean {
  const el = target as HTMLElement | null
  if (!el || el.nodeType !== 1) return false
  const tag = el.tagName
  if (el.isContentEditable || tag === 'TEXTAREA' || tag === 'SELECT') return true
  // Drawn sliders, such as the knobs.
  if (el.getAttribute('role') === 'slider') return ARROWS.includes(key)
  if (tag === 'BUTTON' || tag === 'SUMMARY' || tag === 'A') return (key === ' ' || key === 'Enter') && focusByKeyboard()
  if (tag !== 'INPUT') return false
  const type = (el as HTMLInputElement).type
  if (type === 'checkbox' || type === 'radio') return key === ' '
  if (type === 'range') return ARROWS.includes(key)
  return true
}

// The live shortcuts, for the app's document and for those of docks in windows of their own.
export function onShortcutKey(e: KeyboardEvent): void {
  if (e.key === 'Tab') setFocusByKeyboard(true)
  // A key being captured for a shortcut, or one a focused control uses.
  if (e.defaultPrevented) return
  // Ctrl K opens the search, also from a text field.
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchStore.set(true)
    return
  }
  // Under a window that asks for an answer or holds the settings, nothing acts on the show.
  const doc = (e.target as Node | null)?.ownerDocument
  if (doc === document && (settingsUi.get().open || doc.querySelector('dialog[open]'))) return
  if (ownsKey(e.target, e.key)) return
  if (undoKey(e)) return
  const combo = keyCombo(e)
  const action = combo && actionForKey(settingsStore.get().live.keys, combo)
  if (!action) return
  runAction(action)
  e.preventDefault()
  // A focused button would also be clicked by the Space keyup.
  const focused = (e.target as Node | null)?.ownerDocument?.activeElement as HTMLElement | null | undefined
  if (focused?.tagName === 'BUTTON') focused.blur()
}

// Ctrl Z undoes, Ctrl Shift Z and Ctrl Y redo (Cmd on a Mac). Text fields keep their own.
function undoKey(e: KeyboardEvent): boolean {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return false
  const k = e.key.toLowerCase()
  const back = k === 'z' && !e.shiftKey
  const again = (k === 'z' && e.shiftKey) || (k === 'y' && !e.shiftKey)
  if (!back && !again) return false
  e.preventDefault()
  if (back && undoOffered()) return true
  const lang = settingsStore.get().lang
  const went = back ? undo() : redo()
  if (!went) notify(translate(lang, back ? 'history.nothingToUndo' : 'history.nothingToRedo'))
  else if (!went.change) notify(translate(lang, back ? 'history.undone' : 'history.redone'))
  else {
    const { area, layer } = went.change
    notify(translate(lang, back ? 'history.undoneWhat' : 'history.redoneWhat', { what: translate(lang, `history.what.${area}`, { n: layer ?? 0 }) }))
  }
  return true
}

const onPress = () => setFocusByKeyboard(false)

// The shortcuts in one document. Returns how to take them off.
export function watchShortcuts(doc: Document): () => void {
  doc.addEventListener('keydown', onShortcutKey)
  doc.addEventListener('pointerdown', onPress, true)
  return () => {
    doc.removeEventListener('keydown', onShortcutKey)
    doc.removeEventListener('pointerdown', onPress, true)
  }
}

export function usePlayerShortcuts(): void {
  useEffect(() => watchShortcuts(document), [])
}

const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')

// Files dropped on a window go to the queue instead of opening in it.
export function takeFileDrops(view: Window, dropped: () => void = () => {}): () => void {
  const over = (e: DragEvent) => {
    if (hasFiles(e)) e.preventDefault()
  }
  const drop = (e: DragEvent) => {
    if (!hasFiles(e) || !e.dataTransfer) return
    e.preventDefault()
    dropped()
    void fromDrop(e.dataTransfer).then(addPicked)
  }
  view.addEventListener('dragover', over)
  view.addEventListener('drop', drop)
  return () => {
    view.removeEventListener('dragover', over)
    view.removeEventListener('drop', drop)
  }
}

// True while files are dragged over the window; dropping adds them to the queue.
export function useFileDrop(): boolean {
  const [over, setOver] = useState(false)
  useEffect(() => {
    let depth = 0
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth++
      setOver(true)
    }
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) setOver(false)
    }
    const stop = takeFileDrops(window, () => {
      depth = 0
      setOver(false)
    })
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragleave', leave)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragleave', leave)
      stop()
    }
  }, [])
  return over
}
