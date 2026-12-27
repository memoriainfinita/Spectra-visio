import type { KeyboardEvent } from 'react'

// Whether the focus was last put by the keyboard. After a click on a button, Space is still
// play and pause; for who moves with Tab, it presses the button that has the focus.
let byKeyboard = false
export const setFocusByKeyboard = (on: boolean): void => {
  byKeyboard = on
}
export const focusByKeyboard = (): boolean => byKeyboard

const STOPS = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]'

// Tab goes round inside `box`: a window over the app keeps the focus.
export function keepTabInside(e: KeyboardEvent, box: HTMLElement | null): void {
  if (e.key !== 'Tab' || !box) return
  const stops = [...box.querySelectorAll<HTMLElement>(STOPS)].filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0)
  if (!stops.length) return
  const at = box.ownerDocument.activeElement
  const edge = e.shiftKey ? stops[0] : stops[stops.length - 1]
  if (at !== edge && box.contains(at)) return
  e.preventDefault()
  ;(e.shiftKey ? stops[stops.length - 1] : stops[0]).focus()
}
