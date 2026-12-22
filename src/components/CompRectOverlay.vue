<template>
  <div
    ref="el"
    class="sp-rect-overlay"
    :class="{ 'sp-rect-overlay-editing': editing, 'sp-rect-overlay-peek': !editing }"
    :style="style"
    @mousedown="onMouseDown"
    @touchstart="onTouchStart"
    :data-rect-key="rectKey"
    :data-rect-index="editableIndex"
  >
    <!-- Not editing: faint dashed hover outline so the region reads as draggable. -->
    <div v-if="editing" class="sp-rect-overlay-ui">
      <div class="sp-rect-overlay-border"></div>
      <div
        v-for="dir in RESIZE_DIRS" :key="dir"
        class="sp-rect-overlay-handle"
        :class="'sp-handle-' + dir"
        @mousedown.stop="startResize($event, dir)"
        @touchstart.stop.prevent="startResize($event, dir)"
      ></div>
      <div class="sp-rect-overlay-rotate-line"></div>
      <div class="sp-rect-overlay-rotate-handle" @mousedown.stop="startRotate" @touchstart.stop.prevent="startRotate"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
// On-slide geometric drag handles for a custom-component *rect* control.
//
// A custom component whose `<sp-edit>` descriptor exposes one or more
// `kind:'rect'` controls (e.g. MessageBox's `box` *and* `badge`, or the
// `drag` plugin's `box`) gets one of these overlays drawn per rect control,
// with move / resize / rotate gestures and the overlay chrome. This overlay
// owns selection, editing, focus and commit entirely itself. It stands *over* the region the
// prop's x|y|w|h|rotate describes, and every gesture commit writes the new
// value back through the descriptor `set-prop` path
// (`commitEditableElement` → optimistic in-place patch on the mounted instance
// + POST to the host's source line). Because it is driven by the descriptor
// rather than a template wrap, one component can expose several independent
// draggable rects.
//
// Click model: entering drag-edit mode and selecting the host happen on the
// same single press, but a *move* only begins once the pointer crosses a small
// threshold — so a clean click never moves and never writes. `auto` w/h is
// materialized lazily, on the first real movement, so a clean click on a draft
// never turns `auto` into px (and never commits) either.
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { getSlideScale } from '../composables/useChunklets'
import { rectString, eventXY, snapPx, snap20, DIR_CHANGES, RESIZE_DIRS, beginRectGesture, endRectGesture } from '../composables/rectGesture'
import { siteOfElement, commitEditableElement, selectEditElement, registerRectEdit, activeRectEditId, hasEditSelection, type EditControl } from '../composables/useEditControls'

const props = withDefaults(defineProps<{
  host: HTMLElement
  rectKey: string
  value: string
  editableIndex: number
  slide: number
  /**
   * Registered tag of the host's component, captured by the edit layer while
   * the host was still mounted. A gesture that outlives a dev-server remount
   * commits against a stale host whose tag no longer resolves from the DOM
   * (the component root is a plain `div` once the instance unmounts, and
   * `siteOfElement` would fall back to that) — when present, this overrides
   * the resolved tag so the write routes to the right `#c("tag", …)` call.
   */
  tag?: string
}>(), {})

const el = ref<HTMLElement | null>(null)
const editing = ref(false)

const ix = ref(0)
const iy = ref(0)
const iw = ref<number | string>('auto')
const ih = ref<number | string>('auto')
const ir = ref(0)

// The region inside the custom component that this rect control paints
// (matched by `data-rect="<propKey>"`). During a gesture the overlay ALSO
// mirrors its live geometry onto that element's inline style, so the
// component's own content follows the handles before the refresh remounts it.
let region: HTMLElement | null = null

function bindRegion() {
  region = props.host.querySelector(`[data-rect="${props.rectKey}"]`) as HTMLElement | null
}

const px = (n: number | string) =>
  typeof n === 'number' ? n + 'px' : /^\d+(\.\d+)?$/.test(n) ? n + 'px' : n

function applyToRegion() {
  if (!region) return
  region.style.position = 'absolute'
  region.style.left = px(ix.value)
  region.style.top = px(iy.value)
  region.style.width = px(iw.value)
  region.style.height = px(ih.value)
  region.style.transform = ir.value ? `rotate(${ir.value}deg)` : ''
}

function parseNumeric(v: string | number): number {
  if (typeof v === 'number') return v
  const n = parseFloat(v)
  return isNaN(n) ? 0 : n
}

