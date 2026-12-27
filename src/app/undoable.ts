import { translate, type MessageKey, type Params } from '../i18n'
import { noticeStore, notify, runNotice } from './notices'
import { sceneStore } from './scene'
import { settingsStore } from './settings'

// Deletions outside the scene (saved scenes, presets, shaders, the queue, the recording),
// which the scene's history does not know: a notice that brings back what was deleted.

let offered: { notice: number; scene: unknown } | null = null

// `restore` puts it back; `gone` runs when the notice leaves unused, to let go of what was
// kept for it.
export function offerUndo(key: MessageKey, params: Params | undefined, restore: () => void, gone?: () => void): void {
  const lang = settingsStore.get().lang
  notify(translate(lang, key, params), undefined, {
    label: translate(lang, 'notice.undo'),
    run: () => {
      restore()
      notify(translate(settingsStore.get().lang, 'history.undone'))
    },
    gone,
  })
  offered = { notice: noticeStore.get()!.id, scene: sceneStore.get() }
}

// Ctrl Z right after a deletion undoes it and not the last edit of the scene. False when
// there is none on offer or the scene was edited since.
export function undoOffered(): boolean {
  if (!offered || noticeStore.get()?.id !== offered.notice || sceneStore.get() !== offered.scene) return false
  offered = null
  runNotice()
  return true
}

// `item` back where it was in `list`, unless it is there already.
export function putBack<T extends { id: string }>(list: readonly T[], item: T, index: number): T[] {
  if (list.some((x) => x.id === item.id)) return [...list]
  return [...list.slice(0, index), item, ...list.slice(index)]
}
