<template>
  <CompanyShell>
    <div ref="homeRef" class="wb-home">
      <canvas ref="fieldRef" class="wb-field" aria-hidden="true"></canvas>

      <div class="wb-page">
        <!-- ============ 01 · 首屏 ============ -->
        <section id="top" class="wb-hero" data-pattern="halo">
          <div class="wb-wrap wb-hero-grid">
            <div class="wb-body">
              <p class="wb-org">厦门 · 翔安 · 一人公司</p>
              <h1 class="wb-h1 wb-split">木白智能<span class="wb-h1sub">官网 · 系统 · AI 落地</span></h1>
              <p class="wb-lead">把 AI 接进现有业务——检索、模型接入、本地推理，做到上线巡检。</p>
              <div class="wb-actions">
                <router-link class="wb-btn" to="/contact">发需求单</router-link>
                <a class="wb-btn wb-btn-ghost" href="#services" @click.prevent="goToId('services')">看业务</a>
              </div>
              <ul class="wb-facts">
                <li>{{ projectCount }} 个项目</li>
                <li class="is-live"><span class="wb-pulse" aria-hidden="true"></span>{{ runDays }} 天连续运行</li>
                <li>{{ onlineData }} 条在线数据</li>
              </ul>
              <div class="wb-telemetry wb-crop" aria-label="生产运行实况">
                <span class="wb-tel-status">
                  <span class="wb-pulse" aria-hidden="true"></span>
                  <span>ONLINE</span>
                </span>
                <div class="wb-tel-items">
                  <span><b>{{ runDays }}D</b> 运行</span>
                  <span><b>{{ checkCount }}</b> 项日检</span>
                  <span><b>{{ inboundPorts }}</b> 入站</span>
                </div>
                <span class="wb-tel-wave" aria-hidden="true">
                  <i v-for="(h, idx) in waveBars" :key="idx" :style="{ height: h + 'px' }"></i>
                </span>
              </div>
            </div>
            <div ref="discRef" class="wb-disc" aria-hidden="true"></div>
          </div>
          <p class="wb-hint" :class="{ 'is-gone': hinted }" aria-hidden="true">向下翻页</p>
        </section>

        <!-- ============ 02 · 业务 ============ -->
        <section id="services" class="wb-sec wb-sec-biz" data-pattern="stripes">
          <!-- 兼容旧锚点：页脚「合作方式」、业务页的 #pricing 都指到价目这一节 -->
          <span id="pricing" aria-hidden="true" class="wb-anchor"></span>
          <div class="wb-wrap wb-sec-grid">
            <div class="wb-body">
              <p class="wb-org">业务</p>
              <h2 class="wb-split">三条业务线，<br>明码标价</h2>
              <ol class="wb-services">
                <li
                  v-for="(s, i) in services"
                  :key="s.key"
                  :class="{ 'is-selected': activeSvcIdx === i }"
                  tabindex="0"
                  @mouseenter="activeSvcIdx = i"
                  @focus="activeSvcIdx = i"
                  @click="activeSvcIdx = i"
                >
                  <span class="wb-n">{{ String(i + 1).padStart(2, '0') }}</span>
                  <div>
                    <h3>{{ s.title }}</h3>
                    <p>{{ s.desc }}</p>
                  </div>
                  <div class="wb-price">
                    <span class="wb-pamt">{{ s.amount }}</span>
                    <span v-for="n in s.notes" :key="n" class="wb-pnote">{{ n }}</span>
                  </div>
                </li>
              </ol>
              <div class="wb-sec-more">
                <router-link class="wb-more" to="/business">业务总览 →</router-link>
                <router-link class="wb-more" to="/business/startup">初创版官网 →</router-link>
              </div>
            </div>

            <aside class="wb-schematic wb-crop" aria-live="polite">
              <header class="wb-sch-head">
                <span class="wb-sch-code">{{ activeSvc.code }}</span>
                <span class="wb-sch-badge">{{ activeSvc.badge }}</span>
              </header>
              <div class="wb-sch-tags">
                <span v-for="t in activeSvc.tags" :key="t">{{ t }}</span>
              </div>
              <dl class="wb-sch-kv">
                <div v-for="row in activeSvc.kv" :key="row.k">
                  <dt>{{ row.k }}</dt>
                  <dd>{{ row.v }}</dd>
                </div>
              </dl>
            </aside>
          </div>
        </section>

        <!-- ============ 03 · 案例 ============ -->
        <section id="case" class="wb-sec wb-sec-case" data-pattern="dots">
          <div class="wb-wrap wb-sec-grid">
            <div class="wb-body">
              <p class="wb-org">案例</p>
              <h2 class="wb-split">在跑的项目，<br>看结果</h2>
              <div class="wb-case-list" role="tablist" aria-label="代表案例">
                <button
                  v-for="(c, i) in featuredCases"
                  :key="c.slug"
                  type="button"
                  role="tab"
                  class="wb-case-btn"
                  :class="{ 'is-selected': activeCaseIdx === i }"
                  :aria-selected="activeCaseIdx === i"
                  @mouseenter="activeCaseIdx = i"
                  @click="activeCaseIdx = i"
                >
                  <div class="wb-case-head">
                    <span class="wb-case-no">{{ String(i + 1).padStart(2, '0') }}</span>
                    <h3>{{ c.name }}</h3>
                    <span class="wb-case-tag">{{ c.kind }} · {{ c.period }}</span>
                  </div>
                  <p>{{ c.result }}</p>
                </button>
              </div>
              <router-link class="wb-more" to="/work">全部案例 →</router-link>
              <div class="wb-stats">
                <div><b :data-count="projectCount">{{ projectCount }}</b><span>在跑项目</span></div>
                <div><b :data-count="runDays" data-suffix=" 天">{{ runDays }} 天</b><span>未重启</span></div>
                <div><b :data-count="onlineDataNum" :data-suffix="onlineDataSuffix">{{ onlineData }}</b><span>在线数据</span></div>
              </div>
            </div>

            <aside class="wb-schematic wb-crop" aria-live="polite">
              <header class="wb-sch-head">
                <span class="wb-sch-code">0{{ activeCaseIdx + 1 }} · {{ activeCase.kind }}</span>
                <span class="wb-sch-badge">{{ activeCase.status }}</span>
              </header>
              <div class="wb-sch-meters">
                <div v-for="m in activeCase.meters" :key="m.label" class="wb-meter">
                  <div class="wb-meter-top">
                    <span>{{ m.label }}</span>
                    <strong :class="{ 'is-ok': m.ok }">{{ m.val }}</strong>
                  </div>
                  <div class="wb-meter-track">
                    <i :class="{ 'is-ok': m.ok, 'is-old': m.old }" :style="{ width: m.pct + '%' }"></i>
                  </div>
                </div>
              </div>
              <div class="wb-sch-stack">
                <span v-for="tech in activeCase.stack" :key="tech">{{ tech }}</span>
              </div>
              <div class="wb-sch-actions">
                <a
                  v-if="activeCase.url"
                  class="wb-sch-link"
                  :href="activeCase.url"
                  target="_blank"
                  rel="noopener noreferrer"
                >访问线上 ↗</a>
                <router-link class="wb-sch-link wb-sch-link--sub" :to="`/work/${activeCase.slug}`">档案详情 →</router-link>
              </div>
            </aside>
          </div>
        </section>

        <!-- ============ 04 · 交付 ============ -->
        <section id="delivery" class="wb-sec" data-pattern="dots">
          <!-- 兼容旧锚点：页脚「定制交付」、业务页的 #scope 都指到这一节 -->
          <span id="scope" aria-hidden="true" class="wb-anchor"></span>
          <div class="wb-wrap wb-sec-grid">
            <div class="wb-body">
              <h2 class="wb-split">交付能用的，<br>不做演示稿</h2>
              <ul class="wb-deliver">
                <li><h3>可用地址</h3><p>域名或内网，上线即用。</p></li>
                <li><h3>后台权限</h3><p>规则后台配，不用改代码。</p></li>
                <li><h3>运行巡检</h3><p>故障先告警，按月出记录。</p></li>
                <li><h3>源码文档</h3><p>进你自己的仓库，随时交接。</p></li>
              </ul>
            </div>
          </div>
        </section>

        <!-- ============ 05 · 流程 ============ -->
        <section id="process" class="wb-sec" data-pattern="steps">
          <div class="wb-wrap wb-sec-grid">
            <div class="wb-body">
              <h2 class="wb-split">四步，两周看第一版</h2>
              <ol class="wb-steps">
                <li
                  v-for="(st, i) in processSteps"
                  :key="st.no"
                  :class="{ 'is-selected': activeStepIdx === i }"
                  tabindex="0"
                  @mouseenter="activeStepIdx = i"
                  @focus="activeStepIdx = i"
                  @click="activeStepIdx = i"
                >
                  <span class="wb-step-n">{{ st.no }}</span>
                  <h3>{{ st.title }}</h3>
                  <p>{{ st.desc }}</p>
                </li>
              </ol>
            </div>

            <aside class="wb-schematic wb-crop" aria-live="polite">
              <header class="wb-sch-head">
                <span class="wb-sch-code">14D TIMELINE</span>
                <span class="wb-sch-badge">{{ activeStep.phase }}</span>
              </header>
              <div class="wb-gantt">
                <div class="wb-gantt-axis" aria-hidden="true">
                  <span v-for="d in 14" :key="d">D{{ d }}</span>
                </div>
                <div
                  v-for="(st, i) in processSteps"
                  :key="st.no"
                  class="wb-gantt-row"
                  :class="{ 'is-active': activeStepIdx === i }"
                >
                  <span class="wb-gantt-lbl">{{ st.no }} {{ st.short }}</span>
                  <div class="wb-gantt-track">
                    <span class="wb-gantt-bar" :style="{ gridColumn: st.span }"></span>
                  </div>
                </div>
              </div>
              <p class="wb-sch-foot">{{ activeStep.summary }}</p>
            </aside>
          </div>
        </section>

        <!-- ============ 06 · 关于 ============ -->
        <section id="about" class="wb-sec" data-pattern="rings">
          <div class="wb-wrap wb-sec-grid">
            <div class="wb-body">
              <h2 class="wb-split">一人公司，<br>自建本地推理</h2>
              <p class="wb-about-text">需求、开发、巡检同一个人做，不转手、不外包。模型跑在本地机器，数据不出网。</p>
              <ul class="wb-ab-facts">
                <li>可开专票</li>
                <li>数据不出网</li>
                <li>按月巡检</li>
                <li>厦门 · 翔安</li>
              </ul>
            </div>
          </div>
        </section>

        <!-- ============ 07 · 联系 ============ -->
        <section id="contact" class="wb-sec wb-contact" data-pattern="hatch">
          <div class="wb-wrap wb-sec-grid">
            <div class="wb-body">
              <h2 class="wb-split">发一段话，<br>24 小时内回复</h2>
              <p class="wb-lead">写清要解决的问题与期望时间，方案和报价一起给。</p>
              <div class="wb-actions">
                <router-link class="wb-btn" to="/contact">发需求单</router-link>
                <router-link class="wb-btn wb-btn-ghost" to="/business">看业务</router-link>
              </div>
              <dl class="wb-ways">
                <div>
                  <dt>邮箱</dt>
                  <dd>
                    <a href="mailto:1903784785@qq.com">1903784785@qq.com</a>
                    <button
                      class="wb-copy"
                      :class="{ 'is-copied': copiedKey === 'email' }"
                      type="button"
                      aria-label="复制邮箱 1903784785@qq.com"
                      @click="copy('1903784785@qq.com', 'email')"
                    >{{ copiedKey === 'email' ? '✓ 已复制' : '复制' }}</button>
                  </dd>
                </div>
                <div>
                  <dt>微信</dt>
                  <dd>
                    <span>Woodwhite-0827</span>
                    <button
                      class="wb-copy"
                      :class="{ 'is-copied': copiedKey === 'wechat' }"
                      type="button"
                      aria-label="复制微信号 Woodwhite-0827"
                      @click="copy('Woodwhite-0827', 'wechat')"
                    >{{ copiedKey === 'wechat' ? '✓ 已复制' : '复制' }}</button>
                  </dd>
                </div>
              </dl>
              <p class="wb-note" aria-live="polite">{{ note }}</p>
            </div>

            <aside class="wb-schematic wb-crop">
              <header class="wb-sch-head">
                <span class="wb-sch-code">BRIEF · 4 ITEMS</span>
                <span class="wb-sch-badge">24H</span>
              </header>
              <dl class="wb-sch-kv">
                <div><dt>01 现状</dt><dd>现在怎么跑</dd></div>
                <div><dt>02 目标</dt><dd>想解决什么</dd></div>
                <div><dt>03 边界</dt><dd>公网或内网</dd></div>
                <div><dt>04 节奏</dt><dd>期望上线日</dd></div>
              </dl>
            </aside>
          </div>
        </section>

        <nav class="wb-dots" aria-label="页面">
          <a
            v-for="(s, i) in sectionNav"
            :key="s.id"
            :href="`#${s.id}`"
            :aria-label="s.label"
            :aria-current="active === i ? 'true' : undefined"
            @click.prevent="goTo(i)"
          >
            <span class="wb-dot-lbl" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }} {{ s.label }}</span>
            <span class="wb-dot-tick" aria-hidden="true"></span>
          </a>
        </nav>
      </div>
    </div>
  </CompanyShell>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import CompanyShell from './CompanyShell.vue'