function syncFromValue() {
  const parts = props.value.split('|')
  ix.value = parseNumeric(parts[0] ?? '0')
  iy.value = parseNumeric(parts[1] ?? '0')
  iw.value = /^\d+\.?\d*$/.test(parts[2] ?? '') ? parts[2] : 'auto'
  ih.value = /^\d+\.?\d*$/.test(parts[3] ?? '') ? parts[3] : 'auto'
  ir.value = parseNumeric(parts[4] ?? '0')
  lastSynced = rectString(ix.value, iy.value, iw.value, ih.value, ir.value)
}

let lastSynced = ''

// Unregister handle for the shared "active rect edit" session (used by Escape).
let unregisterRectEdit: (() => void) | null = null

// Stable, globally-unique identity for this box in the exclusive "active rect
// edit" session, so two different boxes never both hold the edit at once.
const rectEditId = computed(() => `${props.slide}:${props.editableIndex}:${props.rectKey}`)

// A move begins only after the pointer crosses this many client-space px, so a
// clean click never starts a move and never commits.
const DRAG_THRESHOLD = 4
let dragArmed = true

function enterEdit() {
  if (rectString(ix.value, iy.value, iw.value, ih.value, ir.value) !== lastSynced) syncFromValue()
  if (unregisterRectEdit) {
    // Already the active box — keep handles up, nothing further to do.
    if (activeRectEditId.value === rectEditId.value) return
    // A different box became active meanwhile: leave that one down and re-arm.
    endOwnEdit()
  }
  editing.value = true
  window.addEventListener('keydown', onNudgeKeydown)
  if (!unregisterRectEdit) unregisterRectEdit = registerRectEdit(rectEditId.value, exitEdit)
}

function endOwnEdit(keepActive = false) {
  editing.value = false
  window.removeEventListener('keydown', onNudgeKeydown)
  if (unregisterRectEdit) {
    unregisterRectEdit({ keepActive })
    unregisterRectEdit = null
  }
}

function exitEdit() {
  endOwnEdit()
}

// If another box steals the active edit (or Escape clears it), mirror the
// shared state so this box's handles drop too.
watch(activeRectEditId, (id) => {
  if (editing.value && id !== rectEditId.value) endOwnEdit()
})

// True when keyboard focus is in somewhere the user is typing or editing, so
// arrow keys keep controlling the caret/element instead of nudging the box.
function isEditableTarget(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null
  if (!el || typeof el.closest !== 'function') return false
  if (el.closest('.sp-edit-panel')) return true
  const tag = el.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable
}

function onNudgeKeydown(e: KeyboardEvent) {
  if (!editing.value) return
  // Never hijack arrows while focus is in an editable field (panel inputs,
  // textareas, contenteditable, form controls) — the field keeps its caret.
  if (isEditableTarget(e.target)) return
  const step = e.shiftKey ? 10 : 1
  switch (e.key) {
    case 'ArrowUp': e.preventDefault(); iy.value -= step; break
    case 'ArrowDown': e.preventDefault(); iy.value += step; break
    case 'ArrowLeft': e.preventDefault(); ix.value -= step; break
    case 'ArrowRight': e.preventDefault(); ix.value += step; break
  }
  applyToRegion()
}

// Commit the current geometry to source via the descriptor set-prop path. This
// optimistically patches the mounted component's prop in place, then POSTs to
// the host's source anchor.
function commit(keepEditing = false) {
  const newVal = rectString(ix.value, iy.value, iw.value, ih.value, ir.value)
  if (newVal === lastSynced) {
    if (!keepEditing) exitEdit()
    return
  }
  const site = siteOfElement(props.host)
  // Stale-host guard: a gesture that outlived a dev-server remount commits
  // against a disconnected host whose component instance is unmounted, so
  // `siteOfElement` cannot resolve its tag and falls back to the root's plain
  // tag name ("div") — which would route the write nowhere and (before the
  // server-side slide guard) corrupt the enclosing `#slide(...)`. The edit
  // layer captured the real tag while the host was mounted; prefer it.
  if (props.tag) site.tag = props.tag
  const control: EditControl = { key: props.rectKey, kind: 'rect', value: newVal, label: props.rectKey }
  commitEditableElement(props.host, site, control, newVal)
    .then(() => { lastSynced = newVal })
    .catch((err) => {
      // Re-sync to the committed value so a rejected write doesn't leave the
      // handles drawn at a position the source refused.
      console.error(`rect "${props.rectKey}" edit failed:`, err)
      syncFromValue()
    })
    .finally(() => {
      if (!keepEditing) exitEdit()
    })
}

// A gesture ending (mouseup) commits the final geometry but keeps the box in
// edit mode with handles up, so the user can immediately nudge/gesture again.
function commitGestureEnd() {
  commit(true)
}

