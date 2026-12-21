// Shared Typst source scanning / editing helpers.
//
// The preprocessor (read-only) and the live edit handler (read-modify-write)
// both need to find calls and named arguments in .typ source. Keeping the
// scanner in one place prevents the two paths from drifting.
//
// Note on offsets: all indices are UTF-16 code-unit offsets, because they are
// later used to slice the ORIGINAL source string (`.slice()` works on code
// units), and the preprocessor injects `#source(..., offset: ...)` that must
// survive comment-stripping byte-for-byte.

export function removeComments(source) {
  const chars = source
  const result = new Array(chars.length).fill('')
  let i = 0
  while (i < chars.length) {
    if (chars[i] === '"') {
      let j = i + 1
      while (j < chars.length) {
        if (chars[j] === '\\') { j += 2; continue }
        if (chars[j] === '"') { j++; break }
        j++
      }
      while (i < j) { result[i] = chars[i]; i++ }
      continue
    }
    if (chars[i] === '/' && i + 1 < chars.length && chars[i + 1] === '/') {
      while (i < chars.length && chars[i] !== '\n') { result[i] = ' '; i++ }
      if (i < chars.length) { result[i] = chars[i]; i++ }
      continue
    }
    if (chars[i] === '/' && i + 1 < chars.length && chars[i + 1] === '*') {
      result[i] = ' '; result[i + 1] = ' '; i += 2
      while (i + 1 < chars.length) {
        if (chars[i] === '*' && chars[i + 1] === '/') {
          result[i] = ' '; result[i + 1] = ' '; i += 2
          break
        }
        result[i] = chars[i] === '\n' ? '\n' : ' '
        i++
      }
      continue
    }
    result[i] = chars[i]
    i++
  }
  return result.join('')
}

export function lineAt(idx, source) {
  return source.slice(0, idx).split('\n').length
}

export function charOffsetOfLine(lines, lineIdx) {
  let off = 0
  for (let i = 0; i < lineIdx; i++) off += lines[i].length + 1
  return off
}

export function escapeTypstString(s) {
  return String(s)
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r/g, '')
    .replace(/\n/g, '\\n')
    .replace(/\t/g, '\\t')
}

export function typstString(s) {
  return `"${escapeTypstString(s)}"`
}

// Typst literal for a control value. Widget kinds (range/select/checkbox) are
// accepted as aliases; the JS type of `value` is authoritative so numeric
// options in a select stay numeric. 'rect' uses the existing pipe-separated
// rbox string format, 'raw' passes a Typst expression through unchanged.
export function serializeControlValue(kind, value) {
  if (kind === 'raw') return String(value)
  if (kind === 'rect') return typstString(value)
  if (value === null || value === undefined) return 'none'
  if (typeof value === 'number') return String(value)
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  if (kind === 'number' || kind === 'range') return String(Number(value))
  if (kind === 'boolean' || kind === 'checkbox') {
    return value === true || value === 'true' ? 'true' : 'false'
  }
  return typstString(value)
}

// Old-value guard: compare parsed numbers numerically so `1.20` in source and
// `1.2` in the compiled payload don't look like a concurrent edit.
export function argMatchesOld(foundValue, old, kind) {
  if (foundValue === old) return true
  // `foundValue` is a slice of source, so a string literal arrives as `"42"`
  // (with quotes). Compare both the quoted form and the unquoted inner text so
  // a numeric/string old still matches.
  const uv =
    typeof foundValue === 'string' && foundValue.length >= 2 && foundValue[0] === '"' && foundValue.endsWith('"')
      ? foundValue.slice(1, -1)
      : foundValue
  if (uv === old) return true
  const expected = serializeControlValue(kind, old)
  if (foundValue === expected || uv === expected) return true
  const a = Number(foundValue)
  const b = Number(old)
  return Number.isFinite(a) && Number.isFinite(b) && a === b
}

