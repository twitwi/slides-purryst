// The `drag` plugin — typst side.
//
// The descriptor registers the `drag` component tag with the `component()`
// gate (plugins/registry.typ) and contributes the `drag` client entry when
// the plugin is active; its client half is in the default bundle
// (src/plugins/dragPlugin.ts).
//
// Usage: `#c("drag", box: "x|y|w|h|rotate")[content]` — a positioned content
// region the authoring overlay moves/resizes/rotates; writes land back on the
// `box:` argument of the `#c("drag", …)` call. This replaces the legacy
// `#drag(...)` function / `sp-drag` element.

#let drag-plugin = (
  name: "drag",
  tags: ("drag",),
  client: ("drag",),
)