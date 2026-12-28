import type { SourceMessage } from '../engine/obs/messages'
import type { VisualSource } from '../engine/render/visualInput'

// The visual sources as they arrive from the app, by layer: each picture is drawn on the
// layer's canvas and handed over as a new source, so the renderer uploads it once.

interface Slot {
  canvas: HTMLCanvasElement
  version: number
  decoding: boolean
  // The newest picture that came while another was being decoded.
  next: SourceMessage | null
}

const slots = new Map<string, Slot>()
const shown = new Map<string, VisualSource>()

export const pictures = (): ReadonlyMap<string, VisualSource> => shown

export function takePicture(m: SourceMessage): void {
  if (typeof m.id !== 'string' || typeof m.d !== 'string' || !/^data:image\/(jpeg|webp|png);base64,/.test(m.d)) return
  let s = slots.get(m.id)
  if (!s) slots.set(m.id, (s = { canvas: document.createElement('canvas'), version: -1, decoding: false, next: null }))
  if (m.v === s.version) return
  s.version = m.v
  if (s.decoding) s.next = m
  else void decode(m, s)
}

async function decode(m: SourceMessage, s: Slot): Promise<void> {
  s.decoding = true
  try {
    const img = new Image()
    img.src = m.d
    await img.decode()
    if (slots.get(m.id) !== s) return
    const { canvas } = s
    if (canvas.width !== img.naturalWidth) canvas.width = img.naturalWidth
    if (canvas.height !== img.naturalHeight) canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0)
    shown.set(m.id, { element: canvas, width: canvas.width, height: canvas.height, live: false })
  } catch {
    // A picture that does not decode: the last one stays.
  } finally {
    s.decoding = false
    const next = s.next
    s.next = null
    if (next && slots.get(m.id) === s) void decode(next, s)
  }
}

// Only the layers that still have a source.
export function keepPictures(ids: readonly string[]): void {
  for (const id of [...slots.keys()]) {
    if (ids.includes(id)) continue
    slots.delete(id)
    shown.delete(id)
  }
}
