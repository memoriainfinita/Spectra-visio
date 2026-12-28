import { effectsSourceLayer, layerAmount, type SceneState } from '../scene/scene'

// What of the visual sources travels to OBS, and at what size. The browser source has no
// files and no camera, so the app sends it the pictures themselves.

export const VIDEO_HEIGHTS = [360, 540, 720] as const
export type VideoHeight = (typeof VIDEO_HEIGHTS)[number]
// Longest side of a still image.
export const STILL_MAX = 1920

// The layers whose source is on show: the ones drawn (whatever their opacity, which a
// modulation may raise at any moment) and the one the composition effects read.
export function layersToSend(scene: SceneState, has: (layer: string) => boolean): string[] {
  const effects = effectsSourceLayer(scene, has)
  return scene.layers.filter((l, i) => has(l.id) && (l.id === effects || layerAmount(scene, i, 1) > 0)).map((l) => l.id)
}

// The size of a picture made to fit, never enlarged.
export function fitWithin(width: number, height: number, maxWidth: number, maxHeight: number): { width: number; height: number } {
  const k = Math.min(1, maxWidth / width, maxHeight / height)
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) }
}
