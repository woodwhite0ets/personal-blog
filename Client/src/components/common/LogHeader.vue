<template>
  <header ref="rootRef" class="bk-head-field" data-pattern="halo">
    <canvas ref="fieldRef" class="bk-field" aria-hidden="true"></canvas>
    <div class="bk-wrap bk-head-inner">
      <div class="bk-head-text">
        <p class="bk-kicker">{{ kicker }}</p>
        <h1 class="bk-h1 bk-head-title">{{ title }}</h1>
        <p v-if="sub" class="bk-lead bk-head-sub">{{ sub }}</p>
      </div>
      <div ref="discRef" class="bk-head-disc" aria-hidden="true"></div>
    </div>
  </header>
</template>

<script setup>
import { ref } from 'vue'
import { useStarField } from '../../composables/useStarField.js'

defineProps({
  kicker: { type: String, default: '' },
  title: { type: String, required: true },
  sub: { type: String, default: '' },
})

// 列表页：星场只画在页头这一段，不挂指针透镜/涟漪（interactive: false）
const rootRef = ref(null)
const fieldRef = ref(null)
const discRef = ref(null)
useStarField(rootRef, fieldRef, discRef, { interactive: false, bounded: true })
</script>
