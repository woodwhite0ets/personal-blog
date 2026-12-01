# 博客首页 API 契约 v1

> 状态：草案（待负责人拍板编号）· 更新于 2026-12-01
> 依据：重设计规格 v1 §3/§4 + 现有服务端实现（含 PR #13 与本契约 PR）。首页只读，无写操作，无状态迁移。
> **单一真源**：`Server/src/utils/postScope.js` 的 `OWNER_BLOG_CONDITION` / `OWNER_BLOG_PARAMS`。任何「站长已发布博客」的 SQL 都必须复用它，禁止在各处重抄谓词。
> **分工**：模型 / 交互规格归负责人（item 24）；本文只约束 API 口径、参数与响应形状。

## 0. 两个口径

| 口径 | WHERE | 含义 |
|---|---|---|
| `owner_blog` | `p.status = 'published' AND p.post_type = 'blog' AND u.role = 'admin'`（`u` = posts.author_id 对应用户） | 站长已发布的博客。首页 / 归档 / 热门 / 「已发布 N 篇」/ 系列聚合 / 站点统计统一用这个 |
| `generic` | 仅 `p.status = 'published'`，可再叠加 `p.post_type` | 全作者的已发布文章（含论坛帖）。旧接口默认行为，保持不变。注意 `/api/tags` 单独传 `post_type` 时不限定状态（见 §3） |

两者**不等价**：generic 会算进非站长（author/reader）发布的 blog 帖，也会算进站长的论坛帖；`owner_blog` 两者都排除。管理员把他人论坛帖改成 blog 时，generic 口径会偏，`owner_blog` 不会。

## 1. 页面 → 接口映射

| 首页板块（规格 v1 §3） | 调用 | 用到的字段 |
|---|---|---|
| Hero + 最新文章 3–6 篇 | `GET /api/posts?type=owner_blog&sort=latest&perPage=6`（一次请求同时供 hero 与列表） | `posts[].title/slug/excerpt/date/cover_image/series/read_time/is_pinned`；`total/totalPages/page/perPage` |
| 专题 / 系列 | `GET /api/series?type=owner_blog` | `series[].name/post_count`；`total/truncated` |
| 写作方向（标签 top 6–8） | `GET /api/tags?type=owner_blog`（本 PR 新增） | `tags[].name/slug/post_count` |
| 今日 AI 榜单 | `GET /api/ai-daily/latest?limit=3` | `date`；`items[].rank/name/repo/url/desc_zh/language/star_gain/tool_slug` |
| 工具库精选 6 个 | `GET /api/ai-tools?mode=featured&limit=6` | `items[]/total/categories` |
| 运行事实窄带 | `GET /api/stats?scope=owner_blog` | `posts/views/comments/uptimeDays/lastDaily`；`tags` 与 `GET /api/tags?type=owner_blog` 同源（见 §2.4.1） |
| 关于入口 / 导航 | 前端静态路由 `/about`、`/forum`、`/tools` | — |

**「已发布 N 篇」只用** `GET /api/posts?type=owner_blog` 的 `total`（与 `GET /api/authors?type=owner_blog` 的 `total_published` 同源），**不得**用 `stats.posts`（无 `scope` 时为 generic 口径）或前端自算。

## 2. 接口响应形状（以当前实现为准）

### 2.1 `GET /api/posts`

响应字段是 **`posts`**（不是 `items`）：

```json
{
  "posts": [
    {
      "id": 1, "title": "…", "slug": "…", "excerpt": "…", "cover_image": null,
      "is_pinned": 0, "status": "published", "post_type": "blog", "series": "…",
      "read_time": "5 min", "date": "2026-12-01", "views": 0,
      "author": { "username": "…", "nickname": "…", "avatar": null },
      "tags": [{ "name": "…", "slug": "…" }], "tag": "…",
      "like_count": 0, "comment_count": 0, "user_liked": false
    }
  ],
  "page": 1, "perPage": 6, "totalPages": 3, "total": 17
}
```

