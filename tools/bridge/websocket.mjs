// The server side of a WebSocket (RFC 6455), as much as the bridge needs: text messages.
import { createHash } from 'node:crypto'

const MAX_MESSAGE = 1024 * 1024
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'

function frame(opcode, payload) {
  const n = payload.length
  let head
  if (n < 126) head = Buffer.from([0x80 | opcode, n])
  else if (n < 65536) {
    head = Buffer.alloc(4)
    head[0] = 0x80 | opcode
    head[1] = 126
    head.writeUInt16BE(n, 2)
  } else {
    head = Buffer.alloc(10)
    head[0] = 0x80 | opcode
    head[1] = 127
    head.writeBigUInt64BE(BigInt(n), 2)
  }
  return Buffer.concat([head, payload])
}

// Answers the upgrade; null when it is not a WebSocket one.
export function acceptSocket(req, socket, { onText, onClose }) {
  const key = req.headers['sec-websocket-key']
  if (!key || String(req.headers.upgrade).toLowerCase() !== 'websocket') return null
  const accept = createHash('sha1').update(key + GUID).digest('base64')
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
  socket.setNoDelay(true)

  let buf = Buffer.alloc(0)
  let parts = []
  let size = 0
  let closed = false
  const end = () => {
    if (closed) return
    closed = true
    socket.destroy()
    onClose()
  }
  socket.on('error', end)
  socket.on('close', end)
  socket.on('data', (d) => {
    buf = Buffer.concat([buf, d])
    while (!closed && buf.length >= 2) {
      const fin = (buf[0] & 0x80) !== 0
      const op = buf[0] & 0x0f
      let n = buf[1] & 0x7f
      let at = 2
      if (n === 126) {
        if (buf.length < 4) return
        n = buf.readUInt16BE(2)
        at = 4
      } else if (n === 127) {
        if (buf.length < 10) return
        n = Number(buf.readBigUInt64BE(2))
        at = 10
      }
      // A client always masks what it sends.
      if (!(buf[1] & 0x80) || n > MAX_MESSAGE) return end()
      if (buf.length < at + 4 + n) return
      const mask = buf.subarray(at, at + 4)
      const data = Buffer.from(buf.subarray(at + 4, at + 4 + n))
      for (let i = 0; i < n; i++) data[i] ^= mask[i & 3]
      buf = buf.subarray(at + 4 + n)
      if (op === 8) {
        socket.write(frame(8, data.subarray(0, 2)))
        return end()
      }
      if (op === 9) socket.write(frame(10, data))
      else if (op === 1 || op === 0) {
        size += n
        if (size > MAX_MESSAGE) return end()
        parts.push(data)
        if (fin) {
          const text = Buffer.concat(parts).toString('utf8')
          parts = []
          size = 0
          onText(text)
        }
      }
    }
  })
  return { send: (text) => { if (!closed) socket.write(frame(1, Buffer.from(text))) }, close: end }
}
