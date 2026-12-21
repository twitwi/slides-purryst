
## NEXT1

- [ ] review demo that has too many draggable tests that ended committed?
- [ ] check theme size (top level seem too big compared to bullets and second level bullets somewhat are too small
- [ ] better sp-anim-shown tagging to avoid squared opacity triggers
- [ ] if animactiontype not found, should feedback
- [ ] check integrated: anims + typst etc from bagging
- [ ] check integrated: bib could maybe inject hidden inputs? + labels + :has(> :hover) to have mouse hover focusing like :target + bib interfers with inserting chunks?
- #anim("-#focus, #formula", at: "0") creates a js error (why? and why not resurfaced?)
- on reload of the same without at, Uncaught SyntaxError: missing variable name, got string literal _S http://127.0.0.1:9999/slides-purryst.bundle.js:62 xS http://127.0.0.1:9999/slides-purryst.bundle.js:62 <anonymous> http://127.0.0.1:9999/index.html#8/1:667


- [ ] why is live typst update slow? -> seems that it is the full content reload on the client side
- [ ] Track useless recomputes (loopy + process html only once + overview+liveupate=memhog)
- [ ] ^ could pass some exclude list to startTypstDev, for non-main typst process, because if 10 main, 10 start, each recompiles the 9 others on change while they cannot inter-include (I guess)
- [ ] check why draggable pop up bibliography errors (and  hog memory?)

- [ ] authoring mode clicking overview might show the slides at its last step,
- [ ] slide transitions recheck? currently ugly blinky
- [ ] check bibliography clicking etc
- [ ] do not show edit panel if only a rbox in the editable
- [ ] single click selection for rbox in edit mode
- [ ] also pure vue component based edit too, so it can be applied totally live (and components reused outside typst)... need proper components loading
- [ ] consider dropping shiki as the typst version does its own highlight... which is not that good for last minute edition
- [ ] on mouse hover of the slide super mario hills (capsules), show a preview? or the title at least?

- [ ] allow pasting an image (jpg, png, svg, etc), if server, it proposes to add it too the deck directory, and to include it via sp-img, maybe in a drag

## NEXT2

- [ ] print panel should link to the with-clicks version and back
- [ ] code in dark mode etc, should invert? problem with dark java?
- [ ] drag edit, have a "force to remain on one (or N) line" that during edit will scale the font size to ensure it fits (not live at "runtime", just at edit time)
- [ ] drag edit, allow ctrl, shift etc modifiers to snap etc (use inkscape convention)

- [ ] chunklet have a simple "spacer" chunklet / editable that can be used to tune a left margin or vertically too (typically to offset some math equation with adding "    ")
- [ ] chunklet allow insert at click location (in the "dom", might be tricky to go back to typst source... but maybe ok for main stuff like which top level)
- [ ] see slidev studio and some components like slidev/vue bubble (see discord)

- [ ] revamp init script object section data-...
- [ ] if sp-init found, maybe the include can automatically createSlidesPurryst()  (guard it still, allow setting a thing to disable).... or can the typst generate the proper call to createSlidesPurryst
- probably need to allow an open conf (authors... presenter... etc), probably ok as pure typst if to json handles all
- probably distinguish config (really pure deck config like size etc) from metadata? e.g. presenter (mode) vs presenter (who presents)
- [ ] drag should accept typical "sel", so that we can tag it (in addition to the default tagging already done)



- [ ] review authoring
- [ ] have a sidecar/sidekick view plugin, some small window or embedded view (choice) in which we can persist information (typically notations, overview, whatever, that are not totally mandatory but nice to have in case of screen space)



- [ ] on typst error, if modify causing some reload, then no error shown even if some persists

- [ ] refactor folders: distinguish components (to be used by slide authors) from internal components
- [ ] emoji combinator

- [ ] typst option to add #slide-bib to all slides (it is hidden if empty anyway)


- [ ] might get some perf issues if all svg elements get class sp-anim-shown etc (have a way to not recurse?)
- [ ] emoji fix should tag as emoji
- [ ] toc shows empty in overview at first?
- [ ] to document: the fact that #svg can take a string or a typst path() (needed for non-html output)
- [ ] perf: should parse html only once per slide, and for the overview, do render, capture as png (possible ?), do it slide by slide so we never have all slides rendered at once (need png cache busting if theme changes)

## while rationalizing

- [ ] can typst chunklets be generated without preprocess? same for cache? same for config? do we need to remove comments, do we risk loosing new lines like that?
- [ ] due to duplication, the emoji are (probably) not replaced in an included file


## todo rationalize parsing etc

- [ ] rationalize processing steps (typst preprocess, typst, html reformat, sp-content parsing, slide html parsing, more?)
- [ ] check the use of wrapPage because this might be duplicate? one might want to have a custom main.typ like and keep its stuff...
- [ ] sp-step and the more generic produced data-sp-step-from etc can be restrictive. If DOM tag kept, consider more generic alt like data-sp-visible-at="2,3,4,5,8,9" ... or a list of list ="[[3, 6], [8,10]]"
- [ ] typst should allow providing an activate and a list of plugins
- [ ] (typst) add a "raw" that will dump html string as cache, and sp-include it

## todo v2 (2.0.0) consolidate internals, potential breakage

- [ ] (demo(s)) check overflow (TOC mainly?)
- [ ] same when adding a file (it is not seen...), typically the bib

## TODO v3 (3.0.0) (polish and plugins?)

- [ ] make a simple quarto export that uses the bundle version (no typst ?), with a simple clean theme, maybe inspired by some of the existing ones, maybe typst even https://github.com/christopherkenny/projector
- [ ] anim: actually allow a very generic stuff like @foreach(sel, (e) => {...})) but might need an undo or clean (or init?) inspired by https://github.com/fradav/quarto-revealjs-animate
- [ ] typst autosplit (as an option) follow maybe reveal etc https://github.com/gvwilson/mrsp/blob/main/burnout/slides.qmd (I would split at h1, h2, h3 (which is typst html ==)
- [ ] (overview) put the slide number on the side/outside of the slide, or maybe ensure visible
- [ ] (chunklets) show "no chunklet" instead of nothing when bar is shown
- [ ] (typst) can we have a typst-based preview in tinymist etc... at least view all slides allow clicking etc (when?)
- [ ] (typst) codeblock improve demo, wrap each line (show rule) to animate... actually suggest a @child(ul, 1) etc in anim
- [ ] (typst) do we really need a specific codeblock or is raw sufficient in the end?
- [ ] (typst) maybe a cetz/gribouille example
- [ ] (typst) separator to break slides (to avoid ] #slide[ but don't get too far, we're not redoing a markdown either)
- [ ] (chunklets) for $x,$y do not allow drag, just click
- [ ] (chunklets) allow ${x} to avoid patterns like calc($x * 1px)
- [ ] (chunklets) allow some shortcut to easily loop/add several ones
- [ ] (chunklets) allow chunklet groups/folders, so a plugin can contribute a "flags" group with many flags, with proper ux
- [ ] consider #svg (and sp-svg) to behave by default exactly like #img, at least in a #drag
- [ ] (export) allow links (e.g. TOC) in pdfs
- [ ] (export) allow e.g. $sp.slideIndex in slides to actually take the right value when fixing the step (pass/inject a wrapper?) 
- [ ] consider propagating the global theme / classes (param of create?) to all sp-slides that don't have "no-gt" (attribute instead of class?)
- [ ] footer should probably be in all slides, maybe <sp-inside (like before and after), simpler for styling, and for export too
- [ ] can we class-tag in lilaq somewhat?
- [ ] anim some @child with negative for disappear @child(-ul, 1), handle empty in range @child(ul,1,) @child(ul,,3) and also negative indexing etc (and maybe step?), maybe with a python syntax then @child(ul, 1:-1)... maybe start at 0 for this one? think...
- [ ] 'g' when typing a number, show the corresponding slide as preview + also search for the number in the slide title
- [ ] sp-dev .typ should allow specifying the generated path (or maybe default to ,,sp-generated/${inputpathhash}/) -> done but need to try 2 entry points
- [ ] @rewind or @pause(,rewind) (if not present) + show demo like "@pause(,rewind)|@play|@pause"
- [ ] html-export looses attributes on sp-slides (transitions)
- [ ] add a cli command to "slides-purryst update" (to update if latest or if the tag moved) and "upgrade" to suggest a list of versions (with change log (from the github README.md) and allow to select one to upgrade to, incl. latest)
- [ ] better ignore in vue config, because currently, unless using the dev files demo- or index.html.... the full refresh is triggered... should we ignore all as we watch explicitly the location of interest? or keep src etc?
- [ ] add a png/jpg include to test and illustrate cache
- [ ] overview scroll current slide into view, and highlight even more
- [ ] esc should quit devpane
- [ ] add slugs/tags to slides (one tag can have multiple slugs) so we can link between slides in a semantic manner, allow jumping to next occurrence of a tag, or previous etc (e.g. can allow a custom end-of-section tag)
- [ ] why are subparts etc shown as 0 Bytes in the dev tools?
- [ ] should cache also be in a script text and not in a template? probably
- [ ] add a toc in the overview somewhat
- [ ] plugin should be able to contribute to a shared state (like source in demo) or a shared saved (localstorage) state, check that the is properly reactive intially (pb with source in sp-after, has undefined value for transform at first template render, should not need a "set timer")
- [ ] (typst) chunklets and cache actually as typst, not a preprocess?
- [ ] video add a seek action


