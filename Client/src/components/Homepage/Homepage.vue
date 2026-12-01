<template>
  <div
    ref="homeRef"
    class="blog-page bk-page bk-home"
    :class="{ 'is-deck': deckOn, 'is-motion-ready': motionReady }"
    :data-deck="deckOn ? 'on' : 'off'"
  >
    <!-- 星场只在页头出现一次：canvas 固定铺在视口底，页头以下落到区段外即地面色 -->
    <canvas ref="fieldRef" class="bk-field" aria-hidden="true"></canvas>

    <SiteNav>
      <template #search>
        <LogSearch base-path="/forum" />
      </template>
    </SiteNav>

    <main class="bk-deck">
      <!-- 01 · 页头：星场 + 品牌 + 最新一篇 -->
      <section id="top" class="bk-screen bk-screen-hero bk-hero" data-pattern="halo" aria-labelledby="bk-h-top">
        <span class="bk-screen-no" aria-hidden="true">01 / 07</span>
        <div class="bk-wrap">
          <div class="bk-hero-grid">
            <div class="bk-hero-text">
              <p class="bk-kicker bk-rise">OBSERVATIONS · {{ year }}</p>
              <h1 id="bk-h-top" class="bk-h1 bk-hero-name bk-rise" aria-label="woodwhite's blog">woodwhite's blog</h1>
              <p class="bk-lead bk-rise">Systems, models, and AI put to work.</p>
            </div>
            <div ref="discRef" class="bk-disc" aria-hidden="true"></div>
          </div>

          <!-- 最新一篇 -->
          <div v-if="latest" class="bk-latest bk-rise">
            <div class="bk-latest-body">
              <p class="bk-kicker">Latest</p>
              <router-link class="bk-latest-title" :to="`/post/${latest.slug || latest.id}`">{{ latest.title }}</router-link>
              <p class="bk-latest-meta">
                <span class="bk-mono">{{ metaLine(latest) }}</span>
                <span v-if="latest.is_pinned" class="bk-pin">Pinned</span>
                <span v-if="latest.tag" class="bk-latest-tag">{{ latest.tag }}</span>
              </p>
            </div>
            <div class="bk-latest-actions">
              <router-link class="bk-btn" :to="`/post/${latest.slug || latest.id}`">Read post</router-link>
              <router-link class="bk-btn bk-btn-ghost" to="/tools">Tools</router-link>
            </div>
          </div>
          <div v-else-if="loading" class="bk-latest bk-latest--skeleton" aria-hidden="true">
            <div class="bk-latest-body">
              <i class="sk-bar short"></i>
              <i class="sk-bar"></i>
              <i class="sk-bar tiny"></i>
            </div>
          </div>

          <p class="bk-facts-line bk-rise">
            <span>{{ loading ? '…' : `${total} posts` }}</span>
            <i aria-hidden="true"></i>
            <span v-if="stats.uptimeDays">Uptime {{ stats.uptimeDays }} days</span>
            <span v-else>Self-hosted</span>
          </p>
        </div>
      </section>

      <!-- 02 · 最近 -->
      <section id="latest" class="bk-screen bk-sec" aria-labelledby="bk-h-latest">
        <span class="bk-screen-no" aria-hidden="true">02 / 07</span>
        <div class="bk-wrap">
          <div class="bk-sec-head">
            <h2 id="bk-h-latest" class="bk-kicker">Recent</h2>
            <router-link class="bk-more" to="/forum">All posts →</router-link>
          </div>
          <div v-if="loading" class="bk-index" aria-hidden="true">
            <div v-for="n in 6" :key="n" class="bk-skeleton"><i></i><i></i></div>
          </div>
          <div v-else-if="error" class="bk-state bk-state-error">
            {{ error }}<button type="button" class="bk-retry" @click="load">Retry</button>
          </div>
          <ul v-else-if="recent.length" class="bk-index">
            <li v-for="(p, i) in recent" :key="p.id" class="bk-index-item">
              <router-link class="bk-row" :to="`/post/${p.slug || p.id}`">
                <span class="bk-row-no">{{ archiveNo(total - i) }}</span>
                <span class="bk-row-title">{{ p.title }}<span v-if="p.is_pinned" class="bk-pin">Pinned</span></span>
                <span class="bk-row-topic">{{ topicOf(p) }}</span>
                <span class="bk-row-meta">{{ metaLine(p) }}</span>
                <span class="bk-row-sub">{{ metaLine(p) }}</span>
              </router-link>
            </li>
          </ul>
          <p v-else class="bk-state">No posts yet.</p>
        </div>
      </section>

      <!-- 03 · 系列 + 主题（deck 两栏，长页上下堆叠） -->
      <section id="series" class="bk-screen bk-sec bk-screen-duo" aria-labelledby="bk-h-series">
        <span class="bk-screen-no" aria-hidden="true">03 / 07</span>
        <div class="bk-wrap">
          <div class="bk-duo">
            <div class="bk-duo-col bk-duo-series">
              <div class="bk-sec-head">
                <h2 id="bk-h-series" class="bk-kicker">Series</h2>
              </div>
              <p v-if="loading" class="bk-state">Loading…</p>
              <ul v-else-if="series.length" class="bk-index">
                <li v-for="s in series" :key="s.name" class="bk-index-item">
                  <router-link class="bk-row bk-row--series" :to="`/series/${encodeURIComponent(s.name)}`">
                    <span class="bk-row-no">{{ String(s.post_count).padStart(2, '0') }}</span>
                    <span class="bk-row-title">{{ s.name }}</span>
                    <span class="bk-row-topic">{{ s.post_count }} posts</span>
                    <span class="bk-row-meta">View →</span>
                    <span class="bk-row-sub">{{ s.post_count }} posts · series</span>
                  </router-link>
                </li>
              </ul>
              <p v-else class="bk-state">No series yet.</p>
            </div>

            <div id="topics" class="bk-duo-col bk-duo-topics" aria-labelledby="bk-h-topics">
              <div class="bk-sec-head">
                <h2 id="bk-h-topics" class="bk-kicker">Topics</h2>
                <router-link class="bk-more" to="/tags">All topics →</router-link>
              </div>
              <p v-if="loading" class="bk-state">Loading…</p>
              <div v-else-if="tags.length" class="bk-topics">
                <router-link
                  v-for="t in tags"
                  :key="t.name"
                  class="bk-topic"
                  :to="`/forum?tag=${encodeURIComponent(t.name)}`"
                >
                  <span class="bk-topic-name">{{ t.name }}</span>
                  <span class="bk-topic-n">{{ t.post_count }}</span>
                </router-link>
              </div>
              <p v-else class="bk-state">No topics yet.</p>
            </div>
          </div>
        </div>
      </section>

      <!-- 04 · 今日 AI 榜单 -->
      <section id="daily" class="bk-screen bk-sec" aria-labelledby="bk-h-daily">
        <span class="bk-screen-no" aria-hidden="true">04 / 07</span>
        <div class="bk-wrap">
          <div class="bk-sec-head">
            <h2 id="bk-h-daily" class="bk-kicker">Today's AI</h2>
            <router-link class="bk-more" to="/ai-daily">Full list →</router-link>
          </div>
          <p v-if="loading" class="bk-state">Loading…</p>
          <AiDailySnippet v-else-if="daily.items.length" :items="daily.items" :date="daily.date" />
          <p v-else class="bk-state">No data yet today.</p>
        </div>
      </section>

      <!-- 06 · 工具精选 -->
      <section id="tools" class="bk-screen bk-sec" aria-labelledby="bk-h-tools">
        <span class="bk-screen-no" aria-hidden="true">05 / 07</span>
        <div class="bk-wrap">
          <div class="bk-sec-head">
            <h2 id="bk-h-tools" class="bk-kicker">Featured tools</h2>
            <router-link class="bk-more" to="/tools">All tools →</router-link>
          </div>
          <ul class="bk-tool-list">
            <li v-for="(t, i) in toolSlots" :key="t?.slug || `slot-${i}`">
              <router-link v-if="t" class="bk-tool" :to="`/tools/${t.slug}`">
                <span class="bk-tool-no">{{ String(i + 1).padStart(2, '0') }}</span>
                <span class="bk-tool-name">{{ t.name }}</span>
                <span class="bk-tool-cat">{{ t.category_label || t.category || '' }}</span>
              </router-link>
              <span v-else class="bk-tool bk-tool--empty">
                <span class="bk-tool-no">{{ String(i + 1).padStart(2, '0') }}</span>
                <span class="bk-tool-name">Pending</span>
                <span class="bk-tool-cat">—</span>
              </span>
            </li>
          </ul>
        </div>
      </section>

      <!-- 07 · 运行事实 -->
      <section id="facts" class="bk-screen bk-sec" aria-labelledby="bk-h-facts">
        <span class="bk-screen-no" aria-hidden="true">06 / 07</span>
        <div class="bk-wrap">
          <div class="bk-sec-head">
            <h2 id="bk-h-facts" class="bk-kicker">Runtime facts</h2>
          </div>
          <dl class="bk-facts-grid">
            <div class="bk-fact-item">
              <dt>{{ stats.scoped ? 'Posts' : 'All posts' }}</dt>
              <dd>{{ stats.scoped ? total : stats.posts }}</dd>
            </div>
            <div class="bk-fact-item">
              <dt>{{ stats.scoped ? 'Views' : 'All views' }}</dt>
              <dd>{{ fmtNum(stats.views) }}</dd>
            </div>
            <div class="bk-fact-item">
              <dt>Uptime</dt>
              <dd>{{ stats.uptimeDays || '—' }} days</dd>
            </div>
            <div class="bk-fact-item">
              <dt>Last collected</dt>
              <dd>{{ stats.lastDaily || '—' }}</dd>
            </div>
          </dl>
          <p class="bk-facts-note">Numbers come from the site API and count published posts.</p>
        </div>
      </section>

      <!-- 07 · 关于 + 页脚 -->
      <section id="about" class="bk-screen bk-screen-end" aria-labelledby="bk-h-about">
        <span class="bk-screen-no" aria-hidden="true">07 / 07</span>
        <div class="bk-wrap bk-sec bk-about-screen">
          <h2 id="bk-h-about" class="bk-kicker">About</h2>
          <div class="bk-about-row">
            <p class="bk-about-text">
              woodwhite — a personal engineering log. Notes on systems, models,
              and putting AI into production, written without marketing.
            </p>
            <router-link class="bk-more" to="/about">About →</router-link>
          </div>
        </div>

        <SiteFooter />
      </section>
    </main>

    <!-- 右侧页码点：只在吸附启用后出现，点击跳屏，不抢焦点 -->
    <nav v-if="deckOn" class="bk-dots" aria-label="Home sections">
      <button
        v-for="(s, i) in SCREENS"
        :key="s.id"
        type="button"
        class="bk-dot"
        :class="{ active: activeScreen === i }"
        :aria-label="s.label"
        :aria-current="activeScreen === i ? 'true' : undefined"
        @click="goScreen(i)"
      >
        <span class="bk-dot-mark" aria-hidden="true"></span>
        <span class="bk-dot-txt" aria-hidden="true">{{ s.label }}</span>
      </button>
    </nav>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRoute } from 'vue-router'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogSearch from '../common/LogSearch.vue'