import './home.css'
import { useStarField } from '../../composables/useStarField.js'
import { reducedMotion } from '../../utils/motion.js'
import { projects } from '../../data/projects.js'
import { pricing } from '../../data/pricing.js'
import { startupTiers, startupAddons, carePlan } from '../../data/startup.js'
import { systemStatus } from '../../data/systemStatus.js'

// 星点底与像素企业标（canvas），首屏圆盘由这里的 ref 定位
const homeRef = ref(null)
const fieldRef = ref(null)
const discRef = ref(null)
useStarField(homeRef, fieldRef, discRef)

// ---------- 站内口径的数字 ----------
const projectCount = projects.length
const runDays = systemStatus.metrics.find((m) => m.key === '连续运行')?.value ?? 95
const checkCount = systemStatus.metrics.find((m) => m.key === '定时巡检')?.value ?? 6
const inboundPorts = systemStatus.metrics.find((m) => m.key === '入站端口')?.value ?? 0
const waveBars = [5, 8, 6, 12, 9, 6, 14, 10, 7, 6, 11, 8]
// 10 万+ 出自乐清充电桩项目的档案；不在模板里另写一个出处不明的数
const onlineData = projects.find((p) => p.slug === 'charging-map')?.result.match(/10\s*万\+/)?.[0] ?? '10 万+'
// 计数动画要拆成「数字 + 单位」，单位直接取同一份字符串，别再维护第二处
const onlineDataNum = Number(String(onlineData).match(/\d+/)?.[0] ?? 10)
const onlineDataSuffix = String(onlineData).replace(/^\s*\d+/, '')

