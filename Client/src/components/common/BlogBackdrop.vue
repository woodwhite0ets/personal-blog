<template>
  <canvas ref="fieldRef" class="blog-field" aria-hidden="true"></canvas>
</template>

<script setup>
import { ref } from 'vue'
import { useStarField } from '../../composables/useStarField.js'

// 博客非首页的固定星场：与首页同一套 useStarField / 色阶 / 密度，
// 只是不挂指针透镜与涟漪。页头用 .bk-head-disc 锚点画小号像素标；
// 站内跳转和文章页异步渲染都会换掉/补上锚点节点，useStarField 会跟着重新量。
const fieldRef = ref(null)
useStarField(null, fieldRef, null, {
  interactive: false,
  emblemMode: 'page',
  getRoot: () => document.getElementById('app'),
  getDisc: () => document.querySelector('.bk-head-disc'),
})
</script>

<style scoped>
.blog-field {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}
</style>