- `type=owner_blog`：强制 `status=published`，忽略请求里的 `status` 参数；与 `/api/series`、`/api/stats`、`/api/tags` 的 owner_blog 同源。
- 其它 `type`：`blog` / `forum` 按类型过滤；`owner` 是首页旧口径（站长的 blog + forum，含论坛）；无参为全部已发布。
- `perPage`：正整数 1–50，默认 10，非法值回落 10；`page>=1`。超界页返回空 `posts`，`total`/`totalPages` 不变。
- `sort=popular`：`views DESC, published_at DESC`，置顶不前置；`is_pinned` 只作展示字段。`sort=latest`（默认）按 `is_pinned DESC, published_at DESC`。

### 2.2 `GET /api/series`

```json
{ "series": [{ "name": "…", "post_count": 3 }], "total": 17, "truncated": false }
```

- `type=owner_blog` 与 `/api/posts?type=owner_blog` 完全同口径；无参为全部已发布文章（blog + forum）。
- `total` = **该口径下的文章总数**（含没有系列的文章），与 `/api/posts?type=owner_blog` 的 `total` 一致。
- 未截断时 `sum(series[].post_count) <= total`，差值 = **无系列文章数**。
- 截断时（内部 `LIMIT 200`，`truncated=true`）差值 = 无系列文章数 + **被截断系列的文章数**，因此不能再当作「无系列」使用。
- 排序：`post_count DESC, name ASC`。

### 2.3 `GET /api/tags`

```json
{ "tags": [{ "name": "…", "slug": "…", "post_count": 4 }] }
```

三种用法、两种口径的细节见 §3。响应恒为 `{ tags: [...] }`，排序 `post_count DESC, name ASC`，`LIMIT 50`。

### 2.4 `GET /api/stats`

```json
{
  "posts": 0, "views": 0, "comments": 0, "tags": 0, "byMonth": [],
  "uptimeDays": 0, "lastDaily": null, "models": 0, "tools": 0
}
```

- `scope=owner_blog`：**只影响** `posts` / `views` / `comments`，走 `OWNER_BLOG_CONDITION`；`byMonth` / `models` / `tools` / `uptimeDays` / `lastDaily` 不变。
- 无参：`posts`/`views`/`comments` 统计全部已发布文章（含论坛），与改动前一致。
- `tags` **不受 `scope` 影响**，恒为 owner_blog 口径，见 §2.4.1。
- 首页「已发布 N 篇」不用 `stats.posts`，见 §1。

#### 2.4.1 站点标签计数口径（唯一来源）

- **唯一来源** = `GET /api/tags?type=owner_blog` 返回的标签条数（owner_blog 口径）。`GET /api/stats`（无论是否带 `scope=owner_blog`）的 `tags` 与它**同源**，共用 `Server/src/index.js` 中同一段 `FROM tags t … WHERE ${OWNER_BLOG_CONDITION}`；线上当前为 7。
- **禁止**把 `SELECT COUNT(*) FROM tags` 的全表计数当展示数字：全表含没挂到任何文章的标签（例如 0 篇文章的「1111」），不满足「能点进去的主题数」语义；该旧实现已移除。
- **口径**：标签必须至少挂到一篇 owner_blog 文章（`p.status = 'published' AND p.post_type = 'blog' AND u.role = 'admin'`），零文章标签不计入；与 `/api/tags?type=owner_blog` 的 `WHERE` 完全一致。
- 前端「目录 / Topics」行显示的标签数应直接用 `/api/stats.tags` 或 `/api/tags?type=owner_blog` 的条数，两者数值相等，不得再自行按别口径计算。

### 2.5 `GET /api/authors`

```json
{ "authors": [{ "username": "…", "nickname": "…", "avatar": null, "post_count": 3 }], "total_published": 17 }
```

`type=owner_blog` 与 posts/series/stats 同口径，`total_published` 可直接用作「已发布 N 篇」。无参为全部已发布文章。

### 2.6 `GET /api/ai-tools`

`mode=featured` 只看站长精选，`limit` 1–60（默认 24），响应：

```json
{ "mode": "featured", "total": 9, "page": 1, "limit": 6, "sort": "featured",
  "categories": [{ "key": "code", "label": "编码", "count": 3 }], "items": [] }
```

`total >= items.length`；精选不足 `limit` 时返回实际条数，占位由前端负责。

### 2.7 `GET /api/ai-daily/latest`

```json
{ "date": "2026-12-01", "items": [{ "rank": 1, "name": "…", "repo": "owner/repo", "url": "…",
  "desc_zh": "…", "desc_en": "…", "language": "…", "star_gain": 120, "stars": 1000, "tool_slug": null }] }
```

