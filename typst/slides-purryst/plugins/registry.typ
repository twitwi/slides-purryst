// Unified plugin system — typst side.
//
// A plugin is one *name* with up to two halves:
//
//   - typst half — a descriptor object `(name:, tags:, client:)`: component
//     tags for the `component()` gate, and the client entries it contributes
//     when activated. Built-ins live in `plugins/<name>.typ` (imported below);
//     third-party plugin files self-register via `register-plugin(...)` and
//     the deck `#include`s them before its slides.
//   - client half (`src/plugins/<name>Plugin.ts`) — resolved by name against
//     the factory registry (`src/plugins/registry.ts`) at boot.
//
// Selection is the deck's `#sp-init(plugins: ...)` list. An entry is either
//
//   - a string: a registered plugin name (its `client` list replaces it), a
//     pack token — `#typst:registered` (everything registered
//     `add-to-default: true`), `#typst:default` (that, plus `#default`),
//     `#default` (the client default pack) — or a name the typst side does
//     not know, which passes through to the client (client-only plugins); or
//
//   - a descriptor object: the plugin itself, typically built by a
//     constructor call with parameters, e.g. `fancy-plugin(red)`. It
//     self-registers when `#sp-init` runs (so its tags reach the gate before
//     slide bodies) and contributes its `client` list.
//
// Unset → `("#typst:registered", "#typst:default")`.
//
// `#plugin-defs()` resolves the list and emits the
// `<script type="text/html" class="sp-plugins">` carrier the client reads at
// boot (HTML target only). The preprocessor appends it on the bare path;
// `main.typ` calls it.

#import "text-box.typ": text-box-plugin
#import "drag.typ": drag-plugin

// ---- registry --------------------------------------------------------------

// Runtime registrations, seeded with the built-ins (`add-to-default: true`).
// Third-party `register-plugin` calls and descriptor objects in a deck's
// plugin list append here.
#let _runtime = state("sp-plugins-runtime",
  (text-box-plugin, drag-plugin,).map(p => (plugin: p, default: true)))

// The deck's `#sp-init(plugins:)` entries (appended across calls), recorded
// for `#plugin-defs()`. `none` = nothing declared → the default list.
#let _entries = state("sp-plugin-entries", none)

#let _validate-plugin(p) = {
  assert(type(p) == dictionary,
    message: "plugin descriptor must be a dictionary: (name:, tags:, client:)")
  let n = p.at("name", default: none)
  let t = p.at("tags", default: ())
  let c = p.at("client", default: ())
  assert(n != none or t.len() > 0 or c.len() > 0,
    message: "plugin descriptor needs at least one of: name, tags, client")
  if n != none {
    assert(type(n) == str, message: "plugin descriptor name must be a string")
  }
  // Options are not a descriptor field — they live on the *client* entries
  // (a constructor bakes them there, e.g. `text-box(theme: "dark")`). Catch
  // the `(name:, options:)` mistake instead of silently contributing nothing.
  assert(p.at("options", default: none) == none,
    message: "plugin descriptors take no options — put them on the client "
      + "entries (a constructor, e.g. text-box(theme: ...), does that)")
}

// Register a descriptor. `add-to-default: true` (the default) puts it in the
// `#typst:registered` / `#typst:default` packs, so a deck that includes the
// plugin file gets it without listing anything.
#let register-plugin(plugin, add-to-default: true) = {
  _validate-plugin(plugin)
  _runtime.update(rs => rs + ((plugin: plugin, default: add-to-default),))
  []
}

// Called by `sp-init(plugins: ...)` at its call site (top of the deck, before
// slide bodies): descriptor objects self-register here — their tags must be
// known to the `component()` gate while slides evaluate — and the full entry
// list is recorded for `#plugin-defs()`.
#let sp-init-plugins(plugins) = {
  assert(type(plugins) == array,
    message: "sp-init plugins must be a list of entries")
  for e in plugins {
    if type(e) == dictionary {
      register-plugin(e, add-to-default: false)
    } else if type(e) != str {
      panic("plugin list entries must be strings or descriptor objects, got " + str(type(e)))
    }
  }
  _entries.update(prev => if prev == none { plugins } else { prev + plugins })
  []
}

