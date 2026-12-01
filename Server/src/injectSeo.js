const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const pool = require('./config/db');
const { stripMd, mdToParagraphs } = require('./utils/markdownText');
const { OWNER_BLOG_CONDITION } = require('./utils/postScope');

const SITE_URL = (process.env.SITE_URL || 'https://blog.woodwhite.top').replace(/\/+$/, '');
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-default.jpg`;

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizePath(p) {
  return (p || '/').replace(/\/+$/, '') || '/';
}

// 文章正文在库里（posts.content，Markdown）。若部署把正文另存成
// uploads/posts/<slug>/*.md，则优先用文件；否则回退到库里那列。
function readUploadsMarkdown(slug) {
  if (!slug || !/^[\w一-鿿.-]+$/.test(slug) || slug.includes('..')) return null;
  try {
    const dir = path.join(__dirname, '../uploads/posts', slug);
    const file = fs.readdirSync(dir).find((f) => /\.md$/i.test(f));
    if (!file) return null;
    return fs.readFileSync(path.join(dir, file), 'utf8');
  } catch (e) {
    return null;
  }
}

// 把无 JS 也能读的回退内容塞进 HTML。<noscript> 对有 JS 的用户不渲染，
// 不影响 SPA 挂载与 hydration（它是 #app 的兄弟节点，不参与 Vue 的 DOM）。
function injectNoscript(html, noscriptHtml) {
  if (!noscriptHtml) return html;
  if (html.includes('<noscript')) return html;
  if (html.includes('<div id="app"></div>')) {
    return html.replace('<div id="app"></div>', `${noscriptHtml}<div id="app"></div>`);
  }
  return html.replace('</body>', `${noscriptHtml}</body>`);
}

// 列表/索引页：只有这些 routeMeta 真实存在的公开页才注入文章索引。
// /now、/projects 会被 #22 的重定向先拦到 / 与 /forum，不再在这里注入；
// /series 是六点 PR 新增的列表页，合并后 routeMeta 有该项即自动生效。
const INDEX_ROUTES = new Set([
  '/blog', '/forum', '/archive', '/tags', '/notes', '/cocktails', '/series',
]);

function postHref(slug) {
  return `/post/${escapeHtml(encodeURIComponent(String(slug || '')))}`;
}

function linkList(rows) {
  return `<ul>${rows.map((p) =>
    `<li><a href="${postHref(p.slug)}">${escapeHtml(String(p.title || '').trim() || p.slug)}</a></li>`
  ).join('')}</ul>`;
}

// 近 N 篇已发布文章（owner_blog 口径）的纯链接索引
async function indexNoscript(pathname) {
  const isArchive = pathname === '/archive';
  const limit = isArchive ? 300 : 30;
  let rows;
  try {
    [rows] = await pool.query(
      `SELECT p.title, p.slug, p.published_at
       FROM posts p JOIN users u ON p.author_id = u.id
       WHERE ${OWNER_BLOG_CONDITION}
       ORDER BY p.is_pinned DESC, p.published_at DESC
       LIMIT ?`,
      [limit]
    );
  } catch (e) {
    console.error('[seo] 列表页回退索引查询失败:', e.message);
    return '';
  }
  if (!rows || rows.length === 0) return '';
  if (!isArchive) {
    return `<noscript><nav aria-label="文章索引">${linkList(rows)}</nav></noscript>`;
  }
  // 归档页按年份分组
  const groups = new Map();
  for (const p of rows) {
    const year = p.published_at ? String(new Date(p.published_at).getFullYear()) : '未标注日期';
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(p);
  }
  const body = [...groups.entries()].map(([year, list]) =>
    `<h2>${escapeHtml(year)}</h2>${linkList(list)}`
  ).join('');
  return `<noscript><nav aria-label="文章归档">${body}</nav></noscript>`;
}

function postOgImage(post) {
  if (post.cover_image && post.cover_image.startsWith('/')) return SITE_URL + post.cover_image;
  if (post.image_dir) {
    const dir = path.join(__dirname, '../../', post.image_dir);
    try {
      const file = fs.readdirSync(dir).find((f) => /\.(png|jpe?g|webp|gif)$/i.test(f));
      if (file) return SITE_URL + post.image_dir.replace(/\/?$/, '/') + file;
    } catch (e) { /* ignore */ }
  }
  return DEFAULT_OG_IMAGE;
}

// 路由 → 独立 meta（公司页、工具库、案例、榜单）。表在客户端目录里，前后端共用一份：
// 客户端站内转页也要用同一套 title/canonical（Client/src/utils/seo.js）。
const ROUTE_META_MODULE = path.join(__dirname, '../../Client/src/data/routeMeta.js');
let routeMetaPromise = null;
function loadRouteMetaTable() {
  if (!routeMetaPromise) {
    routeMetaPromise = import(pathToFileURL(ROUTE_META_MODULE).href)
      .then((mod) => mod.ROUTE_META || {})
      .catch((e) => {
        console.error('[seo] routeMeta 加载失败，保持默认 meta:', e.message);
        return {};
      });
  }
  return routeMetaPromise;
}

// 站点名与页面 meta 同源：取 routeMeta 的 /blog 条目，改标题时前后端一起变
async function getSiteTitle() {
  try {
    const table = await loadRouteMetaTable();
    const title = table && table['/blog'] && table['/blog'].title;
    const siteTitle = String(title || '').trim();
    if (!siteTitle) {
      console.warn('[injectSeo] 读取 routeMeta 的 /blog.title 失败，回退默认站点标题');
      return 'woodwhite@blog';
    }
    return siteTitle;
  } catch (e) {
    console.error('[seo] 站点标题读取失败，回退默认值:', e.message);
    return 'woodwhite@blog';
  }
}

// 案例详情 /work/:slug：标题与摘要来自项目档案，单一真源也在客户端数据文件里
const PROJECTS_MODULE = path.join(__dirname, '../../Client/src/data/projects.js');
const COMPANY_URL = (process.env.COMPANY_URL || 'https://woodwhite.top').replace(/\/+$/, '');
let projectsPromise = null;
function loadProjects() {
  if (!projectsPromise) {
    projectsPromise = import(pathToFileURL(PROJECTS_MODULE).href)
      .then((mod) => mod.projects || [])
      .catch((e) => {
        console.error('[seo] projects 加载失败:', e.message);
        return [];
      });
  }
  return projectsPromise;
}

// 命中返回 meta 对象，slug 不存在返回 null（交给默认页面）
async function caseMeta(pathname) {
  const m = pathname.match(/^\/work\/([^/]+)$/);
  if (!m) return null;
  let slug;
  try { slug = decodeURIComponent(m[1]); } catch (e) { return null; }
  const list = await loadProjects();
  const p = list.find((x) => x.slug === slug);
  if (!p) return null;
  const desc = String(p.summary || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  return {
    title: `${p.name} — 案例 · 木白 woodwhite`,
    description: desc || `${p.name}：${p.subtitle}`,
    canonical: `${COMPANY_URL}/work/${encodeURIComponent(p.slug)}`,
  };
}

// 公司页的社交卡片沿用博客模板的 og:site_name，分享出去会显示博客站名，与公司站不符
const COMPANY_NAME = '木白 woodwhite';

// 公司站的结构化数据：一个人接单的实体服务，地址/服务区域来自站点文案
const COMPANY_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'ProfessionalService',
  name: COMPANY_NAME,
  alternateName: 'woodwhite',
  url: COMPANY_URL,
  description: '一个人负责的 AI 应用交付：知识库检索、模型接入、本地推理、带后台的业务系统，从需求做到上线后的巡检。',
  address: {
    '@type': 'PostalAddress',
    addressRegion: '福建省',
    addressLocality: '厦门市',
    addressCountry: 'CN',
  },
  areaServed: [
    { '@type': 'City', name: '厦门' },
    { '@type': 'City', name: '乐清' },
    { '@type': 'City', name: '温州' },
    { '@type': 'Country', name: '中国' },
  ],
  email: '1903784785@qq.com',
  founder: { '@type': 'Person', name: 'WoodWhite', alternateName: '木白' },
  knowsAbout: ['AI 应用', '向量检索', '本地模型推理', 'Vue 3', 'Node.js', 'PostgreSQL'],
  makesOffer: {
    '@type': 'Offer',
    itemOffered: { '@type': 'Service', name: 'AI 应用与系统定制开发' },
  },
};

function companyJsonLdTag() {
  return `<script type="application/ld+json">${JSON.stringify(COMPANY_JSON_LD)}<\/script>`;
}

function applyRouteMeta(html, meta) {
  const t = escapeHtml(meta.title);
  const d = escapeHtml(meta.description);
  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${t}</title>`);
  out = out.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${d}" />`);
  out = out.replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${t}" />`);
  out = out.replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${d}" />`);
  out = out.replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${t}" />`);
  out = out.replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${d}" />`);
  out = out.replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${meta.canonical}" />`);
  out = out.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${meta.canonical}" />`);
  if (String(meta.canonical || '').startsWith(COMPANY_URL)) {
    out = out.replace(/<meta property="og:site_name" content="[^"]*" \/>/, `<meta property="og:site_name" content="${COMPANY_NAME}" />`);
    // 分享卡换成公司站自己的图（模板里默认是博客的 og-default.jpg）
    const ogImage = `${COMPANY_URL}/og-company.jpg`;
    out = out.replace(/<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${ogImage}" />`);
    out = out.replace(/<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${ogImage}" />`);
    out = out.replace('</head>', `  ${companyJsonLdTag()}\n  </head>`);
  }
  return out;
}

async function renderSeoHtml(req, baseHtml) {
  const ROUTE_META = await loadRouteMetaTable();
  const pathname = normalizePath(req.path);
  const routeMeta = ROUTE_META[pathname];
  if (routeMeta) {
    let out = applyRouteMeta(baseHtml, routeMeta);
    // 列表/索引页：给无 JS 的抓取器一份文章链接索引（有 JS 的用户看不到）
    if (INDEX_ROUTES.has(pathname)) {
      out = injectNoscript(out, await indexNoscript(pathname));
    }
    return out;
  }

  const caseInfo = await caseMeta(pathname);
  if (caseInfo) return applyRouteMeta(baseHtml, caseInfo);

  // 系列页：名称就在路径里，不查库也能给出准确标题
  const seriesMatch = req.path.match(/^\/series\/([^/]+)\/?$/);
  if (seriesMatch) {
    let name;
    try { name = decodeURIComponent(seriesMatch[1]); } catch (e) { return baseHtml; }
    return applyRouteMeta(baseHtml, {
      title: `${name} — Series — ${await getSiteTitle()}`,
      description: `Posts in the “${name}” series, ordered by publication date.`,
      canonical: `${SITE_URL}/series/${encodeURIComponent(name)}`,
    });
  }

  // 工具详情：标题带上工具名，和客户端加载后接管的值一致
  const toolMatch = req.path.match(/^\/tools\/([^/]+)\/?$/);
  if (toolMatch) {
    let slug;
    try { slug = decodeURIComponent(toolMatch[1]); } catch (e) { return baseHtml; }
    try {
      const [rows] = await pool.query(
        `SELECT name, tagline_zh, desc_en FROM ai_tools WHERE slug = ? AND status <> 'hidden' LIMIT 1`,
        [slug]
      );
      const tool = rows[0];
      if (tool) {
        return applyRouteMeta(baseHtml, {
          title: `${tool.name} — Tools — ${await getSiteTitle()}`,
          description: tool.tagline_zh || tool.desc_en || `${tool.name}: AI tool details.`,
          canonical: `${SITE_URL}/tools/${encodeURIComponent(slug)}`,
        });
      }
    } catch (e) {
      return baseHtml;
    }
    return baseHtml;
  }

  const m = req.path.match(/^\/post\/([^/]+)\/?$/);
  if (!m) return baseHtml;
  let post;
  try {
    const [rows] = await pool.query(
      `SELECT p.title, p.slug, p.excerpt, p.content, p.cover_image, p.image_dir, p.published_at, u.nickname, u.username
       FROM posts p LEFT JOIN users u ON p.author_id = u.id
       WHERE p.slug = ? AND p.status = 'published' LIMIT 1`, [decodeURIComponent(m[1])]
    );
    post = rows[0];
  } catch (e) {
    return baseHtml;
  }
  if (!post) return baseHtml;
  const clean = (v) => String(v || '').replace(/\s+/g, ' ').trim();
  const t = escapeHtml(clean(post.title));
  const fullTitle = `${t} — ${await getSiteTitle()}`;
  // 正文可能是 uploads 里的 md，也可能在 posts.content；描述去掉 Markdown 标记再截断
  const mdSource = readUploadsMarkdown(post.slug) || post.content || post.excerpt || '';
  const plainExcerpt = stripMd(post.excerpt) || stripMd(mdSource);
  const d = escapeHtml(plainExcerpt.slice(0, 160));
  const canonical = `${SITE_URL}/post/${escapeHtml(post.slug)}`;
  const image = postOgImage(post);
  const ogBody = `<meta property="og:image" content="${image}" />\n    <meta name="twitter:image" content="${image}" />`;
  let html = baseHtml;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${fullTitle}</title>`);
  html = html.replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${d}" />`);
  html = html.replace(/<meta property="og:type" content="[^"]*" \/>/, '<meta property="og:type" content="article" />');
  html = html.replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${fullTitle}" />`);
  html = html.replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${d}" />`);
  html = html.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${canonical}" />`);
  html = html.replace(/<meta name="twitter:card" content="[^"]*" \/>/, '<meta name="twitter:card" content="summary_large_image" />');
  html = html.replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${fullTitle}" />`);
  html = html.replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${d}" />`);
  html = html.replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${canonical}" />`);
  html = html.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${canonical}" />\n    ${ogBody}`);
  // 无 JS 回退：抓取器至少能读到 h1、正文摘要与指向文章自身的链接。
  // 对正常用户隐藏（noscript），不进 #app，因此不影响 SPA 挂载。
  const paragraphs = mdToParagraphs(mdSource, 2000);
  const fallbackParas = paragraphs.length ? paragraphs : (plainExcerpt ? [plainExcerpt] : []);
  const noscript = `<noscript><article><h1>${t}</h1>${
    fallbackParas.map((p) => `<p>${escapeHtml(p)}</p>`).join('')
  }<a href="${postHref(post.slug)}">阅读全文</a></article></noscript>`;
  html = injectNoscript(html, noscript);
  return html;
}

async function hasRouteMeta(pathname) {
  const table = await loadRouteMetaTable();
  if (Object.prototype.hasOwnProperty.call(table, pathname)) return true;
  // 动态博客页：系列名就在路径里；工具名需要 renderSeoHtml 查库
  if (/^\/series\/[^/]+$/.test(pathname) || /^\/tools\/[^/]+$/.test(pathname)) return true;
  return Boolean(await caseMeta(pathname));
}

module.exports = { renderSeoHtml, hasRouteMeta, loadProjects, getSiteTitle };