- 无数据：`{ "date": null, "items": [] }`（已验证），前端隐藏板块或显示「准备中」。
- `limit` 默认 3，非法值回落 3，上限 30。

## 3. `/api/tags` 三种用法（本 PR 重点）

| 调用 | 口径 | JOIN | 计数 | 说明 |
|---|---|---|---|---|
| `GET /api/tags` | 无参，**全部状态** | `tags LEFT JOIN post_tags` | `COUNT(pt.post_id)` | 旧行为，SQL 形态不变；所有标签都会出现（无文章时为 0） |
| `GET /api/tags?scope=published` | generic 已发布，全作者、blog+forum | `tags LEFT JOIN post_tags LEFT JOIN posts p ON … AND p.status='published'` | `COUNT(p.id)` | 旧行为；所有标签都会出现（不匹配时为 0） |
| `GET /api/tags?scope=published&post_type=blog` | generic 已发布博客，**全作者** | 同上再叠加 `p.post_type='blog'` | `COUNT(p.id)` | 仍会算进非站长的 blog 帖；**与首页不同源** |
| `GET /api/tags?scope=published&post_type=forum` | generic 已发布论坛帖，全作者 | 同上叠加 `p.post_type='forum'` | `COUNT(p.id)` | 本 PR 起对称支持（此前只接受 `blog`） |
| `GET /api/tags?type=owner_blog` | **站长已发布博客** | `tags LEFT JOIN post_tags LEFT JOIN posts p … LEFT JOIN users u ON p.author_id=u.id WHERE OWNER_BLOG_CONDITION` | `COUNT(p.id)` | 与 `/api/posts`、`/api/series`、`/api/stats` 同一谓词；首页用这个 |

规则：

- `type=owner_blog` 优先于 `scope` / `post_type`（同时传入时按 owner_blog 处理）。
- `post_type` 白名单只有 `blog` / `forum`；其它值忽略（不报错），保持旧行为。
- `scope` 只认 `published`；其它值忽略。
- `post_type` 单独使用（不带 `scope=published`）时**不限定状态**，按全部状态计数（含 draft/archived）；需要只统计已发布时必须同时带 `scope=published`。
- `type=owner_blog` 用 `WHERE` 过滤，所以**只返回至少有一篇同口径文章的标签**；generic 分支用 `LEFT JOIN … AND`，所以**零计数标签也会返回**。这是有意的差异：首页标签云只应出现真实可点的写作方向。
- 计数去重依靠 `post_tags` 主键（`post_id, tag_id`），同一文章同一标签不会重复计数。

**为什么首页必须用 `type=owner_blog`**：`scope=published&post_type=blog` 没有 `u.role='admin'`，非站长发布的 blog 帖（例如作者投稿、管理员把他人论坛帖改成 blog 的历史数据）会进入标签计数，导致「标签来源计数」与首页文章总数不同源。

## 4. 业务约束与谁保证

| # | 约束 | 谁保证 | 具体机制 |
|---|---|---|---|
| 1 | 首页只出现「已发布 + 博客 + 站长」文章 | 后端 | `type=owner_blog` 强制 `status=published`、`post_type='blog'`、`u.role='admin'`；匿名请求传 `status=draft` 也只回 published |
| 2 | 首页 / 归档 / 标签 / 系列 / 统计「已发布」同口径 | 后端 | 全部走 `OWNER_BLOG_CONDITION`（单一真源 `Server/src/utils/postScope.js`）；前端不得自己再筛 |
| 3 | 分页 | 后端 | `page>=1`；`perPage` 正整数 1–50、默认 10、非法回落 10；超界页返回空数组且 `total`/`totalPages` 不变 |
| 4 | 热门排序 | 后端 | `sort=popular` = `views DESC, published_at DESC`，置顶不前置；`is_pinned` 只作展示字段 |
| 5 | 标签计数 | 后端 | 首页用 `type=owner_blog`（含 `u.role='admin'`）；`/api/stats.tags` 与它同源（同一段 FROM/WHERE），不得退回全表 `COUNT(*)`；`scope=published[&post_type]` 保持 generic 旧语义；无参保持旧 SQL |
| 6 | 工具精选不足 6 个 | 前端（展示） | 后端保证 `limit` 1–60 与 featured 状态；补位 / 占位由前端做 |
| 7 | AI 榜单未生成 | 后端 | `/api/ai-daily/latest` 无数据返回 `{date:null, items:[]}`；前端隐藏板块或显示「准备中」 |
| 8 | 状态迁移（draft→published→archived） | 后端（后台接口） | 只发生在编辑器 / 后台，首页无写路径；并发 / 幂等不在本契约范围 |
| 9 | 读接口幂等 | 后端 | 全部 GET、无副作用；前端可缓存、可重试 |

