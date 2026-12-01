const express = require('express');
const defaultPool = require('../config/db');
const { MODELS_COUNT_SQL, TOOLS_COUNT_SQL } = require('../utils/aiCounts');

// ====== AI 索引（/ai 页面）======
// 口径见 docs/contracts/ai-index-api.md：模型计数与 /api/stats 复用同一条 SQL；
// /api/ai-daily/models 的 478 是快照精选，不参与这里的任何计数。

const DEFAULT_PAGE = 1;
const DEFAULT_PER_PAGE = 50;
const MAX_PER_PAGE = 200;

// 每个 model_id 只取它最后一次出现的快照（(snapshot_date, model_id) 唯一）。
// 这样即使某模型已从最新一日快照消失，目录里仍能看到它，总行数恰为 MODELS_COUNT_SQL。
const MODEL_LIST_SQL = `
  SELECT c.model_id, c.name, c.context_length,
         c.price_prompt_per_m, c.price_completion_per_m,
         c.modality, c.released_on, c.snapshot_date
    FROM ai_model_catalog c
    JOIN (
      SELECT model_id, MAX(snapshot_date) AS latest
        FROM ai_model_catalog
       GROUP BY model_id
    ) m ON m.model_id = c.model_id AND m.latest = c.snapshot_date
   ORDER BY c.model_id ASC
   LIMIT ? OFFSET ?`;

// 最新快照日 + 当日条数（AI Daily · N 标注，不并入工具计数）
const DAILY_LATEST_SQL = `
  SELECT snapshot_date AS date, COUNT(*) AS c
    FROM ai_daily_items
   GROUP BY snapshot_date
   ORDER BY snapshot_date DESC
   LIMIT 1`;

// 索引最近变动时间：三张来源表的最大写入时间
const INDEX_UPDATED_AT_SQL = `
  SELECT MAX(t) AS updated_at FROM (
    SELECT MAX(updated_at) AS t FROM ai_tools
    UNION ALL SELECT MAX(created_at) FROM ai_model_catalog
    UNION ALL SELECT MAX(created_at) FROM ai_daily_items
  ) u`;

function toPositiveInt(raw, fallback) {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function parsePaging(query = {}) {
  const page = toPositiveInt(query.page, DEFAULT_PAGE);
  const perPage = Math.min(toPositiveInt(query.perPage, DEFAULT_PER_PAGE), MAX_PER_PAGE);
  return { page, perPage, offset: (page - 1) * perPage };
}

const numOrNull = (v) => (v === null || v === undefined ? null : Number(v));

// DATE 列在 db pool 里按字符串返回；这里兼作 Date 兜底
function toDateOnly(v) {
  if (!v) return null;
  return v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10);
}

// 只暴露表里真实存在的列；价格 DECIMAL 由驱动返回字符串，这里统一成 number|null。
function shapeModel(row) {
  return {
    model_id: row.model_id,
    name: row.name,
    context_length: Number(row.context_length) || 0,
    price_prompt_per_m: numOrNull(row.price_prompt_per_m),
    price_completion_per_m: numOrNull(row.price_completion_per_m),
    modality: row.modality || '',
    released_on: toDateOnly(row.released_on),
    snapshot_date: toDateOnly(row.snapshot_date),
  };
}

function toIso(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toISOString();
}

async function getIndex(pool) {
  const [[models]] = await pool.query(MODELS_COUNT_SQL);
  const [[tools]] = await pool.query(TOOLS_COUNT_SQL);
  const [[daily]] = await pool.query(DAILY_LATEST_SQL);
  const [[meta]] = await pool.query(INDEX_UPDATED_AT_SQL);

  return {
    groups: [
      { key: 'models', label: '模型', count: Number(models && models.c) || 0, href: '/ai/models' },
      { key: 'tools', label: '项目·工具', count: Number(tools && tools.c) || 0, href: '/ai/tools' },
    ],
    daily: {
      date: toDateOnly(daily && daily.date),
      count: daily ? Number(daily.c) || 0 : 0,
    },
    updated_at: toIso(meta && meta.updated_at),
  };
}

async function listModels(pool, query = {}) {
  const { page, perPage, offset } = parsePaging(query);
  // total 必须与 /api/stats 的 models 同一条 SQL、同一个数
  const [[tot]] = await pool.query(MODELS_COUNT_SQL);
  const total = Number(tot && tot.c) || 0;
  const [rows] = await pool.query(MODEL_LIST_SQL, [perPage, offset]);

  return {
    items: rows.map(shapeModel),
    total,
    page,
    perPage,
    totalPages: Math.ceil(total / perPage),
  };
}

function createRouter(pool = defaultPool) {
  const router = express.Router();

  router.get('/index', async (req, res) => {
    try {
      res.json(await getIndex(pool));
    } catch (err) {
      console.error('ai index error:', err);
      res.status(500).json({ message: 'internal server error' });
    }
  });

  router.get('/models', async (req, res) => {
    try {
      res.json(await listModels(pool, req.query));
    } catch (err) {
      console.error('ai models error:', err);
      res.status(500).json({ message: 'internal server error' });
    }
  });

  return router;
}

module.exports = createRouter(defaultPool);
module.exports.createRouter = createRouter;
module.exports.getIndex = getIndex;
module.exports.listModels = listModels;
module.exports.parsePaging = parsePaging;
module.exports.shapeModel = shapeModel;
module.exports.MODELS_COUNT_SQL = MODELS_COUNT_SQL;
module.exports.TOOLS_COUNT_SQL = TOOLS_COUNT_SQL;
module.exports.MODEL_LIST_SQL = MODEL_LIST_SQL;
module.exports.DAILY_LATEST_SQL = DAILY_LATEST_SQL;
module.exports.INDEX_UPDATED_AT_SQL = INDEX_UPDATED_AT_SQL;
