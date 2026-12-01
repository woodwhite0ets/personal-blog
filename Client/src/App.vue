<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from './stores/auth.js'
import BlogBackdrop from './components/common/BlogBackdrop.vue'
import { isBlogDarkPath } from './utils/theme.js'

const { fetchMe } = useAuth()
const route = useRoute()

// /blog 首页自己挂交互星场；其余博客路由共用这一层固定背景。
const showBlogField = computed(() => isBlogDarkPath(route.path) && route.path !== '/blog')

// 外壳文案跟随站点语言：博客域全英文，公司域保持原文案不动。
const isBlog = computed(() => isBlogDarkPath(route.path))

// 滚动进度线由 CSS scroll-driven 动画驱动（见 style.css .scroll-progress）；
// 「回到顶部」按钮的显隐用 IntersectionObserver 观察顶部哨兵，不再监听 scroll。
const showTop = ref(false)
let topObserver = null

function backToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  fetchMe()
  const sentinel = document.getElementById('scroll-sentinel')
  if (sentinel) {
    topObserver = new IntersectionObserver(([entry]) => { showTop.value = !entry.isIntersecting })
    topObserver.observe(sentinel)
  }
})
onUnmounted(() => { if (topObserver) topObserver.disconnect() })
</script>

<template>
  <div id="app">
    <a href="#main-content" class="skip-link">{{ isBlog ? 'Skip to content' : '跳到主内容' }}</a>
    <div class="scroll-progress" aria-hidden="true"></div>
    <BlogBackdrop v-if="showBlogField" :key="route.path" />
    <div id="scroll-sentinel" aria-hidden="true"></div>
    <main id="main-content" tabindex="-1">
      <router-view v-slot="{ Component }">
        <transition name="router-fade" mode="out-in">
          <component :is="Component" :key="$route.path" />
        </transition>
      </router-view>
    </main>
    <button
      class="back-to-top"
      :class="{ visible: showTop }"
      @click="backToTop"
      :title="isBlog ? 'Back to top' : '回到顶部'"
      :aria-label="isBlog ? 'Back to top' : '回到顶部'"
    >
      <span class="btt-arrow">↑</span>
    </button>
  </div>
</template>
