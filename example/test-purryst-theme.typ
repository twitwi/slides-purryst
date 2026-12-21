#import "slides-purryst/lib.typ": *

#let cfg = (theme: "conference")
#sp-init(
  config: cfg,
  // chooser strip styling (global layer; the strip lives outside .sp-slide)
  css: "
    .sp-chooser {
      position: fixed; bottom: 10px; left: 10%; right: 10%;
      z-index: 30; display: flex; flex-wrap: wrap; justify-content: center;
      align-items: center;
      flex-direction: column;
      gap: 6px; max-width: 92vw; font-size: 13px;
      background: rgb(from var(--sp-bg-2) r g b / 0.8);
      padding: .3em;
      border-radius: .1em;
    }
    .sp-chooser .sp-chip {
      border: 1px solid var(--sp-border); background: var(--sp-bg-2);
      color: var(--sp-text-2); border-radius: 999px; padding: 3px 10px;
      cursor: pointer; font: inherit;
    }
    .sp-chooser .sp-chip:hover { color: var(--sp-text); }
    .sp-chooser .sp-chooser-label { align-self: center; padding-right: 2px; }
    .sp-chooser .sp-chip[data-active] {
      background: var(--sp-accent); border-color: var(--sp-accent);
      color: var(--sp-auto-white);
    }
  ",
  // deck-local wiring: themes/variants are plain classes on <html>, so the
  // chooser just swaps them. Delegated listener (order-independent wrt the
  // Vue-compiled <sp-after> region) + an initial sync to mark the active
  // chips from the current classes.
  js-mounted: "
    const root = document.documentElement
    const sync = () => {
      const cur = [...root.classList].find(c => c.startsWith('theme-')) ?? 'theme-'
      document.querySelectorAll('[data-sp-theme]').forEach(b =>
        b.toggleAttribute('data-active', 'theme-' + b.getAttribute('data-sp-theme') === cur))
      document.querySelectorAll('[data-sp-variant]').forEach(b =>
        b.toggleAttribute('data-active', root.classList.contains(b.getAttribute('data-sp-variant'))))
    }
    const pickTheme = (t) => {
      for (const c of [...root.classList]) if (c.startsWith('theme-')) root.classList.remove(c)
      if (t) root.classList.add('theme-' + t)
      sync()
    }
    document.addEventListener('click', (e) => {
      const th = e.target.closest('[data-sp-theme]')
      if (th) return pickTheme(th.getAttribute('data-sp-theme'))
      const va = e.target.closest('[data-sp-variant]')
      if (va) {
        root.classList.toggle(va.getAttribute('data-sp-variant'))
        sync()
      }
    })
    sync()
  ",
)

#let variants-to-show = "big-h4 upcase-h4 center-h2 | small smaller smallerer sharp | paper draft".split(" ")
#let variant-comments = ("center-h2": "visible only in the overview")

// 1. Title slide (H1) with a subtitle
#slide[
  #h1[SlidesPurr(yst)]

  #subtitle[Where Typst meets Vue in purr-fect harmony.]

  A theme-shape gallery: every layout pattern, side by side.

  Variants \
  #for v in variants-to-show { if v == "|" { [\ ] } else [ #ccode[is-#v]] }
]

// 2. Part slide (H2)
#slide[
  = Part one: the basics
]

// 3. Content slide: bullets nested down to 3 levels
#slide[
  == Bullets down to three levels

  - First-level bullet with some text
  - Second bullet
    - Nested level two
    - Another level-two item
      - Level three, deeper still
      - Another level-three item
  - Back to level one
]

// 4. H4 + bullets (2 levels) + H4 + bullets (2 levels)
#slide[
  == Two sections in one slide

  === First section

  - Point A of the first section
    - Sub A1 detail
    - Sub A2 detail
  - Point B of the first section

  === Second section

  - Point C of the second section
    - Sub C1 detail
    - Sub C2 detail
]

// 5. Text + bullets (2 levels)
#slide[
  == Prose first, list second

  Some explanatory text before the list. It checks the rhythm between
  prose and list, wrapping over two lines, and should not crowd either.

  - Bullet one
  - Bullet two
    - Nested item under two
]

// 6. H3 with a subtitle (explicit #subtitle shortcut)
#slide[
  == A slide with a subtitle

  #subtitle[Subtitles clarify the slide's intent]

  - The bullet content starts here
  - Second bullet
]

// 7. H3 with a subtitle + sections below: the subtitle hugs the title, the
// two H4s read as sections (h4 is never a subtitle — see themes.css)
#slide[
  == Subtitle plus sections

  #subtitle[A subtitle under the slide title]

  === First section

  - Section bullet

  === Second section

  - Another section bullet
]

// 8. Variants section: one slide per `is-*` variant, all with the same
// section shape so the differences pop. Variants compose with the theme
// (set above) and with each other; they work per-slide (`class:`) or
// globally (config `variants`).
#slide[
  = Variants

  #subtitle[The `is-*` variants, one slide each]
]

#let variant-slide-content = [
  === First section

  - Point A of the first section
    - Sub A1 detail
    - Sub A2 detail

  === Second section

  - Point C of the second section
    - Sub C2 detail
]

#let variant-slide(variant) = slide(class: "is-"+variant)[
  == Variant: #raw("is-"+variant)
  #variant-slide-content
]


#slide[
  == Variant: none (default)
  #variant-slide-content
]

#for v in variants-to-show {
  if v != "|" { variant-slide(v) }
}

// 8c. Compound: the two h4 variants together — orthogonal knobs (size vs
// case), so the compound is automatic whichever source sets each one
#slide(class: "is-big-h4 is-upcase-h4")[
  == Variant: is-big-h4 + is-upcase-h4

  #variant-slide-content

]

// ============================================================
// Theme/variant chooser: deck-local control strip (wired by the
// js-mounted hook above). Themes/variants are plain classes on <html>,
// outside the Vue root — swapping them there is exactly what the
// framework does at boot (applyThemeClass), just under user control.
// ============================================================
#let chip(label, theme: none, variant: none, title: none) = {
  let attrs = (class: "sp-chip")
  if theme != none { attrs.insert("data-sp-theme", theme) }
  if variant != none { attrs.insert("data-sp-variant", variant) }
  if title != none { attrs.insert("title", title) }
  html.elem("button", attrs: attrs, label)
}
// NB: <sp-after> children are serialized into the global region, so the
// strip's own class must live on an element INSIDE it, not on sp-after.
#html.elem("sp-after")[
  #html.elem("div", attrs: (class: "sp-chooser"))[
    #html.elem("div")[
      #html.elem("span", attrs: (class: "sp-chooser-label"), "variants")
      #for v in variants-to-show {
        if v != "|" { chip("is-"+v, variant: "is-"+v, title: variant-comments.at(v, default: "")) }
      }
    ]
    #html.elem("div")[
      #html.elem("span", attrs: (class: "sp-chooser-label"), "theme")
      #chip("base", theme: "")
      #chip("conference", theme: "conference")
      #chip("simple", theme: "simple")
      #chip("funky", theme: "funky")
      #chip("draft", theme: "draft")
    ]
  ]
]