## TODO v3 (3.0.0) (better presenter and authoring features)

- [ ] (presenter) laser pointer / cursor replication
- [ ] easy nice way to add a background images? with extensions that can parse slides dataset (data-)?
- [ ] unocss integration?
- [ ] have a way to specify a cascade of delays, simplify .da1 ^ 1s .da2 ^ 2s .da3 etc or even a delay children or something.
- [ ] notes with click markers like slidev, maybe not the same syntax, maybe closer to sp-pause
- [ ] insert images from some sites? or generators (sana?)? no, rather have an easy import from clipboard/url
- [ ] (live) have a mode where each text change (character) is sent as a text update to the client, so it can just replace the content... or maybe there is a notion of current slide (visible) and updates to this slide only are sent, with a very fast round trip update
- [ ] chunklet/draggable demo: add some font-size varying things, like https://stackoverflow.com/questions/16056591/font-scaling-based-on-size-of-container could also have post-hoc controllable params in chunklets, maybe not too "componenty" so using data-param-size.1.100="..." (controlled by a slider or something) and used in the chuncklet style="font-size: calc(var(--param-size) * 1vw)" ... reimplementing components here? maybe directly work with components, orthogonal to chunklets: if a component has a v-conf="{size: [1, 100]}" then it gets a slider to control its value :size="42"... need to resurface up to typst also
- [ ] have a configurable default, i.e. all <sp-drag> inherit a v-conf={x,y,w,h} etc
- [ ] csl discuss + doc plugin https://editor.citationstyles.org/visualEditor/


