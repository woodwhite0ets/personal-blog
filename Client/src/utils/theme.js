// 一套外壳，按路由换肤。
// 公司域的公司路由（/、/work、/business、/stack、/contact、/privacy）
// 与博客域所有路由（含文章、账户、后台、编辑器、404）用同一套深色 token。
import { isCompanyHost } from './host.js'
//
// 首屏由 /theme-init.js 在解析阶段先打好 data-theme，避免闪白；
// 这里只管站内跳转之后的同步。两处的路径清单一字不差，改一处必须改另一处。
//
// 注意：html.is-company-home 是首页活页（deck）的专属开关，只给 /；
// 「是不是深色」看 html[data-theme="dark"]，两者不要混用。

// 公司路由（深色）判定。不要用「非博客即深色」：登录/注册等页面也走这个工具。
const COMPANY_DARK_RE = /^\/($|work(\/|$)|business(\/|$)|stack$|contact$|privacy$)/

// 博客域上的阅读页与账户/后台页。非博客域（本地预览、公司域直开）也认这份清单。
const BLOG_ROUTE_RE = /^\/(blog|post(\/|$)|forum|archive|tags|topics|series(\/|$)|now|projects|notes|tools(\/|$)|ai(\/|$)|ai-daily|about|cocktails(\/|$)|login|RegisterPage|verify-email|forgot-password|reset-password|editor|admin|user)/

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

// 博客阅读/账户/后台页是否走深色。博客域上所有路径（含 404）一律深色；
// 本地预览不是公司路径时也按博客深色处理，方便 404 与后台在本地验收。
export function isBlogDarkPath(path = window.location.pathname, host = window.location.hostname) {
  const p = normalizePath(path)
  if (isCompanyDarkPath(p, host)) return false
  if (isBlogHost(host)) return true
  if (isCompanyHost(host)) return BLOG_ROUTE_RE.test(p)
  return true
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
