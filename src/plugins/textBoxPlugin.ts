import type { SlidesPlugin } from '../types'
import type { EditControlSpec } from '../composables/customComponents'
import TextBox from './components/TextBox.vue'

// Client half of the `text-box` plugin — a positioned, panel-editable text
// box (`<text-box>` / `#c("text-box", …)`).
//
// Typst side: the descriptor in `typst/slides-purryst/plugins/text-box.typ`
// lists the tag, which makes `component()` stamp `data-sp-edit-site` on
// `#c("text-box", …)` calls — the live edit server then writes prop changes
// straight back into the `.typ`: the preprocessor anchors every `#c` call
// site, so the element's anchor names its own call and the server verifies
// the site's tag against the located call's first argument (the same routing
// `#sp-components`-declared tags use).
//
// In the default pack (src/plugins/plugins.ts) and seeded into the typst
// registry as a built-in, so no deck declaration is needed; a deck lists
// `text-box` in `#sp-init(plugins:)` only to drop the rest of the defaults
// (or to pass options via the `text-box(theme:)` constructor).

// Edit-control descriptor: merged into every instance (the framework
// counterpart of a runtime SFC's `<sp-edit>` block), read by
// `registerDefaultEditControls` via `__spEdit`.
const textBoxEdit: EditControlSpec = {
  box: { kind: 'rect', label: 'box' },
  text: { kind: 'string', label: 'text' },
  color: { kind: 'color', label: 'text color' },
  bg: { kind: 'color', label: 'background' },
  fontSize: { kind: 'range', min: 10, max: 120, step: 1, label: 'font size (px)' },
  radius: { kind: 'range', min: 0, max: 80, step: 1, label: 'corner radius (px)' },
}

;(TextBox as Record<string, unknown>).__spEdit = textBoxEdit

export function textBoxPlugin(): SlidesPlugin {
  return {
    name: 'text-box',
    activate(api) {
      api.registerComponent('text-box', TextBox)

      // Chunklets: params `x,y,w,h` ⇒ drag placement (`chunkPlacementMode`).
      // The two kinds mirror the two deck types: `html` writes the tag into
      // the slide HTML (HTML decks); `typst` writes `#c(…)` markup into the
      // `.typ` slide body (typst decks). Names must differ — chunklet defs
      // merge by name (later wins).
      api.addChunklet({
        name: 'TextBox',
        kind: 'html',
        params: ['x', 'y', 'w', 'h'],
        html: '<text-box box="$x|$y|$w|$h|0" text="Text box"></text-box>',
      })
      api.addChunklet({
        name: 'TextBox (typst)',
        kind: 'typst',
        params: ['x', 'y', 'w', 'h'],
        html: '#c("text-box", box: "$x|$y|$w|$h|0", text: "Text box")',
      })
    },
  }
}