## TODO typst syntax

- [ ] ponder wether hacking a more compact than #anim('......') would be of any use (probably not)
- [ ] same for #slide[...] #slide[...] vs ... SOMESEP --- or maybe ... #slide ...

## TODO math-as-svg (phase 2, after the #sp-math opt-in)

- [ ] post-process step in cook (`lib/math-svg.mjs`): hoist/dedupe the per-frame `<defs><symbol>` glyph outlines into a single hidden sprite (ids are content hashes, so they are already document-global) — math-heavy decks pay ~KB per formula, and live reload refetches the whole page
- [ ] same step: drop typst's inline `display:block` on the svg, add `role="img"` (+ an optional author-provided label for a11y)
- [x] measured inline baseline — done, single frame (no second pass): typst appends a fully transparent *italic* marker to inline equations (italic = same font metrics, so the box stays neutral; juxtaposed with no spaces, so no inter-atom gap), and `lib/math-svg.mjs` reads its `<use>` transform to inject the exact `vertical-align` and crop the viewBox/width back. `--sp-math-inline-align` is now only the fallback. Residual: marker detection keys on the alpha-0 fill (last match wins); worth a guard if a deck ever fills its own math transparently.
- [ ] `class:foo` token addressing inside SVG math, via the cetz sentinel + `inject-cetz-classes` pattern (fill-encoded class ids) — today the SVG path loses `math-token-class`
- [ ] size/perf check on a real math-heavy deck (`tmp--slides3`), incl. the print/export path
- [ ] maybe a `#sp-init(config: (math: "svg"))` that auto-injects the show rule at preprocess time (like `source-functions`); deliberately typst-side only for now

## TODO plugins (phase 2, after the unified plugin system)