// --- move ---
let isDragging = false
let dragStartX = 0
let dragStartY = 0
let dragOrigX = 0
let dragOrigY = 0
// A press that hasn't crossed the drag threshold is a "clean click" — the
// overlay selects the host (opens the panel) on release but never moves.
let clickIntent = false

// The in-flight gate (rectGesture): this overlay owns at most one gesture at
// a time, so a dev rebuild arriving mid-gesture is deferred instead of
// interrupting it. Ownership (not a bare counter) keeps begin/end balanced
// across cancellations and unmounts.
let gestureOwn = false
function beginGesture() {
  if (!gestureOwn) { gestureOwn = true; beginRectGesture() }
}
function releaseGesture() {
  if (gestureOwn) { gestureOwn = false; endRectGesture() }
}

function stopDrag() {
  if (!isDragging) return
  isDragging = false
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
  document.removeEventListener('touchmove', onDrag)
  document.removeEventListener('touchend', stopDrag)
  // A clean click selects the host (opens the panel). A real drag never *reopens*
  // a panel the user has closed, but if the panel is already open it should
  // follow the gesture and select the component being moved, so the properties
  // shown always match the box being dragged.
  // A stale (disconnected) host is not selected: its site would resolve to an
  // unresolvable tag. When a remount replaced it mid-gesture, the selection
  // (made on the live host at press time) is restored by `rebindSelection`
  // against the fresh DOM instead.
  if (props.host.isConnected) {
    if (clickIntent) {
      clickIntent = false
      selectEditElement(props.host)
    } else if (hasEditSelection.value) {
      selectEditElement(props.host)
    }
  } else {
    clickIntent = false
  }
  commitGestureEnd()
  releaseGesture()
}

function startDrag(e: MouseEvent | TouchEvent) {
  cleanupGestures()
  beginGesture()
  isDragging = true
  dragArmed = true
  clickIntent = true
  const { clientX, clientY } = eventXY(e)
  dragStartX = clientX
  dragStartY = clientY
  dragOrigX = ix.value
  dragOrigY = iy.value
  document.addEventListener('mousemove', onDrag)
  document.addEventListener('mouseup', stopDrag)
  document.addEventListener('touchmove', onDrag, { passive: false })
  document.addEventListener('touchend', stopDrag)
}

function onDrag(e: MouseEvent | TouchEvent) {
  if (!isDragging) return
  e.preventDefault()
  const scale = getSlideScale()
  const { clientX, clientY } = eventXY(e)
  const cdx = clientX - dragStartX
  const cdy = clientY - dragStartY
  // Yield until the pointer crosses the threshold — a clean click never starts
  // a move (and thus never reaches materializeAutoSize/commit).
  if (dragArmed && Math.abs(cdx) < DRAG_THRESHOLD && Math.abs(cdy) < DRAG_THRESHOLD) return
  if (dragArmed) {
    dragArmed = false
    clickIntent = false // real drag — don't reselect/reopen the panel
    materializeAutoSize()
  }
  const dx = cdx / scale
  const dy = cdy / scale
  ix.value = snapPx(dragOrigX + dx)
  iy.value = snapPx(dragOrigY + dy)
  applyToRegion()
}

// Convert `auto` w/h to real px only once the user actually starts moving the
// box. Kept out of enterEdit so a clean click on a draft never turns `auto`
// into px (and thus never writes an unintended value).
function materializeAutoSize() {
  if (!el.value) return
  if (iw.value === 'auto') iw.value = el.value.offsetWidth || 200
  if (ih.value === 'auto') ih.value = el.value.offsetHeight || 100
}

const style = computed(() => {
  return {
    position: 'absolute' as const,
    left: px(ix.value),
    top: px(iy.value),
    width: px(iw.value),
    height: px(ih.value),
    transform: ir.value ? `rotate(${ir.value}deg)` : undefined,
  }
})

// --- resize ---
let resizing = false
let resizeDir = ''
let resizeStartX = 0
let resizeStartY = 0
let resizeOrigX = 0
let resizeOrigY = 0
let resizeOrigW = 0
let resizeOrigH = 0

function stopResize() {
  if (!resizing) return
  resizing = false
  document.removeEventListener('mousemove', onResize)
  document.removeEventListener('mouseup', stopResize)
  document.removeEventListener('touchmove', onResize)
  document.removeEventListener('touchend', stopResize)
  commitGestureEnd()
  releaseGesture()
}

