/* ============================================================
   公司首页的星点像素底（canvas）
   ------------------------------------------------------------
   从 cases/company-site/index.html 的静态稿移植：
   - 稀疏像素星点 + 1px 格缝，整站同一层底；
   - 首屏圆盘柔光与企业像素标（图形装饰，不承担信息）；
   - 进页时自上而下解析一次的扫描；
   - 指针像素透镜、点击涟漪（桌面、非触屏）。

   与静态稿的差异：
   - 删掉 ?bg= / ?cell= / ?font= / ?type= / ?mark= 调试开关；
   - 只有一种图案（统一星点底），不再按 data-pattern 换纹样；
   - prefers-reduced-motion: reduce 时只画一帧，不起 rAF、不留透镜。
   ============================================================ */
import { onMounted, onUnmounted } from 'vue'
import { reducedMotion } from '../utils/motion.js'

const LEVELS = 10
export const RAMP = ['#0d0f11', '#111518', '#171d21', '#1f262b', '#283137',
  '#344047', '#45535b', '#5c6d76', '#7c8f98', '#a9bcc3']
const COLORS = RAMP.map((h) => [
  parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16),
])
const css0 = 'rgb(' + COLORS[0].join(',') + ')'
const u32 = new Uint32Array(LEVELS)
COLORS.forEach((c, k) => { u32[k] = (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0] })

const LUT_N = 512
const LUT = new Float32Array(LUT_N)
for (let n = 0; n < LUT_N; n++) LUT[n] = Math.pow(n / (LUT_N - 1), 1.9) * (LEVELS - 1)

const BAYER = new Float32Array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5])
for (let n = 0; n < 16; n++) BAYER[n] = (BAYER[n] + 0.5) / 16

// 首屏圆盘的外圈亮度上限：圆心留暗核给标志
const TOP_X = LEVELS - 1 - 0.75
const BAND = 420

// 企业像素标（60×42），与静态稿同一份位图
const MARK_W = 60
const MARK_H = 42
export const PIXEL_MARK = [
  '111111111000000000000000011111111110000000000000000011111111',
  '011111111000000000000000023333333310000000000000000111111110',
  '001111111100000000000000133333333211000000000000001111111110',
  '001111111110000000000001333333332111100000000000001111111100',
  '000111111111000000000003333333331111100000000000011111111000',
  '000011111111000000000013333333321111110000000000111111111000',
  '000011111111100000000133333333211111111000000000111111110000',
  '000001111111100000000233333333211111111000000001111111100000',
  '000001111111110000001333333331011111111100000011111111100000',
  '000000111111110000003333333320011111111100000011111111000000',
  '000000011111111000013333333310001111111110000111111111000000',
  '000000011111111000133333333200001111111111000111111110000000',
  '000000001111111100233333333000000111111111001111111100000000',
  '000000001111111211333333331000000011111111101111111100000000',
  '000000000111111113333333333222310011111111111111111000000000',
  '000000000011111123333333333333300001111111111111111000000000',
  '000000000011111233333333333333100001111111111111110000000000',
  '000000000001111333333333333333000000111111111111100000000000',
  '000000000001112333333333333330000000121111111111100000000000',
  '000000000000113333333333333310003333332111111111000000000000',
  '000000000000123333333333333300001333333211111111000000000000',
  '000000000000033333333333333100000333333311111110000000000000',
  '000000000000233333333333331000000133333321111111000000000000',
  '000000000001333333333333330000000023333332111111100000000000',
  '000000000002333333333333310000000003333333111111100000000000',
  '000000000013333333333333300000000001333333211111110000000000',
  '000000000033333333333333100000000000333333311111111000000000',
  '000000000233333333333332000011111111333333321111121000000000',
  '000000000121122333333330000033333333333333332111111000000000',
  '000000000000000333333310000133333333333333332000000000000000',
  '000000000000001333333300001333333333333333333100000000000000',
  '000000000000003333333100002333333333333333333300000000000000',
  '000000000000023333332000013333333333333333333320000000000000',
  '000000000000133333330000033333333333333333333331000000000000',
  '000000000000333333310000011111111111111113333332000000000000',
  '000000000001333333300000000000000000000001333333100000000000',
  '000000000003333333100000000000000000000000233333300000000000',
  '000000000013333332000000000000000000000000133333310000000000',
  '000000000033333330000000000000000000000000023333331000000000',
  '000000000233333310000000000000000000000000013333332000000000',
  '000000001333333300000000000000000000000000001333333100000000',
  '000000003333333100000000000000000000000000000233333200000000',
]
const MARK_T_HERO = [0, 0.5, 0.68, 0.84]
const MARK_T_SEC = [0, 0.5, 0.6, 0.72]
const MARK_T_SEC_N = [0, 0.6, 0.7, 0.82]
export const PIXEL_MARK_SIZE = { w: MARK_W, h: MARK_H }

