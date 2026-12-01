// SEO 注入与 sitemap 的单元测试（对 pool 打桩，不连数据库）
process.env.SITE_URL = 'https://blog.woodwhite.top';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const pool = require('../src/config/db');
const { renderSeoHtml } = require('../src/injectSeo');
const seo = require('../src/routes/seo');

// 用真实的前端模板做基线，保证 meta 占位符与生产 dist/index.html 一致
const template = fs.readFileSync(path.join(__dirname, '../../Client/index.html'), 'utf8');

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

  assert.match(html, /<title>测试文章 — woodwhite 的博客<\/title>/);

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

  const routes = ['/blog', '/forum', '/archive', '/tags', '/notes', '/now', '/projects', '/cocktails'];
  for (const route of routes) {
    const html = await renderSeoHtml({ path: route }, template);
    assert.ok(html.includes('<noscript><nav'), `${route} 缺少 noscript nav`);
    const links = html.match(/<a href="\/post\/[^"]*"/g) || [];
    assert.strictEqual(links.length, rows.length, `${route} 文章链接数`);
    assert.ok(!html.includes('/login'), `${route} 不应出现登录页`);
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
  assert.ok(!html.includes('<noscript'));
  assert.match(html, /<title>woodwhite 的博客<\/title>/);
  assert.ok(html.includes('<meta name="description"'));
});

test('sitemap：补全静态公开路由，文章条目带 lastmod', async () => {
  pool.query = async () => [[
    {
      slug: 'older',
      published_at: new Date('2023-12-31T00:00:00Z'),
      updated_at: new Date('2024-02-02T00:00:00Z'),
    },
    {
      slug: 'fresh',
      published_at: new Date('2024-06-01T00:00:00Z'),
      updated_at: null,
    },
  ]];

  const xml = await seo.blogSitemapXml();

  for (const p of ['/blog', '/forum', '/archive', '/tags', '/notes', '/now',
    '/about', '/projects', '/tools', '/ai-daily', '/cocktails']) {
    assert.ok(xml.includes(`<loc>https://blog.woodwhite.top${p}</loc>`), `缺少静态路由 ${p}`);
  }
  // 不存在列表页的路由不应出现
  assert.ok(!xml.includes('https://blog.woodwhite.top/series</loc>'));
  // 登录/后台不收录
  for (const p of ['/login', '/editor', '/admin', '/RegisterPage']) {
    assert.ok(!xml.includes(`https://blog.woodwhite.top${p}</loc>`), `不应收录 ${p}`);
  }

  assert.ok(xml.includes('<loc>https://blog.woodwhite.top/post/older</loc>'));
  assert.ok(xml.includes('<lastmod>2024-02-02</lastmod>'), '更新时间应优先作为 lastmod');
  assert.ok(xml.includes('<lastmod>2024-06-01</lastmod>'), '无更新时间应退回发布时间');
});
