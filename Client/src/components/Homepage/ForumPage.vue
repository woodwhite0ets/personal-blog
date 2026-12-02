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

      <PostList
        :posts="posts"
        :loading="loading"
        :loading-more="loadingMore"
        :error="error"
        :has-more="hasMore"
        :start-no="startNo"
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
import { fetchBlogIndex } from '../../utils/blogApi.js'

const route = useRoute()
const router = useRouter()

const posts = ref([])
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

const headSub = computed(() => {
  if (activeTag.value) return `主题「${activeTag.value}」下的全部文章。`
  if (activeSearch.value) return `「${activeSearch.value}」的搜索结果，按相关度排序。`
  return '做系统、接模型，把 AI 落到具体业务里——按时间排的全部文章。'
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

onMounted(() => fetchPosts(1))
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

@media (max-width: 720px) {
  .bk-forum-main { padding-top: 22px; }
  .bk-toolbar { gap: 10px 16px; }
  .bk-sort { margin-left: 0; width: 100%; justify-content: flex-start; gap: 16px; }
  .bk-sort-btn, .bk-sort-link { min-height: 32px; display: inline-flex; align-items: center; }
}
</style>