import AiDailySnippet from './AiDailySnippet.vue'
import { useStarField } from '../../composables/useStarField.js'
import { reducedMotion } from '../../utils/motion.js'
import {
  fetchAllBlogPosts, fetchPublishedTags, fetchStats, fetchFeaturedTools,
  fetchSeries, fetchDailyTop,
} from '../../utils/blogApi.js'
import { fmtNum, metaLine, archiveNo, topicOf } from '../../utils/format.js'

const year = new Date().getFullYear()
const route = useRoute()

const posts = ref([])
const tags = ref([])
const stats = ref({ views: 0, uptimeDays: 0, lastDaily: null, scoped: false })
const tools = ref([])
const series = ref([])
const daily = ref({ items: [], date: '' })
const total = ref(0)
const loading = ref(true)
const error = ref('')

// hero 取第一条非置顶（sort=latest 后端会把置顶排在最前，前端不重排列表）
const latest = computed(() => posts.value.find((p) => !p.is_pinned) || posts.value[0] || null)
const recent = computed(() => posts.value.slice(0, 6))

// featured 不足 6 个补空位（占位不点、不报错）
const toolSlots = computed(() => {
  const list = tools.value.slice(0, 6)
  while (list.length < 6) list.push(null)
  return list
})

async function load() {
  loading.value = true
  error.value = ''
  try {
    // 首页只发一次 posts 请求：perPage=50 拉回全部已发布文章，
    // hero、最近 6 条、主题计数与「已发布 N 篇」都从这一份数据里切。
    const all = await fetchAllBlogPosts()
    posts.value = all.posts
    total.value = all.total

    const [tagRes, seriesRes, dailyRes, statRes, toolRes] = await Promise.all([
      fetchPublishedTags(all.posts).catch(() => ({ tags: [] })),
      fetchSeries().catch(() => null),
      fetchDailyTop(3).catch(() => ({ items: [], date: '' })),
      fetchStats(total.value).catch(() => null),
      fetchFeaturedTools(6).catch(() => []),
    ])
    tags.value = (tagRes.tags || []).slice(0, 8)
    series.value = seriesRes?.series || []
    daily.value = dailyRes || { items: [], date: '' }
    if (statRes) stats.value = statRes
    tools.value = toolRes || []
  } catch (e) {
    error.value = e?.message ? `Couldn't load posts: ${e.message}` : "Couldn't load posts."
  } finally {
    loading.value = false
  }
  // 数据落 DOM 后（含字体）再量屏；量完才允许开吸附
  await settleDeck()
}

