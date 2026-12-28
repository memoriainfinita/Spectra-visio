import { FolderOpen, Save, Upload } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { mediaBytes, mediaFits, openShow, saveShow, showBusy } from '../app/show'
import { inputsStore } from '../app/visualInput'
import { SHOW_NAME_MAX } from '../engine/show/show'
import { Hint } from './Hint'
import { useStore } from './useStore'
import { useT } from './useT'

// The whole show in one file: saving it, with its videos and images or without, and opening
// one, packed or as a folder.
export function ShowFile() {
  const t = useT()
  const busy = useStore(showBusy)
  // Read again whenever a layer's source changes.
  useStore(inputsStore)
  const bytes = mediaBytes()
  const fits = mediaFits(bytes)
  const [name, setName] = useState('')
  const [media, setMedia] = useState(true)
  const zipInput = useRef<HTMLInputElement>(null)
  const folderInput = useRef<HTMLInputElement>(null)

  // React does not know the attribute that makes the dialog pick a folder.
  useEffect(() => {
    folderInput.current?.setAttribute('webkitdirectory', '')
  }, [])

  const open = (e: ChangeEvent<HTMLInputElement>) => {
    void openShow([...(e.target.files ?? [])])
    e.target.value = ''
  }

  return (
    <>
      <h3 className="muted small">{t('show.title')}</h3>
      <Hint text={t('show.hint')} />
      <form
        className="preset-form"
        onSubmit={(e) => {
          e.preventDefault()
          void saveShow(name, media && fits)
        }}
      >
        <input type="text" aria-label={t('show.name')} placeholder={t('show.name')} maxLength={SHOW_NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" type="submit" disabled={busy || !name.trim()}>
          <Save size={15} aria-hidden /> {t('show.save')}
        </button>
      </form>
      {bytes > 0 && (
        <label className="check">
          <input type="checkbox" checked={media && fits} disabled={!fits} onChange={(e) => setMedia(e.target.checked)} />
          <span>{t(fits ? 'show.media' : 'show.mediaTooBig', { size: (bytes / 1e6).toFixed(1) })}</span>
        </label>
      )}
      <div className="show-open">
        <button className="btn" disabled={busy} onClick={() => zipInput.current?.click()}>
          <Upload size={15} aria-hidden /> {t('show.open')}
        </button>
        <button className="btn" disabled={busy} onClick={() => folderInput.current?.click()}>
          <FolderOpen size={15} aria-hidden /> {t('show.openFolder')}
        </button>
        <input ref={zipInput} type="file" accept=".zip,application/zip" hidden onChange={open} />
        <input ref={folderInput} type="file" hidden onChange={open} />
      </div>
    </>
  )
}
