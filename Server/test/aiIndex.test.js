const test = require('node:test');
const assert = require('node:assert');
const {
  getIndex,
  listModels,
  parsePaging,
  shapeModel,
  MODELS_COUNT_SQL,
  TOOLS_COUNT_SQL,
  MODEL_LIST_SQL,
  DAILY_LATEST_SQL,
  INDEX_UPDATED_AT_SQL,
} = require('../src/routes/aiIndex');

// 打桩的 mysql2 pool.query：按 SQL 文本返回 [rows, fields]，并记录每次调用
function stubPool(handlers) {
  const calls = [];
  return {
    calls,
    async query(sql, params) {
      const text = String(sql);
      calls.push({ sql: text, params });
      for (const [match, result] of handlers) {
        const hit = typeof match === 'string' ? text === match : match.test(text);
        if (hit) {
          const value = typeof result === 'function' ? result(params) : result;
          return [value, []];
        }
      }
      throw new Error(`unexpected SQL: ${text}`);
    },
  };
}

test('模型计数 SQL 与 /api/stats 同一条：COUNT(DISTINCT model_id)', () => {
  assert.equal(MODELS_COUNT_SQL, 'SELECT COUNT(DISTINCT model_id) AS c FROM ai_model_catalog');
  assert.match(MODELS_COUNT_SQL, /COUNT\(DISTINCT model_id\)/);
  // 工具计数必须排除隐藏条目；AI Daily 不参与
  assert.match(TOOLS_COUNT_SQL, /status <> 'hidden'/);
  assert.doesNotMatch(TOOLS_COUNT_SQL, /ai_daily_items/);
});

test('分页参数：默认值、非法回落、perPage 上限 200', () => {
  assert.deepEqual(parsePaging({}), { page: 1, perPage: 50, offset: 0 });
  assert.deepEqual(parsePaging({ page: '2', perPage: '20' }), { page: 2, perPage: 20, offset: 20 });
  assert.deepEqual(parsePaging({ page: '3', perPage: '200' }), { page: 3, perPage: 200, offset: 400 });
  // 超上限夹到 200；0 / 负数 / 非数字回落默认
  assert.deepEqual(parsePaging({ page: '0', perPage: '999' }), { page: 1, perPage: 200, offset: 0 });
  assert.deepEqual(parsePaging({ page: '-3', perPage: '0' }), { page: 1, perPage: 50, offset: 0 });
  assert.deepEqual(parsePaging({ page: 'abc', perPage: '-1' }), { page: 1, perPage: 50, offset: 0 });
});

test('listModels：total 来自 stats 同一条 SQL，返回分页元数据', async () => {
  const rows = [
    {
      model_id: 'openai/gpt-4o',
      name: 'GPT-4o',
      context_length: 128000,
      price_prompt_per_m: '2.5000',
      price_completion_per_m: '10.0000',
      modality: 'text+image->text',
      released_on: '2024-05-13',
      snapshot_date: '2026-12-01',
    },
  ];
  const pool = stubPool([
    [MODELS_COUNT_SQL, [{ c: 510 }]],
    [MODEL_LIST_SQL, rows],
  ]);

  const out = await listModels(pool, {});
  assert.equal(pool.calls[0].sql, MODELS_COUNT_SQL);
  assert.equal(pool.calls[1].sql, MODEL_LIST_SQL);
  assert.deepEqual(pool.calls[1].params, [50, 0]);
  assert.equal(out.total, 510);
  assert.equal(out.page, 1);
  assert.equal(out.perPage, 50);
  assert.equal(out.totalPages, 11);
  assert.deepEqual(out.items[0], {
    model_id: 'openai/gpt-4o',
    name: 'GPT-4o',
    context_length: 128000,
    price_prompt_per_m: 2.5,
    price_completion_per_m: 10,
    modality: 'text+image->text',
    released_on: '2024-05-13',
    snapshot_date: '2026-12-01',
  });
});

test('listModels：perPage 500 夹到 200，offset 随页码推进', async () => {
  const pool = stubPool([
    [MODELS_COUNT_SQL, [{ c: 510 }]],
    [MODEL_LIST_SQL, []],
  ]);

  const out = await listModels(pool, { page: '3', perPage: '500' });
  assert.deepEqual(pool.calls[1].params, [200, 400]);
  assert.equal(out.perPage, 200);
  assert.equal(out.totalPages, 3);
});