// ====== 星场（首页交互版：透镜 + 涟漪） ======
const homeRef = ref(null)
const fieldRef = ref(null)
const discRef = ref(null)
useStarField(homeRef, fieldRef, discRef, { bounded: true })

// ====== 八屏活页 ======
// 宽 ≥940 且高 ≥700、且未减动效时才考虑吸附；是否真的开还要等数据到齐后量屏。
// 先按长页渲染，量完所有屏且都不溢出才加 is-deck / html.bk-deck-on；
// 任一屏 scrollHeight > clientHeight 就整页退回长页，绝不裁内容。
const SCREENS = [
  { id: 'top', label: 'Top' },
  { id: 'latest', label: 'Recent' },
  { id: 'series', label: 'Series & topics' },
  { id: 'daily', label: "Today's AI" },
  { id: 'tools', label: 'Tools' },
  { id: 'facts', label: 'Facts' },
  { id: 'about', label: 'About' },
]

const deckOn = ref(false)
const motionReady = ref(false)
const activeScreen = ref(0)
let mounted = false
let syncRaf = 0
let scrollRaf = 0
let relayoutGuard = false
let entranceIO = null
const exitTimers = new Map()

// 与公司首页同一套整屏翻页：累计滚轮 ≥26 翻一屏，翻页后锁 700ms 吃惯性。
const WHEEL_MIN = 26
let wheelAcc = 0
let wheelLocked = false
let lockTimer = 0

function screensEls() {
  return homeRef.value ? Array.from(homeRef.value.querySelectorAll('.bk-screen')) : []
}

function mediaAllowsDeck() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false
  if (reducedMotion()) return false
  if (window.matchMedia('print').matches) return false
  return window.matchMedia('(min-width: 940px) and (min-height: 700px)').matches
}

function fontsReady() {
  if (typeof document === 'undefined' || !document.fonts?.ready) return Promise.resolve()
  return Promise.race([
    document.fonts.ready,
    new Promise((resolve) => setTimeout(resolve, 800)),
  ])
}

// 量屏：临时套上与吸附时完全相同的几何（100svh），量完在同一个任务里摘掉。
// 浏览器在两帧之间不会绘制，所以用户看不到这次测量。
function measureFits() {
  const root = homeRef.value
  if (!root) return false
  const els = screensEls()
  if (els.length !== SCREENS.length) return false
  const alreadyDeck = root.classList.contains('is-deck')
  if (!alreadyDeck) root.classList.add('is-measuring')
  let fits = true
  try {
    void els[0].offsetHeight
    for (const el of els) {
      if (el.scrollHeight - el.clientHeight > 1) {
        fits = false
        break
      }
    }
  } finally {
    if (!alreadyDeck) root.classList.remove('is-measuring')
  }
  return fits
}

// 星场在 layout 时记下 hero 的上下边界；首屏从长页高度变成 100svh 后让它重算一次。
function relayoutStarfield() {
  relayoutGuard = true
  window.dispatchEvent(new Event('resize'))
  relayoutGuard = false
}

