// Pivot style normalization (see DECISIONS.md "styles").
//
// One author-facing `<style>` (or the deprecated `<sp-style>` alias) is routed by
// scope:
//   - inside an `<sp-slide>` (scope auto) → scoped to that slide. We normalize it
//     to the managed `<sp-style>` marker so the `SpStyle` component scopes it via
//     `@scope (.sp-slide-N)` at render time (a native `<style>` in a slide would
//     leak globally).
//   - outside a slide, or `scope="global"` → a global style (returned to the
//     caller for the `sp-global` layer).
//   - `scope="slide"` or any other value → an error (treated as auto).
//
// `@layer` (declared in `style.css`) gives scoped > global > framework priority;
// `@scope` matches without adding specificity.

/**
 * Walk all `<style>` / `<sp-style>` in `root` (document order), normalize them in
 * place (extract globals, convert in-slide `<style>` to `<sp-style>`), and return
 * the global CSS strings to inject into the `sp-global` layer.
 */
export function processContentStyles(root: Element): string[] {
  const globals: string[] = []
  for (const el of Array.from(root.querySelectorAll('style, sp-style'))) {
    const scope = (el.getAttribute('scope') ?? '').trim()
    if (scope && scope !== 'auto' && scope !== 'global') {
      console.warn(
        `style: unknown scope "${scope}". Use scope="global", or put the <style> ` +
        `inside an <sp-slide> to scope it (there is no scope="slide").`,
      )
    }
    const css = (el.getAttribute('css') ?? el.textContent ?? '').trim()
    const insideSlide = !!el.closest('sp-slide')
    if (scope === 'global' || !insideSlide) {
      // global: collect and remove so it is not also rendered as a native style
      if (css) globals.push(css)
      el.remove()
    } else {
      // scoped: ensure it is the managed <sp-style> marker the component renders
      if (el.tagName.toLowerCase() === 'style') {
        const sp = document.createElement('sp-style')
        for (const a of Array.from(el.attributes)) {
          if (a.name === 'scope' || a.name === 'is-global') continue
          sp.setAttribute(a.name, a.value)
        }
        if (!sp.hasAttribute('css')) sp.textContent = el.textContent ?? ''
        el.replaceWith(sp)
      }
      // already an <sp-style>: leave it; SpStyle scopes it
    }
  }
  return globals
}
