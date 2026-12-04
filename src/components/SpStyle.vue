<script setup lang="ts">
import { inject, ref, onMounted, onUnmounted, useSlots, type VNode, type Ref } from 'vue'

// Handles `<sp-style>` (the managed marker) rendered inside a slide (or other
// Vue-compiled content). Author-facing, a plain `<style>` inside a `<sp-slide>`
// is normalized to `<sp-style>` at parse time (core.ts `processContentStyles`),
// so it lands here and gets scoped. Global styles are injected separately
// (core.ts). `<sp-style>` is the deprecated alias for `<style>`; kept so existing
// decks and the Typst `#style()` helper keep working.

const props = withDefaults(defineProps<{
  css?: string
  // "global" forces a global (unscoped) style even inside a slide. Anything
  // else (absent / "auto") scopes to the nearest slide.
  scope?: string
}>(), {
  css: '',
  scope: '',
})

const slideNum = inject<Ref<number | undefined>>('slideNum', undefined as any)
const slots = useSlots() as { default?: (...args: any[]) => VNode[] }
const styleEl = ref<HTMLStyleElement | null>(null)

function getCss(): string {
  if (props.css) return props.css
  const nodes = slots.default?.() ?? []
  return nodes.map((n: VNode) => {
    const t = n.children
    if (typeof t === 'string') return t
    if (Array.isArray(t)) return t.map(c => (typeof c === 'string' ? c : '')).join('')
    return ''
  }).join('')
}

// Scope to the slide via `@scope` (zero added specificity — the `sp-slide`
// cascade layer, declared above `sp-base`, is what makes author rules win).
// Outside any slide, or with `scope="global"`, emit a global `sp-global` style.
function wrapCss(css: string): string {
  const n = slideNum?.value
  if (props.scope === 'global' || n === undefined) {
    return `@layer sp-global { ${css} }`
  }
  return `@layer sp-slide { @scope (.sp-slide-${n}) { ${css} } }`
}

onMounted(() => {
  const raw = getCss()
  if (!raw) return
  const el = document.createElement('style')
  const n = slideNum?.value
  el.setAttribute('data-sp-style', props.scope === 'global' || n === undefined ? 'global' : `slide-${n}`)
  el.textContent = wrapCss(raw)
  document.head.appendChild(el)
  styleEl.value = el
})

onUnmounted(() => {
  styleEl.value?.remove()
})
</script>
<template></template>
