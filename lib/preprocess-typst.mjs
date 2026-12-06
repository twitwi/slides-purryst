const DEFAULT_SOURCE_FUNCTIONS = ['slide', 'drag']

// Shared code-unit-indexed scanner. Using `removeComments`/`escapeTypstString`
// from the shared module guarantees injected `offset:` anchors stay byte-stable
// (code units, not code points) when `locateCall` re-scans the same source.
import { removeComments, lineAt, escapeTypstString } from './typst-source-edit.mjs'

function extractConfig(clean) {
  const configRe = /#sp-config\s*\(/
  const m = configRe.exec(clean)
  if (!m) return { sourceFunctions: [...DEFAULT_SOURCE_FUNCTIONS], start: -1, end: -1 }
  const start = m.index
  let depth = 0
  let i = start + m[0].length
  while (i < clean.length) {
    if (clean[i] === '(') depth++
    else if (clean[i] === ')') { if (depth === 0) break; depth-- }
    else if (clean[i] === '"') {
      i++
      while (i < clean.length) {
        if (clean[i] === '"' && clean[i - 1] !== '\\') break
        i++
      }
    }
    i++
  }
  const end = i + 1
  const configBody = clean.slice(start + m[0].length, end - 1)
  const sfRe = /source-functions\s*:\s*\(([^)]*)\)/
  const sfMatch = sfRe.exec(configBody)
  const extra = sfMatch
    ? sfMatch[1].split(',').map(s => s.trim().replace(/^"(.*)"$/, '$1')).filter(Boolean)
    : []
  return {
    sourceFunctions: [...DEFAULT_SOURCE_FUNCTIONS, ...extra],
    start,
    end,
  }
}

function findCalls(clean, funcNames) {
  const calls = []
  for (const name of funcNames) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`#${escaped}(?=[({\\[]|\\s*\\[)`, 'g')
    let m
    while ((m = re.exec(clean)) !== null) {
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
// anchor even when its name wasn't listed in `source-functions`.
function findEditableCallNames(clean) {
  const names = new Set()
  const re = /#([\w-]+)\s*\(/g
  let m
  while ((m = re.exec(clean)) !== null) {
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
// sites too.
function findEditableFunctionNames(clean) {
  const names = new Set()
  const re = /\bsp-edit\s*:/g
  let m
  while ((m = re.exec(clean)) !== null) {
    const lets = [...clean.slice(0, m.index).matchAll(/#let\s+([\w-]+)\s*\(/g)]
    const last = lets[lets.length - 1]
    if (last) names.add(last[1])
  }
  return [...names]
}

// The union of configured source-functions and any function detected as
// editable via `sp-edit:`.
function editableSourceFunctions(clean, base) {
  const names = new Set(base)
  for (const name of findEditableCallNames(clean)) names.add(name)
  for (const name of findEditableFunctionNames(clean)) names.add(name)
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
  const callSites = findCalls(clean, editableSourceFunctions(clean, DEFAULT_SOURCE_FUNCTIONS))
  // TODO: should have a way to specify source functions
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
    const line = lineAt(idx, clean)
    const cleanSlice = clean.slice(idx, idx + 4)
    const inConfig = config.start >= 0 && idx >= config.start && idx < config.end
    if (inConfig) continue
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
  let clean = removeComments(source)
  const config = extractConfig(clean)
  let result = source

  // The config command is consumed by the preprocessor, not emitted. It must be
  // removed from BOTH the emitted result and the analysis window `clean`, using
  // the same [start, end) span, or every injected call/line offset that follows
  // it lands shifted (a deck's config block would silently mis-anchor edits).
  if (config.start >= 0) {
    result = result.slice(0, config.start) + result.slice(config.end)
    clean = clean.slice(0, config.start) + clean.slice(config.end)
  }

  const chunklets = findChunklets(clean)
  const resourceBodies = findCallBodies(clean, 'add-resource')
  // `#sp-bibliography(...)` also creates a resource entry (its body has no `[...]`
  // and is not captured by `findCallBodies`, so detect it separately).
  const resourceEntries = resourceBodies.length > 0 || findCallArgs(clean, 'sp-bibliography').length > 0

  const callSites = findCalls(clean, editableSourceFunctions(clean, config.sourceFunctions))
  const usedUpTo = new Map()
  const skipNames = new Set(['no-source-slide'])

  const replacements = []

  for (const call of callSites) {
    if (skipNames.has(call.name)) continue
    if (inAnyBody([...chunklets, ...resourceBodies], call.index)) continue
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
    const line = lineAt(idx, clean)
    const cleanSlice = clean.slice(idx, idx + 4)
    const inConfig = config.start >= 0 && idx >= config.start && idx < config.end
    if (inConfig) continue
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
    // `bodyStart`/`bodyEnd` index `clean`, which — like `result` — has the
    // consumed `#sp-config(...)` block removed. Slice the raw body from
    // `result`, never the original `source`: otherwise the captured `src`
    // shifts back by the config block's length and the chunklet body is
    // extracted a few characters off (picking up preceding source).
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
