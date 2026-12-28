import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useEffect } from 'react'
import { loadThumbnails, thumbsStore } from '../app/library'
import { inspectClip, inspectorStore } from '../app/inspector'
import { addPage, clearClip, launchClip, launchColumn, pageShown, pageStore, queuedStore, removePage, saveClip, sceneStore, turnPage } from '../app/scene'
import { CLIP_COLUMNS, MAX_PAGES, pageCount } from '../engine/scene/scene'
import { clipMenu, clipName, columnLabel } from './ClipMenu'
import { useStore } from './useStore'
import { useT } from './useT'
import { Hint } from './Hint'

// The pages of the grid: one before, one after, and adding or taking out the one shown.
function Pages() {
  const t = useT()
  const count = useStore(sceneStore, pageCount)
  const page = Math.min(useStore(pageStore), count - 1)
  const button = (label: string, icon: React.ReactNode, onClick: () => void, disabled: boolean) => (
    <button className="icon-btn small" title={label} aria-label={label} disabled={disabled} onClick={onClick}>
      {icon}
    </button>
  )
  return (
    <div className="head-actions clip-pages" role="group" aria-label={t('clips.pages')}>
      {count > 1 && (
        <>
          {button(t('action.pagePrevious'), <ChevronLeft size={16} />, () => turnPage(-1), page === 0)}
          <span className="mono small" role="status" aria-label={t('clips.page', { n: page + 1, of: count })}>
            {page + 1} / {count}
          </span>
          {button(t('action.pageNext'), <ChevronRight size={16} />, () => turnPage(1), page === count - 1)}
          {button(
            t('clips.removePage', { n: page + 1 }),
            <Trash2 size={15} />,
            () => {
              removePage(page)
              // The columns moved: the Inspector follows the clip the layer plays.
              inspectorStore.set((s) => ({ ...s, column: null }))
            },
            false,
          )}
        </>
      )}
      {button(t('clips.addPage'), <Plus size={16} />, addPage, count >= MAX_PAGES)}
    </div>
  )
}

// The clip grid: a row per layer, top first, and a column per number key.
export function Clips() {
  const t = useT()
  const layers = useStore(sceneStore, (s) => s.layers)
  const columns = useStore(sceneStore, (s) => s.columns)
  const selected = useStore(sceneStore, (s) => s.selected)
  const thumbs = useStore(thumbsStore)
  const queued = useStore(queuedStore)
  const page = pageShown(useStore(pageStore), { columns })
  const shown = Array.from({ length: CLIP_COLUMNS }, (_, c) => page * CLIP_COLUMNS + c)
  const order = layers.map((_, i) => i).reverse()

  useEffect(() => {
    void loadThumbnails()
  }, [])

  return (
    <section className="panel clips">
      <header className="panel-head">
        <h2>{t('clips.title')}</h2>
        <Pages />
      </header>
      <div className="clip-scroll">
        <table className="clip-grid">
          <thead>
            <tr>
              <th />
              {shown.map((c) => {
                const label = columnLabel(columns, c, t)
                const menu = clipMenu({ kind: 'column', column: c })
                return (
                  <th key={c}>
                    <button className="clip-col" title={label} aria-label={label} onClick={() => launchColumn(c)} onContextMenu={menu.onContextMenu} onKeyDown={menu.onMenuKey}>
                      <span>{c + 1}</span>
                      {columns[c] && <span className="clip-col-name">{columns[c]}</span>}
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {order.map((i) => {
              const l = layers[i]
              const n = i + 1
              return (
                <tr key={l.id} className={l.bypass ? 'off' : undefined}>
                  <th scope="row">
                    <span className={`clip-layer${i === selected ? ' on' : ''}`}>{n}</span>
                  </th>
                  {shown.map((c) => {
                    const clip = l.clips[c]
                    const name = clip ? clipName(clip, t) : ''
                    const label = !clip ? t('clips.save', { n, c: c + 1 }) : queued.get(l.id) === c ? t('clips.waiting', { name, n }) : clip.launch === 'beat' ? t('clips.launchBeat', { name, n }) : t('clips.launch', { name, n })
                    const menu = clipMenu({ kind: 'clip', layer: l.id, column: c })
                    const thumb = clip && thumbs[clip.visual]
                    return (
                      <td key={c}>
                        <button
                          className={`clip${clip ? '' : ' empty'}${clip && l.active === c ? ' active' : ''}${queued.get(l.id) === c ? ' queued' : ''}${clip?.launch === 'beat' ? ' on-beat' : ''}`}
                          title={label}
                          aria-label={label}
                          onClick={(e) => {
                            if (clip && !e.shiftKey) launchClip(i, c)
                            else saveClip(i, c)
                            inspectClip(i, c)
                          }}
                          onContextMenu={menu.onContextMenu}
                          onKeyDown={(e) => {
                            if (menu.onMenuKey(e)) return
                            // Shift + Enter saves over a clip, as Shift + click does.
                            if (e.key === 'Enter' && e.shiftKey) {
                              e.preventDefault()
                              saveClip(i, c)
                              return
                            }
                            if (!clip || (e.key !== 'Delete' && e.key !== 'Backspace')) return
                            e.preventDefault()
                            clearClip(i, c)
                          }}
                        >
                          {!clip ? <Plus size={14} /> : thumb ? <img src={thumb} alt="" /> : <span className="clip-name">{name}</span>}
                          {clip?.name && thumb && <span className="clip-label">{clip.name}</span>}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <Hint text={t('clips.hint')} />
    </section>
  )
}