function setDeck(on) {
  const root = homeRef.value
  if (!root) return
  const wasOn = root.classList.contains('is-deck')
  if (on === wasOn && deckOn.value === on) {
    document.documentElement.classList.toggle('bk-deck-on', on)
    return
  }
  const y = window.scrollY
  // 活页开启时顶栏从「sticky 占位」切成 fixed，正文会瞬间上移 57px。
  // 先在视觉上抵消这段位移，再用 transform 缓缓落位：transform 不进 CLS，
  // 顶栏/字标因此保持零布局偏移。
  const deckEl = root.querySelector('.bk-deck')
  const topBefore = on && deckEl ? deckEl.getBoundingClientRect().top : 0
  root.classList.toggle('is-deck', on)
  deckOn.value = on
  document.documentElement.classList.toggle('bk-deck-on', on)
  if (on && deckEl) {
    const topAfter = deckEl.getBoundingClientRect().top
    const dy = Math.round(topBefore - topAfter)
    if (dy > 0) {
      deckEl.style.transition = 'none'
      deckEl.style.transform = `translateY(${dy}px)`
      requestAnimationFrame(() => {
        deckEl.style.transition = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)'
        deckEl.style.transform = 'translateY(0)'
        setTimeout(() => {
          deckEl.style.transition = ''
          deckEl.style.transform = ''
        }, 360)
      })
    }
  }
  wheelAcc = 0
  if (!on) wheelLocked = false
  if (on) window.addEventListener('wheel', onWheel, { passive: false })
  else window.removeEventListener('wheel', onWheel)

  if (on) {
    relayoutStarfield()
    updateActive()
    return
  }

  // 降级时保留当前滚动位置：先量长页新高度，再把同一个 y 放回去（超出就夹到底部）
  if (wasOn) {
    void document.documentElement.offsetHeight
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    window.scrollTo({ top: Math.min(y, max), behavior: 'auto' })
    relayoutStarfield()
  }
  activeScreen.value = 0
}

function syncDeck() {
  if (!mounted || !homeRef.value) return
  if (!mediaAllowsDeck() || error.value) {
    setDeck(false)
    return
  }
  // 数据没到齐不开吸附；数据回来（loading 落回 false）后必须重测。
  if (deckOn.value) {
    setDeck(measureFits())
    return
  }
  if (loading.value) return
  if (measureFits()) setDeck(true)
}

async function settleDeck() {
  await nextTick()
  await fontsReady()
  if (!mounted) return
  syncDeck()
  await nextTick()
  if (mounted) alignHash()
}

function scheduleSync() {
  if (syncRaf) return
  syncRaf = requestAnimationFrame(() => {
    syncRaf = 0
    syncDeck()
  })
}

function idxNow() {
  const els = screensEls()
  if (!els.length) return 0
  const max = document.documentElement.scrollHeight - window.innerHeight
  if (max > 0 && window.scrollY >= max - 2) return els.length - 1
  let best = 0
  let bd = Infinity
  for (let i = 0; i < els.length; i++) {
    const d = Math.abs(els[i].getBoundingClientRect().top)
    if (d < bd) {
      bd = d
      best = i
    }
  }
  return best
}

function updateActive() {
  activeScreen.value = idxNow()
}

function onScroll() {
  if (!deckOn.value || scrollRaf) return
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = 0
    if (deckOn.value) updateActive()
  })
}

function goScreen(i) {
  const el = screensEls()[i]
  if (!el) return
  wheelLocked = true
  clearTimeout(lockTimer)
  lockTimer = window.setTimeout(() => { wheelLocked = false; wheelAcc = 0 }, 700)
  const top = el.getBoundingClientRect().top + window.scrollY
  window.scrollTo({
    top: Math.max(0, Math.round(top)),
    behavior: reducedMotion() ? 'auto' : 'smooth',
  })
  activeScreen.value = i
}

function onWheel(e) {
  if (!deckOn.value) return
  if (e.ctrlKey || e.metaKey) return
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
  const els = screensEls()
  const idx = idxNow()
  const el = els[idx]
  // 这一屏内容比视口高：先在屏内滚，到底/到顶再翻页
  if (el) {
    const over = el.scrollHeight - el.clientHeight
    if (over > 4) {
      const top = el.getBoundingClientRect().top
      const atTop = top >= -2
      const atBottom = top <= -(over - 2)
      if (!(e.deltaY > 0 ? atBottom : atTop)) return
    }
  }
  // 边界不吞：首屏向上 / 末屏向下交还页面
  if ((e.deltaY > 0 && idx >= els.length - 1) || (e.deltaY < 0 && idx <= 0)) {
    wheelAcc = 0
    return
  }
  e.preventDefault()
  if (wheelLocked) return
  wheelAcc += e.deltaY
  if (Math.abs(wheelAcc) < WHEEL_MIN) return
  const dir = wheelAcc > 0 ? 1 : -1
  wheelAcc = 0
  const next = Math.max(0, Math.min(idx + dir, els.length - 1))
  if (next === idx) return
  goScreen(next)
}

function isField(target) {
  return !!(target instanceof Element && (
    target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]')
    || target.isContentEditable
  ))
}

function onKeydown(e) {
  if (!deckOn.value) return
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
  const target = e.target instanceof Element ? e.target : null
  if (isField(target)) return

  const k = e.key
  const idx = idxNow()
  let next = null
  if (k === 'PageDown' || k === 'ArrowDown' || (k === ' ' && !e.shiftKey)) next = idx + 1
  else if (k === 'PageUp' || k === 'ArrowUp' || (k === ' ' && e.shiftKey)) next = idx - 1
  else if (k === 'Home') next = 0
  else if (k === 'End') next = SCREENS.length - 1
  if (next === null) return
  // 焦点在按钮/链接/摘要上时，空格是激活它们，不是翻屏
  if (k === ' ' && target?.closest('button, a, [role="button"], summary')) return

  e.preventDefault()
  const n = Math.max(0, Math.min(SCREENS.length - 1, next))
  if (n !== idx) goScreen(n)
}

function hashTarget() {
  if (!route.hash) return null
  try {
    return document.querySelector(route.hash)
  } catch {
    return null
  }
}

// 吸附后每屏位置会变，深链锚点要在开屏之后重新对一次
function alignHash() {
  if (!deckOn.value) return
  const hit = hashTarget()
  if (!hit) return
  // #topics 与 #series 同屏：deck 下都落到这一屏的屏顶，避免停在屏中间
  const el = hit.closest('.bk-screen') || hit
  const top = el.getBoundingClientRect().top + window.scrollY
  window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'auto' })
  updateActive()
}

function onHashChange() {
  if (deckOn.value) alignHash()
}

function onResize() {
  if (relayoutGuard) return
  scheduleSync()
}

function onBeforePrint() {
  setDeck(false)
}

function onAfterPrint() {
  scheduleSync()
}

