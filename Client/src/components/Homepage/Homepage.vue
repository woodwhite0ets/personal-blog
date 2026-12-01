<template>
  <div ref="homeRef" class="blog-page bk-page bk-home">
    <!-- 星场只在页头出现一次：canvas 固定铺在视口底，页头以下落到区段外即地面色 -->
    <canvas ref="fieldRef" class="bk-field" aria-hidden="true"></canvas>

    <SiteNav>
      <template #search>
        <LogSearch base-path="/forum" />
      </template>
    </SiteNav>

    <main>
      <!-- ============ 页头：星场 + 入场，只此一次 ============ -->
      <section class="bk-hero" data-pattern="halo">
        <div class="bk-wrap">
          <div class="bk-hero-grid">
            <div class="bk-hero-text">
              <p class="bk-kicker bk-rise">观测日志 · {{ year }}</p>
              <p class="bk-hero-brand bk-rise">木白智能</p>
              <h1 class="bk-h1 bk-rise">技术日志</h1>
              <p class="bk-lead bk-rise">做系统、训模型、把 AI 落到具体业务里。</p>
            </div>
            <div ref="discRef" class="bk-disc" aria-hidden="true"></div>
          </div>

          <!-- 最新一篇 -->
          <div v-if="latest" class="bk-latest bk-rise">
            <div class="bk-latest-body">
              <p class="bk-kicker">最新一篇</p>
              <router-link class="bk-latest-title" :to="`/post/${latest.slug || latest.id}`">{{ latest.title }}</router-link>
              <p class="bk-latest-meta">
                <span class="bk-mono">{{ metaLine(latest) }}</span>
                <span v-if="latest.is_pinned" class="bk-pin">置顶</span>
                <span v-if="latest.tag" class="bk-latest-tag">{{ latest.tag }}</span>
              </p>
            </div>
            <div class="bk-latest-actions">
              <router-link class="bk-btn" :to="`/post/${latest.slug || latest.id}`">读文章</router-link>
              <router-link class="bk-btn bk-btn-ghost" to="/tools">看工具</router-link>
            </div>
          </div>
          <div v-else-if="loading" class="bk-latest bk-latest--skeleton" aria-hidden="true">
            <div class="bk-latest-body">
              <i class="sk-bar short"></i>
              <i class="sk-bar"></i>
              <i class="sk-bar tiny"></i>
            </div>
          </div>

          <p class="bk-facts-line bk-rise">
            <span>{{ loading ? '…' : `已发布 ${total} 篇` }}</span>
            <i aria-hidden="true"></i>
            <span v-if="stats.uptimeDays">主机已运行 {{ stats.uptimeDays }} 天</span>
            <span v-else>自建工作站</span>
          </p>
        </div>
      </section>

      <!-- 页头以下：纯排版，不再有星场/网格 -->
      <div class="bk-below">
        <div class="bk-wrap">
          <!-- ============ 最近 ============ -->
          <section class="bk-sec" aria-labelledby="bk-recent">
            <div class="bk-sec-head">
              <p id="bk-recent" class="bk-kicker">最近</p>
              <router-link class="bk-more" to="/forum">全部文章 →</router-link>
            </div>
            <div v-if="loading" class="bk-index" aria-hidden="true">
              <div v-for="n in 6" :key="n" class="bk-skeleton"><i></i><i></i></div>
            </div>
            <div v-else-if="error" class="bk-state bk-state-error">
              {{ error }}<button type="button" class="bk-retry" @click="load">重试</button>
            </div>
            <ul v-else-if="recent.length" class="bk-index">
              <li v-for="(p, i) in recent" :key="p.id" class="bk-index-item">
                <router-link class="bk-row" :to="`/post/${p.slug || p.id}`">
                  <span class="bk-row-no">{{ archiveNo(total - i) }}</span>
                  <span class="bk-row-title">{{ p.title }}<span v-if="p.is_pinned" class="bk-pin">置顶</span></span>
                  <span class="bk-row-topic">{{ topicOf(p) }}</span>
                  <span class="bk-row-meta">{{ metaLine(p) }}</span>
                  <span class="bk-row-sub">{{ metaLine(p) }}</span>
                </router-link>
              </li>
            </ul>
            <p v-else class="bk-state">还没有已发布的文章。</p>
          </section>

          <!-- ============ 系列 ============ -->
          <section v-if="series.length" class="bk-sec" aria-labelledby="bk-series">
            <div class="bk-sec-head">
              <p id="bk-series" class="bk-kicker">系列</p>
            </div>
            <ul class="bk-index">
              <li v-for="s in series" :key="s.name" class="bk-index-item">
                <router-link class="bk-row bk-row--series" :to="`/series/${encodeURIComponent(s.name)}`">
                  <span class="bk-row-no">{{ String(s.post_count).padStart(2, '0') }}</span>
                  <span class="bk-row-title">{{ s.name }}</span>
                  <span class="bk-row-topic">{{ s.post_count }} 篇</span>
                  <span class="bk-row-meta">查看 →</span>
                  <span class="bk-row-sub">{{ s.post_count }} 篇 · 系列</span>
                </router-link>
              </li>
            </ul>
          </section>

          <!-- ============ 主题 ============ -->
          <section v-if="tags.length" class="bk-sec" aria-labelledby="bk-topics">
            <div class="bk-sec-head">
              <p id="bk-topics" class="bk-kicker">主题</p>
              <router-link class="bk-more" to="/tags">全部主题 →</router-link>
            </div>
            <div class="bk-topics">
              <router-link
                v-for="t in tags"
                :key="t.name"
                class="bk-topic"
                :to="`/forum?tag=${encodeURIComponent(t.name)}`"
              >
                <span class="bk-topic-name">{{ t.name }}</span>
                <span class="bk-topic-n">{{ t.post_count }}</span>
              </router-link>
            </div>
          </section>

          <!-- ============ 今日 AI 榜单（无数据整块隐藏） ============ -->
          <section v-if="daily.items.length" class="bk-sec" aria-labelledby="bk-daily">
            <div class="bk-sec-head">
              <p id="bk-daily" class="bk-kicker">今日 AI 榜单</p>
              <router-link class="bk-more" to="/ai-daily">完整榜单 →</router-link>
            </div>
            <AiDailySnippet :items="daily.items" :date="daily.date" />
          </section>

          <!-- ============ 工具精选 ============ -->
          <section class="bk-sec" aria-labelledby="bk-tools">
            <div class="bk-sec-head">
              <p id="bk-tools" class="bk-kicker">工具精选</p>
              <router-link class="bk-more" to="/tools">全部工具 →</router-link>
            </div>
            <ul class="bk-tool-list">
              <li v-for="(t, i) in toolSlots" :key="t?.slug || `slot-${i}`">
                <router-link v-if="t" class="bk-tool" :to="`/tools/${t.slug}`">
                  <span class="bk-tool-no">{{ String(i + 1).padStart(2, '0') }}</span>
                  <span class="bk-tool-name">{{ t.name }}</span>
                  <span class="bk-tool-cat">{{ t.category_label || t.category || '' }}</span>
                </router-link>
                <span v-else class="bk-tool bk-tool--empty">
                  <span class="bk-tool-no">{{ String(i + 1).padStart(2, '0') }}</span>
                  <span class="bk-tool-name">待收录</span>
                  <span class="bk-tool-cat">—</span>
                </span>
              </li>
            </ul>
          </section>

          <!-- ============ 运行事实 ============ -->
          <section class="bk-sec bk-facts" aria-label="运行事实">
            <span class="bk-fact"><span class="bk-fact-k">{{ stats.scoped ? '文章' : '全站文章' }}</span><span class="bk-fact-v">{{ stats.scoped ? total : stats.posts }}</span></span>
            <span class="bk-fact"><span class="bk-fact-k">{{ stats.scoped ? '阅读' : '全站阅读' }}</span><span class="bk-fact-v">{{ fmtNum(stats.views) }}</span></span>
            <span class="bk-fact"><span class="bk-fact-k">主机已运行</span><span class="bk-fact-v">{{ stats.uptimeDays || '—' }} 天</span></span>
            <span class="bk-fact"><span class="bk-fact-k">上次采集</span><span class="bk-fact-v">{{ stats.lastDaily || '—' }}</span></span>
          </section>

          <!-- ============ 关于 ============ -->
          <section class="bk-sec bk-about" aria-labelledby="bk-about">
            <p id="bk-about" class="bk-kicker">关于</p>
            <div class="bk-about-row">
              <p class="bk-about-text">
                木白智能，一个人负责的 AI 应用交付。这份日志记录做系统、训模型与把 AI
                接进业务时的工程判断，不写产品软文。
              </p>
              <router-link class="bk-more" to="/about">关于 →</router-link>
            </div>
          </section>
        </div>
      </div>
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogSearch from '../common/LogSearch.vue'
import AiDailySnippet from './AiDailySnippet.vue'
import { useStarField } from '../../composables/useStarField.js'
import {
  fetchBlogIndex, fetchAllBlogPosts, fetchPublishedTags, fetchStats, fetchFeaturedTools,
  fetchSeries, fetchDailyTop,
} from '../../utils/blogApi.js'
import { fmtNum, metaLine, archiveNo, topicOf } from '../../utils/format.js'

