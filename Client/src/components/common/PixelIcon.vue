<template>
  <!--
    16×16 像素图标：直接从站点 mark 的像素网格衍生（整数格、无抗锯齿）。
    不引入外部图标集；颜色跟随 currentColor。
  -->
  <svg
    class="px-icon"
    :class="`px-icon--${name}`"
    viewBox="0 0 16 16"
    :width="size"
    :height="size"
    fill="currentColor"
    shape-rendering="crispEdges"
    aria-hidden="true"
    focusable="false"
  >
    <rect
      v-for="(r, i) in rects"
      :key="i"
      :x="r[0]"
      :y="r[1]"
      :width="r[2]"
      :height="r[3]"
    />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  name: { type: String, default: 'arrow' },
  size: { type: Number, default: 16 },
})

// 每个图标都由 2px 整数格拼成，和 6px 星场网格同一套像素语言。
const ICONS = {
  // 右箭头：2px 竖干 + 阶梯箭头
  arrow: [
    [2, 7, 8, 2],
    [9, 5, 2, 2],
    [11, 7, 2, 2],
    [9, 9, 2, 2],
  ],
  // 便于「回到顶部 / 展开」复用
  'arrow-up': [
    [7, 2, 2, 10],
    [5, 4, 2, 2],
    [9, 4, 2, 2],
    [3, 6, 2, 2],
    [11, 6, 2, 2],
  ],
  'arrow-down': [
    [7, 4, 2, 10],
    [5, 10, 2, 2],
    [9, 10, 2, 2],
    [3, 8, 2, 2],
    [11, 8, 2, 2],
  ],
  // 像素点：用于状态 / 当前页
  dot: [[6, 6, 4, 4]],
  // 加号：新文章入口
  plus: [
    [7, 2, 2, 12],
    [2, 7, 12, 2],
  ],
}

const rects = computed(() => ICONS[props.name] || ICONS.arrow)
</script>
