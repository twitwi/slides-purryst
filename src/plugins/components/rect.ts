// Shared geometry for absolutely-positioned rect props — the `x|y|w|h|rotate`
// string format used by `sp-drag`'s `rbox` and by rect-controlled components
// (`text-box`, …). Units are design px (the slide's coordinate space).
//
// `example/MessageBox.vue` carries its own copy of this logic: runtime SFCs
// (compiled in the browser) cannot import modules. This is the framework-side
// version for build-time components; keep the two semantics in sync.

export interface Rect {
  x: number
  y: number
  w: number
  h: number
  rotate: number
}

function num(raw: string | undefined, fallback: number): number {
  const v = parseFloat((raw ?? '').trim())
  return Number.isFinite(v) ? v : fallback
}

/** Parse an `x|y|w|h|rotate` rect string (missing/tail fields fall back). */
export function parseRect(raw: string | undefined | null): Rect {
  const parts = (raw ?? '').split('|')
  return {
    x: num(parts[0], 0),
    y: num(parts[1], 0),
    w: num(parts[2], 200),
    h: num(parts[3], 100),
    rotate: num(parts[4], 0),
  }
}

/** CSS for an absolutely-positioned region described by a parsed rect. */
export function rectCss(r: Rect): Record<string, string> {
  return {
    position: 'absolute',
    left: `${r.x}px`,
    top: `${r.y}px`,
    width: `${r.w}px`,
    height: `${r.h}px`,
    ...(r.rotate ? { transform: `rotate(${r.rotate}deg)` } : {}),
  }
}

/** Design-px for a prop that accepts a number or a free CSS length string. */
export function px(v: number | string): string {
  return typeof v === 'number' || /^\d+(\.\d+)?$/.test(String(v)) ? `${v}px` : String(v)
}
