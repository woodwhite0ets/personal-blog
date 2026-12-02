// 首页动效三案（?mv=1|2|3 → html[data-mv]，默认 2）
// ------------------------------------------------------------
// 一条时间线，三档只调参数：时长 / 起跑偏移（屏级编排）/ stagger /
// 屏间过渡三件套（ahead / retract / parallax）/ 叙事件开关（caret /
// countUp / dots / typing）。不复制三份时间线，也不引任何动画库。
//
// 只读 Web Animations API；所有关键帧只碰 transform / opacity / clip-path，
// 不写 width/height/top/left 这类会触发布局的属性。
//
// 降级（prefers-reduced-motion: reduce 或 ?motion=off）：
//   enabled=false → 一条动画都不建、不切字、不改 canvas，元素直接停在
//   CSS 默认终态；终态与动效结束帧同构（结束帧都落在 opacity:1 /
//   translateY(0) / clip inset(0) 上，见 styles/motion.css）。
//
// 文字不长挂 opacity:0：每个入场动画都从「第 0 帧即隐藏」的 backwards
//   填充起步，且起跑偏移 ≤200ms（mv2 最大 160ms），h1 的 clip 揭示用
//   ease-out 前段快速露出；另加 1.6s 死手开关，到点仍未落终态的一律 finish()。
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { reducedMotion } from '../utils/motion.js'

const MV_DEFAULT = 2
const EASE_OUT = 'cubic-bezier(.22,.61,.36,1)'
// clip 揭示用前段更快的曲线：h1 在 300ms 内已经露出大半（“300ms 内可读”）
const EASE_CLIP = 'cubic-bezier(.16,.84,.24,1)'
// 屏间过渡的时长（deck 翻页一次的时间感）
const FLIP_MS = 480
// 死手开关：入场开跑 1.6s 后还挂着的动画一律 finish（落终态，不跳变）
const SAFETY_MS = 1600

// ------------------------------------------------------------
// 三档参数表（设计稿逐条对照）
//   dur   单条动画时长    off  屏级编排的起跑偏移    stg  stagger
//   rise  位移起点(px)    h1/title clip 揭示时长    head 目录屏小标
//   flip  ahead 新屏提前 / retract 旧屏标题收回 / parallax 视差位移上限
//   caret / countUp / dots / typing：叙事件（0 = 本档不做）
// ------------------------------------------------------------
const PLAN = {
  1: {
    kicker: { dur: 240, off: 0, stg: 18, rise: 6 },
    h1: { dur: 420, off: 0 },
    lead: { dur: 260, off: 0, stg: 60, rise: 8 },
    disc: { dur: 500, off: 0 },
    head: { dur: 240, off: 0, rise: 6 },
    title: { dur: 420, off: 0 },
    row: { dur: 300, stg: 40, rise: 12 },
    flip: { ahead: 0, retract: 0, parallax: 0 },
    caret: 0, countUp: 0, dots: 0, typing: 0,
  },
  2: {
    kicker: { dur: 240, off: 0, stg: 18, rise: 6 },
    h1: { dur: 520, off: 80 },
    lead: { dur: 260, off: 160, stg: 60, rise: 8 },
    disc: { dur: 500, off: 120 },
    head: { dur: 240, off: 0, rise: 6 },
    title: { dur: 520, off: 40 },
    row: { dur: 300, stg: 40, rise: 12 },
    flip: { ahead: 120, retract: 240, parallax: 24 },
    caret: 0, countUp: 0, dots: 0, typing: 0,
  },
  3: {
    kicker: { dur: 240, off: 0, stg: 18, rise: 6 },
    h1: { dur: 520, off: 80 },
    lead: { dur: 260, off: 160, stg: 60, rise: 8 },
    disc: { dur: 500, off: 120 },
    head: { dur: 240, off: 0, rise: 6 },
    title: { dur: 520, off: 40 },
    row: { dur: 300, stg: 40, rise: 12 },
    flip: { ahead: 120, retract: 240, parallax: 24 },
    caret: 600, countUp: 800, dots: 60, typing: 120,
  },
}

