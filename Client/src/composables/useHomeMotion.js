// 首页动效三案（?mv=1|2|3 → html[data-mv]，默认 3）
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
//   填充起步，且起跑偏移 ≤210ms（mv2 最大 160ms）；mv1/2 的 h1 是整块
//   clip 揭示（ease-out 前段快速露出），mv3 的 h1 改为逐字打字（见下）；
//   另加 3.2s 死手开关，到点仍未落终态的一律 finish()。
//
// mv=3 的 h1 逐字打字只演一次（sessionStorage 标记 ww-mv3-hero-typed）：
//   本会话打过一遍后，再回到首页（含 deck 翻回封面屏）直接落终态——
//   整段文本、无 clip、无光标、一条动画不建。目录/数据/其它屏的入场不受影响。
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { reducedMotion } from '../utils/motion.js'

const MV_DEFAULT = 3
const EASE_OUT = 'cubic-bezier(.22,.61,.36,1)'
// clip 揭示用前段更快的曲线：h1 在 300ms 内已经露出大半（“300ms 内可读”）
const EASE_CLIP = 'cubic-bezier(.16,.84,.24,1)'
// 屏间过渡的时长（deck 翻页一次的时间感）
const FLIP_MS = 480
// 死手开关：入场开跑 3.2s 后还挂着的动画一律 finish（落终态，不跳变）
// （mv3 的 h1 是逐字打字：16 字符 × 110ms ≈ 1.8s，窗口跟着放宽）
const SAFETY_MS = 3200

// ------------------------------------------------------------
// 三档参数表（设计稿逐条对照）
//   dur   单条动画时长    off  屏级编排的起跑偏移    stg  stagger
//   rise  位移起点(px)    h1/title clip 揭示时长    head 目录屏小标
//   flip  ahead 新屏提前 / retract 旧屏标题收回 / parallax 视差位移上限
//   caret / countUp / dots / typing：叙事件（0 = 本档不做）
//   typing 同时是 mv3 的 h1 打字节奏（每字符 ms）与目录编号逐位的步长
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
    kicker: { dur: 320, off: 0, stg: 26, rise: 6 },
    h1: { dur: 700, off: 110 },
    lead: { dur: 340, off: 210, stg: 80, rise: 8 },
    disc: { dur: 680, off: 160 },
    head: { dur: 320, off: 0, rise: 6 },
    title: { dur: 700, off: 50 },
    row: { dur: 400, stg: 60, rise: 12 },
    flip: { ahead: 160, retract: 340, parallax: 24 },
    countUp: 1100, dots: 85, typing: 110,
  },
}

