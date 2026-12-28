// OSC 1.0 messages and bundles, read and written.

const pad = (n) => (n + 3) & ~3

function readString(buf, at) {
  const end = buf.indexOf(0, at)
  if (end < 0) throw new Error('unterminated string')
  return [buf.toString('utf8', at, end), pad(end + 1)]
}

function readMessage(buf) {
  const [address, afterAddress] = readString(buf, 0)
  if (!address.startsWith('/')) throw new Error('not an address')
  const args = []
  if (afterAddress >= buf.length) return { address, args }
  let [tags, at] = readString(buf, afterAddress)
  if (!tags.startsWith(',')) return { address, args }
  for (const t of tags.slice(1)) {
    if (t === 'i') { args.push(buf.readInt32BE(at)); at += 4 }
    else if (t === 'f') { args.push(buf.readFloatBE(at)); at += 4 }
    else if (t === 'd') { args.push(buf.readDoubleBE(at)); at += 8 }
    else if (t === 'h') { args.push(Number(buf.readBigInt64BE(at))); at += 8 }
    else if (t === 's' || t === 'S') { const [s, next] = readString(buf, at); args.push(s); at = next }
    else if (t === 'T') args.push(true)
    else if (t === 'F') args.push(false)
    else throw new Error(`type ${t} not supported`)
  }
  return { address, args }
}

// Every message of a packet, those of nested bundles included. Bundles act at once,
// whatever their time tag says. Throws on a packet that is not OSC.
export function readPacket(buf, depth = 0) {
  if (buf.toString('latin1', 0, 8) !== '#bundle\0') return [readMessage(buf)]
  if (depth > 4) throw new Error('bundles too deep')
  const out = []
  for (let at = 16; at < buf.length; ) {
    const size = buf.readInt32BE(at)
    if (size <= 0 || at + 4 + size > buf.length) throw new Error('bad bundle')
    out.push(...readPacket(buf.subarray(at + 4, at + 4 + size), depth + 1))
    at += 4 + size
  }
  return out
}

const string = (s) => {
  const b = Buffer.from(s, 'utf8')
  const out = Buffer.alloc(pad(b.length + 1))
  b.copy(out)
  return out
}

// Numbers go as floats, which every surface takes; true and false as 1 and 0.
export function writeMessage(address, ...args) {
  const tags = args.map((a) => (typeof a === 'string' ? 's' : 'f')).join('')
  const parts = args.map((a) => {
    if (typeof a === 'string') return string(a)
    const b = Buffer.alloc(4)
    b.writeFloatBE(Number(a))
    return b
  })
  return Buffer.concat([string(address), string(`,${tags}`), ...parts])
}
