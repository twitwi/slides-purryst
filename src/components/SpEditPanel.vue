<template>
  <div v-if="hasEditSelection" class="sp-edit-panel" :class="`sp-edit-panel-${flip}`">
    <div class="sp-edit-panel-head">
      <span class="sp-edit-panel-title" :title="editSelection.site.fn ?? ''">
        {{ elementLabel }}
      </span>
      <button class="sp-edit-panel-close" title="Close properties (Esc)" @click="clearEditSelection()">×</button>
    </div>
    <div class="sp-edit-panel-body">
      <div v-for="c in editSelection.controls" :key="c.key" class="sp-edit-field" :class="'sp-edit-field-' + c.kind">
        <label class="sp-edit-field-label">{{ c.label ?? c.key }}</label>
        <div class="sp-edit-field-control">
          <!-- range -->
          <template v-if="c.kind === 'range'">
            <input
              type="range"
              class="sp-edit-range"
              :min="c.min ?? 0"
              :max="c.max ?? 100"
              :step="c.step ?? 1"
              :value="numVal(draftVal(c), c.min ?? 0)"
              @input="onInput(c, $event)"
              @change="onRange(c, $event)"
              @keyup="onRange(c, $event)"
            />
            <input
              type="number"
              class="sp-edit-number"
              :min="c.min ?? 0"
              :max="c.max ?? 100"
              :step="c.step ?? 1"
              :value="numVal(draftVal(c), c.min ?? 0)"
              @input="onInput(c, $event)"
              @change="onRange(c, $event)"
            />
          </template>
          <!-- number -->
          <template v-else-if="c.kind === 'number'">
            <input
              type="number"
              class="sp-edit-number"
              :min="c.min"
              :max="c.max"
              :step="c.step ?? 1"
              :value="numVal(draftVal(c), c.min ?? 0)"
              @input="onInput(c, $event)"
              @change="onNumber(c, $event)"
            />
          </template>
          <!-- select -->
          <select
            v-else-if="c.kind === 'select'"
            class="sp-edit-select"
            :value="String(c.value ?? c.default ?? '')"
            @change="onSelect(c, $event)"
          >
            <option
              v-for="opt in c.options ?? []"
              :key="String(opt)"
              :value="String(opt)"
              :selected="String(c.value) === String(opt)"
            >{{ String(opt) }}</option>
          </select>
          <!-- boolean -->
          <label v-else-if="c.kind === 'boolean' || c.kind === 'checkbox'" class="sp-edit-check">
            <input
              type="checkbox"
              :checked="boolVal(c.value, c.default)"
              @change="onBoolean(c, $event)"
            />
            <span>{{ boolVal(c.value, c.default) ? 'on' : 'off' }}</span>
          </label>
          <!-- rect: shown read-only with a copy hint; geometry is edited by
               drag handles, but the value is still writable as text. -->
          <span v-else-if="c.kind === 'rect'" class="sp-edit-rect" :title="'x|y|w|h|rotate'">
            {{ String(c.value ?? '') }}
          </span>
          <!-- color: a free text field (any CSS color) plus a native picker that
               fills the text with the chosen hex. Picking commits the hex;
               typing commits on change. -->
          <template v-else-if="c.kind === 'color'">
            <input
              type="text"
              class="sp-edit-text"
              :value="String(draftVal(c) ?? '')"
              :placeholder="c.placeholder ?? '#ffffff'"
              @input="onInput(c, $event)"
              @change="onText(c, $event)"
            />
            <input
              type="color"
              class="sp-edit-color"
              :value="colorVal(draftVal(c))"
              @change="onColor(c, $event)"
            />
          </template>
          <!-- string -->
          <input
            v-else
            type="text"
            class="sp-edit-text"
            :value="String(draftVal(c) ?? '')"
            :placeholder="c.placeholder ?? ''"
            @input="onInput(c, $event)"
            @change="onText(c, $event)"
          />
        </div>
      </div>
    </div>
    <div class="sp-edit-panel-foot">
      <span class="sp-edit-panel-hint">
        <span v-if="saveTxt" class="sp-edit-panel-save">{{ saveTxt }}</span>
        <span v-else>edits write back to source</span>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import {
  editSelection,
  hasEditSelection,
  clearEditSelection,
  rectEditActive,
  endRectEdit,
  commitControl,
  type EditControl,
} from '../composables/useEditControls'
import { dragSaveState } from '../composables/dragEditing'
import { useEditDrafts, draftVal, noteDraft } from '../composables/editDrafts'

// Keep uncommitted input alive across the server round-trip: the remount that
// follows a save replaces the controls with freshly-read values, which would
// otherwise erase what the user is still typing (see composables/editDrafts).
useEditDrafts()

const busy = ref(false)
// Holds the most recent edit made while a write is already in flight. It's
// flushed as a single trailing commit so overlapped edits don't get dropped.
let pendingCommit: { c: EditControl; value: number | string | boolean } | null = null
const flip = ref<'right' | 'left'>('right')

const saveTxt = computed(() => {
  if (dragSaveState.value === 'saving') return 'saving…'
  if (dragSaveState.value === 'saved') return 'saved'
  if (dragSaveState.value === 'error') return 'save failed'
  return ''
})

const elementLabel = computed(() => {
  const el = editSelection.element as HTMLElement | null
  if (!el) return 'properties'
  const tag = el.tagName.toLowerCase()
  const cls = (el as HTMLElement).className
  const id = el.getAttribute('id')
  if (id) return `${tag}#${id}`
  if (cls && typeof cls === 'string' && cls.trim()) return `${tag}.${String(cls).split(/\s+/)[0]}`
  return tag
})

