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
              <p class="wb-lead">把 AI 接进已经在跑的业务——知识库检索、模型接入、本地推理、自动化。</p>
              <p class="wb-lead">从需求做到上线后的巡检，交付一个能打开的地址。</p>
              <div class="wb-actions">
                <router-link class="wb-btn" to="/contact">发需求单</router-link>
                <a class="wb-btn wb-btn-ghost" href="#services" @click.prevent="goToId('services')">看业务</a>
              </div>
              <ul class="wb-facts">
                <li>{{ projectCount }} 个项目</li>
                <li>{{ runDays }} 天连续运行</li>
                <li>{{ onlineData }} 条在线数据</li>
              </ul>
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
              <h2 class="wb-split">三条业务线，<br>价格写在页面上</h2>
              <p class="wb-sec-lead">不做暗线价：做什么、多久、多少钱都写在下面；定制按范围报价。</p>
              <ol class="wb-services">
                <li v-for="(s, i) in services" :key="s.title">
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
          </div>
        </section>

        <!-- ============ 03 · 案例 ============ -->
        <section id="case" class="wb-sec wb-sec-case" data-pattern="dots">
          <div class="wb-wrap wb-sec-grid">
            <div class="wb-body">
              <p class="wb-org">案例</p>
              <h2 class="wb-split">做过的，<br>写清做法和结果</h2>
              <p class="wb-sec-lead">写清做了什么、怎么做的；更多项目在案例库里。</p>
              <article class="wb-case">
                <div class="wb-case-head">
                  <span class="wb-case-no">01</span>
                  <h3>静蓝科技官网</h3>
                  <span class="wb-case-tag">客户官网 · 厦门</span>
                </div>
                <p>一屏一页的活页官网：滚轮一翻一屏，每屏重新入场；单文件、零外部依赖，手机端同一套版。</p>
              </article>
              <router-link class="wb-more" to="/work">全部案例 →</router-link>
              <div class="wb-stats">
                <div><b :data-count="projectCount">{{ projectCount }}</b><span>在跑的项目</span></div>
                <div><b :data-count="runDays" data-suffix=" 天">{{ runDays }} 天</b><span>未重启</span></div>
                <div><b :data-count="onlineDataNum" :data-suffix="onlineDataSuffix">{{ onlineData }}</b><span>在线数据条数</span></div>
              </div>
            </div>
          </div>
        </section>

        <!-- ============ 04 · 交付 ============ -->
        <section id="delivery" class="wb-sec" data-pattern="dots">
          <!-- 兼容旧锚点：页脚「定制交付」、业务页的 #scope 都指到这一节 -->
          <span id="scope" aria-hidden="true" class="wb-anchor"></span>
          <div class="wb-wrap wb-sec-grid">
            <div class="wb-body">
              <h2 class="wb-split">交付的不是演示，<br>是一个能用的东西</h2>
              <ul class="wb-deliver">
                <li><h3>一个能打开的地址</h3><p>域名或内网都行，上线当天给你，不用自己部署。</p></li>
                <li><h3>后台与权限</h3><p>谁能看什么在后台配，改规则不用改代码。</p></li>
                <li><h3>运行巡检</h3><p>服务挂了先收到告警，每月一份运行记录。</p></li>
                <li><h3>文档与交接</h3><p>代码放在你自己的仓库，文档跟着一起给。</p></li>
              </ul>
            </div>
          </div>
        </section>

        <!-- ============ 05 · 流程 ============ -->
        <section id="process" class="wb-sec" data-pattern="steps">
          <div class="wb-wrap wb-sec-grid">
            <div class="wb-body">
              <h2 class="wb-split">四步，两周内看到第一版</h2>
              <ol class="wb-steps">
                <li><span class="wb-step-n">01</span><h3>需求单</h3><p>一段话说明要解决的问题、现在的做法、期望的时间。</p></li>
                <li><span class="wb-step-n">02</span><h3>方案与报价</h3><p>两天内回一页纸：做什么、不做什么、多少钱、多久。</p></li>
                <li><span class="wb-step-n">03</span><h3>开发与试用</h3><p>每周一次进展，两周内给你能点的第一版。</p></li>
                <li><span class="wb-step-n">04</span><h3>上线与巡检</h3><p>交付地址和文档，之后按月巡检，出问题先收到告警。</p></li>
              </ol>
            </div>
          </div>
        </section>

        <!-- ============ 06 · 关于 ============ -->
        <section id="about" class="wb-sec" data-pattern="rings">
          <div class="wb-wrap wb-sec-grid">
            <div class="wb-body">
              <h2 class="wb-split">一个人，一间公司，<br>一套自建推理</h2>
              <p class="wb-about-text">木白（厦门）智能软件科技有限公司是一家一人公司：需求、开发、上线后的巡检都是同一个人做，不转手、不外包。模型跑在自己的机器上，客户数据不出网。</p>
              <ul class="wb-ab-facts">
                <li>可开增值税专用发票</li>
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
              <h2 class="wb-split">把要做的事<br>写在需求单里</h2>
              <p class="wb-lead">一段话就够：要解决的问题、现在的做法、期望的时间。工作日 24&nbsp;小时内回信，方案和报价一起给。</p>
              <div class="wb-actions">
                <router-link class="wb-btn" to="/contact">发需求单</router-link>
                <router-link class="wb-btn wb-btn-ghost" to="/business">看业务</router-link>
              </div>
              <dl class="wb-ways">
                <div>
                  <dt>邮箱</dt>
                  <dd>
                    <a href="mailto:1903784785@qq.com">1903784785@qq.com</a>
                    <button class="wb-copy" type="button" aria-label="复制邮箱 1903784785@qq.com" @click="copy('1903784785@qq.com')">复制</button>
                  </dd>
                </div>
                <div>
                  <dt>微信</dt>
                  <dd>
                    <span>Woodwhite-0827</span>
                    <button class="wb-copy" type="button" aria-label="复制微信号 Woodwhite-0827" @click="copy('Woodwhite-0827')">复制</button>
                  </dd>
                </div>
              </dl>
              <p class="wb-note" aria-live="polite">{{ note }}</p>
            </div>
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
          ></a>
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

