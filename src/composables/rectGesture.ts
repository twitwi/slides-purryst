// Shared gesture math for on-slide geometry editing.
//
// The descriptor-driven custom-component rect overlays (`CompRectOverlay`)
// manipulate a rectangle as x|y|w|h|rotate in *design* pixels and commit its
// final value back to source. The pure helpers below (plus `getSlideScale`)
// are the shared parts, keeping the geometry conventions and grid-snapping
// identical across every rect-controlled component.
//
// INVARIANT: serialized rect values are `"x|y|w|h|rotate"` with integer pixel
// geometry (and 1-decimal rotate), matching what the descriptor `set-prop`
// writes expect.

import { getSlideScale } from './useChunklets'

/** Pointer/touch clientX/clientY. */
export function eventXY(e: MouseEvent | TouchEvent): { clientX: number; clientY: number } {
  if ('touches' in e) {
    return { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY }
  }
  return { clientX: e.clientX, clientY: e.clientY }
}

/** Whole design-pixel snap used for x/y and live geometry. */
export const snapPx = (n: number) => Math.round(n)

/** 20px grid snap used for a `shift`-resize. */
export const snap20 = (n: number) => Math.round(n / 20) * 20

// Which fields an `e.shiftKey` resize forces onto the 20px grid. Only the
// values a direction actually mutates may snap — snapping the anchored corner
// would migrate the whole box.
export const DIR_CHANGES: Record<string, Array<'x' | 'y' | 'w' | 'h'>> = {
  e: ['w'],
  s: ['h'],
  w: ['x', 'w'],
  n: ['y', 'h'],
  ne: ['y', 'h', 'w'],
  nw: ['x', 'y', 'w', 'h'],
  se: ['w', 'h'],
  sw: ['x', 'w', 'h'],
}

export const RESIZE_DIRS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const

/**
 * Serialize live/reference rect values into the canonical `x|y|w|h|rotate`
 * string. Width/height are kept whole (an `auto` w/h passes through so a region
 * can stay unspecified until a gesture writes a real value).
 */
export function rectString(ix: number, iy: number, iw: number | string, ih: number | string, ir: number): string {
  const x = Math.round(ix)
  const y = Math.round(iy)
  const w = typeof iw === 'number' ? Math.round(iw) : iw
  const h = typeof ih === 'number' ? Math.round(ih) : ih
  const r = Math.round(ir * 10) / 10
  return `${x}|${y}|${w}|${h}|${r}`
}

/** Parse a canonical `x|y|w|h|rotate` string into its parts (or null). */
export function parseRectString(value: string | undefined): { x: number; y: number; w: number | string; h: number | string; rotate: number } | null {
  if (!value) return null
  const parts = value.split('|')
  if (parts.length < 5) return null
  const x = parseFloat(parts[0])
  const y = parseFloat(parts[1])
  if (Number.isNaN(x) || Number.isNaN(y)) return null
  const rot = parseFloat(parts[4])
  return {
    x,
    y,
    w: /^\d+\.?\d*$/.test(parts[2]) ? parts[2] : parts[2],
    h: /^\d+\.?\d*$/.test(parts[3]) ? parts[3] : parts[3],
    rotate: Number.isNaN(rot) ? 0 : rot,
  }
}

// --- In-flight gesture gate ---
// An in-place dev rebuild (SSE `update`) remounts slide content: the rect
// region node and the overlay instance are swapped out from under a geometry
// gesture that is still in flight. The gate lets the refresh side defer such
// a rebuild until the last gesture ends (`whenRectGestureIdle`), so a drag
// started right after a previous commit is never interrupted mid-way.
let gestureDepth = 0
const idleHooks = new Set<() => void>()

export function beginRectGesture(): void {
  gestureDepth++
}

export function endRectGesture(): void {
  gestureDepth = Math.max(0, gestureDepth - 1)
  if (gestureDepth === 0 && idleHooks.size) {
    const hooks = [...idleHooks]
    idleHooks.clear()
    for (const hook of hooks) hook()
  }
}

export function isRectGestureActive(): boolean {
  return gestureDepth > 0
}

/** Run `fn` when the last in-flight rect gesture ends — immediately if there is none. */
export function whenRectGestureIdle(fn: () => void): void {
  if (gestureDepth === 0) fn()
  else idleHooks.add(fn)
}