- [x] third-party / deck-local plugins — the `#include` + `register-plugin` convention (AUTHORING §20.9): the plugin file self-registers a descriptor (`name`/`tags`/`client`) and the deck includes it before its slides (Typst has no dynamic `#import`, so include *is* the convention). Descriptor objects inside `#sp-init(plugins:)` self-register at the config point, so their tags reach the gate before slide bodies.
- [x] per-builtin opt-out — the carrier list is authoritative: omit `#default`, or list explicit names, to drop defaults; the object-form `plugins:` config still replaces everything.
- [x] plugin options — client entries carry `(name:, options:)`; a descriptor constructor (e.g. `text-box(theme:)`) bakes them in and the client factory receives them; resolve dedupes by name with options merging later-wins.
- [ ] reconcile the two manual name lists (`typst/slides-purryst/plugins/<name>.typ` descriptors and `src/plugins/registry.ts`) — a build-time check that a default plugin's tag + client entry appear in its descriptor and its factory in the client map.
- [x] multi-instance anchor precision — done via a per-tag instance ordinal instead of call-anchoring (which would shift anchor semantics for declared components): `component()` maintains a list-state of tags seen so far and stamps `inst` (the tag's occurrence count) into `data-sp-edit-site`; `findComponentCallInRegion` takes the ordinal and picks the `inst`-th call in the region (first-in-region fallback for stale anchors). NB the typst half: the bump must be a pure function-form `state.update` (`update(l => l + (name,))`) that never reads the state — the `get()`-then-`update(closure-using-the-read)` pattern makes each update take one extra layout iteration to propagate and typst gives up after 5 attempts, silently freezing the counter past the fourth update (bit me: the demo's `sp-drag` counter stuck at 4). Verified end-to-end (CDP-driven chromium against the dev server): two `text-box` instances in one slide each write to their own call.
- [x] panel edits erased mid-typing: the server round-trip (commit → recompile → SSE `update` → remount → `rebindSelection`) replaces `editSelection.controls` with freshly-read values, snapping any uncommitted input back to the source value. Fixed with per-field drafts (`src/composables/editDrafts.ts`): every keystroke is recorded, the input renders the draft, and the draft is dropped once the control catches up (committed value back from source) or the target changes (identity = file/fn/ord/tag/inst — deliberately *not* offset/line, which shift on every save). Verified end-to-end: commit "abc", keep typing, remount lands, input survives; draft also survives an unrelated external edit's remount.
- [x] fast box moves corrupting the source: two back-to-back drags could stamp the rect prop onto the enclosing `#slide(...)`/`#drag(...)` (unknown-arg compile error). Two causes, both fixed: (1) a rect gesture that outlives a dev-server remount commits against a stale host whose component instance is unmounted — `componentTagOf` then fails and `siteOfElement` falls back to the root's plain tag (`"div"`), so the component call was never found and the write fell through; the edit layer now captures the tag while the host is mounted (`ComponentEditLayer` → `CompRectOverlay` prop) and the server refuses (409) rather than falling through for any site that carries `inst` (a component instance — legacy `#drag`/`sp-edit` sites stay ordinal-free and keep their fall-through). (2) a *stolen anchor*: the anchor state is the nearest preceding `#source(...)` injection and nothing clears it, so a component following a `#drag` in a slide inherits the drag's anchor — writes now route by the per-tag `inst` ordinal **globally** (`findComponentCallByInst`) first, which identifies the element even with a stolen/stale anchor, then by region. Verified: CDP-driven drag gestures (single + two back-to-back across a remount) land each box on its own call; corrupted-tag/stale-inst writes 409 without touching the source; legacy `#drag` rbox writes unaffected.
- [x] exact anchors for component calls + retire `inst` (implemented 2026-12-21): the preprocessor anchors component call sites themselves — add `c` (plus `c1`/`component`) to the scanned function set behind a literal-aware guard (fenced raw blocks, `#"…"` raw strings, escaped `"` strings) — so every component element carries its own exact offset anchor (`fn: "c"`) instead of sharing the enclosing slide's (or a preceding `#drag`'s — the *stolen anchor* problem; `data-source-file`/`-line` on such elements are wrong too). Write-back collapses onto the `locateCall` + `setNamedArg` path `#drag` already uses: server fast path = located call is a component-call form → verify first arg == `site.tag` → `applyComponentPropEdit` directly; the corruption guard becomes "component-tag site + located `slide`/`no-source-slide` → 409" (keyed on call identity, not `inst`). `inst` retires fully (no backward-compat window): the `comp-inst-state` counter + function-form bump, `source-site(inst:)`, `findComponentCallByInst`/`findComponentCallInRegion`, `EditSite.inst`, the 409-inst rule. Chunklets are a non-concern: definition bodies never render (`chunklet()` returns `[]`; the body text is captured verbatim into the carrier) and inserted snippets are spliced into the slide source by `insert-chunk` → ordinary call sites. Library audit: no call site emits multiple component instances (only `drag.typ`'s 1:1 delegation). Prerequisites: the literal guard (also fixes the latent `#slide`/`#drag`-in-string exposure — the scanner has no raw-block/string awareness today) and ord consistency (share the mask between preprocessor counting and `findCallTokens`, whose unguarded `#c` count diverges from `usedUpTo` on decks with body-internal calls, breaking the `fn`+`ord` fallback). HTML verbosity unchanged (the injection renders to nothing; the stamping gate is untouched; stamped anchor JSON is size-neutral). No authoring changes. Optional later sugar (orthogonal): per-tag functions (`#text-box(…)`) via the static list or `//source-functions:` markers extended to follow `#include` (third-party plugins could contribute names) — ergonomics + self-describing `fn:` only, not robustness. (`#SRC` remains not viable: file+line only, which `locateCall` cannot resolve; manual markers break the zero-declaration editable-UX.) Implemented + verified: `literalMask` + the shared `callSiteRegex` now back both the preprocessor's injection/counting and the server's `findCallTokens` (body-internal calls are counted but not injected, keeping `ord` aligned); server routing = component-call fast path with tag verification + the slide corruption guard; both finders and every `inst` mechanism deleted (typst counter, `source-site(inst:)`, `EditSite.inst`, draft identity field). Matrix 28/28 (exact-offset writes land on their own calls; tag-mismatch and slide-anchor-with-component-tag → 409 with nothing written; stale offset → `(fn, ord)` fallback lands correctly; absent-key insert, `#c1` and nested-`attrs` forms, legacy `#drag` rbox all preserved; final source compiles; no `inst` in any anchor). Guard proven on fence/string exhibits (no injection, exhibit text intact, chunklet `src` clean). CDP e2e: two back-to-back drags across a remount land at exactly the dispatched positions on their own calls; panel clean-click → type → commit lands on the right call and the input survives the remount. Demo anchors are per-instance `fn:"c"` (js-counter/message-box no longer inherit the slide anchor — stolen-anchor era over); build green.
- [ ] the `main.typ` wrapper path (`slides-purryst-presentation`) currently fails to compile on this typst build — `#html.elem("sp-before")[]` inside the raw-text `sp-content` `<script>` trips "HTML raw text element cannot have non-text children" (pre-existing, unrelated to plugins; the bare/demo path does not use `main.typ`). The `#plugin-defs()` hook is wired there and will light up once that is fixed.
- [ ] `registerComponent` tracking wrapper (`trackPluginComponent`) covers plugin components; the `components:` option path in `createSlidesPurryst` registers via `app.component` directly and is *not* wrapped — audit whether those need mounted-instance tracking too (rect overlays / panel).

## TOREVIEW

- [ ] export from CLI? still using the ?print route
- [ ] export: pnx decktape
-             rm -rf ~/.cache/puppeteer/
-             pnx puppeteer browsers install chrome
-             pnx decktape http://localhost:3334/example/demo-slidespurryst.html ,,test.pdf

- [ ] wrapping the sp-alternatives at="0" cycle in a div actually changes semantics!!!
- [ ] should sp-step hide animation="scale"
- [ ] cache custom components source too so we can create a self-contained bundle, see ,,discuss-custom-sfc-standalone.md but add the fact that vue says it is embedded so no more bundle size argument? https://www.npmjs.com/package/@vue/compiler-sfc
- [ ] Runtime template caching: cache `defineComponent` results keyed by template string (not full SFC). Measure perf gains before implementing. Useful for non-export dev workflow when navigating back to slides.
- [ ] ^ NB: there are two use of the bundle, one for exported pres, and then can use a compiled component, and another where we just drop the bundle and a simple html file and then we may need to load SFC
- [ ] <sp-pause/> might need (e.g. following) content to be put in a span, not pure text node. This is a limitation of css, but could we detect it (in devmode?) and notify the user?
- [ ] generate a palette of 20 creative themes, named gen1-01 to gen1-20 (for an ambiguous gen meaning generated / genai / generic / generation1), most of which should have a primary and secondary color that is configurable
- [ ] investigate if we can have a rewrite of steps/anim that is compile-free, more precisely, can we e.g. imagine a vue component that creates/uses sp-steps sp-anim etc (currently most of the work is at compile time), and a kind of step manager (at the slide level?) that monitors the dom to actually define steps (and count etc)
- [ ] 4. getSourceFileFromDOMLocation processes pushes from ALL descendants of siblings (LOW, pre-existing)
src/composables/resolveIncludes.ts:101 — s.querySelectorAll(ofInterest).forEach(process) inside the sibling loop finds [data-source-file-push] across the entire subtree of each preceding sibling, including pushes from later slides (same file, harmless duplicates). Pre-existing issue, not introduced by these changes.


## TODO

- [ ] (anim) can we avoid double parsing (for counting steps and for actually running the anim) of the spec? Can we make right away the list(s)
- [ ] (anim) sp-steps should probably have an option to recurse n levels
- [ ] add a generic way of having query params to set (on initial load) some config options (like proMode, dark/light, theme name, etc)
- [ ] sp-steps with no wrapper, also as a directive (in addition)
- [ ] (anim) can sp-steps be converted to @children (if wrapper...) (or even sp-pauses if not but then beware of e.g. a span in ul... so might still benefit from the data-sp-step approach) as a preprocessing like sp-pause? and could it rather be a directive?
- [ ] (perf) do Map based caching of processHtml() (careful, might want a global state... or not in purr... handle it in purryst if any advanced thing... but maybe e.g. a js bibliography would need to be global and not per slide...)
- [ ] (anim) is at=2 intuitive or offset by one? (at=0 intuitively means play right away, at=2 should mean after 2 steps)
- [ ] (anim) along path, viewbox etc
- [ ] (edit) allow adding a drag, setting its background (e.g. a whiteout-ing box) and setting its id (for sp-anim purpose), need to do it html and typst (vite updater) -> maybe it is a custom component that allow this interactivity on itself, need to export/factor edit/replace functionality
- [ ] (edit) allow pasting image, by default added as a drag?
- [ ] (edit) allow changing image path?
- [ ] (edit) can we have a button to "view source" in vs code or something (using some vscode standard extension or api?)
- [ ] (edit) allow chunklets to use a prompt:path in params that can then be used for $path, prompts may be filled from clipboard? to allow an image chunklet, that could be made draggable by default because insert at the end is not so useful.


- [ ] consider a sp-script to avoid closing </script> in the "template"... but do we want script...? when do they get run etc? maybe rather need a very generic anim that accepts code directly?
- [ ] consider unocss stuff, can it be with a small footprint?
- [ ] overview could insert separators when breaking a section (go from h3 to h2, have .sp-overview-leave-h3) to allow css styling (break flow of overview)
- [ ] consider history management (think about when to push), typically must be able to do back when clicking a internal link (like in a toc), but not sure for every slide step though
- [ ] rationalize/think the data-stuff put on sp-presentation, the options passed to create... and potentially some generic data-meta="{ ... }" on sp-presentation, maybe merge some...
- [x] (typst) integrate show raw.line into the typst theme — codeblock uses `it.lines` in a `show raw` rule, emitting `span.cb-line` children (whole-text highlight, no JS)
- [ ] (typst) show rule to map block onto a div, with explicit attributes (of block) transformed in style in div
- [ ] (typst) drag will not work with multifile input or even loop probably, or function that creates a drag, etc
- [ ] (js) drag will also not work if including a file (already done most of the work but need to add a test and sp-include support)
- [ ] explore if we can rationalize that escaping stuff:     <h3>Explicit <code>&amp;lt;sp-step from="..."></code></h3>
- [ ] consider gsap or an alternative (anime.js?) for svg animations or text animations or transitions
- [ ] (typst) (hard) img/svg find a way in typst to make the paths clickable (to go to source) and at the same time properly relative (so need to pass a path... but loose source line etc)
- [ ] extensible slide transitions, handling also the case of non-css animations, typically consider a registry of name->animationhandler, that defines the behavior/attrs of Transition
- [ ] (slidev discord) blackout should not depend on dark/light mode -> currently black, but allow a white version (maybe a small button in the corner, so it allows to draw when on a whiteboard)
- [ ] (slidev discord) allow use of v-motion
- [ ] (slidev discord) allow to play directly the first @anim (at=0?)

## Feature ideas

- [ ] inline svg, allow rewrap in svg, with automatic re-boxing, maybe <sp-rebox :pad="[10]"><sp-include .... or have a <sp-svg that has options (and reuses <sp-include)
- [ ] bibliography handling

## Design

- should bibliography exist in no-typst?


