// Built-in anchored call forms. `slide`: the structural anchor (slide-level
// source attributes). `c`/`c1`/`component`: the component call forms —
// anchored unconditionally so every component element carries its own exact
// offset anchor (`fn: "c"`, …) instead of inheriting the enclosing slide's —
// the edit server then writes straight into the call the anchor names (no
// instance-ordinal routing). `drag`: the `drag` component alias
// (common-tags.typ) — anchored like the component forms; its writes take the
// generic named-argument path (`box:` into the `#drag(...)`/`#drag[...]`
// call). The typst side stamps `data-sp-edit-site` only for
// registered/editable elements, so the extra injections cost nothing in
// the HTML.
const SOURCE_FUNCTIONS = ['slide', 'drag', 'c', 'c1', 'component']

// Shared code-unit-indexed scanner. Using `removeComments`/`escapeTypstString`
// from the shared module guarantees injected `offset:` anchors stay byte-stable
// (code units, not code points) when `locateCall` re-scans the same source.
// `literalMask` keeps injections and `ord` counting out of string/raw literals
// (exhibited code must not gain anchors — or injected `#source(...)` text).
import { removeComments, lineAt, escapeTypstString, literalMask, callSiteRegex } from './typst-source-edit.mjs'

// `//source-functions: fn1 fn2` marker comments — tooling metadata for source
// annotation (the built-ins above need no listing; the markers are for
// indirect/wrapper functions). A trailing `// ...` on the same line is a
// comment and ignored; multiple marker lines union. Scanned from the *raw*
// source: comment removal preserves positions but erases the marker text.
function sourceFunctionsFromComments(source) {
  const names = new Set()
  const re = /^[ \t]*\/\/\s*source-functions:\s*(.*)$/gm
  let m
  while ((m = re.exec(source)) !== null) {
    const rest = m[1].split('//')[0]
    for (const tok of rest.split(/[\s,]+/)) {
      if (/^[\w-]+$/.test(tok)) names.add(tok)
    }
  }
  return [...names]
}

function findCalls(clean, funcNames, mask) {
  const calls = []
  for (const name of funcNames) {
    // Same token regex `findCallTokens` counts with, so the injected `ord`
    // values and the server's (fn, ord) fallback cannot diverge.
    const re = callSiteRegex(name)
    let m
    while ((m = re.exec(clean)) !== null) {
      if (mask && mask[m.index]) continue
      calls.push({ index: m.index, name })
    }
  }
  calls.sort((a, b) => a.index - b.index)
  return calls
}

function findSRCMarkers(clean) {
  const markers = []
  const re = /#SRC\b/g
  let m
  while ((m = re.exec(clean)) !== null) {
    markers.push(m.index)
  }
  return markers
}

// Find `#name(...)` call sites (with balanced parens, string literals and
// backslash escapes handled). Indices are relative to `clean` (same positions
// as `source`, since removing comments preserves length).
function findCallArgs(clean, name) {
  const chunks = []
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(String.raw`#${escaped}(?=\s*\(` + ')', 'g')
  let m
  while ((m = re.exec(clean)) !== null) {
    let i = m.index + name.length + 1
    while (i < clean.length && /\s/.test(clean[i])) i++
    if (clean[i] !== '(') continue
    const argsStart = i + 1
    let depth = 0
    let j = argsStart
    let argsEnd = -1
    while (j < clean.length) {
      const c = clean[j]
      if (c === '"') {
        j++
        while (j < clean.length) {
          if (clean[j] === '"' && clean[j - 1] !== '\\') { j++; break }
          j++
        }
        continue
      }
      if (c === '(') depth++
      else if (c === ')') {
        if (depth === 0) { argsEnd = j; break }
        depth--
      }
      j++
    }
    if (argsEnd === -1) continue
    chunks.push({ callStart: m.index, argsStart, argsEnd })
  }
  return chunks
}

// Like `findCallArgs`, but only for calls that carry a `[...]` body, and
// returns the body span too (for chunklets and cache entries, whose raw body
// text is captured verbatim).
function findCallBodies(clean, name) {
  const chunks = []
  for (const call of findCallArgs(clean, name)) {
    let k = call.argsEnd + 1
    while (k < clean.length && /\s/.test(clean[k])) k++
    if (clean[k] !== '[') continue
    let bodyDepth = 0
    let p = k + 1
    let bodyEnd = -1
    while (p < clean.length) {
      const c = clean[p]
      if (c === '\\') { p += 2; continue }
      if (c === '"') {
        p++
        while (p < clean.length) {
          if (clean[p] === '"' && clean[p - 1] !== '\\') { p++; break }
          p++
        }
        continue
      }
      if (c === '[') bodyDepth++
      else if (c === ']') {
        if (bodyDepth === 0) { bodyEnd = p; break }
        bodyDepth--
      }
      p++
    }
    if (bodyEnd === -1) continue
    chunks.push({ callStart: call.callStart, argsEnd: call.argsEnd, bodyStart: k + 1, bodyEnd })
  }
  return chunks
}

