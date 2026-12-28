# SpectraVisio bridge

A browser cannot receive OSC. This small program does, and HTTP too, and passes the orders to SpectraVisio over a WebSocket. It needs [Node](https://nodejs.org) 20 or later and nothing else.

```
node bridge.mjs
```

Then, in SpectraVisio, **Settings › External control**, switch on **Orders by OSC and HTTP**. The first time, the browser may ask for access to the local network: allow it.

| Option | |
|---|---|
| `--osc 9100` | OSC port (UDP) |
| `--port 8091` | HTTP and WebSocket port |
| `--reply 192.168.1.20:9000` | Send the state of the app there as OSC, for a surface with feedback |
| `--host 0.0.0.0` | Listen on the network, not only on this computer |
| `--origin https://example.com` | Another web address the app is opened from |

It listens on this computer only. With `--host 0.0.0.0` anyone on the network can give orders: there is no password.

## Orders

Layers, columns, pages and knobs are counted from 1. Opacities, the crossfader and knobs go from 0 to 1.

| OSC | What it does |
|---|---|
| `/visio/clip 2 5` | Launch the clip of layer 2, column 5 |
| `/visio/column 12` | Launch column 12, counting every page |
| `/visio/page 2` | Show page 2 of the clips |
| `/visio/layer/2/opacity 0.5` | Opacity of layer 2 |
| `/visio/crossfader 0.3` | Crossfader: 0 is A, 1 is B |
| `/visio/knob/3 0.8` | Knob 3 of the panel |
| `/visio/blackout 1` | Blackout on; `0`, off. Also `/visio/freeze` and `/visio/strobe` |
| `/visio/scene "Club"` | Load a scene by its name, saved or example |
| `/visio/text "Back in 10"` | Text on screen; empty hides it |
| `/visio/action/crossSwap` | Any action of the app |

Actions: `play`, `next`, `previous`, `seekForward`, `seekBack`, `tap`, `auto`, `column1` to `column9` (on the page shown), `pagePrevious`, `pageNext`, `crossA`, `crossSwap`, `crossB`, `blackout`, `freeze`, `strobe` (these three switch), `variation1` to `variation8`.

A button that sends 1 when pressed and 0 when released acts on the press only.

## By HTTP

The same addresses, with the values in the path, in `?value=` or in the body:

```
http://127.0.0.1:8091/visio/clip/2/5
http://127.0.0.1:8091/visio/scene/Club
http://127.0.0.1:8091/visio/crossfader?value=0.3
```

`/visio/state` answers with the state of the app in JSON.

## By WebSocket

Send `{"address": "/visio/clip", "args": [2, 5]}`. What the app says arrives at the bridge as `{"state": {...}}`.

## Through OBS, without the bridge

With SpectraVisio connected to OBS and **Orders through OBS** on, any obs-websocket client can send a `BroadcastCustomEvent` request:

```json
{ "eventData": { "visio": { "address": "/visio/clip", "args": [2, 5] } } }
```
