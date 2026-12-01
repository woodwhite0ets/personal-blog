// 博客列表的数据层：优先用后端新契约（type=owner_blog / perPage / tags?scope=published），
// 后端还没上线时自动退回旧调用，页面不白屏、不报错。
//
// 为什么需要「校验」而不是「请求成功就信」：旧版 /api/posts 会把不认识的 type 直接忽略，
// 返回 200 但内容混入论坛帖；旧版 /api/tags 也会忽略 scope。所以每个新参数都配一条
// 可验证的特征（perPage 回显、post_type、计数一致性），对不上就走旧路径。

const API = '/api'
const OWNER_BLOG = 'owner_blog'
const LEGACY_OWNER = 'owner'
const MAX_PAGES = 10

const isBlogPost = (p) => !p || !p.post_type || p.post_type === 'blog'

async function getJSON(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function buildPostsUrl({ page = 1, perPage = 10, tag = '', search = '', sort = 'latest', series = '', type = '' } = {}) {
  const q = new URLSearchParams()
  q.set('page', String(page))
  q.set('status', 'published')
  q.set('sort', sort)
  if (perPage) q.set('perPage', String(perPage))
  if (type) q.set('type', type)
  if (tag) q.set('tag', tag)
  if (search) q.set('search', search)
  if (series) q.set('series', series)
  return `${API}/posts?${q.toString()}`
}

function normalizePage(data, requested) {
  return {
    posts: Array.isArray(data?.posts) ? data.posts : [],
    page: Number(data?.page) || requested.page,
    perPage: Number(data?.perPage) || requested.perPage,
    totalPages: Number(data?.totalPages) || 1,
    total: Number(data?.total) || 0,
  }
}

/**
 * 单页文章（新契约优先，失败退回旧接口并客户端过滤博客帖）。
 * 返回里 contract 标出这次实际走的是哪条路径，PR 里可以据此对齐后端。
 */
export async function fetchBlogIndex({ page = 1, perPage = 12, tag = '', search = '', sort = 'latest', series = '' } = {}) {
  try {
    const data = await getJSON(buildPostsUrl({ page, perPage, tag, search, sort, series, type: OWNER_BLOG }))
    const out = normalizePage(data, { page, perPage })
    const ok = (out.posts.length === 0 || out.perPage === perPage) && out.posts.every(isBlogPost)
    if (ok) return { ...out, contract: OWNER_BLOG, totalTrusted: true }
  } catch { /* 后端未上线：走旧路径 */ }

  const data = await getJSON(buildPostsUrl({ page, perPage: 0, tag, search, sort, series, type: LEGACY_OWNER }))
  const out = normalizePage(data, { page, perPage: 10 })
  const raw = out.posts
  const posts = raw.filter(isBlogPost)
  // 旧接口的 total 含论坛帖；这一页没有帖子被过滤掉时才可以信任它
  return { ...out, posts, perPage: out.perPage || 10, contract: 'legacy', totalTrusted: posts.length === raw.length }
}

let allCache = { at: 0, posts: null, total: 0, contract: '' }

/**
 * 全量已发布博客文章（归档 / 标签兜底共用）。
 * 归档的 total 与首页「已发布 N 篇」同源：都来自 /api/posts?type=owner_blog 的 total。
 * 数据量小（当前 18 篇），一次取全再在前端分组；超过 10 页就停，避免异常数据把页面拖死。
 */
export async function fetchAllBlogPosts({ force = false } = {}) {
  if (!force && allCache.posts && Date.now() - allCache.at < 60000) return allCache

  // 1) 新契约：perPage=50 一次拿 50 篇，回显 perPage 即为支持
  try {
    const posts = []
    let page = 1
    let totalPages = 1
    let serverTotal = 0
    let supported = false
    do {
      const data = await getJSON(buildPostsUrl({ page, perPage: 50, type: OWNER_BLOG }))
      const out = normalizePage(data, { page, perPage: 50 })
      if (!out.posts.every(isBlogPost)) throw new Error('contract mismatch')
      if (out.posts.length && out.perPage !== 50) throw new Error('perPage not echoed')
      supported = true
      serverTotal = page === 1 ? out.total : serverTotal
      posts.push(...out.posts)
      totalPages = out.totalPages
      page++
    } while (page <= totalPages && page <= MAX_PAGES)
    if (supported) {
      allCache = { at: Date.now(), posts, total: serverTotal || posts.length, contract: OWNER_BLOG }
      return allCache
    }
  } catch { /* 落到旧路径 */ }

  // 2) 旧接口：type=owner（旧版语义），客户端只留博客帖
  const posts = []
  let page = 1
  let totalPages = 1
  do {
    const data = await getJSON(buildPostsUrl({ page, perPage: 0, type: LEGACY_OWNER }))
    const out = normalizePage(data, { page, perPage: 10 })
    posts.push(...out.posts.filter(isBlogPost))
    totalPages = out.totalPages
    page++
  } while (page <= totalPages && page <= MAX_PAGES)

  allCache = { at: Date.now(), posts, total: posts.length, contract: 'legacy' }
  return allCache
}

/** 从文章列表里数标签（与列表同口径，后端未上线时兜底） */
export function tagsFromPosts(posts) {
  const map = new Map()
  for (const p of posts || []) {
    const tags = Array.isArray(p.tags) && p.tags.length
      ? p.tags.map((t) => (typeof t === 'string' ? t : t.name))
      : (p.tag && p.tag !== 'uncategorized' ? [p.tag] : [])
    for (const name of new Set(tags.filter(Boolean))) {
      map.set(name, (map.get(name) || 0) + 1)
    }
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, post_count: count }))
    .sort((a, b) => b.post_count - a.post_count || a.name.localeCompare(b.name))
}

