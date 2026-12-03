<template>
  <div
    ref="homeRef"
    class="blog-page bk-page px-home"
    :class="{ 'is-deck': deckOn }"
    :data-deck="deckOn ? 'on' : 'off'"
  >
    <!-- 整页星场：6px 网格，滚到哪铺到哪；不再只画页头 -->
    <canvas ref="fieldRef" class="px-field" aria-hidden="true"></canvas>

    <SiteNav>
      <template #search>
        <LogSearch base-path="/forum" />
      </template>
    </SiteNav>

    <main class="px-deck">
      <!-- 01 封面：品牌标识 + 站名 + 一句定位。没有任何索引链接/按钮/统计条。 -->
      <section id="cover" class="px-screen px-cover" data-pattern="halo" aria-labelledby="px-h-cover">
        <span class="px-screen-no px-meta" aria-hidden="true">01 / 02</span>
        <div class="bk-wrap px-cover-grid">
          <div class="px-cover-copy">
            <BrandMark class="px-cover-brand" />
            <p class="bk-kicker px-cover-kicker">WOODWHITE · JOURNAL</p>
            <h1 id="px-h-cover" class="px-cover-title">woodwhite's blog<span class="px-caret" aria-hidden="true"></span></h1>
            <p class="px-cover-lead">做系统、接模型，把 AI 落到具体业务里。</p>
          </div>
          <!-- 封面像素标的锚点：只给星场圆心与柔光半径，本身不画内容。
               1200 起它占右栏自己的列（不再绝对定位），840–1199 在右半区按比例缩，
               <840 沉到右下角不参与文案流。 -->
          <div ref="discRef" class="bk-disc" aria-hidden="true">
            <!-- mv=3 的点亮序列：12 个点叠在盘心（像素标本体仍由 starfield 画） -->
            <span class="px-disc-dots"><i v-for="n in 12" :key="n"></i></span>
          </div>
        </div>
        <div class="px-cover-ruler">
          <div class="bk-wrap px-cover-ruler-in">
            <router-link
              v-if="latestPost"
              class="px-cover-latest"
              :to="`/post/${latestPost.slug || latestPost.id}`"
            >
              <span class="px-live-dot" aria-hidden="true"></span>
              <span class="px-meta">LATEST</span>
              <span class="px-cover-latest-t">{{ latestPost.title }}</span>
            </router-link>
            <span v-else class="px-cover-latest px-meta">
              <span class="px-live-dot" aria-hidden="true"></span>
              WOODWHITE'S BLOG · ARCHIVE
            </span>
            <button type="button" class="px-cover-scroll px-meta" @click="goScreen(1)">
              <span>INDEX</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 02 目录：唯一索引屏，一屏列全 -->
      <section id="index" class="px-screen px-index" aria-labelledby="px-h-index">
        <span class="px-screen-no px-meta" aria-hidden="true">02 / 02</span>
        <div class="bk-wrap px-index-inner">
          <header class="px-index-head">
            <p class="bk-kicker">INDEX</p>
            <h2 id="px-h-index" class="px-index-title">Site index</h2>
          </header>

          <nav class="px-rows" aria-label="站点分区" :aria-busy="loading ? 'true' : 'false'">
            <router-link class="px-row px-cut" to="/forum" @mouseenter="hoverRow = 'articles'" @focus="hoverRow = 'articles'">
              <span class="px-row-no px-meta" aria-hidden="true">01</span>
              <span class="px-row-title">Articles</span>
              <span class="px-row-sub">全部已发布文章</span>
              <span class="px-row-count px-count">{{ count(articles, '篇文章') }}</span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/series" @mouseenter="hoverRow = 'series'" @focus="hoverRow = 'series'">
              <span class="px-row-no px-meta" aria-hidden="true">02</span>
              <span class="px-row-title">Series</span>
              <span class="px-row-sub">按系列连续阅读</span>
              <span class="px-row-count px-count">{{ count(seriesCount, '个系列') }}</span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/tags" @mouseenter="hoverRow = 'topics'" @focus="hoverRow = 'topics'">
              <span class="px-row-no px-meta" aria-hidden="true">03</span>
              <span class="px-row-title">Topics</span>
              <span class="px-row-sub">按主题浏览</span>
              <span class="px-row-count px-count">{{ count(topicCount, '个标签') }}</span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/ai" @mouseenter="hoverRow = 'ai'" @focus="hoverRow = 'ai'">
              <span class="px-row-no px-meta" aria-hidden="true">04</span>
              <span class="px-row-title">AI <em>Models / Projects · Tools</em></span>
              <span class="px-row-sub">模型与项目·工具，两组入口</span>
              <span class="px-row-count px-count px-row-count--ai">
                <span>{{ loading || modelCount == null ? '—' : modelCount }} 个模型</span>
                <span>{{ loading || toolsCount == null ? '—' : toolsCount }} 个工具</span>
              </span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/about" @mouseenter="hoverRow = 'about'" @focus="hoverRow = 'about'">
              <span class="px-row-no px-meta" aria-hidden="true">05</span>
              <span class="px-row-title">About</span>
              <span class="px-row-sub">关于本站与作者</span>
              <span class="px-row-count px-count" aria-hidden="true">—</span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>
          </nav>

          <p v-if="error" class="px-index-error" role="alert">
            {{ error }}
            <button type="button" class="px-btn px-cut px-index-retry" @click="retry">重试</button>
          </p>

          <footer class="px-index-foot px-meta" aria-live="polite">
            <span class="px-pulse-k">
              <span class="px-live-dot" aria-hidden="true"></span>
              <span>{{ activePreview.k }}</span>
            </span>
            <span class="px-pulse-v">{{ activePreview.v }}</span>
            <span class="px-pulse-m">{{ activePreview.m }}</span>
          </footer>
        </div>
      </section>
    </main>

    <nav v-if="deckOn" class="px-dots" aria-label="首页分屏">
      <button
        v-for="(label, i) in dotLabels"
        :key="label"
        type="button"
        class="px-dot"
        :class="{ active: activeScreen === i }"
        :aria-label="label"
        :aria-current="activeScreen === i ? 'true' : undefined"
        :title="label"
        @click="goScreen(i)"
      >
        <span class="px-dot-mark" aria-hidden="true"></span>
        <span class="px-dot-txt" aria-hidden="true">{{ label }}</span>
      </button>
    </nav>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import SiteNav from '../common/SiteNav.vue'