const year = new Date().getFullYear()

const posts = ref([])
const tags = ref([])
const stats = ref({ views: 0, uptimeDays: 0, lastDaily: null, scoped: false })
const tools = ref([])
const series = ref([])
const daily = ref({ items: [], date: '' })
const total = ref(0)
const loading = ref(true)
const error = ref('')

// hero 取第一条非置顶（sort=latest 后端会把置顶排在最前，前端不重排列表）
const latest = computed(() => posts.value.find((p) => !p.is_pinned) || posts.value[0] || null)
const recent = computed(() => posts.value.slice(0, 6))

// featured 不足 6 个补空位（占位不点、不报错）
const toolSlots = computed(() => {
  const list = tools.value.slice(0, 6)
  while (list.length < 6) list.push(null)
  return list
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    // Hero + 最新列表共用这一次请求；「已发布 N 篇」只用它的 total
    const index = await fetchBlogIndex({ page: 1, perPage: 6, sort: 'latest' })
    posts.value = index.posts
    total.value = index.total

    // 主题计数必须覆盖全部已发布文章（不能只数首页这 6 篇），
    // 与 /api/tags 的结果做同口径校验；旧后端时也正好用它的 total。
    const all = await fetchAllBlogPosts()
    if (index.contract === 'legacy') total.value = all.total

    const [tagRes, seriesRes, dailyRes, statRes, toolRes] = await Promise.all([
      fetchPublishedTags(all.posts).catch(() => ({ tags: [] })),
      fetchSeries().catch(() => null),
      fetchDailyTop(3).catch(() => ({ items: [], date: '' })),
      fetchStats(total.value).catch(() => null),
      fetchFeaturedTools(6).catch(() => []),
    ])
    tags.value = (tagRes.tags || []).slice(0, 8)
    // 系列是数据门控：接口拿不到 / 系列为空就整块不渲染
    series.value = seriesRes?.series || []
    daily.value = dailyRes || { items: [], date: '' }
    if (statRes) stats.value = statRes
    tools.value = toolRes || []
  } catch (e) {
    error.value = e?.message ? `文章没加载出来：${e.message}` : '文章没加载出来。'
  } finally {
    loading.value = false
  }
}

