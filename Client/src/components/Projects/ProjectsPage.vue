<template>
  <div class="blog-page bk-page">
    <SiteNav />

    <LogHeader
      kicker="PROJECTS"
      title="Selected work"
      sub="Five things, all running on my own hardware or in production. Each one states the problem, the approach, and the result."
    />

    <main class="bk-wrap pj-main">
      <ul class="pj-list">
        <li v-for="p in projects" :key="p.slug" class="pj-item">
          <a :href="`${COMPANY}/work/${p.slug}`" class="pj-link">
            <div class="pj-line">
              <span class="pj-name">{{ p.name }}</span>
              <span class="pj-status">{{ p.status }}</span>
              <time class="pj-period">{{ p.period }}</time>
            </div>
            <p class="pj-sub">{{ p.subtitle }}</p>
            <p class="pj-summary">{{ p.summary }}</p>
            <p v-if="p.result" class="pj-result">Result: {{ p.result }}</p>
            <p class="pj-stack">{{ p.stack.join(' · ') }}</p>
          </a>
        </li>
      </ul>
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import { projects } from '../../data/projects.js'
import { SITE } from '../../data/routeMeta.js'

// 案例详情只在公司域（woodwhite.top/work/:slug）维护一份，这里直接外链过去
const COMPANY = SITE.company
</script>

<style scoped>
.pj-main { padding-top: 34px; padding-bottom: 76px; }
.pj-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
.pj-item { border-bottom: 1px solid var(--line); }
.pj-link {
  display: block;
  padding: 24px 0;
  text-decoration: none;
  border-radius: 0;
}
.pj-link:hover .pj-name { color: var(--signal-hover); }
.pj-link:focus-visible { outline: 2px solid var(--signal); outline-offset: 3px; }
.pj-line { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.pj-name {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 21px;
  line-height: 1.45;
  letter-spacing: 0.015em;
  color: var(--ink);
  transition: color var(--dur-hover) var(--ease-out);
}
.pj-status {
  padding: 1px 8px;
  border: 1px solid var(--line);
  border-radius: 0;
  font-family: var(--bk-mono);
  font-size: 10.5px;
  letter-spacing: 0.06em;
  color: var(--faint);
}
.pj-period {
  margin-left: auto;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--faint);
}
.pj-sub { margin: 7px 0 0; font-size: 0.875rem; color: var(--text-secondary); }
.pj-summary {
  margin: 8px 0 0;
  max-width: 80ch;
  font-size: 0.875rem;
  line-height: 1.75;
  color: var(--text-secondary);
}
.pj-result {
  margin: 7px 0 0;
  font-family: var(--bk-mono);
  font-size: 11px;
  line-height: 1.65;
  color: var(--text-secondary);
}
.pj-stack {
  margin: 8px 0 0;
  font-family: var(--bk-mono);
  font-size: 10.5px;
  letter-spacing: 0.04em;
  color: var(--faint);
}

@media (max-width: 720px) {
  .pj-main { padding-top: 22px; padding-bottom: 56px; }
  .pj-link { padding: 20px 0; }
  .pj-period { margin-left: 0; }
  .pj-name { font-size: 19px; }
}
</style>
