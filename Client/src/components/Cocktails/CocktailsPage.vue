<template>
  <div class="blog-page bk-page">
    <SiteNav />

    <!-- 单杯 -->
    <template v-if="current">
      <LogHeader
        :kicker="`${current.base} · ${current.method}`"
        :title="current.nameZh || current.name"
        :sub="current.nameZh ? current.name : ''"
      />
      <main class="bk-wrap ct-main ct-main--detail">
        <router-link class="ct-back" to="/cocktails">← All recipes</router-link>

        <dl class="ct-facts">
          <div><dt>Glass</dt><dd>{{ current.glass || '—' }}</dd></div>
          <div><dt>Method</dt><dd>{{ current.method }}</dd></div>
          <div><dt>Alcohol</dt><dd>{{ current.alcoholic }}</dd></div>
          <div v-if="current.since"><dt>Logged since</dt><dd>{{ current.since }}</dd></div>
        </dl>

        <div class="ct-cols">
        <section class="ct-sec">
          <h2 class="ct-h2">Ingredients</h2>
          <ul class="ct-ingredients">
            <li v-for="(ing, i) in current.ingredients" :key="i">
              <span class="ct-ing-name">{{ ing[0] }}</span>
              <span class="ct-ing-amount">{{ ing[1] || 'to taste' }}</span>
            </li>
          </ul>
        </section>

        <section class="ct-sec">
          <h2 class="ct-h2">Method</h2>
          <ol class="ct-steps">
            <li v-for="(s, i) in current.steps" :key="i">{{ s }}</li>
          </ol>
        </section>

        </div>

        <section v-if="current.notes" class="ct-sec">
          <h2 class="ct-h2">Notes</h2>
          <p class="ct-notes">{{ current.notes }}</p>
        </section>

        <p v-if="current.tags && current.tags.length" class="ct-tags">
          <span v-for="t in current.tags" :key="t" class="ct-tag">{{ t }}</span>
        </p>

        <nav v-if="next" class="ct-next" aria-label="Next cocktail">
          <span class="ct-next-k">Next</span>
          <router-link :to="`/cocktails/${next.slug}`" class="ct-next-link">{{ next.nameZh || next.name }} <span aria-hidden="true">→</span></router-link>
        </nav>
      </main>
    </template>

    <!-- 索引 -->
    <template v-else>
      <LogHeader kicker="COCKTAILS" title="Cocktails" :sub="listLead" />

      <main class="bk-wrap ct-main">
        <div class="ct-toolbar">
          <label class="ct-search">
            <span class="sr-only">Search recipes</span>
            <input v-model="q" type="search" placeholder="Search recipes or ingredients" autocomplete="off" />
          </label>
          <div class="ct-filters" role="group" aria-label="Filter">
            <button
              v-for="b in ['All', ...bases]" :key="b" type="button"
              class="ct-filter" :class="{ active: base === (b === 'All' ? '' : b) }"
              :aria-pressed="base === (b === 'All' ? '' : b)"
              @click="base = b === 'All' ? '' : b"
            >{{ b }}</button>
          </div>
        </div>

        <div v-if="!loading && !failed" class="ct-dist" role="group" aria-label="Distribution by base spirit">
          <button
            v-for="row in distribution" :key="row.base" type="button"
            class="ct-dist-row" :class="{ active: base === row.base }"
            :aria-pressed="base === row.base"
            @click="base = base === row.base ? '' : row.base"
          >
            <span class="ct-dist-name">{{ row.base }}</span>
            <span class="ct-dist-track"><span class="ct-dist-fill" :style="{ width: row.pct + '%' }" /></span>
            <span class="ct-dist-num">{{ row.count }}</span>
          </button>
        </div>

        <p class="ct-count">
          <template v-if="loading">Loading recipes</template>
          <template v-else-if="failed">Couldn't load recipes</template>
          <template v-else>{{ filtered.length }}<template v-if="filtered.length !== total"> / {{ total }} total</template></template>
        </p>

        <div v-if="failed" class="ct-fail">
          <p class="ct-fail-text">Couldn't fetch the recipe file. The network may be down or the cache may be corrupted.</p>
          <button type="button" class="ct-more-btn" @click="loadCatalog">Retry</button>
        </div>

        <ul v-else-if="loading" class="ct-list" aria-hidden="true">
          <li v-for="n in 6" :key="n" class="ct-skel-row"><span class="ct-skel-line" /></li>
        </ul>
        <ul v-else class="ct-list">
          <li v-for="c in paged" :key="c.slug">
            <router-link :to="`/cocktails/${c.slug}`" class="ct-item">
              <span class="ct-item-head">
                <span class="ct-item-name">{{ c.nameZh || c.name }}</span>
                <span v-if="c.nameZh" class="ct-item-alias">{{ c.name }}</span>
                <span class="ct-item-base">{{ c.base }}</span>
                <span v-if="c.curated" class="ct-item-pin">Made</span>
              </span>
              <span class="ct-item-meta">
                <span>{{ c.method }}</span>
                <span v-if="c.glass">{{ c.glass }}</span>
                <span class="ct-item-tags">{{ (c.tags || []).slice(0, 3).join(' · ') }}</span>
              </span>
            </router-link>
          </li>
        </ul>

        <div v-if="!loading && !failed && paged.length < filtered.length" class="ct-more">
          <button type="button" class="ct-more-btn" @click="shown += PAGE">Load {{ Math.min(PAGE, filtered.length - paged.length) }} more</button>
        </div>

        <p v-if="!loading && !failed && !filtered.length" class="ct-note">No recipes match. Try another term.</p>

        <p v-if="!loading" class="ct-note">
          Recipe data from <a href="https://www.thecocktaildb.com" target="_blank" rel="noopener noreferrer">TheCocktailDB</a>; Chinese method text follows the official translation.
          “Made” marks the ones where I have adjusted the ratios and added notes myself.
        </p>
      </main>
    </template>

    <SiteFooter />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import { cocktails as curated } from '../../data/cocktails.js'