const services = computed(() => [
  {
    title: '定制开发',
    desc: 'SaaS、内部系统、知识库检索、模型接入、本地推理——按你的流程做，接进已经在跑的业务。',
    amount: `¥${customDev.value.from}`,
    notes: ['按范围报价', customDev.value.typical].filter(Boolean),
  },
  {
    title: '初创版官网',
    desc: '给刚注册的公司做产品展示站，版式从我们几套里选，固定价、固定工期。',
    amount: `¥${tierSingle.value.from}`,
    notes: [
      `${tierSingle.value.name} · ${tierSingle.value.lead}`,
      `完整 ¥${tierFull.value.from} · ${tierFull.value.lead}`,
      `在校 ¥${tierSingle.value.student} / ¥${tierFull.value.student}`,
    ],
  },
  {
    title: '运维与托管',
    desc: '上线后按月巡检、改内容、加页面；服务挂了先收到告警。',
    amount: `¥${carePlan.price} / 年`,
    notes: [
      `在校 ¥${carePlan.studentPrice} · ${careIncludes.value}`,
      `加页 ¥${addPage.value.price}`,
      carePlan.over,
    ],
  },
])

// ---------- 联系方式复制 ----------
const DEFAULT_NOTE = '邮件或微信都行，工作日 24 小时内回信。'
const note = ref(DEFAULT_NOTE)
let noteTimer = 0

async function copy(text) {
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
    ['.wb-note', 550, 0],
    ['.wb-services li', 280, 58],
    ['.wb-deliver li', 280, 96],
    ['.wb-steps li', 280, 96],
    ['.wb-ab-facts li', 400, 80],
    ['.wb-stats > div', 700, 96],
    ['.wb-case', 300, 0],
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
  activeIo?.disconnect()
  footerIo?.disconnect()
  enterIo?.disconnect()
  exitTimers.forEach((t) => clearTimeout(t))
  exitTimers.clear()
  countRaf.forEach((r) => cancelAnimationFrame(r))
  countRaf.clear()
})
</script>
