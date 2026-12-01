<template>
  <header class="bk-head-field" data-pattern="halo">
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

defineProps({
  kicker: { type: String, default: '' },
  title: { type: String, required: true },
  sub: { type: String, default: '' },
})

// 星场由 App 里的 BlogBackdrop 统一画；这里只留 [data-pattern] 与圆盘位置，
// 让全局背景在页头合成同一枚像素标识。
const discRef = ref(null)
</script>
