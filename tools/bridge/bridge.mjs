#!/usr/bin/env node
// SpectraVisio bridge: `node bridge.mjs --help`.
import { parseArgs } from 'node:util'
import { startBridge } from './server.mjs'

const HELP = `SpectraVisio bridge: takes orders by OSC and HTTP and passes them to the app.

  node bridge.mjs [options]

  --port <n>          HTTP and WebSocket port (8091)
  --osc <n>           OSC port, UDP (9100)
  --reply <host:port> send the app's state there, as OSC
  --host <address>    address to listen on (127.0.0.1). 0.0.0.0 opens it to the whole
                      network: anyone on it can give orders
  --origin <url>      another web address the app may be opened from; may be repeated
  --quiet             do not write each order
  --help`

const fail = (text) => {
  console.error(text)
  process.exit(1)
}
const port = (text, name) => {
  const n = Number(text)
  return Number.isInteger(n) && n > 0 && n < 65536 ? n : fail(`${name}: ${text} is not a port`)
}

let values
try {
  ;({ values } = parseArgs({
    options: {
      port: { type: 'string', default: '8091' },
      osc: { type: 'string', default: '9100' },
      reply: { type: 'string' },
      host: { type: 'string', default: '127.0.0.1' },
      origin: { type: 'string', multiple: true, default: [] },
      quiet: { type: 'boolean', default: false },
      help: { type: 'boolean', default: false },
    },
  }))
} catch (e) {
  fail(`${e.message}\n\n${HELP}`)
}
if (values.help) {
  console.log(HELP)
  process.exit(0)
}

let reply = null
if (values.reply) {
  const at = values.reply.lastIndexOf(':')
  if (at < 1) fail('--reply: write it as host:port')
  reply = { host: values.reply.slice(0, at), port: port(values.reply.slice(at + 1), '--reply') }
}

try {
  const b = await startBridge({ host: values.host, port: port(values.port, '--port'), oscPort: port(values.osc, '--osc'), origins: values.origin, reply, log: values.quiet ? undefined : (line) => console.log(line) })
  const shown = values.host === '0.0.0.0' ? '127.0.0.1' : values.host
  console.log(`SpectraVisio bridge
  In the app, Settings › External control: ws://${shown}:${b.port}
  OSC   ${values.host}:${b.oscPort} (UDP)
  HTTP  http://${shown}:${b.port}/visio/...${reply ? `\n  State to ${values.reply} (OSC)` : ''}
Ctrl C to stop.`)
} catch (e) {
  fail(e.code === 'EADDRINUSE' ? `A port is taken (${e.message}). Choose others with --port and --osc.` : e.message)
}