test('listModels：页码超界返回空 items，total/totalPages 不变', async () => {
  const pool = stubPool([
    [MODELS_COUNT_SQL, [{ c: 510 }]],
    [MODEL_LIST_SQL, []],
  ]);

  const out = await listModels(pool, { page: '99', perPage: '50' });
  assert.deepEqual(pool.calls[1].params, [50, 4900]);
  assert.deepEqual(out.items, []);
  assert.equal(out.total, 510);
  assert.equal(out.totalPages, 11);
});

test('listModels：无数据时 total=0、totalPages=0', async () => {
  const pool = stubPool([
    [MODELS_COUNT_SQL, [{ c: 0 }]],
    [MODEL_LIST_SQL, []],
  ]);

  const out = await listModels(pool, {});
  assert.deepEqual(out, { items: [], total: 0, page: 1, perPage: 50, totalPages: 0 });
});

test('列表 SQL：每个 model_id 取最后一次快照，排序稳定', () => {
  assert.match(MODEL_LIST_SQL, /MAX\(snapshot_date\)/);
  assert.match(MODEL_LIST_SQL, /GROUP BY model_id/);
  assert.match(MODEL_LIST_SQL, /ORDER BY c\.model_id ASC/);
  assert.match(MODEL_LIST_SQL, /LIMIT \? OFFSET \?/);
});

test('shapeModel：价格转 number|null，空字段不造值', () => {
  assert.deepEqual(shapeModel({
    model_id: 'x/y',
    name: 'Y',
    context_length: '4096',
    price_prompt_per_m: null,
    price_completion_per_m: '0.0000',
    modality: null,
    released_on: null,
    snapshot_date: '2026-11-18',
  }), {
    model_id: 'x/y',
    name: 'Y',
    context_length: 4096,
    price_prompt_per_m: null,
    price_completion_per_m: 0,
    modality: '',
    released_on: null,
    snapshot_date: '2026-11-18',
  });
});

test('getIndex：groups 计数分别来自 models / tools 两条 SQL，daily 单独不并入', async () => {
  const pool = stubPool([
    [MODELS_COUNT_SQL, [{ c: 510 }]],
    [TOOLS_COUNT_SQL, [{ c: 560 }]],
    [DAILY_LATEST_SQL, [{ date: '2026-12-01', c: 12 }]],
    [INDEX_UPDATED_AT_SQL, [{ updated_at: new Date('2026-12-01T03:00:00Z') }]],
  ]);

  const out = await getIndex(pool);
  assert.deepEqual(out.groups, [
    { key: 'models', label: '模型', count: 510, href: '/ai/models' },
    { key: 'tools', label: '项目·工具', count: 560, href: '/ai/tools' },
  ]);
  assert.deepEqual(out.daily, { date: '2026-12-01', count: 12 });
  assert.equal(out.updated_at, '2026-12-01T03:00:00.000Z');
  // daily 是独立标注：工具计数仍是 560，没有被加上 12
  assert.equal(out.groups[1].count, 560);
  // 计数查询顺序与来源
  assert.deepEqual(pool.calls.map((c) => c.sql), [
    MODELS_COUNT_SQL,
    TOOLS_COUNT_SQL,
    DAILY_LATEST_SQL,
    INDEX_UPDATED_AT_SQL,
  ]);
});

test('getIndex：无数据时计数归零、daily 为空、updated_at 为 null', async () => {
  const pool = stubPool([
    [MODELS_COUNT_SQL, [{ c: 0 }]],
    [TOOLS_COUNT_SQL, [{ c: 0 }]],
    [DAILY_LATEST_SQL, []],
    [INDEX_UPDATED_AT_SQL, [{ updated_at: null }]],
  ]);

  const out = await getIndex(pool);
  assert.deepEqual(out, {
    groups: [
      { key: 'models', label: '模型', count: 0, href: '/ai/models' },
      { key: 'tools', label: '项目·工具', count: 0, href: '/ai/tools' },
    ],
    daily: { date: null, count: 0 },
    updated_at: null,
  });
});
