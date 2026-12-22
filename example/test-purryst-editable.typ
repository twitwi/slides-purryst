#import "slides-purryst/lib.typ": *

// ============================================================
// Editing gallery: the descriptor-driven editing layer, one
// variant per slide, and where each write lands in the source.
//
// This deck covers the two *Typst-synced* variants — every edit
// rewrites this .typ file in place and live-reloads the slide:
//
//   - Variant 1 — Typst arbitrary function: a plain `#fn(...)`
//     wrapper that exposes its named args as panel controls via
//     `sp-edit(...)` + `component()`. The `//source-functions:`
//     marker below tells the preprocessor to anchor every call
//     site, so a panel edit rewrites the single named argument of
//     the exact `#edit-card(...)` call that was clicked.
//   - Variant 2 — Typst Vue component: a runtime-compiled `.vue`
//     SFC (declared via `#sp-components`) used through
//     `#c(tag, …)`. The SFC's `<sp-edit>` block is the per-tag
//     default descriptor, merged client-side into every instance;
//     `rect` controls additionally get on-slide drag overlays.
//     Edits write back to the `#c(...)` call in this file.
//
// The plain (non-Typst) variant — Vue components in a raw HTML
// deck, edited through the global `:editable-index` anchor — lives
// in `test-purr-editable.html`.
//
// How to test: triple-click any of the elements below (or open the
// ⋯ menu → authoring mode, then click). The properties panel opens;
// every commit writes back to source. `spApi.editMode = true` is
// the manual on/off override. Edits need the dev server (the write
// endpoint is a dev-server feature).
// ============================================================

#let cfg = (theme: "conference")
#sp-init(config: cfg)

// Runtime Vue SFC components, compiled in the browser at runtime —
// no build step, plain JavaScript only. The same sources the plain
// HTML gallery uses.
#sp-components(("js-counter", "JS-Counter.vue"), ("message-box", "MessageBox.vue"))

// ------------------------------------------------------------
// Variant 1: a Typst arbitrary function with an `sp-edit`
// descriptor. Every named arg of the call is a panel control; the
// `current:` dict pulls the live values from the call itself, so
// the panel always starts from what is actually in the source.
// ------------------------------------------------------------

// `edit-card` builds its descriptor with `sp-edit(...)` and passes it
// on via `attrs.insert("sp-edit", …)`, so no literal `sp-edit:` ever
// appears for the preprocessor's auto-detection — the call sites need
// this explicit listing (the same reason the demo deck lists
// `editable`). A trailing `// ...` would be a comment and is ignored.
//source-functions: edit-card
#let edit-card(
  body,
  title: "Card",
  size: 44,
  color: "var(--sp-accent)",
  radius: 16,
  bold: false,
  ..com,
) = {
  let spec = sp-edit((
    "title": (kind: "string", label: "Title", placeholder: "Card title"),
    "size": (kind: "range", min: 20, max: 120, step: 2, label: "Font size"),
    "color": (kind: "select", options: ("var(--sp-accent)", "#111111", "#3b82f6", "#f59e0b")),
    "radius": (kind: "number", min: 0, max: 64, step: 2, label: "Corner radius"),
    "bold": (kind: "boolean", label: "Bold"),
  ), current: (title: title, size: size, color: color, radius: radius, bold: bold))
  let attrs = com.named()
  attrs.insert("sp-edit", spec)
  attrs.insert("style",
    "display: inline-block; border: 3px solid " + color + "; border-radius: " + str(radius) + "px; " +
    "padding: 0.35em 0.6em; font-size: " + str(size) + "px; color: " + color + "; " +
    "font-weight: " + if bold { "700" } else { "400" } + ";")
  component("div", attrs: attrs)[
    #title\
    #body
  ]
}

// 1. Title slide (H1) with a subtitle
#slide[
  #h1[Editable]

  #subtitle[Descriptor-driven editing, from plain functions to Vue components]

  Triple-click any element below to open its properties panel — every commit writes
  back to source and live-reloads the slide.

  This deck covers the two *Typst-synced* variants (edits land in this .typ file):

  - a plain Typst function with #ccode[sp-edit] controls
  - runtime Vue components used via #ccode[\#c] calls

  The plain (non-Typst) variant — Vue components in a raw HTML deck — lives in
  #ccode[test-purr-editable.html].
]

// 2. Part slide (H2)
#slide[
  = Part one: the descriptor layer
]

// 3. Variant 1: a Typst arbitrary function. Two calls = two anchors:
//    each carries its own offset, so the panel edits the exact call
//    that was clicked (independent values, independent writes).
#slide[
  == A Typst function with sp-edit controls

  - Five control kinds in one call: #ccode[string], #ccode[range], #ccode[select],
    #ccode[number], #ccode[boolean] — one widget per kind; each commit rewrites
    that single named argument.
  - Two calls, two anchors: the panel writes the #ccode[\#edit-card] call that
    was clicked, never the other. The #component("code", "//" + [source-functions:])
    marker anchors the call sites; stale writes are rejected, not clobbered.

  #edit-card(title: "First card", size: 72, color: "#3b82f6")[Triple-click, then drag the slider]
  #edit-card(title: "Second card", size: 40, color: "#f59e0b", radius: 36, bold: true)[A different call, different values]
]

