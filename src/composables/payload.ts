// Shared pivot-fragment payload reader.
//
// The pivot document is made of *fragments*: authored content, config, and
// chunklet definitions, each carried in a raw-text `<script type="text/html">`
// envelope identified by a class (`sp-content`, `sp-config`, `sp-chunklets`).
// There can be several fragments of a kind (e.g. a generated base plus a local
// patch); they are merged in document order.
//
// Boot (`core.ts`), live reload (`core.ts` EventSource handler) and standalone
// export (`export.ts`) all read the same fragments through this module, so the
// fragment shape is encoded in exactly one place.
//
// Merge semantics (see DECISIONS.md "fragments"):
//   - content:   concatenate in document order
//   - config:    deep merge, later wins
//   - chunklets: merge by name, later wins (+ warn), handled in `core.ts`
// The `#sp-init` element is the single explicit behavior channel (`js`,
// `js-mounted`; `css` until styles become first-class fragments).

// Read the authored payload of a raw-text `<script type="text/html">` or an inert
// `<template>` uniformly. Scripts hold escaped text (`textContent`); templates
// hold real elements in a `DocumentFragment` (which has no `innerHTML`), so
// serialize it through a temporary wrapper.
export function readPayload(el: Element): string {
  if (el.tagName === 'TEMPLATE') {
    const div = document.createElement('div')
    div.append((el as HTMLTemplateElement).content.cloneNode(true))
    return div.innerHTML
  }
  return el.textContent || ''
}

// Recursively merge config objects; nested plain objects merge key-by-key, arrays
// and scalars are replaced, `undefined` is ignored, later wins. Used for the
// `config` fragment kind so e.g. `css-vars` composes across fragments.
export function deepMerge<T extends Record<string, any>>(a: T, b: Partial<T>): T {
  const out: Record<string, any> = { ...a }
  for (const [k, v] of Object.entries(b as Record<string, any>)) {
    if (v === undefined) continue
    const prev = out[k]
    if (
      v && typeof v === 'object' && !Array.isArray(v) &&
      prev && typeof prev === 'object' && !Array.isArray(prev)
    ) {
      out[k] = deepMerge(prev, v)
    } else {
      out[k] = v
    }
  }
  return out as T
}

function scriptTexts(root: Document, className: string): string[] {
  return Array.from(root.querySelectorAll(`script.${className}`)).map(readPayload)
}

/** All authored content fragments' markup, in document order. */
export function getContentFragments(root: Document = document): string[] {
  return scriptTexts(root, 'sp-content')
}

/** The full authored slide markup: all content fragments concatenated. */
export function getContentHtml(root: Document = document): string {
  return getContentFragments(root).join('\n')
}

/** All chunklet-definition fragments' raw text, in document order. */
export function getChunkletFragments(root: Document = document): string[] {
  return scriptTexts(root, 'sp-chunklets')
}

/** One resolved plugin entry from the typst carrier (`<script type="text/html"
 *  class="sp-plugins">`, emitted by `#plugin-defs()`): a string (a registered
 *  name, the `#default` pack, or a pass-through name) or a `(name:, options:)`
 *  object (an instantiation with parameters). */
export interface PluginEntry {
  name: string
  options?: Record<string, unknown>
}

/** All plugin entries from the `sp-plugins` carriers, in document order.
 *  String entries normalize to `{ name }`; invalid payloads/entries are
 *  skipped with a warning. `core.ts` resolves them: `#default` → the client
 *  default pack, names → `src/plugins/registry.ts` factories. */
export function getPluginEntries(root: Document = document): PluginEntry[] {
  const out: PluginEntry[] = []
  for (const text of scriptTexts(root, 'sp-plugins')) {
    const t = text.trim()
    if (!t) continue
    try {
      const data = JSON.parse(t)
      if (!Array.isArray(data)) {
        console.warn('sp-plugins: payload is not a JSON array, skipping', t.slice(0, 80))
        continue
      }
      for (const d of data) {
        if (typeof d === 'string' && d) out.push({ name: d })
        else if (d && typeof d.name === 'string') out.push({ name: d.name, options: d.options })
        else console.warn('sp-plugins: invalid entry, skipping', JSON.stringify(d)?.slice(0, 80))
      }
    } catch {
      console.warn('sp-plugins: could not parse payload', t.slice(0, 80))
    }
  }
  return out
}

/** All config fragments, parsed as JSON objects, in document order (invalid or
 *  non-object payloads are skipped with a warning). */
export function getConfigObjects(root: Document = document): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = []
  for (const text of scriptTexts(root, 'sp-config')) {
    const t = text.trim()
    if (!t) continue
    try {
      const data = JSON.parse(t)
      if (data && typeof data === 'object' && !Array.isArray(data)) out.push(data)
      else console.warn('sp-config: payload is not a JSON object, skipping', t.slice(0, 80))
    } catch {
      console.warn('sp-config: could not parse payload', t.slice(0, 80))
    }
  }
  return out
}

/** All config fragments deep-merged (later wins). */
export function getConfig(root: Document = document): Record<string, unknown> {
  return getConfigObjects(root).reduce((acc, cfg) => deepMerge(acc, cfg), {} as Record<string, unknown>)
}

/** The init behavior channel (`<script type="text/html" id="sp-init">`). */
export function getInitEl(root: Document = document): HTMLElement | null {
  return root.getElementById('sp-init')
}

// Matches a content envelope inside a raw HTML string (live reload fetches the
// page as text, not DOM). Matches the class-marker form the producers emit.
const CONTENT_SCRIPT_RE =
  /<script\b[^>]*\bclass\s*=\s*"[^"]*\bsp-content\b[^"]*"[^>]*>([\s\S]*?)<\/script>/gi

/** All authored content fragments' inner text, from a raw HTML string. */
export function extractContentHtml(html: string): string[] {
  const re = new RegExp(CONTENT_SCRIPT_RE.source, 'gi')
  const out: string[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null) out.push(m[1])
  return out
}