function escapeRe(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function skipString(s, i) {
  i++
  while (i < s.length) {
    if (s[i] === '\\') { i += 2; continue }
    if (s[i] === '"') return i + 1
    i++
  }
  return i
}

const OPENERS = { '(': ')', '[': ']', '{': '}' }

// i points at an opening bracket; returns the index just after its match.
// Nested groups of any kind are tracked, so a `)` inside a bracketed body
// doesn't close an argument list.
function skipGroup(s, i) {
  const stack = [OPENERS[s[i]]]
  i++
  for (; i < s.length; i++) {
    const c = s[i]
    if (c === '"') { i = skipString(s, i) - 1; continue }
    if (OPENERS[c]) { stack.push(OPENERS[c]); continue }
    if (c === stack[stack.length - 1]) {
      stack.pop()
      if (stack.length === 0) return i + 1
    }
  }
  return -1
}

// Parse the call starting at `#name` (offset). `clean` must be a
// comment-stripped string of the same length as the original source.
export function parseCallAt(clean, offset, expectedName) {
  if (clean[offset] !== '#') return null
  let i = offset + 1
  const nameStart = i
  while (i < clean.length && /[\w-]/.test(clean[i])) i++
  const name = clean.slice(nameStart, i)
  if (expectedName != null && name !== expectedName) return null

  let j = i
  while (j < clean.length && /\s/.test(clean[j])) j++

  let argsStart = -1
  let argsEnd = -1
  let end = -1
  if (clean[j] === '(') {
    argsStart = j + 1
    const after = skipGroup(clean, j)
    if (after === -1) return null
    argsEnd = after - 1 // index of ')'
    end = after
    j = end
    while (j < clean.length && /\s/.test(clean[j])) j++
  }

  let bracketIndex = -1
  let bodyStart = -1
  let bodyEnd = -1
  if (clean[j] === '[') {
    bracketIndex = j
    bodyStart = j + 1
    const after = skipGroup(clean, j)
    if (after === -1) return null
    bodyEnd = after - 1
    end = after
  } else if (argsStart === -1) {
    return null
  }

  return {
    name,
    start: offset,
    nameEnd: nameStart + name.length,
    argsStart,
    argsEnd,
    bracketIndex,
    bodyStart,
    bodyEnd,
    end,
    hasArgs: argsStart !== -1,
  }
}

// Indices of every `#name` token followed by `(`, `[` or `{`. Matches the
// counting done by the preprocessor when it injects source annotations.
export function findCallTokens(clean, name) {
  const re = new RegExp(String.raw`#${escapeRe(name)}(?=\s*[(\[{])`, 'g')
  const out = []
  let m
  while ((m = re.exec(clean)) !== null) out.push(m.index)
  return out
}

// Locate an editable call by the site emitted into the HTML. The exact offset
// is authoritative; (fn, ord) is the fallback when the file changed after the
// compile that produced the HTML.
export function locateCall(source, site) {
  const clean = removeComments(source)
  if (site && Number.isInteger(site.offset)) {
    const call = parseCallAt(clean, site.offset, site.fn)
    if (call) return call
  }
  if (site && typeof site.fn === 'string' && Number.isInteger(site.ord)) {
    const tokens = findCallTokens(clean, site.fn)
    const token = tokens[site.ord]
    if (token != null) {
      const call = parseCallAt(clean, token, site.fn)
      if (call) return call
    }
  }
  if (site && typeof site.fn === 'string' && Number.isInteger(site.line)) {
    const tokens = findCallTokens(clean, site.fn)
    const from = charOffsetOfLine(source.split('\n'), Math.max(0, site.line - 1))
    const token = tokens.find(t => t >= from)
    if (token != null) {
      const call = parseCallAt(clean, token, site.fn)
      if (call) return call
    }
  }
  return null
}

function skipWhitespace(s, i) {
  while (i < s.length && /\s/.test(s[i])) i++
  return i
}

function findValueEnd(s, start) {
  let depth = 0
  for (let i = start; i < s.length; i++) {
    const c = s[i]
    if (c === '"') { i = skipString(s, i) - 1; continue }
    if (OPENERS[c]) { depth++; continue }
    if (c === ')' || c === ']' || c === '}') {
      if (depth === 0) return i
      depth--
      continue
    }
    if (c === ',' && depth === 0) return i
  }
  return s.length
}

// Find a top-level `key:` in the argument text. `value` is trimmed;
// `valueStart`/`valueEnd` delimit the raw span (including trailing whitespace).
export function findNamedArg(argsText, key) {
  const re = new RegExp(String.raw`\b${escapeRe(key)}\s*:`, 'g')
  let depth = 0
  for (let i = 0; i < argsText.length; i++) {
    const c = argsText[i]
    if (c === '"') { i = skipString(argsText, i) - 1; continue }
    if (OPENERS[c]) { depth++; continue }
    if (c === ')' || c === ']' || c === '}') { depth--; continue }
    if (depth !== 0) continue
    re.lastIndex = i
    const m = re.exec(argsText)
    if (!m || m.index !== i) continue
    const valueStart = skipWhitespace(argsText, re.lastIndex)
    const valueEnd = findValueEnd(argsText, valueStart)
    return {
      keyStart: i,
      colonEnd: re.lastIndex,
      valueStart,
      valueEnd,
      value: argsText.slice(valueStart, valueEnd).trim(),
    }
  }
  return null
}

// Replace a named argument's value, or append it when absent.
export function setNamedArg(argsText, key, literal) {
  const found = findNamedArg(argsText, key)
  if (found) {
    const raw = argsText.slice(found.valueStart, found.valueEnd)
    const trailing = (raw.match(/\s*$/) || [''])[0]
    return argsText.slice(0, found.valueStart) + literal + trailing + argsText.slice(found.valueEnd)
  }

  const trimmed = argsText.trimEnd()
  if (trimmed === '') return `${key}: ${literal}`
  if (argsText.includes('\n')) {
    const lastLine = trimmed.slice(trimmed.lastIndexOf('\n') + 1)
    const indent = (lastLine.match(/^\s*/) || [''])[0]
    const sep = trimmed.endsWith(',') ? '' : ','
    return `${trimmed}${sep}\n${indent}${key}: ${literal}`
  }
  const sep = trimmed.endsWith(',') ? ' ' : ', '
  return `${trimmed}${sep}${key}: ${literal}`
}

// Write the modified argument text back into the full source. For a bracket
// call with no parens, synthesize `(key: ...)` just before the body bracket.
export function replaceCallArgs(source, call, newArgs) {
  if (call.hasArgs) {
    return source.slice(0, call.argsStart) + newArgs + source.slice(call.argsEnd)
  }
  if (call.bracketIndex !== -1) {
    return source.slice(0, call.bracketIndex) + `(${newArgs})` + source.slice(call.bracketIndex)
  }
  return source
}

function escapesDictKey(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Nesting depth (count of open `([{` minus close) over a snippet, used to make
// sure a matched dict key is a *top-level entry* of the enclosing dict rather
// than a key buried inside a nested control group.
function nestingOf(s) {
  let depth = 0
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '"') { i = skipString(s, i) - 1; continue }
    if (OPENERS[c]) depth++
    else if (c === ')' || c === ']' || c === '}') depth--
  }
  return depth
}

