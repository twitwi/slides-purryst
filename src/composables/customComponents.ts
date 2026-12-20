import { compile, ref, shallowRef, reactive, computed, watch, watchEffect,
  onMounted, onUnmounted, onUpdated, nextTick, provide, inject, toRef, toRefs,
  getCurrentInstance, defineComponent, h } from 'vue'
import type { Component, RenderFunction, ComponentInternalInstance } from 'vue'
import { readPayload } from './payload'
import { getResource } from './resources'

// Runtime compilation of custom Vue SFC components for slides.
//
// Component declarations arrive as `<script type="text/html" class="sp-components"
// data-sp-components>` carriers whose JSON payload is an array of declarations:
//
//   [ { "tag": "my-chart", "src": "charts/MyChart.vue" } ]
//   [ { "tag": "my-chart", "inline": "<template>…</template>…" } ]
//
// `src` is resolved through the resource layer (dev: fetched file; standalone:
// inlined carrier); `inline` is used verbatim. Each source is fed to `compileSFC`,
// which parses the SFC and builds a Vue component using the *bundled full Vue*
// (runtime + template compiler). No build step, no TypeScript.

// Composition API members injected into every compiled `<script setup>` / classic
// `<script>` body, so `import { … } from 'vue'` "just works" without shipping a
// bundler. Only these identifiers (plus `toRef`/`toRefs` for props) are available.
const VUE_WHITELIST = {
  ref, shallowRef, reactive, computed, watch, watchEffect,
  onMounted, onUnmounted, onUpdated, nextTick, provide, inject, toRef, toRefs,
}

// A per-tag edit-control *spec* (a dict keyed by prop name → control config),
// the runtime analogue of the Typst `sp-edit(spec, current:)` for pure-HTML
// decks where there is no `component()` to carry the descriptor. Authored as a
// top-level `<sp-edit>` block in the `.vue` source (or `spEdit` on a classic
// `export default`), merged in `controlsOfElement` with any per-instance
// `data-sp-edit` (instance wins per key).
export interface EditControlSpec {
  [key: string]: Record<string, unknown>
}

// Registered custom-component tag -> its default edit-control spec. Populated
// on registration so `controlsOfElement` can enrich every instance of a tag.
const defaultEditControlsByTag: Record<string, EditControlSpec> = {}

/** The default edit-control spec registered for `tag`, or undefined. */
export function defaultEditControls(tag: string): EditControlSpec | undefined {
  return defaultEditControlsByTag[tag]
}

/**
 * Register (or replace) the default edit-control spec for `tag`. Used by
 * plugin-authored components: a component object may carry `__spEdit`, and the
 * plugin's `registerComponent` records it here so all instances are editable.
 */
export function registerDefaultEditControls(tag: string, comp: Component): void {
  const spec = (comp as { __spEdit?: EditControlSpec }).__spEdit
  if (spec) defaultEditControlsByTag[tag] = spec
  associateComponentTag(tag, comp)
}

/**
 * Wrap a plugin-provided (build-time) component so its mounted instances are
 * tracked in the `mountedComponents` registry — the rect overlays, the edit
 * panel and optimistic prop patching all key off that registry. Runtime SFCs
 * get it for free from `compileSFC`'s injected setup wrapper; plugin
 * components never pass through it, so `registerComponent` wraps them here.
 *
 * The tracked instance is the INNER one (the wrapper just forwards attrs and
 * slots), so `readComponentProp` / `patchComponentProps` see the real declared
 * props. Both the wrapper and the inner component object are associated with
 * the tag, so `componentTagOf` resolves the instance whichever type it finds.
 * Idempotent per component object (the wrapper is cached on it).
 */
