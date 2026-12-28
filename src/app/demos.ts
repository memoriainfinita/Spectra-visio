import { SHADER_EXAMPLES } from '../engine/shaders/examples'
import type { UserShader } from '../engine/shaders/userVisual'
import { defaultOverlays } from '../engine/overlay/settings'
import { DEMOS, demoOf, demoScene, rawDemo, type DemoId } from '../engine/scene/demos'
import { exampleShaderId } from '../engine/scene/exampleScenes'
import { normalizeScene } from '../engine/scene/scene'
import { mergeShaders, renameShaders } from '../engine/show/show'
import { LANGS, translate } from '../i18n'
import { notify } from './notices'
import { sceneStore, showPage } from './scene'
import { settingsStore } from './settings'
import { shadersStore } from './shaders'

// Overlays an example brought, as it brought them: they go with it when another one comes.
function fromExample(overlays: unknown): boolean {
  const now = JSON.stringify(overlays)
  return DEMOS.some((d) => demoOf(d.id).overlays && LANGS.some((l) => JSON.stringify(demoScene(d.id, l).overlays) === now))
}

// Replaces the whole scene with an example one. The overlays stay unless they are part of it;
// Ctrl Z brings the scene back, with its overlays. The shaders it draws with join the user's,
// once: a copy already there is the one used.
export function loadDemo(id: DemoId): void {
  const lang = settingsStore.get().lang
  const demo = demoOf(id)
  const needed = (demo.shaders ?? []).flatMap((x): UserShader[] => {
    const e = SHADER_EXAMPLES.find((s) => s.id === x)
    return e ? [{ id: exampleShaderId(x), name: e.name, format: e.format, source: e.source, added: Date.now() }] : []
  })
  const { add, renamed } = mergeShaders(shadersStore.get(), needed, () => `s${Date.now().toString(36)}e`)
  if (add.length) shadersStore.set((l) => [...l, ...add])
  const scene = normalizeScene(renameShaders(rawDemo(id, lang), renamed))
  sceneStore.set((s) => (demo.overlays ? scene : { ...scene, overlays: fromExample(s.overlays) ? defaultOverlays() : s.overlays }))
  showPage(0)
  notify(translate(lang, 'demo.loaded', { name: translate(lang, demo.name) }))
}