/** 读 ?mv=1|2|3（越界/非数字/不带参数一律回默认 3） */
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
  // mv=3 · h1 逐字打字 + 编辑器光标
  // 精准口径：只用 Range 逐字符取 getBoundingClientRect，一处都不估算。
  //   1) 逐字 rect.top 分组成「视觉行」（行数不写死），行内字符原样搬进
  //      <span class="mv-line">，不增删字符 → h1.textContent 与改前逐字相同；
  //   2) 每行一条 clip-path: inset(0 X% 0 0)，X = 该字符实测右缘到行盒右缘的
  //      剩余空白 / 行盒宽；step-end 让字符一个个“跳”出来，不做整行擦除；
  //   3) 光标跟「已出现字符」的 rect.right 走，高度取该行 rect.height（scaleY）；
  //      打字期间常亮，整段打完停 300ms 再淡出。
  // 行是按当前宽度量的，所以 resize 时还原成整段（可见终态），下次出场重新量。
  // ----------------------------------------------------------
  const CARET_HOLD_MS = 300
  const CARET_FADE_MS = 200
  const FONT_WAIT_MS = 800 // 等字体就绪的上限；超了就量不准，干脆不打字
  const CARET_BASE_H = 24 // motion.css 里 .px-caret 的静态高度，scaleY 归一到行高
  const CLIP_HIDDEN = 'inset(0 100% 0 0)'
  const CLIP_SHOWN = 'inset(0 0 0 0)'

  // 「打字只演一次」：会话内标记（同一标签页）。博士口径「打字打一次就够了，
  // 切页回来不用重新打」——只管 h1 逐字打字 + 光标这一段，目录/数据/其它屏的
  // 入场照常每次演。隐私模式 / 被策略禁用的 sessionStorage 会抛错，一律当
  // 「没标记」（照常演一次），绝不因为存不了标记就让 h1 不出现。
  const TYPED_KEY = 'ww-mv3-hero-typed'
  let typeTimer = 0

  function heroTyped() {
    try { return sessionStorage.getItem(TYPED_KEY) === '1' } catch { return false }
  }

  function markHeroTyped() {
    try { sessionStorage.setItem(TYPED_KEY, '1') } catch { /* 存不了就当没标记 */ }
  }

  let titlePlain = '' // h1 原始文本（拆行前读一次）
  let titleCache = null // { h1, box, lines, flat, pos, start }
  let titleRO = null

  // h1 的原始文本：只在第一次拆行前读；拆行后 textContent 仍与它逐字相同
  function titleText(h1) {
    if (!titlePlain) {
      let s = ''
      h1.childNodes.forEach((n) => { if (n.nodeType === 3) s += n.data })
      titlePlain = s
    }
    return titlePlain
  }

  // Range 逐字符量一个文本节点，几何一律相对 box（这里是 h1 盒）
  function charBoxes(node, box) {
    const out = []
    for (let i = 0; i < node.length; i++) {
      const r = document.createRange()
      r.setStart(node, i)
      r.setEnd(node, i + 1)
      const b = r.getBoundingClientRect()
      out.push({
        left: b.left - box.left,
        right: b.right - box.left,
        top: b.top - box.top,
        h: b.height,
      })
    }
    return out
  }

  // 把 h1 按视觉行拆成 .mv-line，并量出每个字符的实测几何（结果缓存到 resize）
  function splitTitle(h1) {
    if (titleCache && titleCache.h1 === h1) return titleCache
    const text = titleText(h1)
    if (!text.trim()) return null
    const caret = h1.querySelector('.px-caret')
    // 先还原成整段，量的是浏览器真实的折行（text-wrap: balance 也一样）
    h1.textContent = text
    const node = h1.firstChild
    if (!node || node.nodeType !== 3) return null
    const hb = h1.getBoundingClientRect()
    const boxes = charBoxes(node, hb)
    // 视觉行分组：以 rect.top 为准。折行处的空格 0 宽、rect 仍落在上一行，
    // 所以它会跟着上一行走（字符顺序不变，textContent 一字不差）。
    const groups = []
    boxes.forEach((b, i) => {
      const last = groups[groups.length - 1]
      if (!last || (b.h > 0 && Math.abs(b.top - last.top) >= 1)) {
        groups.push({ top: b.top, text: text[i] })
      } else {
        last.text += text[i]
      }
    })
    if (!groups.length) return null
    const frag = document.createDocumentFragment()
    const spans = groups.map((g) => {
      const s = document.createElement('span')
      s.className = 'mv-line'
      s.textContent = g.text
      frag.appendChild(s)
      return s
    })
    h1.textContent = ''
    h1.appendChild(frag)
    if (caret) h1.appendChild(caret) // 光标留在 h1 末尾（absolute，不进文案流）
    // 拆行后 h1 的 max-content 只剩「最长那一行」（原本的折行信息在盒子宽度上），
    // 拿拆前实测宽度钉回去：h1 盒子几何一分不动，行盒宽也才是关键帧百分比的基准
    h1.style.width = `${hb.width}px`
    // 拆完再量一遍：关键帧数值一律来自「现在 DOM 里真实的这一行」
    const lines = spans.map((s) => {
      const box = s.getBoundingClientRect()
      return { el: s, w: box.width, left: box.left - hb.left, chars: charBoxes(s.firstChild, hb) }
    })
    const flat = []
    lines.forEach((line, li) => line.chars.forEach((c) => flat.push({ ...c, li })))
    if (!flat.length) return null
    const pos = flat.map((c, j) => {
      const next = flat[j + 1]
      // 换行那一刻光标先跳到下一行行首（像真编辑器），否则停在已出现字符右缘
      return next && next.li !== c.li
        ? { x: next.left, y: next.top, h: next.h }
        : { x: c.right, y: c.top, h: c.h }
    })
    titleCache = {
      h1,
      box: h1.getBoundingClientRect(), // 拆行后的盒子（= 拆前），ResizeObserver 拿它比对
      lines,
      flat,
      pos,
      start: { x: flat[0].left, y: flat[0].top, h: flat[0].h },
    }
    return titleCache
  }

  // 字体未就绪前先按住整块（只在这几毫秒里），量完立刻换成逐行打字。
  // 量出来的 delay 按已经过的时间回收，打字仍在原定的那一刻起跑。
  // 字体迟迟不来（>FONT_WAIT_MS）就不赌了：还原成整段可见，不做可能量错的行拆分。
  function typeTitle(h1, delay) {
    clear(h1)
    watchTitle(h1)
    const hold = anim(h1, [{ clipPath: CLIP_HIDDEN }, { clipPath: CLIP_HIDDEN }], { duration: 1, fill: 'forwards' })
    const deadline = performance.now() + delay
    let settled = false
    const go = () => {
      if (settled) return
      settled = true
      if (!enabled) { hold?.cancel(); return }
      const state = splitTitle(h1)
      clear(h1) // 收掉“按住”那条（含 anims 记账）
      if (!state) return // 量不出来 → 落终态：整段直接可见
      paintTyping(state, Math.max(0, deadline - performance.now()))
    }
    if (document.fonts && document.fonts.status !== 'loaded') {
      document.fonts.ready.then(go, go)
      window.setTimeout(() => {
        if (settled) return
        settled = true
        clear(h1) // 字体还没好：落终态（整段可见），下次出场再量再打
      }, FONT_WAIT_MS)
    } else {
      go()
    }
  }

  function paintTyping(state, delay) {
    const typing = plan.typing
    if (!typing) return
    clearTimeout(typeTimer)
    // 1) 逐行 clip：每行从「一个字都没出现」推到 inset(0 0 0 0)，行间不重叠
    let at = delay
    state.lines.forEach((line) => {
      const n = line.chars.length
      const keys = [{ offset: 0, clipPath: CLIP_HIDDEN, easing: 'step-end' }]
      // 第 i 个字符（0 起）在 (i+1)/n 处跳出；末字符由 offset 1 的终帧一起给出
      for (let i = 0; i < n - 1; i++) {
        const rest = Math.max(0, line.w - (line.chars[i].right - line.left))
        keys.push({
          offset: (i + 1) / n,
          clipPath: `inset(0 ${((rest / line.w) * 100).toFixed(3)}% 0 0)`,
          easing: 'step-end',
        })
      }
      keys.push({ offset: 1, clipPath: CLIP_SHOWN })
      clear(line.el)
      // fill backwards：第 2 行在第 1 行打字期间必须一直是「没出现」的样子
      anim(line.el, keys, { duration: n * typing, delay: at, easing: 'linear', fill: 'backwards' })
      at += n * typing
    })
    // 2) 光标：跟已出现字符的 rect.right 走，scaleY 对齐该行 rect.height
    const el = q('.px-caret')
    if (!el) return
    const total = state.flat.length * typing
    const dur = total + CARET_HOLD_MS + CARET_FADE_MS
    const tf = (p) => `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) scaleY(${(p.h / CARET_BASE_H).toFixed(4)})`
    const keys = [{ offset: 0, opacity: 1, transform: tf(state.start), easing: 'step-end' }]
    state.pos.forEach((p, j) => {
      keys.push({ offset: ((j + 1) * typing) / dur, opacity: 1, transform: tf(p), easing: 'step-end' })
    })
    const last = state.pos[state.pos.length - 1]
    keys.push({ offset: (total + CARET_HOLD_MS) / dur, opacity: 1, transform: tf(last), easing: EASE_OUT })
    keys.push({ offset: 1, opacity: 0, transform: tf(last) })
    clear(el)
    anim(el, keys, { duration: dur, delay, easing: 'linear', fill: 'none' })
    // 打字比其他入场长：安全网按这条自己的窗口重算，不能把打到一半的 h1 提前 finish
    armSafety(delay + dur + 200)
    // 3) 整段打完 → 落标记：本会话再回到首页直接落终态，不再重打一遍
    typeTimer = window.setTimeout(markHeroTyped, delay + total + 60)
  }

  // 行是按旧宽度量的：盒子真的变了才还原成整段（可见终态），下次出场重新量。
  // 不用 window resize：首帧的 resize 事件会误伤刚拆好的行。
  function watchTitle(h1) {
    if (!window.ResizeObserver || titleRO || !h1) return
    titleRO = new ResizeObserver(resetTitleIfResized)
    titleRO.observe(h1)
  }

  function resetTitleIfResized() {
    const cache = titleCache
    if (!cache) return
    const r = cache.h1.getBoundingClientRect()
    if (Math.abs(r.width - cache.box.width) < 1 && Math.abs(r.height - cache.box.height) < 1) return
    restoreTitle(cache.h1)
    titleCache = null
  }

  // 还原成整段纯文本（可见终态）+ 收掉光标动画（CSS 默认 opacity 0）
  function restoreTitle(h1) {
    if (!h1) return
    const caret = h1.querySelector('.px-caret')
    h1.getAnimations().forEach((a) => { a.cancel(); anims.delete(a) })
    // titlePlain 为空 = 这次进来还没拆过行，h1 本来就是整段纯文本，不用动
    if (titlePlain) {
      h1.textContent = titlePlain
      h1.style.removeProperty('width')
      if (caret) h1.appendChild(caret)
    }
    clear(caret)
  }

  // 本会话已打过字 → 落终态：整段文本、无 clip、无光标，一条动画都不建
  function settleTitle(h1) {
    clearTimeout(typeTimer)
    clear(h1)
    restoreTitle(h1)
    titleCache = null // 上一次拆行的几何作废（盒子可能已变）
  }

  // ----------------------------------------------------------
  // 封面屏入场：brand → kicker 逐字 → h1 clip → lead → ruler → 像素盘
  // ----------------------------------------------------------
  function enterCover(ahead = 0) {
    const off = (k) => Math.max(0, plan[k].off - ahead)
    const brand = q('.px-cover-brand')
    const kicker = q('.px-cover-kicker')
    const h1 = q('.px-cover-title')
    const lead = q('.px-cover-lead')
    const ruler = q('.px-cover-ruler')
    const field = q('.px-field')

    if (brand) {
      clear(brand)
      anim(brand, [
        { opacity: 0, transform: `translateY(${plan.kicker.rise}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: plan.kicker.dur, delay: off('kicker') })
    }

    chars(kicker).forEach((s, i) => {
      clear(s)
      anim(s, [
        { opacity: 0, transform: `translateY(${plan.kicker.rise}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: plan.kicker.dur, delay: off('kicker') + i * plan.kicker.stg })
    })

    if (h1) {
      if (plan.typing) {
        // mv3：逐字打字（含光标）；h1.dur 在本档不参与（整块揭示已被逐字取代）
        // 本会话已经打过一次 → 直接落终态（完整文本、无 clip、无光标），一条动画不建
        if (heroTyped()) settleTitle(h1)
        else typeTitle(h1, off('h1'))
      } else {
        clear(h1)
        anim(h1, [
          { clipPath: CLIP_HIDDEN },
          { clipPath: CLIP_SHOWN },
        ], { duration: plan.h1.dur, delay: off('h1'), easing: EASE_CLIP })
      }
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

    if (ruler) {
      clear(ruler)
      anim(ruler, [
        { opacity: 0, transform: `translateY(${plan.lead.rise}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: plan.lead.dur, delay: off('lead') + 120 })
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
  // 目录屏入场：小标 → 标题 clip → 行 stagger（mv3 再加编号逐位与计数上涨）→ 脉搏底栏
  // ----------------------------------------------------------
  function enterIndex(ahead = 0) {
    const off = (k) => Math.max(0, plan[k].off - ahead)
    const head = q('.px-index-head .bk-kicker')
    const title = q('.px-index-title')
    const rows = qa('.px-row')
    const foot = q('.px-index-foot')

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

    if (foot) {
      clear(foot)
      anim(foot, [
        { opacity: 0, transform: `translateY(${plan.head.rise}px)` },
        { opacity: 1, transform: 'translateY(0)' },
      ], { duration: plan.row.dur, delay: base + rows.length * plan.row.stg })
    }

    if (loading?.value === false && !counted) {
      requestAnimationFrame(() => runCountUp())
    }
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
  function armSafety(ms = SAFETY_MS) {
    clearTimeout(safetyTimer)
    safetyTimer = window.setTimeout(finishAll, ms)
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

  // 计数到位后再跳：如果用户已在目录屏才立刻起跑；否则等翻到目录屏时在 enterIndex 里跑，
  // 避免计数动画在封面屏背后悄悄跑完。
  watch(loading, (v) => {
    if (v !== false || !indexEntered) return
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
    clearTimeout(typeTimer)
    titleRO?.disconnect()
    titleRO = null
    if (countRaf) cancelAnimationFrame(countRaf)
    mq?.removeEventListener?.('change', onCalmChange)
    q('.px-field')?.style.removeProperty('transform-origin')
  })

  return { level, enabled: () => enabled, indexEntered: () => indexEntered }
}
