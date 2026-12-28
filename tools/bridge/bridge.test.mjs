import { createSocket } from 'node:dgram'
import { get, request } from 'node:http'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readPacket, writeMessage } from './osc.mjs'
import { PAGE_ORIGIN, feedback, startBridge } from './server.mjs'

describe('OSC', () => {
  it('reads a message as the specification writes it', () => {
    // The example of the OSC 1.0 document: /oscillator/4/frequency 440.0
    const bytes = Buffer.from('2f6f7363696c6c61746f722f342f6672657175656e6379002c66000043dc0000', 'hex')
    expect(readPacket(bytes)).toEqual([{ address: '/oscillator/4/frequency', args: [440] }])
  })

  it('writes what it reads, text with accents too', () => {
    expect(readPacket(writeMessage('/visio/text', 'Canción', 0.5, true))).toEqual([{ address: '/visio/text', args: ['Canción', 0.5, 1] }])
  })

  it('opens bundles, one inside another', () => {
    const bundle = (...items) => Buffer.concat([Buffer.from('#bundle\0'), Buffer.alloc(8), ...items.flatMap((b) => { const n = Buffer.alloc(4); n.writeInt32BE(b.length); return [n, b] })])
    expect(readPacket(bundle(writeMessage('/a', 1), bundle(writeMessage('/b', 2)))).map((m) => m.address)).toEqual(['/a', '/b'])
  })

  it('throws on anything else', () => {
    for (const b of [Buffer.from('hello'), Buffer.alloc(0), Buffer.from('/a\0\0,i\0\0'), Buffer.from('#bundle\0aaaaaaaa\x7f\xff\xff\xff', 'latin1')]) expect(() => readPacket(b)).toThrow()
  })
})

describe('feedback', () => {
  it('tells only what changed', () => {
    const a = { layers: [{ opacity: 1, column: 0 }], knobs: [{ value: 0 }], crossfader: 0.5, page: 1, blackout: 0, freeze: 0, strobe: 0 }
    expect(feedback(a, { ...a, layers: [{ opacity: 1, column: 3 }], blackout: 1 })).toEqual([['/visio/layer/1/column', 3], ['/visio/blackout', 1]])
    expect(feedback(null, a)).toHaveLength(8)
  })
})

describe('bridge', () => {
  let bridge, app, got, back, replies
  const http = (path, { method = 'GET', headers = {}, body } = {}) =>
    new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port: bridge.port, path, method, headers }, (res) => {
        let text = ''
        res.on('data', (d) => (text += d))
        res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(text), headers: res.headers }))
      })
      req.on('error', reject)
      req.end(body)
    })
  const until = async (test) => {
    for (let i = 0; i < 100 && !test(); i++) await new Promise((r) => setTimeout(r, 10))
    expect(test()).toBeTruthy()
  }

  beforeEach(async () => {
    replies = []
    back = createSocket('udp4')
    back.on('message', (b) => replies.push(...readPacket(b)))
    await new Promise((r) => back.bind(0, '127.0.0.1', r))
    bridge = await startBridge({ port: 0, oscPort: 0, reply: { host: '127.0.0.1', port: back.address().port } })
    got = []
    app = new WebSocket(`ws://127.0.0.1:${bridge.port}`)
    app.onmessage = (e) => got.push(JSON.parse(e.data))
    await new Promise((resolve, reject) => { app.onopen = resolve; app.onerror = reject })
  })
  afterEach(async () => {
    app.close()
    back.close()
    await bridge.close()
  })

  it('passes OSC to the app', async () => {
    const udp = createSocket('udp4')
    udp.send(writeMessage('/visio/clip', 2, 5), bridge.oscPort, '127.0.0.1')
    udp.send(writeMessage('/other/clip', 2, 5), bridge.oscPort, '127.0.0.1')
    udp.send(Buffer.from('noise'), bridge.oscPort, '127.0.0.1')
    udp.send(writeMessage('/visio/text', 'Descanso'), bridge.oscPort, '127.0.0.1')
    await until(() => got.length >= 2)
    udp.close()
    expect(got).toEqual([{ address: '/visio/clip', args: [2, 5] }, { address: '/visio/text', args: ['Descanso'] }])
  })

  it('passes HTTP to the app: values in the address, the query or the body', async () => {
    expect((await http('/visio/scene/Mi%20escena%2F2')).status).toBe(200)
    await http('/visio/crossfader?value=0.3')
    await http('/visio/layer/2/opacity', { method: 'POST', body: '0.5' })
    await http('/visio/text', { method: 'POST', body: 'Hola a todos' })
    await until(() => got.length === 4)
    expect(got).toEqual([
      { address: '/visio/scene', args: ['Mi escena/2'] },
      { address: '/visio/crossfader', args: ['0.3'] },
      { address: '/visio/layer', args: ['2', 'opacity', 0.5] },
      { address: '/visio/text', args: ['Hola a todos'] },
    ])
    expect((await http('/else')).status).toBe(404)
  })

  it('turns other pages away, and names that point here', async () => {
    expect((await http('/visio/blackout/1', { headers: { Origin: 'https://example.com' } })).status).toBe(403)
    expect((await http('/visio/blackout/1', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status).toBe(403)
    expect((await http('/visio/blackout/1', { headers: { Host: 'evil.example:8091' } })).status).toBe(403)
    expect((await http('/visio/blackout/1', { headers: { Origin: 'http://localhost.example.com' } })).status).toBe(403)
    expect(got).toEqual([])
    const ours = await http('/visio/blackout/1', { headers: { Origin: PAGE_ORIGIN } })
    expect([ours.status, ours.headers['access-control-allow-origin']]).toEqual([200, PAGE_ORIGIN])
    const upgrade = await new Promise((resolve) => {
      const req = get({ host: '127.0.0.1', port: bridge.port, headers: { Origin: 'https://example.com', Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', 'Sec-WebSocket-Version': '13' } }, (res) => resolve(res.statusCode))
      req.on('upgrade', () => resolve(101))
    })
    expect(upgrade).toBe(403)
  })

  it('keeps the state of the app, tells it as OSC and forgets it when the app goes', async () => {
    expect((await http('/visio/state')).status).toBe(503)
    const state = { layers: [{ opacity: 0.5, column: 2 }], knobs: [], crossfader: 0.25, page: 1, blackout: false, freeze: false, strobe: false }
    app.send(JSON.stringify({ state }))
    await until(() => replies.length === 7)
    expect(replies.find((m) => m.address === '/visio/crossfader').args).toEqual([0.25])
    expect((await http('/visio/state')).body).toEqual(state)
    app.close()
    await new Promise((r) => setTimeout(r, 100))
    expect((await http('/visio/state')).status).toBe(503)
    expect((await http('/visio/blackout/1')).status).toBe(503)
  })
})
