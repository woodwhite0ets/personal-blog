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

.px-screen-no {
  position: absolute;
  top: var(--sp-6);
  right: var(--page-gutter);
  z-index: 2;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: var(--faint);
}

/* ---------- 封面：真双栏（§7）----------
   <840：单栏，盘缩到右下角不参与文案流；
   840–1199：盘在右栏内按 clamp 比例缩，仍在右半区；
   ≥1200：左文案 / 右盘真双栏，盘占自己的一列（不再绝对定位）。 */
.px-cover-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  row-gap: var(--sp-4);
}
/* §3 补充：首屏内容块自己也有上限（--cover-max），宽度 = min(容器, 1400)。
   左缘仍是 gutter，**不居中**：.bk-wrap 原来靠 margin:auto 把 gutter 分到两边，
   这里把左 margin 写成 --page-gutter（= auto 时的那个值），右 margin 归 0。
   盘是这块里的 justify-self:end，所以「贴右缘」贴的是内容块右缘，不是视口右缘。
   复合选择器是为了盖过全局 .bk-wrap 的 width / margin。 */
.bk-wrap.px-cover-grid {
  width: min(var(--page-content), var(--cover-max));
  margin-left: var(--page-gutter);
  margin-right: 0;
}
.px-cover-copy {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
}
/* 封面像素标锚点：只给 useStarField 圆心与柔光半径，本身不画内容。
   标按 360/560 的比例画在盘心；盘比标大，超大尺寸时右缘可能探出视口，
   由 .bk-page 的 overflow-x: clip 收住，不产生横向滚动。 */
.bk-disc {
  position: absolute;
  right: var(--page-gutter);
  bottom: var(--sp-4);
  width: clamp(180px, 46vw, 300px);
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
  font-size: var(--fs-h1);
  line-height: 0.98;
  letter-spacing: 0.005em;
  color: var(--ink);
  text-wrap: balance;
}
.px-cover-lead {
  margin: var(--sp-3) 0 0;
  max-width: var(--measure);
  font-size: var(--fs-body);
  line-height: 1.8;
  color: var(--text-secondary);
  text-wrap: pretty;
}

/* ---------- 目录：<600 单列堆叠；600–1199 一行四栏；≥1200 两列（§4）---------- */
.px-index { border-top: 1px solid var(--line); }
.px-index-inner {
  display: flex;
  flex-direction: column;
  justify-content: center;
  /* 不写 width:100%：那会把 .bk-wrap 的 --page-content 顶掉，目录行铺到视口边缘
     （左缘变 0，等于把上一轮修好的 gutter 又丢了）。*/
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
  /* §3/§4：单块上限 --col-max；宽度多出来就**加列**，不拉长单块。左对齐不居中。 */
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, var(--col-max)));
  justify-content: start;
  column-gap: var(--sp-4);
}
.px-row {
  display: grid;
  /* 窄屏：编号在左，标题与计数堆在两行里，箭头托底 */
  grid-template-columns: 26px minmax(0, 1fr) 16px;
  grid-template-areas: 'no body arrow' 'no count arrow';
  align-items: center;
  column-gap: var(--sp-2);
  row-gap: 2px;
  min-height: 72px;
  padding: var(--sp-2) 0;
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
.px-row-body { grid-area: body; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.px-row-title {
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: var(--fs-title);
  line-height: 1.2;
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
  font-family: var(--bk-mono);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.03em;
  color: var(--faint);
}
.px-row-count { grid-area: count; justify-self: start; color: var(--text); font-size: var(--fs-label); }
.px-row-count--ai { display: flex; flex-direction: row; gap: var(--sp-1); justify-self: start; }
.px-row-arrow { grid-area: arrow; justify-self: end; color: var(--faint); transition: transform 160ms var(--ease-out), color 160ms var(--ease-out); }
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

/* ---- 600–1199：目录一行四栏（编号 / 标题 / 计数 / 箭头） ---- */
@media (min-width: 600px) {
  .px-row {
    grid-template-columns: 40px minmax(0, 1fr) minmax(15ch, auto) 20px;
    grid-template-areas: 'no body count arrow';
    column-gap: var(--sp-3);
    row-gap: 0;
    min-height: clamp(64px, 9.2svh, 82px);
    padding: var(--sp-2) var(--sp-2) var(--sp-2) var(--sp-1);
  }
  .px-row-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .px-row-title em { display: inline; margin-left: var(--sp-1); }
  .px-row-body { gap: 3px; }
  .px-row-count { justify-self: end; font-size: var(--fs-label); }
  .px-row-count--ai { flex-direction: column; align-items: flex-end; gap: 2px; }
}

/* ---- 840–1199：盘回到右栏，按比例缩（§7 第二档） ---- */
@media (min-width: 840px) {
  .px-cover-grid { grid-template-columns: minmax(0, 1fr) auto; column-gap: var(--sp-5); }
  .bk-disc { position: static; justify-self: end; width: clamp(240px, 34vw, 560px); }
  .px-cover-brand { margin-bottom: var(--sp-4); }
  .px-cover .px-cover-brand { width: 64px; height: 46px; }
  .px-cover-lead { margin-top: var(--sp-4); }
}

/* ---- ≥1200：封面真双栏（盘占自己一列，不再绝对定位） ---- */
@media (min-width: 1200px) {
  .px-cover-grid { grid-template-columns: minmax(0, 1fr) minmax(0, 0.82fr); }
  .bk-disc { width: min(100%, 560px); }
  /* 目录列数由 .px-rows 的 auto-fill 自己算（§4），不再在这里写死两列。 */
  /* 多列时行内右缩进统一：每块自己的内距即可 */
  .px-row { padding: var(--sp-2) var(--sp-2) var(--sp-2) 0; }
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
