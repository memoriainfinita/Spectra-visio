// The app: player, panels and the stage.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { wipeIfAsked } from './app/backup'
import { initControl } from './app/control'
import { initEngine } from './app/engine'
import { initLayouts } from './app/layout'
import { initLibrary } from './app/library'
import { initLive } from './app/live'
import { initLookup } from './app/lookup'
import { initMidi } from './app/midi'
import { initObs } from './app/obs'
import { initOutput } from './app/output'
import { initOverlays } from './app/overlays'
import { initPower } from './app/power'
import { initPresets } from './app/presets'
import { initScenes } from './app/scenes'
import { initRadio } from './app/radio'
import { initTransport } from './app/transport'
import { initTv } from './app/tv'
import { initRecord } from './app/record'
import { initHistory } from './app/history'
import { initScene } from './app/scene'
import { initSettings } from './app/settings'
import { initShaders } from './app/shaders'
import { initTrackAnalysis } from './app/trackAnalysis'
import { initUpdate } from './app/update'
import { initVideoControl } from './app/videoControl'
import '@fontsource-variable/roboto/wght.css'
import './styles/tokens.css'
import './styles/app.css'

// A requested wipe of all the app's data runs before anything reads it.
await wipeIfAsked()
await initSettings()
await initLayouts()
// Imported shaders first: the scene and the presets may point at them.
await initShaders()
await initScene()
initHistory()
await initPresets()
await initScenes()
await initLibrary()
await initEngine()
initLive()
initMidi()
initOutput()
initObs()
initPower()
initUpdate()
await initRecord()
await initOverlays()
await initLookup()
await initTrackAnalysis()
await initRadio()
await initTv()
initTransport()
initVideoControl()
initControl()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