import { SITE } from '../../data/routeMeta.js'
import { applyPageMeta } from '../../utils/seo.js'
const PAGE = 30

const route = useRoute()
const catalog = ref([])
const loading = ref(true)
const q = ref('')
const base = ref('')
const shown = ref(PAGE)

const failed = ref(false)

async function loadCatalog() {
  loading.value = true
  failed.value = false
  try {
    const res = await fetch('/cocktails.json')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const json = await res.json()
    catalog.value = json.drinks || []
    if (!catalog.value.length) throw new Error('empty')
  } catch {
    catalog.value = []
    failed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(loadCatalog)

// 手工校订的几杯覆盖同 slug 的导入条目；排序先校订、再中文名、最后按名称
const all = computed(() => {
  const mine = curated.map((c) => ({
    slug: c.slug, name: c.alias, nameZh: c.name, base: c.base, method: c.method, glass: c.glass,
    alcoholic: 'Alcoholic', tags: c.tags, ingredients: c.ingredients.map((i) => [i.name, i.amount]),
    steps: c.steps, notes: c.notes, since: c.since, curated: true,
  }))
  const mineSlugs = new Set(mine.map((c) => c.slug))
  const rest = catalog.value.filter((c) => !mineSlugs.has(c.slug))
  // 中文名按拼音排，纯字母/数字开头的名字（252、24K 噩梦）挪到最后
  const latin = (s) => (/^[\u4e00-\u9fa5]/.test(s) ? 0 : 1)
  rest.sort((a, b) => {
    const an = a.nameZh || a.name
    const bn = b.nameZh || b.name
    return latin(an) !== latin(bn) ? latin(an) - latin(bn) : an.localeCompare(bn, 'zh-Hans-CN-u-co-pinyin')
  })
  return mine.concat(rest)
})

const bases = computed(() => [...new Set(all.value.map((c) => c.base))].filter(Boolean))
const total = computed(() => all.value.length)
const curatedCount = computed(() => curated.length)
const listLead = computed(() => {
  const mine = curatedCount.value ? `${curatedCount.value} of them are drinks I have made and annotated; ` : ''
  return `${total.value} recipes with ingredients, measures, method, and glassware. ${mine}the rest come from a public recipe database, with the official Chinese method text.`
})

// 按基酒统计，给索引页做一条横向分布图（点击即筛选）
const distribution = computed(() => {
  const count = new Map()
  for (const c of all.value) if (c.base) count.set(c.base, (count.get(c.base) || 0) + 1)
  const rows = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([b, n]) => ({ base: b, count: n }))
  const max = rows[0]?.count || 1
  return rows.map((r) => ({ ...r, pct: Math.max(4, Math.round((r.count / max) * 100)) }))
})

const filtered = computed(() => {
  const needle = q.value.trim().toLowerCase()
  return all.value.filter((c) => {
    if (base.value && c.base !== base.value) return false
    if (!needle) return true
    const hay = [c.name, c.nameZh, c.base, ...(c.ingredients || []).map((i) => i[0])].join(' ').toLowerCase()
    return hay.includes(needle)
  })
})
const paged = computed(() => filtered.value.slice(0, shown.value))
watch([q, base], () => { shown.value = PAGE })

const current = computed(() => (route.params.slug ? all.value.find((c) => c.slug === String(route.params.slug)) || null : null))
const next = computed(() => {
  if (!current.value) return null
  const list = all.value
  const i = list.findIndex((c) => c.slug === current.value.slug)
  return i >= 0 && i + 1 < list.length ? list[i + 1] : null
})

watchEffect(() => {
  if (current.value) {
    const c = current.value
    const ings = (c.ingredients || []).map((i) => `${i[0]} ${i[1] || ''}`.trim()).join(', ')
    applyPageMeta({
      title: `${c.nameZh || c.name}${c.nameZh ? ` (${c.name})` : ''} — Cocktails — woodwhite's blog`,
      description: `${c.nameZh || c.name}: ${ings}. ${c.method}, ${c.glass || 'any glass'}.`,
      canonical: `${SITE.blog}/cocktails/${c.slug}`,
    })
  } else if (route.params.slug && !loading.value) {
    applyPageMeta({
      title: "Cocktail not found — woodwhite's blog",
      description: 'This recipe is not in the collection yet.',
      canonical: `${SITE.blog}/cocktails`,
    })
  }
})
</script>

<style scoped>
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }

