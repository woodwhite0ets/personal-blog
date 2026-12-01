<template>
  <div class="blog-page bk-page">
    <SiteNav>
      <template #search>
        <LogSearch base-path="/blog" />
      </template>
    </SiteNav>

    <LogHeader kicker="TOPICS · INDEX" title="Topics" :sub="sub" />

    <main class="bk-wrap bk-tags-main">
      <div v-if="loading" class="bk-index" aria-hidden="true">
        <div v-for="n in 6" :key="n" class="bk-skeleton"><i></i><i></i></div>
      </div>

      <div v-else-if="error" class="bk-state bk-state-error" role="alert">
        {{ error }}<button type="button" class="bk-retry" @click="load">重试</button>
      </div>

      <p v-else-if="!tags.length" class="bk-state">还没有带主题的文章。</p>

      <div v-else class="bk-topic-grid">
        <router-link
          v-for="t in tags"
          :key="t.name"
          class="bk-topic-row"
          :to="`/forum?tag=${encodeURIComponent(t.name)}`"
        >
          <span class="bk-topic-name">{{ t.name }}</span>
          <span class="bk-topic-count">{{ t.post_count }}</span>
        </router-link>
      </div>
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import LogSearch from '../common/LogSearch.vue'
import { fetchAllBlogPosts, fetchPublishedTags } from '../../utils/blogApi.js'

const tags = ref([])
const total = ref(0)
const loading = ref(true)
const error = ref('')

const sub = computed(() => (loading.value ? '按主题浏览全部文章。' : `共 ${tags.value.length} 个标签，${total.value} 篇文章。`))

async function load() {
  loading.value = true
  error.value = ''
  try {
    // 主题计数与首页/归档同源：都来自 type=owner_blog 的已发布文章
    const data = await fetchAllBlogPosts({ force: true })
    total.value = data.total || data.posts.length
    const res = await fetchPublishedTags(data.posts)
    tags.value = res.tags
  } catch (e) {
    error.value = e?.message ? `主题没加载出来：${e.message}` : '主题没加载出来。'
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<style scoped>
.bk-tags-main { padding-top: 40px; padding-bottom: 72px; }
.bk-topic-grid {
  display: grid;
  /* §3/§4：单块上限 --col-max；宽了就加列，不拉长一行。左对齐不居中。 */
  grid-template-columns: repeat(auto-fill, minmax(320px, var(--col-max)));
  justify-content: start;
  column-gap: var(--sp-6);
  border-top: 1px solid var(--line);
}
.bk-topic-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  min-height: 54px;
  padding: 15px 0;
  border-bottom: 1px solid var(--line);
  text-decoration: none;
}
.bk-topic-name {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 19px;
  line-height: 1.5;
  color: var(--text);
  transition: color var(--dur-hover) var(--ease-out);
}
.bk-topic-count {
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--faint);
}
.bk-topic-row:hover .bk-topic-name { color: var(--signal-hover); }

@media (max-width: 720px) {
  .bk-topic-grid { grid-template-columns: minmax(0, 1fr); }
  .bk-topic-name { font-size: 17px; }
}
</style>
