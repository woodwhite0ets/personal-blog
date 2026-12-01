import { createRouter, createWebHistory } from 'vue-router';
import { getToken, isGuest } from '../stores/auth.js';
import { isCompanyHost, isBlogHost } from '../utils/host.js';
import { applyRouteMeta } from '../utils/seo.js'
import { applyMotionMode, reducedMotion } from '../utils/motion.js'
import { applyRouteTheme } from '../utils/theme.js'

// 安全解码 JWT payload（兼容 base64url 的 - _ 字符）
function decodeTokenPayload(token) {
  const payload = token.split('.')[1];
  const b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  return JSON.parse(atob(b64 + pad));
}

function clearStaleToken() {
  localStorage.removeItem('token');
  localStorage.removeItem('token_expires');
  localStorage.removeItem('remember_me');
  localStorage.removeItem('guest_mode');
  localStorage.removeItem('guest_user');
  sessionStorage.clear();
}
// 公司站只认这几个路径，其余都属于博客
const COMPANY_PATHS = ['/solutions', '/work', '/stack', '/contact']

// 博客专属路径：公司域上遇到这些才换域，未知路径留在公司站由 404 接手
const BLOG_PATHS = [
  '/blog', '/post', '/forum', '/archive', '/tags', '/topics', '/about', '/now', '/projects', '/notes',
  '/series', '/tools', '/ai-daily', '/ai', '/user', '/login', '/RegisterPage', '/verify-email',
  '/forgot-password', '/reset-password', '/editor', '/admin', '/HomePage',
]
const isBlogPath = (p) => BLOG_PATHS.some((x) => p === x || p.startsWith(x + '/'))

// 旧入口的客户端兜底跳转；服务端 301 由后端做（保留 query 与 hash）。
const redirectWithQuery = (path) => (to) => ({ path, query: to.query, hash: to.hash })