.ct-page { min-height: 100dvh; background-color: var(--bg); color: var(--text); overflow-x: clip; }
.ct-main { max-width: var(--page-w); margin: 0 auto; padding: 64px var(--page-pad) 104px; }

.ct-head { padding-bottom: 28px; border-bottom: 1px solid var(--border); }
.ct-kicker { margin: 0 0 10px; font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: .08em; color: var(--text-faint); }
.ct-title { margin: 0; font-family: var(--font-display); font-weight: 650; letter-spacing: -0.035em; line-height: 1.1; color: var(--text-bright); text-wrap: balance; }
.ct-alias { margin: 8px 0 0; font-family: var(--font-mono); font-size: 0.9375rem; letter-spacing: .02em; color: var(--text-dim); }
.ct-lead { margin: 14px 0 0; max-width: 40em; font-size: 1rem; line-height: 1.75; color: var(--text-secondary); text-wrap: pretty; }

.ct-facts { display: flex; flex-wrap: wrap; gap: 0; margin: 26px 0 0; }
.ct-facts > div { padding: 0 28px 0 0; margin: 0 28px 12px 0; border-right: 1px solid var(--border); }
.ct-facts > div:last-child { border-right: none; margin-right: 0; padding-right: 0; }
.ct-facts dt { font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: .04em; color: var(--text-faint); margin-bottom: 4px; }
.ct-facts dd { margin: 0; font-size: 0.9375rem; color: var(--text-bright); }

/* 工具条：搜索 + 基酒筛选 */
.ct-toolbar { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin: 24px 0 0; }
.ct-search { flex: 1 1 260px; }
.ct-search input {
  width: 100%; height: 40px; padding: 0 12px; font: inherit; font-size: 0.9375rem;
  color: var(--text); background: var(--bg-elevated);
  border: 1px solid var(--border); border-radius: 0;
  transition: border-color var(--dur-hover) var(--ease-out);
}
.ct-search input::placeholder { color: var(--text-faint); }
.ct-search input:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; border-color: var(--accent); }

