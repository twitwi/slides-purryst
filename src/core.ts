import { createApp, ref, nextTick } from 'vue'
import type { Component } from 'vue'
import SpPresentation from './components/SpPresentation.vue'
import { spApi, exportInitOptions, runtimeStyleEls } from './sp-api'
import SpAlternatives from './components/SpAlternatives.vue'
import SpAnim from './components/SpAnim.vue'

import SpInclude from './components/SpInclude.vue'
import SpSvg from './components/SpSvg.vue'
import SpStep from './components/SpStep.vue'
import SpStyle from './components/SpStyle.vue'
import SpToc from './components/SpToc.vue'
import SpImg from './components/SpImg.vue'
import SpSlideSource from './components/SpSlideSource.vue'
import SpBib from './components/SpBib.vue'
import type { SPSlidesOptions, SlideData, SlidesPlugin, SpInitPayload } from './types'
import { registry } from './plugin'
import { parseElementToSlides, parseRawInto, extractRawSlideSources } from './composables/useSlides'
import { preloadResource, preloadBinaryResource, setResourceIgnore, invalidateResourceByFilename, invalidateTextResources, getResource, getBinaryResource } from './composables/resources'
import { fixVoidElementsHtml, annotateEditableWithIndex, wrapEmojisInSvg, setSelfClosableTags } from './composables/useSteps'
import { saveSettled } from './composables/saveChip'
import { whenRectGestureIdle } from './composables/rectGesture'

import { resolveTopIncludes } from './composables/resolveIncludes'
import { parseChunkletsFromText, mergeChunkletDefs } from './composables/useChunklets'
import { processContentStyles } from './composables/styles'
import { readComponentDeclarators, loadCustomComponents, setCurrentEditableTags, associateComponentTag } from './composables/customComponents'
import {
  readPayload, getContentHtml, getChunkletFragments, getPluginEntries, getConfig, getInitEl, deepMerge,
  extractContentHtml,
} from './composables/payload'
import { exportStandalone } from './export'
import './style.css'
import { addGlobalErrorMessage, clearGlobalErrorMessages } from './composables/globalErrorMessages'
import { createPluginPack } from './plugins/plugins'
import { pluginFactories } from './plugins/registry'

const builtins: Record<string, Component> = {
  'sp-alternatives': SpAlternatives,
  'sp-anim': SpAnim,

  'sp-img': SpImg,
  'sp-include': SpInclude,
  'sp-svg': SpSvg,
  'sp-step': SpStep,
  'sp-style': SpStyle,
  'sp-toc': SpToc,
  'sp-slide-source': SpSlideSource,
  'sp-bib': SpBib,
}

function resolveEl(el?: string | HTMLElement): HTMLElement | null {
  return typeof el === 'string'
    ? document.querySelector<HTMLElement>(el)
    : (el ?? null)
}

// Parse the `#sp-init` behavior-channel payload (`js`, `js-mounted`, and `css`
// until styles become first-class fragments). Tolerates both `js-mounted` (kebab,
// what typst emits) and `jsMounted` (camel, hand-written JSON). Deck `config` no
// longer lives here — it is read from `script.sp-config` fragments (`getConfig`).
function parseInitPayload(text: string): SpInitPayload {
  const t = text.trim()
  if (!t) return {}
  try {
    const data = JSON.parse(t)
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      return {
        css: data.css,
        js: data.js,
        jsMounted: data['js-mounted'] ?? data.jsMounted,
      } as SpInitPayload
    }
  } catch {
    console.warn('sp-init: could not parse payload', text.slice(0, 80))
  }
  return {}
}

// Run raw init JS. A fresh `<script>` element executes synchronously on
// append and works under `file://` (no fetch involved).
function runInitScript(code: string | undefined) {
  if (!code || !code.trim()) return
  const s = document.createElement('script')
  s.textContent = code
  ;(document.head ?? document.documentElement).appendChild(s)
  s.remove()
}

function injectInitCss(css: string | undefined) {
  if (!css || !css.trim()) return
  const s = document.createElement('style')
  s.textContent = `@layer sp-global { ${css} }`
  document.head.appendChild(s)
  runtimeStyleEls.add(s)
}

// Swap the active `.theme-*` class on `<html>`. Themes are pure class names
// (see src/style/themes.css); colors/vars stay in CSS.
function applyThemeClass(name: string) {
  const el = document.documentElement
  Array.from(el.classList)
    .filter(c => c.startsWith('theme-'))
    .forEach(c => el.classList.remove(c))
  el.classList.add('theme-' + name.replace(/[^a-zA-Z0-9_-]/g, ''))
}
function applyThemeVariants(classes: string[]) {
  const el = document.documentElement
  classes.forEach((c) => c.startsWith('!') ? el.classList.remove(c.substring(1)) : el.classList.add(c))
}

