// The `text-box` plugin — typst side.
//
// The descriptor registers the `text-box` component tag with the `component()`
// gate (plugins/registry.typ) and contributes the `text-box` client entry
// when the plugin is active; its client half is in the default bundle
// (src/plugins/textBoxPlugin.ts).
//
// The constructor is the parameterized path: a descriptor whose client entry
// carries options, e.g. `#sp-init(plugins: (text-box(theme: "dark"),))`.

#let text-box-plugin = (
  name: "text-box",
  tags: ("text-box",),
  client: ("text-box",),
)

#let text-box(theme: "light") = (
  name: "text-box",
  tags: ("text-box",),
  client: ((name: "text-box", options: (theme: theme)),),
)