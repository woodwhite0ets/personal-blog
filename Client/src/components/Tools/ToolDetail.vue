<template>
  <div class="blog-page bk-page">
    <SiteNav />

    <main class="bk-wrap td-main">
      <p class="td-back">
        <RouterLink class="bk-link" to="/ai/tools">← 工具库</RouterLink>
      </p>

      <p v-if="loading" class="bk-state" role="status" aria-live="polite">加载中…</p>

      <div v-else-if="error" class="bk-state bk-state-error">
        {{ error }}
        <RouterLink class="bk-link td-back-inline" to="/ai/tools">回工具库</RouterLink>
      </div>

      <template v-else-if="tool">
        <header class="td-head">
          <p class="bk-kicker">TOOL</p>
          <h1 class="td-title">{{ tool.name }}</h1>
          <p class="td-tagline">{{ tool.tagline_zh || tool.tagline_en }}</p>
          <p v-if="tool.note_zh" class="td-note">{{ tool.note_zh }}</p>
        </header>

        <dl class="td-facts">
          <div><dt>用途</dt><dd>{{ tool.category_label }}</dd></div>
          <div><dt>形态</dt><dd>{{ formLabel(tool.form) }}</dd></div>
          <div><dt>价格</dt><dd>{{ pricingLabel(tool.pricing) }}</dd></div>
          <div><dt>自备 key</dt><dd>{{ tool.needs_key ? '需要' : '不需要' }}</dd></div>
          <div><dt>中文界面</dt><dd>{{ tool.zh_ui ? '有' : '无' }}</dd></div>
          <div><dt>星数</dt><dd>{{ tool.stars.toLocaleString() }}<span v-if="tool.star_gain_7d > 0" class="td-gain"> +{{ tool.star_gain_7d }} / 7 天</span></dd></div>
        </dl>

        <p v-if="tool.tags.length" class="td-tags">
          <span v-for="t in tool.tags" :key="t" class="td-tag">#{{ t }}</span>
        </p>

        <p class="td-links">
          <a class="bk-btn bk-btn-ghost" :href="tool.url" target="_blank" rel="noopener">打开主页 ↗</a>
          <a v-if="tool.repo" class="bk-btn bk-btn-ghost" :href="`https://github.com/${tool.repo}`" target="_blank" rel="noopener">源码仓库 ↗</a>
        </p>

        <section v-if="tool.on_board.length" class="bk-sec td-board">
          <p class="bk-kicker">Board history</p>
          <ul>
            <li v-for="b in tool.on_board" :key="b.date">
              <span class="td-board-date">{{ b.date }}</span>
              <span class="td-board-rank">第 {{ b.rank }} 位</span>
            </li>
          </ul>
        </section>

        <p v-if="tool.desc_en" class="td-desc-en">{{ tool.desc_en }}</p>
      </template>
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import { applyPageMeta } from '../../utils/seo.js'
import { SITE } from '../../data/routeMeta.js'

const route = useRoute()
const tool = ref(null)
const loading = ref(true)
const error = ref('')

const FORMS = { web: '网页', desktop: '桌面', cli: '命令行', library: '开发库', model: '模型', plugin: '插件' }
const PRICING = { freemium: '免费额度', paid: '付费', api: '只卖 API', free: '免费' }
const formLabel = (f) => FORMS[f] || f
const pricingLabel = (p) => PRICING[p] || p

async function load() {
  loading.value = true
  error.value = ''
  tool.value = null
  try {
    const res = await fetch(`/api/ai-tools/${encodeURIComponent(route.params.slug)}`)
    if (res.status === 404) {
      error.value = '没有这个工具，可能已下架或链接写错了。'
      return
    }
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    tool.value = await res.json()
    applyPageMeta({
      title: `${tool.value.name} — Tools — woodwhite's blog`,
      description: tool.value.tagline_zh || tool.value.tagline_en || tool.value.desc_en || `${tool.value.name}: AI tool details.`,
      canonical: `${SITE.blog}/tools/${encodeURIComponent(tool.value.slug || route.params.slug)}`,
    })
  } catch (err) {
    error.value = '加载失败，刷新一下再试。'
    console.error('工具详情加载失败', err)
  } finally {
    loading.value = false
  }
}

onMounted(load)
watch(() => route.params.slug, load)
</script>

<style scoped>
.td-main { padding-top: 40px; padding-bottom: 80px; max-width: 820px; }

.td-back { margin: 0 0 28px; font-size: 13px; }
.td-back-inline { margin-left: 12px; }

.td-head { padding-bottom: 24px; border-bottom: 1px solid var(--line); }
.td-title {
  margin: 12px 0 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(34px, 4vw, 46px);
  line-height: 1.3;
  letter-spacing: 0.02em;
  color: var(--ink);
  text-wrap: balance;
}
.td-tagline {
  margin: 16px 0 0;
  max-width: 60ch;
  font-family: var(--bk-serif);
  font-size: 17px;
  line-height: 1.8;
  color: var(--text-secondary);
}
.td-note {
  margin: 16px 0 0;
  padding-left: 14px;
  border-left: 1px solid var(--signal);
  font-size: 13px;
  line-height: 1.8;
  color: var(--text-secondary);
}

.td-facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  margin: 0;
  border-bottom: 1px solid var(--line);
}
.td-facts > div {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 0;
  border-top: 1px solid var(--line);
}
.td-facts dt {
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--faint);
}
.td-facts dd {
  margin: 0;
  font-size: 13px;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.td-gain { color: var(--signal); font-size: 11px; }

.td-tags { display: flex; flex-wrap: wrap; gap: 12px; margin: 20px 0 0; font-size: 12px; color: var(--faint); }

.td-links { display: flex; flex-wrap: wrap; gap: 12px; margin: 26px 0 0; }

.td-board { padding: 28px 0 0; }
.td-board ul {
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
  border-top: 1px solid var(--line);
}
.td-board li {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  font-family: var(--bk-mono);
  font-size: 11px;
  letter-spacing: 0.05em;
  color: var(--text-secondary);
}
.td-board-date { color: var(--faint); }

.td-desc-en {
  margin: 32px 0 0;
  padding-top: 18px;
  border-top: 1px solid var(--line);
  font-size: 12px;
  line-height: 1.8;
  color: var(--faint);
  overflow-wrap: anywhere;
}

@media (max-width: 720px) {
  .td-main { padding-top: 24px; }
  .td-facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
