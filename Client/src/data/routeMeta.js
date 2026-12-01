/**
 * 路由级 SEO 元信息（单一真源）
 *
 * - 服务端：首屏 HTML 注入（Server/src/injectSeo.js 动态 import 本文件）
 * - 客户端：站内路由切换时同步 document.title / canonical / og（Client/src/utils/seo.js）
 *
 * canonical 一律写「首选域」绝对地址：公司页在 woodwhite.top，博客在 blog.woodwhite.top。
 * 两个域由 Caddy 分流：公司域只承载 / /work /stack /contact，其余 302 到博客域。
 */
export const SITE = {
  company: 'https://woodwhite.top',
  blog: 'https://blog.woodwhite.top',
}

// 表里没有的路径（文章页等）保持 index.html 的默认值，由页面自己接管
export const ROUTE_META = {
  '/': {
    title: '木白智能 · 官网 · 系统 · AI 落地',
    description: '一个人负责的 AI 应用交付：知识库检索、模型接入、本地推理、带后台的业务系统。从需求做到上线后的巡检，交付代码、部署脚本和运行手册，可开票。',
    canonical: `${SITE.company}/`,
  },
  '/work': {
    title: '案例 — 木白 woodwhite',
    description: '已上线的项目：充电桩检定监管平台、自建 AI 工作站、AI 每日榜、知识库、本站，每条写清问题、做法与结果。',
    canonical: `${SITE.company}/work`,
  },
  '/stack': {
    title: '能力与基础设施 — 木白 woodwhite',
    description: '自托管的工作站：本地推理、pgvector 检索、自建 Git 与 CI、systemd 巡检，零入站端口，数据可留在你指定的机器上。',
    canonical: `${SITE.company}/stack`,
  },
  '/contact': {
    title: '联系 — 木白 woodwhite',
    description: '按项目或按月合作，签合同、可开票、按阶段验收。邮箱 1903784785@qq.com，微信 Woodwhite-0827。',
    canonical: `${SITE.company}/contact`,
  },
  '/privacy': {
    title: '隐私政策 — 木白 woodwhite',
    description: '本站收集什么、存在哪、用多久，以及你可以怎样要求查询、更正或删除。',
    canonical: `${SITE.company}/privacy`,
  },
  '/business': {
    title: '业务 — 木白 woodwhite',
    description: '两条业务线：定制交付（AI 应用与系统，3 万元起，按范围拆阶段结算）与初创版官网（499 元起，按档定价、5–10 个工作日上线）。两边分开报价。',
    canonical: `${SITE.company}/business`,
  },
  '/business/startup': {
    title: '初创版官网 — 木白 woodwhite',
    description: '给刚注册的公司的第一版官网：把你在做什么讲清楚，范围与交期固定，域名、托管与代码都在客户名下。三档，5–10 个工作日交付。',
    canonical: `${SITE.company}/business/startup`,
  },
  '/blog': {
    title: "woodwhite's blog",
    description: 'A personal engineering log: systems, models, and AI put to work.',
    canonical: `${SITE.blog}/blog`,
  },
  '/forum': {
    title: "Posts — woodwhite's blog",
    description: 'All posts, indexed by date and topic, with tag and keyword search.',
    canonical: `${SITE.blog}/forum`,
  },
  '/archive': {
    title: "Archive — woodwhite's blog",
    description: 'A chronological index of every published post.',
    canonical: `${SITE.blog}/archive`,
  },
  '/tags': {
    title: "Topics — woodwhite's blog",
    description: 'Browse by topic: systems, frontend, AI in production, operations and deployment.',
    canonical: `${SITE.blog}/tags`,
  },
  '/topics': {
    title: "Topics — woodwhite's blog",
    description: 'Browse by topic: systems, frontend, AI in production, operations and deployment.',
    // /topics 只是站内叫法（alias），canonical 仍用 /tags
    canonical: `${SITE.blog}/tags`,
  },
  '/series': {
    title: "Series — woodwhite's blog",
    description: 'Read in sequence: posts grouped into series, in order.',
    canonical: `${SITE.blog}/series`,
  },
  '/ai': {
    title: "AI — woodwhite's blog",
    description: 'AI index: models and projects & tools, grouped and counted by the API.',
    canonical: `${SITE.blog}/ai`,
  },
  '/ai/models': {
    title: "Models — AI — woodwhite's blog",
    description: 'Model catalog, paginated; counts come from the same source as /api/ai/index.',
    canonical: `${SITE.blog}/ai/models`,
  },
  '/ai/tools': {
    title: "Tools — AI — woodwhite's blog",
    description: 'AI tools and today’s projects, each linking to its tool detail page.',
    canonical: `${SITE.blog}/ai/tools`,
  },
  '/notes': {
    title: "Notes — woodwhite's blog",
    description: 'Short notes: debugging records, configuration snippets, and engineering conclusions before they become posts.',
    canonical: `${SITE.blog}/notes`,
  },
  '/about': {
    title: "About — woodwhite's blog",
    description: 'About the blog and its author: current work, stack, and writing principles.',
    canonical: `${SITE.blog}/about`,
  },
  '/cocktails': {
    title: "Cocktails — woodwhite's blog",
    description: 'Cocktails made with the tools at home: recipes, ratios, methods, and variations.',
    canonical: `${SITE.blog}/cocktails`,
  },
  '/projects': {
    title: "Projects — woodwhite's blog",
    description: 'Shipped projects: charging-pile supervision, a self-hosted AI workstation, AI Daily, the knowledge base, and this site.',
    canonical: `${SITE.blog}/projects`,
  },
  '/tools': {
    title: "Tools — woodwhite's blog",
    description: 'AI tools by use case, filterable by category, pricing, and whether you need your own key.',
    canonical: `${SITE.blog}/tools`,
  },
  '/ai-daily': {
    title: "AI Daily — woodwhite's blog",
    description: 'AI projects pulled from GitHub every day, ranked by 24-hour star growth.',
    canonical: `${SITE.blog}/ai-daily`,
  },
  '/login': {
    title: "Sign in — woodwhite's blog",
    description: "Sign in to woodwhite's blog to read, comment, or write.",
    canonical: `${SITE.blog}/login`,
  },
  '/RegisterPage': {
    title: "Register — woodwhite's blog",
    description: "Create a woodwhite's blog account.",
    canonical: `${SITE.blog}/RegisterPage`,
  },
  '/forgot-password': {
    title: "Forgot password — woodwhite's blog",
    description: 'Enter your registered email to receive a reset link.',
    canonical: `${SITE.blog}/forgot-password`,
  },
}

/** 路径 → 元信息（去掉多余的尾斜杠；表里没有的返回 null） */
export function findRouteMeta(path) {
  const key = String(path || '').replace(/\/+$/, '') || '/'
  return ROUTE_META[key] || null
}