// 4. The built-in `drag` rect control, in all three anchored call
//    forms: `#c("drag", …)`, the `#drag(…)` alias, and the bracket
//    form `#drag[…]` (whose `box:` is synthesized on the first write).
#slide[
  == Drag — the built-in rect control

  // The boxless form renders at the component's default rect (100|100|400|120,
  // top-left); reserve that band so it never sits on the flow text below.
  #style("& { padding-top: 230px; }")

  - The #ccode[box] rect is a single #ccode[rect] control: drag to move,
    handles to resize (#ccode[Shift] snaps), the round handle to rotate.
  - Every commit writes the new #ccode[x|y|w|h|rotate] back to the call's
    #ccode[box:] argument — all three forms stay editable.

  #c("drag", box: "180|720|620|280|0")[
    #div(style: "position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:var(--sp-bg-2); border:4px solid var(--sp-accent); border-radius:8px; padding:12px;")[
      #component("code", "#" + [c("drag", …)]) form
    ]
  ]

  #drag(box: "900|720|620|280|-4")[
    #div(style: "position:absolute; inset:0; display:flex; align-items:center; justify-content:center; background:var(--sp-bg-2); border:4px solid var(--sp-accent); border-radius:8px; padding:12px;")[
      #component("code", "#" + [drag(…)]) alias form
    ]
  ]

  #drag[
    #div(style: "position:absolute; inset:0; display:flex; align-items:center; justify-content:center; border:4px dashed var(--sp-border); border-radius:8px; padding:6px; font-size:22px; text-align:center;")[
      no box yet — the first write adds #ccode[(box: "…")]
    ]
  ]
]

// 5. Part slide (H2)
#slide[
  = Part two: runtime Vue components
]

// 6. Variant 2a: a number prop. Bare number/boolean literals in the
//    call are emitted as *bound* attributes (`:initial="7"`), so the
//    SFC receives a real JS number — and a panel edit writes the new
//    value back bare.
#slide[
  == js-counter — a number prop

  - Declared as a #ccode[number] control in the SFC's #ccode[\<sp-edit>] block —
    the per-tag default descriptor, merged client-side into every instance
    (neither call below carries its own descriptor).
  - #ccode[initial: 7] is a bare literal → bound attribute #ccode[:initial="7"]
    → a real JS number inside the component. Panel edits keep that type.

  // the slide content is a flex column — wrap the inline-block counters so
  // they sit side by side instead of stacking
  #component("div", attrs: (style: "display:flex; gap:2em; align-items:flex-start;"))[
    #c("js-counter", initial: 7)[]
    #c("js-counter", initial: 42)[]
  ]
]

// 7. Variant 2b: rect controls + style props. The SFC marks its draggable
//    regions with `data-rect="<key>"`; in authoring mode each `rect` control
//    draws its own move/resize/rotate overlay. The second call omits the
//    badge — editing its badge prop *inserts* the argument into the call.
#slide[
  == message-box — rects & style props

  - Two #ccode[rect] controls (#ccode[box], #ccode[badge]) plus style controls —
    the panel and overlays read the SFC's #ccode[\<sp-edit>] block.
  - Writes land on the clicked instance's own call; the second call's badge is
    inserted on first edit.

  #c("message-box",
    box: "220|620|700|300|0",
    badge: "860|580|220|80|0",
    text: "Typst instance one",
    badge-text: "edit",
    color: "#ffffff",
    bg: "var(--sp-accent)",
    badge-bg: "#f59e0b",
    font-size: 36,
  )[]

  #c("message-box",
    box: "1020|640|620|280|-3",
    text: "Second call — its own anchor",
    bg: "#1e293b",
    color: "#e2e8f0",
    font-size: 38,
  )[]
]

// 8. Where the edits land — the full matrix, including the plain
//    (non-Typst) variant that lives in the HTML gallery deck.
#slide[
  == Where edits land

  - *Typst function* (this deck) → the single named argument of the exact
    #component("code", "#" + [edit-card(…)]) call in this .typ file.
  - *Typst Vue component* (this deck) → the named argument of the exact
    #component("code", "#" + [c("tag", …)]) call in this .typ file.
  - *Plain Vue component* (#ccode[test-purr-editable.html]) → the attribute on
    the element in the .html file, located by the global #ccode[:editable-index]
    (no Typst involved — bound and plain attribute forms are both preserved).

  All routes: one synchronous in-place write, then the watcher recompiles and
  the slide remounts with the new value.
]
