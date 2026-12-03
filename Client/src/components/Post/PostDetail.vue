<template>
  <div class="post-detail-page">

    <!-- ====== 阅读进度 ====== -->
    <div class="read-progress" aria-hidden="true"><i></i></div>

    <!-- ====== 导航栏 ====== -->
    <SiteNav>
      <template #search>
        <LogSearch base-path="/blog" />
      </template>
    </SiteNav>

    <!-- ====== 文章目录（TOC） ====== -->
    <div v-if="post && toc.length" class="toc-panel" :class="{ open: tocOpen }">
      <button class="toc-toggle" @click="tocOpen = !tocOpen" :aria-expanded="tocOpen" title="文章目录">
        <span class="toc-toggle-ico" aria-hidden="true">{{ tocOpen ? '−' : '+' }}</span>
        <span class="toc-toggle-label">目录</span>
      </button>
      <nav class="toc-nav" aria-label="文章目录">
        <div class="toc-head">
          <span class="toc-title">目录</span>
          <span class="toc-count">{{ toc.length }}</span>
          <span class="toc-pct">{{ readPct }}%</span>
        </div>
        <div class="toc-bar" aria-hidden="true"><i :style="{ width: readPct + '%' }"></i></div>
        <ul class="toc-list">
          <li
            v-for="item in toc"
            :key="item.id"
            :class="[`lv-${item.level}`, { active: activeHeading === item.id }]"
          >
            <a :href="'#' + item.id" @click.prevent="scrollToHeading(item.id)">{{ item.text }}</a>
          </li>
        </ul>
      </nav>
    </div>

    <!-- ====== 加载状态 ====== -->
    <div v-if="loading" class="state-box" role="status" aria-live="polite">
      <span class="spinner" role="status" aria-label="加载中"></span>
      <span class="state-text">正在加载文章...</span>
    </div>

    <!-- ====== 错误状态 ====== -->
    <div v-else-if="error" class="state-box error" role="alert">
      <span class="err-prefix">文章暂时无法打开</span>
      <span class="state-text">{{ error }}</span>
      <router-link to="/blog" class="link-btn">← 返回首页</router-link>
    </div>

    <!-- ====== 文章内容 ====== -->
    <template v-else-if="post">
      <!-- 封面图 -->
      <div v-if="post.cover_image" class="cover-wrap">
        <img :src="post.cover_image" :alt="post.title" class="cover-img" loading="lazy" />
      </div>

      <article class="post-article">
        <header class="post-head">
        <!-- 页头像素标锚点：全局星场按它画小号标识（正文阅读面保持不透明） -->
        <div class="post-head-disc bk-head-disc" aria-hidden="true"></div>
        <p class="post-kicker">
          <router-link to="/forum">文章</router-link>
          <span class="pk-sep" aria-hidden="true">/</span>
          <router-link to="/archive">归档</router-link>
          <template v-if="post.series">
            <span class="pk-sep" aria-hidden="true">/</span>
            <router-link :to="`/series/${encodeURIComponent(post.series)}`">{{ post.series }}</router-link>
          </template>
          <span v-if="isAuthor" class="post-badge">作者</span>
        </p>

        <!-- 标题：宋体 40–44px -->
        <h1 class="post-title">{{ post.title }}</h1>

        <!-- 元信息：全部等宽数字 -->
        <div class="post-meta-line">
          <router-link v-if="post.author" :to="`/user/${post.author.username}`" class="post-author-link">
            <UserAvatar :src="post.author.avatar" :alt="(post.author.nickname || post.author.username)" size="sm" />
            <span class="author-name">@{{ post.author.username }}</span>
          </router-link>
          <time class="meta-item" :datetime="post.date">{{ post.date }}</time>
          <span class="meta-item">{{ readLabel }}</span>
          <span class="meta-item" v-if="post.word_count">{{ post.word_count }} 字</span>
          <span class="meta-item">{{ post.views || 0 }} 浏览</span>
          <span class="meta-item" v-if="updatedText">更新于 {{ updatedText }}</span>
        </div>

        <!-- 标签 -->
        <div class="post-meta-top">
          <router-link
            v-for="tag in normalizedTags"
            :key="tag.slug || tag.name"
            :to="`/forum?tag=${encodeURIComponent(tag.name)}`"
            class="post-tag"
          >#{{ tag.name }}</router-link>
          <span v-if="normalizedTags.length === 0" class="post-tag">#未分类</span>
        </div>

        </header>

        <!-- 正文 -->
        <div class="font-tools" role="group" aria-label="正文字号">
          <span class="font-tools-label">字号</span>
          <button
            v-for="s in fontSteps" :key="s.size" type="button"
            class="font-btn" :class="{ active: fontSize === s.size }"
            :aria-pressed="fontSize === s.size"
            @click="setFontSize(s.size)"
          >{{ s.label }}</button>
        </div>

        <div class="post-content markdown-body" v-html="renderedContent" :style="{ fontSize: fontSize + 'px' }"></div>

        <!-- 图片灯箱 -->
        <div v-if="lightbox" class="lightbox" role="dialog" aria-modal="true" aria-label="图片预览" @click="lightbox = ''">
          <img :src="lightbox" alt="" />
          <button class="lightbox-close" type="button" aria-label="关闭预览" @click.stop="lightbox = ''">×</button>
        </div>

        <!-- 底部操作 -->
        <div class="post-actions">
          <!-- 点赞按钮 -->
          <button class="btn btn-secondary btn-like" :class="{ liked: post.user_liked }" @click="onLikeClick" :disabled="liking">
            <span class="post-icon">{{ post.user_liked ? '♥' : '♡' }}</span>
            <span>{{ post.like_count || 0 }} {{ post.user_liked ? '已赞' : '点赞' }}</span>
          </button>
          <button class="btn btn-secondary btn-share" type="button" @click="sharePost">
            {{ copied ? '已复制链接' : '复制链接' }}
          </button>
          <span class="comment-count-badge">
            {{ post.comment_count || 0 }} 条评论
          </span>
          <router-link v-if="canEdit" :to="`/editor/${post.slug || post.id}`" class="btn btn-primary btn-edit">
            编辑文章
          </router-link>
          <button v-if="canDelete" class="btn btn-danger btn-delete" @click="confirmDeletePost">
            删除文章
          </button>
          <router-link to="/blog" class="btn btn-ghost btn-back">
            返回首页
          </router-link>
        </div>
        <nav class="post-nav" v-if="neighbors.prev || neighbors.next">
          <router-link v-if="neighbors.prev" class="post-nav-item prev" :to="`/post/${neighbors.prev.slug}`">
            <span class="post-nav-label">上一篇</span>
            <span class="post-nav-title">{{ neighbors.prev.title }}</span>
          </router-link>
          <span v-else class="post-nav-item empty"></span>
          <router-link v-if="neighbors.next" class="post-nav-item next" :to="`/post/${neighbors.next.slug}`">
            <span class="post-nav-label">下一篇</span>
            <span class="post-nav-title">{{ neighbors.next.title }}</span>
          </router-link>
        </nav>
        <section class="related" v-if="related.length">
          <h2 class="related-title deco-rule">Related posts</h2>
          <ul class="related-list">
            <li v-for="(r, i) in related" :key="r.slug">
              <span class="deco-idx">{{ String(i + 1).padStart(2, '0') }}</span>
              <router-link :to="`/post/${r.slug}`" class="deco-link">{{ r.title }}</router-link>
              <span class="related-date">{{ r.date }}</span>
            </li>
          </ul>
        </section>
      </article>

      <!-- 评论区 -->
      <section class="comment-section" v-if="post">
        <div class="comment-head">
          
          <span class="section-title deco-rule">Comments</span>
          <span class="section-count">— {{ commentList.length }} 条评论</span>
        </div>

        <!-- 发表评论 -->
        <div v-if="isLoggedIn" class="comment-form">
          <textarea
            v-model="commentText"
            class="comment-textarea"
            placeholder="写评论…"
            rows="3"
            maxlength="2000"
            :disabled="commenting"
          ></textarea>
          <div class="comment-form-actions">
            <span class="comment-char-count">{{ commentText.length }}/2000</span>
            <button class="btn btn-primary btn-sm btn-comment-submit" @click="submitComment()" :disabled="commenting || !commentText.trim()">
              {{ commenting ? '发布中…' : '发表评论' }}
            </button>
          </div>
          <span v-if="commentError" class="comment-err">{{ commentError }}</span>
        </div>
        <div v-else class="comment-login-hint">
          <router-link to="/login">登录</router-link> 后即可发表评论
        </div>

        <!-- 评论列表 -->
        <div v-if="commentList.length > 0" class="comment-list">
          <div v-for="c in commentList" :key="c.id" class="comment-item">
            <UserAvatar :src="c.author.avatar" :alt="(c.author.nickname || c.author.username)" size="sm" />
            <div class="comment-body">
              <div class="comment-header">
                <router-link :to="`/user/${c.author.username}`" class="comment-author">@{{ c.author.username }}</router-link>
                <span class="comment-time">{{ formatDate(c.created_at) }}</span>
              </div>
              <p class="comment-content">{{ c.content }}</p>
              <div class="comment-actions">
                <button v-if="isLoggedIn" class="btn btn-ghost btn-sm btn-reply" @click="startReply(c.id)">
                  {{ replyingTo === c.id ? '取消' : '回复' }}
                </button>
                <span v-if="c.replies && c.replies.length" class="reply-count">{{ c.replies.length }} 条回复</span>
                <button
                  v-if="canDeleteComment(c)"
                  class="btn btn-ghost btn-sm btn-comment-delete"
                  @click="deleteComment(c.id)"
                  :disabled="deletingComment === c.id"
                >{{ deletingComment === c.id ? '…' : '删除' }}</button>
              </div>

              <!-- 回复输入 -->
              <div v-if="replyingTo === c.id" class="reply-form">
                <textarea
                  v-model="replyText"
                  class="comment-textarea"
                  placeholder="写回复…"
                  rows="2"
                  :disabled="commenting"
                ></textarea>
                <div class="comment-form-actions">
                  <button class="btn btn-primary btn-sm btn-comment-submit" @click="submitComment(c.id)" :disabled="commenting || !replyText.trim()">
                    {{ commenting ? '发布中…' : '回复' }}
                  </button>
                </div>
              </div>

              <!-- 嵌套回复 -->
              <div v-if="c.replies && c.replies.length" class="reply-list">
                <div v-for="r in c.replies" :key="r.id" class="comment-item reply-item">
                  <UserAvatar :src="r.author.avatar" :alt="(r.author.nickname || r.author.username)" size="xs" />
                  <div class="comment-body">
                    <div class="comment-header">
                      <router-link :to="`/user/${r.author.username}`" class="comment-author">@{{ r.author.username }}</router-link>
                      <span class="comment-time">{{ formatDate(r.created_at) }}</span>
                    </div>
                    <p class="comment-content">{{ r.content }}</p>
                    <button
                      v-if="canDeleteComment(r)"
                      class="btn btn-ghost btn-sm btn-comment-delete"
                      @click="deleteComment(r.id)"
                      :disabled="deletingComment === r.id"
                    >{{ deletingComment === r.id ? '…' : '删除' }}</button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="!commentLoading" class="comment-empty">
          <span>暂无评论，欢迎留下第一条。</span>
        </div>
      </section>

      <!-- 作者卡片 -->
      <div v-if="post.author" class="author-card">
        <router-link :to="`/user/${post.author.username}`" class="author-card-inner">
          <UserAvatar :src="post.author.avatar" :alt="(post.author.nickname || post.author.username)" size="md" />
          <div class="author-card-body">
            <span class="author-card-name">@{{ post.author.username }}</span>
            <span v-if="post.author.nickname" class="author-card-nick">{{ post.author.nickname }}</span>
            <span class="author-card-bio" v-if="post.author.bio">{{ post.author.bio }}</span>
          </div>
        </router-link>
      </div>

      <span class="deco-end" aria-hidden="true"></span>
    </template>

    <SiteFooter :command="'文章：' + slug" />

    <!-- 确认弹窗 -->
    <ConfirmModal
      :visible="showDeleteModal"
      :title="'删除文章'"
      :message="'确定永久删除 &quot;' + (post?.title || '') + '&quot;? 此操作无法撤销。'"
      confirm-text="删除"
      cancel-text="取消"
      loading-label="提交中"
      :danger="true"
      :loading="deleting"
      @confirm="handleDelete"
      @cancel="showDeleteModal = false"
    />
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { stripMarkdown } from '../../utils/excerpt.js'
import { renderMarkdown } from '../../utils/markdown.js'
import { useAuth, getToken } from '../../stores/auth.js'
import { isGuest } from '../../stores/auth.js'
import ConfirmModal from '../Admin/ConfirmModal.vue'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogSearch from '../common/LogSearch.vue'
import UserAvatar from '../common/UserAvatar.vue'
import { useComments } from '../../composables/useComments.js'