import LogSearch from '../common/LogSearch.vue'
import BrandMark from '../common/BrandMark.vue'
import PixelIcon from '../common/PixelIcon.vue'
import { useStarField } from '../../composables/useStarField.js'
import { useHomeDeck } from '../../composables/useHomeDeck.js'
import { useHomeData } from '../../composables/useHomeData.js'
import { useHomeMotion } from '../../composables/useHomeMotion.js'
import { metaLine } from '../../utils/format.js'
// 首页动效三案的静态一侧（?mv=1|2|3）：只有首页这条路由加载它
import '../../styles/motion.css'

const homeRef = ref(null)
const fieldRef = ref(null)
const discRef = ref(null)

// ---------- 注意：首页版式不再有开关 ----------
// 2026-12 三案（A 静 / B 满 / C 卷）定稿为 B：读 URL 参数选方案、在根元素打
// 属性的那套机制已整块删除；几何只剩 styles/tokens.css §9 的一套 --home-*。

const {
  articles, seriesCount, topicCount, modelCount, toolsCount,
  latestPost, topSeries, topTopics, loading, error, load,
} = useHomeData()

const hoverRow = ref('articles')
const activePreview = computed(() => {
  if (hoverRow.value === 'series') {
    const s = topSeries.value
    return {
      k: 'SERIES',
      v: s ? `${s.name}（${s.post_count || s.count || ''} 篇）` : '按专题连续阅读的工程手记',
      m: `${seriesCount.value || '—'} 个系列`,
    }
  }
  if (hoverRow.value === 'topics') {
    const names = topTopics.value.map((t) => `#${t.name}`).join(' · ')
    return {
      k: 'TOPICS',
      v: names || '按主题浏览全部已发布文章',
      m: `${topicCount.value || '—'} 个标签`,
    }
  }
  if (hoverRow.value === 'ai') {
    return {
      k: 'AI INDEX',
      v: '每日更新的 GitHub AI 项目榜与工具目录',
      m: `${modelCount.value ?? '—'} 模型 · ${toolsCount.value ?? '—'} 工具`,
    }
  }
  if (hoverRow.value === 'about') {
    return {
      k: 'ABOUT',
      v: '木白 · 厦门翔安一人公司，做系统与 AI 落地',
      m: '02 / 02',
    }
  }
  const p = latestPost.value
  return {
    k: 'LATEST',
    v: p ? p.title : '全部已发布工程文章',
    m: p ? metaLine(p) : '02 / 02',
  }
})

