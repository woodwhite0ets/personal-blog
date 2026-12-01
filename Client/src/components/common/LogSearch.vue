<template>
  <div class="bk-search" :class="{ active }">
    <button class="bk-search-btn" type="button" aria-label="Search posts" title="Search" @click="toggle">
      <svg width="15" height="15" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <circle cx="7.8" cy="7.8" r="5.2" stroke="currentColor" stroke-width="1.4" />
        <path d="M11.7 11.7 15.4 15.4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
      </svg>
    </button>
    <input
      v-if="active"
      ref="inputRef"
      v-model="q"
      name="search"
      type="text"
      class="bk-search-input"
      :placeholder="placeholder"
      aria-label="Search posts"
      @keydown.escape="close"
      @keydown.enter="submit"
    />
  </div>
</template>

<script setup>
import { ref, nextTick, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const props = defineProps({
  // 搜索落在哪个列表页：首页 /blog，文章列表 /forum
  basePath: { type: String, default: '/blog' },
  placeholder: { type: String, default: 'Search posts…' },
})

const route = useRoute()
const router = useRouter()
const active = ref(false)
const q = ref('')
const inputRef = ref(null)

watch(() => route.query.search, (v) => { if (!active.value) q.value = String(v || '') })

function toggle() {
  active.value = !active.value
  if (active.value) {
    q.value = String(route.query.search || '')
    nextTick(() => inputRef.value?.focus())
  }
}
function close() {
  active.value = false
  q.value = ''
}
function submit() {
  const query = { ...route.query }
  const term = q.value.trim()
  if (term) query.search = term
  else delete query.search
  router.push({ path: props.basePath, query })
  active.value = false
}
</script>
