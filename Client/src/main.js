import { createApp } from 'vue'
import '@fontsource-variable/geist'
// 响应式系统唯一真源：宽度 / 间距 / 字号 token + 5 档断点声明。
// 必须排在其余样式之前：它定义的是变量与尺度，后面的文件消费它们。
import './styles/tokens.css'
// 2026-11 企业站改版：全站无衬线。西文只留 Geist，中文交给系统字体（PingFang / 微软雅黑 /
// Noto Sans CJK），不再为标题下载 CJK 衬线（原本一次要 300KB+ 才显示得出）。
import './style.css'
import './styles/brand.css'
// 深色只属于公司首页 /：这套 token 常驻（首帧就要用），但只挂在
// html[data-theme="dark"] 下，其余路由不受影响。
import './styles/company-dark.css'
// 博客阅读页的深色档案系统：只挂在 html.blog-dark 下（见 utils/theme.js）
import './styles/blog.css'
// 像素组件底：直角/2px 阶梯角、发丝边、无阴影，只作用于 html.blog-dark
import './styles/pixel.css'
import App from './App.vue'
import router from './router/index.js'
import { applyRouteTheme } from './utils/theme.js'
import { applyMotionMode, reducedMotion } from './utils/motion.js'
import { initEnhance } from './utils/enhance.js'
import { ensureHighlighter } from './utils/highlighter.js'

// 滚动位置策略：
//  - 刷新 / 新开页 / 站内跳转 → 回顶部
//  - 前进后退 → 回到该条历史记录上次的位置（vue-router 记，router.afterEach 落位）
if (typeof history !== 'undefined' && 'scrollRestoration' in history) {
  // 关掉浏览器的原生恢复，避免"刷新后停在半页/页尾"
  history.scrollRestoration = 'manual'
}
const reduced = () => reducedMotion()

// ===== 滚动揭示指令 v-reveal =====
const reveal = {
  mounted(el, binding) {
    if (!window.IntersectionObserver || reduced()) return
    const dir = binding.value || 'up'
    el.classList.add('reveal')
    if (['left', 'right', 'none'].includes(dir)) el.setAttribute('data-reveal-dir', dir)
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          el.classList.add('reveal-in')
          io.unobserve(el)
        }
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' })
    io.observe(el)
    el._revealIO = io
  },
  unmounted(el) { if (el._revealIO) el._revealIO.disconnect() },
}

// ===== 数字滚动指令 v-count =====
const easeOut = (t) => 1 - Math.pow(1 - t, 3)
const count = {
  mounted(el, binding) {
    const suffix = el.dataset.suffix || ''
    const dur = binding.modifiers.slow ? 1600 : (binding.modifiers.fast ? 500 : 900)
    el._countTarget = Number(binding.value) || 0
    el.textContent = (el.dataset.from || 0) + suffix
    el._countRun = () => {
      const target = el._countTarget
      if (reduced()) { el.textContent = target + suffix; return }
      const from = Number(el.dataset.from) || 0
      let start = null
      const step = (ts) => {
        if (start === null) start = ts
        const p = Math.min(1, (ts - start) / dur)
        el.textContent = Math.round(from + (target - from) * easeOut(p)) + suffix
        if (p < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) { el._countRun(); io.unobserve(el) }
      }
    }, { threshold: 0.2 })
    io.observe(el)
    el._countIO = io
  },
  updated(el, binding) {
    const target = Number(binding.value) || 0
    if (target !== el._countTarget) {
      el._countTarget = target
      if (el._countRun) el._countRun()
      else el.textContent = target + (el.dataset.suffix || '')
    }
  },
  unmounted(el) { if (el._countIO) el._countIO.disconnect() },
}

// ===== 全局按钮涟漪（委托） =====
const RIPPLE_SEL = 'button, .btn-write, .btn-login, .post-link, .tag, .post-tag, .theme-btn'
function attachRipple() {
  document.addEventListener('click', (e) => {
    const host = e.target.closest(RIPPLE_SEL)
    if (!host || host.querySelector('.ripple-ink')) return
    const rect = host.getBoundingClientRect()
    const d = Math.max(rect.width, rect.height) * 2.2
    const span = document.createElement('span')
    span.className = 'ripple-ink'
    span.style.width = span.style.height = d + 'px'
    span.style.left = (e.clientX - rect.left - d / 2) + 'px'
    span.style.top = (e.clientY - rect.top - d / 2) + 'px'
    host.appendChild(span)
    setTimeout(() => span.remove(), 700)
  })
}

// ===== 代码块“复制”按钮（事件委托，符合 CSP 无内联脚本） =====
function fallbackCopy(text, done) {
  const ta = document.createElement('textarea')
  ta.value = text
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.select()
  try { document.execCommand('copy'); done() } catch (_e) { /* 忽略 */ }
  ta.remove()
}
function attachCodeCopy() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.code-copy')
    if (!btn) return
    const code = btn.closest('.code-block')?.querySelector('pre code')
    if (!code) return
    const text = code.textContent || ''
    const done = () => {
      btn.textContent = 'Copied'
      btn.classList.add('copied')
      setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('copied') }, 1500)
    }
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done))
    else fallbackCopy(text, done)
  })
}

const app = createApp(App)
app.directive('reveal', reveal)
app.directive('count', count)
app.use(router)
if (typeof window !== 'undefined') {
  // 首屏已由 /theme-init.js 打好 data-theme；这里补一次，保证模块加载晚于解析时也一致。
  applyRouteTheme(window.location.pathname)
  applyMotionMode()
  attachRipple()
  attachCodeCopy()
}

// 只有可能出代码的页面才预热 Shiki：公司页/榜单/工具库直接挂载，不等 15 个语言包。
// 竞态由 utils/markdown.js 的 highlighterReady 兜住（晚到就重算一次，代码块升级成高亮）。
const NEEDS_HIGHLIGHT = /^\/(post|notes|editor)(\/|$)/
const warmHighlighter = (path) => { if (NEEDS_HIGHLIGHT.test(path)) ensureHighlighter() }

app.mount('#app')
if (typeof window !== 'undefined') initEnhance()
warmHighlighter(window.location.pathname)
router.afterEach((to) => warmHighlighter(to.path))