const PATS = { halo: 0, stripes: 1, dots: 2, steps: 3, rings: 4, hatch: 5, none: 6 }

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x)
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x) }
const HASH = (i, j) => {
  let h = ((i * 374761393 + j * 668265263) | 0) ^ ((i + j) * 1274126177)
  h = ((h ^ (h >>> 13)) * 1274126177) | 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

export function useStarField(rootRef, canvasRef, discRef, options = {}) {
  // 长滚动子页只要同一层底纹：不挂指针透镜、点击涟漪（首页才开）。
  const interactive = options.interactive !== false
  // 博客的星场只给页头：区段以下一律画地面色，不跟着视口继续铺。
  // 公司站默认 false（整页都有底纹，子页的合成区段覆盖全页）。
  const bounded = options.bounded === true
  // 像素标开关：公司站与首页用首屏大版，博客子页用页头小版。
  const emblem = options.emblem !== false
  // 博客子页的小号像素标：以 .bk-head-disc 为锚，STEP 3/4 画小一档；
  // 首页与公司站保持大号首屏版本（pat===0 且以圆盘直径决定大小）。
  const pageEmblem = options.emblemMode === 'page'
  // 首页大版像素标相对圆盘直径的比例（0 = 沿用旧的两档 STEP 取整）。
  // 传了比例后按圆盘尺寸等比取整到网格：1440（盘 560）→ 360px，
  // 1200（盘 480）→ 约 306px，940（盘 380）→ 约 245px，都是网格整数倍。
  const heroMarkRatio = Number(options.heroMarkRatio) > 0 ? Number(options.heroMarkRatio) : 0
  // 全局背景层：根节点取 document 内的容器，页头圆盘取当前页的 .bk-head-disc
  const getRoot = () => (typeof options.getRoot === 'function' ? options.getRoot() : rootRef?.value)
  const getDisc = () => (typeof options.getDisc === 'function' ? options.getDisc() : discRef?.value)
  let canvas, ctx, grid, gctx
  let W = 0, H = 0, cols = 0, rows = 0, dpr = 1, cell = 6, gap = 1
  let img, img32
  let SECT = []
  // 长页模式（pattern=none、无指针交互）的静态底：逐格算一次，之后每帧只重算闪烁的星点。
  // 非星点格子的值是常数，闪烁只影响约 1.5% 的格子，没必要每帧全量重算。
  let base32 = null
  let starCells = null
  let baseValid = false
  // 首次整幅画完后，长页只需重绘闪烁的星点格子（底与缝都不动）。
  let staticReady = false
  const starRects = Array.from({ length: LEVELS }, () => [])
  let narrow = false
  let pointerX = -1e4, pointerY = -1e4, pointerOn = false
  const ripples = []
  const LENS2 = 190 * 190
  const RW = 34
  let revealIdx = -1, revealT = -9
  let discX = 0, discY = 0, discR = 200, discSize = 0
  let rafId = 0, last = 0, t = 0
  let resizeTimer = 0
  // 页头锚点的实时跟踪：记录上次量到的元素，节点被路由替换时重新量。
  let discEl = null
  let anchorObserver = null
  let anchorRaf = 0
  let anchorSettleTimer = 0
  let scrollPending = false
  let enabled = false
  let mq

  // 动效开关统一由 utils/motion.js 判定：
  //   URL ?motion=on / ?motion=off 硬覆盖（含系统减动效） > prefers-reduced-motion > 默认动
  // 不读 localStorage.co-motion：那个键是外壳入场动效的持久化逃生开关，不应把背景星场永久冻住。
  const reduced = () => reducedMotion()

  function levelOf(v, bav) {
    let ix = (v * (LUT_N - 1)) | 0
    if (ix < 0) ix = 0; else if (ix > LUT_N - 1) ix = LUT_N - 1
    let x = LUT[ix]
    if (x > TOP_X) x = TOP_X
    let k = (x + bav) | 0
    if (k > LEVELS - 1) k = LEVELS - 1
    return k
  }

  function shade(v, bav) {
    return u32[levelOf(v, bav)]
  }

  function shadeFlat(v) {
    let ix = (v * (LUT_N - 1)) | 0
    if (ix < 0) ix = 0; else if (ix > LUT_N - 1) ix = LUT_N - 1
    const k = (LUT[ix] + 0.5) | 0
    return u32[k > LEVELS - 1 ? LEVELS - 1 : k]
  }

  function layout() {
    if (!canvas) return
    narrow = window.matchMedia('(max-width: 1080px)').matches
    cell = narrow ? 5 : 6
    gap = 1

    dpr = Math.min(window.devicePixelRatio || 1, 2)
    W = document.documentElement.clientWidth
    H = window.innerHeight
    canvas.style.width = W + 'px'
    canvas.style.height = H + 'px'
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    cols = Math.ceil(W / cell) + 1
    rows = Math.ceil(H / cell) + 1
    grid.width = cols
    grid.height = rows
    img = gctx.createImageData(cols, rows)
    img32 = new Uint32Array(img.data.buffer)
    baseValid = false
    starCells = null

    const sy = window.scrollY
    SECT = []
    const root = getRoot()
    root?.querySelectorAll('[data-pattern]').forEach((el) => {
      const r = el.getBoundingClientRect()
      const body = el.querySelector('.wb-body') || el
      const br = body.getBoundingClientRect()
      const wrap = el.querySelector('.wb-wrap') || el
      const wr = wrap.getBoundingClientRect()
      const pat = PATS[el.dataset.pattern] != null ? PATS[el.dataset.pattern] : 6
      SECT.push({
        top: r.top + sy,
        bot: r.bottom + sy,
        pat,
        bx0: br.left,
        bx1: br.right,
        by0: br.top + sy,
        by1: br.bottom + sy,
        wx1: wr.right,
      })
    })
    // 长页模式（/work /business /stack /contact /privacy 与 /work/:slug）：
    // 没有 [data-pattern] 时合成一个覆盖整页的 section，pattern=none。
    // 同一份绘制逻辑、同一套参数，只是没有企业像素标与首屏圆盘。
    if (!SECT.length && root) {
      const r = root.getBoundingClientRect()
      SECT.push({
        top: r.top + sy,
        bot: r.bottom + sy,
        pat: 6,
        bx0: r.left,
        bx1: r.right,
        by0: r.top + sy,
        by1: r.bottom + sy,
        wx1: r.right,
      })
    }

    const disc = getDisc()
    const d = disc ? disc.getBoundingClientRect() : null
    // 隐藏的锚点（display:none / 尺寸为 0）按缺失处理，否则会把标识画到左上角。
    if (disc && d && d.width > 0 && d.height > 0) {
      discEl = disc
      discX = d.left + d.width / 2
      discY = d.top + d.height / 2 + sy
      discSize = Math.min(d.width, d.height)
      discR = Math.max(40, discSize / 2)
    } else {
      discEl = disc || null
      // 没有页头圆盘（如工具详情）时不要在图左上角留一圈默认柔光
      discR = 0
      discSize = 0
    }

    draw(t)
    if (!rafId && !reduced()) start()
  }

  function discGlow(x, y) {
    if (discR <= 0) return 0
    const dx = (x - discX) / discR
    const dy = (y - discY) / discR
    const r2 = dx * dx + dy * dy
    if (r2 <= 1) { const k = 1 - r2; return 0.05 + 0.12 * k * k }
    if (r2 < 1.16) return 0.03 + (1.16 - r2) * 0.11
    return 0.03
  }

  function starsAt(i, j, x, y, s) {
    let v = 0.026
    const h = HASH(i, j)
    if (h > 0.985) {
      const k = (h - 0.985) / 0.015
      const tw = 0.5 + 0.5 * Math.sin(t * 1.4 + HASH(j, i) * 47)
      v = 0.26 + 0.52 * k * tw
    }
    if (s.pat === 0) {
      const g = discGlow(x, y)
      if (g > v) v = g
    }
    return v
  }

  let emM = 0
  let emT = 0

  // 博客子页的小像素标：锚在 .bk-head-disc 中心，STEP 拉大一档让整体更小
  // （桌面 3 → 120px，窄屏 4 → 75px）。没有锚时不画，避免漂到左上角。
  function pageMarkAt(s, x, y) {
    if (discR <= 0) return
    const STEP = narrow ? 4 : 3
    const ew = Math.ceil(MARK_W / STEP) * cell
    const eh = Math.ceil(MARK_H / STEP) * cell
    const ox = discX - ew * 0.5
    const oy = discY - eh * 0.5
    const fx = Math.min(x - ox, ox + ew - x)
    const fy = Math.min(y - oy, oy + eh - y)
    if (fx <= 0 || fy <= 0) return
    const lv = PIXEL_MARK[(((y - oy) / cell) | 0) * STEP]
      .charCodeAt((((x - ox) / cell) | 0) * STEP) - 48
    if (!lv) return
    emM = 1
    emT = (narrow ? MARK_T_SEC_N : MARK_T_SEC)[lv]
    const u = (x - ox) * 0.72 + (y - oy) * 0.72
    const ph = ((t * 210 + ((s && s.top) || 0) * 0.4) % 620) - 310
    const bd = u > ph ? u - ph : ph - u
    if (bd < 90) { const k = 1 - bd / 90; emT += 0.34 * k * k }
  }

  function emblemAt(pat, s, x, y) {
    emM = 0
    if (!emblem) return
    // 博客子页：pat===0（LogHeader 的 halo 页头）与 pat===6（文章页合成的长页
    // 区段）都走同一条小标路径，只要 .bk-head-disc 存在就能画出来。
    if (pageEmblem) { pageMarkAt(s, x, y); return }
    if (pat === 6) return
    const hero = pat === 0

    if (!hero) {
      const STEP = narrow ? 3 : 2
      const ew = Math.ceil(MARK_W / STEP) * cell
      const eh = Math.ceil(MARK_H / STEP) * cell
      const ox = (narrow ? s.bx1 : s.wx1) - ew
      const oy = s.top + (narrow ? 72 : 96)
      const fx = Math.min(x - ox, ox + ew - x)
      const fy = Math.min(y - oy, oy + eh - y)
      if (fx <= 0 || fy <= 0) return
      const lv = PIXEL_MARK[(((y - oy) / cell) | 0) * STEP]
        .charCodeAt((((x - ox) / cell) | 0) * STEP) - 48
      if (!lv) return
      emM = 1
      emT = (narrow ? MARK_T_SEC_N : MARK_T_SEC)[lv]
      const u = (x - ox) * 0.72 + (y - oy) * 0.72
      const ph = ((t * 210 + s.top * 0.4) % 620) - 310
      const bd = u > ph ? u - ph : ph - u
      if (bd < 90) { const k = 1 - bd / 90; emT += 0.34 * k * k }
      return
    }

    const hs = MARK_W * cell <= discR * 1.96 ? 1 : 2
    const markBoxed = heroMarkRatio > 0 && discSize > 0
    // 像素标按网格取整到圆盘尺寸：heroMarkRatio 模式算出 cols/rows，
    // 旧路径按 hs 降采样。两种都在每个格子重算一次，常量开销可以忽略。
    let cols, rows
    if (markBoxed) {
      // 按圆盘直径的比例取宽，再取整到网格：任意视口都能等比缩放，
      // 不会只剩「整个」和「一半」两档。
      cols = Math.max(1, Math.round((discSize * heroMarkRatio) / cell))
      rows = Math.max(1, Math.round((cols * MARK_H) / MARK_W))
    } else {
      cols = Math.ceil(MARK_W / hs)
      rows = Math.ceil(MARK_H / hs)
    }
    const ew = cols * cell
    const eh = rows * cell
    const ox = discX - ew * 0.5
    const oy = discY - eh * 0.5
    const fx = Math.min(x - ox, ox + ew - x)
    const fy = Math.min(y - oy, oy + eh - y)
    if (fx <= 0 || fy <= 0) return
    const gx = ((x - ox) / cell) | 0
    const gy = ((y - oy) / cell) | 0
    const col = markBoxed
      ? Math.min(MARK_W - 1, ((gx * MARK_W) / cols) | 0)
      : Math.min(MARK_W - 1, gx * hs)
    const row = markBoxed
      ? Math.min(MARK_H - 1, ((gy * MARK_H) / rows) | 0)
      : Math.min(MARK_H - 1, gy * hs)
    const lv = PIXEL_MARK[row].charCodeAt(col) - 48
    if (!lv) return
    emM = 1
    emT = MARK_T_HERO[lv]
    const u = (x - discX) * 0.72 + (y - discY) * 0.72
    const ph = ((t * 300) % 820) - 410
    const bd = u > ph ? u - ph : ph - u
    if (bd < 130) emT += 0.42 * (1 - bd / 130)
  }

  // 长页底的静态层：每个格子只算一次（星点格子先占位，每帧再覆盖成当前闪烁值）
  function buildBase() {
    const n = cols * rows
    if (!base32 || base32.length !== n) base32 = new Uint32Array(n)
    starCells = []
    const sy = window.scrollY
    const s = SECT[0]
    for (let j = 0; j < rows; j++) {
      const rowOff = (j & 3) * 4
      const row = j * cols
      for (let i = 0; i < cols; i++) {
        const bav = BAYER[rowOff + (i & 3)]
        base32[row + i] = shade(0.026, bav)
        // 静态底也要画像素标：reduce / ?motion=off 只画这一帧，不能只留给每帧循环。
        let em = false
        if (pageEmblem) {
          emblemAt(s ? s.pat : 6, s, i * cell + cell * 0.5, sy + j * cell + cell * 0.5)
          if (emM > 0) { base32[row + i] = shadeFlat(emT); em = true }
        }
        const h = HASH(i, j)
        if (!em && h > 0.985) {
          starCells.push({
            idx: row + i,
            x: i * cell + gap,
            y: j * cell + gap,
            k: (h - 0.985) / 0.015,
            ph: HASH(j, i) * 47,
            bav,
          })
        }
      }
    }
    baseValid = true
    staticReady = false
  }

  // 只重绘星点格子：画布是固定的，底与 1px 缝在第一次整幅画完后不再变。
  function paintStars() {
    for (let k = 0; k < LEVELS; k++) starRects[k].length = 0
    for (let n = 0; n < starCells.length; n++) {
      const st = starCells[n]
      const tw = 0.5 + 0.5 * Math.sin(t * 1.4 + st.ph)
      const lv = levelOf(0.26 + 0.52 * st.k * tw, st.bav)
      starRects[lv].push(st.x, st.y)
    }
    const size = cell - gap
    for (let k = 0; k < LEVELS; k++) {
      const rects = starRects[k]
      if (!rects.length) continue
      ctx.fillStyle = RAMP[k]
      for (let n = 0; n < rects.length; n += 2) ctx.fillRect(rects[n], rects[n + 1], size, size)
    }
  }

  function commit() {
    gctx.putImageData(img, 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(grid, 0, 0, cols * cell, rows * cell)

    if (gap) {
      ctx.beginPath()
      for (let i = 0; i < cols; i++) ctx.rect(i * cell, 0, gap, H)
      for (let j = 0; j < rows; j++) ctx.rect(0, j * cell, W, gap)
      ctx.fillStyle = css0
      ctx.fill()
    }
  }

  function draw(tt) {
    if (!SECT.length || !img32) return
    const sy = window.scrollY
    const pDocY = sy + pointerY
    for (let k = ripples.length - 1; k >= 0; k--) {
      if (tt - ripples[k].t > 2.2) ripples.splice(k, 1)
    }

    let si = 0
    while (si < SECT.length - 1 && SECT[si].bot <= sy) si++

    if (si !== revealIdx) { revealIdx = si; revealT = tt }
    const revAge = tt - revealT
    // 减动效 / ?motion=off 只画一帧，那一帧必须是入场完成后的终态：
    // 不进入扫描阶段，否则噪声会盖住标识且没有下一帧来收尾。
    const revOn = !reduced() && si === 0 && revAge < 0.85
    const frontY = sy + (revAge / 0.85) * (H + 260) - 130

    // 长页（单个 pattern=none 区段、无指针透镜/涟漪、入场扫描已结束）：
    // 非星点格子是常数，拷一次静态底再只重算闪烁的星点。
    // 博客子页的像素标有扫光入场，动效开着时不能走这条静态底；
    // 减动效 / ?motion=off 下才用静态底（buildBase 里已把标识烘进去）。
    const canBase = !interactive && SECT.length === 1 && SECT[0].pat === 6 &&
      !revOn && !pointerOn && ripples.length === 0 && !(pageEmblem && !reduced())
    if (canBase) {
      if (!baseValid) buildBase()
      if (!staticReady) {
        img32.set(base32)
        for (let k = 0; k < starCells.length; k++) {
          const st = starCells[k]
          const tw = 0.5 + 0.5 * Math.sin(t * 1.4 + st.ph)
          img32[st.idx] = shade(0.26 + 0.52 * st.k * tw, st.bav)
        }
        commit()
        staticReady = true
      } else {
        paintStars()
      }
      return
    }

    for (let j = 0; j < rows; j++) {
      const docY = sy + j * cell + cell * 0.5
      const dyL = docY - pDocY
      const lensRow = pointerOn && dyL < 190 && dyL > -190
      const dyL2 = dyL * dyL
      const dF = docY - frontY
      const rowEdge = revOn && dF > -110 && dF < 110 ? 0.34 * (1 - Math.abs(dF) / 110) : 0
      while (si < SECT.length - 1 && SECT[si].bot <= docY) si++
      const s = SECT[si]
      const base = j * cols
      const rowOff = (j & 3) * 4
      if (!s || (bounded && docY > s.bot)) {
        for (let i = 0; i < cols; i++) img32[base + i] = u32[0]
        continue
      }

      for (let i = 0; i < cols; i++) {
        const x = i * cell + cell * 0.5
        let v = starsAt(i, j, x, docY, s)
        emblemAt(s.pat, s, x, docY)
        const isEm = emM > 0
        if (isEm) v = emT

        if (revOn && docY > frontY) {
          const nz = ((i * 73 + j * 151 + ((tt * 40) | 0)) & 63)
          v = nz > 52 ? 0.22 : 0.045
        }

        let g = rowEdge
        if (lensRow) {
          const dxl = x - pointerX
          const d2 = dxl * dxl + dyL2
          if (d2 < LENS2) { const f = 1 - d2 / LENS2; g += 0.46 * f * f }
        }
        for (let k = 0; k < ripples.length; k++) {
          const rp = ripples[k]
          const rr = (tt - rp.t) * 620
          if (rr < 16) continue
          const dxr = x - rp.x, dyr = docY - rp.y
          const d2r = dxr * dxr + dyr * dyr
          const lo = rr - RW, hi = rr + RW
          if (d2r > lo * lo && d2r < hi * hi) {
            const d = Math.sqrt(d2r)
            g += 0.42 * (1 - Math.abs(d - rr) / RW)
          }
        }
        if (g > 0) { v += g; if (v > 1) v = 1 }

        img32[base + i] = isEm ? shadeFlat(v) : shade(v, BAYER[rowOff + (i & 3)])
      }
    }

    commit()
  }

  function frame(now) {
    rafId = 0
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    t += dt * 0.24
    draw(t)
    if (!document.hidden) rafId = requestAnimationFrame(frame)
  }

  function start() {
    if (rafId || !enabled || reduced()) return
    last = performance.now()
    rafId = requestAnimationFrame(frame)
  }

  function stop() {
    if (rafId) cancelAnimationFrame(rafId)
    rafId = 0
  }

  function onPointerMove(e) {
    pointerX = e.clientX
    pointerY = e.clientY
    pointerOn = e.pointerType !== 'touch'
  }

  function onPointerLeave() { pointerOn = false }

  function onPointerDown(e) {
    if (reduced() || e.pointerType === 'touch') return
    if (e.target.closest && e.target.closest('a,button,input,textarea,select')) return
    ripples.push({ x: e.clientX, y: window.scrollY + e.clientY, t })
    if (ripples.length > 4) ripples.shift()
  }

  function onScroll() {
    if (scrollPending) return
    scrollPending = true
    requestAnimationFrame(() => {
      scrollPending = false
      if (!rafId) draw(t)
      start()
    })
  }

  function onResize() {
    clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(layout, 120)
  }

  // 站内跳转时 App 按 route.path 重挂本组件，但 out-in 过渡期间旧页还在 DOM：
  // 挂载瞬间的 layout() 量到的可能是上一页的锚点；文章页的锚点又要等异步正文。
  // 所以持续观察当前路由容器的节点替换，发现锚点元素换人了就重新量一次。
  // 只在 rAF 里读布局，不在渲染期间同步读取。
  function watchAnchor() {
    if (!pageEmblem || anchorObserver || typeof MutationObserver === 'undefined') return
    const scope = document.getElementById('main-content') || document.body
    anchorObserver = new MutationObserver(scheduleAnchorCheck)
    anchorObserver.observe(scope, { childList: true, subtree: true })
  }

  function scheduleAnchorCheck() {
    if (anchorRaf) return
    anchorRaf = requestAnimationFrame(() => {
      anchorRaf = 0
      const el = getDisc()
      if (el === discEl) return
      layout()
      // router-fade 入场在 320ms 内有 translateY(10px)：刚插入时量的 rect 偏低 10px，
      // 过渡结束后再量一次终态，避免标识长期偏移。
      clearTimeout(anchorSettleTimer)
      anchorSettleTimer = window.setTimeout(() => {
        anchorSettleTimer = 0
        layout()
      }, 420)
    })
  }

  function onVisibility() {
    if (document.hidden) stop()
    else start()
  }

  onMounted(() => {
    canvas = canvasRef.value
    if (!canvas) return
    ctx = canvas.getContext('2d', { alpha: false })
    if (!ctx) return
    grid = document.createElement('canvas')
    gctx = grid.getContext('2d', { alpha: false })
    enabled = true

    try {
      mq = window.matchMedia('(prefers-reduced-motion: reduce)')
      mq.addEventListener?.('change', onResize)
    } catch (e) { /* 老浏览器没有 media change，忽略 */ }

    layout()
    watchAnchor()
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout)

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    if (interactive) {
      window.addEventListener('pointermove', onPointerMove, { passive: true })
      window.addEventListener('pointerleave', onPointerLeave)
      window.addEventListener('pointerdown', onPointerDown, { passive: true })
    }
  })

  onUnmounted(() => {
    enabled = false
    stop()
    clearTimeout(resizeTimer)
    clearTimeout(anchorSettleTimer)
    if (anchorRaf) cancelAnimationFrame(anchorRaf)
    if (anchorObserver) { anchorObserver.disconnect(); anchorObserver = null }
    if (interactive) {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
      window.removeEventListener('pointerdown', onPointerDown)
    }
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onResize)
    document.removeEventListener('visibilitychange', onVisibility)
    try { mq?.removeEventListener?.('change', onResize) } catch (e) { /* ignore */ }
  })
}
