// 文章口径（博客重设计契约 §4）——单一真源，禁止各处再抄一份。
//
// owner_blog：站长已发布的博客，是「首页 / 归档 / 热门 / 已发布计数 / 系列聚合」
// 的统一口径。使用方必须先 JOIN users 并把 users 别名为 u：
//   FROM posts p JOIN users u ON p.author_id = u.id
//
// 使用方：
//   - Server/src/routes/posts.js   GET /api/posts?type=owner_blog
//   - Server/src/routes/series.js  GET /api/series?type=owner_blog
//   - Server/src/index.js          GET /api/stats?scope=owner_blog
//   - Server/src/index.js          GET /api/tags?type=owner_blog
const OWNER_BLOG_CONDITION = "p.status = 'published' AND p.post_type = 'blog' AND u.role = 'admin'";

// 当前谓词全部为字面量；保留参数数组，便于将来改成占位符而不改调用方。
const OWNER_BLOG_PARAMS = [];

module.exports = { OWNER_BLOG_CONDITION, OWNER_BLOG_PARAMS };
