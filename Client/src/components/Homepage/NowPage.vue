<template>
  <div class="blog-page bk-page">
    <SiteNav />

    <LogHeader
      kicker="NOW"
      title="What I'm doing now"
      :sub="`This page is a snapshot of right now, not an archive. Stale items get replaced; history stays in posts and the archive. Last manual update: ${handUpdated}.`"
    />

    <main class="bk-wrap nw-main">
      <section class="nw-sec" aria-labelledby="nw-working">
        <div class="bk-sec-head">
          <h2 id="nw-working" class="bk-kicker">In progress</h2>
        </div>
        <ul class="nw-list">
          <li v-for="item in working" :key="item.what">
            <a v-if="item.to" :href="item.to" class="nw-link">{{ item.what }}</a>
            <span v-else class="nw-strong">{{ item.what }}</span>
            <span class="nw-detail">{{ item.detail }}</span>
          </li>
        </ul>
      </section>

      <section class="nw-sec" aria-labelledby="nw-writing">
        <div class="bk-sec-head">
          <h2 id="nw-writing" class="bk-kicker">Recent writing</h2>
        </div>
        <p v-if="recentLoading" class="nw-dim">Loading…</p>
        <ul v-else-if="recent.length" class="nw-list">
          <li v-for="p in recent" :key="p.slug">
            <router-link :to="`/post/${p.slug || p.id}`" class="nw-link">{{ p.title }}</router-link>
            <time class="nw-detail">{{ p.date }}</time>
          </li>
        </ul>
        <p v-else class="nw-dim">No new posts recently.</p>
      </section>

      <section class="nw-sec" aria-labelledby="nw-machine">
        <div class="bk-sec-head">
          <h2 id="nw-machine" class="bk-kicker">Machine status</h2>
        </div>
        <dl class="nw-stats">
          <div>
            <dt>AI Daily</dt>
            <dd>
              <template v-if="aiDate">Latest {{ aiDate }}</template>
              <template v-else>Not fetched yet</template>
              <router-link to="/ai-daily" class="nw-inline-link">View list</router-link>
            </dd>
          </div>
          <div>
            <dt>Notes</dt>
            <dd>
              <template v-if="notesTotal">{{ notesTotal }} conclusions</template>
              <template v-else>—</template>
              <router-link to="/notes" class="nw-inline-link">View index</router-link>
            </dd>
          </div>
          <div>
            <dt>Posts</dt>
            <dd>{{ postTotal || '—' }}</dd>
          </div>
          <div>
            <dt>Workstation</dt>
            <dd>22 projects · 6 timers · zero inbound ports</dd>
          </div>
        </dl>
      </section>

      <section class="nw-sec" aria-labelledby="nw-rules">
        <div class="bk-sec-head">
          <h2 id="nw-rules" class="bk-kicker">Rules for this page</h2>
        </div>
        <p class="nw-note">
          Only work that is active and verifiable belongs here. When it ships, remove it
          and put the result on the projects page or in a post.
        </p>
      </section>
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import { SITE } from '../../data/routeMeta.js'

// 手写部分：这一页的「现在」由人工维护
const handUpdated = '2026-10-24'
const working = [
  { what: 'Building out the blog frontend', detail: 'Semantic related posts, public notes, projects page, weighted search', to: `${SITE.company}/work/blog` },
  { what: 'Reshaping the knowledge base for AI use', detail: 'Topic overview, single entry point, citation checks', to: `${SITE.company}/work/notes` },
  { what: 'Organizing resume and internship material', detail: 'Seven role-based tracks; public versions stay in the resume library' },
]

const recent = ref([])
const recentLoading = ref(true)
const aiDate = ref('')
const notesTotal = ref(0)
const postTotal = ref(0)

onMounted(async () => {
  const safe = async (fn, fallback) => { try { return await fn() } catch { return fallback } }

  const posts = await safe(async () => {
    const res = await fetch('/api/posts?page=1&size=3&status=published')
    if (!res.ok) throw new Error('posts')
    return res.json()
  }, null)
  if (posts) {
    recent.value = posts.posts || []
    postTotal.value = posts.total || recent.value.length
  }
  recentLoading.value = false

  const ai = await safe(async () => {
    const res = await fetch('/api/ai-daily/dates?limit=1')
    if (!res.ok) throw new Error('ai')
    return res.json()
  }, null)
  if (ai?.dates?.length) aiDate.value = ai.dates[0].date

  const notes = await safe(async () => {
    const res = await fetch('/api/notes')
    if (!res.ok) throw new Error('notes')
    return res.json()
  }, null)
  if (notes) notesTotal.value = notes.total || 0
})
</script>

<style scoped>
.nw-main { padding-top: 34px; padding-bottom: 76px; }
.nw-sec { padding: 30px 0; border-bottom: 1px solid var(--line); }
.nw-sec:first-child { padding-top: 8px; }
.nw-sec:last-child { border-bottom: 0; }

.nw-list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--line);
}
.nw-list li {
  display: flex;
  align-items: baseline;
  gap: 10px 16px;
  flex-wrap: wrap;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
  font-size: 0.9375rem;
  color: var(--text);
}
.nw-link {
  color: var(--ink);
  text-decoration: none;
  border-bottom: 1px solid var(--line);
}
.nw-link:hover { color: var(--signal-hover); border-color: var(--signal-hover); }
.nw-link:focus-visible { outline: 2px solid var(--signal); outline-offset: 3px; }
.nw-strong { color: var(--ink); }
.nw-detail {
  margin-left: auto;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--faint);
}

.nw-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;
  border-top: 1px solid var(--line);
  border-left: 1px solid var(--line);
}
.nw-stats > div {
  padding: 16px 18px;
  border-right: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.nw-stats dt {
  font-family: var(--bk-mono);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  color: var(--faint);
}
.nw-stats dd {
  margin: 8px 0 0;
  font-size: 0.9375rem;
  line-height: 1.6;
  color: var(--text);
}
.nw-inline-link {
  display: inline-block;
  margin-left: 10px;
  font-family: var(--bk-mono);
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--signal);
  text-decoration: none;
  border-bottom: 1px solid var(--line);
}
.nw-inline-link:hover { color: var(--signal-hover); border-color: var(--signal-hover); }

.nw-dim { margin: 0; font-size: 0.8125rem; color: var(--faint); }
.nw-note {
  margin: 0;
  max-width: 68ch;
  font-size: 0.875rem;
  line-height: 1.85;
  color: var(--text-secondary);
}

@media (max-width: 720px) {
  .nw-main { padding-top: 22px; padding-bottom: 56px; }
  .nw-stats { grid-template-columns: minmax(0, 1fr); }
  .nw-detail { margin-left: 0; }
}
</style>