function findChunklets(clean) {
  return findCallBodies(clean, 'chunklet')
}

function inChunkBody(chunklets, idx) {
  return chunklets.some(ch => idx >= ch.bodyStart && idx < ch.bodyEnd)
}

// Whether the source contains a `#name(...)` call (no body required, e.g. for
// bodyless helpers like `#resource-defs()`).
function hasCall(clean, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(String.raw`#${escaped}(?=\s*\(` + ')', 'g')
  return re.test(clean)
}

function inAnyBody(bodies, idx) {
  return bodies.some(b => idx >= b.bodyStart && idx < b.bodyEnd)
}

// A call that carries `sp-edit:` (inline control declaration) needs a source
// anchor even when its name wasn't listed in `source-functions`. Candidates
// inside string/raw literals are skipped (exhibited code declares nothing).
function findEditableCallNames(clean, mask) {
  const names = new Set()
  const re = /#([\w-]+)\s*\(/g
  let m
  while ((m = re.exec(clean)) !== null) {
    if (mask && mask[m.index]) continue
    const name = m[1]
    for (const ch of findCallArgs(clean, name)) {
      if (/\bsp-edit\s*:/.test(clean.slice(ch.argsStart, ch.argsEnd))) {
        names.add(name)
        break
      }
    }
  }
  return [...names]
}