// Component tags provided by any known descriptor — the `component()` gate
// consults this (only from inside `component()`'s context block).
#let plugin-known-tag(tag) = {
  for r in _runtime.get() {
    if tag in r.plugin.at("tags", default: ()) { return true }
  }
  false
}

// Look up a descriptor by name (built-ins come first — they seed the state).
#let _known(name) = {
  for r in _runtime.get() {
    if r.plugin.at("name", default: none) == name { return r.plugin }
  }
  none
}

// ---- resolution --------------------------------------------------------------

// Resolution is closure-free (typst closures cannot mutate captured state):
// `_visit-entry` expands one entry to a list of `(name:, options:)`
// emissions, `_resolve` concatenates them and `_dedupe` merges by name.

#let _visit-client(c) = {
  if type(c) == str {
    ((name: c, options: (:)),)
  } else if type(c) == dictionary and type(c.at("name", default: none)) == str {
    let opts = c.at("options", default: ())
    assert(opts == none or type(opts) == dictionary,
      message: "plugin client entry options must be a dictionary")
    ((name: c.at("name"), options: if opts == none { (:) } else { opts }),)
  } else {
    panic("plugin client entry must be a string or a (name:, options:) dictionary, got " + str(type(c)))
  }
}

#let _visit-plugin(p) = {
  let out = ()
  for c in p.at("client", default: ()) {
    out = out + _visit-client(c)
  }
  out
}

#let _visit-entry(entry) = {
  if type(entry) == str {
    if entry == "#typst:registered" or entry == "#typst:default" {
      let out = ()
      for r in _runtime.get() {
        if r.default { out = out + _visit-plugin(r.plugin) }
      }
      if entry == "#typst:default" { out = out + ((name: "#default", options: (:)),) }
      out
    } else if entry == "#default" {
      ((name: "#default", options: (:)),)
    } else if entry.starts-with("#") {
      panic("unknown plugin pack: " + entry
        + " (known: #typst:registered, #typst:default, #default)")
    } else {
      let p = _known(entry)
      // Unknown names pass through: the client resolves them — the `#default`
      // mechanism generalized, the client is the resolver of last resort —
      // and warns if it does not know them either.
      if p == none { ((name: entry, options: (:)),) } else { _visit-plugin(p) }
    }
  } else if type(entry) == dictionary {
    _validate-plugin(entry)
    _visit-plugin(entry)
  } else {
    panic("plugin list entries must be strings or descriptor objects, got " + str(type(entry)))
  }
}

// Dedupe by name; options merge shallowly with later entries winning;
// empty options emit as bare strings.
#let _dedupe(emissions) = {
  let out = ()
  let names = ()
  for e in emissions {
    let idx = -1
    for (i, n) in names.enumerate() {
      if n == e.name { idx = i; break }
    }
    if idx >= 0 {
      let old = out.at(idx)
      let merged = old.options + e.options
      out = out.slice(0, idx) + ((name: e.name, options: merged),) + out.slice(idx + 1)
    } else {
      names = names + (e.name,)
      out = out + (e,)
    }
  }
  let final = ()
  for e in out {
    final = final + (if e.options.len() > 0 { e } else { e.name },)
  }
  final
}

#let _resolve(entries) = {
  let emissions = ()
  for e in entries {
    emissions = emissions + _visit-entry(e)
  }
  _dedupe(emissions)
}

// The carrier: the resolved client plugin list as JSON, read by the client
// (`getPluginEntries` in src/composables/payload.ts) and resolved against
// src/plugins/registry.ts (`#default` → the client default pack, names →
// factories with their options, unknown → warn + skip).
#let plugin-defs() = context {
  if target() != "html" { return [] }
  let recorded = _entries.get()
  let entries = if recorded == none { ("#typst:registered", "#typst:default") } else { recorded }
  let resolved = _resolve(entries)
  if resolved.len() == 0 { return [] }
  // Guard `</` so a payload cannot close the raw-text <script> early (same
  // convention as init.typ / component.typ / resource.typ).
  let txt = json.encode(resolved).replace("</", "<\\/")
  html.elem("script", attrs: (type: "text/html", class: "sp-plugins"))[
    #text(txt)
  ]
}