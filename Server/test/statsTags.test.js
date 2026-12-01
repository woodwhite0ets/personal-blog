const test = require('node:test');
const assert = require('node:assert');
const { once } = require('node:events');
const { generateKeyPairSync } = require('node:crypto');

// index.js 会加载鉴权中间件，其模块顶层要求 RS256 密钥对；测试用临时密钥，不碰生产。
if (!process.env.JWT_PRIVATE_KEY || !process.env.JWT_PUBLIC_KEY) {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  process.env.JWT_PRIVATE_KEY = privateKey.export({ type: 'pkcs1', format: 'pem' });
  process.env.JWT_PUBLIC_KEY = publicKey.export({ type: 'spki', format: 'pem' });
}

// 必须先打桩再加载 app：index.js 在模块顶层持有 config/db 的 pool 引用。
const db = require('../src/config/db');

const calls = [];

// 按 SQL 文本返回 [rows, fields]，并记录每次调用（不连数据库）。
function stubPool() {
  db.query = async (sql, params) => {
    const text = String(sql);
    calls.push({ sql: text, params });

    // /api/tags?type=owner_blog：返回 7 条真实可点的主题
    if (/^SELECT t\.name/.test(text)) {
      return [Array.from({ length: 7 }, (_, i) => ({
        name: `tag-${i}`, slug: `tag-${i}`, post_count: 1,
      })), []];
    }
    // /api/stats.tags 新口径：只算能挂到「站长已发布博客」的标签
    if (/^SELECT COUNT\(DISTINCT t\.id\)/.test(text)) return [[{ c: 7 }], []];
    if (/FROM comments c JOIN posts p/.test(text)) return [[{ c: 3 }], []];
    if (/FROM posts p JOIN users u/.test(text)) return [[{ c: 17 }], []];
    if (/SUM\(p\.views\)/.test(text)) return [[{ v: 1000 }], []];
    if (/FROM posts WHERE status/.test(text)) return [[{ c: 17 }], []];
    if (/SUM\(views\)/.test(text)) return [[{ v: 1000 }], []];
    if (/DATE_FORMAT/.test(text)) return [[], []];
    if (/MAX\(snapshot_date\)/.test(text)) return [[{ d: '2026-12-01' }], []];
    if (/ai_model_catalog/.test(text)) return [[{ c: 510 }], []];
    if (/ai_tools/.test(text)) return [[{ c: 560 }], []];
    throw new Error(`unexpected SQL: ${text}`);
  };
}

// 取 FROM tags t … 到 GROUP BY（没有则到结尾）的片段，用来断言两处同源。
function tagsScopeOf(sql) {
  const start = sql.indexOf('FROM tags t');
  assert.notEqual(start, -1, `SQL 中没有标签口径片段: ${sql}`);
  const end = sql.indexOf('GROUP BY');
  return sql.slice(start, end === -1 ? undefined : end).replace(/\s+/g, ' ').trim();
}

test('stats.tags 与 /api/tags?type=owner_blog 同源（owner_blog 口径）', async () => {
  stubPool();
  const app = require('../src/index');

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const getJson = async (path) => {
    const r = await fetch(base + path);
    assert.equal(r.status, 200, `${path} -> ${r.status}`);
    return r.json();
  };

  try {
    calls.length = 0;
    const stats = await getJson('/api/stats');
    const statsOwner = await getJson('/api/stats?scope=owner_blog');
    const tagsRes = await getJson('/api/tags?type=owner_blog');

    const statsTagsCalls = calls.filter(c => /^SELECT COUNT\(DISTINCT t\.id\)/.test(c.sql));
    const tagsList = calls.find(c => /^SELECT t\.name/.test(c.sql));

    // 两次 /api/stats 都必须走新 SQL（scope 不影响 tags 口径）
    assert.equal(statsTagsCalls.length, 2);
    assert.ok(tagsList, '/api/tags?type=owner_blog 必须查询标签列表');

    const statsTags = statsTagsCalls[0];
    // 不再按全表 tags 计数；必须是 owner_blog 谓词
    assert.doesNotMatch(statsTags.sql, /COUNT\(\*\) AS c FROM tags/);
    assert.match(statsTags.sql, /p\.status = 'published'/);
    assert.match(statsTags.sql, /p\.post_type = 'blog'/);
    assert.match(statsTags.sql, /u\.role = 'admin'/);
    assert.deepEqual(statsTags.params, []);

    // 同源：stats 计数与标签列表共用逐字相同的 FROM/WHERE 片段
    assert.equal(tagsScopeOf(statsTags.sql), tagsScopeOf(tagsList.sql));

    // 线上口径：7 条可点主题；列表长度与统计数字一致
    assert.equal(stats.tags, 7);
    assert.equal(statsOwner.tags, 7);
    assert.equal(tagsRes.tags.length, stats.tags);
    // 同一响应的其它字段保持原口径
    assert.equal(stats.posts, 17);
    assert.equal(stats.models, 510);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