function startResize(e: MouseEvent | TouchEvent, dir: string) {
  if (!editing.value) return
  cleanupGestures()
  beginGesture()
  resizing = true
  const { clientX, clientY } = eventXY(e)
  resizeDir = dir
  resizeStartX = clientX
  resizeStartY = clientY
  resizeOrigX = ix.value
  resizeOrigY = iy.value
  resizeOrigW = parseNumeric(iw.value)
  resizeOrigH = parseNumeric(ih.value)
  document.addEventListener('mousemove', onResize)
  document.addEventListener('mouseup', stopResize)
  document.addEventListener('touchmove', onResize, { passive: false })
  document.addEventListener('touchend', stopResize)
}

function onResize(e: MouseEvent | TouchEvent) {
  if (!resizing) return
  e.preventDefault()
  const scale = getSlideScale()
  const { clientX, clientY } = eventXY(e)
  const dx = (clientX - resizeStartX) / scale
  const dy = (clientY - resizeStartY) / scale

  let x = resizeOrigX
  let y = resizeOrigY
  let w = resizeOrigW
  let h = resizeOrigH

  switch (resizeDir) {
    case 'n': y = resizeOrigY + dy; h = resizeOrigH - dy; break
    case 's': h = resizeOrigH + dy; break
    case 'e': w = resizeOrigW + dx; break
    case 'w': x = resizeOrigX + dx; w = resizeOrigW - dx; break
    case 'ne': y = resizeOrigY + dy; h = resizeOrigH - dy; w = resizeOrigW + dx; break
    case 'nw': x = resizeOrigX + dx; y = resizeOrigY + dy; w = resizeOrigW - dx; h = resizeOrigH - dy; break
    case 'se': w = resizeOrigW + dx; h = resizeOrigH + dy; break
    case 'sw': x = resizeOrigX + dx; w = resizeOrigW - dx; h = resizeOrigH + dy; break
  }

  if (w < 10) w = 10
  if (h < 10) h = 10

  if ((e as MouseEvent).shiftKey) {
    for (const k of DIR_CHANGES[resizeDir]) {
      if (k === 'x') x = snap20(x)
      else if (k === 'y') y = snap20(y)
      else if (k === 'w') w = snap20(w)
      else h = snap20(h)
    }
  }

  ix.value = snapPx(x)
  iy.value = snapPx(y)
  iw.value = snapPx(w)
  ih.value = snapPx(h)
  applyToRegion()
}

// --- rotate ---
let rotating = false
let rotateCenterX = 0
let rotateCenterY = 0
let rotateStartAngle = 0
let rotateOrigR = 0

function stopRotate() {
  if (!rotating) return
  rotating = false
  document.removeEventListener('mousemove', onRotate)
  document.removeEventListener('mouseup', stopRotate)
  document.removeEventListener('touchmove', onRotate)
  document.removeEventListener('touchend', stopRotate)
  commitGestureEnd()
  releaseGesture()
}

function startRotate(e: MouseEvent | TouchEvent) {
  if (!editing.value) return
  cleanupGestures()
  beginGesture()
  rotating = true
  const rect = el.value!.getBoundingClientRect()
  const { clientX, clientY } = eventXY(e)
  rotateCenterX = rect.left + rect.width / 2
  rotateCenterY = rect.top + rect.height / 2
  rotateStartAngle = Math.atan2(clientY - rotateCenterY, clientX - rotateCenterX)
  rotateOrigR = ir.value
  document.addEventListener('mousemove', onRotate)
  document.addEventListener('mouseup', stopRotate)
  document.addEventListener('touchmove', onRotate, { passive: false })
  document.addEventListener('touchend', stopRotate)
}

function onRotate(e: MouseEvent | TouchEvent) {
  if (!rotating) return
  e.preventDefault()
  const { clientX, clientY } = eventXY(e)
  const angle = Math.atan2(clientY - rotateCenterY, clientX - rotateCenterX)
  const delta = angle - rotateStartAngle
  let deg = rotateOrigR + delta * (180 / Math.PI)
  if ((e as MouseEvent).shiftKey) deg = Math.round(deg / 15) * 15
  ir.value = Math.round(deg * 10) / 10
  applyToRegion()
}

function cleanupGestures() {
  isDragging = false
  resizing = false
  rotating = false
}

// Single press arms geometry editing. Whether it becomes a drag or just shows
// handles depends on the threshold in `onDrag`: a clean click *selects* (opens
// the properties panel), while a real drag only moves the box and never
// reopens the panel if the user had closed it.
function onMouseDown(e: MouseEvent) {
  e.preventDefault()
  clickIntent = true
  enterEdit()
  startDrag(e)
}

