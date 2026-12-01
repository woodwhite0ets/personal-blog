// 博客首页两屏活页：先量后开（is-measuring → is-deck）。
// 与旧首页同一套手感：滚轮累计 ≥26 翻一屏、翻页后锁 700ms 吃惯性、
// 键盘 PageUp/PageDown/↑/↓/空格/Home/End、右侧页码点、原生 scroll-snap。
// 宽 <840 / 高 <620 / 减动效 / ?motion=off / 打印时保持普通长页。
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { reducedMotion } from '../utils/motion.js'

const WHEEL_MIN = 26
const LOCK_MS = 700
const SCREEN_SEL = '.px-screen'

export function useHomeDeck(rootRef, { loading, error } = {}) {
  const route = useRoute()
  const deckOn = ref(false)
  const activeScreen = ref(0)

  let mounted = false
  let syncRaf = 0
  let scrollRaf = 0
  let relayoutGuard = false
  let wheelAcc = 0
  let wheelLocked = false
  let lockTimer = 0

  const screensEls = () => (rootRef.value ? Array.from(rootRef.value.querySelectorAll(SCREEN_SEL)) : [])

  function mediaAllowsDeck() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return false
    if (reducedMotion()) return false
    if (window.matchMedia('print').matches) return false
    // 规格 §5：deck 只在「≥840 宽 且 ≥620 高」启用。840×620 实测两屏自然高度
    // 分别 620/620 与 620/619（scrollHeight-clientHeight = 0），装得下，所以不启用例外回退。
    return window.matchMedia('(min-width: 840px) and (min-height: 620px)').matches
  }

  function fontsReady() {
    if (typeof document === 'undefined' || !document.fonts?.ready) return Promise.resolve()
    return Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 800)),
    ])
  }

  // 临时套上与吸附完全相同的几何（100svh）量一遍；浏览器两帧之间不绘制，用户看不到。
  function measureFits() {
    const root = rootRef.value
    if (!root) return false
    const els = screensEls()
    if (els.length !== 2) return false
    const alreadyDeck = root.classList.contains('is-deck')
    if (!alreadyDeck) root.classList.add('is-measuring')
    let fits = true
    try {
      void els[0].offsetHeight
      for (const el of els) {
        if (el.scrollHeight - el.clientHeight > 1) { fits = false; break }
      }
    } finally {
      if (!alreadyDeck) root.classList.remove('is-measuring')
    }
    return fits
  }

  // 星场按文档坐标画；从长页切成 100svh 后让它重算一次，翻页时星点不跳色。
  function relayoutStarfield() {
    relayoutGuard = true
    window.dispatchEvent(new Event('resize'))
    relayoutGuard = false
  }

  function setDeck(on) {
    const root = rootRef.value
    if (!root) return
    const wasOn = root.classList.contains('is-deck')
    if (on === wasOn && deckOn.value === on) {
      document.documentElement.classList.toggle('bk-deck-on', on)
      return
    }
    const y = window.scrollY
    root.classList.toggle('is-deck', on)
    deckOn.value = on
    document.documentElement.classList.toggle('bk-deck-on', on)
    wheelAcc = 0
    if (!on) wheelLocked = false
    if (on) window.addEventListener('wheel', onWheel, { passive: false })
    else window.removeEventListener('wheel', onWheel)

    if (on) {
      relayoutStarfield()
      updateActive()
      return
    }
    // 降级回长页时保留阅读位置
    if (wasOn) {
      void document.documentElement.offsetHeight
      const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
      window.scrollTo({ top: Math.min(y, max), behavior: 'auto' })
      relayoutStarfield()
    }
    activeScreen.value = 0
  }

  function syncDeck() {
    if (!mounted || !rootRef.value) return
    if (!mediaAllowsDeck() || error?.value) { setDeck(false); return }
    if (deckOn.value) { setDeck(measureFits()); return }
    if (loading?.value) return
    if (measureFits()) setDeck(true)
  }

  async function settleDeck() {
    await nextTick()
    await fontsReady()
    if (!mounted) return
    syncDeck()
    await nextTick()
    if (mounted) alignHash()
  }

  function scheduleSync() {
    if (syncRaf) return
    syncRaf = requestAnimationFrame(() => {
      syncRaf = 0
      syncDeck()
    })
  }

  function idxNow() {
    const els = screensEls()
    if (!els.length) return 0
    const max = document.documentElement.scrollHeight - window.innerHeight
    if (max > 0 && window.scrollY >= max - 2) return els.length - 1
    let best = 0
    let bd = Infinity
    for (let i = 0; i < els.length; i++) {
      const d = Math.abs(els[i].getBoundingClientRect().top)
      if (d < bd) { bd = d; best = i }
    }
    return best
  }

  function updateActive() {
    activeScreen.value = idxNow()
  }

  function onScroll() {
    if (scrollRaf) return
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0
      // 长页回退（390 / 减动效）时页码点也要跟着走，别只在高亮吸附时更新
      updateActive()
    })
  }

  function goScreen(i) {
    const els = screensEls()
    const el = els[i]
    if (!el) return
    const idx = idxNow()
    if (idx === i && deckOn.value) return
    wheelLocked = true
    clearTimeout(lockTimer)
    lockTimer = window.setTimeout(() => { wheelLocked = false; wheelAcc = 0 }, LOCK_MS)
    const top = el.getBoundingClientRect().top + window.scrollY
    window.scrollTo({
      top: Math.max(0, Math.round(top)),
      behavior: reducedMotion() ? 'auto' : 'smooth',
    })
    activeScreen.value = i
  }

  function onWheel(e) {
    if (!deckOn.value) return
    if (e.ctrlKey || e.metaKey) return
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    const els = screensEls()
    const idx = idxNow()
    const el = els[idx]
    // 这一屏比视口高：先在屏内滚，到底/到顶再翻页
    if (el) {
      const over = el.scrollHeight - el.clientHeight
      if (over > 4) {
        const top = el.getBoundingClientRect().top
        const atTop = top >= -2
        const atBottom = top <= -(over - 2)
        if (!(e.deltaY > 0 ? atBottom : atTop)) return
      }
    }
    if ((e.deltaY > 0 && idx >= els.length - 1) || (e.deltaY < 0 && idx <= 0)) {
      wheelAcc = 0
      return
    }
    e.preventDefault()
    if (wheelLocked) return
    wheelAcc += e.deltaY
    if (Math.abs(wheelAcc) < WHEEL_MIN) return
    const dir = wheelAcc > 0 ? 1 : -1
    wheelAcc = 0
    const next = Math.max(0, Math.min(idx + dir, els.length - 1))
    if (next === idx) return
    goScreen(next)
  }

  function isField(target) {
    return !!(target instanceof Element && (
      target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]')
      || target.isContentEditable
    ))
  }

  function onKeydown(e) {
    if (!deckOn.value) return
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
    const target = e.target instanceof Element ? e.target : null
    if (isField(target)) return
    const k = e.key
    const idx = idxNow()
    let next = null
    if (k === 'PageDown' || k === 'ArrowDown' || (k === ' ' && !e.shiftKey)) next = idx + 1
    else if (k === 'PageUp' || k === 'ArrowUp' || (k === ' ' && e.shiftKey)) next = idx - 1
    else if (k === 'Home') next = 0
    else if (k === 'End') next = 1
    if (next === null) return
    if (k === ' ' && target?.closest('button, a, [role="button"], summary')) return
    e.preventDefault()
    const n = Math.max(0, Math.min(1, next))
    if (n !== idx) goScreen(n)
  }

  function hashTarget() {
    if (!route.hash) return null
    try { return document.querySelector(route.hash) } catch { return null }
  }

  function alignHash() {
    if (!deckOn.value) return
    const hit = hashTarget()
    if (!hit) return
    const el = hit.closest(SCREEN_SEL) || hit
    const top = el.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: 'auto' })
    updateActive()
  }

  function onHashChange() {
    if (deckOn.value) alignHash()
  }

  function onResize() {
    if (relayoutGuard) return
    scheduleSync()
  }

  function onBeforePrint() { setDeck(false) }
  function onAfterPrint() { scheduleSync() }

  let reducedMq = null

  onMounted(() => {
    mounted = true
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('keydown', onKeydown)
    window.addEventListener('hashchange', onHashChange)
    window.addEventListener('beforeprint', onBeforePrint)
    window.addEventListener('afterprint', onAfterPrint)
    try {
      reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')
      reducedMq.addEventListener?.('change', scheduleSync)
    } catch { /* 老浏览器没有 matchMedia */ }
    document.fonts?.ready?.then(() => { if (mounted) scheduleSync() })
  })

  onUnmounted(() => {
    mounted = false
    if (syncRaf) cancelAnimationFrame(syncRaf)
    if (scrollRaf) cancelAnimationFrame(scrollRaf)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onResize)
    window.removeEventListener('keydown', onKeydown)
    window.removeEventListener('wheel', onWheel)
    window.removeEventListener('hashchange', onHashChange)
    window.removeEventListener('beforeprint', onBeforePrint)
    window.removeEventListener('afterprint', onAfterPrint)
    reducedMq?.removeEventListener?.('change', scheduleSync)
    clearTimeout(lockTimer)
    document.documentElement.classList.remove('bk-deck-on')
    rootRef.value?.classList.remove('is-deck', 'is-measuring')
  })

  watch(() => route.hash, async () => {
    if (!deckOn.value) return
    await nextTick()
    requestAnimationFrame(alignHash)
  })

  return { deckOn, activeScreen, goScreen, settleDeck, scheduleSync }
}
