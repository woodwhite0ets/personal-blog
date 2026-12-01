const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
require('dotenv').config();
require('./config/logger'); // 激活内存日志捕获（尽早加载）
const { ensureDatabase } = require('./config/db');
const pool = require('./config/db');
const { OWNER_BLOG_CONDITION, OWNER_BLOG_PARAMS } = require('./utils/postScope');
const { MODELS_COUNT_SQL, TOOLS_COUNT_SQL } = require('./utils/aiCounts');
const { renderSeoHtml, hasRouteMeta } = require('./injectSeo');
const { companyBodyHtml, isCrawler } = require('./prerender');
const { globalLimiter } = require('./config/rateLimit');

const app = express();
const PORT = process.env.PORT || 3000;

// ====== 安全中间件（最先加载） ======

// 信任 Caddy 反代传过来的 X-Forwarded-For 等头
app.set('trust proxy', 1);

// Helmet（HTTP 裸跑模式，TLS 由 Caddy 终结）
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],  // 主题脚本已外置为 /theme-init.js，由 'self' 放行；将来若再加内联脚本必须同步补 hash
      styleSrc: ["'self'", "'unsafe-inline'"],   // 组件内联 style
      imgSrc: ["'self'", 'data:', 'blob:',
        'https://img.shields.io',           // 技术徽章
        'https://github.com', 'https://*.github.com',      // GitHub 图片/CAMO
        'https://*.githubusercontent.com',  // GitHub user content
        'https://cdn.jsdelivr.net',         // npm/开源 CDN
      ],
      fontSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
  strictTransportSecurity: false,
  crossOriginOpenerPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  originAgentCluster: false,
}));

// CORS — 允许已知前端域名（生产只放行正式域名；localhost/127.0.0.1 仅非生产环境）
const prodOrigins = [
  process.env.SITE_URL,
  'https://woodwhite.top',
  'http://woodwhite.top',
  'https://blog.woodwhite.top',
  'http://blog.woodwhite.top',
  'http://blog.woodwhite.top:3027',
  'http://woodwhite.top:3027',
  'http://woodwhite.top:30827',
  'http://blog.woodwhite.top:30827',
].filter(Boolean);
const devOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3027',
  'http://localhost:30827',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:3027',
  'http://127.0.0.1:30827',
];
const allowedOrigins = process.env.NODE_ENV === 'production'
  ? prodOrigins
  : [...prodOrigins, ...devOrigins];
app.use(cors({
  origin: (origin, cb) => {
    // 同源或无 origin（服务器间请求）允许
    if (!origin || allowedOrigins.includes(origin)) {
      cb(null, true);
    } else {
      cb(new Error('CORS blocked: ' + origin));
    }
  },
  credentials: true,
}));

// 请求体大小限制（防大 payload 攻击）
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// 速率限制：仅作用于 API（静态资源不计入，避免正常浏览被限流整页空白）
app.use('/api', globalLimiter);