// ---------- 价目：全部从数据文件读，不在这里写死 ----------
const customDev = computed(() => pricing.find((p) => p.mode === '按项目') || {})
const tierSingle = computed(() => startupTiers.find((t) => t.name === '单页') || {})
const tierFull = computed(() => startupTiers.find((t) => t.name === '完整') || {})
const addPage = computed(() => startupAddons.find((a) => a.name === '加页面') || {})
const careIncludes = computed(
  () => (carePlan.includes.match(/一年\s*\d+\s*次内容修改/) || [''])[0]
)

const activeSvcIdx = ref(0)
const services = computed(() => [
  {
    key: 'custom',
    title: '定制开发',
    desc: 'SaaS、内部系统、检索与模型接入。',
    amount: `¥${customDev.value.from}`,
    notes: ['按范围报价', customDev.value.typical].filter(Boolean),
    code: '01 · CUSTOM AI',
    badge: `¥${customDev.value.from}`,
    tags: ['知识库检索', '模型接入', '本地推理', '源码归你'],
    kv: [
      { k: '周期', v: '两周看 V1，分阶段验收' },
      { k: '边界', v: '可内网部署，数据不出网' },
    ],
  },
  {
    key: 'startup',
    title: '初创版官网',
    desc: '产品展示站，固定价、固定工期。',
    amount: `¥${tierSingle.value.from}`,
    notes: [
      `${tierSingle.value.name} ${tierSingle.value.lead}`,
      `完整 ¥${tierFull.value.from}`,
    ],
    code: '02 · STARTUP SITE',
    badge: `${tierSingle.value.lead || '5 工作日'}`,
    tags: ['固定档位', '桌面移动同构', 'HTTPS 上线', '30 天保修'],
    kv: [
      { k: '在校价', v: `¥${tierSingle.value.student} / ¥${tierFull.value.student}` },
      { k: '加页', v: `¥${addPage.value.price} / 页` },
    ],
  },
  {
    key: 'care',
    title: '运维与托管',
    desc: '按月巡检、改内容、故障先告警。',
    amount: `¥${carePlan.price} / 年`,
    notes: [
      `在校 ¥${carePlan.studentPrice}`,
      careIncludes.value,
    ].filter(Boolean),
    code: '03 · CARE PLAN',
    badge: '7×24 ALERT',
    tags: ['自动探活', '月度记录', '备份校验', '内容小改'],
    kv: [
      { k: '超额', v: carePlan.over || '按次结算' },
      { k: '归属', v: '账号域名全归客户' },
    ],
  },
])
const activeSvc = computed(() => services.value[activeSvcIdx.value] || services.value[0])

