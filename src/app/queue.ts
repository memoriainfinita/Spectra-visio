import { persistence, player } from './engine'
import { keepLyricsOf } from './lyrics'
import { offerUndo } from './undoable'

// Empties the queue. Its files, tags and lyrics stay until the notice that undoes it goes.
export function clearQueue(): void {
  const ids = player.state.get().tracks.map((t) => t.id)
  if (!ids.length) return
  persistence.hold(ids)
  const list = player.takeAll()
  offerUndo(
    'queue.cleared',
    { n: ids.length },
    () => {
      player.putBack(list)
      persistence.letGo(ids)
    },
    () => {
      player.letGo(list)
      persistence.letGo(ids)
      keepLyricsOf(player.keptIds())
    },
  )
}
