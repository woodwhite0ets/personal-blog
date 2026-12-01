<template>
  <div class="blog-page bk-page">
    <SiteNav>
      <template #search>
        <LogSearch base-path="/blog" />
      </template>
    </SiteNav>

    <LogHeader kicker="ARCHIVE · INDEX" title="Archive" :sub="sub" />

    <main class="bk-wrap bk-archive-main">
      <div v-if="loading" class="bk-index" aria-hidden="true">
        <div v-for="n in 8" :key="n" class="bk-skeleton"><i></i><i></i></div>
      </div>

      <div v-else-if="error" class="bk-state bk-state-error" role="alert">
        {{ error }}<button type="button" class="bk-retry" @click="load">Retry</button>
      </div>

      <p v-else-if="!posts.length" class="bk-state">No posts yet.</p>

      <template v-else>
        <section v-for="group in grouped" :key="group.year" class="bk-year">
          <div class="bk-year-side">
            <span class="bk-year-num">{{ group.year }}</span>
            <span class="bk-year-count">{{ group.items.length }} {{ group.items.length === 1 ? 'post' : 'posts' }}</span>
          </div>
          <ul class="bk-index bk-year-list">
            <li v-for="p in group.items" :key="p.id" class="bk-index-item">
              <router-link class="bk-row" :to="`/post/${p.slug || p.id}`">
                <span class="bk-row-no">{{ archiveNo(total - p.idx) }}</span>
                <span class="bk-row-title">{{ p.title }}</span>
                <span class="bk-row-topic">{{ topicOf(p) }}</span>
                <span class="bk-row-meta">{{ metaLine(p) }}</span>
                <span class="bk-row-sub">{{ metaLine(p) }}</span>
              </router-link>
            </li>
          </ul>
        </section>
      </template>
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import LogSearch from '../common/LogSearch.vue'
import { fetchAllBlogPosts } from '../../utils/blogApi.js'
import { archiveNo, metaLine, topicOf } from '../../utils/format.js'

const posts = ref([])
const total = ref(0)
const loading = ref(true)
const error = ref('')

const sub = computed(() => (loading.value ? 'Every published post, indexed by year.' : `${total.value} posts, indexed by year.`))

// 归档按发布时间倒序；编号 001 是最早一篇，最新一篇编号最大
const grouped = computed(() => {
  const sorted = [...posts.value].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
  const map = new Map()
  sorted.forEach((p, idx) => {
    const year = String(p.date || '').slice(0, 4) || 'Unknown'
    if (!map.has(year)) map.set(year, [])
    map.get(year).push({ ...p, idx })
  })
  return [...map.entries()]
    .map(([year, items]) => ({ year, items }))
    .sort((a, b) => String(b.year).localeCompare(String(a.year)))
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await fetchAllBlogPosts({ force: true })
    posts.value = data.posts
    total.value = data.total || data.posts.length
  } catch (e) {
    error.value = e?.message ? `Couldn't load the archive: ${e.message}` : "Couldn't load the archive."
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.bk-archive-main { padding-top: 40px; padding-bottom: 72px; }
.bk-year {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
  column-gap: 36px;
  padding-bottom: 40px;
}
.bk-year-side {
  position: sticky;
  top: 84px;
  align-self: start;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 15px;
}
.bk-year-num {
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 26px;
  line-height: 1;
  letter-spacing: 0.04em;
  color: var(--ink);
}
.bk-year-count {
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: var(--faint);
}
.bk-year-list { border-top: 1px solid var(--line); }

@media (max-width: 720px) {
  .bk-year { grid-template-columns: minmax(0, 1fr); gap: 10px; padding-bottom: 30px; }
  .bk-year-side { position: static; flex-direction: row; align-items: baseline; gap: 12px; padding-top: 0; }
  .bk-year-num { font-size: 20px; }
}
</style>
