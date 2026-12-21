<template>
  <div class="sp-drag-layer">
    <div class="sp-drag-region" data-rect="box" :style="boxStyle">
      <slot />
    </div>
  </div>
</template>

<script setup>
// Positioned drag region — the client half of the `drag` plugin (see
// src/plugins/dragPlugin.ts and typst/slides-purryst/plugins/drag.typ).
// Replaces the legacy `#drag(...)`/`sp-drag` stack: the framework's rect
// overlay owns the gestures, so this is purely the rendered region.
//
// Layout follows the rect-region convention (same as `text-box`): the
// component root is a slide-filling layer (the clickable/selectable host the
// edit machinery tracks), and the positioned region inside is the
// `data-rect="box"` region the overlay paints and mirrors gestures onto. The
// `box` prop is the `x|y|w|h|rotate` design-px rect string, so panel edits
// and drags write back to the `#c("drag", box: …)` call.
import { computed } from 'vue'
import { parseRect, rectCss } from './rect'

const props = defineProps({
  box: { type: String, default: '100|100|400|120' },
})

// Non-numeric w/h fields pass through as `auto` (content-driven sizing — the
// legacy `sp-drag` convention some chunklets rely on); `parseRect`'s numeric
// fallback would otherwise flatten them to 200x100. The overlay's gesture
// math already treats them the same way.
const isNumeric = (s) => /^\d+\.?\d*$/.test((s ?? '').trim())

const boxStyle = computed(() => {
  const parts = props.box.split('|')
  const css = rectCss(parseRect(props.box))
  if (!isNumeric(parts[2])) css.width = 'auto'
  if (!isNumeric(parts[3])) css.height = 'auto'
  return css
})
</script>

<style scoped>
.sp-drag-layer {
  position: absolute;
  inset: 0;
  overflow: visible;
  /* the layer must not swallow clicks meant for the slide underneath */
  pointer-events: none;
}
.sp-drag-region {
  pointer-events: auto;
  user-select: none;
  /* legacy `sp-drag` stacking: drag boxes sit above ordinary slide content */
  z-index: 10;
}
</style>