const { deckOn, activeScreen, goScreen, settleDeck } = useHomeDeck(homeRef, { loading, error })

// 动效三案：一条时间线 + 三档参数（src/composables/useHomeMotion.js）。
// 档位写 html[data-mv]，与版式开关无关；减动效 / ?motion=off 下一条都不建。
useHomeMotion(homeRef, { deckOn, activeScreen, loading })

const dotLabels = ['封面', '目录']

function count(value, unit) {
  if (loading.value || value == null) return '—'
  return `${value} ${unit}`
}

async function retry() {
  await load()
  await settleDeck()
}

onMounted(async () => {
  await load()
  await settleDeck()
})

// 首页交互星场：透镜 + 涟漪保留；bounded=false 让星点铺满整页。
// 第三个参数是封面圆盘的锚点，首屏像素标以它为圆心画大号版本；
// heroMarkRatio 让标宽按盘径等比取整（1440 下盘 560 → mark 360）。
useStarField(homeRef, fieldRef, discRef, { bounded: false, heroMarkRatio: 360 / 560 })
</script>

<style scoped>
.px-field {
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}

.px-deck {
  position: relative;
  z-index: 1;
}

/* ---------- 高度轴（规格 §5）----------
   每屏至少一屏高（100svh）；单屏内容自然高度超出时允许屏内滚动，
   不压字号也不裁切。断点只用 5 档（600 / 840 / 1200 / 1600），
   deck 的 840×620 是 §5 单独授权的例外，写在 useHomeDeck.js 里。 */
.px-screen {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: 100svh;
  padding: var(--sp-7) 0 var(--sp-5);
}

/* 先量后开：量屏与吸附时同一份几何（100svh） */
.px-home:is(.is-deck, .is-measuring) .px-screen {
  height: 100svh;
  min-height: 100svh;
  padding: var(--sp-7) 0 var(--sp-4);
  border-top: 1px solid var(--line);
  background: transparent;
  scroll-snap-align: start;
  scroll-snap-stop: always;
  scroll-margin-top: 0;
}
.px-home:is(.is-deck, .is-measuring) #cover { border-top: 0; }
.px-home:is(.is-deck, .is-measuring) #index { padding: var(--sp-6) 0 var(--sp-3); }

/* ---------- 版心（首页也是全站同一条轴）----------
   .bk-wrap 全局口径就是 tokens.css §3 的 --page-inner（版心 1280 居中）；
   首页的封面块与目录块不再另外算一套宽度，也不再写 .px-home 例外。 */

.px-screen-no {
  position: absolute;
  top: var(--sp-6);
  right: var(--page-edge);
  z-index: 2;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--faint);
}

/* ---------- 封面 ----------
   <840：单栏，盘在文案下方右对齐（进流，不绝对定位 → 压不到文字）；
   ≥840：进 --home-cover-cols 的栏（文字 7 / 盘 5，即 12 栏），
   宽 = min(本栏, --home-disc)，永远贴版心右缘。 */
.px-cover-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  row-gap: var(--home-cover-gap);
  column-gap: var(--home-cover-gap);
}
.px-cover-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}
.bk-disc {
  position: static;
  justify-self: end;
  /* <840 只有一栏：盘按视口缩，不占满一屏高 */
  width: min(60vw, var(--home-disc));
  aspect-ratio: 1;
  z-index: 0;
  pointer-events: none;
}
.px-cover-brand {
  margin-bottom: var(--sp-3);
}
.px-cover .px-cover-brand { width: 52px; height: 37px; }
.px-cover-kicker { margin: 0 0 var(--sp-2); }
.px-cover-title {
  margin: 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: var(--home-h1);
  line-height: 0.98;
  letter-spacing: 0.005em;
  color: var(--ink);
  text-wrap: balance;
}
.px-cover-lead {
  margin: var(--sp-3) 0 0;
  max-width: min(var(--measure), 100%);
  font-size: var(--fs-body);
  line-height: 1.8;
  color: var(--text-secondary);
  text-wrap: pretty;
}

