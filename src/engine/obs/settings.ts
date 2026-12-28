import { VIDEO_HEIGHTS, type VideoHeight } from './sources'
import { DEFAULT_OBS_URL } from './websocket'

export interface ObsSettings {
  // Connect on every visit.
  enabled: boolean
  url: string
  // obs-websocket's server password; kept in this browser's settings only.
  password: string
  // Send the visual sources too, their video at this height.
  sources: boolean
  videoHeight: VideoHeight
}

export const DEFAULT_OBS: ObsSettings = { enabled: false, url: DEFAULT_OBS_URL, password: '', sources: true, videoHeight: 540 }

export function normalizeObs(raw: unknown): ObsSettings {
  if (typeof raw !== 'object' || raw === null) return { ...DEFAULT_OBS }
  const r = raw as Record<string, unknown>
  const url = typeof r.url === 'string' && /^wss?:\/\/./.test(r.url) && r.url.length < 300 ? r.url : DEFAULT_OBS.url
  return {
    enabled: typeof r.enabled === 'boolean' ? r.enabled : DEFAULT_OBS.enabled,
    url,
    password: typeof r.password === 'string' && r.password.length < 300 ? r.password : '',
    sources: typeof r.sources === 'boolean' ? r.sources : DEFAULT_OBS.sources,
    videoHeight: VIDEO_HEIGHTS.find((h) => h === r.videoHeight) ?? DEFAULT_OBS.videoHeight,
  }
}
