export declare function readPayload(el: Element): string;
export declare function deepMerge<T extends Record<string, any>>(a: T, b: Partial<T>): T;
/** All authored content fragments' markup, in document order. */
export declare function getContentFragments(root?: Document): string[];
/** The full authored slide markup: all content fragments concatenated. */
export declare function getContentHtml(root?: Document): string;
/** All chunklet-definition fragments' raw text, in document order. */
export declare function getChunkletFragments(root?: Document): string[];
/** One resolved plugin entry from the typst carrier (`<script type="text/html"
 *  class="sp-plugins">`, emitted by `#plugin-defs()`): a string (a registered
 *  name, the `#default` pack, or a pass-through name) or a `(name:, options:)`
 *  object (an instantiation with parameters). */
export interface PluginEntry {
    name: string;
    options?: Record<string, unknown>;
}
/** All plugin entries from the `sp-plugins` carriers, in document order.
 *  String entries normalize to `{ name }`; invalid payloads/entries are
 *  skipped with a warning. `core.ts` resolves them: `#default` → the client
 *  default pack, names → `src/plugins/registry.ts` factories. */
export declare function getPluginEntries(root?: Document): PluginEntry[];
/** All config fragments, parsed as JSON objects, in document order (invalid or
 *  non-object payloads are skipped with a warning). */
export declare function getConfigObjects(root?: Document): Record<string, unknown>[];
/** All config fragments deep-merged (later wins). */
export declare function getConfig(root?: Document): Record<string, unknown>;
/** The init behavior channel (`<script type="text/html" id="sp-init">`). */
export declare function getInitEl(root?: Document): HTMLElement | null;
/** All authored content fragments' inner text, from a raw HTML string. */
export declare function extractContentHtml(html: string): string[];