export function trackPluginComponent(tag: string, comp: Component): Component {
  const src = comp as Record<string, unknown> & { __spTrackedWrapper?: Component }
  if (src.__spTrackedWrapper) return src.__spTrackedWrapper
  const Tracked = defineComponent({
    name: `SpTracked${tag}`,
    setup(_props, { attrs, slots }) {
      const self = getCurrentInstance()!
      const rootEl = () =>
        ((self.vnode?.el ?? self.subTree?.el) as Element | null | undefined) ?? null
      onMounted(() => {
        const inner = (self.subTree as { component?: ComponentInternalInstance } | null)?.component
        const el = rootEl()
        if (inner && el) mountedComponents.set(el, inner)
      })
      onUnmounted(() => {
        const el = rootEl()
        if (el) mountedComponents.delete(el)
      })
      return () => h(comp as never, attrs, slots)
    },
  })
  src.__spTrackedWrapper = Tracked
  const spec = src.__spEdit as EditControlSpec | undefined
  if (spec) (Tracked as Record<string, unknown>).__spEdit = spec
  associateComponentTag(tag, comp)
  associateComponentTag(tag, Tracked)
  return Tracked
}

// Reverse map from a compiled component *type object* back to the tag it was
// registered under. This is how we resolve a custom component's `<sp-edit>`
// descriptor from its *rendered* host element when the template root isn't the
// same tag name. `<message-box>` renders a `<div class="sp-message-box-layer">`,
// so `host.tagName` is `div` and tells us nothing about the component. But the
// mounted instance's `type` is the exact component object registered under the
// tag, so `tagByType` lets us find `message-box` and its descriptor.
const tagByType = new WeakMap<object, string>()

/** Record that `type` is the component object registered under `tag`. */
export function associateComponentTag(tag: string, type: object): void {
  tagByType.set(type, tag)
}

/** The registered tag name of the custom component mounted on `el`, or undefined. */
export function componentTagOf(el: Element | null): string | undefined {
  if (!el) return undefined
  const inst = getMountedComponentAt(el)
  if (!inst) return undefined
  return tagByType.get(inst.type as object)
}

/**
 * The `<sp-edit>` default descriptor for the *custom component* hosting `el`,
 * regardless of what element the template actually renders as its root. Falls
 * back to the element's own tag name when it isn't a mounted custom component.
 */
export function defaultControlsForElement(el: Element | null): EditControlSpec | undefined {
  if (!el) return undefined
  const tag = componentTagOf(el) ?? el.tagName.toLowerCase()
  return defaultEditControls(tag)
}

// The set of tags the deck treats as "editable elements" for global editable
// indexing (annotateEditableWithIndex + server/optimistic locators). Base tags
// are `sp-drag`/`sp-slide`; custom component tags are added on boot so their
// instances carry a stable `:editable-index` for HTML set-prop + reconciliation.
let currentEditableTags: string[] = ['sp-drag', 'sp-slide']

/** Fuse base editable tags with the deck's custom component tags. */
export function setCurrentEditableTags(tags: string[]): void {
  currentEditableTags = [...new Set(['sp-drag', 'sp-slide', ...tags])]
}

/** Regex alternation source matching every editable tag (for locators). */
export function editableTagPatternSource(): string {
  return currentEditableTags.join('|')
}

/** The current ordered list of editable tags (sp-drag, sp-slide, + custom tags). */
export function currentEditableTagsList(): string[] {
  return [...currentEditableTags]
}

/**
 * Mounted custom-component instances, keyed by their host element. Populated
 * by the setup wrapper injected in compileSFC, so the live-edit panel can patch
 * a selected component's props in place (optimistically) without a remount.
 */
const mountedComponents = new Map<Element, ComponentInternalInstance>()

/** The mounted custom-component instance whose host is `el`, or null. */
export function getMountedComponentAt(el: Element | null): ComponentInternalInstance | null {
  if (!el) return null
  return mountedComponents.get(el) ?? null
}

/** Iterate every currently-mounted custom component instance (host + instance). */
export function eachMountedComponent(cb: (el: Element, instance: ComponentInternalInstance) => void): void {
  for (const [el, instance] of mountedComponents) cb(el, instance)
}