// 屏内容进出场：首屏不参与；进入 12% 加 .is-in，离开 280ms 后摘掉。
// 隐藏态只在 .is-motion-ready 下生效；无 JS/IO、减动效、?motion=off、打印都直接显示。
function setupEntrance() {
  if (typeof window === 'undefined' || !window.IntersectionObserver) return
  if (reducedMotion()) return
  const root = homeRef.value
  if (!root) return
  // 隐藏态只在 JS / IO 都可用且未减动效时加；否则内容一直可见
  motionReady.value = true
  entranceIO = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const el = entry.target
      if (entry.isIntersecting && entry.intersectionRatio >= 0.12) {
        clearTimeout(exitTimers.get(el))
        exitTimers.delete(el)
        el.classList.add('is-in')
      } else {
        clearTimeout(exitTimers.get(el))
        exitTimers.set(el, window.setTimeout(() => {
          el.classList.remove('is-in')
          exitTimers.delete(el)
        }, 280))
      }
    }
  }, { threshold: [0.12, 0.5] })
  screensEls().forEach((el, i) => { if (i > 0) entranceIO.observe(el) })
}

let reducedMq = null

onMounted(() => {
  mounted = true
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onResize, { passive: true })
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('hashchange', onHashChange)
  window.addEventListener('beforeprint', onBeforePrint)
  window.addEventListener('afterprint', onAfterPrint)
  try {
    reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')
    reducedMq.addEventListener?.('change', scheduleSync)
  } catch { /* 老浏览器没有 matchMedia */ }
  document.fonts?.ready?.then(() => { if (mounted) scheduleSync() })
  setupEntrance()
  load()
})

onUnmounted(() => {
  mounted = false
  if (syncRaf) cancelAnimationFrame(syncRaf)
  if (scrollRaf) cancelAnimationFrame(scrollRaf)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onResize)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('wheel', onWheel)
  window.removeEventListener('hashchange', onHashChange)
  window.removeEventListener('beforeprint', onBeforePrint)
  window.removeEventListener('afterprint', onAfterPrint)
  reducedMq?.removeEventListener?.('change', scheduleSync)
  entranceIO?.disconnect()
  entranceIO = null
  exitTimers.forEach((t) => clearTimeout(t))
  exitTimers.clear()
  clearTimeout(lockTimer)
  homeRef.value?.classList.remove('is-deck', 'is-measuring', 'is-motion-ready')
  motionReady.value = false
  document.documentElement.classList.remove('bk-deck-on')
})

watch(() => route.hash, async () => {
  if (!deckOn.value) return
  await nextTick()
  requestAnimationFrame(alignHash)
})
</script>

<style scoped>
.bk-home { --bk-hero-pad: 118px; }
.bk-field {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}

/* ---------- 页头 ---------- */
.bk-hero {
  position: relative;
  z-index: 1;
  padding: var(--bk-hero-pad) 0 0;
  min-height: min(760px, 96svh);
}
.bk-hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 48px;
  align-items: center;
  min-height: 380px;
}
.bk-hero-name {
  font-family: var(--font-sans);
  font-weight: 650;
  font-size: clamp(3.25rem, 7.4vw, 6.75rem);
  line-height: 0.92;
  letter-spacing: -0.048em;
  text-wrap: balance;
}
.bk-hero-text .bk-lead { margin-top: 20px; }
.bk-disc { width: 300px; height: 300px; justify-self: end; align-self: center; }

/* 最新一篇：一条横带，不是卡片 */
.bk-latest {
  margin-top: 54px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 18px 40px;
  align-items: end;
  padding: 22px 0 24px;
  border-top: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.bk-latest-body { min-width: 0; }
.bk-latest-title {
  display: block;
  margin-top: 8px;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(22px, 2.4vw, 28px);
  line-height: 1.4;
  letter-spacing: 0.015em;
  color: var(--ink);
  text-decoration: none;
  transition: color var(--dur-hover) var(--ease-out);
}
.bk-latest-title:hover { color: var(--signal-hover); }
.bk-latest-meta {
  margin: 10px 0 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  color: var(--faint);
  font-size: 0.75rem;
}
.bk-row-title .bk-pin { margin-left: 10px; vertical-align: 2px; }
.bk-pin, .bk-latest-tag {
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--signal);
  border: 1px solid var(--line);
  padding: 2px 7px;
}
.bk-latest-actions { display: flex; gap: 10px; flex-wrap: wrap; }
.bk-latest--skeleton .bk-latest-body { display: grid; gap: 10px; }
.sk-bar { display: block; height: 12px; background: rgba(255, 255, 255, 0.05); }
.sk-bar.short { width: 120px; }
.sk-bar.tiny { width: 180px; }

.bk-facts-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 14px;
  margin: 18px 0 0;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--faint);
}
.bk-facts-line i { width: 1px; height: 10px; background: var(--line); }

/* ---------- 系列行 ---------- */
.bk-row--series .bk-row-no { color: var(--faint); }

/* 系列 + 主题并成一屏：长页仍上下堆叠，deck 下改两栏 */
.bk-duo { display: block; }
.bk-duo-col + .bk-duo-col {
  margin-top: 36px;
  padding-top: 36px;
  border-top: 1px solid var(--line);
}

/* ---------- 主题 ---------- */
.bk-topics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 40px;
  border-top: 1px solid var(--line);
}
.bk-topic {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  min-height: 52px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
  text-decoration: none;
}
.bk-topic-name {
  flex: 1;
  min-width: 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 17px;
  line-height: 1.5;
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color var(--dur-hover) var(--ease-out);
}
.bk-topic-n {
  flex: none;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--faint);
}
.bk-topic:hover .bk-topic-name { color: var(--signal-hover); }

