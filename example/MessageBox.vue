<template>
  <div class="sp-message-box-layer">
    <div class="sp-message-box-region" data-rect="box" :style="boxStyle">
      <span class="sp-message-box-label" :style="labelStyle">{{ text }}</span>
    </div>
    <div v-if="badgeText" class="sp-message-box-region sp-message-box-badge" data-rect="badge" :style="badgeStyle">
      {{ badgeText }}
    </div>
  </div>
</template>

<script setup>
// A demo custom component that exposes **two** independent, on-slide draggable
// rect controls (`box` and `badge`) plus a few tunable style props, all driven
// by the descriptor editor. No `<style scoped>`, no TypeScript: this compiles
// at runtime in the browser like every custom SFC.
//
// WindowsEdit story: while authoring, the framework draws drag-handle overlays
// over the `box` and `badge` regions (found via `data-rect`, whose value is the
// prop/control key). Dragging/resizing/rotating a handle writes the new
// x|y|w|h|rotate back to the component's prop optimistically (live-follow via
// the region's inline style) and, on gesture end, POSTs a `set-prop` so the
// source `<message-box :box="…" :badge="…">` is updated in place.
import { computed } from 'vue'

const props = defineProps({
  box: { type: String, default: '' },
  badge: { type: String, default: '' },
  text: { type: String, default: 'Message' },
  badgeText: { type: String, default: '!' },
  color: { type: String, default: '#111' },
  badgeColor: { type: String, default: '#111' },
  bg: { type: String, default: '#fdece0' },
  badgeBg: { type: String, default: '#b45309' },
  fontSize: { type: Number, default: 24 },
  fontSizeString: { type: String, default: '' },
})

function px(v) {
  if (typeof v === 'number') return v + 'px'
  if (/^\d+(\.\d+)?$/.test(String(v))) return v + 'px'
  return v
}

function rectStyle(raw, fallbackBg, fallbackColor) {
  const parts = (raw || '').split('|')
  const x = px(parts[0] || '0')
  const y = px(parts[1] || '0')
  const w = px(parts[2] || '200')
  const h = px(parts[3] || '100')
  const r = parseFloat(parts[4] || '0')
  return {
    position: 'absolute',
    left: x,
    top: y,
    width: w,
    height: h,
    transform: r ? `rotate(${r}deg)` : undefined,
  }
}

const boxStyle = computed(() => ({
  ...rectStyle(props.box, '#fdece0', '#111'),
  background: props.bg || '#fdece0',
  color: props.color || '#111',
  borderRadius: '10px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxSizing: 'border-box',
}))

const badgeStyle = computed(() => ({
  ...rectStyle(props.badge, '#b45309', '#fff'),
  background: props.badgeBg || '#b45309',
  color: props.badgeColor,
  borderRadius: '8px',
  display: props.badge ? 'flex' : 'none',
  alignItems: 'center',
  justifyContent: 'center',
  boxSizing: 'border-box',
  fontWeight: 700,
}))

const labelStyle = computed(() => {
  const n = props.fontSize
  return {
    fontSize: props.fontSizeString || Number.isFinite(n) ? n + 'px' : undefined,
    lineHeight: 1.2,
    textAlign: 'center',
    padding: '0 12px',
  }
})
</script>

<style>
.sp-message-box-layer {
  position: absolute;
  inset: 0;
  overflow: visible;
  pointer-events: none;
}
.sp-message-box-region {
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.14);
  font-family: system-ui, -apple-system, sans-serif;
}
.sp-message-box-label {
  display: block;
}
.sp-message-box-badge {
  min-width: 24px;
}
</style>

<!-- Per-tag default edit-control descriptor. Declares the two draggable rect
     controls (`box`, `badge`) plus style controls. This is merged into every
     instance so the panel + on-slide rect overlays know what to expose. -->
<sp-edit>
{
  box: { kind: 'rect', label: 'box' },
  text: { kind: 'string', label: 'text' },
  color: { kind: 'color', label: 'text color' },
  bg: { kind: 'color', label: 'background' },
  badge: { kind: 'rect', label: 'badge' },
  badgeText: { kind: 'string', label: 'badge text' },
  badgeColor: { kind: 'color', label: 'badge text color' },
  badgeBg: { kind: 'color', label: 'badge background' },
  fontSize: { kind: 'range', min: 10, max: 100, step: 1, label: 'font size (px)' },
  fontSizeString: { kind: 'string', label: 'font size (free)' },
}
</sp-edit>