const route = useRoute()
const router = useRouter()
const { currentUser, isLoggedIn, isAdmin } = useAuth()

const API_BASE = '/api'

const slug = computed(() => route.params.slug)

// ====== 状态 ======
const post = ref(null)

// 后端给的是 "9 min read" 这类英文，页面统一成「9 分钟」
const readLabel = computed(() => {
  const m = String(post.value?.read_time || '').match(/(\d+)/)
  return m ? `${m[1]} 分钟` : '短读'
})
const loading = ref(true)
const error = ref('')

// 上下篇 / 相关文章
const neighbors = ref({ prev: null, next: null })
const related = ref([])

// 删除确认
const showDeleteModal = ref(false)
const deleting = ref(false)

// 点赞
const liking = ref(false)

// ====== 评论（数据层 composable） ======
const {
  commentList, commentLoading, commentText, commentError, commenting,
  replyingTo, replyText, deletingComment,
  fetchComments, submitComment, startReply, deleteComment, canDeleteComment, formatDate,
} = useComments({ post, slug })

function confirmDeletePost() {
  showDeleteModal.value = true
}

async function handleDelete() {
  if (!post.value) return
  deleting.value = true
  try {
    const res = await fetch(`${API_BASE}/posts/${post.value.slug || slug.value}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${getToken()}` },
    })
    if (!res.ok) throw new Error((await res.json()).message || '删除失败')
    router.push('/blog')
  } catch (e) {
    error.value = e.message
  } finally {
    deleting.value = false
    showDeleteModal.value = false
  }
}