/* ---------- 工具精选 ---------- */
.bk-tool-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 40px;
  border-top: 1px solid var(--line);
}
.bk-tool {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 12px;
  min-height: 54px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
  text-decoration: none;
}
.bk-tool-no { font-family: var(--bk-mono); font-size: 10.5px; color: var(--faint); }
.bk-tool-name {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 17px;
  color: var(--text);
  transition: color var(--dur-hover) var(--ease-out);
}
.bk-tool-cat {
  font-family: var(--bk-mono);
  font-size: 10.5px;
  letter-spacing: 0.06em;
  color: var(--faint);
  white-space: nowrap;
}
.bk-tool:hover .bk-tool-name { color: var(--signal-hover); }
.bk-tool--empty .bk-tool-name { color: var(--text-hint); }

/* ---------- 运行事实 ---------- */
.bk-facts-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin: 18px 0 0;
  border-top: 1px solid var(--line);
  border-left: 1px solid var(--line);
}
.bk-fact-item {
  padding: 22px 20px 20px;
  border-right: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}
.bk-fact-item dt {
  margin: 0;
  font-family: var(--bk-mono);
  font-size: 10.5px;
  letter-spacing: 0.1em;
  color: var(--faint);
}
.bk-fact-item dd {
  margin: 10px 0 0;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: clamp(22px, 2.6vw, 34px);
  line-height: 1.2;
  color: var(--ink);
}
.bk-facts-note {
  margin: 18px 0 0;
  font-family: var(--bk-mono);
  font-size: 11px;
  letter-spacing: 0.04em;
  color: var(--faint);
}

/* ---------- 关于 ---------- */
.bk-about-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 32px;
  margin-top: 14px;
}
.bk-about-text {
  margin: 0;
  max-width: 52ch;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 17px;
  line-height: 1.9;
  color: var(--text-secondary);
}

/* ---------- 入场：只在页头，减动效时直接是终态 ---------- */
@keyframes bkRise {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: none; }
}
.bk-rise { animation: bkRise 0.7s var(--ease-out) both; }
.bk-hero-text .bk-rise:nth-child(2) { animation-delay: 0.06s; }
.bk-hero-text .bk-rise:nth-child(3) { animation-delay: 0.12s; }
.bk-hero-text .bk-rise:nth-child(4) { animation-delay: 0.18s; }
.bk-latest.bk-rise { animation-delay: 0.24s; }
.bk-facts-line.bk-rise { animation-delay: 0.3s; }

@media (prefers-reduced-motion: reduce) {
  .bk-rise { animation: none; opacity: 1; transform: none; }
}

/* URL ?motion=on 必须能覆盖系统减动效（style.css 里 * 的 !important） */
html[data-motion="on"] .bk-rise { animation: bkRise 0.7s var(--ease-out) both !important; }
html[data-motion="off"] .bk-rise { animation: none; opacity: 1; transform: none; }

/* ============================================================
   八屏活页：先量后开（is-measuring → is-deck）
   ------------------------------------------------------------
   两套类共用同一份几何，量屏和真正吸附时每屏高度完全一致。
   宽 <940 / 高 <700 / 减动效 / ?motion=off / 打印时不会加类，
   页面保持普通长页，屏高 auto、不吸附。
   ============================================================ */
.bk-home:is(.is-deck, .is-measuring) .bk-screen {
  position: relative;
  height: 100svh;
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  justify-content: safe center;
  padding: 84px 0 32px;
  border-top: 1px solid var(--line);
  background: var(--ground);
  scroll-snap-align: start;
  scroll-snap-stop: always;
  scroll-margin-top: 0;
}
.bk-home:is(.is-deck, .is-measuring) .bk-screen-hero {
  border-top: 0;
  background: transparent;
}
.bk-home:is(.is-deck, .is-measuring) .bk-screen-end {
  justify-content: space-between;
}
.bk-home:is(.is-deck, .is-measuring) .bk-screen > .bk-wrap {
  width: 100%;
  /* 给右侧页码点留出空间，940 宽时也不压到正文 */
  padding-right: calc(var(--bk-pad) + 36px);
}

.bk-home:is(.is-deck, .is-measuring) .bk-hero-grid { min-height: 0; }
.bk-home:is(.is-deck, .is-measuring) .bk-latest { margin-top: clamp(20px, 4svh, 44px); }
.bk-home:is(.is-deck, .is-measuring) .bk-about-screen { padding-top: 0; padding-bottom: 0; border-top: 0; }
.bk-home:is(.is-deck, .is-measuring) .bk-screen-end .footer { margin-top: 0; }

/* ============================================================
   deck 尺度：只在吸附/量屏时放大
   ------------------------------------------------------------
   长页（窄屏、矮屏、reduce、?motion=off）完全不受这一段影响。
   列表行高与字号用 svh + clamp，700 高也装得下，900 高占屏大半。
   ============================================================ */
.bk-home:is(.is-deck, .is-measuring) .bk-kicker { font-size: 14px; letter-spacing: .18em; }
.bk-home:is(.is-deck, .is-measuring) .bk-sec-head { margin-bottom: 22px; }
.bk-home:is(.is-deck, .is-measuring) .bk-more { font-size: 12px; }
.bk-home:is(.is-deck, .is-measuring) .bk-state { font-size: 16px; }

/* hero：字、留白与最新一篇一起放大 */
.bk-home:is(.is-deck, .is-measuring) .bk-hero-grid { min-height: clamp(300px, 42svh, 400px); }
.bk-home:is(.is-deck, .is-measuring) .bk-hero-name { font-size: clamp(3.25rem, 7.4vw, 6.75rem); }
.bk-home:is(.is-deck, .is-measuring) .bk-lead { font-size: 19px; }
.bk-home:is(.is-deck, .is-measuring) .bk-latest { margin-top: clamp(26px, 5svh, 52px); padding: 26px 0 28px; }
.bk-home:is(.is-deck, .is-measuring) .bk-latest-title { font-size: clamp(24px, 2.4vw, 28px); }
.bk-home:is(.is-deck, .is-measuring) .bk-latest-meta { font-size: 13px; }
.bk-home:is(.is-deck, .is-measuring) .bk-facts-line { margin-top: 22px; font-size: 12px; }