// Apply the `css-vars` config: a flat `{ name: value }` bag of custom properties
// set inline on `<html>`. A leading `--` is used verbatim, anything else is
// namespaced with `--sp-` (an existing `sp-` prefix is not doubled). Inline on
// `:root` beats the framework defaults and the `.is-*` theme variants without
// `!important`, while CSS keeps control through a direct declaration on a
// descendant (e.g. `.sp-slide { --sp-scale: .5 }`, which wins over the inherited
// value) or an `!important` rule. `null` removes the property (fall back to the
// framework default), `undefined` is ignored.
function applyCssVars(vars: unknown) {
  if (!vars || typeof vars !== 'object') return
  const style = document.documentElement.style
  for (const [raw, value] of Object.entries(vars as Record<string, unknown>)) {
    if (value === undefined) continue
    const name = raw.startsWith('--') ? raw : `--${raw.startsWith('sp-') ? '' : 'sp-'}${raw}`
    if (value === null) style.removeProperty(name)
    else style.setProperty(name, String(value))
  }
}

// Read the "page author" layer of init params off `#sp-presentation`:
// individual `data-*` scalars, then a `data-sp-init` JSON blob (wins).
function readPresentationParams(): Record<string, unknown> {
  const root = document.getElementById('sp-presentation')
  if (!root) return {}
  const attrs: Record<string, unknown> = {}
  const num = (name: string) => {
    const v = root.getAttribute(name)
    return v ? parseInt(v, 10) : undefined
  }
  const dw = num('data-design-width')
  const dh = num('data-design-height')
  if (dw !== undefined && dh !== undefined) {
    attrs.designWidth = dw
    attrs.designHeight = dh
  }
  const author = root.getAttribute('data-author')
  if (author !== null) attrs.author = author
  const seed = num('data-seed')
  if (seed !== undefined) attrs.seed = seed
  const theme = root.getAttribute('data-theme')
  if (theme !== null && theme) attrs.theme = theme
  const transition = root.getAttribute('data-transition')
  if (transition !== null && transition) attrs.transition = transition
  const transitionDuration = num('data-transition-duration')
  if (transitionDuration !== undefined) attrs.transitionDuration = transitionDuration
  const presenter = root.getAttribute('data-presenter')
  if (presenter !== null) attrs.presenter = presenter === '' || presenter === 'true' || presenter === '1'
  const json = root.getAttribute('data-sp-init')
  if (json) {
    try {
      const obj = JSON.parse(json)
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) Object.assign(attrs, obj)
    } catch {
      console.warn('sp-init: could not parse data-sp-init attribute on #sp-presentation')
    }
  }
  return attrs
}