// Find a top-level quoted dict entry `":"key": value` or `"key": value` inside
// `dictText`, which is the parenthesised `attrs: ( ... )` body including its
// outer parens (so dict entries sit at nesting depth 1). Matching is
// kebab/camel and `:`-prefix aware: control key `badgeText` also matches an
// authored `"badge-text":` / `":badge-text":` entry.
export function findDictEntry(dictText, key) {
  const cands = [...new Set([key, key.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())])]
  const patterns = []
  for (const c of cands) {
    patterns.push(`"${escapesDictKey(c)}":`, `":${escapesDictKey(c)}":`)
  }
  const re = new RegExp(patterns.join('|'), 'g')
  let m
  while ((m = re.exec(dictText)) !== null) {
    if (nestingOf(dictText.slice(0, m.index)) !== 1) continue
    const keyText = m[0]
    const bound = keyText.startsWith('":')
    const valueStart = skipWhitespace(dictText, re.lastIndex)
    const valueEnd = findValueEnd(dictText, valueStart)
    return { keyText, bound, valueStart, valueEnd, value: dictText.slice(valueStart, valueEnd).trim() }
  }
  return null
}

// Find a direct top-level named argument `key: value` / `"key": value` inside a
// call's argument text. Unlike `findNamedArg` (which treats a quoted key as a
// string literal and skips it), this matches *quoted and unquoted* keys at
// nesting depth 0, kebab/camel aware — so control key `badgeText` finds an
// authored `badge-text:` or `"badge-text":` direct arg.
export function findDirectArg(argsText, key) {
  const cands = [...new Set([key, key.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())])]
  const patterns = []
  for (const c of cands) {
    const ec = escapesDictKey(c)
    patterns.push(`"${ec}":`, `(?:^|[,\\s])${ec}:`)
  }
  const re = new RegExp(patterns.join('|'), 'g')
  let m
  while ((m = re.exec(argsText)) !== null) {
    if (nestingOf(argsText.slice(0, m.index)) !== 0) continue
    const keyText = m[0].trim()
    // value starts right after the final `:` of the matched key
    const colonEnd = m.index + m[0].length
    const valueStart = skipWhitespace(argsText, colonEnd)
    const valueEnd = findValueEnd(argsText, valueStart)
    return { keyText, valueStart, valueEnd, value: argsText.slice(valueStart, valueEnd).trim() }
  }
  return null
}

