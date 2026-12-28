# Run it from another program

A cue program, a lighting desk or a tablet surface can launch clips and columns, move opacities, the crossfader and the knobs, load scenes and change the text on screen. Nobody can read files, change settings or start a recording this way.

![Settings, External control](img/external-control.png)

Both ways are off until you turn them on in **Settings › External control**.

## By OSC or HTTP

A browser cannot receive OSC, so a small program, the bridge, receives it and passes it on.

1. Install [Node](https://nodejs.org) 20 or later and download the [`tools/bridge`](../../tools/bridge) folder
2. In that folder, run `node bridge.mjs`
3. Turn on **Orders by OSC and HTTP**. The browser may ask for access to your local network: allow it
4. Send OSC to port 9100 of this computer, or open an address such as `http://127.0.0.1:8091/visio/column/3`

| Order | What it does |
|---|---|
| `/visio/clip 2 5` | Launch the clip of layer 2, column 5 |
| `/visio/column 12` | Launch column 12, counting every page |
| `/visio/crossfader 0.3` | Move the crossfader |
| `/visio/scene "Club"` | Load a scene by its name |
| `/visio/text "Back in 10"` | Put text on screen |

The [bridge's own page](../../tools/bridge/README.md) has the whole list and its options, such as sending the state back to a surface. It listens on your computer only; if you open it to the network, anyone there can give orders, because it has no password.

## Through OBS

If SpectraVisio is already [connected to OBS](obs-and-recording.md), turn on **Orders through OBS**. Any program that speaks obs-websocket can then send the same orders, with no bridge.