// ---------- 案例屏：取 projects.js 真实生产项目 ----------
const CASE_METERS = {
  jinglan: [
    { label: '外部依赖 / 第三方 CDN', val: '0 个', pct: 100, ok: true },
    { label: '桌面与移动端复用', val: '100% 同一套版', pct: 100, ok: true },
  ],
  'charging-map': [
    { label: 'V1 · sql.js 全量过滤', val: '~2,000 ms', pct: 96, old: true },
    { label: 'V2 · PostGIS 空间索引', val: '毫秒级 · 10 万+ 条', pct: 10, ok: true },
  ],
  workstation: [
    { label: '本地推理三实例', val: `${runDays} 天未重启`, pct: 92, ok: true },
    { label: '公网入站端口', val: `${inboundPorts} 个`, pct: 100, ok: true },
  ],
}
const featuredCases = computed(() =>
  ['jinglan', 'charging-map', 'workstation']
    .map((slug) => projects.find((p) => p.slug === slug))
    .filter(Boolean)
    .map((p) => ({ ...p, meters: CASE_METERS[p.slug] || [] }))
)
const activeCaseIdx = ref(0)
const activeCase = computed(() => featuredCases.value[activeCaseIdx.value] || featuredCases.value[0])

// ---------- 流程屏：四步联动 14 天甘特标尺 ----------
const processSteps = [
  {
    no: '01',
    short: '需求单',
    title: '需求单',
    desc: '说清问题、现状与时间。',
    phase: 'DAY 01',
    span: '1 / 2',
    summary: '→ 24 小时内直复，初步判断免费。',
  },
  {
    no: '02',
    short: '确认单',
    title: '方案报价',
    desc: '两天内回一页纸确认单。',
    phase: 'DAY 02–03',
    span: '2 / 4',
    summary: '→ 写清做什么、不做什么与分期报价。',
  },
  {
    no: '03',
    short: '迭代 V1',
    title: '开发试用',
    desc: '每周进展，两周看第一版。',
    phase: 'DAY 04–12',
    span: '4 / 13',
    summary: '→ 独立测试地址，手机电脑随时实测。',
  },
  {
    no: '04',
    short: '交付巡检',
    title: '上线巡检',
    desc: '交地址文档，故障先告警。',
    phase: 'DAY 13–14+',
    span: '13 / 15',
    summary: '→ 30 天保修 + 源码入库 + 可开专票。',
  },
]
const activeStepIdx = ref(0)
const activeStep = computed(() => processSteps[activeStepIdx.value] || processSteps[0])

