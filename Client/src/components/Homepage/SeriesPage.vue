<template>
  <div class="blog-page bk-page">
    <SiteNav>
      <template #search>
        <LogSearch base-path="/blog" />
      </template>
    </SiteNav>

    <LogHeader kicker="SERIES · INDEX" :title="name || 'Series'" :sub="sub" />

    <main class="bk-wrap bk-series-main">
      <PostList
        :posts="posts"
        :loading="loading"
        :loading-more="loadingMore"
        :error="error"
        :has-more="hasMore"
        :start-no="total"
        empty-text="No posts in this series yet."
        @refresh="reload"
        @load-more="loadMore"
      />
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import LogSearch from '../common/LogSearch.vue'
import PostList from './PostList.vue'
import { fetchBlogIndex } from '../../utils/blogApi.js'
import { applyPageMeta } from '../../utils/seo.js'
import { SITE } from '../../data/routeMeta.js'

const route = useRoute()
const name = ref(String(route.params.name || ''))
const posts = ref([])
const total = ref(0)
const page = ref(1)
const hasMore = ref(false)
const loading = ref(true)
const loadingMore = ref(false)
const error = ref('')

const sub = ref('Posts in this series, ordered by publish date.')

async function fetchPage(target = 1) {
  const data = await fetchBlogIndex({ page: target, perPage: 12, series: name.value })
  return data
}

async function reload() {
  loading.value = true
  error.value = ''
  try {
    const data = await fetchPage(1)
    posts.value = data.posts || []
    total.value = data.contract === 'owner_blog' ? data.total : (data.posts || []).length
    page.value = 1
    hasMore.value = Boolean(data.totalPages && data.totalPages > 1)
    sub.value = `${total.value} posts, ordered by publish date.`
    if (name.value) {
      applyPageMeta({
        title: `${name.value} — Series — woodwhite's blog`,
        description: `Posts in the “${name.value}” series, ordered by publish date.`,
        canonical: `${SITE.blog}/series/${encodeURIComponent(name.value)}`,
      })
    }
  } catch (err) {
    console.error('Series page failed to load:', err)
    error.value = "Couldn't load this series. Try refreshing the page."
    posts.value = []
  } finally {
    loading.value = false
  }
}

async function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  loadingMore.value = true
  try {
    const next = page.value + 1
    const data = await fetchPage(next)
    posts.value = posts.value.concat(data.posts || [])
    page.value = next
    hasMore.value = Boolean(data.totalPages && next < data.totalPages)
  } catch (err) {
    console.error('加载更多失败:', err)
  } finally {
    loadingMore.value = false
  }
}

watch(() => route.params.name, (v) => {
  name.value = String(v || '')
  reload()
})

onMounted(reload)
</script>

<style scoped>
.bk-series-main { padding-top: 34px; padding-bottom: 72px; }
</style>
