/* 防主题闪烁（parser-blocking 外部脚本，CSP script-src 'self' 放行）
   ------------------------------------------------------------------
   公司首页 / 是深色，其余页面仍是 editorial 浅色纸面。
   这个脚本在 <head> 里同步执行，浏览器还没开始绘制第一帧，
   所以不会出现「先闪一下浅色、再被 Vue 换成深色」。
   站内跳转由 Client/src/utils/theme.js 接管；两处判断保持一致。 */
(function () {
  var path = location.pathname.replace(/\/+$/, '') || '/';
  var blogHost = location.hostname === 'blog.woodwhite.top' || location.hostname.indexOf('blog.') === 0;
  var dark = path === '/' && !blogHost;
  var root = document.documentElement;
  root.setAttribute('data-theme', dark ? 'dark' : 'editorial');
  root.classList.toggle('is-company-home', dark);
  var meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.setAttribute('content', dark ? 'dark' : 'light');
})();
