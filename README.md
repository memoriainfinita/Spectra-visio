# SpectraVisio

Real-time audio visualizer for the browser: a music player with visuals, a VJ tool for live shows and a source for OBS. Everything runs locally, with no accounts and no telemetry.

[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)

![SpectraVisio playing the example scene](docs/Spectra-visio-demo.png)

**Try it:** https://memoriainfinita.github.io/Spectra-visio/

**Guide:** [docs/guide](docs/guide/README.md), by what you want to do: play music, try the examples, compose, modulate, perform live, OBS and recording, shows and external control.

## Features

- **Player:** files, folders or drag and drop; gapless playback, optional crossfade and volume levelling between tracks; tags and cover art; media keys; the queue survives a reload
- **Sources:** music from Audius into the list, microphone, tab or system audio (Chrome and Edge), internet radio from the radio-browser.info directory or any stream URL (needs CORS)
- **Analysis:** logarithmic bands in left, right and centre; beats per band; BPM with tap tempo; latency compensation. Files are pre-analysed in the background for tempo grid, sections and loudness
- **Visuals:** 21 built-in visualizations on a WebGL2 compositor, Milkdrop presets through Butterchurn, and imported ISF or Shadertoy shaders, with four examples written for the app. Camera, video, image, a live TV channel from the iptv-org lists, or free videos and images from Wikimedia Commons and NASA as the source of a layer, set up in the inspector
- **Modulation:** any parameter of a visualization or effect can follow a band, a beat, an oscillator or a MIDI control; up to 8 shared modulators with a Map mode that highlights the targets
- **Control:** an inspector at composition, layer and clip level; macro knobs with several targets each, range and invert, and launchable variations; a My panel grid for any control of the app; MIDI learn from the right-click menu; undo and redo; a Ctrl K search for controls and actions
- **Effects, presets and browser:** effect chains per layer and on the composition, colour palettes, 42 built-in presets and your own, saved and exported, five example scenes and scenes of your own (the whole composition under a name), thumbnails with categories, search and favourites
- **Live:** up to 8 layers with blend modes, an A/B crossfader, a clip grid of up to eight pages with launchable columns, a performance bar with blackout, freeze, strobe and auto mode, configurable shortcuts, MIDI learn and MIDI clock, and an output window for a projector
- **Overlays:** track title, synced lyrics (LRC, or looked up on LRCLIB if turned on), text and logo
- **Output:** fixed resolutions up to 4K, recording to video with sound, and a transparent source for OBS through obs-websocket, with the camera, videos and images of the layers
- **Shows:** everything in one `.spectra.zip` file: the scene, overlays, shaders, MIDI assignments and visual sources with their files
- **External control:** clips, columns, faders, knobs, scenes and text from another program, through OBS or by OSC and HTTP with a [small bridge](tools/bridge/README.md)
- **Layout:** docks around the stage that move by dragging or from their menu, built-in layouts for a show, for preparing, for two screens and for laptops, saved layouts, a lock, and any dock in a window of its own
- **Everywhere:** installable and offline, touch gestures, keyboard access, photosensitivity notice with a flash limiter, adaptive quality, frame cap and low power mode, Spanish and English, and a backup file to move settings, presets, shaders, favourite stations and channels and saved layouts to another browser

Built and tested on Firefox and Chrome. Safari is not supported.

Feature list and technical design, in Spanish: [docs/funciones.md](docs/funciones.md), [docs/arquitectura.md](docs/arquitectura.md), [docs/interfaz.md](docs/interfaz.md).

## Run

Requires Node.js 20.19+ or 22.12+ and pnpm.

```bash
pnpm install
pnpm dev         # development server
pnpm test        # unit tests
pnpm typecheck
pnpm build       # production build in dist/
```

Every push to `main` runs the checks and, if they pass, publishes to GitHub Pages.

## License

GPL-3.0. See [LICENSE](LICENSE).

## Credits

Developed by [@memoriainfinita](https://github.com/memoriainfinita) with the assistance of Claude (Anthropic).

Milkdrop presets are by members of the Milkdrop community and are not covered by the GPL-3.0 license. See [NOTICE.md](NOTICE.md).