.ct-filters { display: flex; gap: 8px; flex-wrap: wrap; }
.ct-filter {
  height: 34px; padding: 0 12px; font: inherit; font-size: 0.8125rem;
  color: var(--text-secondary); background: none; border: 1px solid var(--border);
  border-radius: 0; cursor: pointer;
  transition: color var(--dur-hover) var(--ease-out), border-color var(--dur-hover) var(--ease-out), background-color var(--dur-hover) var(--ease-out);
}
.ct-filter:hover { color: var(--text-bright); border-color: var(--border-strong); }
.ct-filter.active {
  color: var(--signal);
  background: color-mix(in srgb, var(--signal) 12%, transparent);
  border-color: color-mix(in srgb, var(--signal) 55%, transparent);
}
.ct-filter:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }

.ct-count { margin: 16px 0 0; font-family: var(--font-mono); font-size: 0.8125rem; color: var(--text-faint); }

/* 基酒分布：一行一根，点即筛选 */
.ct-dist { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 28px; margin: 20px 0 0; max-width: 660px; }
.ct-dist-row {
  display: grid; grid-template-columns: 64px 1fr 40px; align-items: center; gap: 12px;
  padding: 4px 6px; margin: 0 -6px; background: none; border: 0; border-radius: 0;
  font: inherit; text-align: left; cursor: pointer; color: var(--text-secondary);
  transition: background-color var(--dur-hover) var(--ease-out), color var(--dur-hover) var(--ease-out);
}
.ct-dist-row:hover { background: var(--surface-2); color: var(--text-bright); }
.ct-dist-row:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
.ct-dist-name { font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: .02em; }
.ct-dist-track { height: 4px; border-radius: 0; background: var(--border); overflow: hidden; }
.ct-dist-fill { display: block; height: 100%; border-radius: 0; background: color-mix(in srgb, var(--text) 26%, transparent); transition: background-color var(--dur-hover) var(--ease-out); }
.ct-dist-row.active .ct-dist-fill { background: var(--accent); }
.ct-dist-row.active .ct-dist-name { color: var(--accent); }
.ct-dist-num { font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-faint); text-align: right; font-variant-numeric: tabular-nums; }

/* 载入失败 */
.ct-fail { margin: 20px 0 0; padding: 28px 24px; border: 1px solid var(--border); border-radius: 0; background: var(--panel); }
.ct-fail-text { margin: 0 0 16px; font-size: 0.875rem; color: var(--text-secondary); }

/* 载入骨架 */
.ct-skel-row { padding: 16px 0; border-bottom: 1px solid var(--border); }
.ct-skel-line {
  display: block; height: 12px; width: 46%; border-radius: 0;
  background: linear-gradient(90deg, var(--bg-deeper) 25%, var(--surface-2) 50%, var(--bg-deeper) 75%);
  background-size: 200% 100%; animation: shimmer 1.5s infinite;
}

/* 清单 */
.ct-list {
  /* 1320 宽的单列里，一条配方名在最左、做法杯型在最右，中间隔着 800px 空白，
     读起来是两段不相干的信息。改成两列，一行 640 左右，名与做法就在同一个视区里。 */
  list-style: none; margin: 8px 0 0; padding: 0;
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 44px;
}
.ct-item {
  display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 16px;
  padding: 15px 10px; margin: 0 -10px; border-bottom: 1px solid var(--border);
  text-decoration: none; transition: background-color var(--dur-hover) var(--ease-out);
}
.ct-item:hover { background: var(--surface-2); }
.ct-item:focus-visible { outline: 2px solid var(--accent); outline-offset: -2px; }
.ct-item-head { display: flex; align-items: baseline; gap: 10px; min-width: 0; flex-wrap: wrap; }
.ct-item-name { font-family: var(--font-display); font-size: 1.0625rem; font-weight: 600; letter-spacing: -0.015em; color: var(--text-bright); }
.ct-item-alias { font-family: var(--font-mono); font-size: 0.8125rem; color: var(--text-dim); }
.ct-item-base {
  font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-secondary);
  border: 1px solid var(--border-strong); border-radius: 0; padding: 1px 6px; white-space: nowrap;
}
.ct-item-pin { font-family: var(--font-mono); font-size: 0.75rem; color: var(--accent); }
.ct-item-meta { display: flex; flex-wrap: wrap; align-items: baseline; gap: 14px; margin-left: auto; font-family: var(--font-mono); font-size: 0.8125rem; color: var(--text-faint); letter-spacing: .02em; }
.ct-item-tags { color: var(--text-secondary); }