// ---------- 联系方式复制 ----------
const DEFAULT_NOTE = '邮件或微信都行，工作日 24 小时内回信。'
const note = ref(DEFAULT_NOTE)
const copiedKey = ref('')
let noteTimer = 0
let copiedTimer = 0

async function copy(text, key = '') {
  let ok = false
  try {
    await navigator.clipboard.writeText(text)
    ok = true
  } catch (e) {
    // 剪贴板权限被拒（http、无用户手势、隐私模式）：退回 execCommand
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.top = '-999px'
    document.body.appendChild(ta)
    ta.select()
    try { ok = document.execCommand('copy') } catch (err) { ok = false }
    document.body.removeChild(ta)
  }
  note.value = ok ? '已复制到剪贴板。' : `复制失败，长按「${text}」手动复制。`
  if (ok && key) {
    copiedKey.value = key
    clearTimeout(copiedTimer)
    copiedTimer = window.setTimeout(() => { copiedKey.value = '' }, 2200)
  }
  clearTimeout(noteTimer)
  noteTimer = window.setTimeout(() => { note.value = DEFAULT_NOTE }, 2800)
}

// ---------- 页码点与整屏翻页 ----------
const sectionNav = [
  { id: 'top', label: '首屏' },
  { id: 'services', label: '业务' },
  { id: 'case', label: '案例' },
  { id: 'delivery', label: '交付' },
  { id: 'process', label: '流程' },
  { id: 'about', label: '关于' },
  { id: 'contact', label: '联系' },
  { id: 'foot', label: '页脚' },
]
const active = ref(0)
const hinted = ref(false)

