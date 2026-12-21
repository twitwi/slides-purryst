#import "slides-purryst/lib.typ": *

// ============================================================
// Transition gallery: every slide enters with the transition and
// duration named in its heading, so walking the deck (←/→ or the
// nav pills) demonstrates one setting at a time:
//
//   - the deck config's `transition` is the default for slides
//     without a parameter (the config layer of the precedence);
//   - a per-slide `transition` overrides it; `transition: "none"`
//     overrides back to an instant swap;
//   - `transitionDuration` (ms) overrides the default duration;
//     the "very slow" slides (4000ms) exist for inspection: the
//     outgoing and incoming slides crossfade at complementary
//     opacities over the slide-colored backing, and slide-up /
//     zoom travel while they fade.
//   - backward navigation replays the same animation at 1/3 speed.
//
// Edge cases are covered by position: the "how to read" slide enters
// forward from the title with no prev preload, and the last slide
// enters with no next preload.
// ============================================================

#let cfg = (transition: "fade")
#sp-init(config: cfg)

// Canonical body for the matrix slides: the same shape everywhere, so
// what you compare is the motion, not the content.
#let matrix-sections = [
  === First section

  - Point A of the first section
    - Sub A1 detail
    - Sub A2 detail

  === Second section

  - Point C of the second section
    - Sub C2 detail
]

#let matrix-slide(name, knob, transition: none, transitionDuration: none) = slide(
  transition: transition, transitionDuration: transitionDuration,
)[
  == #name

  #knob

  #matrix-sections
]

// 1. Title slide (H1) with a subtitle
#slide[
  #h1[Transitions]

  #subtitle[Crossfade, zoom and slide — and the knobs that set them]

  Every slide ahead enters with the setting named in its heading.
  Go back with ← to see each animation at its 1/3-speed variant.
]

// 2. Part slide (H2)
#slide[
  = Part one: the matrix
]

// 3. How to read this deck — also the first-flank edge case: entering
//    forward from the title, there is no prev preload to crossfade.
#slide(transition: "fade", transitionDuration: "3000")[
  == How to read this deck

  - Each slide's `transition` / `transitionDuration` params set how it
    enters; a deck-level config option is the default for slides
    without them.
  - This one entered with #ccode[fade] at #ccode[3000]ms — very slow,
    for inspecting the crossfade.
  - Walking backwards replays the same animation at 1/3 speed.
]

// 4. Config layer: no param here, so the deck config's `transition:
//    "fade"` is in effect at the default duration.
#matrix-slide("deck default (config)", [
  No `transition` param on this slide — the deck config's
  #ccode[transition: "fade"] is the default.
])

// 5. Per-slide override back to instant, against the fade default.
//    ("none" is the documented opt-out; the empty string would mean
//    "unset" and inherit the deck default at boot — core.ts.)
#matrix-slide("none (per-slide override)", [
  #ccode[transition: "none"] overrides the deck default back to an
  instant swap — the reference for everything below.
], transition: "none")

// 6–11. The matrix: one transition × duration per slide.
#matrix-slide("fade", [
  #ccode[fade] at the default duration — the plain crossfade.
], transition: "fade")

#matrix-slide("fade — very slow", [
  #ccode[fade] at #ccode[4000]ms — watch the two slides pass through
  complementary opacities; the backing never shows black.
], transition: "fade", transitionDuration: "4000")

#matrix-slide("fade — very fast", [
  #ccode[fade] at #ccode[100]ms — a barely-there dissolve.
], transition: "fade", transitionDuration: "100")

#matrix-slide("zoom", [
  #ccode[zoom] at the default duration — scale-through.
], transition: "zoom")

#matrix-slide("zoom — very slow", [
  #ccode[zoom] at #ccode[4000]ms — the ring of the shrinking slide
  fades against the slide-colored backing.
], transition: "zoom", transitionDuration: "4000")

#matrix-slide("slide-up", [
  #ccode[slide-up] at the default duration — both slides travel while
  they fade.
], transition: "slide-up")

#matrix-slide("slide-up — very slow", [
  #ccode[slide-up] at #ccode[4000]ms — the top and bottom bands are
  the only exposed backing, and they are slide-colored.
], transition: "slide-up", transitionDuration: "4000")

// 12. Part slide (H2)
#slide[
  = Part two: combinations & edges
]

// 13. Transition + steps: the swap animates, the steps run inside it.
#slide(transition: "fade", transitionDuration: "2000")[
  == fade + steps

  The transition runs on the slide swap; the steps run inside it.
  Enter this slide, then advance the steps with →.

  #step(from: "1")[First step — visible once the swap settles]

  #step(from: "2")[Second step — step animations still work after a transition]
]

// 14. Transition + textured background: the slide paints its own paper
//    texture over the flat slide-colored backing.
#slide(class: "is-paper", transition: "zoom", transitionDuration: "2000")[
  == zoom + is-paper

  A textured slide background over the flat #ccode[--sp-bg] backing:
  the zoom's exposed ring fades against the slide color, never the
  black page.
]

// 15. Edge: the last slide — the next slot is unmounted when this one
//    becomes current, so only the prev flank exists.
#slide(transition: "fade", transitionDuration: "2000")[
  == Last slide: no next flank

  Entering the final slide, there is no next preload — the outgoing
  slide still crossfades out through the prev slot. End of deck.
]