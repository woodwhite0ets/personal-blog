<template>
  <section class="bk-list">
    <div v-if="loading" class="bk-index" aria-hidden="true">
      <div v-for="n in 6" :key="n" class="bk-skeleton"><i></i><i></i></div>
    </div>

    <div v-else-if="error" class="bk-state bk-state-error" role="alert">
      {{ error }}<button type="button" class="bk-retry" @click="$emit('refresh')">Retry</button>
    </div>

    <p v-else-if="!posts.length" class="bk-state">{{ emptyText || 'No posts yet.' }}</p>

    <template v-else>
      <ul class="bk-index">
        <li v-for="(p, i) in posts" :key="p.id" class="bk-index-item">
          <router-link class="bk-row" :to="`/post/${p.slug || p.id}`">
            <span class="bk-row-no">{{ archiveNo(startNo - i) }}</span>
            <span class="bk-row-title">
              {{ p.title }}<span v-if="p.is_pinned" class="bk-pin">Pinned</span>
            </span>
            <span class="bk-row-topic">{{ topicOf(p) }}</span>
            <span class="bk-row-meta">{{ metaLine(p) }}</span>
            <span class="bk-row-sub">{{ metaLine(p) }}</span>
          </router-link>
        </li>
      </ul>

      <div v-if="hasMore" class="bk-load-more">
        <button type="button" class="bk-btn bk-btn-ghost" :disabled="loadingMore" @click="$emit('load-more')">
          {{ loadingMore ? 'Loading…' : 'More posts' }}
        </button>
      </div>
    </template>
  </section>
</template>

<script setup>
import { archiveNo, metaLine, topicOf } from '../../utils/format.js'

defineProps({
  posts: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
  error: { type: String, default: '' },
  hasMore: { type: Boolean, default: false },
  emptyText: { type: String, default: '' },
  // 列表第一篇的档案编号（按发布时间从新到旧倒序）
  startNo: { type: Number, default: 0 },
})

defineEmits(['load-more', 'refresh'])
</script>

<style scoped>
.bk-load-more { padding: 28px 0 0; }
.bk-load-more .bk-btn { width: 100%; }
.bk-pin {
  display: inline-block;
  margin-left: 10px;
  padding: 1px 6px;
  border: 1px solid var(--line);
  font-family: var(--bk-mono);
  font-size: 10px;
  line-height: 1.6;
  letter-spacing: 0.08em;
  color: var(--faint);
  vertical-align: 2px;
}
</style>
