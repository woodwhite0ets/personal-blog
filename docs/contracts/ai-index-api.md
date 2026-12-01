# AI 索引 API 契约 v1

> 状态：定稿（2026-12-01）· 依据：首页/`/ai` 重构口径（负责人已定死）+ 现有服务端实现
> 范围：`GET /api/ai/index`、`GET /api/ai/models` 两个只读接口；本文同时约束全站「模型 / 项目·工具 / AI Daily」三个计数的唯一口径。
> **单一真源**：模型总数 = `Server/src/utils/aiCounts.js` 的 `MODELS_COUNT_SQL`（`SELECT COUNT(DISTINCT model_id) AS c FROM ai_model_catalog`）。该 SQL 同时被 `GET /api/stats` 与本文两个接口使用，任何地方不得另写一套计数。

## 0. 计数口径（定死，禁止混用）

| 计数 | 唯一来源 | SQL / 谓词 | 当前值（2026-12-01） |
|---|---|---|---|
| 模型 | `ai_model_catalog` 全表去重 `model_id` | `SELECT COUNT(DISTINCT model_id) FROM ai_model_catalog`（`MODELS_COUNT_SQL`） | 510 |
| 项目·工具 | `ai_tools` 台账排除隐藏 | `SELECT COUNT(*) FROM ai_tools WHERE status <> 'hidden'`（`TOOLS_COUNT_SQL`） | 560 |
| AI Daily · N | `ai_daily_items` 最新快照 | `snapshot_date = MAX(snapshot_date)` 的行数 | 12 |

规则：

1. **模型计数只认 `MODELS_COUNT_SQL`**，与 `GET /api/stats` 的 `models` 字段是同一条 SQL、同一个数。`/api/ai/models` 的 `total` 也必须是它。
2. **`ai_model_catalog` 是按日快照表**（`UNIQUE(snapshot_date, model_id)`，每日覆盖当日快照）。全表 `COUNT(DISTINCT model_id)` 是「历史收录过的不同模型数」，可能大于最新一天快照的行数；这是有意为之——目录必须能看到全部 510 条，而不是只看最新快照。
3. **`/api/ai-daily/models` 的 478 不参与计数、不与 510 并列**。它只覆盖「最新快照日」的模型（当前 2026-11-18 快照 = 478 条），是「精选」块的取数接口；前端展示时必须标注快照日期，不得把它当作模型总数，也不得与 `/api/ai/models` 的 `total` 做对比或相加。
4. **工具目录计数不并入 AI Daily**。`/api/ai/index` 的 `daily` 只是「AI Daily · N」标注（最新快照日 + 当日条数），不得计入 `groups[tools].count`，工具计数也不得包含隐藏条目（`status = 'hidden'`）。
5. 三个计数各自独立，**禁止互相换算、求和、去重合并**。

## 1. 页面 → 接口映射

| 页面元素 | 调用 | 用到的字段 |
|---|---|---|
| `/ai` 分组入口「模型 510 / 项目·工具 560」 | `GET /api/ai/index` | `groups[].key/label/count/href` |
| `/ai` 页头「AI Daily · 12」 | `GET /api/ai/index` | `daily.date/daily.count` |
| `/ai` 索引更新时间 | `GET /api/ai/index` | `updated_at` |
| `/ai/models` 模型目录列表 / 分页 | `GET /api/ai/models?page=&perPage=` | `items[]`、`total/page/perPage/totalPages` |
| `/ai/tools` 项目·工具列表 | 现有 `GET /api/ai-tools`（本契约不改） | — |
| 首页 AI 精选（可选） | 现有 `GET /api/ai-daily/models` | 必须展示其返回的 `date`（快照日期） |

## 2. `GET /api/ai/index`

返回 AI 索引的分组元数据与计数，供 `/ai` 页面渲染。无参数。

### 2.1 响应

```json
{
  "groups": [
    { "key": "models", "label": "模型", "count": 510, "href": "/ai/models" },
    { "key": "tools", "label": "项目·工具", "count": 560, "href": "/ai/tools" }
  ],
  "daily": { "date": "2026-12-01", "count": 12 },
  "updated_at": "2026-12-01T03:00:00.000Z"
}
```