/** Read the current value of a custom component's declared prop, or undefined. */
export function readComponentProp(el: Element | null, key: string): unknown {
  const instance = getMountedComponentAt(el)
  return instance?.props?.[key]
}

function registerMounted(instance: ComponentInternalInstance | null) {
  const el = (instance?.vnode?.el ?? (instance as any)?.subTree?.el) as Element | null
  if (instance && el) mountedComponents.set(el, instance)
}

function unregisterMounted(instance: ComponentInternalInstance | null) {
  const el = (instance?.vnode?.el ?? (instance as any)?.subTree?.el) as Element | null
  if (instance && el) mountedComponents.delete(el)
}

/**
 * Optimistically set a prop of a mounted custom component in place. Returns
 * whether the patch was applied (the element is a tracked custom component).
 * Does not persist anywhere — callers still POST the write to source.
 */
export function patchComponentProps(el: Element | null, key: string, value: unknown): boolean {
  const instance = getMountedComponentAt(el)
  if (!instance || !instance.props) return false
  try {
    ;(instance.props as Record<string, unknown>)[key] = value
    return true
  } catch {
    return false
  }
}

export interface SFCComponentDecl {
  tag: string
  src?: string
  inline?: string
}

interface ParsedDeclarator {
  components?: SFCComponentDecl[]
}

/** Read all `data-sp-components` declarators from the page. */
export function readComponentDeclarators(root: ParentNode = document): SFCComponentDecl[] {
  const out: SFCComponentDecl[] = []
  root.querySelectorAll('script[data-sp-components]').forEach(t => {
    const payload = readPayload(t)
    if (!payload) return
    try {
      const parsed = JSON.parse(payload) as ParsedDeclarator | SFCComponentDecl[]
      const list = Array.isArray(parsed) ? parsed : parsed.components
      if (Array.isArray(list)) {
        for (const d of list) {
          if (d && typeof d.tag === 'string') out.push({ tag: d.tag, src: d.src, inline: d.inline })
        }
      }
    } catch (e) {
      console.warn('[sp-components] cannot parse declarator:', e)
    }
  })
  return out
}

/** Tags declared by the page (synchronous — no source fetch). */
export function declaredComponentTags(root: ParentNode = document): string[] {
  return readComponentDeclarators(root).map(d => d.tag)
}

/** Fetch + compile every declared component into a `tag -> component` map. */
export async function loadCustomComponents(
  decls: SFCComponentDecl[] = readComponentDeclarators(),
): Promise<Record<string, Component>> {
  const loaded: Record<string, Component> = {}
  for (const d of decls) {
    const source = await loadComponentSource(d)
    if (source === undefined) {
      console.warn(`[sp-components] no source for <${d.tag}> (missing src/inline)`)
      continue
    }
    try {
      const comp = compileSFC(source)
      loaded[d.tag] = comp
      associateComponentTag(d.tag, comp)
      const spec = (comp as { __spEdit?: EditControlSpec }).__spEdit
      if (spec) defaultEditControlsByTag[d.tag] = spec
    } catch (e) {
      console.warn(`[sp-components] failed to compile <${d.tag}>:`, e)
    }
  }
  return loaded
}

// Resolve a component's source text: `inline` wins; otherwise the seeded resource
// cache (standalone re-emits `.vue` sources as `data-sp-resource` carriers), then
// the dev server's raw `.vue` endpoint. The cache keeps `d.src` as its key so the
// standalone round-trip stays keyed the same way.
async function loadComponentSource(d: SFCComponentDecl): Promise<string | undefined> {
  if (d.inline !== undefined) return decodeHtmlEntities(d.inline)
  if (d.src) {
    const cached = getResource(d.src)
    if (cached.value !== undefined && cached.value !== '') return decodeHtmlEntities(cached.value)
    // Not seeded -> dev mode. Fetch raw source through the dedicated endpoint
    // (Vite would otherwise transform the SFC into JS, not give us source text).
    const r = await fetch(`${componentFetchUrl(d.src)}?_=${Date.now()}`)
    if (r.ok) {
      const text = await r.text()
      getResource(d.src).value = text
      return text
    }
  }
  return undefined
}