/**
 * 已发布范围内的标签。优先 /api/tags?type=owner_blog（与首页同谓词），
 * 后端未跟上时退回 scope=published&post_type=blog；新接口只接受「与列表完全一致」
 * 的结果，否则用文章列表现数，保证首页主题计数和归档对得上。
 */
export async function fetchPublishedTags(posts) {
  const derived = tagsFromPosts(posts)
  const match = (raw, contract) => {
    const list = (Array.isArray(raw) ? raw : [])
      .map((t) => ({ name: t.name, post_count: Number(t.post_count) || 0 }))
      .filter((t) => t.post_count > 0)
    const same =
      list.length === derived.length &&
      list.every((t) => derived.some((d) => d.name === t.name && d.post_count === t.post_count))
    return same ? { tags: list, contract } : null
  }
  try {
    const data = await getJSON(`${API}/tags?type=owner_blog`)
    const hit = match(data?.tags, 'owner_blog')
    if (hit) return hit
  } catch { /* 后端未上线 */ }
  try {
    const data = await getJSON(`${API}/tags?scope=published&post_type=blog`)
    const hit = match(data?.tags, 'published')
    if (hit) return hit
  } catch { /* 后端未上线 */ }
  return { tags: derived, contract: 'derived' }
}

/** 作者统计：新参数的 total 必须等于列表总数，否则用列表自己算 */
export async function fetchBlogAuthors(posts) {
  try {
    const data = await getJSON(`${API}/authors?type=owner_blog`)
    const authors = Array.isArray(data?.authors) ? data.authors : []
    if (authors.length && Number(data.total_published) === posts.length) {
      return { authors, total: posts.length, contract: 'owner_blog' }
    }
  } catch { /* 后端未上线 */ }

  const map = new Map()
  for (const p of posts) {
    const a = p.author
    if (!a?.username) continue
    const cur = map.get(a.username) || { ...a, post_count: 0 }
    cur.post_count++
    map.set(a.username, cur)
  }
  const authors = [...map.values()].sort((a, b) => b.post_count - a.post_count || a.username.localeCompare(b.username))
  return { authors, total: posts.length, contract: 'derived' }
}

/**
 * 站点统计。优先 /api/stats?scope=owner_blog（博客口径）；旧后端忽略 scope，
 * 返回全站数字——用 posts 是否等于首页 N 判定是否真的生效，未生效则退回全站
 * 并在文案上标「全站」，不让人误以为是博客口径。
 */
const normalizeStats = (data, scoped) => ({
  ...data,
  posts: Number(data.posts) || 0,
  views: Number(data.views) || 0,
  comments: Number(data.comments) || 0,
  tags: Number(data.tags) || 0,
  uptimeDays: Number(data.uptimeDays) || 0,
  models: Number(data.models) || 0,
  tools: Number(data.tools) || 0,
  scoped,
})

/** 博客口径统计（不校验 posts，用于 /ai 这类没有文章列表的页面） */
export async function fetchScopedStats() {
  const data = await getJSON(`${API}/stats?scope=owner_blog`)
  return normalizeStats(data, true)
}