function numVal(v: unknown, dflt: number): number {
  if (typeof v === 'number') return v
  const n = parseFloat(String(v))
  return Number.isNaN(n) ? dflt : n
}

function boolVal(v: unknown, dflt: unknown): boolean {
  if (v === true || v === 'true') return true
  if (v === false || v === 'false') return false
  return dflt === true || dflt === 'true'
}

// Map the control's current value to a hex string the native color picker can
// show. Anything non-hex (`red`, `var(--sp-accent)`, gradients…) has no picker
// representation, so fall back to black rather than sending an invalid value.
function colorVal(v: unknown): string {
  let s = String(v ?? '').trim()
  if (s[0] === '#') {
    // accept 3- and 6-digit hex; expand #rgb to #rrggbb
    if (/^#[0-9a-fA-F]{3}$/.test(s)) {
      s = '#' + s.slice(1).split('').map((ch) => ch + ch).join('')
    }
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s
  }
  return '#000000'
}

// A pick choice always arrives as `#rrggbb` from the native widget; commit it
// straight into the text field via the same string write path.
function onColor(c: EditControl, e: Event) {
  return runCommit(c, (e.target as HTMLInputElement).value)
}

async function runCommit(c: EditControl, value: number | string | boolean) {
  // Apply optimistically so a re-render while the write is in flight (or the
  // SSE remount rebinding a fresh descriptor) never snaps the control back to
  // the stale `c.value` before the response lands.
  c.value = value
  // Serialize writes without disabling the controls: disabling them for the
  // duration of the round-trip greyed out the whole form and read as a blink on
  // every edit (and stole focus from the control). Instead keep the form live
  // and roll any edit made mid-flight into one trailing commit, so the user's
  // *latest* value always wins.
  if (busy.value) {
    pendingCommit = { c, value }
    return
  }
  busy.value = true
  try {
    await commitControl(c, value)
  } catch {
    // commitControl already flipped the chip to error; keep the value as typed.
  } finally {
    busy.value = false
    if (pendingCommit) {
      const next = pendingCommit
      pendingCommit = null
      await runCommit(next.c, next.value)
    }
  }
}

// Record a keystroke as a draft (rendered via `draftVal` until the control
// catches up with the committed value — see composables/editDrafts).
function onInput(c: EditControl, e: Event) {
  noteDraft(c.key, (e.target as HTMLInputElement).value)
}

function onRange(c: EditControl, e: Event) {
  const v = (e.target as HTMLInputElement).value
  return runCommit(c, parseFloat(v))
}
function onNumber(c: EditControl, e: Event) {
  const v = (e.target as HTMLInputElement).value
  return runCommit(c, parseFloat(v))
}
function onSelect(c: EditControl, e: Event) {
  return runCommit(c, (e.target as HTMLSelectElement).value)
}
function onBoolean(c: EditControl, e: Event) {
  return runCommit(c, (e.target as HTMLInputElement).checked)
}
function onText(c: EditControl, e: Event) {
  return runCommit(c, (e.target as HTMLInputElement).value)
}

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  // First priority: close the edit panel if it is open.
  if (hasEditSelection.value) {
    clearEditSelection()
    e.stopPropagation()
    return
  }
  // Otherwise, deselect any active box edit (drop its geometry handles and
  // disarm arrow-key nudge). A first Escape closes the panel while keeping the
  // box handles up; a second Escape (no panel left) then deselects the box.
  if (rectEditActive.value) {
    endRectEdit()
    e.stopPropagation()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onKey, true)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true)
})
</script>

<style scoped>
.sp-edit-panel {
  position: fixed;
  top: 76px;
  right: 16px;
  width: 300px;
  max-height: 70vh;
  overflow: auto;
  z-index: 4000;
  background: var(--sp-bg-1, #fff);
  color: var(--sp-fg, #111);
  border: 1px solid var(--sp-accent, #3b82f6);
  border-radius: 10px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.25);
  font: 13px/1.4 system-ui, sans-serif;
}
.sp-edit-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-bottom: 1px solid rgba(128, 128, 128, 0.3);
}
.sp-edit-panel-title {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sp-edit-panel-close {
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 18px;
  line-height: 1;
  color: inherit;
  padding: 2px 6px;
  border-radius: 6px;
}
.sp-edit-panel-close:hover { background: rgba(128, 128, 128, 0.2); }
.sp-edit-panel-body { padding: 10px 12px; display: flex; flex-direction: column; gap: 10px; }
.sp-edit-field { display: flex; flex-direction: column; gap: 3px; }
.sp-edit-field-label { font-size: 12px; opacity: 0.75; }
.sp-edit-field-control { display: flex; gap: 8px; align-items: center; }
.sp-edit-range { flex: 1; }
.sp-edit-number { width: 72px; }
.sp-edit-select { width: 100%; }
.sp-edit-text { width: 100%; }
.sp-edit-color { width: 40px; height: 30px; padding: 0; border: 1px solid rgba(128, 128, 128, 0.4); border-radius: 5px; background: transparent; cursor: pointer; }
.sp-edit-check { display: flex; align-items: center; gap: 6px; cursor: pointer; }
.sp-edit-rect {
  font-family: monospace;
  background: rgba(128, 128, 128, 0.12);
  padding: 2px 6px;
  border-radius: 5px;
}
.sp-edit-panel-foot { padding: 6px 12px; border-top: 1px solid rgba(128, 128, 128, 0.3); }
.sp-edit-panel-hint { font-size: 11px; opacity: 0.6; }
.sp-edit-panel-save { font-weight: 600; }
.sp-edit-panel-save:first-letter { text-transform: capitalize; }
</style>
