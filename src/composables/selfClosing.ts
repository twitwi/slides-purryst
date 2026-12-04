// Pivot self-closing normalizer (dependency-free, so it can be unit-tested).
//
// The pivot content is parsed through `innerHTML`. The HTML parser does not honor
// `/` on custom elements, so `<sp-anim …/>` would otherwise swallow everything
// that follows into the element. Before parsing we expand self-closed pivot
// elements to `<sp-anim …></sp-anim>`.

// Pivot custom elements that may self-close. This baseline is the registered
// components (mirrors `builtins` in `core.ts`) plus the structural markers the
// pipeline consumes that are not Vue components. Keep in sync with `builtins`.
const PIVOT_SELF_CLOSABLE_TAGS = [
  // registered components
  'sp-alternatives', 'sp-anim', 'sp-drag', 'sp-img', 'sp-include', 'sp-svg',
  'sp-step', 'sp-style', 'sp-toc', 'sp-slide-source', 'sp-bib',
  // structural pivot markers (not registered as Vue components)
  'sp-slide', 'sp-steps', 'sp-jump', 'sp-pause', 'sp-meanwhile', 'sp-notes',
  'sp-before', 'sp-after', 'sp-chunk',
]

let selfClosableTags: ReadonlySet<string> = new Set(PIVOT_SELF_CLOSABLE_TAGS)

// Register self-closable tag names at boot: the pivot baseline plus any
// user-supplied component names (the baseline is always included). Call this once
// in `createSlidesPurryst` before any content is normalized.
export function setSelfClosableTags(names: Iterable<string> = []) {
  selfClosableTags = new Set<string>([...PIVOT_SELF_CLOSABLE_TAGS, ...names])
}

// Expand self-closed pivot elements (`<sp-anim …/>` → `<sp-anim …></sp-anim>`).
// Only tags in the self-closable set are touched, and attribute values are scanned
// quote-aware so a `>` or `/>` inside a value cannot mis-split the tag. Standard
// void (`<br/>`) and foreign (`<path/>`) elements are left for the parser.
export function fixVoidElementsHtml(html: string): string {
  if (!html.includes('/>')) return html
  const tags = selfClosableTags
  let out = ''
  let i = 0
  const n = html.length
  while (i < n) {
    const lt = html.indexOf('<', i)
    if (lt === -1) { out += html.slice(i); break }
    out += html.slice(i, lt)
    const next = html[lt + 1]
    // Only `<` followed by a letter can start a start tag; skip `</`, `<!`, `<?`,
    // and literal `<` (e.g. `a < b`) by copying one char.
    if (next === undefined || !/[a-z]/i.test(next)) {
      out += '<'
      i = lt + 1
      continue
    }
    // Tag name: read until whitespace, `/`, or `>`.
    let j = lt + 1
    while (j < n && !/[\s/>]/.test(html[j])) j++
    const name = html.slice(lt + 1, j)
    // Scan to the tag's `>`, respecting quoted attribute values.
    let k = j
    let end = -1
    let selfClose = false
    while (k < n) {
      const c = html[k]
      if (c === '"' || c === "'") {
        const q = c
        k++
        while (k < n && html[k] !== q) k++
        k++ // past the closing quote (or end)
        continue
      }
      if (c === '>') {
        selfClose = html[k - 1] === '/'
        end = k + 1
        break
      }
      k++
    }
    if (end === -1) { out += html.slice(lt); i = n; break }
    const tagText = html.slice(lt, end)
    if (selfClose && tags.has(name.toLowerCase())) {
      // turn `<x …/>` into `<x …></x>` (attributes kept verbatim)
      const open = tagText.replace(/\/>$/, '>')
      out += `${open}</${name}>`
    } else {
      out += tagText
    }
    i = end
  }
  return out
}
