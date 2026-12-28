import { SOURCE_EVENT, wrap, type SourceMessage } from '../engine/obs/messages'
import { STILL_MAX, fitWithin, layersToSend } from '../engine/obs/sources'
import type { ObsSocket } from '../engine/obs/websocket'
import { sceneStore } from './scene'
import { settingsStore } from './settings'
import { elementsStore } from './visualInput'

// The pictures of the visual sources for the OBS source: a still image once, and again now
// and then for a source that starts later; a video, camera or channel frame by frame, so OBS
// sees the same moment, span and direction as the app.

const VIDEO_GAP_MS = 40
const REPEAT_MS = 3000
// Pictures wait while more than this is queued: the analysis goes first.
const MAX_BACKLOG = 96 * 1024

interface Sender {
  element: HTMLVideoElement | HTMLImageElement
  canvas: HTMLCanvasElement
  busy: boolean
  // When the last picture was taken or repeated, and the moment of the video it was.
  at: number
  moment: number
  height: number
  last: SourceMessage | null
  // It cannot be read (another origin without CORS).
  closed: boolean
}

const senders = new Map<string, Sender>()
// Never the number of an earlier visit, which the OBS source may still hold.
let version = Date.now()

// The layers with a source, for the OBS source to forget the rest.
export function sourceIds(): string[] {
  return settingsStore.get().obs.sources ? [...elementsStore.get().keys()] : []
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

async function take(layer: string, s: Sender, video: boolean, socket: ObsSocket): Promise<void> {
  const el = s.element
  const w = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth
  const h = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight
  if (!w || !h) return
  s.busy = true
  try {
    const size = video ? fitWithin(w, h, Infinity, s.height) : fitWithin(w, h, STILL_MAX, STILL_MAX)
    if (s.canvas.width !== size.width) s.canvas.width = size.width
    if (s.canvas.height !== size.height) s.canvas.height = size.height
    const ctx = s.canvas.getContext('2d')!
    ctx.clearRect(0, 0, size.width, size.height)
    ctx.drawImage(el, 0, 0, size.width, size.height)
    // WebP keeps the transparency of an image; where it is missing the browser gives PNG.
    const blob = await new Promise<Blob | null>((resolve) => s.canvas.toBlob(resolve, video ? 'image/jpeg' : 'image/webp', video ? 0.75 : 0.9))
    if (!blob) return
    const data = await toDataUrl(blob)
    if (senders.get(layer) !== s) return
    s.last = { id: layer, v: ++version, d: data }
    if (socket.ready) socket.emit(SOURCE_EVENT, wrap(s.last))
  } catch {
    s.closed = true
  } finally {
    s.busy = false
  }
}

export function sendSources(socket: ObsSocket, now: number): void {
  const { sources, videoHeight } = settingsStore.get().obs
  const elements = elementsStore.get()
  for (const [id, s] of senders) if (!sources || elements.get(id) !== s.element) senders.delete(id)
  if (!sources || !elements.size || socket.backlog > MAX_BACKLOG) return
  for (const id of layersToSend(sceneStore.get(), (l) => elements.has(l))) {
    const element = elements.get(id)!
    let s = senders.get(id)
    if (!s) senders.set(id, (s = { element, canvas: document.createElement('canvas'), busy: false, at: -Infinity, moment: -1, height: videoHeight, last: null, closed: false }))
    if (s.busy || s.closed) continue
    const video = element instanceof HTMLVideoElement
    const moved = video ? element.readyState >= 2 && (element.currentTime !== s.moment || s.height !== videoHeight) : !s.last
    if (moved && now - s.at >= VIDEO_GAP_MS) {
      s.at = now
      s.height = videoHeight
      if (video) s.moment = element.currentTime
      void take(id, s, video, socket)
    } else if (s.last && now - s.at >= REPEAT_MS) {
      // Paused video or image: the same picture, which a source that has it skips.
      s.at = now
      socket.emit(SOURCE_EVENT, wrap(s.last))
    }
  }
}
