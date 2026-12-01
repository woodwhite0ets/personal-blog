/* 防主题闪烁（parser-blocking 外部脚本，CSP script-src 'self' 放行）
   ------------------------------------------------------------------
   公司域的公司路由（/、/work、/business、/stack、/contact、/privacy）
   是深色，博客域与博客路由仍是 editorial 浅色纸面。
   这个脚本在 <head> 里同步执行，浏览器还没开始绘制第一帧，
   所以不会出现「先闪一下浅色、再被 Vue 换成深色」。

   站内跳转由 Client/src/utils/theme.js 接管；两处的路径清单同源，
   改这里必须同步改 theme.js 的 COMPANY_DARK_RE 与 isBlogHost。 */
(function () {
  var path = location.pathname.replace(/\/+$/, '') || '/';
  var host = (location.hostname || '').toLowerCase();
  var blogHost = host === 'blog.woodwhite.top' || host.indexOf('blog.') === 0;
  var companyDark = /^\/($|work(\/|$)|business(\/|$)|stack$|contact$|privacy$)/.test(path);
  var dark = companyDark && !blogHost;
  var home = path === '/' && !blogHost;
  var root = document.documentElement;
  root.setAttribute('data-theme', dark ? 'dark' : 'editorial');
  // is-company-home 只服务于首页活页的样式，不是深色开关
  root.classList.toggle('is-company-home', home);
  var meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', dark ? 'dark' : 'light');
})();
