<template>
  <div ref="pageRef" class="co-page" :class="{ 'is-scrolled': scrolled }">
    <div class="page-wash" aria-hidden="true"></div>
    <!-- 子页的星点底：与首页同一份 useStarField、同一套参数。
         首页自己渲染 .wb-field，这里只在公司深色子路由补这一层，
         避免两层 canvas 叠在一起；博客域由 isCompanyDarkPath 挡掉。 -->
    <canvas v-if="showField" ref="fieldRef" class="wb-field" aria-hidden="true"></canvas>
    <div class="co-rail" aria-hidden="true"><span class="co-rail-fill"></span></div>

    <SiteNav variant="company" />
    <!-- 2026-11-13 移除顶部跑马灯：与 HUD 行、状态面板徽标三处重复同一句话，
         且两端渐隐会把首尾字切掉。信息已在 HUD 行与状态面板里。 -->
    <slot />
    <CompanyFooter />
  </div>
</template>

<script setup>
// 公司站外壳：图纸底 + 顶栏 + 页脚。
// 样式只有一套（company.css）→ 只随公司路由加载，博客页面不再携带这一层。
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
// 顺序不能换：grid.css 只定栅格与尺度 token，company.css 消费它们。
// Vite 下 CSS 注入顺序按模块解析顺序，所以必须在同一文件里先 import grid.css。
import './grid.css'
import './company.css'
import SiteNav from '../common/SiteNav.vue'
import CompanyFooter from './CompanyFooter.vue'
import { isCompanyDarkPath, isCompanyHomePath } from '../../utils/theme.js'
import { useStarField } from '../../composables/useStarField.js'

const route = useRoute()

const pageRef = ref(null)
const fieldRef = ref(null)

// 首页的 .wb-field 由 CompanyHome 自己渲染；外壳只给其余公司深色路由补一层。
// 长页模式：不挂指针透镜与涟漪，只画同一份星点底纹。
const showField = computed(() => isCompanyDarkPath(route.path) && !isCompanyHomePath(route.path))
useStarField(pageRef, fieldRef, null, { interactive: false })

const scrolled = ref(false)
let raf = 0

function onScroll() {
  if (raf) return
  raf = requestAnimationFrame(() => {
    raf = 0
    scrolled.value = window.scrollY > 40
  })
}

let io = null

// 出场动画只挂在这些块上；删掉模板里的块时记得同步这一行，否则观察器在空跑
function revealInit() {
  // 首页是一屏一段的活页（CompanyDeck），出场由每屏的 is-live 统一管：
  // 两套观察器作用在同一批元素上会互相抢 opacity/transform。
  if (document.querySelector('.co-deck')) return
  const sel = '.co-svc, .co-std, .co-gauge-cell, .co-meter li, .co-card, .mkt-steps li, .co-faq-item, .co-proof li, .co-h2, .co-lib-card, .co-mast-item, .co-cta, .case-fig--lg'
  const items = Array.from(document.querySelectorAll(sel))
  if (!items.length) return

  // 先接管再隐藏：隐藏初始态的样式挂在 .co-anim 下，JS 没跑到就永远不会藏内容
  pageRef.value?.classList.add('co-anim')
  items.forEach((el) => el.classList.add('co-reveal'))

  if (typeof IntersectionObserver === 'undefined') {
    items.forEach((el) => el.classList.add('is-in'))
    return
  }
  // 兜底：首屏本就该看到的块直接放出来，不等观察器（观察器漏事件时也不会整段空白）。
  // 注意要先把隐藏态提交成一帧再改类名 —— 同一帧里加 .co-reveal 又加 .is-in，
  // 浏览器根本看不到起始状态，过渡会被整段跳过（表现为「闪一下」而不是动画）。
  const vh = window.innerHeight
  const inFold = items.filter((el) => {
    const r = el.getBoundingClientRect()
    return r.top < vh * 0.92 && r.bottom > 0
  })
  if (inFold.length) {
    void pageRef.value?.offsetHeight // 强制样式提交
    requestAnimationFrame(() => {
      inFold.forEach((el) => el.classList.add('is-in'))
    })
  }
  io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return
      e.target.classList.add('is-in')
      io.unobserve(e.target)
    })
  }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })
  items.forEach((el) => io.observe(el))
}

// 移动端浏览器工具栏颜色跟着站点底色走；博客页面各自还原。
// 公司路由现在全部是深色（见 utils/theme.js），工具栏也必须是深色，否则会闪一条浅边。
const THEME_COLOR_LIGHT = '#ebedee'
const THEME_COLOR_DARK = '#0d0f11'
let prevThemeColor = null
function setThemeColor() {
  const color = isCompanyDarkPath(route.path) ? THEME_COLOR_DARK : THEME_COLOR_LIGHT
  const el = document.head.querySelector('meta[name="theme-color"]')
  prevThemeColor = el ? el.getAttribute('content') : null
  if (!el) {
    const meta = document.createElement('meta')
    meta.setAttribute('name', 'theme-color')
    meta.setAttribute('content', color)
    document.head.appendChild(meta)
    return
  }
  el.setAttribute('content', color)
}
function restoreThemeColor() {
  const el = document.head.querySelector('meta[name="theme-color"]')
  if (!el) return
  if (prevThemeColor == null) el.remove()
  else el.setAttribute('content', prevThemeColor)
}

onMounted(() => {
  setThemeColor()
  // ?motion=on 可强制开启动效，用于系统级「减少动态效果」打开时的验证与演示
  // ?motion=off 是逃生开关：不加 .co-anim、不挂观察器，所有内容直接可见
  let motionOff = false
  try {
    const q = new URLSearchParams(window.location.search)
    if (q.get('motion') === 'off') {
      motionOff = true
      localStorage.setItem('co-motion', 'off')
    } else if (q.get('motion') === 'on') {
      localStorage.removeItem('co-motion')
    } else if (localStorage.getItem('co-motion') === 'off') {
      motionOff = true
    }
  } catch (e) { /* 隐私模式下 localStorage 不可用，忽略 */ }
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  onScroll()
  if (!motionOff) revealInit()
})
onUnmounted(() => {
  restoreThemeColor()
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  if (raf) cancelAnimationFrame(raf)
  if (io) io.disconnect()
})
</script>
