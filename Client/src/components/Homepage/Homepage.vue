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
        <div ref="discRef" class="bk-disc" aria-hidden="true"></div>
        <span class="px-screen-no px-meta" aria-hidden="true">01 / 02</span>
        <div class="bk-wrap px-cover-inner">
          <BrandMark class="px-cover-brand" />
          <p class="bk-kicker px-cover-kicker">WOODWHITE · JOURNAL</p>
          <h1 id="px-h-cover" class="px-cover-title">woodwhite's blog</h1>
          <p class="px-cover-lead">做系统、训模型，把 AI 落到具体业务里。</p>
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
              <span class="px-row-body">
                <span class="px-row-title">Articles</span>
                <span class="px-row-sub">全部已发布文章</span>
              </span>
              <span class="px-row-count px-count">{{ count(articles, '篇文章') }}</span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/series">
              <span class="px-row-no px-meta" aria-hidden="true">02</span>
              <span class="px-row-body">
                <span class="px-row-title">Series</span>
                <span class="px-row-sub">按系列连续阅读</span>
              </span>
              <span class="px-row-count px-count">{{ count(seriesCount, '个系列') }}</span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/tags">
              <span class="px-row-no px-meta" aria-hidden="true">03</span>
              <span class="px-row-body">
                <span class="px-row-title">Topics</span>
                <span class="px-row-sub">按主题浏览</span>
              </span>
              <span class="px-row-count px-count">{{ count(topicCount, '个标签') }}</span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/ai">
              <span class="px-row-no px-meta" aria-hidden="true">04</span>
              <span class="px-row-body">
                <span class="px-row-title">AI <em>Models / Projects · Tools</em></span>
                <span class="px-row-sub">模型与项目·工具，两组入口</span>
              </span>
              <span class="px-row-count px-count px-row-count--ai">
                <span>{{ loading || modelCount == null ? '—' : modelCount }} 个模型</span>
                <span>{{ loading || toolsCount == null ? '—' : toolsCount }} 个工具</span>
              </span>
              <PixelIcon name="arrow" class="px-row-arrow" />
            </router-link>

            <router-link class="px-row px-cut" to="/about">
              <span class="px-row-no px-meta" aria-hidden="true">05</span>
              <span class="px-row-body">
                <span class="px-row-title">About</span>
                <span class="px-row-sub">关于本站与作者</span>
              </span>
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
import { computed, onMounted, ref } from 'vue'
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

/* 基准（<940）= 单栏长页；940 起为桌面版。939/940 这对成对值在 P1 已按
   5 档等价重述（整数视口下逐档取值不变）：基准放窄屏取值，桌面取值进
   min-width:940 一档。940 是 §5 deck 条款的宽度阈值，不是新开断点。 */
.px-screen {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-height: auto;
  padding: 88px 0 56px;
}

/* 与旧首页量屏完全同一份几何：先量后开，量屏和吸附时每屏一样高 */
.px-home:is(.is-deck, .is-measuring) .px-screen {
  height: 100svh;
  min-height: 100svh;
  padding: 84px 0 32px;
  border-top: 1px solid var(--line);
  background: transparent;
  scroll-snap-align: start;
  scroll-snap-stop: always;
  scroll-margin-top: 0;
}
.px-home:is(.is-deck, .is-measuring) #cover { border-top: 0; }

.px-screen-no {
  position: absolute;
  top: 72px;
  right: max(var(--bk-pad), calc((100vw - var(--bk-w)) / 2 + var(--bk-pad)));
  z-index: 2;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--faint);
}
.px-home:is(.is-deck, .is-measuring) .px-screen-no { top: 92px; }

