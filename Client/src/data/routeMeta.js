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
    title: 'woodwhite 的博客',
    description: '一个人的技术博客：做系统、训模型、把 AI 落到具体业务里。全栈开发、本地推理、检索与部署的工程档案。',
    canonical: `${SITE.blog}/blog`,
  },
  '/forum': {
    title: '全部文章 — woodwhite 的博客',
    description: '全部文章，按发布时间与主题索引，可按标签、关键词筛选。',
    canonical: `${SITE.blog}/forum`,
  },
  '/archive': {
    title: '归档 — woodwhite 的博客',
    description: '按年归档，全部已发布文章的时间索引。',
    canonical: `${SITE.blog}/archive`,
  },
  '/tags': {
    title: '主题 — woodwhite 的博客',
    description: '按主题浏览：系统架构、前端、AI 落地、运维与部署。',
    canonical: `${SITE.blog}/tags`,
  },
  '/notes': {
    title: '笔记 — woodwhite 的博客',
    description: '短笔记：排障记录、配置片段与还没写成文章的工程结论。',
    canonical: `${SITE.blog}/notes`,
  },
  '/about': {
    title: '关于 — woodwhite 的博客',
    description: '关于这个博客与作者：在做的事、技术栈和写作口径。',
    canonical: `${SITE.blog}/about`,
  },
  '/now': {
    title: '现在 — woodwhite 的博客',
    description: '当下在做的项目、在学的工具与工作站的运行状态。',
    canonical: `${SITE.blog}/now`,
  },
  '/cocktails': {
    title: '调酒 — woodwhite 的博客',
    description: '家里那点工具能做的鸡尾酒：内格罗尼、得其利、古典、威士忌酸，写清材料比例、做法与变体。',
    canonical: `${SITE.blog}/cocktails`,
  },
  '/projects': {
    title: '项目 — woodwhite 的博客',
    description: '已上线的项目：充电桩检定监管平台、自建 AI 工作站、AI 每日榜、知识库、本站，每条写清问题、做法与结果。',
    canonical: `${SITE.blog}/projects`,
  },
  '/tools': {
    title: '工具库 — woodwhite 的博客',
    description: '按用途收录的 AI 工具，按分类、免费与否、是否需要自备 key 筛选，560 条持续更新。',
    canonical: `${SITE.blog}/tools`,
  },
  '/ai-daily': {
    title: 'AI 榜单 — woodwhite 的博客',
    description: '每天从 GitHub 抓取 AI 相关项目，按 24 小时 Star 增量排名，中文介绍由本地模型生成。',
    canonical: `${SITE.blog}/ai-daily`,
  },
  '/login': {
    title: '登录 — woodwhite 的博客',
    description: '登录 woodwhite 的博客，继续阅读、评论或写文章。',
    canonical: `${SITE.blog}/login`,
  },
  '/RegisterPage': {
    title: '注册 — woodwhite 的博客',
    description: '注册 woodwhite 的博客账号。',
    canonical: `${SITE.blog}/RegisterPage`,
  },
  '/forgot-password': {
    title: '找回密码 — woodwhite 的博客',
    description: '输入注册邮箱，获取重置链接。',
    canonical: `${SITE.blog}/forgot-password`,
  },
}

/** 路径 → 元信息（去掉多余的尾斜杠；表里没有的返回 null） */
export function findRouteMeta(path) {
  const key = String(path || '').replace(/\/+$/, '') || '/'
  return ROUTE_META[key] || null
}
