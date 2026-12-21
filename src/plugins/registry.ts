import type { SlidesPlugin } from '../types'
import { bibCompactor, bibFiltering } from './bibPlugins'
import { dragPlugin } from './dragPlugin'
import { mathTokenClass } from './mathPlugins'
import { textBoxPlugin } from './textBoxPlugin'

// Name → factory map for the client halves of plugins, keyed by the same
// names the typst-side descriptors use (`typst/slides-purryst/plugins/`).
// `core.ts` resolves the carrier (`<script class="sp-plugins">`) against
// this map: `#default` expands to the full default pack, other names to
// their factory (options included), unknown names warn + skip. Keep in sync
// with the typst descriptors (names + client entries).
export const pluginFactories: Record<string, (options?: Record<string, unknown>) => SlidesPlugin> = {
  'bib-filtering': bibFiltering,
  'bib-compactor': bibCompactor,
  'drag': dragPlugin,
  'math-token-class': mathTokenClass,
  'text-box': textBoxPlugin,
}