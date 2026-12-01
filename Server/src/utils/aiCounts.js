// AI 索引计数的唯一真源。
// /api/stats 与 /api/ai/* 必须复用这两个常量，禁止在路由里另写计数 SQL。
// 口径与「禁止混用」说明见 docs/contracts/ai-index-api.md §0。

// 模型：ai_model_catalog 全表去重 model_id（含历史快照），当前 510。
// 注意：这是「历史收录过的不同模型数」，不是最新一日快照的行数。
const MODELS_COUNT_SQL = 'SELECT COUNT(DISTINCT model_id) AS c FROM ai_model_catalog';

// 项目·工具：ai_tools 台账排除隐藏条目，当前 560。
// AI Daily 条数不得计入此值。
const TOOLS_COUNT_SQL = "SELECT COUNT(*) AS c FROM ai_tools WHERE status <> 'hidden'";

module.exports = { MODELS_COUNT_SQL, TOOLS_COUNT_SQL };
