<template>
  <div class="blog-page bk-page">
    <SiteNav>
      <template #search>
        <LogSearch base-path="/forum" placeholder="搜索文章…" />
      </template>
    </SiteNav>

    <LogHeader kicker="POSTS · INDEX" title="Posts" :sub="headSub" />

    <main class="bk-wrap bk-forum-main">
      <!-- 筛选 / 排序：参数与旧版一致（?tag= ?search= ?sort=popular） -->
      <div class="bk-toolbar">
        <span class="bk-mono bk-total">共 {{ loading ? '…' : totalPosts }} 篇文章</span>

        <div class="bk-filter-row">
          <span v-if="activeTag" class="bk-filter">
            <span class="bk-filter-k">筛选</span>
            <span class="bk-filter-v">#{{ activeTag }}</span>
            <router-link :to="clearTagLink" class="bk-filter-x" aria-label="清除标签筛选">×</router-link>
          </span>
          <span v-if="activeSearch" class="bk-filter">
            <span class="bk-filter-k">搜索</span>
            <span class="bk-filter-v">“{{ activeSearch }}”</span>
            <router-link :to="clearSearchLink" class="bk-filter-x" aria-label="清除搜索">×</router-link>
          </span>
        </div>

        <div class="bk-sort">
          <router-link class="bk-sort-link" to="/tags">按主题</router-link>
          <router-link class="bk-sort-link" to="/archive">按时间</router-link>
          <span class="bk-sort-sep" aria-hidden="true"></span>
          <button
            type="button"
            class="bk-sort-btn"
            :class="{ active: sortMode === 'latest' }"
            :aria-pressed="sortMode === 'latest'"
            @click="switchSort('latest')"
          >最新</button>
          <button
            type="button"
            class="bk-sort-btn"
            :class="{ active: sortMode === 'popular' }"
            :aria-pressed="sortMode === 'popular'"
            @click="switchSort('popular')"
          >热门</button>
        </div>
      </div>

      <div v-if="quickTags.length" class="bk-tag-strip" role="group" aria-label="快捷主题筛选">
        <button
          type="button"
          class="bk-tag-chip"
          :class="{ active: !activeTag }"
          :aria-pressed="!activeTag"
          @click="selectTag('')"
        >全部 <span>{{ loading ? '…' : totalPosts }}</span></button>
        <button
          v-for="t in quickTags"
          :key="t.name"
          type="button"
          class="bk-tag-chip"
          :class="{ active: activeTag === t.name }"
          :aria-pressed="activeTag === t.name"
          @click="selectTag(t.name)"
        >#{{ t.name }} <span>{{ t.post_count }}</span></button>
      </div>

      <router-link
        v-if="featuredPost && !loading && !error"
        class="bk-featured px-cut"
        :to="`/post/${featuredPost.slug || featuredPost.id}`"
      >
        <div class="bk-featured-body">
          <span class="bk-featured-kicker">
            <span class="bk-featured-dot" aria-hidden="true"></span>
            <span>{{ featuredPost.is_pinned ? 'PINNED' : 'LATEST' }}</span>
          </span>
          <h2 class="bk-featured-title">{{ featuredPost.title }}</h2>
          <p v-if="featuredExcerpt" class="bk-featured-excerpt">{{ featuredExcerpt }}</p>
        </div>
        <div class="bk-featured-side">
          <div v-if="featuredTopic">
            <span class="bk-featured-val">#{{ featuredTopic }}</span>
          </div>
          <div>
            <span class="bk-mono">{{ featuredMeta }}</span>
            <span class="bk-depth" aria-hidden="true">
              <i v-for="n in 5" :key="n" :class="{ on: n <= featuredDepth }"></i>
            </span>
          </div>
          <span class="bk-featured-go" aria-hidden="true">→</span>
        </div>
      </router-link>

      <PostList
        :posts="listPosts"
        :loading="loading"
        :loading-more="loadingMore"
        :error="error"
        :has-more="hasMore"
        :start-no="listStartNo"
        :empty-text="emptyText"
        @load-more="loadMore"
        @refresh="fetchPosts(1)"
      />
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import LogSearch from '../common/LogSearch.vue'
import PostList from './PostList.vue'
import { fetchAllBlogPosts, fetchBlogIndex, fetchPublishedTags } from '../../utils/blogApi.js'
import { metaLine, topicOf } from '../../utils/format.js'
import { stripMarkdown } from '../../utils/excerpt.js'

const route = useRoute()
const router = useRouter()

const posts = ref([])
const quickTags = ref([])
const loading = ref(false)
const loadingMore = ref(false)
const error = ref('')
const currentPage = ref(1)
const totalPages = ref(1)
const totalPosts = ref(0)

