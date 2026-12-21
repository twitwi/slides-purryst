# The SlidesPurryst Pipeline (end-to-end)

How source content (HTML or Typst) becomes an interactive presentation. The
pipeline splits into a **server-side compile stage** (Typst only) and a
**browser-side boot + per-slide processing stage** (both paths), with a shared
"edit-back" layer.

```
.typ ──► preprocess (source annot, chunklets) ──► typst compile --format html
        ──► formatHtml (indent/protect) ──► injectCetzClasses ──► mathSvgAlign ──► wrapPage
        ──► serve .html (watchers → SSE)
                                                      ▲
browser: sp-content text ──► resolveTopIncludes ──► fix void/editable/emoji
        ──► DOM parse ──► parseElementToSlides + before/after + chunklets
        ──► preloads ──► plugins ──► mount SpPresentation
        ──► per-slide processSlideHtml (steps/anim → data-sp-*) ──► SpSlide Vue compile
        ──► SpStepManager runtime ──► navigation/presenter
live edit: /__sp_edit ──► edit-handler (html or typst) ──► write file ──► recompile ──► SSE ──► updateSlides
```

---

## Stage 1 — Server-side: source → HTML page

Two server flavors share the same core: `bin/cli.mjs` (zero-dep static server,
bundle-based) and `bin/sp-dev.mjs` (Vite, module mode). Both rely on
`lib/typst-dev.mjs` for `.typ` handling. **This stage only exists for the Typst
path** — pure-HTML files are served as-is.

### 1a. Typst preprocessing — `lib/preprocess-typst.mjs`

Runs on the `.typ` source text **before** compilation. Output is written to a
sandboxed `,,sp-preprocess/<hash>/` dir with symlinks so imports
(`slides-purryst/lib.typ`) and sibling assets resolve.

| Step | Purpose |
|---|---|
| `removeComments` | Strip `//` and `/* */` comments **preserving character positions** (all downstream line numbers stay accurate) |
| `literalMask` | Mark string / raw-string / fenced-raw-block spans (exhibited code) so neither injection nor `ord` counting treats a `#fn(` inside a literal as a call site — the mask is shared with the server's `findCallTokens` via `callSiteRegex`, keeping anchor numbering and fallbacks consistent |
| `sourceFunctionsFromComments` | Scan `//source-functions: fn1 fn2` marker comments (raw text, before comment stripping; a trailing `// ...` is a comment; multiple lines union) — extra source-annotation function names |
| `findCalls` + inject | Insert `#source("file", line, offset:, fn:, ord:)` before every `#slide(` / `#drag(` (component alias) / `#c(` / `#c1(` / `#component(` call, plus auto-detected `sp-edit:` functions and configured ones — component call sites are anchored individually, so each component element's `data-sp-edit-site` names its own call |
| `findSRCMarkers` | Replace literal `#SRC` markers with the same `#source(...)` call |
| `findChunklets` | Locate `#chunklet(...)[...]` bodies verbatim (string/bracket-aware; a body whose opening call sits inside a literal is not a real body); inject `src: "escaped-body"` param; calls inside captured bodies are **counted** (they consume an `ord` slot so numbering stays aligned with `findCallTokens`) but never **injected** — the body text goes into `src:` verbatim; append `#chunklet-defs()` if missing |
| plugin defs append | Append `#plugin-defs()` (unconditional on the bare path) — it resolves the deck's `#sp-init(plugins:)` list (or the default tuple) and emits the `<script class="sp-plugins">` carrier the client resolves at boot (unified plugins, AUTHORING §20.9) |

The injected `#source(...)` calls set `sp-source-state`
(`typst/slides-purryst/source.typ`), which `slide()` reads to emit
`data-source-file` / `data-source-line` attributes and `component()` reads to
stamp `data-sp-edit-site` — the anchor for all edit-back. Because component
call sites are anchored individually, the "nearest preceding injection" a
component sees is always its own call's.

### 1b. Typst compiler — `lib/typst-dev.mjs`

Before compiling, the library link is reconciled (`reconcileLibLink`). Typst resolves
`slides-purryst/lib.typ` **relative to the `.typ` file**, so the link is checked at the
server root and in the `.typ`'s own folder, and the sandbox gets its own copy of it.
Updating the package installs the library at a new path (a versioned
`node_modules/.pnpm/slides-purryst@…/…`), and moving a project does the same to every
link inside it, so the link from an earlier run dangles — and `existsSync` reports a
dangling link as *absent*, which is why the old "link it if it is not there" check hit
`EEXIST` on the link itself and left it broken in silence. Hence the check looks at the
link (lstat): dangling → re-pointed and reported; pointing at another existing copy →
kept and reported (`--force` re-points it); a real folder → a local copy of the library,
never touched.