// JS-literal serialization for a bound (`:key`) dict entry, mirroring the HTML
// writer: numbers bare, booleans keywords, strings single-quoted.
function jsLiteralValue(kind, value) {
  if (kind === 'string' || typeof value === 'string') {
    return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return String(value)
}

// Insert a new `"key": literal` entry into a parenthesised dict literal
// (`attrs: ( "box": …, "bg": "#fff" )`), just before its closing paren.
// `findDictEntry` only recognises *quoted* keys, so the key is always written
// quoted — a bare `font-size: 42` would never be found again and would then
// duplicate on the next edit. Returns the revised dict text.
function insertDictEntry(dictText, key, literal) {
  if (dictText.trimStart().startsWith('(')) {
    const closeIdx = skipGroup(dictText, 0) - 1 // index of the closing `)`
    if (closeIdx >= 0) {
      // Empty dict `(:)` / `( )` → just the entry. (A Typst empty named dict
      // is literally `(:)`, so the inner text may be a bare `:`.)
      const innerText = dictText.slice(1, closeIdx).trim()
      const innerEmpty = innerText === '' || innerText === ':'
      if (innerEmpty) return `(${key}: ${literal})`
      const beforeRaw = dictText.slice(0, closeIdx)
      const wsMatch = beforeRaw.match(/[ \t\r\n]*$/)
      const ws = wsMatch ? wsMatch[0] : ''
      const before = beforeRaw.slice(0, beforeRaw.length - ws.length)
      const sep = before.endsWith(',') ? '' : ','
      return `${before}${sep} ${key}: ${literal}${ws}${dictText.slice(closeIdx)}`
    }
  }
  return null
}

// Update one prop inside a runtime component call: either
//   `#component("tag", attrs: (…))`/`#c("tag", …)` with the key stored as a
//   **nested `attrs:` dict entry** (`"box": …, "badge-text": …`), or the
//   `#c("tag", box: …, …)` convenience form where the key is a **direct named
//   arg** of the call. When the key is absent (the prop is at its descriptor
//   default) the prop is **inserted** into the call so the write lands on the
//   component, not on the enclosing `#slide(...)` — that slide-level fallthrough
//   only applies when no component call matched at all (legacy `#drag`/`#slide`
//   rect sites). Returns null only when the call can't be located or the key's
//   container can't be reached. `old`/`kind` are passed for the scalar
//   old-value guard (two panel edits can't clobber each other); rect edits and
//   inserts skip the guard like the top-level path.
export function applyComponentPropEdit(source, compCall, key, kind, value, old) {
  const argsText = source.slice(compCall.argsStart, compCall.argsEnd)
  const cands = [...new Set([key, key.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())])]
  const insertKey = cands.length > 1 ? cands[1] : cands[0]
  // 1) direct named arg of the call, e.g. `#c("message-box", box: …, "badge-text": …)`
  let named = null
  for (const cand of cands) {
    named = findDirectArg(argsText, cand)
    if (named) break
  }
  if (named) {
    if (kind !== 'rect' && old !== undefined && old !== null && !argMatchesOld(named.value, old, kind)) {
      return { conflict: `Property ${key} changed in source since the edit started` }
    }
    const literal = serializeControlValue(kind, value)
    const trailing = (named.value.match(/\s*$/) || [''])[0]
    const newArgs = argsText.slice(0, named.valueStart) + literal + trailing + argsText.slice(named.valueEnd)
    const updated = source.slice(0, compCall.argsStart) + newArgs + source.slice(compCall.argsEnd)
    return { updated, literal }
  }
  // 2) nested `attrs:` dict, e.g. `#component("message-box", attrs: ("box": …))`
  const attrs = findNamedArg(argsText, 'attrs')
  if (attrs) {
    const dictText = argsText.slice(attrs.valueStart, attrs.valueEnd)
    const entry = findDictEntry(dictText, key)
    if (entry) {
      if (kind !== 'rect' && old !== undefined && old !== null && !argMatchesOld(entry.value, old, kind)) {
        return { conflict: `Property ${key} changed in source since the edit started` }
      }
      const literal = entry.bound
        ? typstString(jsLiteralValue(kind, value))
        : serializeControlValue(kind, value)
      const newDictText = dictText.slice(0, entry.valueStart) + literal + dictText.slice(entry.valueEnd)
      const newArgs = argsText.slice(0, attrs.valueStart) + newDictText + argsText.slice(attrs.valueEnd)
      const updated = source.slice(0, compCall.argsStart) + newArgs + source.slice(compCall.argsEnd)
      return { updated, literal }
    }
    // key absent in the attrs dict → insert a new entry (quoted key so the next
    // edit can find it). Only when the attrs value is a parenthesised dict
    // literal; a variable reference (`attrs: defaults`) can't be edited here.
    const literal = serializeControlValue(kind, value)
    const entryText = insertDictEntry(dictText, `"${insertKey}"`, literal)
    if (entryText) {
      const newArgs = argsText.slice(0, attrs.valueStart) + entryText + argsText.slice(attrs.valueEnd)
      return { updated: source.slice(0, compCall.argsStart) + newArgs + source.slice(compCall.argsEnd), literal }
    }
  }
  // 3) no `attrs:` dict — a bare `#c("tag", …)` convenience form: append a
  // direct named arg. `c()`/`c1()` forward named args into `attrs:`, so this is
  // the correct destination for those calls.
  const literal = serializeControlValue(kind, value)
  const newArgs = setNamedArg(argsText, insertKey, literal)
  if (newArgs !== argsText) {
    return { updated: source.slice(0, compCall.argsStart) + newArgs + source.slice(compCall.argsEnd), literal }
  }
  return null
}