export async function createSlidesPurryst(options: SPSlidesOptions = {}) {
  // Behavior channel (`#sp-init`): run `js` first (may set up globals/hooks),
  // inject `css` before anything renders. (Deck `config` no longer rides here —
  // it comes from the `script.sp-config` fragments below.)
  const initEl = getInitEl()
  const init = initEl ? parseInitPayload(readPayload(initEl)) : {}
  runInitScript(init.js)
  injectInitCss(init.css)

  // Page-author layer: `data-*` on `#sp-presentation`, then the deep-merged
  // `sp-config` fragments (later wins). `createSlidesPurryst({...})` wins last.
  const pageParams = deepMerge(readPresentationParams(), getConfig())
  const resolved = { ...pageParams, ...options }
  const { el, transition, transitionDuration, designWidth, designHeight, author, components, seed, cacheIgnore, plugins, activate, theme, variants, presenter } = resolved
  let slides = resolved.slides

  // Register user components as self-closable before any content is normalized
  // (the pivot baseline set is always included — see `setSelfClosableTags`).
  // Includes tags declared by `data-sp-components` carriers so `<my-chart/>`
  // normalizes correctly, even though those components are compiled later.
  const declaredTags = readComponentDeclarators().map(d => d.tag)
  setSelfClosableTags([...new Set([...Object.keys(components ?? {}), ...declaredTags])])

  if (theme) applyThemeClass(String(theme))
  if (variants) applyThemeVariants(typeof variants === 'string' ? variants.split(' ') : variants)

  // Honor a `title` in the resolved config (from `#sp-init` config, a
  // `data-sp-init` blob, or `createSlidesPurryst({...})`) by setting the
  // document title — removes the old `js:` hack
  // (`document.querySelector('head>title').innerText = ...`).
  // A `tab-title` (or `tabTitle`) takes priority over `title`: it is the
  // short label shown in the browser tab, while `title` is the full deck title.
  const tabTitle = resolved['tab-title'] || resolved.tabTitle || resolved.title
  if (tabTitle) document.title = String(tabTitle)

  // Deck-wide CSS custom properties (`css-vars` config, see applyCssVars).
  applyCssVars(resolved['css-vars'] ?? resolved.cssVars)

  // Plugin sources: an explicit object-form `plugins` config replaces
  // everything (escape hatch). Otherwise the typst carrier (`<script
  // class="sp-plugins">`, resolved by `#plugin-defs()`) is authoritative:
  // `#default` → the client default pack, names → factories (options reach
  // the factory), unknown → warn + skip, deduped by name. No carrier at all
  // (an HTML deck — typst never ran) → the default pack.
  const carrier = getPluginEntries()
  let allPlugins: SlidesPlugin[]
  if (plugins) {
    allPlugins = [...plugins]
  } else if (carrier.length > 0) {
    allPlugins = []
    const seen = new Set<string>()
    for (const entry of carrier) {
      if (seen.has(entry.name)) continue
      seen.add(entry.name)
      if (entry.name === '#default') {
        for (const p of createPluginPack('default')) {
          if (seen.has(p.name)) continue
          seen.add(p.name)
          allPlugins.push(p)
        }
        continue
      }
      const factory = pluginFactories[entry.name]
      if (!factory) {
        console.warn(`sp-plugins: unknown plugin "${entry.name}", skipping`)
        continue
      }
      allPlugins.push(factory(entry.options))
    }
  } else {
    allPlugins = createPluginPack('default')
  }
  if (activate) {
    let activateFn = activate as any
    if (typeof activate === 'string') {
      activateFn = new Function('api', activate)
    }
    allPlugins.unshift({ name: '__user__', order: 100, activate: activateFn })
  }
  const sorted = allPlugins.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  for (const plugin of sorted) {
    await registry.register(plugin)
  }
  // TODO lifecycle: probably add a initPlugin (or onConfigParsed, cleaner than doing it in activate()) call + later onWillCreateApp?

  // The deck's editable elements are `sp-slide` plus every registered
  // custom component tag (declared SFCs + plugin-authored). This drives the
  // global editable-index annotation (and the server/live locators that share
  // the same tag set), so default-editable custom components get a stable
  // `:editable-index` and the HTML set-prop writer can find them.
  const editableTags = [...new Set([...declaredTags, ...Object.keys(registry._customComponents)])]
  setCurrentEditableTags(editableTags)

  const raw = {} as Record<'before'|'after',string>

  let contentRoot: Element | null = null
  const rawSlideSources: string[] = []
  let globalCss: string[] = []
  const rawHtml = getContentHtml()
  if (rawHtml.trim()) {
    const resolvedHtml = await resolveTopIncludes(rawHtml)
    rawSlideSources.push(...extractRawSlideSources(resolvedHtml))
    const fixedHtml = wrapEmojisInSvg(annotateEditableWithIndex(fixVoidElementsHtml(resolvedHtml), editableTags))
    contentRoot = document.createElement('div')
    contentRoot.innerHTML = fixedHtml
    // Normalize styles before slides/before/after are serialized: extract global
    // styles (into the sp-global layer) and convert in-slide `<style>` to the
    // managed `<sp-style>` marker (scoped via @scope at render time).
    globalCss = processContentStyles(contentRoot)
  }

  if (!slides) {
    if (contentRoot) {
      slides = parseElementToSlides(contentRoot)
      if (transition) {
        slides.forEach(sl => {
          if (sl.transition === '') {
            sl.transition = transition
          }
        })
      }
    }
  }

  if (contentRoot) {
    parseRawInto(contentRoot, raw)
  }

  const pageChunkletDefs = getChunkletFragments().flatMap(t => parseChunkletsFromText(t))
  // Plugin-provided defs (pushed into `spApi.chunkletDefs` during plugin
  // registration above) come first, so page/authored defs win duplicates
  // (mergeChunkletDefs: later wins + warn). Without carrying the existing
  // defs over, a deck with its own chunklets would silently drop every
  // plugin chunklet.
  spApi.chunkletDefs = mergeChunkletDefs([...spApi.chunkletDefs, ...pageChunkletDefs])

  // Seed resource entries (`<script type="text/html" data-sp-resource="...">`,
  // emitted by the typst `#resource-defs()` post-processing and by hand-authored
  // HTML) into the resource cache so that `<sp-include src="...">` resolves
  // without a network fetch, in all modes (dev, export, file://).
  // `data-sp-resource-kind` routes text entries to the text cache and binary
  // (data: URL) entries to the binary cache.
  document.querySelectorAll('script[data-sp-resource]').forEach(t => {
    const src = t.getAttribute('data-sp-resource')
    const payload = readPayload(t).trim()
    if (!src || !payload) return
    const kind = t.getAttribute('data-sp-resource-kind') ?? 'text'
    if (kind === 'binary') getBinaryResource(src).value = payload
    else getResource(src).value = payload
  })

  let globalStyleEls: HTMLStyleElement[] = []
  function removeGlobalStyles() {
    globalStyleEls.forEach(s => s.remove())
    globalStyleEls = []
  }
  // Inject global styles into the `sp-global` layer (above framework `sp-base`,
  // below slide-scoped `sp-slide`). Replaces any previously injected globals.
  function applyGlobalStyles(cssList: string[]) {
    removeGlobalStyles()
    for (const css of cssList) {
      if (!css) continue
      const s = document.createElement('style')
      s.textContent = `@layer sp-global { ${css} }`
      document.head.appendChild(s)
      globalStyleEls.push(s)
      runtimeStyleEls.add(s)
    }
  }

  if (cacheIgnore) setResourceIgnore(cacheIgnore)

  if (contentRoot) {
    applyGlobalStyles(globalCss)
    const preloadPromises: Promise<void>[] = []
    contentRoot.querySelectorAll('sp-include').forEach(el => {
      const src = el.getAttribute('src')
      if (src) preloadPromises.push(preloadResource(src))
    })
    const imgSrcs = new Set<string>()
    contentRoot.querySelectorAll<HTMLImageElement>('img[src]').forEach(el => {
      const src = el.getAttribute('src')
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) imgSrcs.add(src)
    })
    contentRoot.querySelectorAll<HTMLElement>('sp-img[src]').forEach(el => {
      const src = el.getAttribute('src')
      if (src && !src.startsWith('data:') && !src.startsWith('blob:')) imgSrcs.add(src)
    })
    imgSrcs.forEach(src => {
      if (src.match(/\.svg(\?|#|$)/i)) {
        preloadPromises.push(preloadResource(src))
      } else {
        preloadPromises.push(preloadBinaryResource(src))
      }
    })
    await Promise.all(preloadPromises)
  }

  const merged = { ...builtins, ...components }

  const target = resolveEl(el) ??
    document.getElementById('sp-presentation') ??
    document.getElementById('app') ??
    document.body

  const query = new URLSearchParams(window.location.search)
  const isPresenter = presenter ?? query.has('presenter')

  Object.assign(exportInitOptions, {
    transition,
    transitionDuration,
    designWidth,
    designHeight,
    author,
    seed,
    theme,
    raw,
    el: '#app',
  })

  // TODO: fuse use of window.location (see other window.location.search)
  function has(q: string) {
    return window.location.search.match(`[?]${q}($|[?])`)
  }
  const print = has('print') ? has('steps') ? 'steps' : 'slides' : false

  const app = createApp(SpPresentation, {
    slides,
    rawSlideSources,
    transition,
    transitionDuration,
    designWidth,
    designHeight,
    author,
    seed,
    raw,
    components: merged,
    presenter: isPresenter,
    print
  })
  app.config.globalProperties.$sp = spApi
  app.provide('sp-api', spApi)
  app.provide('sp-registry', registry)
  const liveUpdatesCount = ref(0)
  app.provide('liveUpdatesCount', liveUpdatesCount)

  // Compile + register page-declared custom SFC components before the first
  // render, so slide templates (`SpSlide` runtime components) can resolve the
  // tags. `app.component` global registration is what runtime `resolveComponent`
  // falls back to for unknown tags.
  const customComponents = await loadCustomComponents()
  for (const [tag, comp] of Object.entries(customComponents)) {
    app.component(tag, comp)
    associateComponentTag(tag, comp)
  }
  // Plugin-authored components (already-compiled objects, registered via
  // `PluginAPI.registerComponent` during activate, which runs before mount).
  for (const [tag, comp] of Object.entries(registry._customComponents)) {
    app.component(tag, comp)
    associateComponentTag(tag, comp)
  }

  if (typeof globalThis !== 'undefined') {
    ;(globalThis as any).__sp__ = spApi
  }

  // Carry edit mode across dev reloads: an authoring session that was editing
  // keeps its handles after a commit-triggered refresh (same intent as the
  // overview handoff on the `reload` event). Written on `pagehide` so every
  // reload path carries it, not just the SSE one.
  window.addEventListener('pagehide', () => {
    try { sessionStorage.setItem('sp-live-editmode', spApi.editMode ? '1' : '0') } catch {}
  })
  try {
    if (sessionStorage.getItem('sp-live-editmode') === '1') spApi.editMode = true
    sessionStorage.removeItem('sp-live-editmode')
  } catch {}

  const vm = app.mount(target) as any

  // `js-mounted`: spApi / window.__sp__ is live now.
  runInitScript(init.jsMounted)

  ;(app as any).use = async (plugin: SlidesPlugin) => {
    await registry.register(plugin)
    // Components registered by a plugin that activates after mount still need
    // to reach the app. Since app.component() is available at any time and
    // resolveComponent resolves on demand, spot-check the registry each use.
    for (const [tag, comp] of Object.entries(registry._customComponents)) {
      app.component(tag, comp)
    }
    vm.rebuildKeymap()
    return app
  }

  if (typeof EventSource !== 'undefined') {
    const es = new EventSource('/__sp_events')
    // The dev server classifies each change: content-only edits arrive as
    // `update` and are patched in place; structural edits arrive as `reload`.
    // Keeping that decision server-side means it compares the file it is about
    // to send with the one the browser last loaded, so it cannot go stale.
    es.addEventListener('reload', () => {
      liveUpdatesCount.value++
      // Hand the overview-open state to the next page load.
      try { sessionStorage.setItem('sp-live-overview', spApi.overview ? '1' : '0') } catch {}
      // New DOM is about to load; the fresh page shows the "saved" chip.
      saveSettled(true)
      window.location.reload()
    })
    const runUpdate = (filename: string) => {
      liveUpdatesCount.value++
      // The dev server wrote the source file and is pushing the refresh.
      // Confirmation is delayed until the new content actually lands.
      if (filename) invalidateResourceByFilename(filename)
      else invalidateTextResources()
      const loc = window.location.href.substring(0, window.location.href.length - window.location.hash.length)
      fetch(loc + '?_=' + Date.now())
      .then(r => r.text())
      .then(html => {
        const fragments = extractContentHtml(html)
        if (fragments.length) {
          const contentHtml = fragments.join('\n')
          ;(async () => {
            const resolvedHtml = await resolveTopIncludes(contentHtml)
            clearGlobalErrorMessages()
            // Same normalization as boot: convert in-slide `<style>` to `<sp-style>`
            // and pull out globals, then inject the globals into the sp-global layer.
            const d = document.createElement('div')
            d.innerHTML = wrapEmojisInSvg(annotateEditableWithIndex(fixVoidElementsHtml(resolvedHtml), editableTags))
            applyGlobalStyles(processContentStyles(d))
            vm.updateSlides?.(d.innerHTML)
            // The new DOM now reflects the write: show "saved". Optimistic prop
            // writes are topped back up at the tail of `updateSlides` itself,
            // so the deferred-flush path reconciles too.
            await nextTick()
            saveSettled()
          })().catch(() => {})
        }
      })
      .catch(() => {})
    }
    es.addEventListener('update', (event: MessageEvent) => {
      const filename = (event.data ?? '').trim()
      // A geometry gesture in flight must not be interrupted by the rebuild:
      // the remount swaps the rect region and overlay out from under the
      // pointer. Defer this update and apply it when the gesture ends.
      whenRectGestureIdle(() => runUpdate(filename))
    })
    es.addEventListener('connected', () => { spApi.devServer = true }, { once: true })
    es.addEventListener('typst-error', (event: MessageEvent) => {
      clearGlobalErrorMessages()
      try {
        // Errors arrive as a map keyed by entry-point file, e.g.
        // `{ "a.typ": ["msg", ...], "b.typ": [] }`. Show only the messages for
        // this page's own file (from data-sp-filepath) so other entry points'
        // errors never leak in. If the page doesn't declare a file, fall back
        // to flattening everything. A flat array (older payload) is accepted
        // as-is for backwards compatibility. Non-string entries are dropped so
        // the raw map/object is never rendered.
        const data = JSON.parse(event.data ?? '{}')
        const filepath = (document.querySelector('#sp-presentation') as HTMLElement | null)?.getAttribute('data-sp-filepath')
        let raw: unknown[] = []
        if (Array.isArray(data)) {
          raw = data
        } else if (data && typeof data === 'object') {
          const map = data as Record<string, unknown>
          const own = filepath ? map[filepath] : null
          raw = Array.isArray(own) ? own : (filepath ? [] : Object.values(map))
        }
        for (const msg of raw) {
          if (typeof msg === 'string' && msg) addGlobalErrorMessage(msg)
        }
      } catch {}
    })
  }

  ;(app as any).export = exportStandalone
  return app
}