export async function fetchStats(expectedPosts) {
  try {
    const data = await getJSON(`${API}/stats?scope=owner_blog`)
    const out = normalizeStats(data, true)
    if (out.posts === Number(expectedPosts)) return out
  } catch { /* 后端未上线 */ }
  const data = await getJSON(`${API}/stats`)
  return normalizeStats(data, false)
}

/**
 * 系列（数据门控）：/api/series?type=owner_blog → {series:[{name,post_count}], total}。
 * 接口不存在或返回空系列时整块不渲染，绝不由第一页文章自算。
 */
export async function fetchSeries() {
  try {
    const data = await getJSON(`${API}/series?type=owner_blog`)
    const series = Array.isArray(data?.series)
      ? data.series
          .map((s) => ({ name: String(s?.name || '').trim(), post_count: Number(s?.post_count) || 0 }))
          .filter((s) => s.name && s.post_count > 0)
      : null
    if (!series || !series.length) return null
    return { series, total: Number(data.total) || 0 }
  } catch {
    return null
  }
}

/** 今日 AI 榜单：空数据整块隐藏（返回空数组） */
export async function fetchDailyTop(limit = 3) {
  try {
    const data = await getJSON(`${API}/ai-daily/latest?limit=${limit}`)
    return {
      items: Array.isArray(data?.items) ? data.items.slice(0, limit) : [],
      date: data?.date || '',
    }
  } catch {
    return { items: [], date: '' }
  }
}

/** 工具精选：featured 不足 6 个由首页补占位 */
export async function fetchFeaturedTools(limit = 6) {
  try {
    const data = await getJSON(`${API}/ai-tools?mode=featured&limit=${limit}`)
    return (Array.isArray(data?.items) ? data.items : []).slice(0, limit)
  } catch {
    return []
  }
}

/**
 * 工具库索引：/api/ai-tools 的 total 由接口给，前端不自己数。
 * category 只用于让后端分组（例如 model），不在客户端硬分组。
 */
export async function fetchAiTools({ category = '', mode = '', limit = 12, page = 1, sort = '' } = {}) {
  const q = new URLSearchParams()
  if (category) q.set('category', category)
  if (mode) q.set('mode', mode)
  if (limit) q.set('limit', String(limit))
  if (page > 1) q.set('page', String(page))
  if (sort) q.set('sort', sort)
  const data = await getJSON(`${API}/ai-tools?${q.toString()}`)
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    total: Number(data?.total) || 0,
    categories: Array.isArray(data?.categories) ? data.categories : [],
  }
}

/**
 * AI 索引契约（/api/ai/index）：分组名称、计数、链接都由接口给，前端不拼口径。
 * 接口未就绪时 ready=false；模型组此时不显示数字。
 */
export async function fetchAiIndex() {
  try {
    const data = await getJSON(`${API}/ai/index`)
    const groups = Array.isArray(data?.groups)
      ? data.groups.map((g) => ({
          key: String(g?.key || ''),
          label: String(g?.label || ''),
          count: Number(g?.count) || 0,
          href: String(g?.href || ''),
        })).filter((g) => g.key)
      : []
    const daily = data?.daily && typeof data.daily === 'object'
      ? { date: String(data.daily.date || ''), count: Number(data.daily.count) || 0 }
      : null
    return { groups, daily, updatedAt: data?.updated_at || '', ready: groups.length > 0 }
  } catch {
    return { groups: [], daily: null, updatedAt: '', ready: false }
  }
}

/**
 * 模型目录（/api/ai/models，分页；perPage ≤200，默认 50）。
 * 接口未就绪时 ready=false —— 页面不显示数字、只留占位，不用别的数顶替。
 */
export async function fetchAiModelIndex({ page = 1, perPage = 50 } = {}) {
  try {
    const q = new URLSearchParams()
    q.set('page', String(page))
    q.set('perPage', String(perPage))
    const data = await getJSON(`${API}/ai/models?${q.toString()}`)
    const items = Array.isArray(data?.items)
      ? data.items
      : (Array.isArray(data?.models) ? data.models : [])
    return {
      items,
      total: Number(data?.total) || 0,
      page: Number(data?.page) || page,
      perPage: Number(data?.perPage) || perPage,
      totalPages: Number(data?.totalPages) || 1,
      ready: true,
    }
  } catch {
    return { items: [], total: 0, page, perPage, totalPages: 1, ready: false }
  }
}
