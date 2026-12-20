// #sp-math: opt-in "math as SVG" for the HTML target.
//
// Typst's HTML export renders equations as MathML (`<math>`), which the browser
// lays out itself. `sp-math` re-routes them through `html.frame` instead, so
// each equation is typeset by Typst into an inline `<svg>` — the same rendering
// as the PDF, independent of the browser's MathML engine and font coverage.
//
// It is a *show-rule factory*, opt-in per scope:
//
//   #show: sp-math                    // deck-wide: block + inline → SVG
//   #show: sp-math(inline: false)     // deck-wide: display math only
//   #show: sp-math(on: false)         // no-op (useful as a base config)
//   #slide[#show: sp-math … ]         // per slide
//   #sp-math[… content …]            // per block of content
//   #sp-math-svg[$x^2$]               // per call: force SVG for these equations
//
// `sp-math(..)` takes three knobs that resolve to two effective booleans:
// `on` (the switch) and the per-kind `block` / `inline` overrides, both
// defaulting to `on`. A call without positional content returns the show-rule
// function, so `#show: sp-math(inline: false)` works as-is.
//
// `block` / `inline` follow Typst's own equation semantics: `$ x $` (spaces
// inside the delimiters) is a *block* equation, `$x$` is inline.
//
// The paged/PDF target is never touched — every branch is guarded by
// `target() == "html"` — so the same deck still typesets math natively for
// print and for `typst compile` without `--format html`.
//
// There is deliberately no `sp-math-native` (per-call opt-*out*): Typst applies
// show rules inside-out and hands each rule's *output* to the enclosing rules,
// so an equation claimed by a deck-wide `#show: sp-math` cannot be reverted to
// MathML at the call site (an identity rule does not shield it, and no wrapper
// other than `html.frame` does — which would give SVG, not MathML). To keep
// MathML somewhere, scope the show rule: apply it per slide or per block of
// content, or leave it off and opt in per call with `#sp-math-svg`.
//
// Other limits of the SVG path (also in AUTHORING.md):
//   - `text("class:foo")` tokens become glyph outlines, so the `math-token-class`
//     refinement (per-token highlighting / stepping) does not apply.
//   - the SVG carries no baseline information, so `lib/math-svg.mjs` recovers
//     it from the marker at compile time and injects the exact `vertical-align`
//     per formula; the CSS `--sp-math-inline-align` is only the fallback for
//     hand-written markup or formulas the step could not measure.
//   - each frame repeats its own glyph outlines (~KB per formula) and its own
//     `<defs>`, unlike the compact MathML.
//   - hyperlinks and `html.elem`-based content inside a formula are lost.
//
// The wrapper CSS (`.sp-math-inline` / `.sp-math-block`, the `currentColor`
// remap of Typst's black glyph fills, centering) ships with the bundle in
// `src/style/math.css`; nothing is emitted per deck.

// `text(top-edge/bottom-edge: "bounds")` makes the frame's viewbox match the
// layout bounds of the equation instead of its ink, so a tall delimiter or a
// descender does not change the box from one formula to the next.
#let _bounded = text.with(top-edge: "bounds", bottom-edge: "bounds")

// Baseline marker appended to *inline* equations (HTML target only): an italic,
// fully transparent glyph. The italic math style matters: a marker whose font
// metrics differ from the equation's own letters grows the frame box (and the
// line), while the italic variant matches them and leaves the box neutral.
// The exported SVG carries no baseline information, so `lib/math-svg.mjs`
// reads the marker's `<use>` transform to recover the baseline (and, the marker
// being last, the width it takes), compensates both, and strips it.
#let _marker = text(style: "italic", fill: rgb("#00000000"), "m")

// One framed equation: `<tag class="…">` around `html.frame(…)`. The frame
// shields its content from any enclosing `math.equation` show rule, so a
// nested `#sp-math-svg` inside a deck-wide `#show: sp-math` never double-frames.
// `marked: true` appends the baseline marker (inline equations only).
#let _frame(e, tag, class, bounds, marked: false) = html.elem(
  tag,
  html.frame({
    // Juxtaposition, not `+`: inside `$ … $` a `+` is a plus *glyph*, not
    // concatenation. And no spaces around the interpolations: a space in math
    // mode is a real space atom (~0.33em), which would leave a gap after the
    // formula once the marker is cropped away. Adjacent, the marker's origin
    // is exactly the unmarked width.
    let body = if marked { $#e.body#_marker$ } else { e }
    if bounds { _bounded(body) } else { body }
  }),
  attrs: (class: class),
)

#let sp-math(..args) = {
  let named = args.named()
  let on = named.at("on", default: true)
  let block = named.at("block", default: on)
  let inline = named.at("inline", default: on)
  let bounds = named.at("bounds", default: true)
  let pos = args.pos()

  // Curried form (`#show: sp-math(inline: false)`): no content yet, so hand back
  // the show-rule function with the knobs bound.
  if pos.len() == 0 {
    return (it) => sp-math(it, on: on, block: block, inline: inline, bounds: bounds)
  }
  assert(pos.len() == 1, message: "sp-math: expects the content as a single positional argument")

  context {
    // The target/knob checks live *inside* the rules (not around them): a `show`
    // statement scoped to an `if` block would not reach the content below.
    show math.equation.where(block: false): e => {
      if inline and target() == "html" {
        _frame(e, "span", "sp-math-inline", bounds, marked: true)
      } else {
        e
      }
    }
    show math.equation.where(block: true): e => {
      if block and target() == "html" {
        _frame(e, "div", "sp-math-block", bounds)
      } else {
        e
      }
    }
    pos.first()
  }
}

// Per-call (or per-block) opt-in: force SVG for every equation inside `body`,
// whatever the enclosing show rules say. Inside a frame the equations are
// shielded, so this composes with a deck-wide `#show: sp-math` without
// double-framing.
#let sp-math-svg(body) = context {
  show math.equation.where(block: false): e => {
    if target() == "html" {
      _frame(e, "span", "sp-math-inline", true, marked: true)
    } else {
      e
    }
  }
  show math.equation.where(block: true): e => {
    if target() == "html" {
      _frame(e, "div", "sp-math-block", true)
    } else {
      e
    }
  }
  body
}
