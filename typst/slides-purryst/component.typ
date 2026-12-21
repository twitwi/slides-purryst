#import "utils.typ": path-to-text
#import "edit.typ": json-values
#import "source.typ": source-site
#import "plugins/registry.typ": plugin-known-tag

// Custom Vue SFC components for Typst authoring.
//
// Declare a mapping from a component tag to a source `.vue` file that the client
// compiles at runtime:
//
//   #sp-components(("my-chart", "charts/MyChart.vue"))
//   #sp-components(("my-chart", "charts/MyChart.vue"), ("other", "other.vue"))
//
// Anywhere at the top level of the source (like `#chunklet`, it is a state
// registration + a no-op element). At render time `component-defs()` emits a
// single `<script type="text/html" class="sp-components" data-sp-components>`
// carrier whose content is a JSON array of `{tag, src}` entries.
//
// Supported SFC dialect (compiled at runtime in the browser, NOT at build time):
//   - <template>              compiled by the bundled full-Vue compiler
//   - <script setup>          plain JavaScript (a client-side rewrite, no TS)
//   - <script> (classic)      `export default {…}` evaluated
//   - <style>                 global (appended); <style scoped> is rejected
// TypeScript (`<script lang="ts">`) and `<style scoped>` are rejected with
// dedicated error messages by the client.

#let component-state = state("sp-components", ())

#let sp-components(..entries) = {
  for e in entries.pos() {
    let tag = e.at(0)
    let src = e.at(1)
    component-state.update(defs => defs + ((tag: tag, src: src),))
  }
  []
}

// Escape a value for embedding in a JSON string literal.
#let json-string(s) = {
  let out = s.replace("\\", "\\\\").replace("\"", "\\\"")
  "\"" + out + "\""
}

#let component-defs() = context {
  let defs = component-state.get()
  if defs.len() == 0 {
    return []
  }
  let parts = ()
  for d in defs {
    // Property names MUST be quoted: this payload is parsed as JSON on the
    // client (bare `tag:` would only be valid JS).
    parts = parts + (
      "{\"tag\":" + json-string(d.at("tag")) + ",\"src\":" + json-string(d.at("src")) + "}",
    )
  }
  let txt = parts.fold("", (acc, p) => acc + p + ",")
  txt = txt.trim(",") // trailing comma safety
  // Wrap as a JSON array; guard `</` -> `<\/` so it cannot close the raw-text
  // <script> element early (see init.typ / resource.typ conventions).
  txt = "[" + txt + "]".replace("</", "<\\/")
  html.elem("script", attrs: (type: "text/html", class: "sp-components", "data-sp-components": ""))[
    #text(txt)
  ]
}

// True when `tag` denotes a client-provided component: declared via
// `#sp-components(...)` (runtime-loaded `.vue` source) *or* provided by a
// registered plugin descriptor (`plugins/registry.typ` — the built-ins are
// seeded statically, so this is order-free on every compile path). Such tags
// are always rendered with a `data-sp-edit-site` anchor so the live edit
// server can re-locate them even when they carry no `sp-edit:` descriptor
// (the per-tag default spec is merged client-side).
// NOTE: plain function (not `context`) — it is only called from inside
// `component()`'s context block, and a `context` body would return content
// instead of a boolean there.
#let is-component-tag(tag) = {
  component-state.get().any(d => d.at("tag") == tag) or plugin-known-tag(tag)
}

#let pending-anno = state("slides-purryst-pending-anno", none)

// Per-tag instance ordinal for *registered* component tags: each rendered
// `component()` call is numbered 0, 1, … per tag name, in document order (the
// bump lives in the same context block that stamps the anchor). The
// preprocessor only anchors `#slide`/`#drag`/`sp-edit` calls, so several
// `#c("tag", …)` instances in one slide all share the enclosing slide's
// anchor; the ordinal is stamped into `data-sp-edit-site` as `inst` so the
// edit server can route a prop write to the right call — globally by
// occurrence (`findComponentCallByInst`), which also survives a stolen or
// stale anchor, and within the anchor's region otherwise. Unregistered sites
// (`#drag`, `sp-edit` functions) stay ordinal-free on purpose: a present
// `inst` tells the server the element is a component instance whose write
// must not fall through onto an enclosing call. The state is a list of the
// tags seen so far; the ordinal is this tag's occurrence count.
// NB: the bump must stay a pure function-form update (`update(l => l + …)`)
// that never reads the state — the get-then-update-with-the-read pattern makes
// each update take one extra layout iteration to propagate, and typst gives
// up after 5 attempts (updates silently freeze past the fourth).
#let comp-inst-state = state("sp-comp-inst", ())


