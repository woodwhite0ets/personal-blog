<template>
  <div class="blog-page bk-page">
    <SiteNav />

    <main class="bk-wrap td-main">
      <p class="td-back">
        <RouterLink class="bk-link" to="/ai/tools">← Tools</RouterLink>
      </p>

      <p v-if="loading" class="bk-state" role="status" aria-live="polite">Loading…</p>

      <div v-else-if="error" class="bk-state bk-state-error">
        {{ error }}
        <RouterLink class="bk-link td-back-inline" to="/ai/tools">Back to Tools</RouterLink>
      </div>

      <template v-else-if="tool">
        <header class="td-head">
          <p class="bk-kicker">TOOL</p>
          <h1 class="td-title">{{ tool.name }}</h1>
          <p class="td-tagline">{{ tool.tagline_zh || tool.tagline_en }}</p>
          <p v-if="tool.note_zh" class="td-note">{{ tool.note_zh }}</p>
        </header>

        <dl class="td-facts">
          <div><dt>Use case</dt><dd>{{ tool.category_label }}</dd></div>
          <div><dt>Form</dt><dd>{{ formLabel(tool.form) }}</dd></div>
          <div><dt>Pricing</dt><dd>{{ pricingLabel(tool.pricing) }}</dd></div>
          <div><dt>Own key</dt><dd>{{ tool.needs_key ? 'Required' : 'Not required' }}</dd></div>
          <div><dt>Chinese UI</dt><dd>{{ tool.zh_ui ? 'Yes' : 'No' }}</dd></div>
          <div><dt>Stars</dt><dd>{{ tool.stars.toLocaleString() }}<span v-if="tool.star_gain_7d > 0" class="td-gain"> +{{ tool.star_gain_7d }} / 7 days</span></dd></div>
        </dl>

        <p v-if="tool.tags.length" class="td-tags">
          <span v-for="t in tool.tags" :key="t" class="td-tag">#{{ t }}</span>
        </p>

        <p class="td-links">
          <a class="bk-btn bk-btn-ghost" :href="tool.url" target="_blank" rel="noopener">Open site ↗</a>
          <a v-if="tool.repo" class="bk-btn bk-btn-ghost" :href="`https://github.com/${tool.repo}`" target="_blank" rel="noopener">Source repo ↗</a>
        </p>

        <section v-if="tool.on_board.length" class="bk-sec td-board">
          <p class="bk-kicker">Board history</p>
          <ul>
            <li v-for="b in tool.on_board" :key="b.date">
              <span class="td-board-date">{{ b.date }}</span>
              <span class="td-board-rank">Rank {{ b.rank }}</span>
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

const FORMS = { web: 'Web', desktop: 'Desktop', cli: 'CLI', library: 'Library', model: 'Model', plugin: 'Plugin' }
const PRICING = { freemium: 'Free tier', paid: 'Paid', api: 'API only', free: 'Free' }
const formLabel = (f) => FORMS[f] || f
const pricingLabel = (p) => PRICING[p] || p

async function load() {
  loading.value = true
  error.value = ''
  tool.value = null
  try {
    const res = await fetch(`/api/ai-tools/${encodeURIComponent(route.params.slug)}`)
    if (res.status === 404) {
      error.value = 'Tool not found. It may have been removed or the link is wrong.'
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
    error.value = 'Failed to load. Refresh and try again.'
    console.error('Tool detail failed to load', err)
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
