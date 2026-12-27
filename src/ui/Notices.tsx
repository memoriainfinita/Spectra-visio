import { holdNotice, noticeStore, runNotice } from '../app/notices'
import { useStore } from './useStore'

// The app's notices, announced to screen readers as they come. One can carry a button.
export function Notices() {
  const notice = useStore(noticeStore)
  return (
    <div className="notices" role="status">
      {notice && (
        <p
          key={notice.id}
          className={notice.action ? 'with-action' : undefined}
          onPointerEnter={() => notice.action && holdNotice(true)}
          onPointerLeave={() => notice.action && holdNotice(false)}
          onFocus={() => notice.action && holdNotice(true)}
          onBlur={() => notice.action && holdNotice(false)}
        >
          <span>{notice.text}</span>
          {notice.action && (
            <button className="btn small" onClick={runNotice}>
              {notice.action.label}
            </button>
          )}
        </p>
      )}
    </div>
  )
}
