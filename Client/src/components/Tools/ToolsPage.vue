<template>
  <div class="blog-page bk-page">
    <SiteNav />

    <LogHeader
      kicker="TOOLS"
      title="Tools"
      :sub="'AI tools collected by use case, one line each. “Featured” means I use it.'"
    />

    <main class="bk-wrap tl-main">
      <!-- 搜索 / 分类 / 过滤：交互沿用旧版，参数仍写回 URL -->
      <div class="tl-toolbar">
        <div class="tl-search-row">
          <label class="tl-search-label" for="tools-q">Search</label>
          <input
            id="tools-q"
            v-model="q" name="q"
            class="tl-search"
            type="search"
            placeholder="Name, use case, or tag — e.g. local, voice, PDF"
            autocomplete="off"
          />
        </div>

        <nav class="tl-cats" aria-label="Filter by use case">
          <button
            type="button"
            class="tl-cat"
            :class="{ active: category === '' }"
            :aria-pressed="category === ''"
            @click="pickCategory('')"
          >All</button>
          <button
            v-for="c in categories"
            :key="c.key"
            type="button"
            class="tl-cat"
            :class="{ active: category === c.key }"
            :aria-pressed="category === c.key"
            @click="pickCategory(c.key)"
          >{{ c.label }}<span class="tl-cat-n">{{ c.count }}</span></button>
        </nav>

        <div class="tl-filters">
          <label class="tl-check"><input v-model="freeOnly" type="checkbox" @change="reload" /> Free tier</label>
          <label class="tl-check"><input v-model="noKey" type="checkbox" @change="reload" /> No key required</label>
          <label class="tl-check"><input v-model="zhUi" type="checkbox" @change="reload" /> Chinese UI</label>

          <span class="tl-spacer" />

          <label class="tl-sort-label" for="tools-sort">Sort</label>
          <select id="tools-sort" v-model="sort" class="tl-sort" @change="reload">
            <option value="featured">Featured first</option>
            <option value="stars">Stars</option>
            <option value="gain">7-day gain</option>
            <option value="new">Recently added</option>
          </select>

          <button
            type="button"
            class="tl-mode"
            :class="{ active: mode === 'all' }"
            :aria-pressed="mode === 'all'"
            @click="toggleMode"
          >{{ mode === 'all' ? 'Featured only' : 'View all' }}</button>
        </div>
      </div>

      <p class="tl-status" role="status" aria-live="polite">
        {{ loading ? 'Loading…' : `${total} ${total === 1 ? 'tool' : 'tools'}` }}
      </p>

      <div v-if="!loading && items.length === 0" class="bk-state">
        <template v-if="mode === 'featured'">No featured tools match this combination.</template>
        <template v-else>No tools match this combination. Try another category or clear a filter.</template>
        <button v-if="mode === 'featured'" type="button" class="bk-retry" @click="toggleMode">View all</button>
      </div>

      <ul v-else class="bk-index tl-list">
        <li v-for="(it, idx) in items" :key="it.slug" class="bk-index-item">
          <RouterLink class="bk-row tl-row" :to="`/tools/${it.slug}`">
            <span class="bk-row-no">{{ String(idx + 1).padStart(3, '0') }}</span>
            <span class="bk-row-title">
              {{ it.name }}<span v-if="it.featured" class="bk-pin">Featured</span>
              <span class="tl-row-tag">{{ it.tagline_zh || it.desc_en || 'No description yet' }}</span>
            </span>
            <span class="bk-row-topic">{{ it.category_label }}</span>
            <span class="bk-row-meta">
              ★ {{ formatStars(it.stars) }}<template v-if="it.star_gain_7d > 0"> · +{{ formatStars(it.star_gain_7d) }}</template>
            </span>
            <span class="bk-row-sub">
              {{ it.category_label }} · {{ formLabel(it.form) }}<template v-if="it.pricing !== 'free'"> · {{ pricingLabel(it.pricing) }}</template><template v-if="it.needs_key"> · key required</template><template v-if="it.zh_ui"> · Chinese</template> · ★ {{ formatStars(it.stars) }}
            </span>
          </RouterLink>
        </li>
      </ul>

      <div v-if="items.length < total" class="tl-more-wrap">
        <button type="button" class="bk-btn bk-btn-ghost tl-more" :disabled="loading" @click="loadMore">
          {{ loading ? 'Loading…' : 'Load more' }}
        </button>
      </div>
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'

const route = useRoute()
const router = useRouter()

const oneOf = (v, list, dflt) => (typeof v === 'string' && list.includes(v) ? v : dflt)
const strOr = (v, dflt = '') => (typeof v === 'string' ? v : dflt)

const items = ref([])
const total = ref(0)
const categories = ref([])
const loading = ref(false)
const mode = ref(route.query.mode === 'featured' ? 'featured' : 'all')
const category = ref(strOr(route.query.category))
const q = ref(strOr(route.query.q))
const sort = ref(oneOf(route.query.sort, ['featured', 'stars', 'gain', 'new'], 'featured'))
const freeOnly = ref(route.query.free === '1')
const noKey = ref(route.query.no_key === '1')
const zhUi = ref(route.query.zh_ui === '1')
const page = ref(1)
const LIMIT = 24