function componentFetchUrl(src: string): string {
  return src.startsWith('/') ? `/__sp_components${src}` : `/__sp_components/${src}`
}

// Resource carriers wrap raw text in HTML, so `<`/`&`/`>` read back as entities
// via `textContent`. `guardScriptClose` on export escapes `</script` to
// `&lt;/script` for safe embedding; restore the original meaning here so the
// SFC source (which always contains `</script>`) round-trips intact.
function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

// ---------------------------------------------------------------------------
// SFC parsing (regex splitter — SFC blocks do not nest the same tag)
// ---------------------------------------------------------------------------

interface SFCBlock {
  // `sp-edit` is a declarative per-tag edit-control block (see compileSFC).
  tag: 'template' | 'script' | 'style' | 'sp-edit'
  attrs: Record<string, string>
  content: string
}

function parseAttrs(text: string): Record<string, string> {
  const out: Record<string, string> = {}
  const re = /([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    out[m[1]] = m[2] ?? m[3] ?? m[4] ?? ''
  }
  return out
}

export function parseSFC(source: string): SFCBlock[] {
  const blocks: SFCBlock[] = []
  let pos = 0
  while (pos < source.length) {
    const open = source.indexOf('<', pos)
    if (open === -1) break
    const gem = /^\s*(template|script|style|sp-edit)\b/.exec(source.slice(open + 1))
    if (!gem) { pos = open + 1; continue }
    const tag = gem[1] as SFCBlock['tag']
    const openEnd = source.indexOf('>', open)
    if (openEnd === -1) { pos = open + 1; continue }
    const close = source.indexOf(`</${tag}`, openEnd)
    if (close === -1) { pos = openEnd + 1; continue }
    const closeEnd = source.indexOf('>', close)
    blocks.push({
      tag,
      attrs: parseAttrs(source.slice(open + 1 + tag.length, openEnd)),
      content: source.slice(openEnd + 1, close),
    })
    pos = closeEnd + 1
  }
  return blocks
}

// ---------------------------------------------------------------------------
// Compilation
// ---------------------------------------------------------------------------

export function compileSFC(source: string, tag?: string): Component {
  const where = tag ? `<${tag}>` : 'component'
  const blocks = parseSFC(source)

  // --- guards: TS and scoped styles are rejected with dedicated messages ---
  for (const b of blocks) {
    if (b.tag === 'script' && b.attrs.lang) {
      const lang = b.attrs.lang.toLowerCase()
      if (lang === 'ts' || lang === 'tsx' || lang === 'typescript') {
        throw new Error(
          `[sp-components] ${where}: <script lang="ts"> is not supported. ` +
          'Custom SFCs are compiled at runtime in the browser and ship no TypeScript ' +
          `compiler. Drop lang="${b.attrs.lang}" and write plain JavaScript.`,
        )
      }
      throw new Error(`[sp-components] ${where}: unsupported <script lang="${b.attrs.lang}"> (only plain JS).`)
    }
  }
  if (blocks.some(b => b.tag === 'style' && b.attrs.scoped !== undefined)) {
    throw new Error(
      `[sp-components] ${where}: <style scoped> is not supported. ` +
      'Use a plain global <style> and namespace your own selectors (e.g. `.my-widget-*`) — ' +
      'no scopeId/compileStyle is available in the runtime build.',
    )
  }

  const template = blocks.find(b => b.tag === 'template')
  const scriptSetup = blocks.find(b => b.tag === 'script' && b.attrs.setup !== undefined)
  const classicScript = blocks.find(b => b.tag === 'script' && b.attrs.setup === undefined)
  const editBlock = blocks.find(b => b.tag === 'sp-edit')

  for (const b of blocks) {
    if (b.tag === 'style') injectGlobalStyle(b.content)
  }

  let r = buildBaseComponent(template, scriptSetup, classicScript, editBlock, where)
  return r
}

// Read + evaluate the `<sp-edit>` block content (a JS object literal) into the
// edit-control spec, or the classic `export default { spEdit: … }` option.
function readEditSpec(editBlock: SFCBlock | undefined, component: Record<string, unknown>): EditControlSpec | undefined {
  if (editBlock && editBlock.content.trim()) {
    try {
      const v = evalSpecLiteral(editBlock.content)
      if (v && typeof v === 'object') return v as EditControlSpec
    } catch (e) {
      console.warn('[sp-components] could not parse <sp-edit> block:', e)
    }
  }
  const opt = component.spEdit ?? component.__spEdit
  if (opt && typeof opt === 'object') return opt as EditControlSpec
  return undefined
}

function evalSpecLiteral(text: string): unknown {
  const fn = new Function('Vue', `${preamble('Vue')}\nreturn (${text});`)
  return fn(VUE_WHITELIST)
}

function injectGlobalStyle(css: string): void {
  if (!css) return
  const el = document.createElement('style')
  el.textContent = css
  document.head.appendChild(el)
}

// Wrap a compiled component's setup so every mounted instance is tracked in the
// `mountedComponents` registry for optimistic in-place prop patching. Lifecycle
// hooks resolve against the instance being set up, so onMounted/onUnmounted
// here attach to the same instance the wrapper is invoked for.
function trackableSetup(setup: (props: any, ctx: any) => any) {
  return function (this: unknown, props: any, ctx: any) {
    const inst = getCurrentInstance()
    if (inst) {
      onMounted(() => registerMounted(inst))
      onUnmounted(() => unregisterMounted(inst))
    }
    return setup.call(this, props, ctx)
  }
}

function buildBaseComponent(
  template: SFCBlock | undefined,
  scriptSetup: SFCBlock | undefined,
  classicScript: SFCBlock | undefined,
  editBlock: SFCBlock | undefined,
  where: string,
): Record<string, unknown> {
  let render: RenderFunction | undefined
  if (template) render = compile(template.content)

  let comp: Record<string, unknown>
  if (scriptSetup) {
    const { setup, options } = rewriteScriptSetup(scriptSetup.content, where)
    comp = { ...options, setup: setup ? trackableSetup(setup) : undefined, render }
  } else if (classicScript) {
    const c = evalClassicScript(classicScript.content, where)
    comp = { ...c, render: (c as any).render ?? render, setup: (c as any).setup ? trackableSetup((c as any).setup) : undefined }
  } else {
    comp = { render }
  }

  const spec = readEditSpec(editBlock, comp)
  if (spec) (comp as any).__spEdit = spec
  return comp
}

// --- classic `<script>`: `export default {…}` evaluated -------------------

function evalClassicScript(source: string, where: string): Record<string, unknown> {
  // Strip ES `import` lines (we inject the Vue whitelist instead).
  const cleaned = source.replace(/^\s*import\b[^;]*(?:;|$)/gm, '')
  // Turn the single `export default` into a returned expression.
  const body = cleaned.replace(/^\s*export\s+default\s+/, 'return ')
  try {
    const make = new Function(
      'Vue',
      `${preamble('Vue')}\n${body}`,
    ) as (vue: unknown) => unknown
    const comp = make(VUE_WHITELIST)
    // Handle `export default` vs namespace-style objects.
    if (comp && typeof comp === 'object' && 'default' in comp) {
      return (comp as { default: unknown }).default as Record<string, unknown>
    }
    return (comp ?? {}) as Record<string, unknown>
  } catch (e) {
    throw new Error(`[sp-components] ${where}: failed to compile classic <script>: ${String(e)}`)
  }
}

// --- `<script setup>`: JS-only rewrite into `setup()` ---------------------

interface RewrittenSetup {
  setup: ((props: any, ctx: any) => any) | undefined
  options: Record<string, unknown>
}

// Transform a plain-JS `<script setup>` body into a Vue component whose `setup`
// returns every top-level binding as a template binding. Props/emits/defineModel
// declarations are surfaced as real component options (evaluated, not strings),
// which is what Vue's runtime needs for props inference, emits, and v-model.
// This is a *subset* faithful to the SFC compiler for plain JS — no TS, no
// arbitrary modules (only the Vue whitelist below).
function rewriteScriptSetup(source: string, where: string): RewrittenSetup {
  let body = source

  // Keep track of the generated component's option fragments (evaluated in the
  // factory below, so they can reference the injected Vue bindings).
  let props: unknown // object or array (real)
  let emits: unknown // array or object (real)
  const exposed: string[] = []

  // Reject non-Vue imports anywhere in the body first (so we give the clear
  // message even when an import shares a line with other statements), then strip
  // all `import … from 'vue'` statements (the bindings are injected instead).
  for (const from of body.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
    if (from[1] !== 'vue') {
      throw new Error(
        `[sp-components] ${where}: <script setup> only supports imports from 'vue' ` +
        `(got "from '${from[1]}'"). Other modules cannot be loaded at runtime.`,
      )
    }
  }
  body = body
    .replace(/^\s*import\s+[^']*?from\s*['"]vue['"]\s*;?\s*$/gm, '') // whole-line vue imports
    .replace(/^\s*import\s+['"][^"']+['"]\s*;?\s*$/gm, '') // bare `import 'vue'`
    .replace(/^\s*export\s*\{[^}]*\}\s*;?\s*$/gm, '')

  // const props = defineProps(EXPR)  →  const props = propsArg (the incoming props)
  body = body.replace(
    /const\s+([A-Za-z_$][\w$]*)\s*=\s*defineProps\s*(\([^)]*\))?\s*;?/g,
    (_all, name: string, arg: string | undefined) => {
      if (arg) props = exprText(arg)
      return (name === 'props' ? 'const props = propsArg;' : `const ${name} = propsArg;`)
    },
  )
  // const { a, b: c } = defineProps(EXPR)  →  named toRef(...) locals
  body = body.replace(
    /const\s*\{([^}]*)\}\s*=\s*defineProps\s*(\([^)]*\))?\s*;?/g,
    (_all, names: string, arg: string | undefined) => {
      if (arg) props = exprText(arg)
      const parts = names.split(',').map(s => s.trim()).filter(Boolean)
      return parts.map(p => {
        const am = /([A-Za-z_$][\w$]*)\s*:\s*([A-Za-z_$][\w$]*)/.exec(p)
        if (am) return `const ${am[2]} = toRef(propsArg, '${am[1]}');`
        return `const ${p} = toRef(propsArg, '${p}');`
      }).join('\n')
    },
  )

  // const emit = defineEmits(EXPR)  →  const emit = ctx.emit;  (EXPR is an option)
  body = body.replace(
    /const\s+([A-Za-z_$][\w$]*)\s*=\s*defineEmits\s*(\([^)]*\))?\s*;?/g,
    (_all, name: string, arg: string | undefined) => {
      if (arg) emits = exprText(arg)
      return `const ${name} = ctx.emit;`
    },
  )

  // const model = defineModel([name], [opts])  →  prop + emit + computed ref
  body = body.replace(
    /const\s+([A-Za-z_$][\w$]*)\s*=\s*defineModel\s*(\([^)]*\))?\s*;?/g,
    (_all, name: string, arg: string | undefined) => {
      const { prop, typeExpr } = parseDefineModel((arg ?? '()').trim(), where)
      props = mergeProps(props, prop, typeExpr)
      emits = mergeEmits(emits, `update:${prop}`)
      return `const ${name} = computed({ get: () => propsArg.${prop}, set: (__v) => ctx.emit('update:${prop}', __v) });`
    },
  )

  // defineExpose({ a, b }) — record exposed keys (added to the setup return).
  body = body.replace(/\bdefineExpose\s*\(\s*\{([^}]*)\}\s*\)\s*;?/g, (_all, keys: string) => {
    exposed.push(...keys.split(',').map(s => /[A-Za-z_$][\w$]*/.exec(s.trim())?.[0] ?? '').filter(Boolean))
    return ''
  })

  // Any remaining bare `defineProps/defineEmits(...)` calls are option-only.
  body = body.replace(/\bdefineProps\s*(\([^)]*\))?\s*;?/g, (_all, arg: string | undefined) => {
    if (arg && props === undefined) props = exprText(arg)
    return ''
  })
  body = body.replace(/\bdefineEmits\s*(\([^)]*\))?\s*;?/g, (_all, arg: string | undefined) => {
    if (arg && emits === undefined) emits = exprText(arg)
    return ''
  })
  body = body.replace(/\bdefineModel\s*(\([^)]*\))?\s*;?/g, (_all, arg: string | undefined) => {
    if (arg) {
      const { prop, typeExpr } = parseDefineModel(arg.trim(), where)
      props = mergeProps(props, prop, typeExpr)
      emits = mergeEmits(emits, `update:${prop}`)
    }
    return ''
  })

  const bindings = collectTopLevelBindings(body).filter(n => !['propsArg', 'ctx'].includes(n))
  for (const name of exposed) if (!bindings.includes(name)) bindings.push(name)

  // Generated factory (evaluated once). Names the setup's incoming props arg
  // `_props` and its context `_ctx`; the rewritten body already references
  // `propsArg`/`ctx`/`toRef`. We bind `propsArg`/`ctx` at the top of setup.
  const factory = new Function(
    'Vue',
    `${preamble('Vue')}\n` +
    `return function setup(_props, _ctx) {\n` +
    `  const propsArg = _props;\n` +
    `  const ctx = _ctx;\n` +
    `  ${body}\n` +
    `  return { ${bindings.join(', ')} };\n` +
    `}`,
  )
  const setup = factory(VUE_WHITELIST) as (props: any, ctx: any) => any

  const options: Record<string, unknown> = {}
  if (props !== undefined) options.props = finalizeProps(props)
  if (emits !== undefined) options.emits = finalizeEmits(emits)
  if (exposed.length) options.expose = exposed

  return { setup, options }
}

