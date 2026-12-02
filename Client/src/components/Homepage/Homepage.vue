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
            <h1 id="px-h-cover" class="px-cover-title">woodwhite's blog</h1>
            <p class="px-cover-lead">做系统、训模型，把 AI 落到具体业务里。</p>
          </div>
          <!-- 封面像素标的锚点：只给星场圆心与柔光半径，本身不画内容。
               1200 起它占右栏自己的列（不再绝对定位），840–1199 在右半区按比例缩，
               <840 沉到右下角不参与文案流。 -->
          <div ref="discRef" class="bk-disc" aria-hidden="true"></div>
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
            <router-link class="px-row px-cut" to="/forum">
              <span class="px-row-no px-meta" aria-hidden="true">01</span>
              <span class="px-row-title">Articles</span>
              <span class="px-row-sub">全部已发布文章</span>
              <span class="px-row-count px-count">{{ count(articles, '篇文章') }}</span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/series">
              <span class="px-row-no px-meta" aria-hidden="true">02</span>
              <span class="px-row-title">Series</span>
              <span class="px-row-sub">按系列连续阅读</span>
              <span class="px-row-count px-count">{{ count(seriesCount, '个系列') }}</span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/tags">
              <span class="px-row-no px-meta" aria-hidden="true">03</span>
              <span class="px-row-title">Topics</span>
              <span class="px-row-sub">按主题浏览</span>
              <span class="px-row-count px-count">{{ count(topicCount, '个标签') }}</span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/ai">
              <span class="px-row-no px-meta" aria-hidden="true">04</span>
              <span class="px-row-title">AI <em>Models / Projects · Tools</em></span>
              <span class="px-row-sub">模型与项目·工具，两组入口</span>
              <span class="px-row-count px-count px-row-count--ai">
                <span>{{ loading || modelCount == null ? '—' : modelCount }} 个模型</span>
                <span>{{ loading || toolsCount == null ? '—' : toolsCount }} 个工具</span>
              </span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/about">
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

          <footer class="px-index-foot px-meta" aria-hidden="true">
            <span>WOODWHITE'S BLOG</span>
            <span>02 / 02</span>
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
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import SiteNav from '../common/SiteNav.vue'
import LogSearch from '../common/LogSearch.vue'
import BrandMark from '../common/BrandMark.vue'
import PixelIcon from '../common/PixelIcon.vue'
import { useStarField } from '../../composables/useStarField.js'
import { useHomeDeck } from '../../composables/useHomeDeck.js'
import { useHomeData } from '../../composables/useHomeData.js'

const homeRef = ref(null)
const fieldRef = ref(null)
const discRef = ref(null)

// ---------- 版式三方案（?layout=a|b|c，默认 b）----------
// 只在根元素写一个 html[data-layout]，几何全在 styles/tokens.css 的 --lx-* 里，
// 模板三案共用一份，不复制。守卫 typeof document：构建期没有 window。
const LAYOUTS = ['a', 'b', 'c']

function applyLayout() {
  let next = 'b'
  try {
    const q = new URLSearchParams(window.location.search).get('layout')
    const v = (q || '').toLowerCase()
    if (LAYOUTS.includes(v)) next = v
  } catch { /* 无 window / 老浏览器 */ }
  if (typeof document !== 'undefined') document.documentElement.setAttribute('data-layout', next)
}

// setup 里同步打标：首屏绘制前就生效，不闪一帧默认版
applyLayout()

const route = useRoute()
watch(() => route.query.layout, applyLayout)

const {
  articles, seriesCount, topicCount, modelCount, toolsCount, loading, error, load,
} = useHomeData()

const { deckOn, activeScreen, goScreen, settleDeck } = useHomeDeck(homeRef, { loading, error })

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