const activeTag = computed(() => String(route.query.tag || ''))
const activeSearch = computed(() => String(route.query.search || ''))
const sortMode = ref(route.query.sort === 'popular' ? 'popular' : 'latest')

const hasMore = computed(() => currentPage.value < totalPages.value)
// 编号按「已发布总篇数」倒序，翻页后仍以第一篇为最大号，不因追加而整体重排
const startNo = computed(() => totalPosts.value)

const showFeatured = computed(() => !activeTag.value && !activeSearch.value && sortMode.value === 'latest')
const featuredPost = computed(() => {
  if (!showFeatured.value || !posts.value.length) return null
  return posts.value.find((p) => p.is_pinned) || posts.value[0]
})
const listPosts = computed(() => {
  if (!featuredPost.value) return posts.value
  return posts.value.filter((p) => p.id !== featuredPost.value.id)
})
const listStartNo = computed(() => (featuredPost.value ? Math.max(0, startNo.value - 1) : startNo.value))
const featuredExcerpt = computed(() => {
  const p = featuredPost.value
  if (!p) return ''
  return stripMarkdown(p.excerpt || p.summary || p.content || '', 58)
})
const featuredTopic = computed(() => topicOf(featuredPost.value))
const featuredMeta = computed(() => metaLine(featuredPost.value))
const featuredDepth = computed(() => {
  const m = Number(String(featuredPost.value?.read_time || '').match(/\d+/)?.[0] || 4)
  return Math.max(1, Math.min(5, Math.ceil(m / 2.5)))
})

function selectTag(name) {
  const query = { ...route.query }
  if (!name) delete query.tag
  else query.tag = name
  router.replace({ path: '/forum', query })
}

async function loadQuickTags() {
  try {
    const all = await fetchAllBlogPosts()
    const res = await fetchPublishedTags(all.posts)
    quickTags.value = (res.tags || []).slice(0, 8)
  } catch { /* 快捷标签失败不影响主列表 */ }
}

const headSub = computed(() => {
  if (activeTag.value) return `#${activeTag.value}`
  if (activeSearch.value) return `搜索「${activeSearch.value}」`
  return '按时间排的全部文章。'
})

const emptyText = computed(() => {
  if (activeSearch.value) return `没有找到与「${activeSearch.value}」相关的文章。`
  if (activeTag.value) return '这个主题下还没有文章。'
  return '暂无文章。'
})

const clearTagLink = computed(() => {
  const query = { ...route.query }
  delete query.tag
  return { path: '/forum', query }
})
const clearSearchLink = computed(() => {
  const query = { ...route.query }
  delete query.search
  return { path: '/forum', query }
})

function switchSort(mode) {
  if (sortMode.value === mode) return
  sortMode.value = mode
  const query = { ...route.query }
  if (mode === 'latest') delete query.sort
  else query.sort = mode
  router.replace({ query })
  fetchPosts(1)
}

let fetchSeq = 0