// ====== 点赞点击（未登录/游客先提示登录） ======
function onLikeClick() {
  if (!isLoggedIn.value) {
    // 未登录 → 跳转登录页（HR 等访客看到提示后自行登录）
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  toggleLike()
}

// ====== 点赞/取消赞 ======
async function toggleLike() {
  if (!post.value || !isLoggedIn.value) return
  liking.value = true
  try {
    const res = await fetch(`${API_BASE}/posts/${slug.value}/like`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getToken()}` },
    })
    const data = await res.json()
    if (res.ok) {
      post.value.like_count = data.like_count
      post.value.user_liked = data.liked
    }
  } catch { /* ignore */ }
  finally { liking.value = false }
}

// ====== 当前用户是否为作者 ======
const isAuthor = computed(() => {
  if (!currentUser.value || !post.value?.author) return false
  return currentUser.value.username === post.value.author.username
})
const canEdit = computed(() => isAuthor.value || isAdmin.value)
const canDelete = computed(() => isAuthor.value || isAdmin.value)

// ====== Markdown 渲染（XSS 消毒） ======
const renderedContent = computed(() => {
  return renderMarkdown(post.value?.content, { demoteH1: true, dark: true })
})

// ====== 文章目录（TOC） ======
const toc = ref([])
const tocOpen = ref(false)
const activeHeading = ref('')
const readPct = ref(0)
let tocObserver = null
let pctRaf = 0

function updateReadPct() {
  if (pctRaf) return
  pctRaf = requestAnimationFrame(() => {
    pctRaf = 0
    const doc = document.documentElement
    const max = Math.max(1, doc.scrollHeight - window.innerHeight)
    readPct.value = Math.min(100, Math.max(0, Math.round((window.scrollY / max) * 100)))
  })
}

// ====== 阅读进度 / 字号 / 代码复制 / 图片灯箱 ======
const lightbox = ref('')
const FONT_KEY = 'blog-post-font-size'
const fontSteps = [{ size: 15, label: '小' }, { size: 17, label: '中' }, { size: 19, label: '大' }]
const fontSize = ref(Number(localStorage.getItem(FONT_KEY)) || 17)

function setFontSize(size) {
  fontSize.value = size
  localStorage.setItem(FONT_KEY, String(size))
}

function enhanceImages() {
  const content = document.querySelector('.post-content')
  if (!content) return
  content.querySelectorAll('img').forEach((img) => {
    if (img.dataset.zoomBound) return
    img.dataset.zoomBound = '1'
    img.classList.add('zoomable')
    img.addEventListener('click', () => { lightbox.value = img.src })
  })
}

function onKeydown(e) {
  if (e.key === 'Escape' && lightbox.value) lightbox.value = ''
}

function refreshToc() {
  const content = document.querySelector('.post-content')
  if (!content) { toc.value = []; return }
  const hs = content.querySelectorAll('h2, h3, h4')
  const items = []
  hs.forEach((h, i) => {
    if (!h.id) h.id = 'sec-' + (i + 1)
    const level = Number(h.tagName[1])
    const text = (h.textContent || '').trim()
    if (text) items.push({ id: h.id, text, level })
  })
  toc.value = items
  observeHeadings(items.map((x) => x.id))
}

function observeHeadings(ids) {
  if (tocObserver) { tocObserver.disconnect(); tocObserver = null }
  if (!ids.length) return
  tocObserver = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) activeHeading.value = e.target.id
  }, { rootMargin: '-88px 0px -70% 0px', threshold: 0 })
  ids.forEach((id) => {
    const el = document.getElementById(id)
    if (el) tocObserver.observe(el)
  })
}

function scrollToHeading(id) {
  const el = document.getElementById(id)
  if (!el) return
  // 偏移交给 CSS 的 scroll-margin-top（style.css 已给 markdown 标题设 84px），
  // 这里不再手算，避免改顶部栏高度时两处不同步。
  el.scrollIntoView({ block: 'start', behavior: 'smooth' })
  activeHeading.value = id
}

watch(renderedContent, async () => {
  await nextTick()
  refreshToc()
  enhanceImages()
})

// ====== 标签归一化（兼容新旧格式） ======
const normalizedTags = computed(() => {
  if (post.value?.tags && Array.isArray(post.value.tags) && post.value.tags.length > 0) {
    return post.value.tags.map(t => typeof t === 'string' ? { name: t, slug: t } : t)
  }
  if (post.value?.tag && typeof post.value.tag === 'string') {
    return [{ name: post.value.tag, slug: post.value.tag }]
  }
  return []
})

// ====== 请求序号守卫（防快速切文章时旧响应覆盖） ======
let fetchSeq = 0

// ====== 获取文章 ======
async function fetchPost() {
  const mySeq = ++fetchSeq
  loading.value = true
  error.value = ''

  try {
    // 携带 token 以便作者/admin 预览草稿/归档
    const headers = getToken() && !isGuest() ? { Authorization: `Bearer ${getToken()}` } : {}
    const res = await fetch(`${API_BASE}/posts/${slug.value}`, { headers })
    const data = await res.json()

    if (!res.ok) {
      if (res.status === 404) throw new Error('文章不存在')
      throw new Error(data.message || '请求失败')
    }

    if (mySeq !== fetchSeq) return // 丢弃过期响应
    post.value = data.post
    updateSeoMeta(data.post)
    fetchAdjacent(data.post.slug || slug.value)
  } catch (e) {
    if (mySeq !== fetchSeq) return
    error.value = e.message || '获取文章失败'
  } finally {
    if (mySeq === fetchSeq) loading.value = false
  }
}

// ====== 分享：复制链接 ======
const copied = ref(false)
async function sharePost() {
  const url = `${SITE_URL}/post/${post.value?.slug || slug.value}`
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url)
    else { const t=document.createElement('textarea'); t.value=url; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove() }
    copied.value = true
    setTimeout(() => { copied.value = false }, 1600)
  } catch { /* 复制失败静默 */ }
}

// ====== 更新日期（与创建日期相差>1天才显示）======
const updatedText = computed(() => {
  const p = post.value
  if (!p || !p.updated_at || !p.created_at) return ''
  const u = new Date(p.updated_at), c = new Date(p.created_at)
  if (isNaN(u) || isNaN(c) || u - c < 86400000) return ''
  return u.toISOString().split('T')[0]
})

// ====== 上下篇 / 相关文章 ======
async function fetchAdjacent(slugVal) {
  try {
    const [nbRes, rlRes] = await Promise.all([
      fetch(`${API_BASE}/posts/${slugVal}/neighbors`),
      fetch(`${API_BASE}/posts/${slugVal}/related`),
    ])
    neighbors.value = nbRes.ok ? await nbRes.json() : { prev: null, next: null }
    const rl = rlRes.ok ? await rlRes.json() : { related: [] }
    related.value = rl.related || []
  } catch {
    neighbors.value = { prev: null, next: null }
    related.value = []
  }
}

// ====== 动态 SEO（document.title + OpenGraph） ======
const SITE_URL = 'https://blog.woodwhite.top'

function setMeta(selector, attr, value) {
  let el = document.querySelector(selector)
  if (!el) {
    el = document.createElement('meta')
    const [_, property, content] = selector.match(/meta\[(\w+)=\"([^\"]+)\"\]/)
    el.setAttribute(property, content)
    document.head.appendChild(el)
  }
  el.setAttribute(attr, value)
}

function updateSeoMeta(p) {
  if (!p) return
  const title = `${p.title} — woodwhite's blog`
  const desc = stripMarkdown(p.excerpt || p.content || '', 150)
  const url = `${SITE_URL}/post/${p.slug}`
  const image = p.cover_image ? `${SITE_URL}${p.cover_image}` : `${SITE_URL}/og-default.jpg`

  document.title = title
  setMeta('meta[name="description"]', 'content', desc)
  setMeta('meta[property="og:title"]', 'content', title)
  setMeta('meta[property="og:description"]', 'content', desc)
  setMeta('meta[property="og:url"]', 'content', url)
  setMeta('meta[property="og:type"]', 'content', 'article')
  if (p.cover_image) setMeta('meta[property="og:image"]', 'content', image)
  setMeta('meta[name="twitter:title"]', 'content', title)
  setMeta('meta[name="twitter:description"]', 'content', desc)
  setMeta('link[rel="canonical"]', 'href', url)
}

// ====== 离开文章页时恢复默认 SEO（防标题/OG 残留） ======
function resetSeoMeta() {
  document.title = "woodwhite's blog"
  setMeta('meta[name="description"]', 'content', 'A personal engineering log: systems, models, and AI put to work.')
  setMeta('meta[property="og:title"]', 'content', "woodwhite's blog")
  setMeta('meta[property="og:description"]', 'content', 'Systems, models, and AI put to work.')
  setMeta('meta[property="og:url"]', 'content', SITE_URL)
  setMeta('meta[property="og:type"]', 'content', 'website')
  setMeta('meta[name="twitter:title"]', 'content', "woodwhite's blog")
  setMeta('meta[name="twitter:description"]', 'content', 'Systems, models, and AI put to work.')
  setMeta('link[rel="canonical"]', 'href', SITE_URL)
}

// ====== 生命周期 ======
onMounted(() => {
  fetchPost()
  fetchComments()
  updateReadPct()
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('scroll', updateReadPct, { passive: true })
})
watch(slug, () => { fetchPost(); fetchComments() })
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('scroll', updateReadPct)
  if (pctRaf) cancelAnimationFrame(pctRaf)
  if (tocObserver) tocObserver.disconnect()
})
onBeforeUnmount(() => { resetSeoMeta() })
</script>

