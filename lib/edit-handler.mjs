import fs from 'fs'
import path from 'path'
import {
  applyComponentPropEdit,
  argMatchesOld,
  componentCallTag,
  findNamedArg,
  locateCall,
  replaceCallArgs,
  serializeControlValue,
  setNamedArg,
} from './typst-source-edit.mjs'

function sendJson(res, status, data) {
  res.setHeader('Content-Type', 'application/json')
  res.writeHead(status)
  res.end(JSON.stringify(data))
}

function readFileSafe(filePath) {
  try { return fs.readFileSync(filePath, 'utf-8') } catch { return null }
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
}

class EditError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// All work here is synchronous, so Node's event loop serializes read-modify-
// write requests already.
//
// The write is deliberately IN PLACE (same inode), not a temp + rename. The
// Typst dev pipeline triggers a recompile off `fs.watch(typFile)` — a per-file
// inode watch. If a set-prop write replaced the file via rename, that inode
// watch would silently stop firing (the watch stays bound to the now-unlinked
// inode), so the deck would never recompile and the preview would go stale
// until the server was restarted. A single synchronous write to the existing
// path keeps the inode alive, so every edit recompiles deterministically. The
// pool of `..sp-*.tmp` files an atomic rename would leave behind is also
// avoided. Writes complete before the watcher's debounced read runs, so a
// partially-written source is never observed in practice.
function writeSourceAtomic(filePath, content) {
  fs.writeFileSync(filePath, content, 'utf-8')
}

function charOffsetOfLine(lines, lineIdx) {
  let off = 0
  for (let i = 0; i < lineIdx; i++) off += lines[i].length + 1
  return off
}

// `rbox: "..."` belonging to the `#drag(` call whose opening paren sits at
// `openParenIdx`, scoped to the call's own paren span (never a following
// drag's). Returns the raw regex match, or null when the call has no `rbox`.
function findAtInCall(content, openParenIdx) {
  let depth = 0
  for (let i = openParenIdx; i < content.length; i++) {
    const c = content[i]
    if (c === '"') {
      i++
      while (i < content.length && !(content[i] === '"' && content[i - 1] !== '\\')) i++
      continue
    }
    if (c === '(') depth++
    else if (c === ')') {
      depth--
      if (depth === 0) return content.slice(openParenIdx, i).match(/rbox:\s*"([^"]*)"/)
    }
  }
  return null
}

