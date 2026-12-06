import { compile, ref, shallowRef, reactive, computed, watch, watchEffect,
  onMounted, onUnmounted, onUpdated, nextTick, provide, inject, toRef, toRefs } from 'vue'
import type { Component, RenderFunction } from 'vue'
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
      loaded[d.tag] = compileSFC(source)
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
  tag: 'template' | 'script' | 'style'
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
    const gem = /^\s*(template|script|style)\b/.exec(source.slice(open + 1))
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

  let render: RenderFunction | undefined
  if (template) render = compile(template.content)

  for (const b of blocks) {
    if (b.tag === 'style') injectGlobalStyle(b.content)
  }

  if (scriptSetup) {
    const { setup, options } = rewriteScriptSetup(scriptSetup.content, where)
    return { ...options, setup, render }
  }
  if (classicScript) {
    const comp = evalClassicScript(classicScript.content, where)
    return { ...comp, render: (comp as any).render ?? render, setup: (comp as any).setup }
  }
  return { render }
}

function injectGlobalStyle(css: string): void {
  if (!css) return
  const el = document.createElement('style')
  el.textContent = css
  document.head.appendChild(el)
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

function collectTopLevelBindings(body: string): string[] {
  const names: string[] = []
  const seen = new Set<string>()
  const add = (n: string) => { if (n && !seen.has(n) && /^[$A-Z_a-z]/.test(n)) { seen.add(n); names.push(n) } }
  const decl = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)/g
  let m: RegExpExecArray | null
  while ((m = decl.exec(body)) !== null) add(m[1])
  const fn = /\bfunction\s+([A-Za-z_$][\w$]*)/g
  while ((m = fn.exec(body)) !== null) add(m[1])
  return names
}
