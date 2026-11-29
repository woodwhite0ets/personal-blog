<!-- proj:auto -->
# blog

## 当前状态（截至 2026-11-07）

静态博客（Vue 客户端 → Express:3027 出 dist），域名 woodwhite.top / blog.woodwhite.top；部署：`scripts/deploy-blog.sh`（**推源码 → 服务器快进合并 → 服务器上构建前端** → 装 Caddyfile → 重载 Caddy → pm2 restart blog → 端到端校验）。`Client/dist` 已 gitignore，**不要再用「本地 build + rsync dist」那套旧流程**

- 技术栈：node
- 关联服务：ai-daily, blog-derived
- 仓库：https://github.com/woodwhite0ets/personal-blog.git

## 约定

- 「AI 项目榜」中文简介由本地模型生成：systemd user 单元 `llama@llm.service`（:8092，Qwen3-4B）。该单元必须 `enabled`——机器重启后没起来会让 `collect-ai-daily.mjs` 一条中文都拿不到；此时脚本会中止、不产出 payload（2026-11-19 就是漏了这条，空中文入库把历史翻译洗掉过）。补历史缺口用 `node Server/scripts/backfill-zh.mjs`（本地翻译 → 服务器只填空值回写）
- 知识条目写 `/data/kb/claims/blog/`，别写进项目目录
- 会话由 `ai` 索引，不需要手动归档
- 长期不做了跑 `proj freeze blog`
