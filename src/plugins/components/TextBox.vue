<template>
  <div class="sp-text-box-layer">
    <div class="sp-text-box" data-rect="box" :style="boxStyle">
      <span class="sp-text-box-label" :style="labelStyle">{{ text }}</span>
    </div>
  </div>
</template>

<script setup>
// Framework-grade positioned text box — the client half of the `text-box`
// plugin (see src/plugins/textBoxPlugin.ts and
// typst/slides-purryst/plugins/text-box.typ). Unlike `example/MessageBox.vue`
// (a runtime-dialect demo: no TS, no scoped styles, no imports), this is a
// build-time SFC compiled by Vite into the bundle, so it can import shared
// helpers (`./rect`) and use `<style scoped>`.
//
// Layout follows the rect-region convention: the component root is a
// slide-filling layer (the clickable/selectable host the edit machinery
// tracks), and the visible box inside it is the `data-rect="box"` region the
// drag overlay paints and mirrors gestures onto. The `box` prop is the
// `x|y|w|h|rotate` design-px rect string (same format as `sp-drag`'s `rbox`),
// so panel edits and drags write back to the `#c("text-box", box: …)` call.
import { computed } from 'vue'
import { parseRect, rectCss, px } from './rect'

const props = defineProps({
  box: { type: String, default: '100|100|400|120' },
  text: { type: String, default: 'Text box' },
  // Empty = theme default (var(--sp-text) / var(--sp-bg-2)).
  color: { type: String, default: '' },
  bg: { type: String, default: '' },
  fontSize: { type: [Number, String], default: 40 },
  radius: { type: [Number, String], default: 16 },
})

const boxStyle = computed(() => ({
  ...rectCss(parseRect(props.box)),
  background: props.bg || 'var(--sp-bg-2)',
  color: props.color || 'var(--sp-text)',
  borderRadius: px(props.radius),
}))

const labelStyle = computed(() => ({
  fontSize: px(props.fontSize),
}))
</script>

<style scoped>
.sp-text-box-layer {
  position: absolute;
  inset: 0;
  overflow: visible;
  /* the layer must not swallow clicks meant for the slide underneath */
  pointer-events: none;
}
.sp-text-box {
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding: 0 16px;
  line-height: 1.2;
  text-align: center;
  box-shadow: var(--sp-shadow-sm);
}
.sp-text-box-label {
  display: block;
}
</style>