/* ---------- 目录（一行一条，永远一列）----------
   --home-index-cols 恒为 minmax(0,1fr)：宽了不加列、不并排（这是博士那条
   「第二页能做一排的做了两排」的直接修复点）。列宽/行高/横线/字号见 tokens §9。 */
.px-index { border-top: 1px solid var(--line); }
.px-index-inner {
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.px-index-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--sp-3);
  padding-bottom: var(--sp-2);
  border-bottom: 1px solid var(--line);
}
.px-index-title {
  margin: 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: var(--fs-h2);
  line-height: 1.2;
  color: var(--ink);
}
.px-rows {
  display: grid;
  grid-template-columns: var(--home-index-cols);
  row-gap: var(--home-row-gap);
}
.px-row {
  display: grid;
  grid-template-columns: var(--home-row-cols);
  grid-template-areas: var(--home-row-areas);
  align-items: center;
  column-gap: var(--sp-2);
  min-height: var(--home-row-h);
  padding: var(--sp-2) 0;
  border-bottom: var(--home-row-rule) solid var(--line);
  color: var(--text);
  text-decoration: none;
  transition: background-color var(--dur-hover) var(--ease-out),
    color var(--dur-hover) var(--ease-out);
}
.px-row:hover,
.px-row:focus-visible {
  background: rgba(255, 255, 255, 0.035);
  color: var(--ink);
}
.px-row:focus-visible { outline: 2px solid var(--signal); outline-offset: -3px; }
.px-row-no { grid-area: no; color: var(--faint); }
.px-row-title {
  grid-area: title;
  min-width: 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: var(--home-row-title);
  line-height: 1.15;
  color: var(--ink);
}
.px-row-title em {
  display: block;
  margin: 2px 0 0;
  font-family: var(--bk-mono);
  font-style: normal;
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--faint);
}
.px-row-sub {
  grid-area: sub;
  min-width: 0;
  font-family: var(--bk-mono);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.03em;
  color: var(--faint);
}
.px-row-count {
  grid-area: count;
  justify-self: end;
  color: var(--text);
  font-size: var(--home-row-meta);
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.px-row-count--ai {
  /* 两个计数（模型 / 工具）竖排右对齐：横排会在窄列里往左长，压到标题上 */
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  justify-self: end;
  max-width: 100%;
}
/* <600：目录行拆两行（序｜标题 / 副标题｜计数），末栏没有箭头位——整行就是链接，
   箭头在窄屏只会把标题再挤窄 20px。列宽/区域见 tokens.css §9。 */
.px-row-arrow {
  grid-area: arrow;
  justify-self: end;
  display: none;
  color: var(--faint);
  transition: transform 160ms var(--ease-out), color 160ms var(--ease-out);
}
@media (min-width: 600px) {
  .px-row-arrow { display: block; }
}
.px-row:hover .px-row-arrow,
.px-row:focus-visible .px-row-arrow { color: var(--signal); transform: translateX(2px); }

.px-index-error {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  margin: var(--sp-2) 0 0;
  font-size: var(--fs-label);
  color: var(--text-secondary);
}
.px-index-retry { min-height: var(--sp-4); padding: 0 var(--sp-2); font-size: var(--fs-mono); }

.px-index-foot {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 8px 14px;
  margin-top: var(--sp-1);
  padding-top: 8px;
  font-size: 10px;
  color: var(--faint);
}
.px-pulse-k {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--ok);
  white-space: nowrap;
}
.px-pulse-v {
  min-width: 0;
  font-family: var(--font-sans);
  font-size: 12.5px;
  letter-spacing: 0.01em;
  text-transform: none;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.px-pulse-m {
  display: none;
  white-space: nowrap;
  color: var(--faint);
}
@media (min-width: 600px) {
  .px-index-foot { grid-template-columns: auto minmax(0, 1fr) auto; }
  .px-pulse-m { display: inline; }
}

.px-live-dot {
  width: 5px;
  height: 5px;
  background: var(--ok);
  flex: none;
}

.px-cover-ruler {
  display: none;
  position: absolute;
  left: 0;
  right: 0;
  bottom: 20px;
  z-index: 2;
}
@media (min-width: 840px) {
  .px-cover-ruler { display: block; }
}
.px-cover-ruler-in {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line-soft);
}
.px-cover-latest {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  text-decoration: none;
  color: var(--muted);
}
.px-cover-latest-t {
  font-family: var(--font-sans);
  font-size: 12.5px;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 44ch;
  transition: color var(--dur-hover) var(--ease-out);
}
.px-cover-latest:hover .px-cover-latest-t { color: var(--ok); }
.px-cover-scroll {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--signal);
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--dur-hover) var(--ease-out);
}
.px-cover-scroll::after {
  content: '↓';
  display: inline-block;
  animation: px-bob 1.9s steps(2, end) infinite;
}
@keyframes px-bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(3px); }
}
.px-cover-scroll:hover { color: var(--ok); }

