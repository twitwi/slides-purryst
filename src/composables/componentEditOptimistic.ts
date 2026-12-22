// Optimistic prop-edit layer for mounted custom components.
//
// The live panel patches a selected component's props in place (no remount),
// then POSTs the value back to source. Between the POST confirming and the
// dev-server refresh remounting the deck, the browser may remount the element
// (typst recompile / HTML patch / reload) with the *old* source value. This
// module records those committed-but-unseen writes keyed by global editable
// index so any remount can top the freshly-mounted instances back up, and drops
// them once the incoming source actually reflects the committed value.
//
// `reconcileComponentProps` runs at the tail of every deck rebuild
// (`updateSlides`), so both direct SSE updates and deferred drag-session
// flushes reconcile. `reconcileComponentTemplate` runs at the *head* of the
// same rebuild and rewrites pending values into the template string before
// parse, so a remount never renders a stale frame at all. Confirmation needs
// source-side evidence — the host's compiled attribute/descriptor value or the
// props of a *freshly-mounted* instance. A node this layer optimistically
// patched is not evidence: its value is our own optimism, so such an entry
// stays pending instead of "confirming" itself.

import { patchComponentProps, getMountedComponentAt, editableTagPatternSource } from './customComponents'

export interface PropOverrides {
  [key: string]: number | string | boolean
}

// editableIndex -> committed prop overrides not yet confirmed by a refresh.
export const pendingComponentProps = new Map<number, PropOverrides>()

// editableIndex -> the host node whose live prop we patched for a pending
// write. A node we patched must never confirm its entry (the value on it is
// ours, not the compiled source's); only the descriptor or a fresh instance
// can. WeakRef so a never-confirmed entry cannot pin a detached node.
const patchedNodes = new Map<number, WeakRef<Element>>()

/** Record (or merge) a committed optimistic prop write for `editableIndex`. */
export function notePendingComponentProp(
  editableIndex: number,
  key: string,
  value: number | string | boolean,
  el?: Element | null,
): void {
  const cur = pendingComponentProps.get(editableIndex) ?? {}
  cur[key] = value
  pendingComponentProps.set(editableIndex, cur)
  // Remember the node we patched: it must not later "confirm" this entry.
  if (el) patchedNodes.set(editableIndex, new WeakRef(el))
}

/** Drop a committed write for `editableIndex`/`key` (e.g. on a failed POST). */
export function dropPendingComponentProp(editableIndex: number, key: string): void {
  const cur = pendingComponentProps.get(editableIndex)
  if (!cur) return
  const { [key]: _drop, ...rest } = cur
  if (Object.keys(rest).length) pendingComponentProps.set(editableIndex, rest)
  else {
    pendingComponentProps.delete(editableIndex)
    patchedNodes.delete(editableIndex)
  }
}

/** Find the editable element with a given global editable index in `root`. */
function findByEditableIndex(root: ParentNode, index: number): Element | null {
  for (const el of Array.from(root.querySelectorAll('*'))) {
    const attr = el.getAttribute(':editable-index')
    if (attr != null && attr !== '' && parseInt(attr, 10) === index) return el
  }
  return null
}

/** Current `data-sp-edit` values carried by `el`, keyed by control key. */
function descriptorValues(el: Element): PropOverrides {
  const out: PropOverrides = {}
  let raw: string | null = null
  try { raw = el.getAttribute('data-sp-edit') } catch { return out }
  if (!raw) return out
  let parsed: { controls?: unknown }
  try { parsed = JSON.parse(raw) as { controls?: unknown } } catch { return out }
  const list = parsed?.controls
  if (!Array.isArray(list)) return out
  for (const c of list) {
    if (c && typeof c === 'object' && typeof (c as { key?: unknown }).key === 'string' &&
        (c as { value?: unknown }).value !== undefined) {
      out[(c as { key: string }).key] = (c as unknown as { value: number | string | boolean }).value
    }
  }
  return out
}

/**
 * After a remount the old host elements are gone. Re-locate each pending write's
 * element and re-apply its overrides to the freshly-mounted instance, so the
 * optimistic value survives the refresh until source confirms it. A write is
 * confirmed only by source-side evidence: the element's own `data-sp-edit`
 * current value, or the props of an instance we did *not* patch (a freshly
 * mounted one). A node we patched already shows the committed value — it is
 * kept pending, never re-patched, and never treated as confirmation.
 */
export function reconcileComponentProps(root: ParentNode): void {
  for (const [index, overrides] of Array.from(pendingComponentProps)) {
    const el = findByEditableIndex(root, index)
    if (!el) continue
    const seen = descriptorValues(el)
    // Our own patched node: the value on it is our optimism, not the source's.
    const ours = patchedNodes.get(index)?.deref() === el
    const instProps = ours ? undefined : getMountedComponentAt(el)?.props as Record<string, unknown> | undefined
    const stillPending: PropOverrides = {}
    for (const [key, value] of Object.entries(overrides)) {
      // If source (descriptor or fresh instance) matches the committed value, confirm.
      if (seen[key] === value) continue
      if (instProps && instProps[key] === value) continue
      stillPending[key] = value
      // Re-apply to a fresh node; only a successful patch makes it "ours".
      if (!ours && patchComponentProps(el, key, value)) {
        patchedNodes.set(index, new WeakRef(el))
      }
    }
    if (Object.keys(stillPending).length) pendingComponentProps.set(index, stillPending)
    else {
      pendingComponentProps.delete(index)
      patchedNodes.delete(index)
    }
  }
}