### 2.2 字段表

| 字段 | 类型 | 说明 |
|---|---|---|
| `groups` | array | 固定两项、固定顺序：`models` 在前，`tools` 在后 |
| `groups[].key` | string | `"models"` / `"tools"`，前端路由与筛选的稳定键 |
| `groups[].label` | string | 展示名：`"模型"` / `"项目·工具"` |
| `groups[].count` | integer | 按 §0 口径：`models` = `MODELS_COUNT_SQL`；`tools` = `TOOLS_COUNT_SQL` |
| `groups[].href` | string | 前端路由：`"/ai/models"` / `"/ai/tools"`（不是 API 路径） |
| `daily` | object | AI Daily 标注，单独字段，**不等于** `ai_tools` 计数 |
| `daily.date` | string \| null | 最新快照日 `YYYY-MM-DD`；`ai_daily_items` 为空时 `null` |
| `daily.count` | integer | 该快照日的 `ai_daily_items` 行数；无快照时为 `0` |
| `updated_at` | string \| null | 索引最近变动时间（ISO 8601，UTC）。取 `ai_tools.updated_at`、`ai_model_catalog.created_at`、`ai_daily_items.created_at` 三者最大值；三表均空时 `null` |

### 2.3 实现约束

- `groups[].count` 的 SQL 必须来自 `Server/src/utils/aiCounts.js`；`/api/stats` 的 `models` / `tools` 也复用同一常量。
- `daily` 只做 `GROUP BY snapshot_date ORDER BY snapshot_date DESC LIMIT 1` 取最新一天，不跨日累加。
- 接口只读、无副作用；单次请求固定 4 条查询，不与页面其他接口共享状态。
- 无数据时仍返回两个分组（计数可为 0），不返回 404。

## 3. `GET /api/ai/models`

分页返回 `ai_model_catalog` 全量模型目录（每个不同 `model_id` 一条），保证 510 条都能翻到。

### 3.1 请求参数

| 参数 | 类型 | 默认 | 规则 |
|---|---|---|---|
| `page` | integer | `1` | 非整数 / `< 1` 时回落 `1`；超过 `totalPages` 时返回空 `items`，`total`/`totalPages` 不变 |
| `perPage` | integer | `50` | 非整数 / `< 1` 时回落 `50`；大于 `200` 时按 `200` 处理 |

### 3.2 响应

```json
{
  "items": [
    {
      "model_id": "openai/gpt-4o",
      "name": "GPT-4o",
      "context_length": 128000,
      "price_prompt_per_m": 2.5,
      "price_completion_per_m": 10,
      "modality": "text+image->text",
      "released_on": "2024-05-13",
      "snapshot_date": "2026-12-01"
    }
  ],
  "total": 510,
  "page": 1,
  "perPage": 50,
  "totalPages": 11
}
```

### 3.3 字段表（全部取自 `ai_model_catalog` 实际列，不造字段）

| 字段 | 类型 | 说明 |
|---|---|---|
| `items` | array | 当前页条目 |
| `items[].model_id` | string | OpenRouter 模型 ID；`provider` 是 `model_id` 中 `/` 之前的前缀（如 `openai`），**表里没有独立 provider 列，接口不虚构** |
| `items[].name` | string | 展示名 |
| `items[].context_length` | integer | 上下文长度（token） |
| `items[].price_prompt_per_m` | number \| null | 输入价格（USD / 1M tokens）；表里为 `NULL` 时返回 `null` |
| `items[].price_completion_per_m` | number \| null | 输出价格（USD / 1M tokens）；`NULL` 时返回 `null` |
| `items[].modality` | string | 模态，如 `text->text` |
| `items[].released_on` | string \| null | 发布日期 `YYYY-MM-DD` |
| `items[].snapshot_date` | string | 该条数据取自哪一天快照 `YYYY-MM-DD` |
| `total` | integer | `MODELS_COUNT_SQL` 的结果（全表 `COUNT(DISTINCT model_id)`），与 `/api/stats.models` 同值 |
| `page` | integer | 实际生效的页码 |
| `perPage` | integer | 实际生效的每页条数 |
| `totalPages` | integer | `Math.ceil(total / perPage)`；`total = 0` 时为 `0` |