let sections = []
let footerEl = null
let pagingOn = false
let pagingMq = null
let reducedMq = null
let lockTimer = 0
let acc = 0
let locked = false
const WHEEL_MIN = 26
let activeIo = null
let footerIo = null
let enterIo = null
const exitTimers = new Map()
const countRaf = new Map()
let countEls = []

const reducedNow = () => reducedMotion()

function collectSections() {
  const root = homeRef.value
  if (!root) return
  sections = Array.from(root.querySelectorAll('[data-pattern]'))
  footerEl = root.closest('.co-page')?.querySelector('.co-foot') || null
}

function targets() {
  return footerEl ? [...sections, footerEl] : sections.slice()
}

function goTo(i) {
  const list = targets()
  if (!list.length) return
  i = Math.max(0, Math.min(list.length - 1, i))
  locked = true
  clearTimeout(lockTimer)
  lockTimer = window.setTimeout(() => { locked = false; acc = 0 }, 700)
  const el = list[i]
  const top = el.getBoundingClientRect().top + window.scrollY
  window.scrollTo({ top, behavior: reducedNow() ? 'auto' : 'smooth' })
  // 页脚是第 8 个目标：翻到它时页码点也要跟过去，不能还亮着「联系」
  active.value = i
}

function goToId(id) {
  const el = document.getElementById(id)
  if (!el) return
  const top = el.getBoundingClientRect().top + window.scrollY
  window.scrollTo({ top, behavior: reducedNow() ? 'auto' : 'smooth' })
}

function idxNow() {
  const list = targets()
  if (!list.length) return 0
  const max = document.documentElement.scrollHeight - window.innerHeight
  if (max > 0 && window.scrollY >= max - 2) return list.length - 1
  let best = 0
  let bd = Infinity
  for (let k = 0; k < list.length; k++) {
    const d = Math.abs(list[k].getBoundingClientRect().top)
    if (d < bd) { bd = d; best = k }
  }
  return best
}

