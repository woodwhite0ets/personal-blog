<template>
  <div class="blog-page bk-page px-models">
    <SiteNav>
      <template #search>
        <LogSearch base-path="/forum" />
      </template>
    </SiteNav>

    <LogHeader
      kicker="AI · MODELS"
      title="Models"
      :sub="sub"
    />

    <main class="bk-wrap px-models-main">
      <router-link class="px-back px-meta" to="/ai">← AI 索引</router-link>

      <p v-if="!ready && !loading" class="px-placeholder px-cut">
        模型目录接口就绪中（<span class="px-mono">/api/ai/models</span>）。
        就绪后在这里分页列出全量模型；计数取 <span class="px-mono">/api/ai/index</span>。
      </p>

      <ul v-else-if="items.length" class="px-model-list">
        <li v-for="(m, i) in items" :key="m.model_id || m.id || m.name || i" class="px-model-item">
          <span class="px-model-no px-meta">{{ rowNo(i) }}</span>
          <span class="px-model-body">
            <span class="px-model-name">{{ modelName(m) }}</span>
            <span v-if="modelSub(m)" class="px-model-sub">{{ modelSub(m) }}</span>
          </span>
          <span class="px-model-meta px-meta">{{ modelMeta(m) }}</span>
        </li>
      </ul>
      <p v-else-if="loading" class="px-state">加载中…</p>
      <p v-else class="px-state">模型目录暂时为空。</p>

      <nav v-if="ready && totalPages > 1" class="px-pager" aria-label="模型分页">
        <button
          type="button"
          class="px-btn px-cut"
          :disabled="page <= 1 || loading"
          @click="goPage(page - 1)"
        >上一页</button>
        <span class="px-pager-info px-meta">{{ page }} / {{ totalPages }}</span>
        <button
          type="button"
          class="px-btn px-cut"
          :disabled="page >= totalPages || loading"
          @click="goPage(page + 1)"
        >下一页</button>
      </nav>
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import LogSearch from '../common/LogSearch.vue'
import { fetchAiIndex, fetchAiModelIndex } from '../../utils/blogApi.js'

const route = useRoute()
const router = useRouter()

const items = ref([])
const ready = ref(false)
const total = ref(0)
const page = ref(1)
const totalPages = ref(1)
const loading = ref(true)
const indexCount = ref(null)

const PER_PAGE = 50

const sub = computed(() => {
  if (!ready.value) return '模型目录接口就绪中。'
  const n = indexCount.value == null ? total.value : indexCount.value
  return `共 ${n} 个模型，每页 ${PER_PAGE} 个。`
})

function modelName(m) {
  return m?.name || m?.model_id || m?.id || '未命名模型'
}
function modelSub(m) {
  const id = m?.model_id || m?.id
  if (!id || id === modelName(m)) return ''
  return id
}
function modelMeta(m) {
  const ctx = Number(m?.context_length)
  if (ctx) return `${ctx} ctx`
  if (typeof m?.context === 'number') return `${m.context} ctx`
  return ''
}
function rowNo(i) {
  return String((page.value - 1) * PER_PAGE + i + 1).padStart(3, '0')
}

async function load(target = 1) {
  loading.value = true
  const [idx, res] = await Promise.all([
    fetchAiIndex(),
    fetchAiModelIndex({ page: target, perPage: PER_PAGE }),
  ])
  const modelsGroup = idx.groups.find((g) => g.key === 'models')
  indexCount.value = modelsGroup ? modelsGroup.count : null
  items.value = res.items
  ready.value = res.ready
  total.value = res.total
  page.value = res.page || target
  totalPages.value = res.totalPages || 1
  loading.value = false
}

async function goPage(n) {
  if (n < 1 || n > totalPages.value || loading.value) return
  await router.replace({ query: n > 1 ? { page: String(n) } : {} })
  await load(n)
  window.scrollTo({ top: 0, behavior: 'auto' })
}

onMounted(() => {
  const q = Number(route.query.page)
  load(Number.isFinite(q) && q > 0 ? q : 1)
})
</script>

<style scoped>
.px-models-main { padding-top: 26px; padding-bottom: 80px; }
.px-back { display: inline-block; margin-bottom: 20px; color: var(--faint); text-decoration: none; }
.px-back:hover { color: var(--ink); }

.px-placeholder {
  margin: 0;
  padding: 20px 18px;
  border: 1px solid var(--line);
  background: rgba(255, 255, 255, 0.02);
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-secondary);
}
.px-mono { font-family: var(--bk-mono); font-size: 12px; color: var(--text); }

.px-model-list { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--line); }
.px-model-item {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr) auto;
  align-items: center;
  column-gap: 18px;
  min-height: 60px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}
.px-model-no { color: var(--faint); }
.px-model-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.px-model-name { font-size: 15.5px; line-height: 1.4; color: var(--ink); }
.px-model-sub {
  font-family: var(--bk-mono);
  font-size: 11px;
  line-height: 1.5;
  color: var(--faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.px-model-meta { color: var(--faint); white-space: nowrap; }

.px-pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  margin-top: 26px;
}
.px-pager .px-btn { min-height: 36px; padding: 0 14px; font-size: 12px; }
.px-pager .px-btn:disabled { opacity: 0.4; cursor: default; }
.px-pager-info { color: var(--faint); }

.px-state { margin: 18px 0 0; font-size: 13px; color: var(--text-secondary); }

@media (max-width: 560px) {
  .px-models-main { padding-top: 20px; padding-bottom: 60px; }
  .px-model-item { grid-template-columns: 42px minmax(0, 1fr); row-gap: 2px; }
  .px-model-meta { grid-column: 2; }
}
</style>
