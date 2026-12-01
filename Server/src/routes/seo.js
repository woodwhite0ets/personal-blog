const express = require('express');
const pool = require('../config/db');
const { loadProjects, getSiteTitle } = require('../injectSeo');
const { stripMd } = require('../utils/markdownText');

const router = express.Router();

// 站点配置（生产域名）
const SITE_URL = (process.env.SITE_URL || 'http://localhost:3027').replace(/\/+$/, '');
const COMPANY_URL = (process.env.COMPANY_URL || 'https://woodwhite.top').replace(/\/+$/, '');
// 两个域各自只收录自己承载的页面（sitemap 里的 loc 必须与所在域一致）
const isCompanyHost = (host = '') => host === 'woodwhite.top' || host === 'www.woodwhite.top';

// 安全包装 CDATA 内容：转义 ]]> 防止 CDATA 注入
function cdata(text) {
  return String(text || '').replace(/\]\]>/g, ']]]]><![CDATA[>');
}

// ====== GET /feed.xml — RSS 2.0 ======
router.get('/feed.xml', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.title, p.slug, p.excerpt, p.content, p.published_at, u.username
       FROM posts p JOIN users u ON p.author_id = u.id
       WHERE p.status = 'published'
       ORDER BY p.published_at DESC
       LIMIT 20`
    );

    const items = rows.map(p => {
      const link = `${SITE_URL}/post/${p.slug}`;
      const pubDate = p.published_at ? new Date(p.published_at).toUTCString() : new Date().toUTCString();
      const desc = stripMd(p.excerpt || p.content || '').slice(0, 300);
      return `    <item>
      <title><![CDATA[${cdata(p.title)}]]></title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${pubDate}</pubDate>
      <dc:creator><![CDATA[${cdata(p.username)}]]></dc:creator>
      <description><![CDATA[${cdata(desc)}]]></description>
    </item>`;
    }).join('\n');

    const siteTitle = await getSiteTitle();

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${siteTitle}</title>
    <link>${SITE_URL}</link>
    <description>一个人的技术博客：做系统、训模型、把 AI 落到具体业务里。</description>
    <language>zh-CN</language>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>`;

    res.set('Content-Type', 'application/rss+xml; charset=utf-8');
    res.send(xml);
  } catch (err) {
    console.error('feed error:', err);
    res.status(500).send('feed error');
  }
});

// ====== GET /sitemap.xml — 按域名给各自的 sitemap ======
function sitemapXml(entries) {
  const body = entries.map((e) => `  <url>
    <loc>${e.loc}</loc>${e.lastmod ? `\n    <lastmod>${e.lastmod}</lastmod>` : ''}
  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>`;
}

// 博客域要收录的固定公开页（routeMeta 里真实存在的路由；/series 只有详情页，
// 没有列表页；/login、/editor、/admin、/registerpage 等不收录）
const BLOG_STATIC_PATHS = [
  '/blog', '/forum', '/archive', '/tags', '/notes', '/now',
  '/about', '/projects', '/tools', '/ai-daily', '/cocktails',
];

// DATETIME → ISO 日期（YYYY-MM-DD）；非法/空值返回 null（不写 lastmod）
function isoDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().split('T')[0];
}

function blogSitemapEntries(rows) {
  return BLOG_STATIC_PATHS
    .map((p) => ({ loc: SITE_URL + p }))
    .concat(rows.map((p) => ({
      loc: `${SITE_URL}/post/${p.slug}`,
      // 有更新时间用更新时间，否则退回发布时间
      lastmod: isoDate(p.updated_at) || isoDate(p.published_at),
    })));
}

async function blogSitemapXml() {
  const [rows] = await pool.query(
    `SELECT slug, published_at, updated_at FROM posts WHERE status = 'published'`
  );
  return sitemapXml(blogSitemapEntries(rows));
}

router.get('/sitemap.xml', async (req, res) => {
  try {
    if (isCompanyHost(req.hostname)) {
      // 七个固定公开页 + 每个案例详情（slug 来自项目档案，和页面用同一份数据）
      // /startup 是 /business/startup 的 302 跳转，/solutions 跳首页，都不单独收录
      const cases = (await loadProjects()).map((p) => ({ loc: `${COMPANY_URL}/work/${encodeURIComponent(p.slug)}` }));
      const entries = ['/', '/work', '/business', '/business/startup', '/stack', '/contact', '/privacy']
        .map((p) => ({ loc: COMPANY_URL + p }))
        .concat(cases);
      res.set('Content-Type', 'application/xml; charset=utf-8');
      return res.send(sitemapXml(entries));
    }
    res.set('Content-Type', 'application/xml; charset=utf-8');
    res.send(await blogSitemapXml());
  } catch (err) {
    console.error('sitemap error:', err);
    res.status(500).send('sitemap error');
  }
});

// ====== GET /robots.txt — 每个域指向自己的 sitemap ======
router.get('/robots.txt', (req, res) => {
  const company = isCompanyHost(req.hostname);
  const base = company ? COMPANY_URL : SITE_URL;
  const body = company
    ? `# ${base}/robots.txt
User-agent: *
Allow: /

Sitemap: ${base}/sitemap.xml
`
    : `# ${base}/robots.txt
User-agent: Baiduspider
Disallow: /api/
Disallow: /admin/
Disallow: /editor
Crawl-delay: 3

User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin/
Disallow: /editor

Sitemap: ${base}/sitemap.xml
`;
  res.set('Content-Type', 'text/plain; charset=utf-8');
  res.send(body);
});

module.exports = router;
// 供单元测试直接断言 sitemap 内容（路由仍按上面的 router 挂载）
module.exports.blogSitemapXml = blogSitemapXml;
module.exports.BLOG_STATIC_PATHS = BLOG_STATIC_PATHS;
module.exports.SITE_URL = SITE_URL;