function syncPaging() {
  const on = !!pagingMq?.matches && !reducedNow() && sections.length > 0
  pagingOn = on
  document.documentElement.classList.toggle('is-wb-home', on)
  if (!on) { acc = 0; locked = false }
}

function onWheel(e) {
  if (!pagingOn) return
  if (e.ctrlKey || e.metaKey) return
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
  const list = targets()
  const idx = idxNow()
  const el = list[idx]
  // 这一屏内容比视口还高：先在屏内滚，到底/到顶再翻页
  if (el) {
    const over = el.scrollHeight - el.clientHeight
    if (over > 4) {
      const top = el.getBoundingClientRect().top
      const atTop = top >= -2
      const atBottom = top <= -(over - 2)
      if (!(e.deltaY > 0 ? atBottom : atTop)) return
    }
  }
  e.preventDefault()
  if (locked) return
  acc += e.deltaY
  if (Math.abs(acc) < WHEEL_MIN) return
  const dir = acc > 0 ? 1 : -1
  acc = 0
  const next = Math.max(0, Math.min(idx + dir, list.length - 1))
  if (next === idx) return
  goTo(next)
}

function onKey(e) {
  if (!pagingOn) return
  if (e.metaKey || e.ctrlKey || e.altKey) return
  const t = e.target
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
  const list = targets()
  let next = null
  if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) next = idxNow() + 1
  else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) next = idxNow() - 1
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = list.length - 1
  if (next === null) return
  if (e.key === ' ' && t?.closest?.('a,button,summary')) return
  e.preventDefault()
  goTo(next)
}

function observeActive() {
  if (!('IntersectionObserver' in window)) return
  activeIo = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return
      const i = sections.indexOf(en.target)
      if (i >= 0) active.value = i
    })
  }, { rootMargin: '-50% 0px -50% 0px' })
  sections.forEach((s) => activeIo.observe(s))

  // 页脚是第 8 个目标，没有 data-screen 也不会进 sections；单独观察它，
  // 滚到页脚整屏时把第 8 个点点亮（往回滚时 section 观察器会把点收回「联系」）。
  if (footerEl) {
    footerIo = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) active.value = sections.length
      })
    }, { rootMargin: '-50% 0px -50% 0px' })
    footerIo.observe(footerEl)
  }
}

// ---------- 入场：标题逐字、块按序落位 ----------
const WORD = /[A-Za-z0-9@%/+.\-–—]/

function splitChars(el) {
  let idx = 0
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment()
        let buf = ''
        const flush = () => {
          if (!buf) return
          const sp = document.createElement('span')
          sp.className = 'wb-ch'
          sp.textContent = buf
          sp.style.setProperty('--i', String(idx++))
          frag.appendChild(sp)
          buf = ''
        }
        for (const ch of n.textContent) {
          if (ch === ' ' || ch === '\n' || ch === '\t') {
            flush()
            frag.appendChild(document.createTextNode(ch))
          } else if (WORD.test(ch)) {
            buf += ch
          } else {
            flush()
            buf = ch
            flush()
          }
        }
        flush()
        n.replaceWith(frag)
      } else if (n.nodeType === 1 && n.tagName !== 'BR') {
        walk(n)
      }
    })
  }
  walk(el)
}

function setDelays(root) {
  const groups = [
    ['.wb-org', 0, 0],
    ['.wb-lead', 300, 0],
    ['.wb-about-text', 300, 0],
    ['.wb-actions', 420, 0],
    ['.wb-facts', 470, 0],
    ['.wb-telemetry', 540, 0],
    ['.wb-note', 550, 0],
    ['.wb-services li', 280, 58],
    ['.wb-deliver li', 280, 96],
    ['.wb-steps li', 280, 96],
    ['.wb-ab-facts li', 400, 80],
    ['.wb-stats > div', 700, 96],
    ['.wb-case', 300, 0],
    ['.wb-case-btn', 280, 72],
    ['.wb-schematic', 360, 0],
    ['.wb-more', 560, 0],
  ]
  sections.forEach((sec) => {
    groups.forEach(([sel, base, step]) => {
      sec.querySelectorAll(sel).forEach((el, i) => {
        el.style.setProperty('--d', base + i * step + 'ms')
      })
    })
  })
}

