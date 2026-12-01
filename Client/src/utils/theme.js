// 一套外壳，按路由换肤。
// 公司域的公司路由（/、/work、/business、/stack、/contact、/privacy）
// 用深色（与首页的像素星点底同一套色）；博客域与博客路由保持 editorial 浅色。
//
// 首屏由 /theme-init.js 在解析阶段先打好 data-theme，避免闪白；
// 这里只管站内跳转之后的同步。两处的路径清单一字不差，改一处必须改另一处。
//
// 注意：html.is-company-home 是首页活页（deck）的专属开关，只给 /；
// 「是不是深色」看 html[data-theme="dark"]，两者不要混用。

// 公司路由（深色）判定。不要用「非博客即深色」：登录/注册等页面也走这个工具。
const COMPANY_DARK_RE = /^\/($|work(\/|$)|business(\/|$)|stack$|contact$|privacy$)/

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

// 首页活页（逐屏吸附、星点底）专属的类名，只给 /，别拿它当深色开关。
export function isCompanyHomePath(path = window.location.pathname, host = window.location.hostname) {
  if (isBlogHost(host)) return false
  return normalizePath(path) === '/'
}

export function applyRouteTheme(path = window.location.pathname, host = window.location.hostname) {
  if (typeof document === 'undefined') return
  const dark = isCompanyDarkPath(path, host)
  const home = isCompanyHomePath(path, host)
  const root = document.documentElement
  root.setAttribute('data-theme', dark ? 'dark' : 'editorial')
  root.classList.toggle('is-company-home', home)
  const meta = document.head.querySelector('meta[name="color-scheme"]')
  if (meta) meta.setAttribute('content', dark ? 'dark' : 'light')
}