// Locate a component call by the typst side's per-tag instance ordinal: the
// `inst`-th `#c("tag", …)` / `#component("tag", …)` in the *whole file*
// (source order). Preferred over region routing because `inst` is stamped per
// tag at compile time and stays correct even when the site anchor is stolen
// or stale — a component that follows a `#drag` in a slide inherits the drag's
// anchor (the anchor state is the nearest preceding injection), and a host
// replaced by a dev-server remount can carry an old one — while the ordinal
// still identifies the element. Returns null when the ordinal is absent/out
// of range or the tag has no component-call form in the source (legacy
// `#drag`/`sp-edit` sites), so callers can fall back to region routing.
export function findComponentCallByInst(source, tag, inst) {
  if (!Number.isInteger(inst) || inst < 0) return null
  const clean = removeComments(source)
  const re = new RegExp(`#(?:component|c1|c)\\s*\\(\\s*"${escapesDictKey(tag)}"`, 'g')
  let m
  let n = 0
  while ((m = re.exec(clean)) !== null) {
    if (n++ !== inst) continue
    const call = parseCallAt(clean, m.index)
    return call && call.argsStart !== -1 ? call : null
  }
  return null
}

// Locate a runtime component call (`#component("tag", …)` or `#c("tag", …)`)
// inside the region `[start, end)` of `source` (typically the body of an
// enclosing `#slide`). `inst` is the per-tag instance ordinal the typst side
// stamps into the site anchor: the `inst`-th call for this tag in source
// order — several `#c("tag", …)` calls in one slide share the slide anchor,
// and without the ordinal every write would land on the first instance.
// Falls back to the first call in the region when the ordinal is absent or
// out of date (source changed since the compile that produced the anchor).
// Returns the parsed call, or null.
export function findComponentCallInRegion(source, start, end, tag, inst) {
  const clean = removeComments(source)
  const re = new RegExp(`#(?:component|c1|c)\\s*\\(\\s*"${escapesDictKey(tag)}"`, 'g')
  const matches = []
  let m
  while ((m = re.exec(clean)) !== null) matches.push(m.index)
  const inRegion = matches.filter(i => i >= start && i < end)
  if (!inRegion.length) return null
  let target = inRegion[0]
  if (Number.isInteger(inst) && inst >= 0) {
    const cand = matches[inst]
    if (cand != null && cand >= start && cand < end) target = cand
  }
  const call = parseCallAt(clean, target)
  if (call && call.argsStart !== -1) return call
  return null
}
