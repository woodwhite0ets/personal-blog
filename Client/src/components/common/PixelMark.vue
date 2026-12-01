<template>
  <canvas ref="canvasRef" class="brand-mark-canvas" aria-hidden="true"></canvas>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { PIXEL_MARK, PIXEL_MARK_SIZE, RAMP } from '../../composables/useStarField.js'

// 首页 .bk-disc 里那枚像素标识的静态终态帧：同一份 MARK 位图，
// 只画一次、不起 rAF。顶栏/账户页挂这颗 canvas，CSS 负责点亮与柔光。
const canvasRef = ref(null)
const LEVEL_COLOR = [null, RAMP[2], RAMP[4], RAMP[6]]

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  const { w, h } = PIXEL_MARK_SIZE
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = w * dpr
  canvas.height = h * dpr
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(dpr, dpr)
  for (let y = 0; y < h; y++) {
    const row = PIXEL_MARK[y]
    for (let x = 0; x < w; x++) {
      const level = row.charCodeAt(x) - 48
      if (!level) continue
      ctx.fillStyle = LEVEL_COLOR[level] || LEVEL_COLOR[3]
      ctx.fillRect(x, y, 1, 1)
    }
  }
})
</script>