// --- helpers ---------------------------------------------------------------

function preamble(vueParam: string): string {
  const names = Object.keys(VUE_WHITELIST).join(', ')
  return `const { ${names} } = ${vueParam};`
}

// Strip the wrapper parens from `(EXPR)` -> the inner expression text.
function exprText(paren: string): string {
  return paren.trim().replace(/^\((.*)\)$/, '$1').trim()
}

// Evaluate a JS expression string in a scope that has the Vue whitelist, so
// `{ foo: String }`, `['a']`, `ref(1)` all resolve. Returns the value.
function evaluateExpr(text: string): unknown {
  const fn = new Function(
    'Vue',
    `${preamble('Vue')}\nreturn (${text});`,
  )
  return fn(VUE_WHITELIST)
}

function finalizeProps(props: unknown): unknown {
  if (typeof props === 'string') return evaluateExpr(props)
  return props
}

function finalizeEmits(emits: unknown): unknown {
  if (typeof emits === 'string') return evaluateExpr(emits)
  return emits
}

function parseDefineModel(args: string, where: string): { prop: string; typeExpr: string | undefined } {
  const t = args.trim()
  // Supports: defineModel(), defineModel('name'), defineModel({...}), and
  // defineModel('name', { advance: true }). We only read the name & `[type]`.
  let prop = 'modelValue'
  let rest = t
  if (/^\(\)/.test(t)) { prop = 'modelValue'; return { prop, typeExpr: undefined } }
  const named = /^\(\s*["']([^"']+)["']\s*/.exec(t)
  if (named) {
    prop = named[1]
    rest = t.slice(named[0].length)
  } else {
    rest = t.replace(/^[^(]+\s*\(\s*/, '').replace(/\s*\)$/, '')
  }
  // If a specific option object was given, look for an inline `[type]` value.
  let typeExpr: string | undefined
  const parenOpt = /\(\s*(.*?)\s*\)\s*$/.exec(args)
  if (parenOpt && parenOpt[1].includes('type:')) {
    const typeMatch = /type\s*:\s*([^,)]+)/.exec(parenOpt[1])
    if (typeMatch) typeExpr = typeMatch[1].trim()
  }
  return { prop, typeExpr }
}

function mergeProps(props: unknown, prop: string, typeExpr: string | undefined): unknown {
  const base = (typeof props === 'string' && props ? evaluateExpr(props) : (props ?? {})) as Record<string, unknown>
  base[prop] = typeExpr ? { type: evaluateExpr(typeExpr) } : null
  return base
}

function mergeEmits(emits: unknown, name: string): unknown {
  const base = (typeof emits === 'string' && emits ? evaluateExpr(emits) : (Array.isArray(emits) ? [...emits] : [])) as string[]
  if (!base.includes(name)) base.push(name)
  return base
}

// Collect only **top-level** bindings of the `<script setup>` body — i.e.
// declarations that are NOT inside a nested `{ ... }` block (function bodies,
// `if`/`for`/`try` blocks, object literals). The compiled setup returns these
// names so the template can use them. A naive global `const X` scan is wrong:
// it would also pick `parts`/`x`/`y` declared inside a component's helper
// function like `rectStyle()`, and the generated `return { parts, … }` would
// throw `ReferenceError` at setup time. So we track brace depth and only keep
// declarations whose keyword sits at depth 0.
function collectTopLevelBindings(body: string): string[] {
  const names: string[] = []
  const seen = new Set<string>()
  const add = (n: string) => { if (n && /^[$A-Z_a-z]/.test(n)) { seen.add(n); names.push(n) } }

  let depth = 0
  let i = 0
  const len = body.length

  const skip = (n: number) => { i += n }

  function skipString(quote: string): void {
    i++ // opening quote
    while (i < len) {
      if (body[i] === '\\') { i += 2; continue }
      if (body[i] === quote) { i++; return }
      i++
    }
  }
  function skipTemplate(): void {
    i++ // opening backtick
    while (i < len) {
      if (body[i] === '\\') { i += 2; continue }
      if (body[i] === '`') { i++; return }
      if (body[i] === '$' && body[i + 1] === '{') {
        // Interpolation: treat the brace pair as one expression blob and skip
        // to the matching `}`. We naively nest on inner `{` so brace depth
        // stays balanced for the top-level scan.
        let n = 1
        i += 2
        while (i < len && n > 0) {
          if (body[i] === '\\') { i += 2; continue }
          if (body[i] === '{') n++
          else if (body[i] === '}') n--
          i++
        }
        continue
      }
      i++
    }
  }
  function skipLineComment(): void {
    while (i < len && body[i] !== '\n') i++
  }
  function skipBlockComment(): void {
    while (i < len && !(body[i] === '*' && body[i + 1] === '/')) i++
    i += 2
  }

  // Token buffer for detecting the `const|let|var|function` keyword.
  // We read a small lookahead at depth 0 and, if it matches a decl keyword
  // followed by an identifier, record it.
  const kwRe = /\b(const|let|var|function)\s+([$A-Z_a-z][$\w]*)/y
  while (i < len) {
    const c = body[i]
    if (c === '/' && body[i + 1] === '/') { skipLineComment(); continue }
    if (c === '/' && body[i + 1] === '*') { skipBlockComment(); continue }
    if (c === "'") { skipString("'"); continue }
    if (c === '"') { skipString('"'); continue }
    if (c === '`') { skipTemplate(); continue }
    if (c === '{') { depth++; i++; continue }
    if (c === '}') { depth = Math.max(0, depth - 1); i++; continue }

    if (depth === 0) {
      kwRe.lastIndex = i
      const m = kwRe.exec(body)
      if (m) {
        add(m[2])
        i = kwRe.lastIndex
        continue
      }
    }
    i++
  }
  return names
}