function onTouchStart(e: TouchEvent) {
  e.preventDefault()
  clickIntent = true
  enterEdit()
  startDrag(e)
}

onMounted(() => {
  syncFromValue()
  if (!el.value) return
  bindRegion()
  applyToRegion()
  // A dev-server remount replaces the host (and with it this overlay) while
  // the box was in geometry edit: the unmount handed the active-edit identity
  // over, so put the handles back up instead of dropping them for good.
  if (activeRectEditId.value === rectEditId.value) enterEdit()
})

onUnmounted(() => {
  // A remount mid-gesture must not leave the gate held: the pointer's mouseup
  // may never reach this (detached) overlay's listeners in time.
  releaseGesture()
  // keepActive: a remount unmounts this overlay and mounts a fresh one for the
  // same box; the identity must survive the swap (see onMounted).
  endOwnEdit(true)
})
</script>

<style scoped>
.sp-rect-overlay {
  pointer-events: auto;
  user-select: none;
  z-index: 10;
}
.sp-rect-overlay-editing {
  cursor: move;
  user-select: none;
  opacity: 0.85;
  z-index: 1000;
}
/* Not editing: invisible until hovered, so the underlying component stays
   uncluttered until the user signals intent. On hover we show a dashed outline,
   a soft glow and a "drag to edit" pill — the editability affordance. */
.sp-rect-overlay-peek {
  box-sizing: border-box;
  border: 1px dashed transparent;
  cursor: move;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.sp-rect-overlay-peek:hover {
  border-color: var(--sp-accent, #3b82f6);
  box-shadow:
    0 0 0 1px var(--sp-accent, #3b82f6),
    0 0 14px rgba(59, 130, 246, 0.35);
}
.sp-rect-overlay-peek::after {
  content: 'drag to edit';
  position: absolute;
  top: -1.7em;
  left: 0;
  font-size: 11px;
  line-height: 1;
  font-weight: 600;
  letter-spacing: 0.02em;
  font-family: var(--sp-font, system-ui, sans-serif);
  color: #fff;
  background: var(--sp-accent, #3b82f6);
  padding: 3px 7px;
  border-radius: 4px;
  pointer-events: none;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.15s ease;
}
.sp-rect-overlay-peek:hover::after {
  opacity: 1;
}
.sp-rect-overlay-ui {
  position: absolute;
  top: -16px;
  left: -16px;
  width: calc(100% + 32px);
  height: calc(100% + 32px);
  pointer-events: none;
  z-index: 1;
  overflow: visible;
}
.sp-rect-overlay-border {
  position: absolute;
  top: 16px; left: 16px; right: 16px; bottom: 16px;
  border: 2px dashed var(--sp-accent, #3b82f6);
  pointer-events: none;
}
.sp-rect-overlay-handle {
  position: absolute;
  width: 30px; height: 30px;
  background: var(--sp-bg-2, #fff);
  border: 3px solid var(--sp-accent, #3b82f6);
  border-radius: 3px;
  pointer-events: auto;
  z-index: 2;
}
.sp-handle-nw { top: 0; left: 0; cursor: nwse-resize; transform: translate(-50%, -50%); }
.sp-handle-n  { top: 0; left: 50%; cursor: ns-resize; transform: translate(-50%, -50%); }
.sp-handle-ne { top: 0; right: 0; cursor: nesw-resize; transform: translate(50%, -50%); }
.sp-handle-e  { top: 50%; right: 0; cursor: ew-resize; transform: translate(50%, -50%); }
.sp-handle-se { bottom: 0; right: 0; cursor: nwse-resize; transform: translate(50%, 50%); }
.sp-handle-s  { bottom: 0; left: 50%; cursor: ns-resize; transform: translate(-50%, 50%); }
.sp-handle-sw { bottom: 0; left: 0; cursor: nesw-resize; transform: translate(-50%, 50%); }
.sp-handle-w  { top: 50%; left: 0; cursor: ew-resize; transform: translate(-50%, -50%); }
.sp-rect-overlay-rotate-line {
  position: absolute;
  top: -34px; left: calc(75% - 1px);
  width: 2px; height: 46px;
  background: var(--sp-accent, #3b82f6);
  pointer-events: none;
}
.sp-rect-overlay-rotate-handle {
  position: absolute;
  top: -41px; left: calc(75% - 14px);
  width: 28px; height: 28px;
  border-radius: 50%;
  background: var(--sp-bg-2, #fff);
  border: 3px solid var(--sp-accent, #3b82f6);
  cursor: grab;
  pointer-events: auto;
  z-index: 2;
}
</style>
