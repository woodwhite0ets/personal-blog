<template>
  <div class="blog-page bk-page px-ai">
    <SiteNav>
      <template #search>
        <LogSearch base-path="/forum" />
      </template>
    </SiteNav>

    <LogHeader
      kicker="AI · INDEX"
      title="AI"
      sub="模型与项目·工具，两组入口。"
    />

    <main class="bk-wrap px-ai-main">
      <!-- 两组索引：名称 / 计数 / 链接都优先取 /api/ai/index 的 groups -->
      <nav class="px-ai-groups" aria-label="AI 分组">
        <router-link
          v-for="g in groupRows"
          :key="g.key"
          class="px-ai-row px-cut"
          :to="g.href"
        >
          <span class="px-ai-no px-meta" aria-hidden="true">{{ g.key === 'models' ? '01' : '02' }}</span>
          <span class="px-ai-body">
            <span class="px-ai-label">{{ g.label }}</span>
            <span class="px-ai-sub">{{ g.sub }}</span>
          </span>
          <span class="px-ai-count px-count" :class="{ 'is-pending': g.pending }">{{ g.countLabel }}</span>
          <PixelIcon name="arrow" class="px-ai-arrow" />
        </router-link>
      </nav>

      <p v-if="!indexReady" class="px-ai-note px-meta">
        AI 分组接口就绪前，模型组不显示数字；工具数取工具接口实时 total。
      </p>

      <!-- AI Daily 单独一块：只标当日条数，不并入工具数 -->
      <section class="px-daily" aria-labelledby="ai-daily">
        <header class="px-daily-head">
          <h2 id="ai-daily" class="px-daily-title">AI Daily</h2>
          <span class="px-daily-meta px-meta">
            <span v-if="dailyCountLabel">{{ dailyCountLabel }}</span>
            <span v-if="daily.date">{{ daily.date }}</span>
            <span>每日更新</span>
          </span>
        </header>

        <ul v-if="daily.items.length" class="px-daily-list">
          <li v-for="item in daily.items" :key="item.repo || item.name" class="px-daily-item">
            <span class="px-daily-rank px-meta">{{ pad(item.rank) }}</span>
            <router-link
              v-if="item.tool_slug"
              class="px-daily-body"
              :to="`/tools/${item.tool_slug}`"
            >
              <span class="px-daily-name">{{ item.name }}</span>
              <span class="px-daily-desc">{{ item.desc_zh || item.desc_en || item.repo }}</span>
            </router-link>
            <a
              v-else
              class="px-daily-body"
              :href="item.url"
              target="_blank"
              rel="noopener noreferrer"
            >
              <span class="px-daily-name">{{ item.name }}</span>
              <span class="px-daily-desc">{{ item.desc_zh || item.desc_en || item.repo }}</span>
            </a>
            <span class="px-daily-stat px-meta">
              <span v-if="item.star_gain">+{{ item.star_gain }}</span>
              <span v-if="item.language">{{ item.language }}</span>
            </span>
            <PixelIcon name="arrow" class="px-daily-arrow" />
          </li>
        </ul>
        <p v-else class="px-state">{{ loading ? '加载中…' : '今天还没有 AI 榜单。' }}</p>
      </section>
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import LogSearch from '../common/LogSearch.vue'
import PixelIcon from '../common/PixelIcon.vue'
import { fetchAiIndex, fetchAiTools, fetchDailyTop } from '../../utils/blogApi.js'

const indexGroups = ref([])
const indexReady = ref(false)
const realDaily = ref(null)
const toolsTotal = ref(null)
const daily = ref({ items: [], date: '' })
const loading = ref(true)

const FALLBACK = {
  models: { label: 'Models', href: '/ai/models', sub: '模型目录' },
  tools: { label: 'Projects · tools', href: '/ai/tools', sub: '工具库与今日项目' },
}

const groupRows = computed(() => ['models', 'tools'].map((key) => {
  const g = indexGroups.value.find((x) => x.key === key)
  const base = FALLBACK[key]
  // 模型组在契约就绪前不显示数字；工具组可先用工具接口的实时 total。
  let count = null
  if (g) count = g.count
  else if (key === 'tools') count = toolsTotal.value
  const pending = count == null
  return {
    key,
    // 组标题是大字，固定用英文；计数与链接仍取接口。
    label: base.label,
    href: g?.href || base.href,
    sub: base.sub,
    pending,
    countLabel: pending ? (key === 'models' ? '接口就绪中' : '—') : `${count} ${key === 'models' ? '个模型' : '个工具'}`,
  }
}))

const dailyCountLabel = computed(() => {
  if (realDaily.value) return `${realDaily.value.count} 条`
  return daily.value.items.length ? `${daily.value.items.length} 条` : ''
})

function pad(n) {
  const v = Number(n)
  return Number.isFinite(v) ? String(v).padStart(2, '0') : '—'
}

