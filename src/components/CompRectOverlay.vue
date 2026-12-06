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
// `kind:'rect'` controls (e.g. MessageBox's `box` *and* `badge`) gets one of
// these overlays drawn per rect control. It mirrors `<sp-drag>`'s move /
// resize / rotate gestures and overlay chrome, but is decoupled from that
// component: it stands *over* the region the prop's x|y|w|h|rotate describes,
// and every gesture commit writes the new value back through the descriptor
// `set-prop` path (`commitEditableElement` → optimistic in-place patch on the
// mounted instance + POST to the host's source line). Because it is driven by
// the descriptor rather than a template wrap, one component can expose several
// independent draggable rects.
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { getSlideScale } from '../composables/useChunklets'
import { rectString, eventXY, snapPx, snap20, DIR_CHANGES, RESIZE_DIRS } from '../composables/rectGesture'
import { siteOfElement, commitEditableElement, selectEditElement, type EditControl } from '../composables/useEditControls'
import {
  gestureStart, gestureEnd,
  registerDrag, unregisterDrag, selectDrag, exitDrag, isDragEditing, noteRetarget,
  type DragEntry,
} from '../composables/dragEditing'

const props = withDefaults(defineProps<{
  host: HTMLElement
  rectKey: string
  value: string
  editableIndex: number
  slide: number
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

const pxLocal = (n: number | string) =>
  typeof n === 'number' ? n + 'px' : /^\d+(\.\d+)?$/.test(n) ? n + 'px' : n

function applyToRegion() {
  if (!region) return
  region.style.position = 'absolute'
  region.style.left = pxLocal(ix.value)
  region.style.top = pxLocal(iy.value)
  region.style.width = pxLocal(iw.value)
  region.style.height = pxLocal(ih.value)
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

function enterEdit() {
  if (rectString(ix.value, iy.value, iw.value, ih.value, ir.value) !== lastSynced) syncFromValue()
  if (el.value) {
    if (iw.value === 'auto') iw.value = el.value.offsetWidth || 200
    if (ih.value === 'auto') ih.value = el.value.offsetHeight || 100
  }
  editing.value = true
  window.addEventListener('keydown', onNudgeKeydown)
}

function exitEdit() {
  editing.value = false
  window.removeEventListener('keydown', onNudgeKeydown)
  if (selfEntry.value) exitDrag(selfEntry.value)
}

function onNudgeKeydown(e: KeyboardEvent) {
  if (!editing.value) return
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
// optimistically patches the mounted component's prop in place (and records the
// pending write so a mid-flight remount is re-topped-up by the refresh
// reconciler), then POSTs to the host's source anchor.
function commit(keepEditing = false) {
  const newVal = rectString(ix.value, iy.value, iw.value, ih.value, ir.value)
  if (newVal === lastSynced) {
    if (!keepEditing) exitEdit()
    return
  }
  const site = siteOfElement(props.host)
  const control: EditControl = { key: props.rectKey, kind: 'rect', value: newVal, label: props.rectKey }
  commitEditableElement(props.host, site, control, newVal)
    .then(() => {
      lastSynced = newVal
    })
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

function commitGestureEnd() {
  commit(true)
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

const px = (n: number | string) =>
  typeof n === 'number' ? n + 'px' : /^\d+(\.\d+)?$/.test(n) ? n + 'px' : n

// --- move ---
let isDragging = false
let dragStartX = 0
let dragStartY = 0
let dragOrigX = 0
let dragOrigY = 0

function stopDrag() {
  if (!isDragging) return
  isDragging = false
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
  document.removeEventListener('touchmove', onDrag)
  document.removeEventListener('touchend', stopDrag)
  gestureEnd()
  commitGestureEnd()
}

function startDrag(e: MouseEvent | TouchEvent) {
  cleanupGestures()
  gestureStart()
  isDragging = true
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
  const dx = (clientX - dragStartX) / scale
  const dy = (clientY - dragStartY) / scale
  ix.value = snapPx(dragOrigX + dx)
  iy.value = snapPx(dragOrigY + dy)
  applyToRegion()
}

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
  gestureEnd()
  commitGestureEnd()
}

function startResize(e: MouseEvent | TouchEvent, dir: string) {
  if (!editing.value) return
  cleanupGestures()
  gestureStart()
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
  gestureEnd()
  commitGestureEnd()
}

function startRotate(e: MouseEvent | TouchEvent) {
  if (!editing.value) return
  cleanupGestures()
  gestureStart()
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

// --- registry / selection (mirrors `<sp-drag>`) ---
const selfEntry = ref<DragEntry | null>(null)

function onMouseDown(e: MouseEvent) {
  e.preventDefault()
  if (isDragEditing() && !editing.value && selfEntry.value) {
    selectDrag(selfEntry.value)
    noteRetarget()
  }
  // Single press starts editing immediately — no double-click needed. We also
  // select the host component so its properties panel opens, letting the same
  // click reach both the box geometry (overlay) and the component's other
  // props (text/color/…). If the press turns into a drag we move/commit as
  // usual; a bare click just enters edit mode with the handles shown.
  selectEditElement(props.host)
  enterEdit()
  startDrag(e)
}

function onTouchStart(e: TouchEvent) {
  e.preventDefault()
  if (isDragEditing() && !editing.value && selfEntry.value) {
    selectDrag(selfEntry.value)
    noteRetarget()
  }
  selectEditElement(props.host)
  enterEdit()
  startDrag(e)
}

onMounted(() => {
  syncFromValue()
  if (!el.value) return
  bindRegion()
  applyToRegion()
  selfEntry.value = {
    el: el.value,
    index: props.editableIndex,
    slide: props.slide,
    begin: enterEdit,
    saveAndEnd: () => commit(false),
  }
  registerDrag(selfEntry.value)
})

onUnmounted(() => {
  exitEdit()
  if (selfEntry.value) unregisterDrag(selfEntry.value.el)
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
