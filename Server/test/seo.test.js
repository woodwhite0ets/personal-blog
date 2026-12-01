// SEO 注入的单元测试（对 pool 打桩，不连数据库）
process.env.SITE_URL = 'https://blog.woodwhite.top';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const pool = require('../src/config/db');
const { renderSeoHtml } = require('../src/injectSeo');

// 用真实的前端模板做基线，保证 meta 占位符与生产 dist/index.html 一致
const template = fs.readFileSync(path.join(__dirname, '../../Client/index.html'), 'utf8');

// 站点标题不写死：直接读 routeMeta 的 /blog.title（前后端同一真源）
const ROUTE_META_MODULE = path.join(__dirname, '../../Client/src/data/routeMeta.js');
async function loadRouteMeta() {
  const mod = await import(pathToFileURL(ROUTE_META_MODULE).href);
  return mod.ROUTE_META || {};
}

const BASE = new Date('2024-01-02T00:00:00Z');

test('文章页：标题、去 Markdown 的 description、noscript 的 h1/正文/链接', async () => {
  const content = [
    '## 小标题',
    '',
    '这是**第一段**正文，带 [链接](https://example.com) 和 `code`。',
    '',
    '## 第二节',
    '',
    '第二段内容。',
  ].join('\n');
  pool.query = async () => [[{
    title: '测试文章',
    slug: 'hello',
    excerpt: '**摘要** 里的 # 标记',
    content,
    cover_image: null,
    image_dir: null,
    published_at: BASE,
    nickname: 'n',
    username: 'u',
  }]];

  const html = await renderSeoHtml({ path: '/post/hello' }, template);

  const siteTitle = (await loadRouteMeta())['/blog'].title;
  assert.ok(html.includes(`<title>测试文章 — ${siteTitle}</title>`), '文章页 <title> 未拼接站点标题');

  const desc = html.match(/<meta name="description" content="([^"]*)"/)[1];
  assert.ok(!/[*#`\[\]]/.test(desc), `description 仍含 Markdown 标记: ${desc}`);
  assert.ok(desc.includes('摘要'), 'description 应保留正文文字');

  assert.ok(html.includes('<noscript><article><h1>测试文章</h1>'), '缺少 noscript article/h1');
  assert.ok(html.includes('<p>这是第一段正文，带 链接 和 code。</p>'), '缺少纯文本首段');
  assert.ok(html.includes('<a href="/post/hello">阅读全文</a>'), '缺少阅读全文链接');
  assert.ok(!html.includes('## 小标题'), 'noscript 里残留 Markdown 标题标记');

  // 回退内容在 #app 之外，不影响 SPA 挂载
  assert.ok(html.indexOf('<noscript>') < html.indexOf('<div id="app"></div>'));
});

test('列表/索引页：noscript 列出 owner_blog 口径的已发布文章', async () => {
  const rows = [
    { title: 'A & B', slug: 'a-b', published_at: new Date('2024-03-01T00:00:00Z') },
    { title: '中文标题', slug: '中文', published_at: new Date('2023-05-01T00:00:00Z') },
    { title: '第三篇', slug: 'third', published_at: null },
  ];
  const issued = [];
  pool.query = async (sql) => {
    issued.push(String(sql));
    return [rows];
  };

  const ROUTE_META = await loadRouteMeta();
  // 只测 routeMeta 里真实存在的索引页：/series 要等六点 PR 合并后才出现
  const routes = ['/blog', '/forum', '/archive', '/tags', '/notes', '/cocktails', '/series']
    .filter((r) => ROUTE_META[r]);
  assert.ok(routes.length >= 6, `可测索引页过少: ${routes.join(',')}`);
  for (const route of routes) {
    const html = await renderSeoHtml({ path: route }, template);
    assert.ok(html.includes('<noscript><nav'), `${route} 缺少 noscript nav`);
    const links = html.match(/<a href="\/post\/[^"]*"/g) || [];
    assert.strictEqual(links.length, rows.length, `${route} 文章链接数`);
    assert.ok(!html.includes('/login'), `${route} 不应出现登录页`);
  }

  // /now、/projects 合并 #22 后会被 301 拦走，这里不再注入死代码
  for (const retired of ['/now', '/projects']) {
    if (!ROUTE_META[retired]) continue;
    const html = await renderSeoHtml({ path: retired }, template);
    assert.ok(!html.includes('<noscript'), `${retired} 不应再注入 noscript`);
  }

  // 口径必须是 owner_blog，而不是全部已发布
  assert.ok(issued.length > 0);
  for (const sql of issued) {
    assert.match(sql, /p\.status = 'published' AND p\.post_type = 'blog' AND u\.role = 'admin'/);
  }

  // 标题转义、slug 编码
  const blog = await renderSeoHtml({ path: '/blog' }, template);
  assert.ok(blog.includes('A &amp; B'));
  assert.ok(blog.includes('/post/%E4%B8%AD%E6%96%87'));
  // 归档页按年份分组
  const archive = await renderSeoHtml({ path: '/archive' }, template);
  assert.ok(archive.includes('<h2>2024</h2>'));
  assert.ok(archive.includes('<h2>2023</h2>'));
});

test('数据库不可用：页面仍返回 meta，不注入 noscript', async () => {
  pool.query = async () => { throw new Error('db down'); };
  const html = await renderSeoHtml({ path: '/blog' }, template);
  const siteTitle = (await loadRouteMeta())['/blog'].title;
  assert.ok(!html.includes('<noscript'));
  assert.ok(html.includes(`<title>${siteTitle}</title>`), '/blog 的 title 未随 routeMeta 更新');
  assert.ok(html.includes('<meta name="description"'));
});