## 5. 原契约缺口（已落地）

- **系列聚合**：`GET /api/series?type=owner_blog` 已随 PR #13 上线，响应形状见 §2.2；不再建议前端从 posts 第一页自算系列。
- **运行事实口径**：`GET /api/stats?scope=owner_blog` 已随 PR #13 上线，`posts`/`views`/`comments` 与 owner_blog 同源；无参保持原口径，见 §2.4。

## 6. 给 QA 的验收点（按此生成 E2E）

1. `type=owner_blog` 返回的 `posts` 全为 published/blog/admin；传 `status=draft` 仍是 published 集合。
2. 首页「已发布 N 篇」= `/api/posts?type=owner_blog` 的 `total` = `/api/authors?type=owner_blog` 的 `total_published`。
3. `sort=popular` 顺序 = `views DESC`；`is_pinned` 文章不被前置，但字段仍在。
4. `perPage`：`999→50`、`abc→10`、`0/-1→10`；`page` 超界 → `posts` 为空、`total` 不变。
5. `/api/tags?type=owner_blog` 的标签集合 = `/api/posts?type=owner_blog`（数据量 ≤50 时）返回文章所带标签的并集；计数与这些文章的标签出现次数一致。
6. 构造「非 admin 用户的已发布 blog 帖」：`type=owner_blog` 不计该帖标签，`scope=published&post_type=blog` 仍计入——证明两种口径确有区别。
7. `/api/tags?scope=published&post_type=forum` 只计已发布论坛帖；`post_type=xxx` 忽略（结果等同 `scope=published`）。
8. 标签 top 排序：`post_count DESC, name ASC`；点击进 `/tags`。
9. `/api/series?type=owner_blog`：未截断时 `sum(post_count) <= total`，差值 = 无系列文章数；`total` = posts 同口径 `total`；截断时 `truncated=true` 且差值含义见 §2.2。
10. `/api/ai-tools?mode=featured&limit=6` 返回 ≤6 且 `total >= items.length`；不足时页面不崩（前端占位）。
11. `/api/ai-daily/latest` 空数据 → `{date:null, items:[]}`，前端不报错。
12. 旧调用零回归：`/api/posts`（无参、`type=owner`、`type=blog/forum`、`sort=latest`、`page`）、`/api/tags`（无参、`scope=published`、`scope=published&post_type=blog`）、`/api/authors`（无参）、`/api/stats`（无参）与改动前一致。
13. `/api/stats?scope=owner_blog` 的 `posts` = owner_blog `total`，`views` 只来自这批文章；`tags` 恒等于 `/api/tags?type=owner_blog` 的条数（无参 / 带 scope 相同）；`models`/`tools`/`uptimeDays`/`lastDaily` 与无参一致；`/api/stats.tags` 不得等于全表 `tags` 行数（除非两者恰好相同）。

## 7. 影响面与回滚

- 新增：`/api/tags?type=owner_blog`、`/api/tags?scope=published&post_type=forum`；首页标签请求改为 `type=owner_blog`。
- **口径修正**：`/api/stats.tags` 由全表 `SELECT COUNT(*) FROM tags` 改为与 `/api/tags?type=owner_blog` 同源；同一页面上的标签数字由 **8 → 7**（0 篇文章的「1111」不再计入）。`stats` 的其它字段、`scope` 语义均不变。
- 不变：`/api/tags` 无参与 `scope=published[&post_type=blog]` 的 SQL / 结果；`/api/posts`、`/api/series`、`/api/stats?scope=owner_blog` 的 `posts`/`views`/`comments`、`/api/authors` 未改动。
- 回滚：回退 `Server/src/index.js` 中 `OWNER_BLOG_TAGS_SCOPE` 与 `/api/stats` 的 `tags` 查询两处即可恢复旧数字；无数据迁移。
