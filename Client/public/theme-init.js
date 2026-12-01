/* 防主题闪烁（parser-blocking 外部脚本，CSP script-src 'self' 放行）
   ------------------------------------------------------------------
   公司域的公司路由（/、/work、/business、/stack、/contact、/privacy）
   与博客域所有路由（含文章、账户、后台、编辑器、404）是深色。
   这个脚本在 <head> 里同步执行，浏览器还没开始绘制第一帧，
   所以不会出现「先闪一下浅色、再被 Vue 换成深色」。

   站内跳转由 Client/src/utils/theme.js 接管；两处的路径清单同源，
   改这里必须同步改 theme.js 的 COMPANY_DARK_RE / BLOG_LIGHT_RE / BLOG_ROUTE_RE。 */
(function () {
  var path = location.pathname.replace(/\/+$/, '') || '/';
  var host = (location.hostname || '').toLowerCase();
  var blogHost = host === 'blog.woodwhite.top' || host.indexOf('blog.') === 0;
  var companyDark = /^\/($|work(\/|$)|business(\/|$)|stack$|contact$|privacy$)/.test(path) && !blogHost;
  var companyHost = host === 'woodwhite.top' || host === 'www.woodwhite.top';
  var blogRoute = /^\/(blog|post(\/|$)|forum|archive|tags|topics|series(\/|$)|now|projects|notes|tools(\/|$)|ai(\/|$)|ai-daily|about|cocktails(\/|$)|login|RegisterPage|verify-email|forgot-password|reset-password|editor|admin|user)/.test(path);
  var blog = !companyDark && (blogHost || (companyHost ? blogRoute : true));
  var dark = companyDark || blog;
  var home = path === '/' && !blogHost;
  var root = document.documentElement;
  root.setAttribute('data-theme', dark ? 'dark' : 'editorial');
  root.classList.toggle('blog-dark', blog);
  // is-company-home 只服务于首页活页的样式，不是深色开关
  root.classList.toggle('is-company-home', home);
  var meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', dark ? 'dark' : 'light');
})();
