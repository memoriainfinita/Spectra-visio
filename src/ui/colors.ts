// A color of the interface (styles/tokens.css) for what is drawn on a canvas.
const cache = new Map<string, string>()

export function cssColor(name: '--accent' | '--accent-2' | '--danger'): string {
  let v = cache.get(name)
  if (!v) cache.set(name, (v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()))
  return v
}