const routes = [
  {
    path: '/',
    name: 'CompanyHome',
    component: () => import('../components/Company/CompanyHome.vue'),
  },
  {
    // 博客首页：定稿两屏（封面 + 一屏目录）
    path: '/blog',
    name: 'BlogHome',
    component: () => import('../components/Homepage/Homepage.vue'),
  },
  {
    // 旧路径保留，永久跳到 /blog（站内还有大量历史链接指向这里）
    path: '/HomePage',
    redirect: '/blog',
  },
  {
    // 营销内容已并入首页
    path: '/solutions',
    redirect: '/',
  },
  {
    path: '/work',
    name: 'CompanyWork',
    component: () => import('../components/Company/CompanyWork.vue'),
  },
  {
    path: '/work/:slug',
    name: 'CompanyWorkDetail',
    component: () => import('../components/Company/CompanyWorkDetail.vue'),
  },
  {
    path: '/stack',
    name: 'CompanyStack',
    component: () => import('../components/Company/CompanyStack.vue'),
  },
  {
    path: '/business',
    name: 'CompanyBusiness',
    component: () => import('../components/Company/CompanyBusiness.vue'),
  },
  {
    path: '/business/startup',
    name: 'CompanyStartup',
    component: () => import('../components/Company/CompanyStartup.vue'),
  },
  {
    // 上线第一版把初创版放在 /startup，链接已经发出去，保留跳转
    path: '/startup',
    redirect: '/business/startup',
  },
  {
    path: '/contact',
    name: 'CompanyContact',
    component: () => import('../components/Company/CompanyContact.vue'),
  },
  {
    path: '/privacy',
    name: 'CompanyPrivacy',
    component: () => import('../components/Company/CompanyPrivacy.vue'),
  },
  {
    path: '/login',
    name: 'LoginPage',
    component: () => import('../components/Login/Login.vue'),
  },
  {
    path: '/RegisterPage',
    name: 'RegisterPage',
    component: () => import('../components/Login/Register.vue'),
  },

  {
    path: '/post/:slug',
    name: 'PostDetail',
    component: () => import('../components/Post/PostDetail.vue'),
  },
  {
    path: '/forum',
    name: 'Forum',
    component: () => import('../components/Homepage/ForumPage.vue'),
  },
  {
    // AI 索引：模型 / 项目·工具两组
    path: '/ai',
    name: 'AIIndex',
    component: () => import('../components/AI/AIPage.vue'),
  },
  {
    path: '/ai/models',
    name: 'AIModels',
    component: () => import('../components/AI/AIModelsPage.vue'),
  },
  {
    // 工具库完整列表并入 /ai；工具详情仍在 /tools/:slug
    path: '/ai/tools',
    name: 'AITools',
    component: () => import('../components/Tools/ToolsPage.vue'),
  },
  {
    // 旧 AI 榜单入口并入 /ai；服务端 301 由后端做
    path: '/ai-daily',
    redirect: redirectWithQuery('/ai'),
  },
  {
    path: '/tools',
    redirect: redirectWithQuery('/ai'),
  },
  {
    path: '/tools/:slug',
    name: 'ToolDetail',
    component: () => import('../components/Tools/ToolDetail.vue'),
  },
  {
    // Now 下线：服务端 301 到 /；客户端同口径兜底
    path: '/now',
    redirect: redirectWithQuery('/'),
  },
  {
    // 项目暂不展示；页面与数据保留，恢复时把 redirect 换回组件即可
    path: '/projects',
    redirect: redirectWithQuery('/forum'),
  },
  {
    path: '/notes',
    name: 'Notes',
    component: () => import('../components/Homepage/NotesPage.vue'),
  },
  {
    path: '/cocktails',
    name: 'Cocktails',
    component: () => import('../components/Cocktails/CocktailsPage.vue'),
  },
  {
    path: '/cocktails/:slug',
    name: 'CocktailDetail',
    component: () => import('../components/Cocktails/CocktailsPage.vue'),
  },
  {
    path: '/series',
    name: 'SeriesIndex',
    component: () => import('../components/Homepage/SeriesIndexPage.vue'),
  },
  {
    path: '/series/:name',
    name: 'Series',
    component: () => import('../components/Homepage/SeriesPage.vue'),
  },
  {
    path: '/archive',
    name: 'Archive',
    component: () => import('../components/Homepage/ArchivePage.vue'),
  },
  {
    path: '/tags',
    name: 'Tags',
    // /topics 是预览稿里的叫法，指同一份已发布主题索引
    alias: '/topics',
    component: () => import('../components/Homepage/TagsPage.vue'),
  },
  {
    path: '/about',
    name: 'About',
    component: () => import('../components/Homepage/AboutPage.vue'),
  },
  {
    path: '/user/:username',
    name: 'UserPage',
    component: () => import('../components/User/UserPage.vue'),
  },
  {
    path: '/verify-email/:token',
    name: 'VerifyEmail',
    component: () => import('../components/Login/VerifyEmail.vue'),
  },
  {
    path: '/forgot-password',
    name: 'ForgotPassword',
    component: () => import('../components/Login/ForgotPassword.vue'),
  },
  {
    path: '/reset-password/:token',
    name: 'ResetPassword',
    component: () => import('../components/Login/ResetPassword.vue'),
  },
  {
    path: '/editor',
    name: 'EditorNew',
    component: () => import('../components/Editor/EditorPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/editor/:slug',
    name: 'EditorEdit',
    component: () => import('../components/Editor/EditorPage.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/admin',
    name: 'AdminLayout',
    component: () => import('../components/Admin/AdminLayout.vue'),
    meta: { requiresAdmin: true },
    redirect: '/admin/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'AdminDashboard',
        component: () => import('../components/Admin/Dashboard.vue'),
      },
      {
        path: 'posts',
        name: 'AdminPosts',
        component: () => import('../components/Admin/PostsManager.vue'),
      },
      {
        path: 'users',
        name: 'AdminUsers',
        component: () => import('../components/Admin/UsersManager.vue'),
      },
      {
        path: 'tools',
        name: 'AdminTools',
        component: () => import('../components/Admin/ToolsManager.vue'),
      },
      {
        path: 'logs',
        name: 'AdminLogs',
        component: () => import('../components/Admin/LogViewer.vue'),
      },
    ],
  },  // 404：未知路径
  {
    path: '/:pathMatch(.*)*',
    name: 'NotFound',
    component: () => import('../components/NotFound.vue'),
  },
];
// 本次文档的初始导航只处理一次（刷新/直开）
let initialNav = true

// 带 #锚点：目标节点可能随懒加载路由晚一帧才挂上，先找不到就短暂轮询再滚。
// 落点用「布局位置」而不是 getBoundingClientRect：公司站章节挂了滚动驱动动画
// （animation-timeline: view()），视口外的章节带 translateY(28px)，按 rect 算会多滚 28px。
const HASH_OFFSET = 84
function hashPosition(hash) {
  let el
  try { el = document.querySelector(hash) } catch { return null }
  if (!el) return null
  let ty = 0
  const t = getComputedStyle(el).transform
  if (t && t !== 'none') {
    try { ty = new DOMMatrixReadOnly(t).m42 } catch { ty = 0 }
  }
  const layoutTop = el.getBoundingClientRect().top + window.scrollY - ty
  // 首页是活页（一屏一段）时，每屏自己已经让出了顶栏高度，再减 84 会把整屏推上去
  const deck = (
    document.documentElement.classList.contains('is-deck')
    || document.documentElement.classList.contains('bk-deck-on')
  ) && el.closest('.dk-screen, .bk-screen')
  return { top: Math.max(0, Math.round(layoutTop - (deck ? 0 : HASH_OFFSET))) }
}

