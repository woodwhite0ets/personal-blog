/* 防主题闪烁（parser-blocking 外部脚本，CSP script-src 'self' 放行）
   ------------------------------------------------------------------
   公司域的公司路由（/、/work、/business、/stack、/contact、/privacy）
   与博客域的阅读页（/blog、/post、/archive…）是深色；
   登录、后台、编辑器这类工具页仍是 editorial 浅色纸面。
   这个脚本在 <head> 里同步执行，浏览器还没开始绘制第一帧，
   所以不会出现「先闪一下浅色、再被 Vue 换成深色」。

   站内跳转由 Client/src/utils/theme.js 接管；两处的路径清单同源，
   改这里必须同步改 theme.js 的 COMPANY_DARK_RE / BLOG_LIGHT_RE / BLOG_ROUTE_RE。 */
(function () {
  var path = location.pathname.replace(/\/+$/, '') || '/';
  var host = (location.hostname || '').toLowerCase();
  var blogHost = host === 'blog.woodwhite.top' || host.indexOf('blog.') === 0;
  var companyDark = /^\/($|work(\/|$)|business(\/|$)|stack$|contact$|privacy$)/.test(path) && !blogHost;
  var blogLight = /^\/(login|RegisterPage|verify-email|forgot-password|reset-password|editor|admin|user)(\/|$)/.test(path);
  var blogRoute = /^\/(blog|post(\/|$)|forum|archive|tags|series(\/|$)|now|projects|notes|tools(\/|$)|ai-daily|about|cocktails(\/|$))/.test(path);
  var blog = !companyDark && !blogLight && (blogHost || blogRoute);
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
