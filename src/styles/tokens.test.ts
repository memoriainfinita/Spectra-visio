import { describe, expect, it } from 'vitest'
import app from './app.css?raw'
import tokens from './tokens.css?raw'

const hex = (name: string) => tokens.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))![1]

function luminance(color: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

describe('interface colors', () => {
  it('text reads on every surface (WCAG AA, 4.5)', () => {
    for (const surface of ['bg', 'raised']) for (const text of ['text', 'muted', 'accent', 'accent-2', 'danger']) expect(contrast(hex(text), hex(surface)), `${text} on ${surface}`).toBeGreaterThanOrEqual(4.5)
    expect(contrast(hex('on-accent'), hex('accent-fill'))).toBeGreaterThanOrEqual(4.5)
  })

  it('the channels match their colors', () => {
    for (const [channels, name] of [['bg', 'bg'], ['panel', 'raised'], ['accent', 'accent'], ['accent-2', 'accent-2']]) {
      const rgb = tokens.match(new RegExp(`--${channels}-rgb: ([\\d ]+);`))![1].split(' ').map(Number)
      expect(`#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('')}`, name).toBe(hex(name))
    }
  })

  it('the interface takes its colors from here', () => {
    expect(app.length).toBeGreaterThan(10000)
    expect(app.match(/#[0-9a-f]{3,8}\b(?=[^{]*[;}])|rgba?\(\s*\d/gi) ?? []).toEqual([])
  })
})