/** 读 ?mv=1|2|3（越界/非数字一律回默认 2） */
export function mvLevel() {
  try {
    const raw = new URLSearchParams(window.location.search).get('mv')
    const v = Math.floor(Number(raw))
    if (v >= 1 && v <= 3 && Number.isFinite(v)) return v
  } catch { /* 无 window（构建期）/ 老浏览器 */ }
  return MV_DEFAULT
}

/** 把档位挂到 <html data-mv="1|2|3">：CSS 靠它开关光标、点阵这类叙事件 */
export function applyMvLevel() {
  const lv = mvLevel()
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-mv', String(lv))
  }
  return lv
}

export function useHomeMotion(rootRef, { deckOn, activeScreen, loading } = {}) {
  const level = applyMvLevel()
  const plan = PLAN[level]

  let enabled = false
  let io = null
  let safetyTimer = 0
  let countRaf = 0
  let countTimer = 0
  let counted = false
  let indexEntered = false
  let mq = null
  const anims = new Set()

  const calm = () => reducedMotion()
  const q = (sel) => (rootRef.value ? rootRef.value.querySelector(sel) : null)
  const qa = (sel) => (rootRef.value ? Array.from(rootRef.value.querySelectorAll(sel)) : [])
  const screens = () => qa('.px-screen')

  // ----------------------------------------------------------
  // 动画簿记：所有动画进 anims，卸载/降级时一次性收干净
  // ----------------------------------------------------------
  function anim(el, frames, opts = {}) {
    if (!el || !enabled) return null
    // 默认 backwards：有 delay 的入场不会先闪一下「终态」再回跳
    const a = el.animate(frames, { easing: EASE_OUT, fill: 'backwards', duration: 240, ...opts })
    anims.add(a)
    const drop = () => { anims.delete(a) }
    a.finished.then(drop, drop)
    return a
  }

  // 同一个元素重播前先收掉自己上一轮（避免 clip 与 clip 叠着跑）
  function clear(el) {
    if (!el) return
    el.getAnimations().forEach((a) => { a.cancel(); anims.delete(a) })
  }

  function finishAll() {
    for (const a of Array.from(anims)) {
      try { a.finish() } catch { a.cancel() }
    }
    anims.clear()
  }

  // ----------------------------------------------------------
  // 逐字切分（kicker）：只在动效开启时切；inline-block 才能吃 transform。
  // 原文进 aria-label，逐字 span aria-hidden，读屏仍读整句。
  // ----------------------------------------------------------
  function chars(el) {
    if (!el) return []
    if (el.dataset.pxSplit === '1') return Array.from(el.querySelectorAll('.px-ch'))
    const text = el.textContent || ''
    if (!text.trim()) return []
    const frag = document.createDocumentFragment()
    for (const ch of text) {
      const s = document.createElement('span')
      s.className = 'px-ch'
      s.setAttribute('aria-hidden', 'true')
      s.textContent = ch === ' ' ? '\u00a0' : ch
      frag.appendChild(s)
    }
    el.dataset.pxSplit = '1'
    el.setAttribute('aria-label', text)
    el.textContent = ''
    el.appendChild(frag)
    return Array.from(el.querySelectorAll('.px-ch'))
  }

  // 像素盘的圆心（= canvas 上像素标的圆心）：缩放与光标平移都以它为参照
  function discOrigin() {
    const disc = q('.bk-disc')
    const field = q('.px-field')
    if (!disc || !field) return '50% 50%'
    const d = disc.getBoundingClientRect()
    const c = field.getBoundingClientRect()
    return `${(d.left + d.width / 2 - c.left).toFixed(1)}px ${(d.top + d.height / 2 - c.top).toFixed(1)}px`
  }

  // ----------------------------------------------------------
  // mv=3 · 编辑器光标：贴在 h1 末行行尾，左→右扫两次后收掉（终态 opacity 0）
  // 位置只用 Range 量一次（读），光标本身绝对定位 → 不动 h1 的行盒与折行。
  // ----------------------------------------------------------
  function caretAt(h1, delay, dur) {
    const el = q('.px-caret')
    if (!el || !h1 || !dur) return
    if (!document.fonts || document.fonts.status === 'loaded') { paintCaret(el, h1, delay, dur); return }
    // 字体未就绪时量到的是回退字体的行尾（光标会停在半路）：等 fonts.ready 再量，
    // delay 按已经过的时间回收，整体仍然落在「h1 揭完 → 600ms 扫两次」的窗口里。
    const deadline = performance.now() + delay
    document.fonts.ready.then(() => {
      if (!enabled) return
      paintCaret(el, h1, Math.max(0, deadline - performance.now()), dur)
    })
  }

  function paintCaret(el, h1, delay, dur) {
    const box = h1.getBoundingClientRect()
    if (!box.width) return
    let rect = null
    const node = h1.firstChild
    if (node && node.nodeType === 3 && node.length) {
      const range = document.createRange()
      range.setStart(node, node.length - 1)
      range.setEnd(node, node.length)
      rect = range.getBoundingClientRect()
    }
    const lineH = rect && rect.height ? rect.height : box.height
    const baseTop = rect ? rect.top : box.top
    // 行尾 x 夹在盒内，绝不让光标把首页撑出横向滚动
    const endX = Math.max(8, Math.min(box.width - 6, (rect ? rect.right : box.right) - box.left + 5))
    const y = Math.max(0, baseTop - box.top + (lineH - 24) / 2)
    clear(el)
    // 0→末行行尾、瞬回行首、再扫一次（2 次扫过，600ms）
    const keys = [[0, 0], [0.42, endX], [0.5, 0], [0.92, endX], [1, endX]]
    anim(el, keys.map(([offset, x]) => ({
      offset,
      opacity: 1,
      transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`,
    })), { duration: dur, delay, easing: 'linear', fill: 'none' })
  }

  // ----------------------------------------------------------
  // 封面屏入场：kicker 逐字 → h1 clip → lead → 像素盘（mv2/3 屏级编排偏移）
  // ----------------------------------------------------------
  function enterCover(ahead = 0) {
    const off = (k) => Math.max(0, plan[k].off - ahead)
    const kicker = q('.px-cover-kicker')
    const h1 = q('.px-cover-title')
    const lead = q('.px-cover-lead')
    const field = q('.px-field')

    chars(kicker).forEach((s, i) => {
      clear(s)
      anim(s, [
        { opacity: 0, transform: `translateY(${plan.kicker.rise}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: plan.kicker.dur, delay: off('kicker') + i * plan.kicker.stg })
    })

    if (h1) {
      clear(h1)
      anim(h1, [
        { clipPath: 'inset(0 100% 0 0)' },
        { clipPath: 'inset(0 0 0 0)' },
      ], { duration: plan.h1.dur, delay: off('h1'), easing: EASE_CLIP })
      caretAt(h1, off('h1') + plan.h1.dur, plan.caret)
    }

    if (lead) {
      clear(lead)
      // lead 在 390–2560 实测均为 1 行（行宽吃 --measure），所以「逐行 stagger
      // 60ms」退化成单条 260ms 位移；要真分工行需要 Range 分行克隆 DOM，
      // 收益为 0 且会改文案流，不做。
      anim(lead, [
        { opacity: 0, transform: `translateY(${plan.lead.rise}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: plan.lead.dur, delay: off('lead') })
    }

    if (field) {
      // 像素盘本体是 canvas 上的像素标（useStarField 画），动的是画布本身：
      // 以盘心为原点 scale .96→1 + opacity，等价于「像素盘落定」。
      clear(field)
      field.style.transformOrigin = discOrigin()
      anim(field, [
        { opacity: 0.35, transform: 'scale(.96)' },
        { opacity: 1, transform: 'scale(1)' },
      ], { duration: plan.disc.dur, delay: off('disc') })
    }
  }

  // ----------------------------------------------------------
  // 目录屏入场：小标 → 标题 clip → 行 stagger（mv3 再加编号逐位）
  // ----------------------------------------------------------
  function enterIndex(ahead = 0) {
    const off = (k) => Math.max(0, plan[k].off - ahead)
    const head = q('.px-index-head .bk-kicker')
    const title = q('.px-index-title')
    const rows = qa('.px-row')

    if (head) {
      clear(head)
      anim(head, [
        { opacity: 0, transform: `translateY(${plan.head.rise}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: plan.head.dur, delay: off('head') })
    }

    if (title) {
      clear(title)
      anim(title, [
        { clipPath: 'inset(0 100% 0 0)' },
        { clipPath: 'inset(0 0 0 0)' },
      ], { duration: plan.title.dur, delay: off('title'), easing: EASE_CLIP })
    }

    const base = Math.max(0, 40 - ahead)
    rows.forEach((row, i) => {
      const at = base + i * plan.row.stg
      clear(row)
      anim(row, [
        { opacity: 0, transform: `translateY(${plan.row.rise}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: plan.row.dur, delay: at })
      if (plan.typing) typingNo(row.querySelector('.px-row-no'), at)
    })
  }

  // mv=3 · 目录编号逐位出现：clip 从右往左收，steps(n) 让数字一位一位落
  function typingNo(el, delay) {
    if (!el) return
    const n = Math.max(1, (el.textContent || '').trim().length)
    clear(el)
    anim(el, [
      { clipPath: 'inset(0 100% 0 0)' },
      { clipPath: 'inset(0 0 0 0)' },
    ], { duration: n * plan.typing, delay, easing: `steps(${n}, end)` })
  }

  // ----------------------------------------------------------
  // mv=3 · 像素盘点阵：12 个点自下而上 stagger，终点常亮（CSS 默认 opacity 1）
  // ----------------------------------------------------------
  function lightDots() {
    if (!plan.dots) return
    const dots = qa('.px-disc-dots i')
    dots.forEach((d, i) => {
      clear(d)
      const order = dots.length - 1 - i
      anim(d, [{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: order * plan.dots })
    })
  }

  // ----------------------------------------------------------
  // mv=3 · 数据 count-up（≤800ms，末值精确，只改文本节点）
  // 先把格子按终值撑到定宽，数字跳动期间兄弟节点几何零变化。
  // ----------------------------------------------------------
  function runCountUp() {
    const dur = plan.countUp
    if (!dur || counted || !enabled) return
    counted = true
    const targets = []
    qa('.px-count, .px-count > span').forEach((el) => {
      if (el.querySelector('*')) return // 只动叶子（AI 行有嵌套 span）
      const text = (el.textContent || '').trim()
      const m = text.match(/^(\d+)([\s\S]*)$/)
      if (!m) return // 「—」/未就绪：不跳
      const target = Number(m[1])
      if (!target) return
      el.style.minWidth = `${Math.ceil(el.getBoundingClientRect().width)}px`
      targets.push({ el, target, unit: m[2] })
    })
    if (!targets.length) return
    const t0 = performance.now()
    const tick = (now) => {
      const p = Math.min(1, Math.max(0, (now - t0) / dur))
      const e = 1 - Math.pow(1 - p, 3)
      for (const t of targets) t.el.textContent = `${Math.round(t.target * e)}${t.unit}`
      if (p < 1) countRaf = requestAnimationFrame(tick)
      else for (const t of targets) t.el.textContent = `${t.target}${t.unit}` // 末值精确
    }
    countRaf = requestAnimationFrame(tick)
    // 后台标签页 rAF 被节流时兜底落定，绝不把数字停在 0
    countTimer = window.setTimeout(() => {
      for (const t of targets) t.el.textContent = `${t.target}${t.unit}`
    }, dur + 400)
  }

  // ----------------------------------------------------------
  // 屏间过渡（mv2/3 · 只跑 deck 翻页）：视差 + 旧屏标题收回 + 新屏提前起跑
  // ----------------------------------------------------------
  function parallax(dir) {
    const px = plan.flip.parallax
    if (!px) return
    // 位移上限 24px 并回 0：真实 0.9×/1.1× 需要整屏位移，会把 fixed canvas
    // 拉出视口。这里只做「星点层反向、标题层同向」的相对速度暗示，做完归零。
    const field = q('.px-field')
    if (field) {
      clear(field)
      field.style.transformOrigin = discOrigin()
      anim(field, [
        { offset: 0, transform: 'translateY(0) scale(1.02)' },
        { offset: 0.55, transform: `translateY(${(dir * px * 0.9).toFixed(1)}px) scale(1.02)` },
        { offset: 1, transform: 'translateY(0) scale(1.02)' },
      ], { duration: FLIP_MS, fill: 'none' })
    }
    const title = screens()[activeScreen?.value]?.querySelector('.px-cover-title, .px-index-title')
    if (title) {
      clear(title)
      anim(title, [
        { offset: 0, transform: 'translateY(0)' },
        { offset: 0.55, transform: `translateY(${(-dir * px * 0.1).toFixed(1)}px)` },
        { offset: 1, transform: 'translateY(0)' },
      ], { duration: FLIP_MS, fill: 'none' })
    }
  }

  function retract(oldTitle) {
    if (!plan.flip.retract || !oldTitle) return
    clear(oldTitle)
    anim(oldTitle, [
      { clipPath: 'inset(0 0 0 0)' },
      { clipPath: 'inset(0 0 0 100%)' },
    ], { duration: plan.flip.retract, easing: EASE_CLIP, fill: 'none' })
  }

  function enterScreen(i, ahead) {
    if (i === 0) enterCover(ahead)
    else enterIndex(ahead)
  }

  // ----------------------------------------------------------
  // 启停
  // ----------------------------------------------------------
  function start() {
    if (calm()) return
    enabled = true
    enterCover(0)
    lightDots()
    armSafety()
  }

  // 死手开关：每次入场重新起算，到点仍未落终态的一律 finish()（落终态，不跳变）
  function armSafety() {
    clearTimeout(safetyTimer)
    safetyTimer = window.setTimeout(finishAll, SAFETY_MS)
  }

  function observeIndex() {
    const el = q('#index')
    if (!el || !window.IntersectionObserver) return
    io = new IntersectionObserver((entries) => {
      if (indexEntered) return
      if (!entries.some((e) => e.isIntersecting)) return
      io?.disconnect()
      io = null
      indexEntered = true
      enterIndex(0)
    }, { threshold: 0.2 })
    io.observe(el)
  }

  onMounted(() => {
    if (calm()) return
    // 等一帧：首帧先按终态画出来，下一帧才建动画，避免「先闪终态再回跳」
    requestAnimationFrame(() => {
      if (calm()) return
      start()
      observeIndex()
    })
    try {
      mq = window.matchMedia('(prefers-reduced-motion: reduce)')
      mq.addEventListener?.('change', onCalmChange)
    } catch { /* 老浏览器没有 matchMedia */ }
  })

  function onCalmChange() {
    if (!calm()) return
    enabled = false
    finishAll()
    io?.disconnect()
    io = null
  }

  // deck 翻页：旧屏标题收回 → 视差一次 → 新屏提前 120ms 起跑
  // activeScreen 在平滑滚动中会来回抖（goScreen 先乐观置位，滚动回调再按几何
  // 重算），所以：收回/视差只在“真的离开那屏”那一刻做一次，新屏入场用 110ms
  // 去抖，等落定再起跑（否则同一屏会连着进两次、行动画被自己的重启打断）。
  let lastEntered = 0
  let flipAt = 0
  let flipTimer = 0
  watch(activeScreen, (n, o) => {
    if (!enabled || !deckOn?.value || n === o) return
    const now = performance.now()
    if (lastEntered === o && now - flipAt > 600) {
      flipAt = now
      retract(screens()[o]?.querySelector('.px-cover-title, .px-index-title'))
      parallax(Math.sign(n - o))
    }
    clearTimeout(flipTimer)
    flipTimer = window.setTimeout(() => {
      if (n === lastEntered) return
      lastEntered = n
      if (n === 1) {
        indexEntered = true
        io?.disconnect()
        io = null
      }
      enterScreen(n, plan.flip.ahead)
      armSafety()
    }, 110)
  })

  // 计数到位后再跳（loading 落定 → 下一帧开跑）
  watch(loading, (v) => {
    if (v !== false) return
    requestAnimationFrame(() => requestAnimationFrame(runCountUp))
  }, { immediate: true })

  onBeforeUnmount(() => {
    enabled = false
    finishAll()
    io?.disconnect()
    io = null
    clearTimeout(safetyTimer)
    clearTimeout(flipTimer)
    clearTimeout(countTimer)
    if (countRaf) cancelAnimationFrame(countRaf)
    mq?.removeEventListener?.('change', onCalmChange)
    q('.px-field')?.style.removeProperty('transform-origin')
  })

  return { level, enabled: () => enabled, indexEntered: () => indexEntered }
}
