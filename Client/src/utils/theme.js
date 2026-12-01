// 一套外壳，按路由换肤。
// / 是深色（与公司首页的像素星点底同一套色），其余路由回到 editorial 浅色。
// 首屏由 /theme-init.js 在解析阶段先打好 data-theme，避免闪白；
// 这里只管站内跳转之后的同步。两处的判断必须一致。
const COMPANY_HOME = '/'

export function isCompanyHomePath(path = window.location.pathname) {
  const p = String(path).replace(/\/+$/, '') || '/'
  return p === COMPANY_HOME
}

export function applyRouteTheme(path = window.location.pathname) {
  if (typeof document === 'undefined') return
  const dark = isCompanyHomePath(path)
  const root = document.documentElement
  root.setAttribute('data-theme', dark ? 'dark' : 'editorial')
  root.classList.toggle('is-company-home', dark)
  const meta = document.head.querySelector('meta[name="color-scheme"]')
  if (meta) meta.setAttribute('content', dark ? 'dark' : 'light')
}