// ---------------------------------------------------------------------------
// Template-level patching — the component-path mirror of the drag path's
// `reconcileOptimistic`. The post-mount reconcile can only fix the DOM after a
// rebuild has already rendered, so a stale payload briefly shows old values
// before the pending write is topped back up — a visible snap-back flicker
// during rapid successive moves. This pass runs at the top of `updateSlides`
// and rewrites pending values into the template string itself, so remounted
// components come up at their committed values; the post-mount reconcile then
// confirms and drops them.
// ---------------------------------------------------------------------------

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function escapeAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

// Attribute-name candidates for a control key, mirroring the server's kebab/
// camel normalization (`findDictEntry`/`findDirectArg`) and component.typ's
// rendering: strings emit a plain `key="v"`, numbers/booleans a bound
// `:key="v"`. A deck's label may be camel or kebab in either form.
function attrCandidates(key: string): string[] {
  const base = [...new Set([key, key.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())])]
  return base.flatMap((b) => [b, ':' + b])
}

// Quote-aware scan of an opening tag starting at `start` (the `<`): the
// index just past the closing `>`, or -1 when unterminated.
function openTagEnd(source: string, start: number): number {
  let i = start + 1
  let quote: string | null = null
  while (i < source.length) {
    const c = source[i]
    if (quote) { if (c === quote) quote = null }
    else if (c === '"' || c === "'") quote = c
    else if (c === '>') return i + 1
    i++
  }
  return -1
}

// The opening-tag span of the `editableIndex`-th editable element, counted in
// document order over the same tag set `annotateEditableWithIndex` uses — so
// the count matches the `:editable-index` the element carries. Null when the
// index does not resolve to a component host (sp-slide is the enclosing
// anchor, never a component prop write target).
function findComponentHost(source: string, editableIndex: number): { start: number; end: number } | null {
  const re = new RegExp(`<(${editableTagPatternSource()})(\\s[^>]*)?(/?)>`, 'gi')
  let count = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(source)) !== null) {
    if (count === editableIndex) {
      const name = m[1].toLowerCase()
      if (name === 'sp-slide') return null
      const end = openTagEnd(source, m.index)
      return end < 0 ? null : { start: m.index, end }
    }
    count++
  }
  return null
}

type AttrPatch = { tag: string; outcome: 'confirmed' | 'patched' | 'pending' }

// Serialize a value the way the source spells it inside `…="…"`: a bound
// attribute carries a JS literal — strings single-quoted, mirroring the
// server's `serializeHtmlValue` and component.typ's bound rendering — while a
// plain attribute (or a bound number/boolean) carries the raw text. Writing a
// bound string bare would turn the template into an expression (`:box="1|2|3"`
// evaluates as bitwise-OR → a Number), so the quotes are part of the value.
function templateLiteral(bound: boolean, value: number | string | boolean): string {
  if (bound && typeof value === 'string') {
    return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
  }
  return escapeAttr(String(value))
}

// Rewrite one control's attribute inside the host's opening tag, keeping its
// existing name/value form, or insert it (component.typ's rendering rule) when
// absent. `confirmed` means the template already carries the committed value.
function patchAttrInTag(tagText: string, key: string, value: number | string | boolean): AttrPatch {
  for (const cand of attrCandidates(key)) {
    const re = new RegExp(`(\\s${escapeRe(cand)}\\s*=\\s*")([^"]*)(")`, 'i')
    const m = re.exec(tagText)
    if (m) {
      const bound = cand.startsWith(':')
      const want = templateLiteral(bound, value)
      // Confirm only against the value in its spelled form: a bound string
      // spelled bare (the corruption this writer prevents) is re-patched to
      // the literal, never confirmed.
      if (m[2] === want) return { tag: tagText, outcome: 'confirmed' }
      const at = m.index + m[1].length
      return { tag: tagText.slice(0, at) + want + tagText.slice(at + m[2].length), outcome: 'patched' }
    }
  }
  const gt = tagText.lastIndexOf('>')
  if (gt < 0) return { tag: tagText, outcome: 'pending' }
  const base = key.replace(/[A-Z]/g, (mm) => '-' + mm.toLowerCase())
  const name = typeof value === 'string' ? base : ':' + base
  const before = tagText.slice(0, gt)
  const selfClose = /\/\s*$/.test(before)
  const body = selfClose ? before.replace(/\/\s*$/, '') : before
  const inserted = `${body} ${name}="${escapeAttr(String(value))}"${selfClose ? ' /' : ''}>`
  return { tag: inserted + tagText.slice(gt + 1), outcome: 'patched' }
}

/**
 * Apply pending prop overrides at the template level: rewrite each host's
 * opening tag so the payload renders at the committed values (no stale frame),
 * and drop entries the template already carries. Hosts that cannot be located
 * or patched are left pending for the post-mount reconcile. Call before parse
 * — the returned string is what gets rendered and snapshotted.
 */
export function reconcileComponentTemplate(source: string): string {
  let s = source
  for (const [index, overrides] of Array.from(pendingComponentProps)) {
    const host = findComponentHost(s, index)
    if (!host) continue
    let tagText = s.slice(host.start, host.end)
    const remaining: PropOverrides = {}
    let changed = false
    for (const [key, value] of Object.entries(overrides)) {
      const r = patchAttrInTag(tagText, key, value)
      if (r.outcome === 'pending') remaining[key] = value
      else if (r.outcome === 'patched') {
        tagText = r.tag
        changed = true
        remaining[key] = value
      }
      // 'confirmed' → drop the key: the template already carries the value.
    }
    if (changed) s = s.slice(0, host.start) + tagText + s.slice(host.end)
    if (Object.keys(remaining).length) pendingComponentProps.set(index, remaining)
    else {
      pendingComponentProps.delete(index)
      patchedNodes.delete(index)
    }
  }
  return s
}
