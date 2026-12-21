#let sp-source-state = state("sp-source", (file: none, line: none, offset: none, fn: none, ord: none))

// Holds the anchor of the *nearest preceding* editable call. The preprocessor
// injects `#source("file", line, offset: …, fn: …, ord: …)` just before every
// anchored call — `#slide`, `#drag`, every `#c`/`#c1`/`#component` call site,
// and any function carrying an `sp-edit:` control — so the element-emitting
// component can stamp `data-sp-edit-site` and let the live edit server
// re-locate the exact `#fn(...)` call. Because component call sites are
// anchored individually, a component's anchor always names its own call (the
// nearest preceding injection is the one made for it), never an enclosing
// slide's or a preceding `#drag`'s.
#let source(file, line, offset: none, fn: none, ord: none) = {
  sp-source-state.update((file: file, line: line, offset: offset, fn: fn, ord: ord))
}

// JSON-ish dictionary of the current edit anchor, for `data-sp-edit-site`.
// Keys that are `none` are dropped so the JSON stays compact and the server's
// `locateCall` falls back to the next-best locator.
#let source-site() = {
  let s = sp-source-state.get()
  let j = (:)
  if s.file != none { j.insert("file", s.file) }
  if s.line != none { j.insert("line", s.line) }
  if s.offset != none { j.insert("offset", s.offset) }
  if s.fn != none { j.insert("fn", s.fn) }
  if s.ord != none { j.insert("ord", s.ord) }
  j
}