`typst compile/watch --format html --features html` on the preprocessed file.
Produces the **raw Typst HTML export**: native elements become real tags
(`- ` → `<ul><li>`, `= ` → `<h*>` with level+1, `+ ` →
`<ol style="list-style:decimal;">`), framework functions emit custom tags via
`html.elem` (`<sp-slide>`, `<sp-steps>`, component tags, …). Watch mode recompiles
on `.typ` changes; a `watch` loop on the tmp output detects each write.

### 1c. Post-processing (`cook`)

1. **`formatHtml`** (`lib/format-html.mjs`, mirrored in `,,dev.mjs`) — the
   reformatter: protects `<pre>` blocks, `<svg>…</svg>` subtrees (cetz/lilaq
   drawings, and the math frames of `#sp-math` — whose `<text>` whitespace is
   significant and whose glyphs must not be spread over indented lines) and
   `<span class="cb-line">` code lines verbatim (whitespace-significant
   placeholders), then splits on `<`, indents
   by depth — block tags indent, inline tags
   (`span/code/em/strong/a/abbr/sub/sup/mark/del/ins/small`) and void tags
   don't, blank line before each `<sp-slide>`. Placeholders restored at the end
   (SVG first: a protected subtree may still hold a `<pre>`/`cb-line`
   placeholder).
2. **`injectCetzClasses`** (`lib/inject-cetz-classes.mjs`) — cetz marker
   system: SVG `<path>` sentinels whose `fill` encodes class ids are removed,
   classes injected into the real paths; the class-map script is dropped.
3. **`mathSvgAlign`** (`lib/math-svg.mjs`) — baseline/width compensation for the
   `#sp-math` SVG math: typst embeds a fully transparent italic marker glyph in
   every inline equation (the SVG export carries no baseline info); this step
   reads its `<use>` transform, injects the exact `vertical-align` on the
   `.sp-math-inline` wrapper, crops the viewBox/width back to the unmarked
   geometry and strips the marker (and its now-unreferenced `<symbol>`). Formulas
   without a marker (hand-written markup, display math) are untouched.
4. **Packaging** — either `wrapPage()` (sp-dev: wraps into `html/head/body` +
   `<script type="text/html" id="sp-content">` + `#sp-presentation` div +
   chunklets script + bundle script) or the page is emitted natively by
   `typst/slides-purryst/main.typ` (CLI path).

### 1d. Serving + live reload

File watchers broadcast via SSE (`lib/sse.mjs`, shared through
`globalThis.__sp_sse_state__` between vite.config.ts and sp-dev; endpoint
`/__sp_events`). Events: `update` (filename) and `typst-error` (errors shown in
browser).

---

## Stage 2 — Browser boot — `src/core.ts` `createSlidesPurryst()`

1. Read `#sp-content` text content.
2. **`resolveTopIncludes`** (`src/composables/resolveIncludes.ts`) —
   recursively fetch + inline `<sp-include src>` (cached via
   `resources.ts`), depth-first, only top-level includes. Wraps each
   `<sp-slide>` with invisible `data-source-file-push/pop` spans so any DOM
   element can be mapped back to its source file
   (`getSourceFileFromDOMLocation`).
3. **`extractRawSlideSources`** — save unmodified per-`<sp-slide>` HTML
   (string scan, for slide-source display).