<style scoped>
.post-detail-page {
  min-height: 100dvh;
  background: transparent;
  color: var(--text);
  font-family: var(--font-sans);
  overflow-x: clip;
}

/* 顶栏下一条 1px 阅读进度线（滚动驱动，无 JS）；不支持时直接不显示 */
.read-progress {
  position: fixed;
  top: 56px;
  left: 0;
  right: 0;
  height: 1px;
  z-index: 90;
  pointer-events: none;
}
.read-progress i {
  display: block;
  height: 1px;
  width: 100%;
  background: var(--signal);
  transform: scaleX(0);
  transform-origin: 0 50%;
  animation: readProgress linear both;
  animation-timeline: scroll(root);
}
@keyframes readProgress { to { transform: scaleX(1); } }
@supports not (animation-timeline: scroll()) { .read-progress { display: none; } }
/* 文章页用顶栏下的进度线，不再叠 App.vue 顶部那条 */
html.blog-dark:has(.post-detail-page) .scroll-progress { display: none; }

/* ---------- 目录 ---------- */
.toc-panel {
  position: fixed;
  top: 96px;
  max-height: calc(100dvh - 128px);
  overflow-y: auto;
  scrollbar-width: none;
  right: var(--page-edge);
  width: 224px;
  z-index: 60;
  border-left: 1px solid var(--line);
  padding-left: 16px;
}
.toc-panel::-webkit-scrollbar { width: 0; }
.toc-toggle { display: none; }
.toc-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding-bottom: 8px;
}
.toc-title {
  font-family: var(--bk-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
  color: var(--faint);
  text-transform: uppercase;
}
.toc-count { font-family: var(--bk-mono); font-size: 10px; color: var(--faint); }
.toc-pct {
  margin-left: auto;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 10px;
  color: var(--ok);
}
.toc-bar {
  height: 2px;
  background: rgba(255, 255, 255, 0.08);
  margin-bottom: 12px;
}
.toc-bar i {
  display: block;
  height: 100%;
  background: var(--ok);
  transition: width 120ms linear;
}
.toc-list { list-style: none; margin: 0; padding: 0; }
.toc-list li { margin: 0; }
.toc-list a {
  display: block;
  margin-left: -17px;
  padding: 4px 0 4px 15px;
  border-left: 2px solid transparent;
  font-size: 12px;
  line-height: 1.5;
  color: var(--faint);
  text-decoration: none;
  transition: color var(--dur-hover) var(--ease-out), border-color var(--dur-hover) var(--ease-out);
}
.toc-list a:hover { color: var(--ink); }
.toc-list li.active a {
  color: var(--ink);
  border-left-color: var(--ok);
}
.toc-list .lv-3 a { padding-left: 25px; }
.toc-list .lv-4 a { padding-left: 35px; }

/* ---------- 状态 ---------- */
.state-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 96px 24px;
  font-size: 13px;
  color: var(--text-secondary);
}
.state-box.error { color: var(--err); }
.spinner {
  width: 14px;
  height: 14px;
  border: 1px solid var(--line);
  border-top-color: var(--signal);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.err-prefix { font-family: var(--bk-mono); font-size: 11px; letter-spacing: 0.08em; }
.link-btn {
  padding: 0;
  border: 0;
  background: none;
  color: var(--ink);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  border-bottom: 1px solid var(--line);
}

/* ---------- 文章 ----------
   版心：与首页/列表同一条轴（tokens.css §3）——左缘恒等于站点版心左缘
   （--page-edge，无滚动条实测 1440→80 / 1920→320 / 2560→640），不再按视口居中；

   列宽取 min(--measure, --page-inner)：在 16px 下 68ch ≈ 721px，正文（17px 衬线）
   落在 64ch，仍在 68ch 上限内；标题块与正文同宽，不会「标题比正文宽一截」。 */
.cover-wrap,
.post-article {
  width: min(var(--measure), var(--page-inner));
  margin-left: var(--page-edge);
  margin-right: auto;
  padding-inline: 0;
}
.cover-wrap { margin-block: 40px 0; }
.cover-img { width: 100%; border: 1px solid var(--line); background: var(--deeper); }

.post-article {
  padding-block: 52px 0;
  /* 页头让星场透上来（像素标在正文之上可见），阅读面单独保底 */
  background: transparent;
}
.post-head { position: relative; margin-bottom: 34px; padding-right: 150px; }
/* 与 LogHeader 的 .bk-head-disc 同一锚点：桌面右上、窄屏右下，不压标题与标签 */
.post-head-disc {
  position: absolute;
  top: 6px;
  right: 0;
  width: 150px;
  height: 110px;
  pointer-events: none;
}
.post-kicker {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 7px;
  margin: 0 0 22px;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--faint);
}
.post-kicker a { color: var(--faint); text-decoration: none; }
.post-kicker a:hover { color: var(--ink); }
.pk-sep { color: var(--text-hint); }
.post-badge {
  margin-left: 8px;
  padding: 1px 6px;
  border: 1px solid var(--line);
  font-size: 9.5px;
  letter-spacing: 0.12em;
  color: var(--signal);
}
.post-title {
  margin: 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(36px, 4vw, 44px);
  line-height: 1.24;
  letter-spacing: 0.02em;
  color: var(--ink);
  text-wrap: balance;
}
.post-meta-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin: 22px 0 0;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  letter-spacing: 0.06em;
  color: var(--faint);
}
.post-author-link { display: inline-flex; align-items: center; gap: 7px; text-decoration: none; }
.author-name { color: var(--text-secondary); }
.author-name:hover { color: var(--ink); }
.post-meta-line > :not(:first-child)::before {
  content: "";
  display: inline-block;
  width: 1px; height: 10px;
  margin-right: 10px;
  background: var(--line);
  vertical-align: -1px;
}
/* 窄屏换行时发丝分隔会落在行首/行尾变成孤线：改成纯间距 */
@media (max-width: 720px) {
  .post-meta-line { column-gap: 14px; }
  .post-meta-line > :not(:first-child)::before { content: none; }
}
.post-meta-top { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 0; }
.post-tag {
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--faint);
  text-decoration: none;
  border: 1px solid var(--line);
  padding: 3px 8px;
  transition: color var(--dur-hover) var(--ease-out), border-color var(--dur-hover) var(--ease-out);
}
.post-tag:hover { color: var(--ink); border-color: var(--border-strong); }