/* 最近：六行铺满，标题 24 */
.bk-home:is(.is-deck, .is-measuring) #latest .bk-row {
  grid-template-columns: 56px minmax(0, 1fr) minmax(0, 210px) 190px;
  gap: 0 28px;
  min-height: clamp(64px, 9svh, 82px);
  padding: 18px 0;
}
.bk-home:is(.is-deck, .is-measuring) #latest .bk-row-title { font-size: clamp(21px, 1.75vw, 24px); line-height: 1.4; }
.bk-home:is(.is-deck, .is-measuring) #latest .bk-row-no { font-size: 12px; }
.bk-home:is(.is-deck, .is-measuring) #latest .bk-row-topic { font-size: 14px; }
.bk-home:is(.is-deck, .is-measuring) #latest .bk-row-meta { font-size: 12.5px; }

/* 系列 + 主题：deck 两栏，主题单列七行撑起高度 */
.bk-home:is(.is-deck, .is-measuring) .bk-duo {
  display: grid;
  grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr);
  align-items: stretch;
}
.bk-home:is(.is-deck, .is-measuring) .bk-duo-col + .bk-duo-col {
  margin-top: 0;
  padding-top: 0;
  border-top: 0;
}
.bk-home:is(.is-deck, .is-measuring) .bk-duo-series {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding-right: clamp(32px, 4vw, 64px);
  border-right: 1px solid var(--line);
}
.bk-home:is(.is-deck, .is-measuring) .bk-duo-topics { padding-left: clamp(32px, 4vw, 64px); }
.bk-home:is(.is-deck, .is-measuring) .bk-duo-series .bk-row {
  grid-template-columns: 56px minmax(0, 1fr) auto;
  min-height: clamp(88px, 12svh, 116px);
  padding: 16px 0;
  align-items: center;
}
.bk-home:is(.is-deck, .is-measuring) .bk-duo-series .bk-row-topic { display: none; }
.bk-home:is(.is-deck, .is-measuring) .bk-duo-series .bk-row-title { font-size: clamp(22px, 2vw, 28px); }
.bk-home:is(.is-deck, .is-measuring) .bk-duo-series .bk-row-no { font-size: 12px; }
.bk-home:is(.is-deck, .is-measuring) .bk-duo-series .bk-row-meta { font-size: 12px; }
.bk-home:is(.is-deck, .is-measuring) .bk-duo-topics .bk-topics { grid-template-columns: minmax(0, 1fr); }
.bk-home:is(.is-deck, .is-measuring) .bk-duo-topics .bk-topic {
  min-height: clamp(58px, 8.1svh, 76px);
  padding: 0;
  align-items: center;
}
.bk-home:is(.is-deck, .is-measuring) .bk-duo-topics .bk-topic-name { font-size: clamp(19px, 1.7vw, 24px); }
.bk-home:is(.is-deck, .is-measuring) .bk-duo-topics .bk-topic-n { font-size: 13px; }

/* 今日 AI 榜单：三个条目拉高，首条继续做峰值 */
.bk-home:is(.is-deck, .is-measuring) #daily :deep(.ai-snip-sub) { margin-bottom: 12px; font-size: 13px; }
.bk-home:is(.is-deck, .is-measuring) #daily :deep(.ai-snip-item) {
  grid-template-columns: 48px minmax(0, 1fr) auto;
  gap: 0 22px;
  min-height: clamp(106px, 16svh, 146px);
  padding: 20px 0;
  align-items: center;
}
.bk-home:is(.is-deck, .is-measuring) #daily :deep(.ai-snip-rank) { font-size: 13px; }
.bk-home:is(.is-deck, .is-measuring) #daily :deep(.ai-snip-name) { font-size: clamp(17px, 1.5vw, 20px); }
.bk-home:is(.is-deck, .is-measuring) #daily :deep(.ai-snip-desc) { margin-top: 6px; font-size: 14.5px; line-height: 1.7; -webkit-line-clamp: 2; line-clamp: 2; }
.bk-home:is(.is-deck, .is-measuring) #daily :deep(.ai-snip-stat) { font-size: 15px; }
.bk-home:is(.is-deck, .is-measuring) #daily :deep(.ai-snip-item.lead) {
  grid-template-columns: minmax(0, 1fr) auto;
  min-height: clamp(160px, 22svh, 200px);
  padding: 28px 0 32px;
}
.bk-home:is(.is-deck, .is-measuring) #daily :deep(.ai-snip-item.lead .ai-snip-name) { font-size: clamp(26px, 2.6vw, 34px); }
.bk-home:is(.is-deck, .is-measuring) #daily :deep(.ai-snip-item.lead .ai-snip-desc) { font-size: 16px; line-height: 1.7; }
.bk-home:is(.is-deck, .is-measuring) #daily :deep(.ai-snip-item.lead .ai-snip-stat) { font-size: 16px; }

/* 工具精选：deck 改单列六行，不再缩成两列三行 */
.bk-home:is(.is-deck, .is-measuring) #tools .bk-tool-list { grid-template-columns: minmax(0, 1fr); }
.bk-home:is(.is-deck, .is-measuring) #tools .bk-tool {
  grid-template-columns: 56px minmax(0, 1fr) auto;
  gap: 0 24px;
  min-height: clamp(64px, 9.6svh, 88px);
  padding: 0;
  align-items: center;
}
.bk-home:is(.is-deck, .is-measuring) #tools .bk-tool-no { font-size: 12px; }
.bk-home:is(.is-deck, .is-measuring) #tools .bk-tool-name { font-size: clamp(20px, 1.9vw, 26px); }
.bk-home:is(.is-deck, .is-measuring) #tools .bk-tool-cat { font-size: 12px; }

