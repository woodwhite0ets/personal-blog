// 一套外壳，按路由换肤。
// 公司域的公司路由（/、/work、/business、/stack、/contact、/privacy）
// 与博客域的阅读页（/blog、/post、/archive…）用同一套深色 token；
// 登录、后台、编辑器这类工具页保持 editorial 浅色纸面。
//
// 首屏由 /theme-init.js 在解析阶段先打好 data-theme，避免闪白；
// 这里只管站内跳转之后的同步。两处的路径清单一字不差，改一处必须改另一处。
//
// 注意：html.is-company-home 是首页活页（deck）的专属开关，只给 /；
// 「是不是深色」看 html[data-theme="dark"]，两者不要混用。

// 公司路由（深色）判定。不要用「非博客即深色」：登录/注册等页面也走这个工具。
const COMPANY_DARK_RE = /^\/($|work(\/|$)|business(\/|$)|stack$|contact$|privacy$)/

// 工具页：登录/注册/后台/编辑器/个人页保留浅色纸面（表单与表格按浅色写死的地方多）
const BLOG_LIGHT_RE = /^\/(login|RegisterPage|verify-email|forgot-password|reset-password|editor|admin|user)(\/|$)/

// 博客域上的阅读页。非博客域（本地预览、公司域直开）也认这份清单。
const BLOG_ROUTE_RE = /^\/(blog|post(\/|$)|forum|archive|tags|series(\/|$)|now|projects|notes|tools(\/|$)|ai-daily|about|cocktails(\/|$))/

export function isBlogHost(host = window.location.hostname) {
  const h = String(host || '').toLowerCase()
  return h === 'blog.woodwhite.top' || h.startsWith('blog.')
}

function normalizePath(path) {
  return String(path).replace(/\/+$/, '') || '/'
}

export function isCompanyDarkPath(path = window.location.pathname, host = window.location.hostname) {
  if (isBlogHost(host)) return false
  return COMPANY_DARK_RE.test(normalizePath(path))
}

// 博客阅读页是否走深色。博客域上除工具页外一律深色；本地预览只认博客路由，
// 避免把 404 / 未知路径也染黑（线上由 Caddy 分流，未知路径根本不会落到这里）。
export function isBlogDarkPath(path = window.location.pathname, host = window.location.hostname) {
  const p = normalizePath(path)
  if (isCompanyDarkPath(p, host)) return false
  if (BLOG_LIGHT_RE.test(p)) return false
  if (isBlogHost(host)) return true
  return BLOG_ROUTE_RE.test(p)
}

// 首页活页（逐屏吸附、星点底）专属的类名，只给 /，别拿它当深色开关。
export function isCompanyHomePath(path = window.location.pathname, host = window.location.hostname) {
  if (isBlogHost(host)) return false
  return normalizePath(path) === '/'
}

export function applyRouteTheme(path = window.location.pathname, host = window.location.hostname) {
  if (typeof document === 'undefined') return
  const blog = isBlogDarkPath(path, host)
  const dark = blog || isCompanyDarkPath(path, host)
  const home = isCompanyHomePath(path, host)
  const root = document.documentElement
  root.setAttribute('data-theme', dark ? 'dark' : 'editorial')
  root.classList.toggle('blog-dark', blog)
  root.classList.toggle('is-company-home', home)
  const meta = document.head.querySelector('meta[name="color-scheme"]')
  if (meta) meta.setAttribute('content', dark ? 'dark' : 'light')
}