// ====== 访问日志（记录客户端 IP / 方法 / 路径 / 状态码，供安全追溯） ======
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    // 跳过静态资源 + 管理员控制台操作（assets/uploads 为前端文件批量加载；/api/admin/ 为管理员正常操作）
    if (req.path.startsWith('/uploads/') || req.path.startsWith('/assets/')) return;
    if (req.path.startsWith('/api/admin/')) return;  // 过滤管理员访问控制台的日志
    console.log(`[req] ${req.ip} ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
});
// ====== 站点级路由（robots/sitemap/feed + 旧营销页跳转，必须先于静态文件） ======
// 坑：robots.txt 若留在 Client/dist 里，express.static 会先命中，按域生成就失效了。
app.use(require('./routes/seo'));

// 营销内容已并入首页（提交 2645c85）：老链接 301 到公司首页，
// 不要再返回 200 让 SPA 自己跳（爬虫会记下一个带博客默认 meta 的软页面）。
const COMPANY_URL = (process.env.COMPANY_URL || 'https://woodwhite.top').replace(/\/+$/, '');
app.use('/solutions', (req, res) => res.redirect(301, `${COMPANY_URL}/`));

// ====== 公司域的真实路径白名单 ======
// 单一真源在 Client/src/router/index.js（路由定义）与 Client/src/data/routeMeta.js（meta）。
// 公司域（woodwhite.top / www）上只有这些路径算「真实存在」，其余返回真 404；
// 博客域、localhost、127.0.0.1 不走这套规则，保持原来的 SPA 200 行为。
// 新增/删除公司路由时，务必同步更新这里。
const COMPANY_HOSTS = new Set(['woodwhite.top', 'www.woodwhite.top']);
try {
  const companyHostname = new URL(COMPANY_URL).hostname;
  if (companyHostname) COMPANY_HOSTS.add(companyHostname);
} catch (e) { /* COMPANY_URL 不是合法 URL 时只认硬编码的两个域 */ }

// 公司域老链接 /startup（上线第一版发出去过）→ /business/startup。
// 客户端路由也有同样一跳作兜底，但服务端必须真 301：否则爬虫拿到的是 dist/index.html
// 里博客模板的 title/canonical（blog 域），等于一条软 404 的错页。
// 只作用于公司域；博客域、localhost、127.0.0.1 保持原来的 SPA 200 行为。
app.use((req, res, next) => {
  if (!COMPANY_HOSTS.has(req.hostname)) return next();
  const clean = (req.path || '/').replace(/\/+$/, '').toLowerCase() || '/';
  if (clean !== '/startup') return next();
  const queryIndex = req.originalUrl.indexOf('?');
  const qs = queryIndex === -1 ? '' : req.originalUrl.slice(queryIndex);
  return res.redirect(301, `/business/startup${qs}`);
});

// ====== 博客旧一级路由 → 新结构的永久跳转 ======
// 前端重构（feat/blog-home-6point）把首页改成「一元索引 + /ai」并删掉 /now /projects
// /ai-daily /tools 一级路由。旧分享链接不能 404，服务端在 SPA 兜底之前做真 301。
// - 只处理 GET/HEAD，只认精确的一级路径（/api/*、静态资源、/tools/:slug 都不受影响）
// - 保留 query，忽略尾部斜杠
// - 只作用于博客域与本地；公司域保持既有逻辑（这些路径在公司域走公司站白名单）
// - /projects/:slug 仍由下方 SPA 兜底的旧案例跳转处理，不在这里拦
// 顺序要求：等前端的 /ai 路由上线后再合并本 PR，否则 301 目标会 404。
const LEGACY_BLOG_REDIRECTS = new Map([
  ['/now', '/'],
  ['/projects', '/forum'],  // 全栈定稿：/projects 落点是文章列表 /forum，不是首页
  ['/ai-daily', '/ai'],
  ['/tools', '/ai'],
]);

app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return next();
  if (COMPANY_HOSTS.has(req.hostname)) return next();
  const clean = (req.path || '/').replace(/\/+$/, '').toLowerCase() || '/';
  const target = LEGACY_BLOG_REDIRECTS.get(clean);
  if (!target) return next();
  const queryIndex = req.originalUrl.indexOf('?');
  const qs = queryIndex === -1 ? '' : req.originalUrl.slice(queryIndex);
  return res.redirect(301, `${target}${qs}`);
});

// 静态路由（对应 router/index.js 里的 path；统一小写、去掉尾斜杠后比较）
const COMPANY_STATIC_ROUTES = new Set([
  '/', '/blog', '/homepage', '/solutions', '/work', '/stack', '/business',
  '/business/startup', '/startup', '/contact', '/privacy', '/login',
  '/registerpage', '/forum', '/ai-daily', '/tools', '/now', '/projects',
  '/notes', '/cocktails', '/archive', '/tags', '/about', '/forgot-password',
  '/editor', '/admin',
]);

// 动态路由：只按路径形状判断（vue-router 的 :param），不查内容是否存在。
// /work/:slug 不在此列——它的存在性由 injectSeo 的 caseMeta 判断，未知 slug 仍走 404。
const COMPANY_DYNAMIC_ROUTES = [
  /^\/post\/[^/]+$/,
  /^\/tools\/[^/]+$/,
  /^\/cocktails\/[^/]+$/,
  /^\/series\/[^/]+$/,
  /^\/user\/[^/]+$/,
  /^\/verify-email\/[^/]+$/,
  /^\/reset-password\/[^/]+$/,
  /^\/editor\/[^/]+$/,
  /^\/admin\/(dashboard|posts|users|tools|logs)$/,
];

function isKnownCompanyPath(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '').toLowerCase() || '/';
  return COMPANY_STATIC_ROUTES.has(clean) || COMPANY_DYNAMIC_ROUTES.some((re) => re.test(clean));
}

// 公司域 404 页的 meta：状态码要真 404，标题也不能沿用 index.html 的博客默认值
const COMPANY_NOT_FOUND_META = {
  title: '页面没找到 — 木白 woodwhite',
  description: '这个地址不存在，或者内容已经搬走。回到首页看看木白在做什么，或者直接联系。',
};

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applyCompanyNotFoundMeta(html) {
  const t = escapeHtml(COMPANY_NOT_FOUND_META.title);
  const d = escapeHtml(COMPANY_NOT_FOUND_META.description);
  const canonical = `${COMPANY_URL}/`;
  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`);
  out = out.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${d}" />`);
  out = out.replace(/<meta name="robots" content="[^"]*" \/>/, '<meta name="robots" content="noindex, follow" />');
  out = out.replace(/<meta property="og:site_name" content="[^"]*" \/>/, '<meta property="og:site_name" content="木白 woodwhite" />');
  out = out.replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${t}" />`);
  out = out.replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${d}" />`);
  out = out.replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${t}" />`);
  out = out.replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${d}" />`);
  out = out.replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${canonical}" />`);
  out = out.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${canonical}" />`);
  return out;
}

