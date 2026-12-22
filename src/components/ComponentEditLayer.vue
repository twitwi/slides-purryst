<template>
  <div ref="root" class="sp-comp-edit-layer">
    <CompRectOverlay
      v-for="o in overlays" :key="o.uid"
      :host="o.host" :rect-key="o.key" :value="o.value"
      :editable-index="o.index" :slide="o.slide" :tag="o.tag"
    />
  </div>
</template>

<script setup lang="ts">
// Descriptor-driven rect overlay layer.
//
// Rendered once per slide (inside `.sp-slide`), this mounts `CompRectOverlay`
// handle sets for **every `kind:'rect'` control** any editable custom component
// on the current slide declares in its `<sp-edit>` block — so one component can
// expose several independent draggable rects (e.g. MessageBox's `box` and
// `badge`). It only activates while editing in authoring mode, mirrors the
// panel/clip selection gate, and re-scans the slide when components mount /
// remount (dev-server refresh) or edit mode toggles.
import { ref, computed, onMounted, onBeforeUnmount, watch, inject } from 'vue'
import CompRectOverlay from './CompRectOverlay.vue'
import { spApi } from '../sp-api'
import { useStorage } from '../composables/useStorage'
import { endRectEdit } from '../composables/useEditControls'
import {
  componentTagOf,
  defaultControlsForElement,
  eachMountedComponent,
  readComponentProp,
} from '../composables/customComponents'

const config = useStorage()

interface RectControlKind { kind?: unknown }
interface OverlayDesc {
  uid: number
  host: HTMLElement
  key: string
  value: string
  index: number
  slide: number
  /**
   * Registered tag of the host's component, resolved *here* (while the host
   * is still mounted). A gesture that outlives a dev-server remount commits
   * against a stale host, whose tag can no longer be resolved from the DOM
   * (the component root is a plain `div` once the instance unmounts) — the
   * overlay passes this along so the write is routed to the right call.
   */
  tag?: string
}

const root = ref<HTMLElement | null>(null)
const overlays = ref<OverlayDesc[]>([])
let uidSeed = 0

const active = computed(() => spApi.editMode && config.navMode === 'authoring')

// Slide ordinal within the deck (provided by SpSlide); used for the drag
// registry's edit-target persistence.
const slideNumRef = inject<import('vue').ComputedRef<number | undefined>>('slideNum', ref(undefined) as any)

function editableIndexOf(el: Element): number {
  const raw = el.getAttribute('editable-index') ?? el.getAttribute(':editable-index')
  const n = raw != null && raw !== '' ? parseInt(raw, 10) : NaN
  return Number.isNaN(n) ? -1 : n
}

function reconcile() {
  if (!active.value) { overlays.value = []; return }
  const slideEl = root.value?.closest('.sp-slide-current')
  if (!slideEl) { overlays.value = []; return }
  const found: OverlayDesc[] = []
  eachMountedComponent((host) => {
    if (!(host instanceof HTMLElement) || !host.isConnected) return
    if (!slideEl.contains(host)) return
    const spec = defaultControlsForElement(host)
    if (!spec) return
    const index = editableIndexOf(host)
    const slide = typeof slideNumRef.value === 'number' ? slideNumRef.value : -1
    const tag = componentTagOf(host)
    for (const [key, cfg] of Object.entries(spec)) {
      const c = (cfg ?? {}) as RectControlKind
      if (c.kind !== 'rect') continue
      const value = readComponentProp(host, key)
      if (typeof value !== 'string') continue
      found.push({ uid: uidSeed++, host, key, value, index, slide, tag })
    }
  })
  // Keep existing overlay instances alive across re-scans (preserve handles
  // mid-gesture) by reusing uids for unchanged host+key. The map is keyed by
  // the element object itself — stringifying a host (`${host}`) would collapse
  // every element of the same type into one key and hand out duplicate uids.
  const prev = new Map<HTMLElement, Map<string, OverlayDesc>>()
  for (const o of overlays.value) {
    let byKey = prev.get(o.host)
    if (!byKey) { byKey = new Map(); prev.set(o.host, byKey) }
    byKey.set(o.key, o)
  }
  for (const o of found) {
    const prior = prev.get(o.host)?.get(o.key)
    if (prior) o.uid = prior.uid
  }
  overlays.value = found

  // Right after a remount (dev-server refresh), the rect regions exist in the
  // DOM before their asynchronously-compiled SFC instances register, so a scan
  // can come up empty although overlays are due — and the mutation that adds
  // the regions can fire before registration. Retry briefly while the DOM
  // still shows rect regions that no mounted host backs; the window re-arms
  // on later mutations, so nothing spins forever.
  if (active.value && found.length === 0 && slideEl.querySelector('[data-rect]')) {
    const now = Date.now()
    if (!retryUntil) retryUntil = now + 2500
    if (retryUntil > now) {
      if (scanTimer) clearTimeout(scanTimer)
      scanTimer = setTimeout(() => { scanTimer = null; reconcile() }, 100)
    }
  } else {
    retryUntil = 0
  }
}

let observer: MutationObserver | null = null
let scanTimer: ReturnType<typeof setTimeout> | null = null
// End of the bounded retry window for empty scans (see `reconcile`).
let retryUntil = 0

function scheduleScan() {
  if (!active.value) return
  if (scanTimer) clearTimeout(scanTimer)
  scanTimer = setTimeout(() => { scanTimer = null; reconcile() }, 60)
}

watch(active, (on) => {
  if (on) reconcile()
  else {
    overlays.value = []
    // Ending the edit session ends every geometry-edit identity too — an
    // overlay unmounting with `keepActive` must not leave one behind for a
    // later mount to resurrect.
    endRectEdit()
  }
})

onMounted(() => {
  reconcile()
  const slideEl = root.value?.closest('.sp-slide')
  if (slideEl) {
    observer = new MutationObserver(() => scheduleScan())
    observer.observe(slideEl, { childList: true, subtree: true })
  }
})

onBeforeUnmount(() => {
  if (scanTimer) clearTimeout(scanTimer)
  observer?.disconnect()
})
</script>

<style scoped>
/* The wrapper spans the slide's design space without itself becoming the
   resize/move target or intercepting clicks; overlays inside anchor to `.sp-slide`
   at x|y|w|h|rotate design coordinates. */
.sp-comp-edit-layer {
  position: absolute;
  inset: 0;
  overflow: visible;
  pointer-events: none;
  z-index: 40;
}
</style>
