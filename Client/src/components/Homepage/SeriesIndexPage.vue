<template>
  <div class="blog-page bk-page px-series-index">
    <SiteNav>
      <template #search>
        <LogSearch base-path="/forum" />
      </template>
    </SiteNav>

    <LogHeader
      kicker="SERIES"
      title="Series"
      :sub="sub"
    />

    <main class="bk-wrap px-series-main">
      <div v-if="loading" class="px-state" aria-hidden="true">加载中…</div>
      <p v-else-if="error" class="px-state" role="alert">{{ error }}</p>
      <p v-else-if="!series.length" class="px-state">还没有系列。</p>

      <ul v-else class="px-series-list">
        <li v-for="(s, i) in series" :key="s.name" class="px-series-item">
          <router-link class="px-series-link" :to="`/series/${encodeURIComponent(s.name)}`">
            <span class="px-series-no px-meta">{{ pad(i + 1) }}</span>
            <span class="px-series-name">{{ s.name }}</span>
            <span class="px-series-count px-count">{{ s.post_count }} 篇</span>
            <PixelIcon name="arrow" class="px-series-arrow" />
          </router-link>
        </li>
      </ul>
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
import { fetchSeries } from '../../utils/blogApi.js'

const series = ref([])
const loading = ref(true)
const error = ref('')

const sub = computed(() => {
  if (loading.value) return '按系列连续阅读。'
  if (!series.value.length) return '按系列连续阅读。'
  return `${series.value.length} 个系列，按系列连续阅读。`
})

function pad(n) {
  return String(Number(n) || 0).padStart(2, '0')
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await fetchSeries()
    series.value = res?.series || []
  } catch (e) {
    error.value = e?.message ? `系列没加载出来：${e.message}` : '系列没加载出来。'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.px-series-main { padding-top: 36px; padding-bottom: 80px; }
.px-series-list {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--line);
  /* §3/§4：单块上限 --col-max；宽了就加列，不拉长一行。左对齐不居中。 */
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, var(--col-max)));
  justify-content: start;
  column-gap: var(--sp-4);
}
.px-series-item { border-bottom: 1px solid var(--line); }
.px-series-link {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto 20px;
  align-items: center;
  column-gap: 18px;
  min-height: 76px;
  padding: 14px 2px;
  color: var(--text);
  text-decoration: none;
  transition: background-color var(--dur-hover) var(--ease-out);
}
.px-series-link:hover,
.px-series-link:focus-visible { background: rgba(255, 255, 255, 0.035); }
.px-series-link:focus-visible { outline: 2px solid var(--signal); outline-offset: -3px; }
.px-series-no { color: var(--faint); }
.px-series-name {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(21px, 2vw, 28px);
  line-height: 1.3;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.px-series-count { color: var(--text); }
.px-series-arrow { color: var(--faint); transition: transform 160ms var(--ease-out), color 160ms var(--ease-out); }
.px-series-link:hover .px-series-arrow,
.px-series-link:focus-visible .px-series-arrow { color: var(--signal); transform: translateX(2px); }
.px-state {
  margin: 0;
  padding: 18px 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-secondary);
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}

@media (max-width: 560px) {
  .px-series-link { grid-template-columns: 28px minmax(0, 1fr) 16px; column-gap: 12px; min-height: 68px; }
  .px-series-count { grid-column: 2; grid-row: 2; font-size: 12px; }
  .px-series-name { white-space: normal; }
  .px-series-arrow { grid-column: 3; grid-row: 1 / span 2; }
}

@media (prefers-reduced-motion: reduce) {
  .px-series-arrow { transition: none; }
  .px-series-link:hover .px-series-arrow { transform: none; }
}
html[data-motion='off'] .px-series-arrow { transition: none !important; }
html[data-motion='off'] .px-series-link:hover .px-series-arrow { transform: none; }
</style>
