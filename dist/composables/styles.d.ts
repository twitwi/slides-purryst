/**
 * Walk all `<style>` / `<sp-style>` in `root` (document order), normalize them in
 * place (extract globals, convert in-slide `<style>` to `<sp-style>`), and return
 * the global CSS strings to inject into the `sp-global` layer.
 */
export declare function processContentStyles(root: Element): string[];
