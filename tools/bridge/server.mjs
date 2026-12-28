// The bridge: orders come in by OSC (UDP), HTTP or WebSocket, and go out to SpectraVisio,
// which is connected by WebSocket. What the app says of its state is kept for HTTP and may be
// sent on as OSC.
import { createSocket } from 'node:dgram'
import { createServer } from 'node:http'
import { readPacket, writeMessage } from './osc.mjs'
import { acceptSocket } from './websocket.mjs'

export const PAGE_ORIGIN = 'https://memoriainfinita.github.io'
const LOOPBACK = ['127.0.0.1', 'localhost', '[::1]']
const MAX_BODY = 64 * 1024

// `host:port` or a bare host, without its port.
const hostOf = (v = '') => v.replace(/:\d+$/, '').toLowerCase()

function originAllowed(origin, extra) {
  if (origin === PAGE_ORIGIN || extra.includes(origin)) return true
  try {
    const u = new URL(origin)
    return u.protocol === 'http:' && LOOPBACK.includes(u.hostname)
  } catch {
    return false
  }
}

// The changes between two states as OSC messages: the same addresses that give the orders.
export function feedback(before, now) {
  const out = []
  const put = (address, a, b) => {
    if (a !== b) out.push([address, b])
  }
  now.layers?.forEach((l, i) => {
    put(`/visio/layer/${i + 1}/opacity`, before?.layers?.[i]?.opacity, l.opacity)
    put(`/visio/layer/${i + 1}/column`, before?.layers?.[i]?.column, l.column)
  })
  now.knobs?.forEach((k, i) => put(`/visio/knob/${i + 1}`, before?.knobs?.[i]?.value, k.value))
  for (const k of ['crossfader', 'page']) if (now[k] !== undefined) put(`/visio/${k}`, before?.[k], now[k])
  for (const k of ['blackout', 'freeze', 'strobe']) if (now[k] !== undefined) put(`/visio/${k}`, before?.[k], now[k] ? 1 : 0)
  return out
}

const flat = (s) => ({ ...s, blackout: s.blackout ? 1 : 0, freeze: s.freeze ? 1 : 0, strobe: s.strobe ? 1 : 0 })

export async function startBridge({ host = '127.0.0.1', port = 8091, oscPort = 9100, origins = [], reply = null, log = () => {} } = {}) {
  const clients = new Set()
  const local = LOOPBACK.includes(host)
  let state = null

  const order = (message, from, except = null) => {
    const text = JSON.stringify(message)
    let n = 0
    for (const c of clients) {
      if (c === except) continue
      c.send(text)
      n++
    }
    log(`${from}  ${[message.address, ...message.args].join(' ')}${n ? '' : '  (nobody connected)'}`)
    return n
  }

  // --- OSC ---
  const udp = createSocket('udp4')
  udp.on('message', (buf) => {
    try {
      for (const m of readPacket(buf)) if (m.address.startsWith('/visio/')) order(m, 'osc ')
    } catch (e) {
      log(`osc   packet refused: ${e.message}`)
    }
  })
  udp.on('error', (e) => log(`osc   ${e.message}`))

  const tell = (before, now) => {
    if (!reply) return
    for (const [address, value] of feedback(before && flat(before), flat(now))) udp.send(writeMessage(address, value), reply.port, reply.host)
  }

  // Any page in a browser can ask 127.0.0.1 for something: one that is not ours is turned
  // away, and so is a name made to point here.
  const refused = (req) => {
    const { origin, host: asked } = req.headers
    if (origin !== undefined && !originAllowed(origin, origins)) return 'origin not allowed'
    if (origin === undefined && /^(cross-site|same-site)$/.test(String(req.headers['sec-fetch-site']))) return 'origin not allowed'
    if (local && !LOOPBACK.includes(hostOf(asked))) return 'host not allowed'
    return null
  }

  // --- HTTP ---
  const server = createServer((req, res) => {
    const answer = (code, body) => {
      const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      if (req.headers.origin && !refused(req)) headers['Access-Control-Allow-Origin'] = req.headers.origin
      res.writeHead(code, headers)
      res.end(JSON.stringify(body))
    }
    const why = refused(req)
    if (why) return answer(403, { error: why })
    if (req.method !== 'GET' && req.method !== 'POST') return answer(405, { error: 'use GET or POST' })
    let url, address
    try {
      url = new URL(req.url, 'http://bridge')
      address = url.pathname.split('/').map(decodeURIComponent)
    } catch {
      return answer(400, { error: 'bad address' })
    }
    if (url.pathname === '/visio/state') return state ? answer(200, state) : answer(503, { error: 'SpectraVisio is not connected' })
    if (address[1] !== 'visio' || !address[2]) return answer(404, { error: 'orders start with /visio/' })
    let body = ''
    req.on('data', (d) => {
      body += d
      if (body.length > MAX_BODY) req.destroy()
    })
    req.on('end', () => {
      // The segments past the name are values already; one with a slash inside stays whole.
      const args = [...address.slice(3), ...url.searchParams.getAll('value')]
      if (body.trim()) {
        try {
          const v = JSON.parse(body)
          args.push(...(Array.isArray(v) ? v : [v]))
        } catch {
          args.push(body)
        }
      }
      if (!args.every((a) => ['string', 'number', 'boolean'].includes(typeof a))) return answer(400, { error: 'values are text, numbers, true or false' })
      const sent = order({ address: `/visio/${address[2]}`, args }, 'http')
      return sent ? answer(200, { sent }) : answer(503, { error: 'SpectraVisio is not connected' })
    })
  })

  // --- WebSocket ---
  server.on('upgrade', (req, socket) => {
    const why = refused(req)
    if (why) {
      log(`ws    refused ${req.headers.origin ?? ''}: ${why}`)
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    const client = acceptSocket(req, socket, {
      onText: (text) => {
        let m
        try {
          m = JSON.parse(text)
        } catch {
          return
        }
        if (m && typeof m.state === 'object' && m.state) {
          const before = state
          state = m.state
          client.app = true
          tell(before, state)
        } else if (m && typeof m.address === 'string' && m.address.startsWith('/visio/')) {
          // Another program connected here gives orders too.
          order({ address: m.address, args: Array.isArray(m.args) ? m.args : [] }, 'ws  ', client)
        }
      },
      onClose: () => {
        clients.delete(client)
        if (client.app && ![...clients].some((c) => c.app)) state = null
        log(`ws    disconnected (${clients.size} left)`)
      },
    })
    if (!client) return socket.destroy()
    clients.add(client)
    log(`ws    connected (${clients.size})`)
  })

  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, resolve)
  })
  try {
    await new Promise((resolve, reject) => {
      udp.once('error', reject)
      udp.bind(oscPort, host, resolve)
    })
  } catch (e) {
    server.close()
    throw e
  }
  return {
    port: server.address().port,
    oscPort: udp.address().port,
    close: async () => {
      for (const c of clients) c.close()
      udp.close()
      await new Promise((r) => server.close(r))
    },
  }
}