async function load() {
  loading.value = true
  const [idx, toolRes, dailyRes] = await Promise.all([
    fetchAiIndex(),
    fetchAiTools({ limit: 1 }).catch(() => null),
    fetchDailyTop(12),
  ])
  indexGroups.value = idx.groups
  indexReady.value = idx.ready
  realDaily.value = idx.daily
  toolsTotal.value = toolRes ? toolRes.total : null
  daily.value = dailyRes
  loading.value = false
}

onMounted(load)
</script>

<style scoped>
.px-ai-main { padding-top: 36px; padding-bottom: 80px; }

.px-ai-groups {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--line);
}
.px-ai-row {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto 20px;
  grid-template-areas: 'no body count arrow';
  align-items: center;
  column-gap: 18px;
  min-height: clamp(92px, 14svh, 124px);
  padding: 18px 14px 18px 8px;
  border-bottom: 1px solid var(--line);
  color: var(--text);
  text-decoration: none;
  transition: background-color var(--dur-hover) var(--ease-out), color var(--dur-hover) var(--ease-out);
}
.px-ai-row:hover,
.px-ai-row:focus-visible { background: rgba(255, 255, 255, 0.035); color: var(--ink); }
.px-ai-row:focus-visible { outline: 2px solid var(--signal); outline-offset: -3px; }
.px-ai-no { grid-area: no; color: var(--faint); }
.px-ai-body { grid-area: body; display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.px-ai-label {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(28px, 3.2vw, 44px);
  line-height: 1.1;
  color: var(--ink);
}
.px-ai-sub { font-family: var(--bk-mono); font-size: 11px; letter-spacing: 0.04em; color: var(--faint); }
.px-ai-count { grid-area: count; justify-self: end; font-size: 14px; color: var(--text); }
.px-ai-count.is-pending { color: var(--faint); }
.px-ai-arrow { grid-area: arrow; justify-self: end; color: var(--faint); transition: transform 160ms var(--ease-out), color 160ms var(--ease-out); }
.px-ai-row:hover .px-ai-arrow,
.px-ai-row:focus-visible .px-ai-arrow { color: var(--signal); transform: translateX(2px); }

.px-ai-note { margin: 12px 0 0; font-size: 10px; line-height: 1.7; color: var(--faint); }

.px-daily { margin-top: 48px; }
.px-daily-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 20px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}
.px-daily-title {
  margin: 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(22px, 2.2vw, 30px);
  color: var(--ink);
}
.px-daily-meta { display: flex; gap: 12px; flex-wrap: wrap; color: var(--faint); }
.px-daily-list { margin: 0; padding: 0; list-style: none; }
.px-daily-item {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto 16px;
  align-items: center;
  column-gap: 18px;
  min-height: 64px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.px-daily-rank { align-self: start; padding-top: 5px; color: var(--faint); }
.px-daily-body { display: flex; flex-direction: column; gap: 3px; min-width: 0; color: var(--text); text-decoration: none; }
.px-daily-body:hover .px-daily-name,
.px-daily-body:focus-visible .px-daily-name { color: var(--signal); }
.px-daily-body:focus-visible { outline: 2px solid var(--signal); outline-offset: 3px; }
.px-daily-name { font-size: 16px; line-height: 1.4; color: var(--ink); transition: color var(--dur-hover) var(--ease-out); }
.px-daily-desc {
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.px-daily-stat { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-size: 10px; color: var(--faint); white-space: nowrap; }
.px-daily-arrow { color: var(--faint); }
.px-daily-item:hover .px-daily-arrow { color: var(--signal); }
.px-state { margin: 18px 0 0; font-size: 13px; color: var(--text-secondary); }

@media (max-width: 720px) {
  .px-ai-main { padding-top: 26px; padding-bottom: 60px; }
  .px-ai-row { grid-template-columns: 28px minmax(0, 1fr) 16px; grid-template-areas: 'no body arrow' 'no count arrow'; row-gap: 3px; min-height: 88px; padding: 16px 2px; }
  .px-ai-count { justify-self: start; font-size: 12px; }
  .px-ai-arrow { grid-row: 1 / span 2; }
  .px-daily { margin-top: 36px; }
  .px-daily-item { grid-template-columns: 30px minmax(0, 1fr) 16px; column-gap: 12px; }
  .px-daily-stat { grid-column: 2; flex-direction: row; justify-content: flex-start; gap: 10px; }
  .px-daily-arrow { grid-column: 3; grid-row: 1 / span 2; }
}

@media (max-width: 480px) {
  .px-daily-item { grid-template-columns: 16px minmax(0, 1fr); row-gap: 3px; }
  .px-daily-arrow { display: none; }
  .px-daily-stat { grid-column: 2; }
}

@media (prefers-reduced-motion: reduce) {
  .px-ai-arrow, .px-daily-name { transition: none; }
  .px-ai-row:hover .px-ai-arrow { transform: none; }
}
html[data-motion='off'] .px-ai-arrow,
html[data-motion='off'] .px-daily-name { transition: none !important; }
html[data-motion='off'] .px-ai-row:hover .px-ai-arrow { transform: none; }
</style>