/* ---------- 封面 ---------- */
.px-cover { min-height: 86svh; }
.px-cover-inner {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
/* 封面像素标锚点：只给 useStarField 圆心与柔光半径，本身不画内容。
   桌面放在封面右半区、垂直居中；盘径由 --bk-disc 控制，标按 360/560 的比例
   画在盘心（1440 → 盘 560 / 标 360）。盘比标大，右缘会探出视口：
   right 用 calc 把「标」的右距钉在 60px，探出的部分由 .bk-page 的
   overflow-x: clip 收住，不产生横向滚动。窄屏缩到右下，仍避开正文。 */
.bk-disc {
  --bk-disc: 360px;
  position: absolute;
  top: auto;
  bottom: 32px;
  right: 20px;
  transform: none;
  width: var(--bk-disc);
  height: var(--bk-disc);
  z-index: 0;
  pointer-events: none;
}
.px-cover-brand {
  margin-bottom: 24px;
}
.px-cover .px-cover-brand { width: 52px; height: 37px; }
.px-cover-kicker { margin: 0 0 16px; }
.px-cover-title {
  margin: 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(42px, 12vw, 72px);
  line-height: 0.98;
  letter-spacing: 0.005em;
  color: var(--ink);
  text-wrap: balance;
}
.px-cover-lead {
  margin: 20px 0 0;
  max-width: 28em;
  font-size: 16px;
  line-height: 1.8;
  color: var(--text-secondary);
  text-wrap: pretty;
}

/* ---------- 目录 ---------- */
.px-index { border-top: 1px solid var(--line); }
.px-index-inner {
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;
}
.px-index-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
}
.px-index-title {
  margin: 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: 24px;
  line-height: 1.2;
  color: var(--ink);
}
.px-rows {
  display: flex;
  flex-direction: column;
}
.px-row {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) minmax(15ch, auto) 20px;
  grid-template-areas: 'no body count arrow';
  align-items: center;
  column-gap: 18px;
  min-height: 72px;
  padding: 12px 14px 12px 12px;
  border-bottom: 1px solid var(--line);
  color: var(--text);
  text-decoration: none;
  transition: background-color var(--dur-hover) var(--ease-out),
    color var(--dur-hover) var(--ease-out);
}
.px-row:first-child { border-top: 0; }
.px-row:hover,
.px-row:focus-visible {
  background: rgba(255, 255, 255, 0.035);
  color: var(--ink);
}
.px-row:focus-visible { outline: 2px solid var(--signal); outline-offset: -3px; }
.px-row-no { grid-area: no; color: var(--faint); }
.px-row-body { grid-area: body; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.px-row-title {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(21px, 2.1vw, 28px);
  line-height: 1.2;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.px-row-title em {
  margin-left: 10px;
  font-family: var(--bk-mono);
  font-style: normal;
  font-size: 10px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--faint);
}
.px-row-sub {
  font-family: var(--bk-mono);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.03em;
  color: var(--faint);
}
.px-row-count { grid-area: count; justify-self: end; color: var(--text); }
.px-row-count--ai { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
.px-row-arrow { grid-area: arrow; justify-self: end; color: var(--faint); transition: transform 160ms var(--ease-out), color 160ms var(--ease-out); }
.px-row:hover .px-row-arrow,
.px-row:focus-visible .px-row-arrow { color: var(--signal); transform: translateX(2px); }

.px-index-error {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 14px 0 0;
  font-size: 13px;
  color: var(--text-secondary);
}
.px-index-retry { min-height: 32px; padding: 0 12px; font-size: 12px; }

.px-index-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 18px;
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

/* 940 起回到桌面几何（盘回到右半区垂直居中）。
   盘径 560 在这里声明，下面 1200/1024 两档的缩小照旧叠在上面 ——
   所以本块必须排在它们之前才能保持逐档取值不变（那两档的归并属 P4）。 */
@media (min-width: 940px) {
  .px-screen { min-height: 100svh; padding: 96px 0 48px; }
  .px-cover { min-height: 100svh; }
  .bk-disc {
    --bk-disc: 560px;
    top: 50%;
    bottom: auto;
    right: calc(60px - var(--bk-disc) * 0.178571);
    transform: translateY(-50%);
  }
  .px-screen-no { top: 76px; }
  .px-cover-brand { width: 64px; height: 46px; margin-bottom: 30px; }
  .px-cover .px-cover-brand { width: 64px; height: 46px; }
  .px-cover-title { font-size: clamp(52px, 8.6vw, 112px); }
  .px-cover-lead { margin-top: 26px; font-size: clamp(17px, 1.5vw, 20px); }
  .px-index { border-top: 0; }
  .px-row { min-height: clamp(64px, 9.2svh, 82px); }
  .px-index-title { font-size: clamp(22px, 2.2vw, 30px); }
}

@media (max-width: 1200px) {
  .bk-disc { --bk-disc: 480px; }
}

@media (max-width: 1024px) {
  .bk-disc { --bk-disc: 380px; }
}

/* 盘径 580/480/380/360 是四档非成对值，归并会改变 940–1024 的取值，
   按 §10 推迟到 P2（§7 会把封面盘重写成真双栏，这段整体退役）。
   这里只保留宽度轴的最小声明：窄屏回到 360。 */
@media (max-width: 939px) {
  .bk-disc { --bk-disc: 360px; }
}

@media (max-width: 560px) {
  .px-screen { padding: 80px 0 48px; }
  .px-cover { min-height: 82svh; }
  .bk-disc { --bk-disc: 240px; bottom: 20px; right: 18px; }
  .px-cover .px-cover-brand { width: 44px; height: 31px; }
  .px-screen-no { top: 66px; }
  .px-row {
    grid-template-columns: 26px minmax(0, 1fr) 16px;
    grid-template-areas: 'no body arrow' 'no count arrow';
    column-gap: 12px;
    row-gap: 2px;
    padding: 12px 4px 12px 0;
  }
  .px-row-title { font-size: 21px; white-space: normal; overflow: visible; text-overflow: clip; }
  .px-row-title em { display: block; margin: 2px 0 0; }
  .px-row-count { justify-self: start; font-size: 12px; }
  .px-row-count--ai { flex-direction: row; gap: 10px; }
  .px-index-head { padding-bottom: 12px; }
  .px-index-foot { margin-top: 14px; }
  .px-dots { display: none; }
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
