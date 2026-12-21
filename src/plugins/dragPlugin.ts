import type { SlidesPlugin } from '../types'
import type { EditControlSpec } from '../composables/customComponents'
import DragBox from './components/DragBox.vue'

// Client half of the `drag` plugin — a positioned, overlay-draggable content
// region (`<drag>` / `#c("drag", …)`). Replaces the legacy `#drag(...)` /
// `sp-drag` stack, whose write-back machinery is retired with it.
//
// Typst side: the descriptor in `typst/slides-purryst/plugins/drag.typ`
// lists the tag, which makes `component()` stamp `data-sp-edit-site` on
// `#c("drag", …)` calls — the live edit server then writes prop changes
// straight back into the `.typ`: the preprocessor anchors every `#c` call
// site, so the element's anchor names its own call and the server verifies
// the site's tag against the located call's first argument (the same routing
// `#sp-components`-declared tags use).
//
// In the default pack (src/plugins/plugins.ts) and seeded into the typst
// registry as a built-in, so no deck declaration is needed.

// Edit-control descriptor: merged into every instance — the `rect` control is
// what mounts the framework's move/resize/rotate overlay on the `box` region.
const dragEdit: EditControlSpec = {
  box: { kind: 'rect', label: 'box' },
}

;(DragBox as Record<string, unknown>).__spEdit = dragEdit

export function dragPlugin(): SlidesPlugin {
  return {
    name: 'drag',
    activate(api) {
      api.registerComponent('drag', DragBox)
    },
  }
}