// 离开首页就把标摘掉：data-layout 会广播到整棵文档，其他页面不消费 --lx-*，
// 但留着会让「当前生效方案」变得不可判定（调试/截图时容易误读）。
onUnmounted(() => {
  if (typeof document !== 'undefined') document.documentElement.removeAttribute('data-layout')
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

/* ---------- 版心（A/B/C 同一条轴）----------
   .bk-wrap 全局口径是「铺满 + 随屏 gutter」（内容页，tokens.css §3）；
   首页是唯一有版心的例外：宽度 = 100% - 2×--lx-edge，左右边距恒等（差 0）。
   --lx-edge / --lx-page-content 都在 tokens.css §9，这里是唯一消费点。 */
.bk-wrap.px-cover-grid,
.bk-wrap.px-index-inner {
  width: var(--lx-page-content);
  margin-inline: auto;
}

.px-screen-no {
  position: absolute;
  top: var(--sp-6);
  right: var(--lx-edge);
  z-index: 2;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--faint);
}

/* ---------- 封面 ----------
   <840：单栏，盘在文案下方右对齐（进流，不绝对定位 → 压不到文字）；
   ≥840：进 --lx-cover-cols 的栏（A 5:3 约等于 600+360 / B 7:5 / C 不分栏），
   宽 = min(本栏, --lx-disc)，永远贴版心右缘。 */
.px-cover-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  row-gap: var(--lx-cover-gap);
  column-gap: var(--lx-cover-gap);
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
  width: min(60vw, var(--lx-disc));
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
  font-size: var(--lx-h1);
  line-height: 0.98;
  letter-spacing: 0.005em;
  color: var(--ink);
  text-wrap: balance;
}
.px-cover-lead {
  margin: var(--sp-3) 0 0;
  max-width: min(var(--lx-lead-max), 100%);
  font-size: var(--fs-body);
  line-height: 1.8;
  color: var(--text-secondary);
  text-wrap: pretty;
}

/* ---------- 目录（一行一条，三案都是一列）----------
   --lx-index-cols 恒为 minmax(0,1fr)：宽了不加列、不并排（这是博士那条
   「第二页能做一排的做了两排」的直接修复点）。列宽/行高/横线/字号按方案切。 */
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
  grid-template-columns: var(--lx-index-cols);
  row-gap: var(--lx-row-gap);
}
.px-row {
  display: grid;
  grid-template-columns: var(--lx-row-cols);
  grid-template-areas: var(--lx-row-areas);
  align-items: center;
  column-gap: var(--sp-2);
  min-height: var(--lx-row-h);
  padding: var(--sp-2) 0;
  border-bottom: var(--lx-row-rule) solid var(--line);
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
  font-size: var(--lx-row-title);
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
  font-size: var(--lx-row-fs-meta);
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
.px-row-arrow { grid-area: arrow; justify-self: end; color: var(--faint); transition: transform 160ms var(--ease-out), color 160ms var(--ease-out); }
.px-row:hover .px-row-arrow,
.px-row:focus-visible .px-row-arrow { color: var(--signal); transform: translateX(2px); }

/* C · 卷：第二行是等宽元信息，条目间不加横线，靠 32 间距分条 */
html[data-layout='c'] .px-row-count {
  font-family: var(--bk-mono);
  letter-spacing: 0.04em;
  color: var(--faint);
}
html[data-layout='c'] .px-row-count::before {
  content: '·';
  margin-right: var(--sp-1);
  color: var(--faint);
}
html[data-layout='c'] .px-row-count--ai {
  /* C 的第二行是「等宽元信息」整行，两个计数并排 */
  flex-direction: row;
  align-items: baseline;
  gap: var(--sp-1);
}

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
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: var(--sp-2);
  font-size: 10px;
  color: var(--faint);
}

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

/* ---- ≥600：目录条目换成方案的四栏（序｜标题｜计数｜箭头），列宽读 token ---- */
@media (min-width: 600px) {
  .px-row {
    column-gap: var(--sp-3);
    padding: var(--sp-2) 0;
  }
  .px-row-title em { display: inline; margin: 0 0 0 var(--sp-1); }
}

/* ---- ≥840：封面双栏（C 的 token 只有一栏，等于不分栏）---- */
@media (min-width: 840px) {
  .px-cover-grid { grid-template-columns: var(--lx-cover-cols); }
  .bk-disc { width: min(100%, var(--lx-disc)); }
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
}

html[data-motion='off'] .px-row-arrow { transition: none !important; }
html[data-motion='off'] .px-row:hover .px-row-arrow { transform: none; }
html[data-motion='off'] .px-dot-mark { transition: none !important; }

@media print {
  .px-field,
  .px-dots,
  .px-screen-no { display: none !important; }
  .px-home:is(.is-deck, .is-measuring) .px-screen {
    height: auto !important;
    min-height: 0 !important;
  }
}
</style>