// ====== 星场（首页交互版：透镜 + 涟漪） ======
const homeRef = ref(null)
const fieldRef = ref(null)
const discRef = ref(null)
useStarField(homeRef, fieldRef, discRef, { bounded: true })

onMounted(load)
</script>

<style scoped>
.bk-home { --bk-hero-pad: 118px; }
.bk-field {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}

/* ---------- 页头 ---------- */
.bk-hero {
  position: relative;
  z-index: 1;
  padding: var(--bk-hero-pad) 0 0;
  min-height: min(760px, 96svh);
}
.bk-hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 48px;
  align-items: center;
  min-height: 380px;
}
.bk-hero-brand {
  margin: 34px 0 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 18px;
  letter-spacing: 0.16em;
  color: var(--text-secondary);
}
.bk-hero-text .bk-h1 { margin-top: 8px; }
.bk-hero-text .bk-lead { margin-top: 20px; }
.bk-disc { width: 300px; height: 300px; justify-self: end; align-self: center; }

/* 最新一篇：一条横带，不是卡片 */
.bk-latest {
  margin-top: 54px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 18px 40px;
  align-items: end;
  padding: 22px 0 24px;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.bk-latest-body { min-width: 0; }
.bk-latest-title {
  display: block;
  margin-top: 8px;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(22px, 2.4vw, 30px);
  line-height: 1.4;
  letter-spacing: 0.015em;
  color: var(--ink);
  text-decoration: none;
  transition: color var(--dur-hover) var(--ease-out);
}
.bk-latest-title:hover { color: var(--signal-hover); }
.bk-latest-meta {
  margin: 10px 0 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  color: var(--faint);
  font-size: 0.75rem;
}
.bk-row-title .bk-pin { margin-left: 10px; vertical-align: 2px; }
.bk-pin, .bk-latest-tag {
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--signal);
  border: 1px solid var(--line);
  padding: 2px 7px;
}
.bk-latest-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.bk-latest--skeleton .bk-latest-body { display: grid; gap: 10px; }
.sk-bar { display: block; height: 12px; background: rgba(255, 255, 255, 0.05); }
.sk-bar.short { width: 120px; }
.sk-bar.tiny { width: 180px; }

.bk-facts-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 14px;
  margin: 18px 0 0;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--faint);
}
.bk-facts-line i { width: 1px; height: 10px; background: var(--line); }