async function fetchPosts(page = 1) {
  const mySeq = ++fetchSeq
  if (page === 1) loading.value = true
  error.value = ''

  try {
    const data = await fetchBlogIndex({
      page,
      perPage: 12,
      sort: sortMode.value,
      tag: activeTag.value,
      search: activeSearch.value,
    })
    if (mySeq !== fetchSeq) return

    if (page === 1) posts.value = data.posts
    else posts.value = posts.value.concat(data.posts)

    currentPage.value = data.page
    totalPages.value = data.totalPages
    totalPosts.value = data.contract === 'owner_blog' || data.totalTrusted
      ? data.total
      : (page === 1 ? data.posts.length : totalPosts.value + data.posts.length)
  } catch (e) {
    if (mySeq !== fetchSeq) return
    error.value = e?.message ? `获取文章失败：${e.message}` : '获取文章失败'
  } finally {
    if (mySeq === fetchSeq) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

async function loadMore() {
  if (loadingMore.value) return
  loadingMore.value = true
  await fetchPosts(currentPage.value + 1)
}

watch(() => route.query.tag, () => fetchPosts(1))
watch(() => route.query.search, () => fetchPosts(1))

onMounted(() => {
  fetchPosts(1)
  loadQuickTags()
})
onUnmounted(() => { fetchSeq++ })
</script>

<style scoped>
.bk-forum-main { padding-top: 34px; padding-bottom: 72px; }

.bk-toolbar {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 12px 24px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--line);
}
.bk-total { color: var(--faint); }
.bk-filter-row { display: flex; flex-wrap: wrap; gap: 10px; }
.bk-filter {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 30px;
  padding: 4px 10px;
  border: 1px solid var(--line);
  font-size: 12px;
  color: var(--text-secondary);
}
.bk-filter-k { font-family: var(--bk-mono); font-size: 10px; letter-spacing: 0.1em; color: var(--faint); }
.bk-filter-v { color: var(--text); }
.bk-filter-x {
  margin-left: 2px;
  color: var(--faint);
  text-decoration: none;
  font-size: 14px;
  line-height: 1;
  padding: 4px;
}
.bk-filter-x:hover { color: var(--ink); }

.bk-sort { display: flex; align-items: center; gap: 14px; margin-left: auto; }
.bk-sort-link,
.bk-sort-btn {
  padding: 0;
  border: 0;
  background: none;
  font-family: var(--font-sans);
  font-size: 12px;
  color: var(--text-secondary);
  text-decoration: none;
  cursor: pointer;
}
.bk-sort-link:hover,
.bk-sort-btn:hover { color: var(--ink); }
.bk-sort-btn.active { color: var(--ink); border-bottom: 1px solid var(--accent); padding-bottom: 2px; }
.bk-sort-sep { width: 1px; height: 12px; background: var(--line); }

.bk-tag-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 16px 0 22px;
}
.bk-tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 0 11px;
  border: 1px solid var(--line);
  background: transparent;
  font-family: var(--bk-mono);
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--text-secondary);
  cursor: pointer;
  transition: border-color var(--dur-hover) var(--ease-out), color var(--dur-hover) var(--ease-out), background-color var(--dur-hover) var(--ease-out);
}
.bk-tag-chip span { color: var(--faint); font-size: 10px; }
.bk-tag-chip:hover { border-color: var(--signal); color: var(--ink); }
.bk-tag-chip.active {
  border-color: rgba(127, 203, 185, 0.45);
  background: rgba(127, 203, 185, 0.12);
  color: var(--ok);
}
.bk-tag-chip.active span { color: var(--ok); }

.bk-featured {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  margin-bottom: 28px;
  padding: 22px 24px;
  border: 1px solid var(--line);
  background: rgba(17, 21, 24, 0.72);
  text-decoration: none;
  transition: border-color var(--dur-hover) var(--ease-out), background-color var(--dur-hover) var(--ease-out);
}
.bk-featured::before,
.bk-featured::after {
  content: '';
  position: absolute;
  width: 8px;
  height: 8px;
  pointer-events: none;
}
.bk-featured::before {
  top: -1px;
  left: -1px;
  border-top: 1px solid var(--signal);
  border-left: 1px solid var(--signal);
}
.bk-featured::after {
  right: -1px;
  bottom: -1px;
  border-right: 1px solid var(--signal);
  border-bottom: 1px solid var(--signal);
}
.bk-featured:hover {
  border-color: var(--border-strong);
  background: rgba(23, 29, 33, 0.86);
}
.bk-featured-kicker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
  font-family: var(--bk-mono);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  color: var(--ok);
}
.bk-featured-dot {
  width: 6px;
  height: 6px;
  background: var(--ok);
  flex: none;
}
.bk-featured-title {
  margin: 0 0 10px;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(22px, 2.2vw, 29px);
  line-height: 1.32;
  color: var(--ink);
}
.bk-featured-excerpt {
  margin: 0;
  max-width: 62ch;
  font-size: 14px;
  line-height: 1.8;
  color: var(--text-secondary);
}
.bk-featured-side {
  display: grid;
  gap: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
  font-family: var(--bk-mono);
  font-size: 11px;
  align-content: center;
}
.bk-featured-val {
  display: block;
  margin-top: 3px;
  color: var(--ink);
}
.bk-depth {
  display: flex;
  gap: 3px;
  margin-top: 6px;
}
.bk-depth i {
  width: 14px;
  height: 4px;
  background: rgba(255, 255, 255, 0.1);
}
.bk-depth i.on { background: var(--ok); }
.bk-featured-go {
  color: var(--ok);
  font-size: 11.5px;
}
@media (min-width: 840px) {
  .bk-featured {
    grid-template-columns: minmax(0, 1fr) 220px;
    gap: 28px;
    align-items: center;
    padding: 26px 28px;
  }
  .bk-featured-side {
    padding-top: 0;
    padding-left: 24px;
    border-top: 0;
    border-left: 1px solid var(--line);
  }
}

@media (max-width: 720px) {
  .bk-forum-main { padding-top: 22px; }
  .bk-toolbar { gap: 10px 16px; }
  .bk-sort { margin-left: 0; width: 100%; justify-content: flex-start; gap: 16px; }
  .bk-sort-btn, .bk-sort-link { min-height: 32px; display: inline-flex; align-items: center; }
}
</style>