/* ---------- 右侧分屏点 ---------- */
.px-dots {
  position: fixed;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  z-index: 140;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0;
  border: 0;
  background: none;
}
.px-dot {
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
.px-dot-mark {
  width: 9px;
  height: 9px;
  border: 1px solid var(--text-faint);
  background: transparent;
  transition: background-color .18s var(--ease-out), border-color .18s var(--ease-out);
}
.px-dot:hover .px-dot-mark { border-color: var(--ink); }
.px-dot.active .px-dot-mark { background: var(--signal); border-color: var(--signal); }
.px-dot:focus-visible { outline: 2px solid var(--signal); outline-offset: 2px; }
.px-dot-txt {
  position: absolute;
  right: 44px;
  top: 50%;
  transform: translateY(-50%);
  padding: 3px 7px;
  border: 1px solid var(--line);
  background: var(--ground);
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  color: var(--text-secondary);
  opacity: 0;
  pointer-events: none;
  transition: opacity .16s var(--ease-out);
  white-space: nowrap;
}
.px-dot:hover .px-dot-txt,
.px-dot:focus-visible .px-dot-txt { opacity: 1; }

/* ---- ≥600：目录条目换成四栏（序｜标题｜计数｜箭头），列宽读 token ---- */
@media (min-width: 600px) {
  .px-row {
    column-gap: var(--sp-3);
    padding: var(--sp-2) 0;
  }
  .px-row-title em { display: inline; margin: 0 0 0 var(--sp-1); }
}

/* ---- ≥840：封面双栏（文字 7 / 盘 5）---- */
@media (min-width: 840px) {
  .px-cover-grid { grid-template-columns: var(--home-cover-cols); }
  .bk-disc { width: min(100%, var(--home-disc)); }
  .px-cover-brand { margin-bottom: var(--sp-4); }
  .px-cover .px-cover-brand { width: 64px; height: 46px; }
  .px-cover-lead { margin-top: var(--sp-4); }
  /* 单行一条：宽度够时标题绝不换行（换行会让行高失控、把目录屏撑出 deck） */
  .px-row-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
}

@media (prefers-reduced-motion: reduce) {
  .px-row-arrow { transition: none; }
  .px-row:hover .px-row-arrow { transform: none; }
  .px-dot-mark { transition: none; }
  .px-cover-scroll::after { animation: none; }
}

html[data-motion='off'] .px-row-arrow { transition: none !important; }
html[data-motion='off'] .px-row:hover .px-row-arrow { transform: none; }
html[data-motion='off'] .px-dot-mark { transition: none !important; }
html[data-motion='off'] .px-cover-scroll::after { animation: none !important; }

@media print {
  .px-field,
  .px-dots,
  .px-screen-no,
  .px-cover-ruler { display: none !important; }
  .px-home:is(.is-deck, .is-measuring) .px-screen {
    height: auto !important;
    min-height: 0 !important;
  }
}
</style>