/* 字号调节：一行小控件，贴在正文上方 */
.font-tools {
  display: flex;
  align-items: center;
  gap: 4px;
  margin: 0 0 18px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
}
.font-tools-label {
  margin-right: 6px;
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--faint);
}
.font-btn {
  min-width: 28px;
  height: 26px;
  padding: 0;
  border: 1px solid transparent;
  background: none;
  color: var(--faint);
  font-family: var(--bk-mono);
  font-size: 11px;
  cursor: pointer;
}
.font-btn:hover { color: var(--ink); }
.font-btn.active { color: var(--ink); border-color: var(--line); }

.post-content { margin: 0 0 48px; background: var(--ground); }

/* 图片灯箱 */
.lightbox {
  position: fixed;
  inset: 0;
  z-index: 500;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
  background: rgba(0, 0, 0, 0.88);
  cursor: zoom-out;
}
.lightbox img { max-width: 100%; max-height: 100%; border: 1px solid var(--line); }
.lightbox-close {
  position: fixed;
  top: 20px;
  right: 24px;
  width: 40px;
  height: 40px;
  border: 1px solid var(--line);
  background: var(--panel);
  color: var(--text);
  font-size: 18px;
  cursor: pointer;
}

/* ---------- 文末操作 ---------- */
.post-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 22px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.post-actions .btn { min-height: 38px; padding: 0 14px; font-size: 12.5px; }
.btn-like.liked { color: var(--signal); border-color: var(--accent); }
.comment-count-badge {
  font-family: var(--bk-mono);
  font-size: 10.5px;
  letter-spacing: 0.06em;
  color: var(--faint);
}
.post-actions .btn-edit,
.post-actions .btn-delete,
.post-actions .btn-back { margin-left: auto; }
.post-actions .btn-back:first-of-type { margin-left: auto; }

