import { createStore } from '../core/store'

// Short notices at the bottom right of the app, never on the output: one at a time, gone
// after NOTICE_MS, or ACTION_MS when there is something to press in it.

const NOTICE_MS = 2500
const ACTION_MS = 8000

export interface NoticeAction {
  label: string
  run(): void
  // The notice left without the action being used.
  gone?(): void
}

export interface Notice {
  id: number
  text: string
  action?: NoticeAction
}

export const noticeStore = createStore<Notice | null>(null)
let seq = 0
let timer = 0

export function notify(text: string, ms?: number, action?: NoticeAction): void {
  const before = noticeStore.get()
  noticeStore.set({ id: ++seq, text, action })
  wait(ms ?? (action ? ACTION_MS : NOTICE_MS))
  before?.action?.gone?.()
}

function wait(ms: number): void {
  clearTimeout(timer)
  timer = window.setTimeout(dismiss, ms)
}

function dismiss(): void {
  const n = noticeStore.get()
  noticeStore.set(null)
  n?.action?.gone?.()
}

// While the pointer or the focus is on a notice it stays; then it gets its time again.
export function holdNotice(on: boolean): void {
  if (on) clearTimeout(timer)
  else if (noticeStore.get()) wait(ACTION_MS)
}

export function runNotice(): void {
  const action = noticeStore.get()?.action
  if (!action) return
  clearTimeout(timer)
  noticeStore.set(null)
  action.run()
}
