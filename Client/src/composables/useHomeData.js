// 首页目录屏的数据：所有计数都取接口当场值，前端不写死、不互相推导。
// - Articles：/api/posts?type=owner_blog 的 total
// - Series：/api/series?type=owner_blog 的 series 条目数（它的 total 是文章口径，不能用）
// - Topics：/api/tags?type=owner_blog 的条目数
// - AI·模型 / 项目·工具：/api/ai/index 的 groups（接口未就绪时模型用 stats.models 兜底）
import { computed, ref } from 'vue'
import {
  fetchAllBlogPosts, fetchPublishedTags, fetchSeries, fetchAiIndex, fetchAiTools, fetchScopedStats,
} from '../utils/blogApi.js'

export function useHomeData() {
  const articles = ref(0)
  const seriesCount = ref(0)
  const topicCount = ref(0)
  const modelCount = ref(null)
  const toolsCount = ref(null)
  const latestPost = ref(null)
  const topSeries = ref(null)
  const topTopics = ref([])
  const loading = ref(true)
  const error = ref('')

  const ready = computed(() => !loading.value && !error.value)

  async function load() {
    loading.value = true
    error.value = ''
    try {
      const all = await fetchAllBlogPosts({ force: true })
      articles.value = all.total || all.posts.length
      latestPost.value = all.posts?.[0] || null

      const [tagRes, seriesRes, indexRes, toolRes, statRes] = await Promise.all([
        fetchPublishedTags(all.posts).catch(() => ({ tags: [] })),
        fetchSeries().catch(() => null),
        fetchAiIndex(),
        fetchAiTools({ limit: 1 }).catch(() => null),
        fetchScopedStats().catch(() => null),
      ])

      // Topics 只认 /api/tags?type=owner_blog 的列表长度；stats.tags 是全表计数（含 0 篇文章的标签），不用。
      const tags = tagRes.tags || []
      topicCount.value = tags.length
      topTopics.value = tags.slice(0, 3)
      const seriesList = seriesRes?.series || []
      seriesCount.value = seriesList.length
      topSeries.value = seriesList[0] || null

      const group = (key) => indexRes.groups.find((g) => g.key === key)
      // /api/ai/index 就绪后以契约 groups 为准；未就绪时模型退回 stats.models（同为 510），
      // 工具退回工具接口实时 total。478 / 56 一律不用。
      modelCount.value = indexRes.ready
        ? (group('models')?.count ?? null)
        : (statRes ? statRes.models : null)
      toolsCount.value = indexRes.ready ? (group('tools')?.count ?? null) : (toolRes ? toolRes.total : null)
    } catch (e) {
      error.value = e?.message ? `目录没加载出来：${e.message}` : '目录没加载出来。'
    } finally {
      loading.value = false
    }
  }

  return {
    articles, seriesCount, topicCount, modelCount, toolsCount,
    latestPost, topSeries, topTopics, loading, error, ready, load,
  }
}