function sendCompanyNotFound(res, indexPath) {
  try {
    return res.status(404).send(applyCompanyNotFoundMeta(fs.readFileSync(indexPath, 'utf8')));
  } catch (e) {
    return res.status(404).sendFile(indexPath);
  }
}

// 静态文件 — 上传目录
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), { maxAge: '7d', immutable: true }));

// 静态文件 — 前端打包产物（生产环境）
// 带 hash 的 /assets 资源可长期缓存；index.html 由 SPA 兜底设为不缓存
app.use('/assets', express.static(path.join(__dirname, '../../Client/dist/assets'), { maxAge: '365d', immutable: true }));
app.use(express.static(path.join(__dirname, '../../Client/dist'), { index: false }));

// ====== API 路由 ======
app.get('/api/hello', (req, res) => {
  res.json({ message: 'Hello from Express!' });
});

// 站点标签口径单一真源：标签必须能挂到「站长已发布博客」文章（owner_blog）。
// /api/tags?type=owner_blog 与 /api/stats.tags 共用这段 FROM/WHERE，
// 保证「能点进去的主题数」两处同源；全表 SELECT COUNT(*) FROM tags 不作为展示数字。
// 口径细节见 docs/contracts/blog-home-api.md §2.4 / §3。
const OWNER_BLOG_TAGS_SCOPE = `FROM tags t
       LEFT JOIN post_tags pt ON t.id = pt.tag_id
       LEFT JOIN posts p ON p.id = pt.post_id
       LEFT JOIN users u ON p.author_id = u.id
       WHERE ${OWNER_BLOG_CONDITION}`;