/* ---------- 上一篇 / 下一篇 ---------- */
.post-nav {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 32px;
  margin-top: 8px;
  border-bottom: 1px solid var(--line);
}
.post-nav-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 84px;
  padding: 18px 0;
  text-decoration: none;
}
.post-nav-item.next { text-align: right; align-items: flex-end; }
.post-nav-item.empty { visibility: hidden; }
.post-nav-label {
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.12em;
  color: var(--faint);
  text-transform: uppercase;
}
.post-nav-title {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 17px;
  line-height: 1.5;
  color: var(--text);
  transition: color var(--dur-hover) var(--ease-out);
}
.post-nav-item:hover .post-nav-title { color: var(--signal-hover); }

/* ---------- 相关文章 ---------- */
.related { padding: 40px 0 8px; }
.related-title {
  margin: 0 0 12px;
  font-family: var(--bk-mono);
  font-size: 10.5px;
  font-weight: 400;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--faint);
}
.related-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
.related-list li {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.related-list a {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 17px;
  line-height: 1.5;
  color: var(--text);
  text-decoration: none;
}
.related-list a:hover { color: var(--signal-hover); }
.related-list .deco-idx { font-family: var(--bk-mono); font-size: 10px; color: var(--faint); }
.related-date { font-family: var(--bk-mono); font-size: 10px; color: var(--faint); }

/* ---------- 评论 ---------- */
.comment-section {
  width: min(var(--measure), var(--page-inner));
  margin-left: var(--page-edge);
  margin-right: auto;
  padding: 0 0 56px;
  background: var(--ground);
}
.comment-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 20px 0 14px;
  border-top: 1px solid var(--line);
}
.section-title {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 21px;
  letter-spacing: 0.02em;
  color: var(--ink);
}
.section-count { font-family: var(--bk-mono); font-size: 10.5px; color: var(--faint); }
.comment-form { margin-bottom: 24px; }
.comment-textarea {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 0;
  background: var(--panel);
  color: var(--text);
  font-family: var(--font-sans);
  font-size: 13.5px;
  line-height: 1.7;
  resize: vertical;
}
.comment-textarea:focus { outline: none; border-color: var(--border-strong); }
.comment-form-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 10px;
}
.comment-char-count { font-family: var(--bk-mono); font-size: 10px; color: var(--faint); }
.comment-form-actions .btn { min-height: 34px; padding: 0 16px; font-size: 12.5px; }
.comment-err { display: block; margin-top: 8px; font-size: 12px; color: var(--err); }
.comment-login-hint {
  padding: 16px 0 24px;
  font-size: 13px;
  color: var(--text-secondary);
}
.comment-login-hint a { color: var(--ink); border-bottom: 1px solid var(--line); }
.comment-list { border-top: 1px solid var(--line); }
.comment-item {
  display: flex;
  gap: 12px;
  padding: 16px 0;
  border-bottom: 1px solid var(--line);
}
.comment-body { min-width: 0; flex: 1; }
.comment-header { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.comment-author {
  font-family: var(--bk-mono);
  font-size: 11px;
  color: var(--text);
  text-decoration: none;
}
.comment-author:hover { color: var(--ink); }
.comment-time { font-family: var(--bk-mono); font-size: 10px; color: var(--faint); }
.comment-content {
  margin: 8px 0 0;
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--text-secondary);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.comment-actions { display: flex; align-items: center; gap: 12px; margin-top: 8px; }
.btn-reply, .btn-comment-delete {
  min-height: 28px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--faint);
  font-size: 11px;
  cursor: pointer;
}
.btn-reply:hover, .btn-comment-delete:hover { color: var(--ink); }
.reply-count { font-family: var(--bk-mono); font-size: 10px; color: var(--faint); }
.reply-form { margin-top: 10px; }
.reply-list { margin-top: 6px; padding-left: 16px; border-left: 1px solid var(--line); }
.reply-item { border-bottom: 0; padding: 12px 0 4px; }
.comment-empty { padding: 18px 0 28px; font-size: 13px; color: var(--faint); }