4. **Text-level fixes**:
   - `fixVoidElementsHtml` — `<sp-anim/>` → `<sp-anim></sp-anim>` (closes void
     custom tags so innerHTML parsing doesn't swallow them)
   - `annotateEditableWithIndex` — adds `:editable-index="N"` to
      `<sp-slide>` and every registered custom-component tag, in order (edit-back key)
   - `wrapEmojisInSvg` — emoji → inline SVG spans
5. `contentRoot.innerHTML = fixedHtml` → **DOM parse**.
6. **`parseElementToSlides`** (`src/composables/useSlides.ts`) —
   `querySelectorAll('sp-slide')`, re-serialize each slide's children to an
   HTML string (custom serializer handling void tags / `sp-notes` /
   `template`), read attrs (`transition`, `notes`, `no-toc`,
   `data-source-file/line`, `:editable-index`, `num`, `steps`) → `SlideData[]`.
7. `parseRawInto` — extract `<sp-before>` / `<sp-after>` → global header/footer.
8. Chunklets — read `#sp-chunklets` script text →
   `parseChunkletsFromText`, merged with the plugin-provided defs already in
   `spApi.chunkletDefs` (plugin defs first, so page/authored defs win
   duplicates) → `spApi.chunkletDefs`.
9. Extract root-level `<sp-style>` / `<style>` → inject into `<head>`.
10. **Preload pass** — `preloadInclude` (text) / `preloadBinary` (blob) for
    all `sp-include`, `sp-img`, `img[src]` (awaited before mount).
11. **Plugin registry** — the `sp-plugins` carrier (read by
    `getPluginEntries`) is authoritative: `#default` → the client default
    pack, names → `src/plugins/registry.ts` factories (options included),
    unknown → warn + skip, dedupe by name; no carrier at all (an HTML deck) →
    the default pack; an explicit object-form `plugins:` config replaces
    everything. Sort by `order`, `activate()` each (anim commands, keymaps,
    DOM transforms, styles, chunklets, components).
12. Mount `SpPresentation` (slides, raw sources, config, components).

---

## Stage 3 — Per-slide compile-time processing — `src/composables/useSteps.ts`

`processSlideHtml(html)` runs per slide **inside the browser**, once per slide
render (cached via `maybeProcessed` in `SpPresentation`):

1. Parse slide HTML into a detached div.
2. `processAliases` — `<sp-pause>` → `<sp-jump at="+1">`, `<sp-meanwhile>` →
   `<sp-jump at="0">`.
3. `processAlsoModifier` — `<sp-step also>` inherits `from` from the preceding
   `<sp-step>`.
4. `processSpStepElements` — `<sp-step from/to/until/only/hide/animation>` →
   `data-sp-step-from/to/hide/animation` attrs on children (`until` → `to-1`,
   `only` → `from==to`), then unwrapped.
5. **`processJumpsAndAnims`** — walks DOM in order with a virtual step counter:
   - `sp-jump` → relative/absolute step change (element removed)
   - `sp-anim` → resolve relative `at`, `countAnimSpecParts` (via registered
     anim commands) extends the step count; `no-jump` variants
   - `sp-alternatives` → step accounting + wrapper kept
   - `sp-steps` attr / `<sp-steps>` → assign `data-sp-step` to children (`at`,
     `every`, `animation`, `no-jump`; `<sp-steps>` becomes a
     `.sp-steps-no-tag` display:contents div)
   - any element after a jump with `visStep > 0` gets
     `data-sp-step="visStep"` — outermost only: a stepped element (greedy or
     explicit) owns its subtree, so nested elements ride the ancestor's fade
     instead of transitioning their own opacity on top of it (which would
     render them at opacity² mid-transition — the "squared opacity" artifact).
     Special elements deeper in the subtree are still walked (step counting);
     their own explicit tags are never removed by the gate.
   - returns the total step count
6. `applyPluginTransforms` — registered DOM transforms.

The processed HTML is then compiled into a runtime Vue component by
`SpSlide.vue` (template = `<div class="sp-slide-N">processed-html +
<sp-step-manager/></div>`, with all builtin `sp-*` components registered).

**Runtime**: `SpStepManager` watches `stepIndex` (provided by
`SpPresentation`), applies `.sp-anim-shown/hidden` classes, and coordinates all
`SpAnim` handles in fast-mode batches (initial render / backward steps /
multi-step jumps). `SpAnim` / `SpStep` / `SpAlternatives` read the `data-sp-*`
attrs.

---

## Stage 4 — Runtime & live reload loop

- **SSE client** (`src/core.ts`) — on `update`: refetch the page,
  hash-compare the *non-content* part → full reload if changed; otherwise
  `resolveTopIncludes` → **`updateSlides(resolvedHtml)`**
  (`SpPresentation.vue`) which re-runs Stage 2 steps 3–6 (raw sources, fixes,
  re-parse, `setSlides`) and re-processes the current slide — slides update in
  place. On the full-reload path the current overview-open state
  (`spApi.overview`, mirrored from `SpPresentation`) is stashed in
  `sessionStorage` (`sp-live-overview`) and restored on boot, so overlays
  survive reloads triggered by live updates. On `typst-error`: error overlay.
- **Presenter mode** — `usePresenter` BroadcastChannel sync.
- **Edit-back** — control commits / component rect gestures / chunklet placement
  POST to `/__sp_edit` → `lib/edit-handler.mjs`: HTML mode locates by
  `:editable-index` (rewrites that attribute — e.g. a component's `box`), Typst
  mode locates by the source anchor (rewrite a named argument in the `.typ` call
  — see below), chunklet mode finds the `#slide(...)[` body-end in source and
  inserts a re-indented snippet — then the Typst watch recompiles → SSE →
  in-browser update.

### 4a. `sp-edit` — generic Typst named-argument write-back

The Typst declaration layer lives in `typst/slides-purryst/edit.typ`:
`sp-edit(args, spec)` fills each control's `value` from the component's own
named arguments and returns `(sp-edit: (controls: ...))`. `component()` (used by `div`/`c`) consumes
the declaration, never emits it as an attribute, and instead emits two JSON
attributes: `data-sp-edit-site` (`{ file, offset, fn, ord }`) and
`data-sp-edit` (`{ controls: [...] }`), escaped like `init.typ` does for `</`.

Anchors come from the preprocessor: `#source(file, line, offset:, fn:, ord:)`
is injected before annotated calls. `offset` is the exact char offset of the
`#fn` token in the original file (`removeComments` is length-preserving), with
`(fn, ord)` as a fallback. Annotated: `#slide`, the `#drag` alias, every
component call form (`#c`, `#c1`, `#component`), calls carrying `sp-edit:` in their args, and
calls of functions whose definition carries `sp-edit:` (auto-detected);
`//source-functions: fn1 fn2` marker comments can add names for indirect cases
(a trailing `// ...` is a comment; multiple marker lines union). Imported
`.typ` files scan their own markers (`preprocessTypstImported`). String / raw
literals are masked out (`literalMask`), and the counted token set is shared
with the server (`callSiteRegex` + `findCallTokens`), so `(fn, ord)` fallbacks
never diverge from the injected numbering.

The browser reads both attributes in `src/composables/useEditControls.ts`,
keys the selection by `siteId()` (so it survives `updateSlides` remounts via
`reselectAfterUpdate`), and POSTs one `{ action: "set-prop", file, site, key,
kind, value, old }` per change. `lib/edit-handler.mjs` delegates to
`applyPropertyEdit()`: `locateCall()` (`lib/typst-source-edit.mjs`) verifies the
offset/fn/ord anchor. When the located call is a component-call form, the write
goes straight into it (`applyComponentPropEdit()` — direct named arg, nested
`attrs:` dict entry, or an inserted arg), verified against the site's tag: a
located call whose first string literal names a *different* tag is a stale
anchor → 409, never a write into the wrong component. Anything else
(the `#drag` alias — its `box:` argument is an ordinary named arg — and
`sp-edit` functions) takes the generic path: `findNamedArg()` /
`setNamedArg()` replace or insert just that value. A component-tag site located
on `#slide`/`#no-source-slide` is refused (409) — the slide is an enclosing
anchor, never a write target. `serializeControlValue()` picks the Typst literal
by JS value type, and `writeSourceAtomic()` (in place, same inode — a rename
would stop the typst watcher's inode watch) keeps the watcher from seeing a
partial file. Scalars compare `old` first (409 on mismatch → clipboard
fallback); `rect` is last-write-wins for gesture bursts.

Rect controls are optimistic end-to-end: a gesture patches the mounted
component in place, and `src/composables/componentEditOptimistic.ts` keeps the
committed value across rebuilds — pending overrides are rewritten into the
template *before* parse (`reconcileComponentTemplate`, at the head of
`updateSlides`) and topped up after mount (`reconcileComponentProps`, at its
tail), so a stale payload can never regress a write and no remount renders a
flicker. A node the layer patched is never treated as confirmation of its own
entry. `src/composables/saveChip.ts` reports the write round trip; the chip
settles on the SSE update.

---

## Key files per stage

| Stage | Files |
|---|---|
| Preprocess | `lib/preprocess-typst.mjs`, `lib/typst-source-edit.mjs`, `typst/slides-purryst/source.typ` |
| Compile | `lib/typst-dev.mjs` (cook, wrapPage, extractBody) |
| Post-process | `lib/format-html.mjs`, `,,dev.mjs`, `lib/inject-cetz-classes.mjs`, `lib/math-svg.mjs` |
| Serve / reload | `bin/cli.mjs`, `bin/sp-dev.mjs`, `lib/sse.mjs`, `vite.config.ts` |
| Browser boot | `src/core.ts`, `src/composables/resolveIncludes.ts`, `resources.ts`, `useSlides.ts`, `useChunklets.ts`, `plugin.ts` |
| Per-slide | `src/composables/useSteps.ts`, `src/components/SpSlide.vue`, `SpStepManager.vue`, `SpAnim.vue`, `SpStep.vue`, `SpAlternatives.vue` |
| Runtime | `src/components/SpPresentation.vue`, `useNavigation.ts`, `usePresenter.ts`, `SpEditPanel.vue`, `useEditControls.ts`, `saveChip.ts` |
| Edit-back | `lib/edit-handler.mjs`, `lib/typst-source-edit.mjs`, `typst/slides-purryst/edit.typ` |