const FORMS = { web: 'Web', desktop: 'Desktop', cli: 'CLI', library: 'Library', model: 'Model', plugin: 'Plugin' }
const PRICING = { freemium: 'Free tier', paid: 'Paid', api: 'API only', free: 'Free' }
const formLabel = (f) => FORMS[f] || f
const pricingLabel = (p) => PRICING[p] || p

const formatStars = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n))

let reqId = 0

async function load(append = false) {
  const myReq = ++reqId
  loading.value = true
  const params = new URLSearchParams({ mode: mode.value, sort: sort.value, page: String(page.value), limit: String(LIMIT) })
  if (category.value) params.set('category', category.value)
  if (q.value.trim()) params.set('q', q.value.trim())
  if (freeOnly.value) params.set('free', '1')
  if (noKey.value) params.set('no_key', '1')
  if (zhUi.value) params.set('zh_ui', '1')

  try {
    const res = await fetch(`/api/ai-tools?${params.toString()}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    if (myReq !== reqId) return // 有更新的请求在路上，丢弃这次结果
    items.value = append ? [...items.value, ...data.items] : data.items
    total.value = data.total
    categories.value = data.categories || []
  } catch (err) {
    if (myReq === reqId) {
      items.value = []
      total.value = 0
      console.error('工具库加载失败', err)
    }
  } finally {
    if (myReq === reqId) loading.value = false
  }
}

// 筛选状态写回 URL：可分享、可收藏，也为后面的分类页 SEO 铺路
function syncQuery() {
  const query = {}
  if (mode.value === 'featured') query.mode = 'featured'
  if (category.value) query.category = category.value
  if (q.value.trim()) query.q = q.value.trim()
  if (sort.value !== 'featured') query.sort = sort.value
  if (freeOnly.value) query.free = '1'
  if (noKey.value) query.no_key = '1'
  if (zhUi.value) query.zh_ui = '1'
  router.replace({ query })
}

function reload() {
  page.value = 1
  syncQuery()
  load(false)
}

function loadMore() {
  page.value += 1
  load(true)
}

function pickCategory(key) {
  category.value = key
  reload()
}

function toggleMode() {
  mode.value = mode.value === 'featured' ? 'all' : 'featured'
  reload()
}

let debounce
watch(q, () => {
  clearTimeout(debounce)
  debounce = setTimeout(reload, 260)
})

onMounted(reload)
</script>

<style scoped>
.tl-main { padding-top: 34px; padding-bottom: 72px; }

.tl-toolbar {
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}
.tl-search-row { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }
.tl-search-label {
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--faint);
  white-space: nowrap;
}
.tl-search {
  flex: 1;
  min-width: 0;
  height: 38px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 0;
  background: var(--panel);
  color: var(--text);
  font: inherit;
  font-size: 13px;
  outline: none;
}
.tl-search::placeholder { color: var(--faint); }
.tl-search:focus { border-color: var(--border-strong); }

.tl-cats { display: flex; flex-wrap: wrap; gap: 4px 16px; margin-bottom: 12px; }
.tl-cat {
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
.tl-cat:hover { color: var(--ink); }
.tl-cat.active { color: var(--ink); border-bottom-color: var(--accent); }
.tl-cat-n { margin-left: 6px; font-family: var(--bk-mono); font-size: 10px; color: var(--faint); }

.tl-filters { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 18px; }
.tl-check { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; color: var(--text-secondary); cursor: pointer; }
.tl-check input { accent-color: var(--accent); }
.tl-spacer { flex: 1; }
.tl-sort-label { font-size: 12px; color: var(--faint); }
.tl-sort {
  font: inherit;
  font-size: 12px;
  padding: 4px 8px;
  border: 1px solid var(--line);
  border-radius: 0;
  background: transparent;
  color: var(--text);
}
.tl-mode {
  appearance: none;
  font: inherit;
  font-size: 12px;
  padding: 4px 0;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: none;
  color: var(--text-secondary);
  cursor: pointer;
}
.tl-mode:hover { color: var(--ink); }
.tl-mode.active { color: var(--ink); border-bottom-color: var(--accent); }

.tl-status {
  margin: 16px 0 10px;
  font-family: var(--bk-mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--faint);
}

.tl-row { align-items: start; }
.tl-row .bk-row-title { display: block; }
.tl-row-tag {
  display: block;
  margin-top: 3px;
  font-family: var(--font-sans);
  font-weight: 400;
  font-size: 12px;
  line-height: 1.6;
  letter-spacing: 0;
  color: var(--faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tl-row .bk-row-meta { align-self: start; padding-top: 5px; }
.tl-row .bk-row-topic { align-self: start; padding-top: 6px; }
.tl-row .bk-row-no { align-self: start; padding-top: 6px; }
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

.tl-more-wrap { padding: 28px 0 0; }
.tl-more { width: 100%; }
.tl-more:disabled { opacity: .5; cursor: default; }

@media (max-width: 720px) {
  .tl-main { padding-top: 22px; }
  .tl-search-row { gap: 10px; }
  .tl-filters { gap: 10px 14px; }
  .tl-spacer { display: none; }
  .tl-row-tag { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .tl-row .bk-row-meta,
  .tl-row .bk-row-topic { display: none; }
  .tl-row .bk-row-sub { display: block; }
}
</style>