/* 运行事实：2×2 大格子，数字放大 */
.bk-home:is(.is-deck, .is-measuring) #facts .bk-facts-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  min-height: clamp(310px, 54svh, 486px);
  margin-top: 22px;
}
.bk-home:is(.is-deck, .is-measuring) #facts .bk-fact-item {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: clamp(20px, 3svh, 34px) 26px;
}
.bk-home:is(.is-deck, .is-measuring) #facts .bk-fact-item dt { font-size: 12px; }
.bk-home:is(.is-deck, .is-measuring) #facts .bk-fact-item dd { margin-top: 14px; font-size: clamp(34px, 4.2vw, 56px); }
.bk-home:is(.is-deck, .is-measuring) #facts .bk-facts-note { margin-top: 20px; font-size: 12px; }

/* 关于 + 页脚：正文与页脚一起放大，第 7 屏占满 */
.bk-home:is(.is-deck, .is-measuring) .bk-about-screen .bk-kicker { font-size: 14px; }
.bk-home:is(.is-deck, .is-measuring) .bk-about-row { margin-top: 20px; }
.bk-home:is(.is-deck, .is-measuring) .bk-about-text { max-width: 56ch; font-size: clamp(19px, 1.6vw, 22px); line-height: 1.85; }
.bk-home:is(.is-deck, .is-measuring) .bk-screen-end :deep(.footer) {
  max-width: var(--bk-w);
  padding: clamp(40px, 5svh, 58px) 24px 24px;
}
.bk-home:is(.is-deck, .is-measuring) .bk-screen-end :deep(.footer-cols) { gap: clamp(28px, 3vw, 44px); }
.bk-home:is(.is-deck, .is-measuring) .bk-screen-end :deep(.footer-wordmark) { font-size: 1.35rem; }
.bk-home:is(.is-deck, .is-measuring) .bk-screen-end :deep(.footer-tagline) { font-size: 0.9375rem; line-height: 1.75; }
.bk-home:is(.is-deck, .is-measuring) .bk-screen-end :deep(.footer-col) { gap: 12px; }
.bk-home:is(.is-deck, .is-measuring) .bk-screen-end :deep(.footer-col h3) { font-size: 0.75rem; }
.bk-home:is(.is-deck, .is-measuring) .bk-screen-end :deep(.footer-col a) { font-size: 0.9375rem; }
.bk-home:is(.is-deck, .is-measuring) .bk-screen-end :deep(.footer-bottom) {
  margin-top: 36px;
  padding-top: 18px;
  font-size: 0.75rem;
}

/* 屏号：只在吸附时出现 */
.bk-screen-no { display: none; }
.bk-home.is-deck .bk-screen-no {
  display: block;
  position: absolute;
  top: 76px;
  right: clamp(28px, 4vw, 52px);
  z-index: 2;
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  letter-spacing: 0.12em;
  color: var(--faint);
  pointer-events: none;
}

/* ---------- 右侧页码点：无外框，44px 热区 ---------- */
.bk-dots {
  position: fixed;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  z-index: 140;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0;
  border: 0;
  background: none;
  backdrop-filter: none;
}
.bk-dot {
  position: relative;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.bk-dot-mark {
  width: 9px;
  height: 9px;
  border: 1px solid var(--text-faint);
  border-radius: 50%;
  background: transparent;
  transition: background-color .18s var(--ease-out), border-color .18s var(--ease-out), transform .18s var(--ease-out);
}
.bk-dot:hover .bk-dot-mark { border-color: var(--ink); }
.bk-dot.active .bk-dot-mark {
  background: var(--signal);
  border-color: var(--signal);
  transform: scale(1.1);
}
.bk-dot:focus-visible { outline: 2px solid var(--signal); outline-offset: 2px; }
.bk-dot-txt {
  position: absolute;
  top: 50%;
  right: calc(100% + 10px);
  transform: translateY(-50%);
  padding: 5px 9px;
  border: 1px solid var(--line);
  background: var(--ground);
  font-family: var(--bk-mono);
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: var(--text-secondary);
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity .16s var(--ease-out);
}
.bk-dot:hover .bk-dot-txt,
.bk-dot:focus-visible .bk-dot-txt { opacity: 1; }

/* ---------- 高度临界：700 也要装得下 ---------- */
@media (max-height: 760px) {
  .bk-home:is(.is-deck, .is-measuring) .bk-screen { padding-top: 72px; padding-bottom: 20px; }
  .bk-home:is(.is-deck, .is-measuring) .bk-hero-grid { gap: 32px; }
  .bk-home:is(.is-deck, .is-measuring) .bk-latest { margin-top: 20px; padding: 16px 0 18px; }
  .bk-home:is(.is-deck, .is-measuring) .bk-facts-line { margin-top: 12px; }
  .bk-home:is(.is-deck, .is-measuring) .bk-hero-name { font-size: clamp(3.25rem, 7.4vw, 6.75rem); }
}

/* ---------- 响应式（长页） ---------- */
@media (max-width: 1200px) {
  .bk-hero-grid { grid-template-columns: minmax(0, 1fr) 240px; }
  .bk-disc { width: 240px; height: 240px; }
}
@media (max-width: 900px) {
  .bk-home { --bk-hero-pad: 88px; }
  .bk-hero { min-height: 0; padding-bottom: 8px; }
  .bk-hero-grid { grid-template-columns: minmax(0, 1fr); min-height: 0; }
  .bk-disc { justify-self: end; width: 150px; height: 150px; margin-top: 12px; }
  .bk-hero-text { max-width: 34em; }
  .bk-latest { grid-template-columns: minmax(0, 1fr); margin-top: 40px; }
  .bk-topics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .bk-tool-list { grid-template-columns: minmax(0, 1fr); }
  .bk-facts-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 560px) {
  .bk-home { --bk-hero-pad: 72px; }
  .bk-hero-text .bk-lead { font-size: 16px; }
  .bk-latest { margin-top: 32px; }
  .bk-latest-actions .bk-btn { flex: 1; }
  .bk-topics { gap: 0 20px; }
  .bk-topic-name { font-size: 15px; }
  .bk-about-row { flex-direction: column; align-items: flex-start; gap: 16px; }
  .bk-search-input { width: 132px; }
  .bk-facts-grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
