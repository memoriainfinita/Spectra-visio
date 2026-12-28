export const DEFAULT_CONTROL_URL = 'ws://127.0.0.1:8091'

export interface ControlSettings {
  // Take orders sent through OBS (BroadcastCustomEvent), over the connection to OBS.
  obs: boolean
  // Connect to the bridge, or to whatever speaks as it does.
  bridge: boolean
  url: string
}

export const DEFAULT_CONTROL: ControlSettings = { obs: false, bridge: false, url: DEFAULT_CONTROL_URL }

export const isSocketUrl = (v: unknown): v is string => typeof v === 'string' && /^wss?:\/\/./.test(v) && v.length < 300

export function normalizeControl(raw: unknown): ControlSettings {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_CONTROL
  const r = raw as Record<string, unknown>
  return { obs: r.obs === true, bridge: r.bridge === true, url: isSocketUrl(r.url) ? r.url : DEFAULT_CONTROL.url }
}