// 标签列表（独立端点，供前端 tag cloud 和 autocomplete）
// 三种用法（语义区别见 docs/contracts/blog-home-api.md）：
//   /api/tags                                      无参：全部状态（旧行为，SQL 不变）
//   /api/tags?scope=published[&post_type=blog|forum]  generic 口径：全作者的已发布文章
//   /api/tags?type=owner_blog                       站长已发布博客口径：与 /api/posts、
//                                                   /api/series、/api/stats 的 owner_blog 同一谓词
// type=owner_blog 优先于 scope/post_type（同时传入时按 owner_blog 处理）。
app.get('/api/tags', async (req, res) => {
  try {
    const type = req.query.type || '';
    const scope = req.query.scope || '';
    const postType = req.query.post_type || '';

    let sql;
    if (type === 'owner_blog') {
      // 复用 utils/postScope 的共享谓词（谓词含 p./u. 别名，故需 JOIN users u）。
      // 与 scope=published&post_type=blog 的区别：这里额外要求 u.role='admin'，
      // 非管理员发布的 blog 帖不计入（管理员把他人论坛帖改成 blog 时也不会偏）。
      sql = `SELECT t.name, t.slug, COUNT(p.id) AS post_count
       ${OWNER_BLOG_TAGS_SCOPE}
       GROUP BY t.id
       ORDER BY post_count DESC, t.name ASC
       LIMIT 50`;
    } else {
      const filters = [];
      if (scope === 'published') filters.push("p.status = 'published'");
      // post_type 白名单：只接受 blog|forum，其它值忽略（保持旧行为）
      if (postType === 'blog' || postType === 'forum') filters.push(`p.post_type = '${postType}'`);

      if (filters.length === 0) {
        // 无新参数：保持原 SQL（全部状态下计数）
        sql = `SELECT t.name, t.slug, COUNT(pt.post_id) AS post_count
         FROM tags t
         LEFT JOIN post_tags pt ON t.id = pt.tag_id
         GROUP BY t.id
         ORDER BY post_count DESC, t.name ASC
         LIMIT 50`;
      } else {
        // 可选口径：用联表条件叠加过滤，不改无参路径的 SQL 形态
        sql = `SELECT t.name, t.slug, COUNT(p.id) AS post_count
         FROM tags t
         LEFT JOIN post_tags pt ON t.id = pt.tag_id
         LEFT JOIN posts p ON p.id = pt.post_id AND ${filters.join(' AND ')}
         GROUP BY t.id
         ORDER BY post_count DESC, t.name ASC
         LIMIT 50`;
      }
    }
    const [rows] = await pool.query(sql);
    res.json({ tags: rows });
  } catch (err) {
    console.error('tags error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

// 作者统计（供首页贡献者列表 + 全站已发布文章总数，而非当前分页）
app.get('/api/authors', async (req, res) => {
  try {
    // type=owner_blog：与 /api/posts?type=owner_blog 同口径（published + blog + admin）
    if (req.query.type === 'owner_blog') {
      const [rows] = await pool.query(
        `SELECT u.username, u.nickname, u.avatar, COUNT(p.id) AS post_count
         FROM users u
         JOIN posts p ON p.author_id = u.id AND p.status = 'published' AND p.post_type = 'blog'
         WHERE u.role = 'admin'
         GROUP BY u.id
         ORDER BY post_count DESC, u.username ASC`
      );
      const [totalRows] = await pool.query(
        `SELECT COUNT(*) AS total
         FROM posts p
         JOIN users u ON p.author_id = u.id
         WHERE p.status = 'published' AND p.post_type = 'blog' AND u.role = 'admin'`
      );
      return res.json({ authors: rows, total_published: totalRows[0]?.total || 0 });
    }

    const [rows] = await pool.query(
      `SELECT u.username, u.nickname, u.avatar, COUNT(p.id) AS post_count
       FROM users u
       JOIN posts p ON p.author_id = u.id AND p.status = 'published'
       GROUP BY u.id
       ORDER BY post_count DESC, u.username ASC`
    );
    const [totalRows] = await pool.query(
      `SELECT COUNT(*) AS total FROM posts WHERE status = 'published'`
    );
    res.json({ authors: rows, total_published: totalRows[0]?.total || 0 });
  } catch (err) {
    console.error('authors error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

app.use('/api/auth',   require('./routes/auth'));
// ====== 站点统计（首页用）======
app.get('/api/stats', async (req, res) => {
  try {
    // scope=owner_blog：posts/views/comments 走统一口径（复用 utils/postScope 共享谓词）
    const ownerBlog = req.query.scope === 'owner_blog';
    const [[posts]] = await pool.query(
      ownerBlog
        ? `SELECT COUNT(*) AS c FROM posts p JOIN users u ON p.author_id = u.id WHERE ${OWNER_BLOG_CONDITION}`
        : "SELECT COUNT(*) AS c FROM posts WHERE status='published'",
      ownerBlog ? OWNER_BLOG_PARAMS : []
    );
    const [[views]] = await pool.query(
      ownerBlog
        ? `SELECT COALESCE(SUM(p.views),0) AS v FROM posts p JOIN users u ON p.author_id = u.id WHERE ${OWNER_BLOG_CONDITION}`
        : "SELECT COALESCE(SUM(views),0) AS v FROM posts WHERE status='published'",
      ownerBlog ? OWNER_BLOG_PARAMS : []
    );
    // 评论只统计已发布文章下的评论（owner_blog 口径再限定到站长博客）
    const [[comments]] = await pool.query(
      ownerBlog
        ? `SELECT COUNT(*) AS c FROM comments c JOIN posts p ON p.id = c.post_id JOIN users u ON p.author_id = u.id WHERE ${OWNER_BLOG_CONDITION}`
        : "SELECT COUNT(*) AS c FROM comments c JOIN posts p ON p.id = c.post_id AND p.status = 'published'",
      ownerBlog ? OWNER_BLOG_PARAMS : []
    );
    // 标签数 = /api/tags?type=owner_blog 的行数口径（能点进去的主题数）。
    // 与标签端点共用 OWNER_BLOG_TAGS_SCOPE，不按全表 tags 计数；线上当前为 7。
    const [[tags]] = await pool.query(
      `SELECT COUNT(DISTINCT t.id) AS c ${OWNER_BLOG_TAGS_SCOPE}`,
      OWNER_BLOG_PARAMS
    );
    const [byMonth] = await pool.query(
      "SELECT DATE_FORMAT(published_at,'%Y-%m') AS m, COUNT(*) AS c FROM posts WHERE status='published' GROUP BY m ORDER BY m"
    );
    // 运行事实：主机已运行天数、最近一次榜单采集日期、模型与工具收录量
    // models / tools 的计数 SQL 走 utils/aiCounts 单一真源，与 /api/ai/* 同口径
    const [[daily]] = await pool.query('SELECT MAX(snapshot_date) AS d FROM ai_daily_items');
    const [[models]] = await pool.query(MODELS_COUNT_SQL);
    const [[tools]] = await pool.query(TOOLS_COUNT_SQL).catch(() => [[{ c: 0 }]]);
    res.json({
      posts: posts.c, views: Number(views.v), comments: comments.c, tags: tags.c, byMonth,
      uptimeDays: Math.floor(require('os').uptime() / 86400),
      lastDaily: daily.d || null,
      models: models.c,
      tools: tools.c,
    });
  } catch (err) {
    console.error('stats error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

app.use('/api/posts',  require('./routes/posts'));
app.use('/api/series', require('./routes/series'));
// 公司站联系表单：走单独的严格限流（每 IP 十分钟 3 条），只发信不落库
app.use('/api/contact', require('./config/rateLimit').contactLimiter, require('./routes/contact'));
app.use('/api/ai-daily', require('./routes/aiDaily'));
app.use('/api/ai-tools', require('./routes/aiTools'));
// AI 索引：/api/ai/index（分组计数）与 /api/ai/models（模型目录分页），口径见 docs/contracts/ai-index-api.md
app.use('/api/ai', require('./routes/aiIndex'));
app.use('/api/notes', require('./routes/notes'));
app.use('/api/users',  require('./routes/users'));
app.use('/api/upload', require('./routes/upload'));
app.use('/api/admin/tools', require('./routes/adminTools'));
app.use('/api/admin',  require('./routes/admin'));

// ====== SPA 兜底 + API 404（必须在 API 路由之后） ======
// 非 API 的请求全部返回 index.html，由前端路由处理
app.use(async (req, res, next) => {
  // API 或静态文件请求 → 404
  if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
    return res.status(404).json({ message: 'endpoint not found' });
  }
  // Gateway control-plane paths must never be swallowed by the SPA fallback.
  // The blog Caddy proxies /mcp and /console to the knowledge-base gateway; if a
  // request still reaches Express here it is misrouted and should 404, not return
  // HTML that an MCP client would misread as a successful response.
  if (req.path === '/mcp' || req.path.startsWith('/mcp/') ||
      req.path === '/console' || req.path.startsWith('/console/')) {
    return res.status(404).json({ message: 'endpoint not found' });
  }
  // Missing hashed assets under /assets (e.g. an old entry point referencing a
  // removed chunk) → 404 instead of a misleading 200 text/html.
  if (req.path.startsWith('/assets/')) {
    return res.status(404).json({ message: 'not found' });
  }
  // 扫描器探测路径（dotfile、常见漏洞/备份文件）→ 404，而不是返回 SPA HTML 200
  // （避免对 /.env、/.git/config、/functions.php、/wp-login.php 等报 200）
  const p = req.path;
  const isDotPath = /(^|\/)\.(?!well-known(\/|$))/.test(p);
  const isProbeExt = /\.(php\d?|env|ini|log|sql|bak|old|orig|save|swp|pem|key|crt|sh|py|rb|pl|asp|aspx|jsp|cgi|ya?ml|toml|lock)$/i.test(p);
  const isProbeName = /\/(wp-admin|wp-login|wp-content|wp-includes|xmlrpc|phpmyadmin|sftp-config|\.amplifyrc|\.boto|\.vscode\/sftp)/i.test(p);
  if (isDotPath || isProbeExt || isProbeName) {
    return res.status(404).json({ message: 'not found' });
  }
  // 带文件扩展名的路径（/xxx.png /xxx.xml /xxx.txt 等，含已删除的 og-default.png）→ 404，
  // 避免把软 404 当成功（爬虫/客户端会误读 200 的 HTML）。无扩展名的前端路由
  // （/forum /archive /tags /about /login 等）仍返回 index.html 由前端处理。
  // /sitemap.xml、/feed.xml 已在更早的 seo 路由命中，不会走到这里。
  // 只对「看起来是静态资源」的扩展名 404；不能笼统用 path.extname()——否则
  // /post/v1.0-发布、/user/john.doe 这类含点的前端路由会被误杀成 404。
  if (/\.(png|jpe?g|gif|svg|webp|avif|ico|bmp|css|js|mjs|map|woff2?|ttf|otf|eot|xml|txt|webmanifest|mp4|webm|pdf|zip)$/i.test(p)) {
    return res.status(404).json({ message: 'not found' });
  }
  // The SPA entry references hashed assets. Never let browsers keep an old
  // entry point after a deployment, otherwise they can request removed chunks.
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  const indexPath = path.join(__dirname, '../../Client/dist/index.html');
  // 案例详情只保留公司域一份（woodwhite.top/work/:slug），旧的 /projects/:slug 永久跳过去
  const legacyProject = req.path.replace(/\/+$/, '').match(/^\/projects\/([^/]+)$/);
  if (legacyProject) {
    const base = (process.env.COMPANY_URL || 'https://woodwhite.top').replace(/\/+$/, '');
    let slug = legacyProject[1];
    try { slug = decodeURIComponent(slug); } catch (e) { /* 保留原样 */ }
    return res.redirect(301, `${base}/work/${encodeURIComponent(slug)}`);
  }
  // 文章页与「公司页 / 案例 / 工具库 / AI 榜」都要注入各自的 meta。
  // 是否要注入直接问 meta 表（单一真源），别在这里再抄一份路径清单。
  const cleanPath = req.path.replace(/\/+$/, '') || '/';
  if (req.path.startsWith('/post/') || await hasRouteMeta(cleanPath)) {
    try {
      let html = await renderSeoHtml(req, fs.readFileSync(indexPath, 'utf8'));
      // 公司站的案例页：#app 默认是空的，爬虫执行不了 JS 就抓不到正文。
      // 对爬虫把数据驱动生成的语义化正文塞进去，人仍然拿到正常 SPA。
      if (isCrawler(req)) {
        const body = await companyBodyHtml(cleanPath);
        if (body) html = html.replace('<div id="app"></div>', `<div id="app">${body}</div>`);
      }
      return res.send(html);
    } catch (e) { /* fall back to static index.html */ }
  }
  // 案例详情 slug 不存在时状态码要诚实：页面自己会渲染「没找到这个案例」，别让它变成软 404
  if (/^\/work\/[^/]+$/.test(cleanPath)) {
    // 公司域：状态码与 meta 都按 404 处理（不能沿用博客默认标题）
    if (COMPANY_HOSTS.has(req.hostname)) return sendCompanyNotFound(res, indexPath);
    return res.status(404).sendFile(indexPath);
  }
  // 公司域：白名单之外的路径返回真 404 + 公司站 meta；博客域 / localhost / 127.0.0.1 保持 200。
  if (COMPANY_HOSTS.has(req.hostname) && !isKnownCompanyPath(cleanPath)) {
    return sendCompanyNotFound(res, indexPath);
  }
  return res.sendFile(indexPath);
});

// ====== 全局错误处理（不泄露堆栈） ======
app.use((err, req, res, next) => {
  // 客户端畸形请求（URI 解码失败、非法 JSON、请求中断）→ 400，不污染 error 日志
  if (err instanceof URIError) {
    return res.status(400).json({ message: 'bad request' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'invalid JSON body' });
  }
  if (err.type === 'request.aborted') {
    return res.status(400).json({ message: 'request aborted' });
  }
  // CORS
  if (err.message && err.message.startsWith('CORS blocked')) {
    return res.status(403).json({ message: 'origin not allowed' });
  }
  // 真正的服务端错误才记录并返回 500
  console.error('unhandled error:', err.message);
  res.status(500).json({ message: 'internal server error' });
});

// ====== 启动 ======
async function start() {
  await ensureDatabase();  // 自动检测并创建数据库/表
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`Server running at http://127.0.0.1:${PORT}`);
    console.log(`Uploads served at http://127.0.0.1:${PORT}/uploads`);
  });
}

// 直接运行（node src/index.js / pm2）时才启动；测试可 require app 并用假 pool 打桩。
if (require.main === module) start();

module.exports = app;