/* ---------- 作者 ---------- */
.author-card {
  width: min(var(--measure), var(--page-inner));
  margin-left: var(--page-edge);
  margin-right: auto;
  padding: 0 0 40px;
}
.author-card-inner {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px 0;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
  text-decoration: none;
}
.author-card-body { display: flex; flex-direction: column; gap: 3px; }
.author-card-name { font-family: var(--bk-mono); font-size: 11px; letter-spacing: 0.06em; color: var(--text); }
.author-card-nick { font-size: 12px; color: var(--faint); }
.author-card-bio { font-size: 12px; color: var(--faint); line-height: 1.6; }

@media (max-width: 1180px) {
  .toc-panel { display: none; }
}
@media (max-width: 720px) {
  .read-progress { top: 56px; }
  /* 窄屏只留纵向内距：横内距由版心轴（--page-edge = gutter 20px）给，
     再叠 20px 会让正文比列表页多缩一档（40 vs 20）。 */
  .post-article { padding: 34px 0 0; }
  .post-head { padding-right: 100px; }
  .post-head-disc { top: auto; bottom: 0; right: 0; width: 96px; height: 80px; }
  .cover-wrap { margin-top: 28px; }
  .post-title { font-size: 32px; }
  .post-nav { gap: 0 16px; }
  .post-nav-title { font-size: 15px; }
  .comment-section, .author-card { padding-left: 0; padding-right: 0; }
  .related-list li { grid-template-columns: 26px minmax(0, 1fr); }
  .related-date { display: none; }
}
</style>
