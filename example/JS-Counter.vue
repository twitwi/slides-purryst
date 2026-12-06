<template>
  <div class="js-demo-counter">
    <p>JS Counter: <strong>{{ count }}</strong></p>
    <div class="js-demo-counter-btns">
      <button @click="increment">+</button>
      <button @click="decrement">-</button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({ initial: { type: Number, default: 0 } })
const count = ref(props.initial)

function increment() { count.value++ }
function decrement() { count.value-- }
</script>

<!--
  Per-tag default edit-control spec. This is merged client-side into every
  instance of <js-counter>, so the live panel can edit `initial` even where a
  deck only writes `<js-counter :initial="…">` with no per-instance descriptor.
-->
<sp-edit>
{
  initial: {
    kind: 'number',
    min: 0,
    max: 100,
    step: 1,
    label: 'Initial value',
  },
}
</sp-edit>

<style>
.js-demo-counter { display: inline-block; font-family: sans-serif; }
.js-demo-counter-btns { display: flex; gap: 0.5rem; margin-top: 0.5rem; }
.js-demo-counter-btns button {
  font-size: 1.5rem; padding: 0.5rem 1.2rem;
  border: 2px solid #3b82f6; background: #1e293b; color: #e2e8f0;
  border-radius: 8px; cursor: pointer; min-width: 3rem;
}
.js-demo-counter-btns button:hover { background: #3b82f6; color: #fff; }
</style>