function setupEntrance() {
  const root = homeRef.value
  if (!root || reducedNow() || !('IntersectionObserver' in window)) return
  try {
    root.querySelectorAll('.wb-split').forEach(splitChars)
    setDelays(root)
    root.classList.add('wb-mo')
    // 首屏先放出来：不依赖观察器的第一次回调，也避免「挂载后闪一帧空白」
    void root.offsetHeight
    requestAnimationFrame(() => {
      const vh = window.innerHeight
      sections.forEach((s) => {
        const r = s.getBoundingClientRect()
        if (r.top < vh * 0.9 && r.bottom > 0) s.classList.add('is-in')
      })
    })
    // 无 JS / 观察器漏事件时的兜底：只要一个 is-in 都没有，就把隐藏态摘掉
    window.setTimeout(() => {
      if (root && !root.querySelector('.is-in')) root.classList.remove('wb-mo')
    }, 1400)
    enterIo = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          clearTimeout(exitTimers.get(en.target))
          exitTimers.delete(en.target)
          en.target.classList.add('is-in')
          if (en.target.id === 'case') runCounters()
        } else {
          clearTimeout(exitTimers.get(en.target))
          exitTimers.set(en.target, window.setTimeout(() => {
            en.target.classList.remove('is-in')
            exitTimers.delete(en.target)
          }, 260))
        }
      })
    }, { rootMargin: '-30% 0px -30% 0px' })
    sections.forEach((s) => enterIo.observe(s))
  } catch (e) {
    root.classList.remove('wb-mo')
    enterIo?.disconnect()
    enterIo = null
  }
}

function runCounters() {
  if (reducedNow()) return
  countEls.forEach((el) => {
    const prev = countRaf.get(el)
    if (prev) cancelAnimationFrame(prev)
    const to = Number(el.dataset.count) || 0
    const suffix = el.dataset.suffix || ''
    const t0 = performance.now()
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / 850)
      const e = 1 - Math.pow(1 - p, 3)
      el.textContent = Math.round(to * e) + suffix
      if (p < 1) countRaf.set(el, requestAnimationFrame(tick))
      else { el.textContent = to + suffix; countRaf.delete(el) }
    }
    countRaf.set(el, requestAnimationFrame(tick))
  })
}

function onHintScroll() {
  if (!hinted.value && window.scrollY > 40) hinted.value = true
}

onMounted(() => {
  collectSections()
  countEls = Array.from(homeRef.value?.querySelectorAll('[data-count]') || [])
  setupEntrance()
  pagingMq = window.matchMedia('(min-width: 940px) and (min-height: 700px)')
  reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')
  pagingMq.addEventListener?.('change', syncPaging)
  reducedMq.addEventListener?.('change', syncPaging)
  syncPaging()
  observeActive()
  window.addEventListener('wheel', onWheel, { passive: false })
  window.addEventListener('keydown', onKey)
  window.addEventListener('scroll', onHintScroll, { passive: true })
  onHintScroll()
})

onUnmounted(() => {
  document.documentElement.classList.remove('is-wb-home')
  window.removeEventListener('wheel', onWheel)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('scroll', onHintScroll)
  pagingMq?.removeEventListener?.('change', syncPaging)
  reducedMq?.removeEventListener?.('change', syncPaging)
  clearTimeout(lockTimer)
  clearTimeout(noteTimer)
  clearTimeout(copiedTimer)
  activeIo?.disconnect()
  footerIo?.disconnect()
  enterIo?.disconnect()
  exitTimers.forEach((t) => clearTimeout(t))
  exitTimers.clear()
  countRaf.forEach((r) => cancelAnimationFrame(r))
  countRaf.clear()
})
</script>