/* 页头以下不透明，星场自然止步于此 */
.bk-below { position: relative; z-index: 1; background: var(--ground); padding-bottom: 24px; }

/* ---------- 系列行 ---------- */
.bk-row--series .bk-row-no { color: var(--faint); }

/* ---------- 主题 ---------- */
.bk-topics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 40px;
  border-top: 1px solid var(--line);
}
.bk-topic {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  min-height: 52px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
  text-decoration: none;
}
.bk-topic-name {
  flex: 1;
  min-width: 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 17px;
  line-height: 1.5;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color var(--dur-hover) var(--ease-out);
}
.bk-topic-n {
  flex: none;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--faint);
}
.bk-topic:hover .bk-topic-name { color: var(--signal-hover); }

/* ---------- 工具精选 ---------- */
.bk-tool-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 40px;
  border-top: 1px solid var(--line);
}
.bk-tool {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 12px;
  min-height: 54px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
  text-decoration: none;
}
.bk-tool-no { font-family: var(--bk-mono); font-size: 10.5px; color: var(--faint); }
.bk-tool-name {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 17px;
  color: var(--text);
  transition: color var(--dur-hover) var(--ease-out);
}
.bk-tool-cat {
  font-family: var(--bk-mono);
  font-size: 10.5px;
  letter-spacing: 0.06em;
  color: var(--faint);
  white-space: nowrap;
}
.bk-tool:hover .bk-tool-name { color: var(--signal-hover); }
.bk-tool--empty .bk-tool-name { color: var(--text-hint); }

/* ---------- 运行事实 ---------- */
.bk-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 18px 48px;
  padding: 26px 0;
}
.bk-fact { display: flex; align-items: baseline; gap: 10px; }
.bk-fact-k { font-family: var(--bk-mono); font-size: 10.5px; letter-spacing: 0.1em; color: var(--faint); }
.bk-fact-v { font-family: var(--bk-mono); font-variant-numeric: tabular-nums; font-size: 13px; color: var(--text); }

/* ---------- 关于 ---------- */
.bk-about-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 32px;
  margin-top: 14px;
}
.bk-about-text {
  margin: 0;
  max-width: 52ch;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 17px;
  line-height: 1.9;
  color: var(--text-secondary);
}

/* ---------- 入场：只在页头，减动效时直接是终态 ---------- */
@keyframes bkRise {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: none; }
}
.bk-rise { animation: bkRise 0.7s var(--ease-out) both; }
.bk-hero-text .bk-rise:nth-child(2) { animation-delay: 0.06s; }
.bk-hero-text .bk-rise:nth-child(3) { animation-delay: 0.12s; }
.bk-hero-text .bk-rise:nth-child(4) { animation-delay: 0.18s; }
.bk-latest.bk-rise { animation-delay: 0.24s; }
.bk-facts-line.bk-rise { animation-delay: 0.3s; }

@media (prefers-reduced-motion: reduce) {
  .bk-rise { animation: none; opacity: 1; transform: none; }
}

/* URL ?motion=on 必须能覆盖系统减动效（style.css 里 * 的 !important） */
html[data-motion="on"] .bk-rise { animation: bkRise 0.7s var(--ease-out) both !important; }
html[data-motion="off"] .bk-rise { animation: none; opacity: 1; transform: none; }

/* ---------- 响应式 ---------- */
@media (max-width: 1200px) {
  .bk-hero-grid { grid-template-columns: minmax(0, 1fr) 240px; }
  .bk-disc { width: 240px; height: 240px; }
}
@media (max-width: 900px) {
  .bk-home { --bk-hero-pad: 88px; }
  .bk-hero { min-height: 0; padding-bottom: 8px; }
  .bk-hero-grid { grid-template-columns: minmax(0, 1fr); min-height: 0; }
  .bk-disc { justify-self: end; width: 150px; height: 150px; margin-top: 12px; }
  .bk-hero-text { max-width: 34em; }
  .bk-latest { grid-template-columns: minmax(0, 1fr); margin-top: 40px; }
  .bk-topics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .bk-tool-list { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 560px) {
  .bk-home { --bk-hero-pad: 72px; }
  .bk-hero-brand { margin-top: 24px; font-size: 16px; }
  .bk-hero-text .bk-lead { font-size: 16px; }
  .bk-latest { margin-top: 32px; }
  .bk-latest-actions .bk-btn { flex: 1; }
  .bk-topics { gap: 0 20px; }
  .bk-topic-name { font-size: 15px; }
  .bk-about-row { flex-direction: column; align-items: flex-start; gap: 16px; }
  .bk-search-input { width: 132px; }
}
</style>
