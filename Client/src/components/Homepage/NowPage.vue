<template>
  <div class="blog-page bk-page">
    <SiteNav />

    <LogHeader
      kicker="现在 · NOW"
      title="最近在忙什么"
      :sub="`这页写「此刻」的状态，不是归档。过期的内容会被替换，历史留在文章和归档里。最后手动更新：${handUpdated}。`"
    />

    <main class="bk-wrap nw-main">
      <section class="nw-sec" aria-labelledby="nw-working">
        <div class="bk-sec-head">
          <h2 id="nw-working" class="bk-kicker">在推的事</h2>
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
          <h2 id="nw-writing" class="bk-kicker">最近在写</h2>
        </div>
        <p v-if="recentLoading" class="nw-dim">加载中…</p>
        <ul v-else-if="recent.length" class="nw-list">
          <li v-for="p in recent" :key="p.slug">
            <router-link :to="`/post/${p.slug || p.id}`" class="nw-link">{{ p.title }}</router-link>
            <time class="nw-detail">{{ p.date }}</time>
          </li>
        </ul>
        <p v-else class="nw-dim">最近没有新文章。</p>
      </section>

      <section class="nw-sec" aria-labelledby="nw-machine">
        <div class="bk-sec-head">
          <h2 id="nw-machine" class="bk-kicker">机器上的状态</h2>
        </div>
        <dl class="nw-stats">
          <div>
            <dt>AI 项目榜</dt>
            <dd>
              <template v-if="aiDate">最新一期 {{ aiDate }}</template>
              <template v-else>还没拉到</template>
              <router-link to="/ai-daily" class="nw-inline-link">看榜单</router-link>
            </dd>
          </div>
          <div>
            <dt>笔记</dt>
            <dd>
              <template v-if="notesTotal">{{ notesTotal }} 条结论</template>
              <template v-else>—</template>
              <router-link to="/notes" class="nw-inline-link">看索引</router-link>
            </dd>
          </div>
          <div>
            <dt>文章</dt>
            <dd>{{ postTotal || '—' }} 篇</dd>
          </div>
          <div>
            <dt>工作站</dt>
            <dd>22 个项目 · 6 个定时器 · 零入站端口</dd>
          </div>
        </dl>
      </section>

      <section class="nw-sec" aria-labelledby="nw-rules">
        <div class="bk-sec-head">
          <h2 id="nw-rules" class="bk-kicker">这页的规则</h2>
        </div>
        <p class="nw-note">
          只写正在做、能验证的事。做完了就从这页删掉，换成结果放到项目页或文章里。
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
  { what: '给博客补前端能力', detail: '语义相关、笔记公开页、项目页、搜索加权', to: `${SITE.company}/work/blog` },
  { what: '把知识库改造成 AI 好用的形态', detail: '主题全景、统一入口、引用体检', to: `${SITE.company}/work/notes` },
  { what: '整理简历与实习材料', detail: '按岗位拆七个方向，公开内容留在简历库' },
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