function scrollToHash(hash) {
  const now = hashPosition(hash)
  if (now) return now
  return new Promise((resolve) => {
    const t0 = performance.now()
    const tick = () => {
      const pos = hashPosition(hash)
      if (pos) return resolve(pos)
      // 找不到就什么都不做；以前这里回 {top:0}，等于把正在往下滑的人拽回顶部
      if (performance.now() - t0 > 800) return resolve(false)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}

// ---------- 公司站页间转场（View Transitions API）----------
// 只在「公司站 → 公司站」之间启用：博客页面用的是另一套布局与滚动逻辑，
// 混在一起容易出现快照错位，所以公司站与博客互跳一律走原生硬切。
const COMPANY_ROUTE_RE = /^\/($|work(\/|$)|stack$|business(\/|$)|contact$)/
function isCompanyPath(path) {
  return COMPANY_ROUTE_RE.test(path)
}
function canViewTransition(to, from) {
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function') return false
  if (reducedMotion()) return false
  return isCompanyPath(to.path) && isCompanyPath(from.path)
}


const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    // 第一次调用属于本次文档的初始导航（刷新 / 直开）。它要等懒加载路由就绪才跑，
    // 慢网下可能是页面出来一两秒之后；这时再 scrollTo(0) 会把已经往下滑的人拽回顶部。
    // 所以首屏一律不碰滚动位置：浏览器在哪就在哪，只有 hash 深链单独处理。
    const firstNav = initialNav
    initialNav = false
    // 带 #锚点 时滚到目标元素，留出固定导航栏高度（深链与刷新都尊重锚点）
    if (to.hash) return scrollToHash(to.hash);
    if (firstNav) return false
    // 前进/后退：vue-router 会给出该条历史记录上次的滚动位置。这里不让它自己滚
    // （它在页面过渡中滚，文档还没撑开高度，会被夹成很小一个值），改由 afterEach 补偿落位。
    if (savedPosition && typeof savedPosition.top === 'number') {
      scheduleRestore(savedPosition.top);
      return false;
    }
    // 站内跳转：回顶部
    return { top: 0 };
  },
});

let vtActive = false
router.beforeResolve((to, from) => {
  // 同一时刻只允许一个转场：连续点击会把上一个转场 abort 掉，
  // 浏览器会记一条 AbortError，观感上也会跳一下。
  if (vtActive || !canViewTransition(to, from)) return true
  return new Promise((resolve) => {
    vtActive = true
    const release = () => { vtActive = false }
    let vt
    try {
      // 把「导航 + 一次渲染」包进回调里，浏览器才知道何时抓新旧快照
      vt = document.startViewTransition(() => {
        // 同步放行导航；Vue 的 DOM 更新在微任务里完成，仍在本帧快照窗口内
        resolve()
        return new Promise((r) => queueMicrotask(() => queueMicrotask(r)))
      })
    } catch (e) {
      release()
      resolve()
      return
    }
    vt.finished.then(release, release)
    // 兜底：转场卡住时不要永久锁死导航
    window.setTimeout(release, 1200)
  })
})

// 站内跳转后同步 title/canonical 与外壳主题（/ 深色，其余浅色）
router.afterEach((to) => {
  applyRouteMeta(to.path)
  applyRouteTheme(to.path)
  applyMotionMode()
});

// ====== 路由守卫 ======
// 恢复滚动位置：等页面渲染 + 过渡结束后再落位，并在之后补几次（过渡期间文档还矮，会滚不到位）
function scheduleRestore(y) {
  const apply = () => window.scrollTo({ left: 0, top: y, behavior: 'auto' });
  requestAnimationFrame(apply);
  for (const delay of [140, 320, 650, 1100]) {
    setTimeout(() => { if (Math.abs(window.scrollY - y) > 4) apply(); }, delay);
  }
}

router.beforeEach((to, from, next) => {
  // 两个域名各管各的，互相跳转，避免同一内容出现在两个域下（重复内容/权重分散）
  // 用 assign 而不是 replace：换域后浏览器「返回」要能回到上一站，和 Caddy 的 302 保持一致
  const host = window.location.hostname
  if (isCompanyHost(host) || isBlogHost(host)) {
    const p = to.path
    const companyPath = p === '/' || COMPANY_PATHS.some((x) => p === x || p.startsWith(x + '/'))
    if (isBlogHost(host) && companyPath) { window.location.assign(`https://woodwhite.top${p}`); return false }
    if (isCompanyHost(host) && !companyPath && isBlogPath(p)) { window.location.assign(`https://blog.woodwhite.top${p}`); return false }
  }
  const token = getToken();

  // 1. 过期 token 快速清理
  if (token) {
    try {
      const payload = decodeTokenPayload(token);
      if (payload.exp && Date.now() > payload.exp * 1000) {
        clearStaleToken();
        return next({ path: '/login', query: { redirect: to.fullPath } });
      }
    } catch {
      // 无效 token 格式，清理后重定向
      clearStaleToken();
      return next({ path: '/login', query: { redirect: to.fullPath } });
    }
  }

  // 2. 需登录路由
  if (to.meta.requiresAuth) {
    if (!token || isGuest()) {
      return next({ path: '/login', query: { redirect: to.fullPath } });
    }
  }

  // 3. 需管理员路由
  if (to.meta.requiresAdmin) {
    if (!token || isGuest()) {
      return next({ path: '/login', query: { redirect: to.fullPath } });
    }
    try {
      const payload = decodeTokenPayload(token);
      if (payload.role !== 'admin') {
        return next({ path: '/HomePage' });
      }
    } catch {
      return next({ path: '/login', query: { redirect: to.fullPath } });
    }
  }

  next();
});

export default router;
