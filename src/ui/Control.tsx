import { useState } from 'react'
import { controlStore, setControlBridge, setControlObs, setControlUrl } from '../app/control'
import { obsStore } from '../app/obs'
import { settingsStore } from '../app/settings'
import { isSocketUrl } from '../engine/control/settings'
import { Row, Switch } from './SettingRow'
import { useStore } from './useStore'
import { useT } from './useT'

// Settings › External control.
export function Control() {
  const t = useT()
  const control = useStore(settingsStore, (s) => s.control)
  const { status, last } = useStore(controlStore)
  const obsOn = useStore(obsStore, (s) => s.status === 'on')
  const [url, setUrl] = useState(control.url)
  return (
    <>
      <Row title={t('control.obs')} desc={control.obs ? <span role="status">{t(obsOn ? 'control.obsOn' : 'control.obsOff')}</span> : t('control.obsDesc')}>
        <Switch label={t('control.obs')} checked={control.obs} onChange={setControlObs} />
      </Row>
      <Row title={t('control.bridge')} desc={control.bridge ? <span role="status">{t(`control.status.${status}`)}</span> : t('control.bridgeDesc')}>
        <Switch label={t('control.bridge')} checked={control.bridge} onChange={setControlBridge} />
      </Row>
      <Row title={t('control.url')} desc={t('control.urlDesc')}>
        <form
          className="live-row"
          onSubmit={(e) => {
            e.preventDefault()
            setControlUrl(url.trim())
          }}
        >
          <input type="text" aria-label={t('control.url')} spellCheck={false} value={url} onChange={(e) => setUrl(e.target.value)} />
          <button className="btn" type="submit" disabled={url.trim() === control.url || !isSocketUrl(url.trim())}>
            {t('control.save')}
          </button>
        </form>
      </Row>
      {(control.obs || control.bridge) && <Row title={t('control.last')} desc={<span className="mono">{last ?? t('control.none')}</span>} />}
    </>
  )
}