// Locate a `#drag(` / `#drag[` call near a source line. Bracket-form calls
// (`#drag[…]`) never carry an `rbox:` argument, so they always come back for
// insertion; paren-form calls get their own `rbox:` (paren-scoped) when present.
function findDragCallAtLine(lines, content, lineNum) {
  const start = Math.max(0, lineNum - 1)
  const searchEnd = Math.min(lines.length, lineNum + 3)
  for (let i = start; i < searchEnd; i++) {
    const open = lines[i].match(/#drag(?:\s*\(|\s*\[)/)
    if (open) {
      const isParen = open[0].endsWith('(')
      const openParenIdx = charOffsetOfLine(lines, i) + open.index + open[0].length - 1
      const atMatch = isParen ? findAtInCall(content, openParenIdx) : null
      return { lineIdx: i, atMatch, openMatch: open }
    }
  }
  return null
}

// Same, but picks the drag call by its ordinal (matches the Typst drag-counter,
// counting both paren- and bracket-form calls).
function findDragCallByIndex(lines, content, dragId) {
  let count = -1
  for (let i = 0; i < lines.length; i++) {
    const open = lines[i].match(/#drag(?:\s*\(|\s*\[)/)
    if (!open) continue
    count++
    if (count === dragId) {
      const isParen = open[0].endsWith('(')
      const openParenIdx = charOffsetOfLine(lines, i) + open.index + open[0].length - 1
      const atMatch = isParen ? findAtInCall(content, openParenIdx) : null
      return { lineIdx: i, atMatch, openMatch: open }
    }
  }
  return null
}

// Turn a drag call that has no `rbox:` into one that does, preserving its form:
// `#drag[…` → `#drag(rbox: "…")[…`, `#drag(…` → `#drag(rbox: "…"…)`.
function insertAtIntoCall(line, openMatch, typstNew) {
  const before = line.slice(0, openMatch.index)
  const after = line.slice(openMatch.index + openMatch[0].length)
  if (openMatch[0].endsWith('(')) return before + '#drag(' + typstNew + ', ' + after
  return before + '#drag(' + typstNew + ')[' + after
}

// Apply a resolved drag edit: replace the call's existing `rbox:` or insert a
// fresh one. Returns true when the source changed.
function applyDragEdit(lines, call, typstNew) {
  if (call.atMatch) {
    lines[call.lineIdx] = lines[call.lineIdx].replace(call.atMatch[0], typstNew)
  } else {
    lines[call.lineIdx] = insertAtIntoCall(lines[call.lineIdx], call.openMatch, typstNew)
  }
  return true
}

// Locate a `#slide(...)[` / `#slide[` call near a source line and the char
// offset of its closing `]` in the raw source.
function findSlideBodyEnd(content, fromIdx) {
  let i = fromIdx
  while (i < content.length && content[i] !== '(' && content[i] !== '[') i++
  if (i >= content.length) return -1
  if (content[i] === '(') {
    let depth = 0
    for (; i < content.length; i++) {
      const c = content[i]
      if (c === '"') {
        i++
        while (i < content.length && !(content[i] === '"' && content[i - 1] !== '\\')) i++
        continue
      }
      if (c === '(') depth++
      else if (c === ')') { if (depth === 0) break; depth-- }
    }
    if (i >= content.length) return -1
    i++
    while (i < content.length && /\s/.test(content[i])) i++
  }
  if (content[i] !== '[') return -1
  let depth = 1
  for (i = i + 1; i < content.length; i++) {
    const c = content[i]
    if (c === '\\') { i++; continue }
    if (c === '"') {
      i++
      while (i < content.length && !(content[i] === '"' && content[i - 1] !== '\\')) i++
      continue
    }
    if (c === '[') depth++
    else if (c === ']') {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

// The component call forms the preprocessor anchors, mapped to the index of
// the tag among the call's top-level string literals (`#c`/`#component` take
// the tag first; `#c1` carries an error-message name before it).
const COMPONENT_CALL_FORMS = { c: 0, component: 0, c1: 1 }

// Apply one typed control value to the named argument of a `.typ` call site.
// Used by `set-prop`; the legacy drag POST route is separate.
function applyPropertyEdit(content, { site, key, value, kind, old }) {
  if (typeof key !== 'string' || key.length === 0) {
    throw new EditError(400, 'Missing property key')
  }
  const call = locateCall(content, site)
  if (!call) {
    throw new EditError(409, 'Could not locate edit site in source (source changed since compile?)')
  }

  // Fast path: the preprocessor anchors every `#c`/`#c1`/`#component` call
  // site, so a component element's anchor names its own call — no instance
  // ordinals or region scans. When the site names a tag, verify it against the
  // call's first (or, for `c1`, second) string literal: a mismatch means the
  // anchor is stale and the write must not land on a different component's
  // call. An unparseable tag (not a string literal) leaves the exact offset as
  // the only — authoritative — locator.
  const tagIndex = COMPONENT_CALL_FORMS[call.name]
  if (tagIndex !== undefined) {
    if (site && typeof site.tag === 'string' && site.tag) {
      const srcTag = componentCallTag(content, call, tagIndex)
      if (srcTag != null && srcTag !== site.tag) {
        throw new EditError(409, `Property ${key}: the located ${call.name} call is for "${srcTag}", not "${site.tag}" (source changed since compile?)`)
      }
    }
    const comp = applyComponentPropEdit(content, call, key, kind, value, old)
    if (comp && comp.updated) return comp
    if (comp && comp.conflict) throw new EditError(409, comp.conflict)
    throw new EditError(409, `Could not apply ${key} to the ${call.name} call (source changed since compile?)`)
  }

  // `#slide(...)` is an enclosing anchor, never an edit target: the slide takes
  // no editable named arguments, so a write located there is only ever valid
  // when it routes into a component call inside it — with per-call component
  // anchors that can no longer happen, so a component-tag site landing on the
  // slide is a stale anchor (e.g. HTML from a pre-anchoring compile). Refuse
  // rather than stamp an argument the slide does not accept, which would
  // corrupt the source and break the next compile.
  if (site && site.tag && (call.name === 'slide' || call.name === 'no-source-slide')) {
    throw new EditError(409, 'Could not locate the component call for this edit in the source (source changed since compile?)')
  }

  // Legacy path: `#drag` rects and `sp-edit` functions — the located call *is*
  // the write target (exact anchor), no fall-through involved.
  const argsText = call.hasArgs ? content.slice(call.argsStart, call.argsEnd) : ''
  const literal = serializeControlValue(kind, value)
  // Rect writes come from gestures and can arrive in quick succession; the old
  // drag handler already did last-write-wins there. Scalar controls (phase 2)
  // use the old-value guard so two panel edits can't clobber each other.
  if (kind !== 'rect' && old !== undefined && old !== null) {
    const found = findNamedArg(argsText, key)
    if (!found || !argMatchesOld(found.value, old, kind)) {
      throw new EditError(409, `Property ${key} changed in source since the edit started`)
    }
  }
  const newArgs = setNamedArg(argsText, key, literal)
  return { updated: replaceCallArgs(content, call, newArgs), literal }
}

function escTagRe(tag) {
  return tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Convert a camelCase prop key to its kebab-case Vue attribute spelling
// (`badgeText` -> `badge-text`, `fontSize` -> `font-size`). Keys that already
// contain kebab or single words are left unchanged. Both spellings resolve to
// the same prop, so the writer matches the form the source actually uses.
function kebabCaseKey(key) {
  return key.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
}

function escRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// Replace (or append) a single attribute of a specific key inside an opening
// tag's attribute region `attrs`. Returns the new region.
//
// Matching is kebab/camel aware: both `key` and its kebab-case spelling are
// tried, so editing prop `badgeText` updates an existing `badge-text="…"` attr
// rather than appending a stray `:badgeText`. The existing form is preserved —
// a bound (`:key=…` / `v-bind:key=…`) attribute is rewritten with a JS literal
// value, while a plain (`key="…"`) attribute is rewritten with the raw string
// (never single-quote-wrapped, so a string prop doesn't come back as
// `text="'Hello'"`). When no existing attribute matches, a bound attribute is
// appended using the kebab-case spelling (the Vue DOM custom-element
// convention) so the value keeps its declared JS type.
//
// Every matcher is delimiter-aware: for a double-quoted value it stops at the
// *closing double quote only*, so a string-literal binding whose value itself
// contains single quotes (`:box="'1|2|3'"`) is matched and rewritten rather
// than being mistaken for an absent attribute.
function rewriteHtmlAttr(attrs, key, kind, value) {
  const names = [...new Set([key, kebabCaseKey(key)])]

  // 1) Bound form `:key="…"` / `:key='…'`.
  for (const n of names) {
    const re = new RegExp(`((?:^|[\\s]):${escRe(n)}\\s*=\\s*(["']))`)
    const m = re.exec(attrs)
    if (!m) continue
    const delim = m[2]
    const afterDelim = m.index + m[1].length
    const closeIdx = attrs.indexOf(delim, afterDelim)
    if (closeIdx === -1) continue
    return attrs.slice(0, afterDelim) + serializeHtmlValue(kind, value) + attrs.slice(closeIdx)
  }

  // 2) Bound form `v-bind:key="…"`.
  for (const n of names) {
    const re = new RegExp(`((?:^|[\\s])v-bind:${escRe(n)}\\s*=\\s*(["']))`)
    const m = re.exec(attrs)
    if (!m) continue
    const delim = m[2]
    const afterDelim = m.index + m[1].length
    const closeIdx = attrs.indexOf(delim, afterDelim)
    if (closeIdx === -1) continue
    return attrs.slice(0, afterDelim) + serializeHtmlValue(kind, value) + attrs.slice(closeIdx)
  }

  // 3) Plain unbound form `key="…"` — write the raw value, not a JS literal.
  for (const n of names) {
    const re = new RegExp(`((?:^|[\\s])${escRe(n)}\\s*=\\s*(["']))`)
    const m = re.exec(attrs)
    if (!m) continue
    const delim = m[2]
    const afterDelim = m.index + m[1].length
    const closeIdx = attrs.indexOf(delim, afterDelim)
    if (closeIdx === -1) continue
    return attrs.slice(0, afterDelim) + String(value) + attrs.slice(closeIdx)
  }

  // 4) No existing attribute -> append a bound attribute (kebab-case name).
  return `${attrs.trimEnd()} :${kebabCaseKey(key)}="${serializeHtmlValue(kind, value)}"`
}

// Serialize a JS literal for an HTML/Vue attribute binding: numbers bare,
// booleans as keywords, strings single-quoted (so `:x="'a b'"` reads back).
function serializeHtmlValue(kind, value) {
  if (kind === 'string' || typeof value === 'string') {
    const s = String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'")
    return `'${s}'`
  }
  if (typeof value === 'boolean') return value ? 'true' : 'false'
  return String(value)
}

export function handleEdit(body, rootDir, method, res) {
  cors(res)

  if (method === 'OPTIONS') { res.writeHead(204); res.end(); return }
  if (method !== 'POST') { res.writeHead(405); res.end('Method not allowed'); return }

  try {
    const data = JSON.parse(body)
    const relPath = (data.file || data.site?.file || '').replace(/^\//, './')
    const filePath = path.resolve(rootDir, relPath)
    if (!filePath.startsWith(rootDir)) { sendJson(res, 403, { error: 'Forbidden' }); return }

    const editableIndex = data.editableIndex
    const useTypst = filePath.endsWith('.typ')
    let content = readFileSafe(filePath)
    if (!content) { sendJson(res, 404, { error: 'File not found' }); return }

    // Generic Typst property edit — the descriptor-driven control layer.
    if (data.action === 'set-prop' && useTypst) {
      try {
        const { updated } = applyPropertyEdit(content, {
          site: data.site,
          key: data.key,
          value: data.value,
          kind: data.kind,
          old: data.old,
        })
        if (updated !== content) writeSourceAtomic(filePath, updated)
        sendJson(res, 200, { ok: true })
      } catch (err) {
        if (err instanceof EditError) sendJson(res, err.status, { error: err.message })
        else throw err
      }
      return
    }

    // SkillProperty edit for pure-HTML decks. Unlike the typst path (which has
    // a rich `#fn(...)` anchor), an HTML element is located by the same global
    // editable index the client computed, over the same tag set it supplies
    // (`editableTags`: sp-drag/sp-slide + registered custom component tags).
    // The prop is written back as an attribute on that element.
    if (data.action === 'set-prop' && !useTypst) {
      const tags = Array.isArray(data.editableTags) && data.editableTags.length
        ? [...new Set([...data.editableTags])]
        : ['sp-drag', 'sp-slide']
      const editableIndex = data.site?.editableIndex ?? data.editableIndex
      if (typeof editableIndex === 'number' && !Number.isInteger(editableIndex)) {
        sendJson(res, 400, { error: 'Bad editable index' }); return
      }
      const TAG_RE = new RegExp(`<(${tags.map(escTagRe).join('|')})(\\s[^>]*)?(/?)>`, 'gi')
      const index = Number(editableIndex)
      let editCount = 0
      let editMatch = null
      let blockStart = -1
      let attrs = null
      let editTag = null
      let editClose = ''
      while ((editMatch = TAG_RE.exec(content)) !== null) {
        if (editCount === index) {
          blockStart = editMatch.index
          attrs = editMatch[2] || ''
          editTag = editMatch[1]
          editClose = editMatch[3] || ''
          break
        }
        editCount++
      }
      if (blockStart === -1) { sendJson(res, 404, { error: `Could not find editable element for index ${index}` }); return }

      const key = data.key
      if (typeof key !== 'string' || key.length === 0) { sendJson(res, 400, { error: 'Missing property key' }); return }
      // Match both `key` and its kebab-case spelling, preserve the matched
      // bound/plain form, and serialize the value to match that form (a JS
      // literal for `:key`, a raw string for `key="…"`).
      let newAttrs = rewriteHtmlAttr(attrs, key, data.kind, data.value)
      if (newAttrs === attrs) { sendJson(res, 404, { error: 'Replacement produced no change' }); return }

      // Rebuild the full opening tag from the captured groups so the element's
      // tag name (and any self-closing slash) is preserved.
      const newOpen = `<${editTag}${newAttrs}${editClose}>`
      const updated = content.slice(0, blockStart) + newOpen + content.slice(blockStart + (editMatch[0].length))
      if (updated === content) { sendJson(res, 404, { error: 'Replacement produced no change' }); return }
      fs.writeFileSync(filePath, updated, 'utf-8')
      sendJson(res, 200, { ok: true })
      return
    }

    // Typst drag edit (legacy drag POST: a rect control bound to `rbox`).
    if (data.dragId != null && useTypst) {
      const newMatch = data.newAttrs?.match(/rbox="([^"]+)"/) // extract just box info from HTML originating message
      if (!newMatch) { sendJson(res, 400, { error: 'Could not parse rbox value from newAttrs' }); return }
      const newValue = newMatch[1]
      const typstNew = `rbox: "${newValue}"`
      const lines = content.split('\n')
      let found = false

      if (data.sourceLine != null) {
        const result = findDragCallAtLine(lines, content, parseInt(data.sourceLine, 10))
        if (result) {
          applyDragEdit(lines, result, typstNew)
          found = true
        }
      }

      if (!found) {
        const result = findDragCallByIndex(lines, content, parseInt(data.dragId, 10))
        if (result) {
          applyDragEdit(lines, result, typstNew)
          found = true
        }
      }

      if (!found) { sendJson(res, 404, { error: `Could not find drag` }); return }
      fs.writeFileSync(filePath, lines.join('\n'), 'utf-8')
      sendJson(res, 200, { ok: true })
      return
    }

    // Typst chunklet insertion
    if (data.action === 'insert-chunk' && data.kind === 'typst') {
      const src = data.src
      if (typeof src !== 'string' || src.trim() === '') { sendJson(res, 400, { error: 'Missing src' }); return }
      const sourceLine = parseInt(data.sourceLine, 10)
      if (!Number.isFinite(sourceLine)) { sendJson(res, 400, { error: 'Missing sourceLine' }); return }
      const lines = content.split('\n')
      const start = Math.max(0, sourceLine - 1)
      const searchEnd = Math.min(lines.length, sourceLine + 3)
      let lineIdx = -1
      let offset = -1
      for (let i = start; i < searchEnd; i++) {
        const m = lines[i].match(/#slide(?=\s*[(\[])/)
        if (m) { lineIdx = i; offset = m.index; break }
      }
      if (lineIdx === -1) { sendJson(res, 404, { error: 'Could not find slide near source line' }); return }
      let charIdx = 0
      for (let i = 0; i < lineIdx; i++) charIdx += lines[i].length + 1
      const closeIdx = findSlideBodyEnd(content, charIdx + offset)
      if (closeIdx === -1) { sendJson(res, 404, { error: 'Could not find end of slide body' }); return }
      const newlineBefore = content.lastIndexOf('\n', closeIdx)
      const leading = content.slice(newlineBefore + 1, closeIdx)
      const baseIndent = leading.length - leading.trimStart().length
      const srcLines = src.split('\n')
      const firstReal = srcLines.find(l => l.trim().length > 0)
      const chunkIndent = firstReal ? firstReal.length - firstReal.trimStart().length : 0
      const allOk = srcLines.every(l => l.slice(0, chunkIndent).trim().length === 0)
      const dedented = allOk ? srcLines.map(l => l.slice(chunkIndent)) : srcLines
      const reindented = dedented.map(l => l.length > 0 ? ' '.repeat(baseIndent + 2) + l : '')
      const updated = content.slice(0, closeIdx) + '\n' + reindented.join('\n') + '\n' + ' '.repeat(baseIndent) + content.slice(closeIdx)
      fs.writeFileSync(filePath, updated, 'utf-8')
      sendJson(res, 200, { ok: true })
      return
    }

    // Chunklet insertion
    if (data.action === 'insert-chunk') {
      const EDITABLE_RE = /<(sp-drag|sp-slide)(\s[^>]*)?(\/?)>/gi
      let editCount = 0
      let editMatch
      let slideStart = 0
      while ((editMatch = EDITABLE_RE.exec(content)) !== null) {
        if (editCount === editableIndex) {
          if (editMatch[1] !== 'sp-slide') { sendJson(res, 400, { error: `Editable index ${editableIndex} is not a slide` }); return }
          slideStart = editMatch.index
          break
        }
        editCount++
      }
      if (!editMatch) { sendJson(res, 404, { error: `Editable index ${editableIndex} not found` }); return }
      const closeTag = '</sp-slide>'
      const closeIdx = content.indexOf(closeTag, slideStart)
      if (closeIdx === -1) { sendJson(res, 404, { error: 'Could not find closing sp-slide tag' }); return }
      const newlineBefore = content.lastIndexOf('\n', closeIdx)
      const leading = content.slice(newlineBefore + 1, closeIdx)
      const baseIndent = leading.length - leading.trimStart().length
      const chunkLines = data.html.split('\n')
      const firstReal = chunkLines.find(l => l.trim().length > 0)
      const chunkIndent = firstReal ? firstReal.length - firstReal.trimStart().length : 0
      const allOk = chunkLines.every(l => l.slice(0, chunkIndent).trim().length === 0)
      const dedented = allOk ? chunkLines.map(l => l.slice(chunkIndent)) : chunkLines
      const reindented = dedented.map(l => l.length > 0 ? ' '.repeat(baseIndent + 2) + l : '')
      const updated = content.slice(0, closeIdx) + '\n' + reindented.join('\n') + '\n' + ' '.repeat(baseIndent) + content.slice(closeIdx)
      fs.writeFileSync(filePath, updated, 'utf-8')
      sendJson(res, 200, { ok: true })
      return
    }

    // HTML drag edit
    const oldAt = (data.oldAttrs || '').trim()
    const newAt = (data.newAttrs || '').trim()
    const isInsert = oldAt === '__sp_insert__'
    const TAG_RE = /<(sp-drag|sp-slide)(\s[^>]*)?(\/?)>/gi
    let editMatch
    let editCount = 0
    let blockStart = -1
    while ((editMatch = TAG_RE.exec(content)) !== null) {
      if (editCount === editableIndex) {
        if (editMatch[1] !== 'sp-drag') { sendJson(res, 400, { error: `Editable index ${editableIndex} is not a drag element` }); return }
        blockStart = editMatch.index
        break
      }
      editCount++
    }
    if (blockStart === -1) { sendJson(res, 404, { error: `Could not find editable element for index ${editableIndex}` }); return }
    const blockEnd = content.indexOf('</sp-drag>', blockStart)
    if (blockEnd === -1) { sendJson(res, 404, { error: 'Could not find closing sp-drag tag' }); return }
    const slice = content.slice(blockStart, blockEnd)

    if (isInsert) {
      const newMatch = newAt?.match(/rbox="([^"]*)"/)
      if (!newMatch) { sendJson(res, 400, { error: 'newAttrs must include rbox="..." attribute' }); return }
      const newVal = newMatch[1]
      const insertRegex = /<sp-drag\b([^>]*?)(\/?\s*>)/i
      const im = insertRegex.exec(slice)
      if (!im) { sendJson(res, 404, { error: 'sp-drag tag not found for insert' }); return }
      // An empty `rbox` the author wrote explicitly must be replaced, not
      // duplicated by the append below.
      const existing = /(<sp-drag\s[^>]*?)rbox="[^"]*"/i.exec(slice)
      const replaced = existing
        ? slice.replace(existing[0], `${existing[1]}rbox="${newVal}"`)
        : slice.replace(insertRegex, `<sp-drag${im[1]} rbox="${newVal}"${im[2]}`)
      const after = content.slice(0, blockStart) + replaced + content.slice(blockEnd)
      if (after === content) { sendJson(res, 404, { error: 'Insertion produced no change' }); return }
      fs.writeFileSync(filePath, after, 'utf-8')
      sendJson(res, 200, { ok: true })
      return
    }

    const atRegex = /rbox="([^"]*)"/
    const oldMatch = oldAt?.match(atRegex)
    if (!oldMatch) { sendJson(res, 400, { error: 'oldAttrs must include rbox="..." attribute' }); return }
    const oldVal = oldMatch[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const newMatch = newAt?.match(atRegex)
    if (!newMatch) { sendJson(res, 400, { error: 'newAttrs must include rbox="..." attribute' }); return }
    const newVal = newMatch[1]
    const tagRegex = new RegExp(`(<sp-drag\\s[^>]*?rbox=")${oldVal}(")`)
    let match = null
    tagRegex.lastIndex = 0
    const sm = tagRegex.exec(slice)
    if (sm) { match = sm; match.index = blockStart + sm.index }
    let updated
    if (match) {
      updated = content.slice(0, blockStart) + slice.replace(match[0], `${match[1]}${newVal}${match[2]}`) + content.slice(blockEnd)
    } else {
      // The on-disk value raced ahead of this POST's `oldAt` baseline (an
      // earlier write already landed). The drag is still identified by
      // editableIndex, so overwrite whatever `rbox=` it currently carries
      // (last-write-wins) instead of failing the save.
      const anyAt = /(<sp-drag\s[^>]*?rbox=")[^"]*(")/i.exec(slice)
      if (!anyAt) { sendJson(res, 404, { error: 'sp-drag tag not found', oldAt }); return }
      updated = content.slice(0, blockStart) + slice.replace(anyAt[0], `${anyAt[1]}${newVal}${anyAt[2]}`) + content.slice(blockEnd)
    }
    if (updated === content) { sendJson(res, 404, { error: 'Replacement produced no change' }); return }
    fs.writeFileSync(filePath, updated, 'utf-8')
    sendJson(res, 200, { ok: true })
  } catch (err) {
    sendJson(res, 500, { error: err.message, stack: err.stack })
  }
}
