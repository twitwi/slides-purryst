# SlidesPurryst — Authoring Guide

SlidesPurryst is a Vue 3 presentation framework. You write slides in an
HTML-like markup that is a *superset of HTML*: any regular element plus a few
custom `<sp-*>` components for slides, stepping, animations, and more. The
framework then handles scaling, stepping, animations, transitions, presenter
mode, live reload, and export.

There are two authoring paths that produce the **same** intermediate markup:

- **Raw HTML** — write the markup directly inside a `<script type="text/html">`
  tag in your page.
- **Typst** — write your deck in `.typ`; a preprocessor turns it into the
  HTML-like markup for you.

Every feature in this guide is shown for both paths, side by side.

> **For agents** working on the framework code, a short rule list lives in
> [`../AGENTS.md`](../AGENTS.md). The internal architecture (pipeline, project
> layout, development and release commands) is covered in
> [Part IV](#part-iv-extending--contributing).

---

## Table of contents

- [Part I — Get going](#part-i--get-going)
  - [1. Concepts](#1-concepts)
  - [2. Your first deck](#2-your-first-deck)
  - [3. Configuration](#3-configuration)
- [Part II — Authoring](#part-ii--authoring)
  - [4. Slides & persistent regions](#4-slides--persistent-regions)
  - [5. Revealing content step by step](#5-revealing-content-step-by-step)
  - [6. Animations](#6-animations)
  - [7. Alternatives](#7-alternatives)
  - [8. Includes: HTML, SVG, images](#8-includes-html-svg-images)
  - [9. Draggable elements](#9-draggable-elements)
  - [10. Table of contents](#10-table-of-contents)
  - [11. Showing slide source](#11-showing-slide-source)
  - [12. Styling](#12-styling)
  - [13. Math: MathML and SVG](#13-math-mathml-and-svg)
  - [14. Chunklets (reusable snippets)](#14-chunklets-reusable-snippets)
  - [15. Bibliographies & resources](#15-bibliographies--resources)
  - [16. Vue components in slides](#16-vue-components-in-slides)
- [Part III — Presenting](#part-iii--presenting)
  - [17. Navigation](#17-navigation)
  - [18. Presenter mode](#18-presenter-mode)
  - [19. Runtime config & the `spApi` reference](#19-runtime-config--the-spapi-reference)
- [Part IV — Extending & contributing](#part-iv--extending--contributing)
  - [20. Plugins](#20-plugins)
  - [21. Architecture](#21-architecture)
  - [22. Development & releasing](#22-development--releasing)

---

# Part I — Get going

## 1. Concepts

Slides live in a `<script type="text/html" class="sp-content">` fragment. This is
just text — the browser does not render it, the framework reads it at boot. There
may be **several** `sp-content` fragments (e.g. a generated base plus a local
patch); they are concatenated in document order:

```html
<script type="text/html" class="sp-content">
  <sp-slide>
    <h1>Hello</h1>
  </sp-slide>
</script>
```

Inside the content you can use:

- **Any regular HTML** (headings, lists, tables, `img`, …).
- **Custom `<sp-*>` elements**: `<sp-slide>`, `<sp-steps>`/`<sp-step>`,
  `<sp-anim>`, `<sp-include>`, `<sp-toc>`, and a few others — plus the
  plugin component tags (`<text-box>`, `<drag>`, …, §20.9).
- **`<sp-before>` / `<sp-after>`** regions rendered once before/after all
  slides (persistent headers, footers, controls).
- **A `<style>` / `<sp-style>`** block for global (or per-slide scoped) CSS.

The content is **processed at compile time**: steps and
animations are rewritten into `data-sp-*` attributes *before* the slide is
compiled into a Vue component. This happens once per slide on load, not at
runtime per keypress.

When authoring in **Typst**, the preprocessor generates this exact markup. So
everything below that mentions `<sp-…>` has a `#…(...)` Typst counterpart, and
anything you can hand-write in HTML can also be produced from Typst.

## 2. Your first deck

### 2.1 The HTML skeleton

```html
<!DOCTYPE html>
<html>
<head>
  <title>My talk</title>
</head>
<body>
  <div id="sp-presentation"></div>
  <script type="text/html" class="sp-content">
    <sp-slide><h1>Hello world</h1></sp-slide>
  </script>
  <script src="slides-purryst.bundle.js"></script>
  <script>SlidesPurryst.createSlidesPurryst()</script>
</body>
</html>
```

The equivalent Typst deck (`index.typ`):

```typst
#import "slides-purryst/lib.typ": *

#slide[
  #h1[Hello world]
]
```

You write `.typ`; the preprocessor compiles it into the `#sp-content` markup
above.

### 2.2 Running it

| What you want | Command |
|---|---|
| Serve an HTML deck with live reload (no setup) | `pnpx slides-purryst` |
| Serve a Typst deck | `pnpm slides-purryst index.typ` |
| Custom port / file | `pnpx slides-purryst --port=7070 my-talk.html` |
| Copy the bundle next to your HTML and quit | `pnpx slides-purryst --copy-bundle` |
| Choose interactively what to copy | `pnpx slides-purryst --copy` |
| Vite dev server (npm-dependency setup) | `pnpm sp-dev` |
| Hacking on the framework itself | `pnpm dev` (serves `example/`) |
`--copy-bundle` copies `slides-purryst.bundle.js` into the current directory so
the HTML works even when opened via `file://` (no server). Note that under
`file://` network fetches fail: custom Vue components, `<sp-include>` and
`<sp-svg>` only work if the content is already in the cache (e.g. from a
standalone export).

### 2.3 A few slides and some navigation

Add more `<sp-slide>` elements, plus a persistent footer via `<sp-before>` /
`<sp-after>`:

```html
<script type="text/html" class="sp-content">
  <sp-before>
    <header class="my-logo">My talk</header>
  </sp-before>

  <sp-slide transition="fade">
    <h1>Title Slide</h1>
  </sp-slide>

  <sp-slide>
    <h2>Agenda</h2>
    <ul sp-steps>
      <li>Part one</li>
      <li>Part two</li>
    </ul>
  </sp-slide>

  <sp-after>
    <footer>Footer on every slide</footer>
  </sp-after>
</script>
```

Navigate with `→`/`Space` (next), `←` (previous), `Home`/`End`. See
[Part III](#part-iii--presenting) for the full key map.

## 3. Configuration

### 3.1 Config options

`createSlidesPurryst({ ... })` accepts:

```ts
createSlidesPurryst({
  el: '#app',              // Mount target
  transition: 'fade',      // Default transition (none | fade | zoom | slide-up)
  transitionDuration: 500, // ms
  designWidth: 1920,       // Design size, default 1920×1080
  designHeight: 1080,
  author: 'Your Name',     // Footer text
  title: 'My talk',        // Sets the document <title> (default: left as-is)
  tabTitle: 'PGM1',        // Short tab label; wins over `title` when set
  presenter: false,        // Force presenter mode
  theme: 'simple',         // <html> class theme-* (see themes registry)
  cssVars: { scale: 0.7 }, // Custom props on <html>: `x` → `--sp-x` (see §3.4)
  seed: 12345678,          // Favicon seed
  plugins: [],             // See §20
  activate: (api) => {},   // Inline plugin
})
```

In **Typst**, the same options can come from the `slides-purryst-presentation`
wrapper (for the bare/demo path the preprocessor wraps things for you):

```typst
#slides-purryst-presentation(
  title: "My talk",
  author: "Your Name",
  design-width: 1920,
  design-height: 1080,
  theme: "conference",
  transition: "fade",
  transition-duration: 500,
)[
  #slide[ ... ]
]
```

It emits `<div id="sp-presentation" data-design-width="..." data-author="..."
data-theme="...">` plus the bundle `<script>` tags.

### 3.2 The layer model

Init params resolve from several layers. Precedence (highest wins):

```
localStorage prefs          (darkMode, navLocked, ... — user-level, own keys)
createSlidesPurryst({...})  ← JS, overrides everything below
  #sp-init config           ← page author (typst #sp-init or HTML payload)
    data-* on id="sp-presentation"  (design-width, design-height, author, seed,
                                 theme, transition, transition-duration,
                                 presenter, or a data-sp-init='{...json...}' blob)
      framework defaults    ← lowest
```

`id="sp-presentation"` accepts the `data-*` scalars shown above, or one
`data-sp-init='{...json...}'` blob containing any of them (the blob wins over
the individual scalars). `createSlidesPurryst({...})` always wins.

### 3.3 `#sp-init` and `sp-config` — config / css / js from the page

Deck **config** is authored as one or more `<script type="text/html"
class="sp-config">` JSON fragments, deep-merged at boot (later wins). **Behavior**
(css / js / js-mounted) rides in the singleton `<script type="text/html"
id="sp-init">` channel:

```html
<script type="text/html" class="sp-config">{"theme": "conference"}</script>
<script type="text/html" id="sp-init">
{"css": "html { --sp-scale: .9; }",
 "js": "window.__myHooks = {...}", "jsMounted": "console.log(window.__sp__.total)"}
</script>
```

- **`config`** (in `sp-config`) — merges into the page-author layer (see precedence above). A
  `title` key is honored at boot: it sets `document.title`. A `tab-title` key
  (or `tabTitle`) takes priority over `title` when present — use it for the
  short browser-tab label (e.g.
  `config: (title: "Probabilistic Models", tab-title: "PGM1")`).
  Styling knobs (hues, font size, scale, your own vars) go in
  `css-vars` — see §3.4.
- **`css`** — injected into `<head>` before the app mounts.
- **`js`** — runs at the very start of `createSlidesPurryst()` (before options
  resolve / mount). `window.__sp__` does **not** exist yet — use it to define
  globals, patch helpers, or install plugin hooks.
- **`js-mounted`** — runs right after mount; `window.__sp__` / `spApi` and the
  DOM are live.
- **`plugins`** — the deck's plugin list (typst-side; not part of the client
  payload): strings (registry names, `#typst:*` / `#default` packs) or plugin
  descriptor objects. Unset → `("#typst:registered", "#typst:default")`; see
  §20.9.

In Typst this is a helper call at the top of your deck (the preprocessor
auto-appends `#sp-init-defs()`, which writes the payload element). `sp-init` is a
simple **register**: it stores one payload. Build the config dict first with
`merge-config`, which deep-merges any number of config dicts left-to-right
(later wins; nested dicts like `css-vars` merge key-by-key, arrays and scalars
are replaced):

```typst
#let cfg = merge-config(
  (title: "Courses", author: "John Doe", css-vars: (scale: 0.7)),
  (tab-title: "C1", css-vars: (theme-hue: 200)),
)

#sp-init(
  config: cfg,
  css: "html.theme-conference { --sp-scale: .97; }",
  js: "window.__myPlugin = { activate(api) { ... } }",
  js-mounted: "console.log('booted', window.__sp__.total)",
)
```

`merge-config` returns the merged dict, so you can **reuse it in the deck body**
(registering and returning can't be one call in Typst, which is why they're
separate):

```typst
#let cfg = merge-config(base-config, (tab-title: "PGM1"))
#sp-init(config: cfg)
#slide[= #cfg.title — tab #cfg.tab-title]
```

To **share a base config across lesson files**, put it (plus a `base-init`
helper for the shared `css`/`js`) in a common file, then merge the per-lesson
delta in each deck:

```typst
// common.typ
#import "slides-purryst/lib.typ": merge-config, sp-init
#let base-config = (title: "Courses", author: "John Doe", css-vars: (scale: 0.7))
#let base-init(cfg, css: "@import \"slides.css\";") = sp-init(config: cfg, css: css)

// lesson.typ
#import "common.typ": *
#let cfg = merge-config(base-config, (tab-title: "PGM1"))
#base-init(cfg)
#slide[= #cfg.title — tab #cfg.tab-title]
```

Values must be JSON-serializable; the payload is JSON-encoded with `</` escaped
to `<\/` so it can never terminate the raw-text `<script>` early.

### 3.4 Themes

The `theme` option is a **class name only**: the framework swaps the
`.theme-*` class on `<html>`. Built-in themes (`simple`, `conference`, `draft`,
`funky`) and variants (`is-small`, `is-sharp`, `is-paper`, …) live in
`src/style/themes.css`. Colors stay in CSS; tune them through the `css-vars`
config below, or inject arbitrary overrides with the `css:` key of `#sp-init`.

#### Tuning with `css-vars`

`css-vars` (Typst) / `cssVars` (JS) is a flat bag of CSS custom properties
applied inline on `<html>`. It replaces the usual `#style(":root { … }")` block:

```typst
#sp-init(config: (
  theme: "conference",
  css-vars: (
    theme-hue: 140,             // → --sp-theme-hue
    theme-secondary-hue: 200,   // → --sp-theme-secondary-hue
    base-font-size: "48px",     // → --sp-base-font-size
    scale: 0.7,                 // → --sp-scale (overall content size)
    --my-ink: teal,             // leading `--` → used verbatim
    sp-shadow-scale: 0.5,       // an existing `sp-` prefix is not doubled
  ),
))
```

- **Naming** — a leading `--` is used verbatim, anything else is namespaced with
  `--sp-`. Keep the rest kebab-case: custom-property names are case-sensitive
  and no case conversion is done.
- **Values** — numbers and strings, plus Typst values that stringify to valid
  CSS: a length (`36pt` → `"36pt"`), a ratio (`70%`), a color
  (`teal` → `rgb("#39cccc")`). Note that `px` is **not** a Typst unit, so pixel
  sizes must be written as strings (`"48px"`). `null` (Typst `none`) removes the
  property again — handy to cancel a value coming from a shared base config, so
  the framework default applies once more — and `undefined` is ignored.
- **Cascade** — the inline declaration on `:root` beats the framework defaults
  and the `.is-*` theme variants, so **no `!important` is needed**. CSS keeps
  full control: a direct declaration on a descendant
  (`.sp-slide { --sp-scale: .5 }`) wins over the inherited `:root` value, and an
  `!important` rule wins outright.


---

# Part II — Authoring

> Each section shows the **HTML form** first, then the **Typst form** of the
> same feature.

## 4. Slides & persistent regions

### HTML

```html
<sp-slide transition="fade" class="my-theme" notes="Speaker notes" no-toc fake-end>
  Content
</sp-slide>
```

- **`transition`** — `none` (default), `fade`, `zoom`, `slide-up`.
  Direction-aware (forward/backward).
- **`notes`** — speaker notes, only visible in presenter mode.
- **`no-toc`** — exclude from `<sp-toc>`.
- **`fake-end`** — the presentation continues past this slide (the counter /
  nav treat it as an intermediate "end").
- **`transition-duration`** — override the default duration (ms).

`<sp-before>` and `<sp-after>` can appear alongside slides; they render once in
the `.sp-global-top` / `.sp-global-bottom` slots — persistent headers, footers,
or controls.

### Typst

```typst
#slide(transition: "fade", class: "my-theme", notes: "Speaker notes", no-toc: true, fake-end: true)[
  Content
]
```

Notes can also be attached with `#notes[...]` anywhere inside the slide body
(emits an `<sp-notes>` element, picked up by the slide parser).

Typst's `slides-purryst-presentation` emits an empty `<sp-before>` region;
there is currently no Typst helper to fill it. Persistent content (headers,
footers) is usually done per-slide, or injected globally via the `css` /
`js-mounted` keys of `#sp-init` (§3.3) in the Typst path.

### Headings, subtitles & list nesting

Heading levels carry the deck structure. Typst's HTML export maps heading
level N to `<h{N+1}>`, and the `#h1[...]` shortcut emits a literal `<h1>`:

| Element | Role | Typst |
|---|---|---|
| `h1` | title slide | `#h1[...]` |
| `h2` | part / section slide | `= Part name` |
| `h3` | slide title (most slides) | `== Slide title` |
| `h4` | in-slide section label | `=== Section` |
| `h5`, `h6` | minor | `====`, `=====` |

Themes scale and color these (conference exposes `--h1-em` / `--h2-em` /
`--h3-em`); in themes with centered showcase slides (conference), a slide
containing an `h1` or `h2` centers its whole content block.

A subtitle hugs the title with `#subtitle[...]` (`<p class="sp-subtitle">`),
at any heading level:

```typst
#slide[
  == A slide with a subtitle

  #subtitle[Subtitles clarify the slide's intent]

  - The content starts here
]
```

`h4` is deliberately *not* a subtitle: in the "`h4` + bullets" shape the first
`h4` also sits right under the title, and CSS cannot tell the two intents
apart — so `h4` keeps a single role (section label) and the subtitle is
explicit markup instead.

The section label has two variants (the `is-*` convention, §3.4):
`is-big-h4` (0.9em subheading) and `is-upcase-h4` (upcased and tracked,
size-agnostic). Apply them globally through the `variants` config or per slide
with `#slide(class: "is-big-h4")`; both also work on theme-less decks. The
knobs are orthogonal (size vs case), so they compose from any mix of sources
— e.g. one variant per slide, the other in the config — with no compound
rule to keep in sync.

Lists nest down to three levels: each level steps down in size (1 → 0.85 →
0.765 of the base) and takes the UA marker shape (disc, circle, square);
nested lists do not shrink multiplicatively.

## 5. Revealing content step by step

Every slide has a **step index** from `0` (shows everything always visible) up
to `totalSteps-1`. Higher steps progressively reveal content.

### 5.1 `sp-steps`

The simplest way: the `sp-steps` attribute on any container.

```html
<ul sp-steps>
  <li>Appears at step 1</li>
  <li>Appears at step 2</li>
  <li>Appears at step 3</li>
</ul>
```

Options: `at="+2"` (start offset), `every="2"` (group children), `animation="fade"`, `no-jump` (don't advance the counter). An `<sp-steps>` wrapper element produces a `display: contents` wrapper and does the same.

**Typst:**

```typst
#steps[
  #p[Appears at step 1]
  #p[Appears at step 2]
]
#steps(at: "+2", every: 2, animation: "fade")[
  ...
]
```

### 5.2 `sp-step` — fine-grained ranges

```html
<sp-step from="2" to="5">
  <p>Visible for steps 2, 3, 4, 5</p>
</sp-step>
<sp-step only="3">
  <p>Visible only at step 3</p>
</sp-step>
<sp-step from="1" until="4">
  <p>Visible for steps 1, 2, 3 (until is exclusive)</p>
</sp-step>
<sp-step from="1" hide animation="fade">
  <p>Visible from step 1, no space reservation when hidden, fade animation</p>
</sp-step>
```

`<sp-step also>` inherits `from` from the preceding `<sp-step>`.

**Typst:**

```typst
#step(from: 2, to: 5)[ ... ]
#step(only: 3)[ ... ]
#step(from: 1, until: 4)[ ... ]
#step(from: 1, hide: true, animation: "fade")[ ... ]
```

### 5.3 Jumping the counter without content

```html
<sp-jump at="+1">   <!-- Advance 1 step (invisible) -->
<sp-jump at="0">    <!-- Reset to step 0 -->
<sp-jump at="5">    <!-- Jump to absolute step 5 -->
```

Aliases: `<sp-pause>` = `<sp-jump at="+1">`, `<sp-meanwhile>` = `<sp-jump at="0">`.

**Typst:**

```typst
#jump("+1")
#pause   // = #jump("+1")
#meanwhile // = #jump("0")
```

### 5.4 How it renders at runtime

At compile time, steps become data attributes:

| Attribute | Meaning |
|---|---|
| `data-sp-step="5"` | Visible when `step >= 5` |
| `data-sp-step-from="2"` | Visible when `step >= 2` |
| `data-sp-step-to="7"` | Visible when `step <= 7` |
| `data-sp-step-hide` | No space reservation when hidden |
| `data-sp-step-animation="fade"` | Preset transition |

At runtime, classes are applied:

- `.sp-anim-shown` — `opacity: 1; pointer-events: auto`
- `.sp-anim-hidden` — `opacity: 0; pointer-events: none`
- `.sp-anim-only` — can have `display: none` (if `hide`)
- `.sp-anim-preset-fade/up/down/left/right/scale/none` — transition presets

A stepped element owns its subtree: the greedy step pass (everything after a
`#pause` belongs to the next step) tags only the outermost element of a run —
nested elements (`<li>`, `<strong>`, …) ride the ancestor's opacity instead of
transitioning their own. Tagging both would multiply the two simultaneous
fades, so inline parts render at opacity² mid-transition — visibly slower and
darker than the rest of the line ("squared opacity"). Explicit `#step()`
timing inside the subtree still applies; only the automatic tagging stops at
the first stepped ancestor.

### 5.5 Fast mode

When stepping backward, jumping multiple steps, or on initial render, step
updates run in **fast mode**: CSS transitions are suppressed, running CSS
animations are finished/cancelled, and `setTimeout` delays are skipped. Fast
mode is coordinated by the per-slide `SpStepManager` across all animations on
the slide.

Stepping backward **rebuilds** the animation from its baseline: every action's
`init()` (its reset, see §20.5) runs again, then `apply()` is re-run for every
step up to the target. The state is therefore always the plain "script"
result of steps `1..target`, regardless of how that step was reached; pending
`setTimeout` delays scheduled by a step you left are cancelled so they can't
fire on a stale step.

## 6. Animations

`<sp-anim>` runs spec-based actions at each step. It does not move DOM — it
manages CSS classes and element visibility.

```html
<sp-anim at="+0" spec=".foo | 500ms .bar ^ -.baz | @add(highlight, .qux)"></sp-anim>
```

**Spec syntax**: pipe (`|`) separates steps, carat (`^`) separates concurrent
actions within a step.

| Pattern | What it does |
|---|---|
| `.my-class` | Show matching elements |
| `-#my-id` | Hide matching elements |
| `@children(sel)` | Expand each child of `sel` into one step per child |
| `@child(sel, n[, b])` | Show child `n` (or range `a..b`) of `sel` in one step |
| `@add(cls, sel)` | Add class `cls` to elements matching `sel` |
| `@remove(cls, sel)` | Remove class |
| `@+class cls sel` | Add class (space-separated syntax) |
| `@-class cls sel` | Remove class |
| `@play(sel, rewind?)` | Play video |
| `@pause(sel)` | Pause video |
| `@viewbox(sel)` | Pan/zoom an `<svg>`'s viewBox to frame element `sel` (see below) |
| `100ms .foo` | Delay 100ms then show `.foo` |
| `0.5s @add(hl, .bar)` | Delay 500ms then add class |

**`@viewbox(sel)`** — animate the SVG containing `sel` so its `viewBox` zooms
onto `sel`. Each `@viewbox` step frames the given element;
`@viewbox(.cls > svg)` resets to the original full viewBox, where `.cls` is a
class on the `<sp-svg>` wrapper (the `> svg` selects the SVG itself;
`svg:has(#sel)` is an alternative when you can't add a class). Works on the
inlined SVG that Typst emits for `#svg(...)`. Useful to zoom into parts of a
figure step by step. Requires the element to be inside an `<svg>` with a
`viewBox`. The animation is skipped (instant snap) in fast/backward mode.

**`at`**: step offset. Relative (`+N`) is resolved to absolute at compile time.
Default `+0`. **`no-jump`**: don't advance the step counter.

**Typst:**

```typst
#anim(".foo | 500ms .bar ^ -.baz | @add(highlight, .qux)", at: "+0")
```

See §20 for how to register your own `@command`s and action types.

## 7. Alternatives

Cycles through children, one visible at a time, based on `(step - at) % count`:

```html
<sp-alternatives at="+0">
  <p>Shown at step 0</p>
  <p>Shown at step 1</p>
  <p>Shown at step 2</p>
</sp-alternatives>
```

Inactive children get `.sp-anim-hidden.sp-hidden-is-empty` (`display: none`).
The `cycle` flag lets it wrap around instead of clamping at the last child.

**Typst:**

```typst
#alternatives(at: "+0", cycle: true)[
  #p[Shown at step 0]
  #p[Shown at step 1]
]
```

## 8. Includes: HTML, SVG, images

### `<sp-include src="file.html">`

Fetches and inlines HTML. Cached, works recursively. Props: `src`, `path`
(extract a sub-tree via a selector), `transformers` (DOM transforms),
`no-fix-void`, `no-component`.

**Typst:** `#include-fragment("file.html")`.

### `<sp-svg src="diagram.svg">`

Fetches an SVG, auto-adds `viewBox`, rewrites `xlink:href` → `href`, dedups
IDs, moves inline styles to attributes. Props: `src`, `path` (default `svg`),
`wrap`, `width`, `height`, `class`.

**Typst:** `#svg("diagram.svg", width: 40%, wrap: true)`.

### `<sp-img src="photo.png">`

Images with caching; SVGs are inlined as data URIs, non-SVG as blobs. Props:
`src`, `alt`.

**Typst:** `#img(src: "photo.png", alt: "A photo", width: 50%)`.

### Caching

`<sp-include src="...">` resolves from a resource cache. Under Typst,
resource entries (see §15) seed that cache so includes resolve with **no
network fetch** in every mode (dev, export, `file://`).

## 9. Draggable elements

The `drag` plugin component places arbitrary content at an
`x|y|w|h|rotate` rect — it replaces the legacy `#drag(...)` /
`sp-drag` stack entirely. It ships in the *default plugin pack* (like
`text-box`, §20.9), so no deck declaration is needed:

```html
<drag box="100|200|300|250|0">
  <div style="background: var(--sp-accent-soft); padding: 1em;">
    Drag me
  </div>
</drag>
```

**Typst:**

```typst
#c("drag", box: "100|200|300|250|0")[
  Drag me
]
```

The `#drag(...)` alias is shorthand for the same call — `#drag(box: "…")[…]`
≡ `#c("drag", box: "…")[…]`. Every form is anchored like a component call, so
all stay editable.

The `box` rect is a single `rect` edit control (§9.1), so the geometry is
edited with the on-slide drag handles: drag to move, edge/corner handles to
resize (`Shift` snaps to the 20px grid), the round handle to rotate (`Shift`
snaps to 15°), arrow keys to nudge (`Shift` = 10px). Geometry is snapped to
whole design pixels (the 1920×1080 design space) as you drag, so committed
values stay clean; every gesture commit writes the new `x|y|w|h|rotate`
string back to the call's `box:` argument (or the `box` attribute in an HTML
deck) via `POST /__sp_edit`. Out of edit mode the boxes carry no hover
chrome, no selection and no overlay. A `drag` with no `box` renders at the
component's default rect until its first gesture adds a real `box:` to the
source.

### 9.1 Editing element properties (the descriptor layer)

Drag editing (§9) is one special case of a general, **descriptor-driven**
editing layer: any element can expose one or more of its call's named
arguments as editable *controls*, shown in a **properties panel**. A control
change writes that single named argument back to the exact `#fn(...)` call in
the `.typ` source, and the dev server's live reload remounts the slide with the
new value. Edits are auto-saved on every change.

**Entering edit mode.** In *presentation* mode single clicks stay normal —
nothing is hijacked. **Triple-click** an editable element (a custom component
or its rect region) to switch to **authoring** mode and
enter edit at the same time: `navMode` becomes `authoring`, `spApi.editMode`
turns on, the element is selected and the properties panel opens. Once in edit
mode, a **single click** selects an editable element and
shows its geometry handles without committing; only a press **drag** past a
small threshold actually moves/resizes and writes. The `⚙` button and
`spApi.editMode = true` are a manual on/off override.

**Hover affordance.** While in the authoring view, **every** editable element —
custom-component hosts and `data-sp-edit` elements, not just `rect` overlays —
gains a dashed **hover outline**, so you can see at a glance what is editable
before you triple-click to enter edit mode.

The mechanism works entirely through attributes the Typst preprocessor emits
at compile time:

- `data-sp-edit` — a JSON control descriptor: `{ "controls": [ … ] }`, where
  each control carries `key`, `kind`, and a `value` (plus per-kind `min`,
  `max`, `step`, `options`, `default`, `label`, `placeholder`).
- `data-sp-edit-site` — a JSON source anchor that tells the server which call
  to rewrite: `{ "file", "line", "offset", "fn", "ord" }`. The preprocessor
  injects an anchor immediately before *every* `#c("tag", …)` / `#c1(…)` /
  `#component(…)` call site (as well as `#slide` and functions
  carrying `sp-edit:`), so a component's anchor always names its own call —
  the write lands there directly, verified against the site's tag; no
  instance ordinal is involved.

Editing is an *authoring* affordance. In edit mode, a single click on an
element with `data-sp-edit` selects it; the panel lists its controls and edits
auto-commit. Selection is **exclusive**: only one box (across all components)
may show geometry handles at a time — selecting another drops the previous.
Clicking empty slide space clears the selection (and drops any active box's
handles). A click that lands on the empty area of a selected full-slide host
(such as a component whose root spans `inset:0` but whose boxes only cover part
of it) also deselects, rather than re-selecting the same host. **Dragging a box never reopens
a panel you've closed** — only a clean click selects; once you start to move a
box, the panel stays closed if it was closed, but if the panel is already open
the drag selects the component being moved so its properties stay in sync.
The **`Escape`** key is
**staged**: the first priority is closing the **properties panel** when
it is open; with no panel open, a press **deselects the box** (drops its
geometry handles and disarms arrow-key nudge). So with a box selected (panel +
handles), the first `Escape` closes the panel and a second drops the box's
handles. Arrow-key **nudge never fights a
focused field** — while keyboard focus is in a panel input, a `select`, a
textarea, or any `contenteditable`, the arrows keep controlling the caret and
do not move the box. While a geometry gesture is in flight the panel selection
is locked to avoid racing with the drag commit. The `⚙` button simply toggles
`spApi.editMode` on/off as a manual override.

**Control kinds:**

| kind      | Widget / behaviour                                   | Notes |
|-----------|------------------------------------------------------|-------|
| `string`  | text input                                           | commits on change |
| `number`  | numeric input (`min` / `max` / `step`)               | |
| `range`   | slider + numeric input (uses `min` / `max` / `step`) | |
| `select`  | dropdown (`options` is a list)                       | |
| `boolean` | checkbox (`on` / `off`)                              | |
| `color`   | free text field + native color picker                 | picking fills/commits the hex; typing is free-form (any CSS colour, `var(…)`, gradient) |
| `rect`    | read-only geometry summary                           | the geometry is actually edited with drag handles (§9), which write the same argument |

**Typst:** a component opts in by passing a reserved `sp-edit` attr through
`component()` together with the call's current named-argument values. The
`edit.typ` module provides `sp-edit(spec, current:)` to build the descriptor:

```typst
#import "slides-purryst/lib.typ": *

#let framed(
  body,
  size: 16,
  color: "red",
  ..com,
) = {
  // Expose `size`, `color` as editable controls backed by the component's own
  // named args. The `..com` named rest-keyword carries the `sp-edit` descriptor
  // and any other passthrough attrs down to component(),
  let editable = sp-edit((
    "size":  (kind: "range",  min: 8, max: 40, label: "Font size"),
    "color": (kind: "select", options: ("red", "green", "blue")),
  ), current: (size: size, color: color))
  component("div", attrs: (..com, "sp-edit": editable))[#body]
}
```

The `current:` dict holds the live values pulled from the component's own named
args, so the panel always starts from what is actually in the source. `kind`
defaults to `"string"`; `component()` consumes the `sp-edit` attr and never
emits it as a real HTML attribute on the element.

A complete, runnable example — one where the live edit panel controls the font
size of a headline:

```typst
#import "slides-purryst/lib.typ": *
#import "slides-purryst/edit.typ": sp-edit

// A callable that renders a heading whose `size` (in the 1920 design px) is
// exposed as a range control in the properties panel.
#let editable-heading(
  title,
  size: 60,
  color: "var(--sp-accent)",
  ..com,
) = {
  let editable = sp-edit((
    "size":  (kind: "range", min: 24, max: 160, step: 2, label: "Font size"),
    "color": (kind: "select", options: ("var(--sp-accent)", "#111111", "#3b82f6")),
  ), current: (size: size, color: color))
  component(
    "h2",
    attrs: (..com, "sp-edit": editable,
      "style": "font-size: " + str(size) + "px; color: " + color + ";"),
  )[[#title]]
}

#slide[
  #editable-heading(title: "Drag me to resize my font", size: 80)
]
```

Open the deck, switch to authoring mode (`⋯` menu), then click the heading —
the panel opens immediately. It shows a **Font size** slider (24–160, step 2)
and a colour dropdown; dragging the slider writes the new `size:` straight back
into the `#editable-heading(...)` call and live-reloads the slide.

**HTML raw path:** the descriptor attributes are compile-time artefacts, so raw
HTML decks can *consume* an already-editable element (e.g. paste a slide that
was compiled from Typst), but the layers that *build* descriptors live in Typst.
To hand-wire an editable element in raw HTML, add `data-sp-edit` and
`data-sp-edit-site` with the shape above; the server writes them back the same
way.

`<drag>` itself is implemented precisely this way (a single `rect` control),
so the properties panel and the drag handles converge on the same `box`
argument.

### 9.1.1 Custom Vue components (the runtime descriptor)

Custom SFC components (§ plugins / runtime compilation) get the same descriptor
editing layer **for free**, including source persistence back to the `.html`
deck. Put a `<sp-edit>` block at the bottom of the `.vue` file — outside
`<template>` and `<script setup>` — with a JSON object mapping each prop name to
a control descriptor:

```html
<sp-edit>
{
  box:      { kind: 'rect',   label: 'box' },
  badge:    { kind: 'rect',   label: 'badge' },
  text:     { kind: 'string', label: 'text' },
  bg:       { kind: 'string', label: 'background' },
  fontSize: { kind: 'range',  min: 10, max: 64, step: 1, label: 'font size' },
}
</sp-edit>
```

The framework parses this block **at runtime** (there is no build step for custom
SFCs) and treats it as the per-`tag` *default descriptor*, merged into every
instance of that tag.

Values that flow from source into these props keep a distinct type: **number and
boolean literals are emitted as bound attributes** (`:font-size="26"`,
`:loud="true"`) and arrive in the `.vue` component as real JS numbers/booleans,
while string values are plain attributes and arrive as strings. So declare a
`Number`/`Boolean` prop for a range/checkbox control (e.g. `fontSize: { type:
Number, default: 24 }`), author its default in the deck as a bare literal
(`font-size: 26`, not `"26"`), and read it directly — no `parseFloat` in the
component. String props are authored quoted as before. This is purely additive:
a bare number in a `#c(...)`/`component()` call previously failed hard at
`html.elem` ("expected string, found integer").

Controls of kind `rect` keyed to a prop become both:

- a row in the properties panel, and
- an **on-slide drag overlay** in authoring mode.

For a `rect` control the component marks the draggable region(s) with a
`data-rect="<key>"` attribute — the value is the control key. `MessageBox.vue`
(see the `demo-slidespurr.html` deck) exposes **two** such regions:

```html
<div data-rect="box" :style="boxStyle">…</div>
<div data-rect="badge" :style="badgeStyle">…</div>
```

In authoring mode each `rect` control draws a move/resize/rotate overlay over its
region (found via `data-rect`, mirroring the descriptor). The coordinates live in
the component's prop as a `x|y|w|h|rotate` string (here `box="420|220|600|320|0"`);
the overlay is a clean, self-contained layer, so a component may
expose **any number** of independently draggable rects. Dragging updates the
region's inline style live; on gesture end a `set-prop` is posted that rewrites
the `:box="…"` / `:badge="…"` attribute in the `.html` source in place.

The overlay is fully **self-contained**, so a component may expose any
number of rects and stumble-free single clicks stay put. The overlay mounts only
while in edit mode. On a single press it selects the host component, opens the
properties panel and enters geometry-edit mode (handles shown), but it *does not
move* until the press turns into a drag past a small threshold — a **clean click
never moves and never writes**, and an `auto` width/height is only materialized
to pixels on the first real movement, so clicking a draft leaves it untouched.
While in authoring mode, draggable regions and the component host are visually
marked for editing on **mouse hover**, and single-finger touch starts editing +
dragging on touch devices too. Clicking empty slide space clears the selection,
and `Escape` follows the staged model above (close the panel first, then a
second press deselects the box).

Custom components remain bound to the "default-editable" set only on the tags
they declare in the deck config's custom-component list; a `rect` control without
a matching `data-rect` region simply has no overlay (its panel row still works).

## 10. Table of contents

```html
<sp-toc start="1" end="3" highlight="0">
  <template #default="{ items, currentIndex, goTo, activeSection }">
    <ul>
      <li v-for="item in items" :key="item.index"
          :class="{ active: item.index === currentIndex }"
          @click="goTo(item.index)">
        {{ item.title }}
      </li>
    </ul>
  </template>
</sp-toc>
```

Extracts `h1`/`h2`/`h3` from all slides. Props: `start` (default 2), `end`
(default 999), `highlight` (default 0), `context`. The default slot receives
`items`, `currentIndex`, `goTo`, `activeSection`.

**Typst:**

```typst
#toc(start: 1, end: 3)
```

## 11. Showing slide source (for demo)

```html
<sp-slide-source for="2" :transform="(html) => html.replace(/secret/g, '***')"></sp-slide-source>
```

Shows the raw HTML source of a slide with syntax highlighting. The `for` prop
selects which slide (defaults to the current one). The `transform` prop
optionally transforms the source before display. A named `header` slot
(`v-slot:header="{ forSlide }"`) provides a custom toolbar.

**Typst:** `#slide-source(for-slide: 2)`.

## 12. Styling

Author CSS with a native `<style>` element **anywhere** in the content. (`<sp-style>`
is the old alias for it and still works.) The scope is decided by the nearest
`<sp-slide>` ancestor, not by the tag name:

- **inside an `<sp-slide>`** → scoped to that slide (via `@scope (.sp-slide-<num>)`).
- **outside any slide** (top-level, or in `<sp-before>` / `<sp-after>`) → global.
- **`scope="global"`** → global even when written inside a slide. This is the
  official "unscope" escape (it replaces the old `} /* hack to unscope */` trick).
- There is **no `scope="slide"`** — being inside a slide already scopes it. Any
  other `scope` value is an error.

### Scoped to a slide

```html
<sp-slide>
  <style>
    h2 { color: var(--sp-accent); }   /* only this slide's h2 */
  </style>
</sp-slide>
```

Within the scope, `&` matches the slide element itself at **zero specificity**,
and `:scope` matches it at `0-1-0` (use `:scope` when you need to outrank a
framework root rule such as `.sp-slide { padding / background }`):

```typst
#style("& { --sp-scale: 0.8 }")          // compact a dense slide
#style("& .cb { font-size: .6em }")      // target the slide's children
```

`--sp-scale` multiplies the slide's base font size, so scaling it down shrinks
headings, text, code and math together. This is the per-slide equivalent of the
`css-vars: (scale: …)` override (§3.4).

### Global

Outside slides (in `<sp-before>` / `<sp-after>`, or top-level in the content), a
`<style>` is injected globally — the right place for theme overrides:

```html
<style>
  :root { --sp-theme-hue: 125; --sp-theme-secondary-hue: 195; }
  .sp-slide { font-size: 4em; }   /* scale slides only, default 3.75em */
  :root { font-size: 19px; }      /* scale UI too */
</style>
```

Use `scope="global"` to write a global rule from *inside* a slide (e.g. shared
`@keyframes`). Note `@keyframes` / `@font-face` / `@property` are name-based and
are **not** matched by `@scope`, so they stay global even inside a scoped style.

**Typst:** `#style(css, scope: "auto" | "global")` — `scope: "slide"` is a Typst
error.

### Priority (cascade layers)

Framework defaults, global author styles and slide-scoped styles live in three
cascade layers, ordered low → high:

```
sp-base  <  sp-global  <  sp-slide
(framework)  (global)     (in-slide)
```

So an author rule beats a framework default, and a slide-scoped rule beats a
global one — **regardless of selector specificity** (`@scope` deliberately adds
none). `css-vars` is applied *inline* on `<html>` (§3.4), so it still wins over
all of them. Caveat: `!important` reverses layer order, so a framework
`!important` rule (e.g. a theme color override) still wins, by design.


## 13. Math: MathML and SVG

Typst typesets `$…$` at compile time, and the HTML export emits **MathML**
(`<math>`) for the browser to lay out. That is the default and the right one for
most decks: compact markup, selectable text, and `class:` tokens that stay
addressable from CSS (§20.7).

### Math as SVG (opt-in)

`#sp-math` re-routes equations through `html.frame`, so Typst renders each one
into an **inline `<svg>`** — the same typesetting as the PDF, independent of the
browser's MathML engine and of its font coverage (unusual math glyphs, script
alphabets, …). It is a show-rule factory, so the opt-in is scoped:

```typst
#import "slides-purryst/lib.typ": *

#show: sp-math                    // deck-wide: block + inline → SVG
#show: sp-math(inline: false)     // deck-wide: display math only
#show: sp-math(on: false)         // no-op (a base config you can override)

#slide[
  #show: sp-math                  // per slide
  …
]

#sp-math[… content …]              // per block of content
#sp-math-svg[$e^(i pi) + 1 = 0$]   // per call, with or without a rule
```

`block` / `inline` follow Typst's own equation semantics: `$ x $` (spaces inside
the delimiters) is a *block* equation, `$x$` is inline. The knobs are `on` (the
switch), `block` and `inline` (both default to `on`), and `bounds` (default
`true`, which makes the viewbox match the equation's layout bounds rather than
its ink, so a tall delimiter does not change the box from one formula to the
next).

The paged/PDF target is untouched — every branch is guarded by
`target() == "html"` — so the same deck still typesets math natively for print
and for `typst compile` without `--format html`.

There is **no per-call opt-out**: Typst applies show rules inside-out and hands
each rule's *output* to the enclosing rules, so an equation claimed by a
deck-wide `#show: sp-math` cannot be reverted to MathML at the call site (an
identity rule does not shield it, and the only shielding wrapper, `html.frame`,
would give SVG). Scope the rule instead — per slide, per block — or leave it off
and opt in per call with `#sp-math-svg`.

### What the SVG path gives up

- **`class:` tokens.** `text("class:foo")` becomes glyph outlines, so the
  `math-token-class` refinement (§20.7) — and per-token highlighting or
  stepping — only works on the MathML path.
- **Selection.** Formulas are outlines: not selectable, not searchable, not
  copy-pasteable.
- **Weight.** Each frame repeats its glyph outlines (~KB per formula) and its
  own `<defs>`, where MathML is a few hundred bytes. On a math-heavy deck that
  shows in the page size — and the live-reload loop refetches the whole page.
- **Nested content.** A hyperlink or an `html.elem`-based component inside a
  formula is lost.

What it gains: rendering identical to the PDF, no dependence on the browser's
MathML quality, and full glyph coverage.

Baseline alignment is exact, not guessed. The exported SVG carries no baseline
information, so `#sp-math` appends a fully transparent *italic* marker glyph to
every inline equation — italic, because a marker whose font metrics differ from
the equation's own letters would grow the frame box (and the line) — and
`lib/math-svg.mjs` reads it at compile time to inject the exact
`vertical-align` per formula, cropping back the width the marker takes.
Fractions, subscripts, descenders and integrals sit on the line exactly as in
the PDF. The CSS `--sp-math-inline-align` (default `baseline`) is only the
fallback for hand-written markup or formulas the step could not measure; tune it
per deck or per slide (`#style("& { --sp-math-inline-align: middle; }")`) if you
ever need to.

### Styling

The wrappers (`.sp-math-inline`, `.sp-math-block`) and their defaults ship with
the bundle (`src/style/math.css`, `sp-base` layer): display math is centered,
inline formulas flow with the text, and Typst's black glyph fills are remapped
to `currentColor` — so SVG math follows the theme (and dark mode) like any other
text, while explicitly colored tokens (`text(fill: …)`) keep their color.
Override anything from a global or a slide-scoped style (§12).

**HTML:** the frames are plain `<span class="sp-math-inline"><svg …>` /
`<div class="sp-math-block"><svg …>`, so hand-written markup can reuse them.


## 14. Chunklets (reusable snippets)

Chunklets are reusable content blocks you can drop onto slides from a toolbar.
Definitions live in a `<script type="text/html" class="sp-chunklets">` fragment
(several are allowed; merged by name, later wins):

```html
<script type="text/html" class="sp-chunklets">
  <sp-chunk name="box" params="x,y,w,h">
    <drag box="$x|$y|$w|$h|0">
      <div style="background: var(--sp-accent-soft); padding: 1em;"></div>
    </drag>
  </sp-chunk>
</script>
```

- **`params=""`** — inserted immediately
- **`params="x,y"`** — click to place
- **`params="x,y,w,h"`** — drag to draw a rectangle
- `$x`, `$y`, `$w`, `$h` are substituted on placement

Switching to authoring mode turns the bar on automatically (it is visible when
chunklets are defined); you can also toggle it with `c` or the ▤ button in the
authoring nav bar. Select a chunklet, then click/drag on the slide.

### Typst chunklets

```typst
#chunklet("box", params: "x,y,w,h")[
  #c("drag", box: "$x|$y|$w|$h|0")[
    Drag me
  ]
]
```

The preprocessor captures the body verbatim (so Typst snippets with `<`, `>`,
`&` survive), and `#chunklet-defs()` writes the `<sp-chunk>` markup into the
`sp-chunklets` script with `data-kind="typst"`. Placing a Typst chunklet shows
a placeholder on the slide and POSTs the substituted snippet (plus the slide's
`data-source-line`) to `/__sp_edit`, inserting it into the matching
`#slide(...)[...]` block in the source.

## 15. Bibliographies & resources

### Resource entries

`#add-resource(name)[body]` registers *rendered* HTML once;
`#resource-defs()` emits each entry. The canonical carrier is a raw-text
`<script type="text/html" data-sp-resource="name" data-sp-resource-kind="text|binary">`
element. Typst itself emits `<template data-sp-resource>`, and the build-time
post-processing rewrites it into the script form; **hand-written HTML should
write the `<script>` form directly.** The engine seeds these into the resource
cache at boot, so `<sp-include src="name">` resolves without a fetch — also in
exported / `file://` standalone pages. When the preprocessor finds an
`#add-resource` and no explicit `#resource-defs()` call, it appends one.

`data-sp-resource-kind` routes the payload: `"text"` (default) seeds the text
resource cache (rendered HTML); `"binary"` seeds the binary resource cache with
a `data:` URL (e.g. an image fetched at runtime, re-hidden offline). Hand-written
form:

```html
<script type="text/html" data-sp-resource="refs.html" data-sp-resource-kind="text">
  <section role="doc-bibliography"><ol><li id="k01">…</li></ol></section>
</script>
```

### Bibliographies

```typst
#add-resource("biblio.html")[#bibliography(path("demo.bib"))]
```

Renders the bibliography once. Then any slide that cites works:

```typst
#slide[
  Citing @pearson1901pca.
  #slide-bib()
]
```

`#slide-bib()` includes the resource entry with class `sp-bib`; the runtime
refinement (the `bib` slide refinement) tags each entry and the block:

- an entry `li` whose `id` is cited by a **currently step-visible** citation is
  shown;
- an entry cited on the slide but not at the current step gets `sp-bib-hidden`
  (visibility only);
- an entry whose ref is not cited anywhere on the slide gets `sp-bib-absent`
  (`display: none`, in addition to `sp-bib-hidden`);
- the block gets `sp-bib-empty` and is hidden when nothing is cited.

Typst's HTML export marks citations as `a[role="doc-biblioref"][href="#loc-…"]`
and entries as `li#loc-…`, so refinement runs against the live DOM after
compile — for every rendered slide, in all modes (main, presenter, and
`?print=slides` / `?print=steps`). `#sp-bibliography(path("demo.bib"))` is
sugar for `add-resource` + `#bibliography` — pass a `path()` so typst
resolves it relative to the calling file.

### Hand-written bibliographies (no typst)

The runtime refinement is typst-agnostic: it reacts to the `sp-bib` block and
citation markup, whoever wrote it. Mark the bibliography block with the
`<sp-bib>` element (or the class `sp-bib` on any container) and tag citation
links with `class="sp-bib-cite"`:

```html
<sp-slide>
  <p>
    Citing <a class="sp-bib-cite" href="#k01">PCA [1]</a> in
    <a class="sp-bib-cite" href="#k02">another step</a>.
  </p>
  <sp-bib>
    <h2>References</h2>
    <ol>
      <li id="k01">Pearson, 1901. <em>On lines and planes…</em></li>
      <li id="k02">…</li>
    </ol>
  </sp-bib>
</sp-slide>
```

`<sp-bib src="refs.html">` instead renders a cached include (like
`<sp-include class="sp-bib" src="refs.html">`); the filter treats both the
same. Entries must be `<li id="…">` and citations must point to them with
`href="#id"`.

## 16. Vue components in slides

Any Vue component registered via the `components` option can be used inside
`#sp-content`:

```ts
import MyChart from './MyChart.vue'

createSlidesPurryst({
  components: { 'my-chart': MyChart },
})
```

```html
<sp-slide>
  <my-chart :data="[1, 2, 3]" />
</sp-slide>
```

Templates inside slides can access `$sp` (same object as `window.__sp__`) for
reactive navigation state, e.g. `{{ $sp.currentIndex }}`. `spApi` is also
available via Vue `provide('sp-api')`.

### 16.1 Runtime `.vue` components (no build step)

Besides the build-time `components` option above, you can declare **plain-JS
Vue SFCs that are compiled in the browser at runtime** — no bundler, no build
step. A declarator maps a component tag to a `.vue` source file (or an inlined
source). In **HTML**, drop a `data-sp-components` carrier in the body:

```html
<script type="text/html" class="sp-components" data-sp-components>
  [{"tag":"my-chart", "src":"charts/MyChart.vue"}]
</script>
```

In **Typst**, use `#sp-components` (single or multiple entries):

```typst
#sp-components(("my-chart", "charts/MyChart.vue"))
#sp-components(("kpi", "kpi.vue"), ("table", "table.vue"))
```

Then use the tag inside a slide:

```html
<sp-slide>
  <my-chart :data="[1,2,3]" />
</sp-slide>
```

`src` is resolved to a file under the deck directory (dev) and is re-emitted
into the standalone export so the component keeps working under `file://`. You
may also inline the whole SFC with `inline` instead of `src`.

**Supported dialect** — this is a faithful *subset* of SFC, compiled at runtime:

- `<template>` — compiled by the bundled full-Vue compiler.
- `<script setup>` — plain **JavaScript** (a small client-side rewrite; no
  compiler-sfc pipeline is shipped).
- `<script>` (classic) — `export default { … }` is evaluated directly.
- `<style>` — **global only**, appended to the page head.

**Two hard constraints**, rejected with dedicated error messages (nothing is
mounted):

- **No TypeScript.** `<script lang="ts">` is refused. Runtime SFCs do not ship
  a TS compiler, so write plain JavaScript.
- **No `<style scoped>`.** With no compile-time `scopeId`, scoped styles are
  impossible at runtime. Use a global `<style>` and namespace your own
  selectors (e.g. `.my-chart-*`) so they can't leak into the rest of the deck.
  There is no `scopeId`/`__scopeId` in the runtime build.

Inside `<script setup>` the Composition API is pre-injected, so
`import { ref, computed, onMounted } from 'vue'` "just works" (only `vue`
imports are allowed; other modules cannot be loaded at runtime). `defineProps`,
`defineEmits`, `defineModel` and `defineExpose` are supported.

### 16.2 Components from plugins

Plugins register components through the `PluginAPI`, and they are created
*after* the app is booted (no declarator needed). Because global registration
is live, tags declared this way resolve in slide templates immediately:

```ts
createSlidesPurryst({
  plugins: [(api) => {
    api.registerComponent('my-widget', MyWidget)
  }],
})
```

`registerComponent(name, component)` is the plugin counterpart of the
declarator path: both funnel into `app.component` global registration, so the
tag can be used inside `#sp-content` just like any other component.

Components of *default-pack* plugins need no declaration at all — they are
registered at boot, and their typst-side tags are listed in their plugin
descriptor (`typst/slides-purryst/plugins/<name>.typ`, §20.9); the built-in
`text-box` (§20.10) is the reference example.

---

# Part III — Presenting

## 17. Navigation

**Keyboard** (default bindings):

| Key | Action |
|---|---|
| `Right` / `Space` | Next step or slide |
| `Left` | Previous step or slide |
| `Up` | Previous slide beginning |
| `Down` | Next slide beginning |
| `a` / `z` | Previous / next slide end |
| `f` | Fullscreen |
| `p` | Presenter mode |
| `o` | Overview grid |
| `g` | Go-to prompt (type slide number or search heading text) |
| `b` | Blackout |
| `d` | Dev pane (in pro mode) or dark mode |
| `c` | Chunklet toolbar |
| `Home` / `End` | First / last slide |
| `Escape` | Exit fullscreen / overview / blackout |

`p` and `b` are presentation-only: they do nothing in authoring mode, matching
the controls hidden there. `a`/`z` (slide-end browse) and `o` (overview) work in
both modes even though their buttons live in the presenting `…` menu.

**Touch**: swipe left/right on the viewport.

**Nav bar**: bottom center, auto-hides. Two modes, switched from **More…**:

| | Presenting (default) | Authoring |
|---|---|---|
| Base row | lock, prev/next, counter (click → Go prompt), fullscreen, presenter, `⋯` | lock, prev/next, counter, `⋯` |
| Direct tools | — | ▤ chunklets, ◇ dev tools |
| `…` menu | dark mode, overview, blackout, end-of-slide browse, **→ Authoring mode…** | dark mode, export standalone, **→ Presenting mode…** |

Both modes keep the slide pills; authoring drops the progress bar, fullscreen
and presenter buttons. Entering authoring shows the chunklet toolbar (when
chunklets are defined), clears overview/blackout and closes the dev pane;
leaving commits any open drag,
cancels chunklet placement and closes the menu / go-to prompt. The 🔒 button
locks the nav visible (`config.navLocked`).

**URL**: `#slide/step` is kept in the hash; `?presenter` opens presenter
mode; `?print` / `?print?steps` render a printable layout.

In print layouts the view scrolls to the corresponding page when you navigate
(arrow keys, `#slide/step` hash, or the usual goto prompt — `g` — which is
shared with the main view). `?print` shows one page per slide (at its last
step); `?print?steps` shows a page per step. The helper dialog and the goto
prompt are excluded from the actual print output.

## 18. Presenter mode

Open with `p` or `?presenter`. Shows the current slide, a preview of the
next slide (at its final step), speaker notes, and a timer with CSV export.
State syncs between windows via `BroadcastChannel`.

## 19. Runtime config & the `spApi` reference

Runtime config is stored in `localStorage` under `sp-config`:

```ts
{
  navLocked: boolean,       // Keep nav bar visible
  navMode: 'present' | 'authoring', // Nav bar mode (default 'present')
  overviewScale: number,    // 0.05–0.5 (default 0.15)
  proMode: boolean,         // Developer mode
  logSteps: boolean,        // Log step changes in presenter
  darkMode: 'auto' | 'light' | 'dark',
}
```

Config is reactive and auto-saved. Access via `spApi.config` (`$sp.config`).

`spApi` is available as `window.__sp__` or `$sp` in templates:

| Method | Effect |
|---|---|
| `next()` / `prev()` | Next/previous step or slide |
| `nextSlide()` / `prevSlide()` | Next/previous slide unconditionally |
| `goTo(n)` | Jump to slide |
| `export()` | Download standalone HTML |

| Property | Meaning |
|---|---|
| `currentIndex` | Current slide index |
| `stepIndex` | Current step index |
| `total` | Total number of slides |
| `effectiveLast` / `effectiveTotal` | Last index / total respecting `fake-end` |
| `fakeEndIndices` | Indices of fake-end slides |
| `navLocked` | Nav bar visibility lock |
| `overview` | Overview visibility (mirrors the local nav state) |
| `editMode` | True when the descriptor-driven properties editor (§9.1) is active |
| `config` | The reactive runtime config (see above) |
| `showChunkletsBar` | Chunklet toolbar visibility |
| `chunkletDefs` / `chunkletMode` / `selectedChunklet` | Chunklet placement state |

`toggleNavLock()` toggles `config.navLocked`; fullscreen / presenter /
blackout / dev-pane / chunk-bar toggles are available as functions inside
`SpPresentation` and through the nav bar buttons.

---

# Part IV — Extending & contributing

## 20. Plugins

### 20.1 Structure

```ts
import { definePlugin } from 'slides-purryst'

export default definePlugin({
  name: 'my-plugin',
  order: 0,                    // Lower runs first (so can be erased by higher)
  disable: [],                 // Facets to skip: 'anim' | 'keymap' | 'style' | 'chunklet' | 'slideRefinement'
  activate: (api: PluginAPI) => {
    // Return a teardown function if needed
    return () => { /* cleanup */ }
  },
})
```

### 20.2 PluginAPI

| Method | Purpose |
|---|---|
| `api.spApi` | Reactive presentation state (§19) |
| `api.addKeymapSetup(fn)` | Register keybindings (below) |
| `api.addAnimCommand(name, handler)` | Register custom `@command` for `<sp-anim>` specs |
| `api.addAnimActionType(type, handler)` | Register a custom action type handler |
| `api.injectStyle(css)` | Inject global CSS |
| `api.addChunklet(def)` | Register a chunklet definition (§14) |
| `api.addDomTransform(fn)` | Register a DOM transform applied after step processing |
| `api.addSlideRefinement(refinement)` | Register a runtime slide refinement (below) |

### 20.3 Keybindings

`addKeymapSetup(fn)` registers a function that **mutates** the keymap object:

```ts
import { bind } from 'slides-purryst'

api.addKeymapSetup((keymap) => {
  keymap['x'] = bind(() => { /* handler */ }, {
    when: (context) => context.authoring,
  })
})
```

`bind(handler, { when?, preventDefault? })` wraps a handler; `when` receives the
live key context (`overview`, `presenter`, `blackout`, `devPane`,
`goPrompt`, `authoring`). Setups run in registration order after the default keymap, so a
plugin can add keys or override existing ones (e.g. replace `ArrowLeft`).

### 20.4 Anim commands

Add a new `@fade` anim command (that produces an already existing `addClass` action type).

```ts
api.addAnimCommand('fade', {
  countSteps: (args) => 1,
  parse: (args) => [{ type: 'addClass', className: 'faded', selector: args }],
  expand: (args, root) => { /* return AnimAction[][] */ },
})
```

### 20.5 Action types

```ts
api.addAnimActionType('myClass', {
  apply: (container, action) => {
    container.querySelectorAll(action.selector).forEach(el => {
      el.classList.add(action.className)
    })
  },
  reverse: (container, action) => { /* undo */ },
  init: (container, action) => { /* reset to the step-0 baseline */ },
})
```

`init` is the **baseline reset**: it is called on first render and again on
every backward **rebuild** (see §5.5), so it must be a true reset — e.g. an
`addClass` init removes the class, a `removeClass` init restores it, `play`
init rewinds and pauses. `apply` runs once when a step is entered going
forward, and `init`+`apply*` re-establish the state when stepping backward.
Since the step-0 baseline is the state the *script* implies before it starts,
the rebuild's init pass runs the actions in **reverse spec order**: the first
action that targets an element/class wins its baseline (so `@add … @remove` of
the same class starts from "class absent"). `reverse` is kept in the API for
programmatic/unplugin use but the runtime backward path rebuilds from `init`
instead of calling it.

### 20.6 DOM transforms

```ts
api.addDomTransform((root: Element) => {
  root.querySelectorAll('my-custom-tag').forEach(el => {
    // Mutate the DOM before mounting
  })
})
```

Transforms run after `processSlideHtml` converts step/animation markup to data
attributes, just before the slide HTML is compiled into a Vue component.

### 20.7 Slide refinements

While `addDomTransform` prepares a slide *once* at compile time, a **slide
refinement** runs at runtime against the rendered slide and is re-applied
whenever the slide re-renders or its step / async content changes:

```ts
api.addSlideRefinement({
  name: 'my-refinement',
  // Cheap gate: skip slides that don't need this refinement.
  appliesTo: (slideEl) => slideEl.querySelector('.my-marker') !== null,
  // Idempotent DOM adjustment, e.g. tagging elements per current step.
  apply: (slideEl) => {
    slideEl.querySelectorAll('.my-marker').forEach(el => { /* … */ })
  },
})
```

The driver (`useSlideRefine`) re-runs every registered refinement against every
rendered `.sp-slide` (main view, presenter, and `?print=slides` / `?print=steps`)
after slide, step, or content changes. Refinements must be **idempotent** — they
can be applied many times. The step-aware bibliography filter (§15) is the
built-in refinement (`bib`), registered through this same API.

**Built-in: `math-token-class`.** The default plugin pack also ships a
refinement that turns a `class:foo` label inside MathML into a real CSS class.
Typst renders inline math as MathML, so `text("class:start-accent")` inside a
formula becomes `<mtext>class:start-accent</mtext>`. The refinement strips the
`class:` prefix onto the element's class and hides the label text, so a single
token inside a formula is addressable from CSS — e.g.
`.start-accent ~ *:not(.end-accent ~ *) { color: var(--sp-accent) }`.

MathML only: under `#show: sp-math` (§13) the formula is an SVG of glyph
outlines, so its tokens carry no class and cannot be addressed or stepped.

### 20.8 Inline `activate`

```ts
createSlidesPurryst({
  activate: (api) => {
    api.addKeymapSetup(() => ({ ... }))
  }
})
```

This is sugar for a plugin with `order: 100`.

### 20.9 Unified plugins: typst half + client half

A plugin is one *name* with up to two halves:

- **client half** (`src/plugins/<name>Plugin.ts`) — the `activate(api)` of
  §20.1: components, keymaps, anim commands, chunklet defs, refinements, …
- **typst half** (optional) — a descriptor object `(name:, tags:, client:)`:
  component tags for the `component()` gate, and the client entries it
  contributes when the plugin is active.

**Selecting plugins** is the deck's `#sp-init(plugins: ...)` list. An entry is

- a **string** — a registered plugin name (replaced by its `client` list), a
  pack token — `#typst:registered` (everything registered
  `add-to-default: true`), `#typst:default` (that, plus `#default`),
  `#default` (the client default pack) — or a name the typst side does not
  know, which **passes through to the client** (the client is the resolver of
  last resort: it knows `#default` and its factory registry, and warns on
  anything else); or
- a **plugin descriptor object** — the plugin itself, typically built by a
  constructor call with parameters (`fancy-plugin(red)`). The descriptor
  self-registers when `#sp-init` runs — so its tags reach the gate before
  slide bodies evaluate — and contributes its `client` list. Options live on
  the *client* entries (`(name:, options:)`), so they reach the client
  factory (the constructor) that way.

Unset → `("#typst:registered", "#typst:default")`. An explicit object-form
`plugins:` config still replaces everything (escape hatch).

**Built-ins** live in `typst/slides-purryst/plugins/<name>.typ` and are seeded
into the typst registry statically — order-free on every compile path (the
bare/demo path never runs `main.typ`). **Third-party / deck-local plugins**
self-register; the deck includes them before its slides:

```typst
// my-plugin.typ
#import "slides-purryst/lib.typ": register-plugin
#register-plugin((name: "my-plugin", tags: ("my-box",), client: ("my-widget",)),
                 add-to-default: true)
```

```typst
// the deck, top:
#include "my-plugin.typ"
```

`add-to-default: true` puts the plugin in the `#typst:registered` /
`#typst:default` packs (on by default); `false` makes it opt-in via its name
in `plugins:`.

**Resolution & carrier**: `#plugin-defs()` (auto-appended on the bare path;
`main.typ` calls it itself; HTML target only) resolves the entry list — pack
expansion, registry lookup, pass-through — dedupes by name (options merge
shallowly, later wins), and emits one carrier
(`<script type="text/html" class="sp-plugins">`: a JSON array of strings and
`(name:, options:)` objects). At boot the client reads the carrier
(`getPluginEntries`) and resolves: `#default` → `createPluginPack('default')`,
names → `src/plugins/registry.ts` factories (options included), unknown →
warn + skip. An unknown `#…` pack token **panics at compile time**.

**Keeping the two lists in sync** (manual today): the typst descriptors
(`plugins/<name>.typ`: name + tags + client entries) and the client factories
(`src/plugins/registry.ts`) both key on plugin names.

### 20.10 Built-in plugins (the default pack)

`createPluginPack('default')` — expanded by the `#default` pack token (the
`#typst:default` pack includes it), so it is active unless the deck's carrier
list omits `#default` (drop defaults by listing explicit names) or an
explicit object-form `plugins:` config replaces everything:

| Plugin | What it gives you |
|---|---|
| `bib-filtering` | step-aware bibliography refinement (§20.7, §15) |
| `bib-compactor` | bibliography compaction |
| `math-token-class` | `class:foo` labels inside MathML become CSS classes (§20.7) |
| `text-box` | the `<text-box>` component + chunklets (below) |
| `drag` | the `<drag>` positioned-content component (§9) |

**`text-box`** — a positioned, fully editable text box:

```typst
#c("text-box", box: "100|200|300|120", text: "Hello")
```

`box` is the familiar `x|y|w|h|rotate` design-px rect (the rect-control
format); optional props: `text`, `color`, `bg`, `fontSize`,
`radius` (empty/absent = theme defaults). In authoring mode the box shows the
rect drag handles, and the panel exposes `box`/`text`/`color`/`bg`/`fontSize`/
`radius` as controls; edits write back to the `#c("text-box", …)` call in the
`.typ` (the tag is in the plugin descriptor, §20.9) — or to the tag in an
HTML deck. The parameterized path is the constructor:
`#sp-init(plugins: (text-box(theme: "dark"),))` bakes options into the client
entry.
The edit-control descriptor rides on the component's `__spEdit` (the
framework-side counterpart of a runtime SFC's `<sp-edit>` block), and the
component is tracked for the rect overlays like any custom component.

Two chunklets ship with it — **TextBox** (`html` kind: writes the tag into
the slide HTML, for HTML decks) and **TextBox (typst)** (`typst` kind: writes
the `#c(…)` call into the `.typ` slide body) — both drag-placed with
`x,y,w,h` params.

**`drag`** — a positioned content region at a `box` rect; the replacement for
the legacy `#drag(...)`/`sp-drag` stack (§9):

```typst
#c("drag", box: "100|200|300|250|0")[
  Any content
]
```

One `rect` control (`box`): the overlay gestures and the panel write the same
argument back to the `#c("drag", …)` call (or the `box` attribute in an HTML
deck). The `#drag(box: …)[…]` alias is shorthand for the same call (§9). No
chunklets ship with it — define your own with `x,y,w,h` params
(§14). Decks that replace the default pack with an explicit `plugins:` list
(the escape hatch) pull the component plugins they need from the public API:
`import { dragPlugin, textBoxPlugin } from 'slides-purryst'`.

## 21. Architecture

### 21.1 Project structure

```
bin/
  cli.mjs              # CLI entry: HTTP server, live reload, --copy groups
lib/
  edit-handler.mjs     # Shared /__sp_edit handler (chunklets, set-prop)
  typst-source-edit.mjs # Dependency-free Typst scanner + call/arg rewrite helpers
  copy-menu.mjs        # Dependency-free checkbox list behind the --copy selector
src/
  index.ts              # Public API exports
  core.ts               # createSlidesPurryst(), builtin components, boot sequence
  types.ts              # All TypeScript interfaces
  sp-api.ts             # Reactive spApi singleton
  plugin.ts             # Plugin registry
  animCommands.ts       # Built-in anim commands + action type handlers
  components/
    SpPresentation.vue   # Root component — viewport, nav, transitions
    SpSlide.vue          # Per-slide wrapper, provides animInstances set
    SpStepManager.vue    # Per-slide step orchestrator (watch + register + synchronize)
    SpAnim.vue           # Spec-based animation engine
    SpStep.vue           # Runtime <sp-step> (compile-time equivalent in useSteps.ts)
    SpAlternatives.vue   # Cycle through children by step
    SpInclude.vue        # External HTML inclusion
    SpEditPanel.vue      # Descriptor properties panel (edit mode, §9.1)
    SpSvg.vue            # SVG-specific inclusion
    SpImg.vue            # Image with caching
    SpStyle.vue          # Scoped style injection
    SpToc.vue            # Table of contents
    SpSlideSource.vue    # Raw source display
    SpPresenterView.vue  # Presenter mode layout
    SpDevPane.vue        # Developer tools
    SpOverview.vue       # Slide grid overview
    SpGoPrompt.vue       # Go-to slide dialog
    SpPrintView.vue      # ?print=slides / ?print=steps layout
    SpBib.vue            # <sp-bib> wrapper — step-aware bibliography block
  refinements/
    bibFilter.ts         # `bib` slide refinement (step-aware bibliography)
  composables/
    useSteps.ts          # processSlideHtml(), useSteps() composable
    useSlides.ts         # Slide parsing from DOM
    useScale.ts          # Viewport scaling
    usePresenter.ts      # Presenter mode communication via BroadcastChannel
    useNavigation.ts     # Keyboard + touch + hash navigation
    useStorage.ts        # localStorage config persistence
    useSlideTree.ts      # Heading extraction for TOC
    useSlideRefine.ts    # Slide refinement driver (runtime passes)
    resolveIncludes.ts   # <sp-include> resolution with stack tracking
    resources.ts        # Text + binary resource cache
    useChunklets.ts      # Chunklet parsing + placement
    useEditControls.ts   # Descriptor selection + panel commit/rebind (§9.1)
  keymap/
    useKeymap.ts         # Keymap manager
    defaults.ts          # createDefaultKeymap()
    bind.ts              # bind() wrapper
    types.ts             # KeyContext etc.
  style/
    anim.css             # Animation/step CSS classes
    themes.css           # Theme + variant registry
    transitions.css      # Slide transition classes
  transformers/
    svg.ts               # SVG transformers (viewBox, xlink, IDs, style→attribute)
```

### 21.2 The boot pipeline

When `createSlidesPurryst()` boots:

0. Read the `#sp-init` behavior channel — run its `js`, inject its `css` into
   `<head>`. Read the `script.sp-config` fragments, deep-merged (later wins), into
   the page-author init-param layer
   (`createSlidesPurryst` options win over them; they win over `data-*`; defaults
   come last). Apply `theme` (`theme-*` class on `<html>`) if set.
1. Read the `script.sp-content` fragments — concatenated in document order.
2. `resolveTopIncludes()` — recursively resolve `<sp-include>` tags in raw HTML.
3. `extractRawSlideSources()` — save unmodified per-slide HTML for source display.
4. `fixVoidElementsHtml()` — expand self-closed pivot elements (`<sp-anim/>` →
   `<sp-anim></sp-anim>`), quote-aware, driven by the registered-component set.
5. `annotateEditableWithIndex()` — add `:editable-index` to `<sp-slide>` and
   every registered custom-component tag.
6. `parseElementToSlides()` — parse DOM into `SlideData[]`.
7. On each rendered slide (current + preloaded neighbours), run
   `processSlideHtml()` lazily: process aliases, `sp-step`, `sp-steps`,
   `sp-jump`, `sp-anim`, alternatives, apply DOM transforms, compute the step
   count.
8. Mount `SpPresentation` with props (slides, transitions, components).
9. Run `#sp-init`'s `js-mounted` (`window.__sp__` is live).

### 21.3 Key architecture

**Step reactivity** — `SpPresentation` provides `stepIndex` (a `Ref<number>`)
via `provide('stepIndex')`. All step-reactive components inject it.

**Orchestration** — `SpSlide` provides a `Set<AnimHandle>`. Each `SpAnim`
registers a handle (exposing `syncToStep` and `refresh`) on mount and
unregisters on unmount. `SpStepManager` watches `stepIndex` (and content
version), then coordinates one batch: it applies its own step visibility,
calls every anim's `syncToStep(step, fast)`, and — when `fast` — walks
`container.getAnimations({ subtree: true })` and finishes each animation that
isn't infinite and isn't marked `.sp-anim-protect`. Fast mode (stepping
backward, multi-step jumps, initial render) also skips the `setTimeout` delays
of anim spec actions.

**Scaling** — the `.sp-viewport` is scaled via CSS `transform: scale(...)` to
fit the browser window based on the design width/height ratio
(`--sp-design-width` / `--sp-design-height`).

**Transitions** — three slides are preloaded stacked at the same spot (prev at
final step, current, next at step 0); the flanking ones are hidden by opacity
alone and inert (`pointer-events: none`). On slide change the transition class
(e.g. `fade`) triggers CSS transitions on every slot: the outgoing slide
animates out to its flank state while the incoming one animates in from the
mirrored state — a crossfade, not a hard cut. Direction is tracked as
`sp-dir-forward` / `sp-dir-backward` (backward runs 3× faster), and
`.sp-scale-wrap` carries a slide-colored backing (`--sp-bg`) so mid-transition
frames never expose the black page behind.

### 21.4 Conventions

- Components are single-file Vue 3 `<script setup lang="ts">`.
- State shared across components uses provide/inject (not a global store).
- `spApi` is the one reactive singleton — used sparsely for truly global state.
- Anim commands and action types are registered via the plugin registry, not
  hardcoded.
- Step processing is compile-time (in `processSlideHtml`), not runtime — all
  `data-*` attributes are set before mounting.

## 22. Development & releasing

```bash
pnpm install           # Install deps
pnpm dev               # sp-dev serving example/demo-slidespurr.html (port 3334)
pnpm dev:typst         # sp-dev serving example/demo-slidespurryst.typ (port 3334)
pnpm dev:bundle        # zero-dep CLI server serving example/demo-purrbundle.html
pnpm build             # Build dist/ (library + bundle)
```

The CLI (`bin/cli.mjs`) is a zero-dependency static server. `lib/typst-dev.mjs`
is the Typst preprocessor (turns `.typ` → `#sp-content` markup), and
`lib/edit-handler.mjs` handles the shared `/__sp_edit` endpoint.

**Releasing**: tags include `dist/` for zero-setup consumption via
`pnpm add github:twitwi/slides-purryst#latest`. The `latest` tag is a moving
reference; version tags are immutable.

```bash
bash scripts/release.sh v0.1.0                # normal release, moves latest
bash scripts/release.sh --no-latest v0.1.0    # backport fix to existing tag
bash scripts/release.sh --only-latest         # update latest from main (no version tag)
```

The script builds `dist/`, commits it along with the version tag, pushes (both
tag and latest), then resets main to its pre-release state.
