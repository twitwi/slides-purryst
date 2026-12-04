#let style(css, scope: "auto") = context {
  // There is no `scope: "slide"`: a `<style>` inside an `<sp-slide>` is scoped to
  // that slide automatically. `scope: "global"` forces a global style.
  assert(
    scope == "auto" or scope == "global",
    message: "style: scope must be \"auto\" or \"global\" (a <style> in an <sp-slide> is scoped automatically — there is no \"slide\")",
  )
  if target() == "html" {
    let attrs = (css: css)
    if scope == "global" {
      attrs.insert("scope", "global")
    }
    html.elem("style", attrs: attrs)
  } else {
    text(css)
  }
}
