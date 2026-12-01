<template>
  <div class="blog-page bk-page">
    <SiteNav />

    <template v-if="detail">
      <main class="bk-wrap nt-main nt-detail">
        <p class="nt-back">
          <router-link class="bk-link" :to="{ path: '/notes' }">← 笔记索引</router-link>
        </p>
        <p class="bk-kicker">NOTE</p>
        <h1 class="nt-detail-title">{{ detail.title }}</h1>
        <p class="nt-detail-meta">
          <span class="nt-project">{{ detail.project }}</span>
          <time>{{ detail.updated }}</time>
          <span v-if="detail.tags?.length" class="nt-detail-tags">{{ detail.tags.join(' · ') }}</span>
        </p>
        <div class="nt-detail-body post-content markdown-body" v-html="detailHtml"></div>
        <p class="nt-detail-note">这条笔记来自我的本地知识库，正文里的内网地址、绝对路径和凭据在生成时已替换成占位符。</p>
      </main>
    </template>

    <template v-else>
      <LogHeader
        kicker="NOTES · INDEX"
        title="Notes"
        :sub="`写项目时留下的结论、坑和判断，一共 ${total} 条。这里只放标题和一句话摘要，正文里有内网地址、路径和命令，留在自己的机器上。`"
      />

      <main class="bk-wrap nt-main">
        <div class="nt-toolbar">
          <div class="nt-filters" role="group" aria-label="按项目筛选">
            <button
              v-for="p in ['全部'].concat(projects)" :key="p" type="button"
              class="nt-filter" :class="{ active: activeProject === (p === '全部' ? '' : p) }"
              @click="activeProject = (p === '全部' ? '' : p)"
            >{{ p }}</button>
          </div>
          <label class="nt-search">
            <span class="sr-only">在标题和摘要里搜索</span>
            <input v-model="keyword" name="q" type="search" placeholder="搜标题或摘要" />
          </label>
        </div>

        <p class="nt-status">
          <span v-if="generatedAt">更新于 {{ generatedAt.slice(0, 10) }}</span>
          <span v-if="loading">加载中…</span>
          <span v-else>共 {{ filtered.length }} 条</span>
        </p>

        <div v-if="!loading && filtered.length === 0" class="bk-state">
          <template v-if="keyword || activeProject">这个筛选下没有笔记，换个关键词或清空筛选试试。</template>
          <template v-else>
            我这里暂时没有公开的笔记。写项目时留下的结论还在本机知识库里，公开的只有文章。
            <router-link class="bk-link" to="/forum">去看文章 →</router-link>
          </template>
        </div>

        <ul v-else class="bk-index nt-list">
          <li v-for="(n, i) in filtered" :key="n.path" class="bk-index-item">
            <router-link class="bk-row nt-row" :to="{ path: '/notes', query: { p: n.path } }">
              <span class="bk-row-no">{{ String(filtered.length - i).padStart(3, '0') }}</span>
              <span class="bk-row-title">{{ n.title }}</span>
              <span class="bk-row-topic">{{ n.project }}</span>
              <span class="bk-row-meta">{{ n.updated }}</span>
              <span class="bk-row-sub">
                {{ n.project }} · {{ n.updated }}<template v-if="n.summary"> · {{ n.summary }}</template>
              </span>
            </router-link>
          </li>
        </ul>
      </main>
    </template>

    <SiteFooter />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import { renderMarkdown } from '../../utils/markdown.js'

const route = useRoute()
const detail = ref(null)
const detailHtml = computed(() => (detail.value ? renderMarkdown(detail.value.body || '', { demoteH1: true, dark: true }) : ''))

async function loadDetail(p) {
  if (!p) { detail.value = null; return }
  try {
    const res = await fetch(`/api/notes/detail?path=${encodeURIComponent(p)}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    detail.value = await res.json()
    window.scrollTo({ top: 0 })
  } catch (err) {
    console.error('笔记详情加载失败:', err)
    detail.value = null
  }
}

watch(() => route.query.p, (v) => loadDetail(String(v || '')))
onMounted(() => loadDetail(String(route.query.p || '')))

const notes = ref([])
const projects = ref([])
const total = ref(0)
const generatedAt = ref('')
const loading = ref(true)
const activeProject = ref('')
const keyword = ref('')

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return notes.value.filter((n) => {
    if (activeProject.value && n.project !== activeProject.value) return false
    if (!kw) return true
    return `${n.title} ${n.summary} ${(n.tags || []).join(' ')}`.toLowerCase().includes(kw)
  })
})

onMounted(async () => {
  try {
    const res = await fetch('/api/notes')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    notes.value = data.notes || []
    projects.value = data.projects || []
    total.value = data.total ?? notes.value.length
    generatedAt.value = data.generatedAt || ''
  } catch (err) {
    console.error('笔记索引加载失败:', err)
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.nt-main { padding-top: 34px; padding-bottom: 76px; }

.nt-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 18px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}
.nt-filters { display: flex; flex-wrap: wrap; gap: 4px 16px; }
.nt-filter {
  appearance: none;
  padding: 3px 0;
  border: 0;
  border-bottom: 1px solid transparent;
  background: none;
  font: inherit;
  font-size: 12px;
  color: var(--text-secondary);
  cursor: pointer;
}
.nt-filter:hover { color: var(--ink); }
.nt-filter.active { color: var(--ink); border-bottom-color: var(--accent); }
.nt-search input {
  width: 220px;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: 0;
  background: var(--panel);
  color: var(--text);
  font: inherit;
  font-size: 12px;
  outline: none;
}
.nt-search input::placeholder { color: var(--faint); }
.nt-search input:focus { border-color: var(--border-strong); }

.nt-status {
  margin: 14px 0 0;
  font-family: var(--bk-mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--faint);
  display: flex;
  gap: 16px;
}
.nt-list { margin-top: 12px; }
.nt-row { align-items: start; }
.nt-row .bk-row-title { display: block; }
.nt-row .bk-row-no,
.nt-row .bk-row-topic,
.nt-row .bk-row-meta { padding-top: 6px; }
.nt-row .bk-row-meta { font-size: 11px; }

.nt-back { margin: 0 0 28px; font-size: 13px; }
.nt-detail { max-width: 760px; }
.nt-detail-title {
  margin: 12px 0 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(32px, 4vw, 44px);
  line-height: 1.35;
  letter-spacing: 0.02em;
  color: var(--ink);
  text-wrap: balance;
}
.nt-detail-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
  margin: 16px 0 30px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
  font-family: var(--bk-mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--faint);
}
.nt-project { color: var(--text-secondary); }
.nt-detail-body { font-size: 17px; }
.nt-detail-note {
  margin: 44px 0 0;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  font-size: 12px;
  line-height: 1.8;
  color: var(--faint);
}
.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0;
}

@media (max-width: 720px) {
  .nt-main { padding-top: 22px; }
  .nt-search { width: 100%; }
  .nt-search input { width: 100%; }
  .nt-row .bk-row-topic,
  .nt-row .bk-row-meta { display: none; }
  .nt-row .bk-row-sub { display: block; }
}
</style>