### 3.4 取数规则

- **每个 `model_id` 只出现一次**：取该模型 `MAX(snapshot_date)` 的那一行（`(snapshot_date, model_id)` 唯一，故行数恰为 `total`）。
- 排序：`model_id ASC`（稳定，分页不重不漏）。
- 某模型已从最新一日快照消失时仍会返回（取它最后出现的快照），因此 `items` 总量始终等于 `total`。
- `total` 与 `items` 分别查询：`total` 来自 `MODELS_COUNT_SQL`，列表来自上述去重查询；两者的模型集合一致。
- 无数据：`{ "items": [], "total": 0, "page": 1, "perPage": 50, "totalPages": 0 }`。

## 4. 依赖的现有接口

| 接口 | 关系 |
|---|---|
| `GET /api/stats` | `models` / `tools` 与本契约共用 `aiCounts.js` 常量；数字必须一致 |
| `GET /api/ai-tools` | `/ai/tools` 列表数据源；本契约不改变其行为 |
| `GET /api/ai-daily/latest` | 首页 AI Daily 简讯；`daily.date` 与其 `date` 同源（`MAX(snapshot_date)`） |
| `GET /api/ai-daily/models` | 「精选」块取数，按快照日返回（当前 2026-11-18 快照 = 478 条）；**不参与计数**，前端必须标注其 `date` |

## 5. 路由约定

- `/tools/:slug` **保持不变、不重定向**（现有工具详情链接继续有效）。
- 仅 `/tools → /ai` 做 301，由另一个 PR（`feat/blog-home-6point` 的 `/ai` 路由）负责；本 PR 不涉及前端路由。
- **合并顺序**：本 PR 需在 `feat/blog-home-6point`（提供 `/ai` 页面）之后合并，否则 `/tools → /ai` 的 301 会落到不存在的页面。

## 6. 给 QA 的验收点

1. `GET /api/stats` 的 `models`、`GET /api/ai/index` 的 `groups[models].count`、`GET /api/ai/models` 的 `total` 三者在同一时刻完全相等（当前 510）。
2. `GET /api/ai/models?perPage=200` 时 `totalPages = ceil(510 / 200) = 3`；逐页翻完累计 510 条且 `model_id` 无重复（集合大小 = 510）。
3. `perPage`：`999 → 200`、`0 / -1 / abc → 50`；`page`：`0 / -1 / abc → 1`；`page` 超界 → `items = []` 且 `total` 不变。
4. `groups[tools].count` = `SELECT COUNT(*) FROM ai_tools WHERE status <> 'hidden'`（当前 560）；`daily.count` 不计入该值。
5. `daily.date` = `ai_daily_items` 的 `MAX(snapshot_date)`，`daily.count` = 该日行数（当前 12）；无快照时 `{date:null,count:0}`。
6. 前端展示 `/api/ai-daily/models` 时必须带其响应 `date`（2026-11-18 快照）；不把 478 与 510 并列。
7. `/api/ai/index` 无数据环境不报错：两个分组计数为 0，`daily = {date:null,count:0}`，`updated_at` 可为 `null`。

## 7. 影响面与回滚

- 新增：`Server/src/routes/aiIndex.js`、`Server/src/utils/aiCounts.js`、本契约、测试；`Server/src/index.js` 挂载 `/api/ai` 并让 `/api/stats` 复用 `aiCounts.js` 常量（SQL 文本不变）。
- 不变：`/api/ai-daily/*`、`/api/ai-tools/*`、`/api/stats` 的响应形状与数值；`/tools/:slug` 与前端路由。
- 回滚：新增文件整体回退即可；`/api/stats` 只是把原 SQL 字面量换成等价常量，回退 `Server/src/index.js` 一处恢复。