.ct-more { display: flex; justify-content: center; margin: 28px 0 0; }
.ct-more-btn {
  height: 40px; padding: 0 20px; font: inherit; font-size: 0.875rem;
  color: var(--text-bright); background: none; border: 1px solid var(--border-strong);
  border-radius: 0; cursor: pointer; transition: border-color var(--dur-hover) var(--ease-out), background-color var(--dur-hover) var(--ease-out);
}
.ct-more-btn:hover { border-color: var(--text-bright); background: var(--surface-2); }
.ct-note { margin: 24px 0 0; font-size: 0.875rem; line-height: 1.7; color: var(--text-faint); }
.ct-note a { color: var(--text-secondary); text-decoration: underline; text-underline-offset: 2px; }

/* 单杯 */
.ct-back { display: inline-flex; align-items: center; min-height: 32px; font-family: var(--font-mono); font-size: 0.8125rem; color: var(--text-dim); text-decoration: none; }
.ct-back:hover { color: var(--accent); }
.ct-sec { margin-top: 44px; }
.ct-h2 { margin: 0 0 16px; font-family: var(--font-mono); font-size: 0.75rem; font-weight: 600; letter-spacing: .1em; color: var(--text-faint); }
.ct-ingredients { list-style: none; margin: 0; padding: 0; max-width: 34em; }
.ct-ingredients li { display: flex; align-items: baseline; gap: 16px; padding: 12px 0; border-bottom: 1px solid var(--border); }
.ct-ingredients li:first-child { border-top: 1px solid var(--border); }
.ct-ing-name { font-size: 0.9375rem; color: var(--text-bright); }
.ct-ing-amount { margin-left: auto; font-family: var(--font-mono); font-size: 0.875rem; color: var(--text-secondary); font-variant-numeric: tabular-nums; }
.ct-steps { margin: 0; padding: 0 0 0 1.25em; max-width: 38em; display: flex; flex-direction: column; gap: 12px; }
.ct-steps li { font-size: 0.9375rem; line-height: 1.75; color: var(--text-secondary); }
.ct-steps li::marker { color: var(--text-faint); font-family: var(--font-mono); font-size: 0.8125rem; }
.ct-notes { margin: 0; max-width: 38em; font-size: 0.9375rem; line-height: 1.8; color: var(--text-secondary); text-wrap: pretty; }
.ct-tags { display: flex; gap: 8px; flex-wrap: wrap; margin: 28px 0 0; }
.ct-tag { font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-dim); border: 1px solid var(--border); border-radius: 0; padding: 2px 8px; }

.ct-next { display: flex; align-items: baseline; gap: 16px; flex-wrap: wrap; margin-top: 56px; padding-top: 20px; border-top: 1px solid var(--border); }
.ct-next-k { font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: .08em; color: var(--text-faint); }
.ct-next-link { display: inline-flex; align-items: center; min-height: 32px; font-family: var(--font-display); font-size: 1rem; font-weight: 600; color: var(--text-bright); text-decoration: none; }
.ct-next-link:hover { color: var(--accent); }

@media (max-width: 720px) {
  .ct-main { padding: 40px 20px 80px; }
  .ct-facts > div { padding-right: 18px; margin-right: 18px; }
  .ct-item { padding: 14px 0; margin: 0; }
  .ct-item-meta { margin-left: 0; width: 100%; gap: 12px; }
  .ct-search { flex-basis: 100%; }
  .ct-dist { grid-template-columns: minmax(0, 1fr); max-width: none; }
}

@media (max-width: 900px) {
  .ct-list { grid-template-columns: minmax(0, 1fr); column-gap: 0; }
}

/* 详情页：材料在左、做法在右。原来两段都缩在 545px 的窄栏里，
   旁边 800px 空着，页头却横贯整页，看起来像没排完。 */
.ct-main--detail { max-width: 1060px; }
.ct-cols { display: grid; grid-template-columns: minmax(0, 340px) minmax(0, 1fr); gap: 56px; align-items: start; }
.ct-cols .ct-sec { margin-top: 34px; }
@media (max-width: 900px) {
  .ct-cols { grid-template-columns: minmax(0, 1fr); gap: 0; }
}
</style>