// Most components declare controls inside their own definition, so the call
// site in a slide has no inline `sp-edit:` to detect. Attribute the declaration
// to the nearest preceding `#let name(...)` and anchor that function's calls
// sites too. `sp-edit:` occurrences inside literals declare nothing.
function findEditableFunctionNames(clean, mask) {
  const names = new Set()
  const re = /\bsp-edit\s*:/g
  let m
  while ((m = re.exec(clean)) !== null) {
    if (mask && mask[m.index]) continue
    const lets = [...clean.slice(0, m.index).matchAll(/#let\s+([\w-]+)\s*\(/g)]
    const last = lets[lets.length - 1]
    if (last) names.add(last[1])
  }
  return [...names]
}

// The union of configured source-functions and any function detected as
// editable via `sp-edit:`.
function editableSourceFunctions(clean, base, mask) {
  const names = new Set(base)
  for (const name of findEditableCallNames(clean, mask)) names.add(name)
  for (const name of findEditableFunctionNames(clean, mask)) names.add(name)
  return [...names]
}

// The injected anchor carries the exact call offset (`fn`/`ord` fall back when
// the file shifted after compile), so the edit handler can set-prop one named
// argument precisely.
function sourceInject(relPath, prefix, line, call, ord) {
  const file = escapeTypstString(`${prefix}${relPath}`)
  const fn = escapeTypstString(call.name)
  return `#source("${file}", ${line}, offset: ${call.index}, fn: "${fn}", ord: ${ord}) `
}

export function preprocessTypstImported(source, relPath, prefix = '/') {
  const clean = removeComments(source)
  const mask = literalMask(source)
  const markerNames = sourceFunctionsFromComments(source)
  const callSites = findCalls(clean, editableSourceFunctions(clean, [...SOURCE_FUNCTIONS, ...markerNames], mask), mask)
  const usedUpTo = new Map()
  const skipNames = new Set(['no-source-slide'])
  const replacements = []

  for (const call of callSites) {
    if (skipNames.has(call.name)) continue
    const key = call.name
    const count = usedUpTo.get(key) || 0
    usedUpTo.set(key, count + 1)
    const line = lineAt(call.index, clean)
    replacements.push({
      start: call.index,
      insert: sourceInject(relPath, prefix, line, call, count),
    })
  }
  const markers = findSRCMarkers(clean)
  for (const idx of markers) {
    if (mask[idx]) continue
    const line = lineAt(idx, clean)
    replacements.push({
      start: idx,
      insert: `#source("${prefix}${relPath}", ${line})`,
      removeLen: 4,
    })
  }

  let result = source
  replacements.sort((a, b) => b.start - a.start)
  for (const r of replacements) {
    const removeLen = r.removeLen || 0
    result = result.slice(0, r.start) + r.insert + result.slice(r.start + removeLen)
  }
  // TODO: copied from preprocessTypst so can be refactored to avoid duplication
  // NB: not exact copy, removed "if (inAnyBody([..."
  return result
}

export function preprocessTypst(source, relPath, prefix = '/') {
  const clean = removeComments(source)
  const mask = literalMask(source)
  const markerNames = sourceFunctionsFromComments(source)
  let result = source

  // Body spans whose opening call sits inside a literal (an exhibited
  // `#chunklet(…)`/`#add-resource(…)`) are not real bodies — a fake span must
  // not suppress injection for the real code after the fence.
  const chunklets = findChunklets(clean).filter(ch => !mask[ch.callStart])
  const resourceBodies = findCallBodies(clean, 'add-resource').filter(ch => !mask[ch.callStart])
  // `#sp-bibliography(...)` also creates a resource entry (its body has no `[...]`
  // and is not captured by `findCallBodies`, so detect it separately).
  const resourceEntries = resourceBodies.length > 0 || findCallArgs(clean, 'sp-bibliography').length > 0

  const callSites = findCalls(clean, editableSourceFunctions(clean, [...SOURCE_FUNCTIONS, ...markerNames], mask), mask)
  const usedUpTo = new Map()
  const skipNames = new Set(['no-source-slide'])

  const replacements = []

  for (const call of callSites) {
    if (skipNames.has(call.name)) continue
    // Counted even inside captured bodies (they consume an `ord` slot, keeping
    // the numbering aligned with `findCallTokens`, which counts them too) —
    // but never injected: a body's text is captured verbatim into `src:`.
    const key = call.name
    const count = usedUpTo.get(key) || 0
    usedUpTo.set(key, count + 1)
    if (inAnyBody([...chunklets, ...resourceBodies], call.index)) continue
    const line = lineAt(call.index, clean)
    replacements.push({
      start: call.index,
      insert: sourceInject(relPath, prefix, line, call, count),
    })
  }

  const markers = findSRCMarkers(clean)
  for (const idx of markers) {
    if (mask[idx]) continue
    const line = lineAt(idx, clean)
    if (inAnyBody([...chunklets, ...resourceBodies], idx)) continue
    replacements.push({
      start: idx,
      insert: `#source("${prefix}${relPath}", ${line})`,
      removeLen: 4,
    })
  }

  for (const ch of chunklets) {
    const hasSrc = /\bsrc\s*:/.test(clean.slice(ch.callStart, ch.argsEnd))
    if (hasSrc) continue
    // `bodyStart`/`bodyEnd` index `clean`, which has the same positions as
    // `result` (comment removal preserves length). Slice the raw body from
    // `result` — never the original `source` — so positions cannot drift.
    const bodyRaw = result.slice(ch.bodyStart, ch.bodyEnd)
    const escaped = escapeTypstString(bodyRaw)
    replacements.push({
      start: ch.argsEnd,
      insert: `, src: "${escaped}"`,
    })
  }

  replacements.sort((a, b) => b.start - a.start)
  for (const r of replacements) {
    const removeLen = r.removeLen || 0
    result = result.slice(0, r.start) + r.insert + result.slice(r.start + removeLen)
  }

  if (chunklets.length > 0 && !/\bchunklet-defs\b/.test(clean)) {
    result += '\n#chunklet-defs()\n'
  }

  // Auto-append `#resource-defs()` for the bare/demo path (no explicit call).
  // Skip when `main.typ` is in play (it calls `#resource-defs()` itself) or when
  // resource entries exist without the wrapper import (then `resource-defs` would
  // not be in scope).
  const usesMainTyp = hasCall(clean, 'slides-purryst-presentation')
  if (resourceEntries
      && !hasCall(clean, 'resource-defs')
      && !usesMainTyp) {
    result += '\n#resource-defs()\n'
  }

  // Same for `#sp-components`: `#component-defs()` emits the carrier element
  // that lists the runtime `.vue` sources to compile. Skip when `main.typ` is in
  // play (it calls `#component-defs()` itself) or when the deck already calls it.
  const componentEntries = findCallArgs(clean, 'sp-components').length > 0
  if (componentEntries && !hasCall(clean, 'component-defs') && !usesMainTyp) {
    result += '\n#component-defs()\n'
  }

  // `#plugin-defs()` emits the carrier with the resolved client plugin list
  // (the deck's `#sp-init(plugins: ...)` entries, or the default
  // `("#typst:registered", "#typst:default")`). Always appended on the bare
  // path so every deck gets its plugins resolved; skip when `main.typ` is in
  // play (it calls `#plugin-defs()` itself) or the deck already calls it.
  if (!hasCall(clean, 'plugin-defs') && !usesMainTyp) {
    result += '\n#plugin-defs()\n'
  }

  // Same for `#sp-init`: `#sp-init-defs()` emits the payload element. Skip when
  // `main.typ` is in play (it calls `#sp-init-defs()` itself) or when the deck
  // already calls it. Also fire when the deck uses `merge-config`: the shared-
  // base recipe builds the config there (`#let cfg = merge-config(...)`, no `#`
  // prefix) and registers through a `base-init` helper in another file, so
  // `#sp-init` itself may not appear in this file.
  if ((hasCall(clean, 'sp-init') || /merge-config\s*\(/.test(clean))
      && !hasCall(clean, 'sp-init-defs')
      && !usesMainTyp) {
    result += '\n#sp-init-defs()\n'
  }

  return result
}

export function preprocessFile(source, filePath) {
  const rootDir = process.cwd()
  const relPath = filePath.startsWith(rootDir + '/')
    ? filePath.slice(rootDir.length + 1)
    : filePath
  return preprocessTypst(source, relPath)
}

export function quickStringHash(s) {
  let hash = 0
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) - hash) + s.charCodeAt(i)
    hash |= 0
  }
  return hash >>> 0
}