// Low level component that can be used to produce any element.
// It consumes potential annotations
//
// Convert a Typst scalar into the JS value Typst can't emit natively. `component`
// re-keys numeric/boolean args to a colon-prefixed bound attribute
// (`:font-size="26"`), which the client's Vue template compiler reads as a real
// number/boolean instead of a string. Strings are left as plain attributes.
// `html.elem` rejects non-string values, so scalars are stringified here; note
// `str()` prints negative numbers with the Unicode minus U+2212, which is not a
// valid JS expression, so it is normalized to a plain hyphen.
#let js-value(v) = {
  let s = if type(v) == bool {
    if v { "true" } else { "false" }
  } else {
    str(v)
  }
  s.replace("\u{2212}", "-")
}

// Users might prefer using the #c function instead (see common-tags.typ).
// A reserved `sp-edit` attr (a descriptor dict, from edit.typ's `sp-edit`) is
// consumed here: it becomes `data-sp-edit` (JSON controls) + `data-sp-edit-site`
// (JSON source anchor) and never appears as a real HTML attribute on the element.
#let component(name, attrs: (:), ..maybe-body) = {
  context if target() == "html" {
    let out = (:)
    let editable = none
    for (k, v) in attrs {
      if k == "sp-edit" {
        editable = v
      } else if type(v) == int or type(v) == float or type(v) == bool {
        out.insert(":" + k, js-value(v))
      } else {
        out.insert(k, v)
      }
    }
    let pending = pending-anno.get()
    if pending != none {
      for (k, v) in pending {
        if k == "class" and out.at("class", default: none) != none {
          out.insert("class", out.at("class") + " " + v)
        } else {
          out.insert(k, v)
        }
      }
    }
    if editable != none {
      out.insert("data-sp-edit", json-values(editable))
    }
    // Every registered custom-component tag gets a source anchor so the panel
    // can re-locate it (merging the `.vue` default spec, if any, client-side).
    // Non-registered tags only get the anchor when they carry an `sp-edit`.
    let is-comp = is-component-tag(name)
    // Instance ordinal for registered tags (see `comp-inst-state`): this
    // tag's occurrence count so far, bumped here in the same context block
    // that stamps the anchor, so instances of one tag get 0, 1, … in document
    // order. Only registered tags are counted: the edit server treats a
    // present `inst` as "this element is a component instance" and refuses to
    // write its props into an enclosing call, so legacy sites (`#drag`,
    // `sp-edit` functions) must stay ordinal-free to keep their write path.
    let inst = none
    if is-comp {
      inst = comp-inst-state.get().filter(n => n == name).len()
      comp-inst-state.update(l => l + (name,))
    }
    if (editable != none or is-comp) {
      out.insert("data-sp-edit-site", json-values(source-site(inst: inst)))
    }
    let joined-body = maybe-body.pos().join("")
    html.elem(name, attrs: out, joined-body)
  } else {
    // Paged/PDF target: the custom element has no meaning on paper — render
    // just the body content, like the HTML branch does inside the element.
    maybe-body.pos().join("")
  }
  pending-anno.update(none)
}

// parse "#id.a.b" into (id: "id", classes: ("a", "b"))
#let is-sel(v) = {
  if type(v) != str { return false }
  return v.match(regex("^[#.][[:alnum:]].*")) != none
}
#let parse-sel(sel) = {
  assert(is-sel(sel), message: "parse-sel: sel must be a string starting with '#' or '.': " + sel)
  let id = none
  let classes = ()
  for part in sel.split(".") {
    if part == "" { continue }
    if part.starts-with("#") {
      if id == none { id = part.slice(1) }
    } else {
      classes.push(part)
    }
  }
  (id: id, classes: classes)
}


// pending annotation: applies to the next html element (components,
// native lists/enums, headings) in document order
#let anno(sel, ..maybe-body) = {
  let parsed = parse-sel(sel)
  let attrs = (:)
  if parsed.id != none { attrs.insert("id", parsed.id) }
  if parsed.classes.len() > 0 { attrs.insert("class", parsed.classes.join(" ")) }
  pending-anno.update(it => attrs)
  for b in maybe-body.pos() {
    b
  }
}


// User-oriented function to produce any element, with optional annotation.
#let c(name, ..rest) = {
  let nbpos = rest.pos().len()
  if nbpos == 0 {
    component(name, attrs: rest.named())
  } else {
    let first = rest.pos().at(0)
    let with-anno = is-sel(first)
    if with-anno {
      anno(rest.pos().at(0))
      component(name, attrs: rest.named(), ..rest.pos().slice(1))
    } else {
      component(name, attrs: rest.named(), ..rest.pos())
    }
  }
}



#let c1(name, tagname, key, ..rest) = {
  let pos = rest.pos()
  let named = rest.named()
  assert(pos.len() >= 1, message: name + ": " + key + " is required")

  let v1 = pos.at(0)
  let sel = none
  if is-sel(v1) {
    assert(pos.len() >= 2, message: name + ": " + key + " is required")
    (sel, v1, ..pos) = pos
  } else {
    pos = pos.slice(1)
  }
  named.insert(key, path-to-text(v1))
  if sel != none {
    c(tagname, sel, ..pos, ..named)
  } else {
    c(tagname, ..pos, ..named)
  }
}
