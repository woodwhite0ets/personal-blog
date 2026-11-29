#!/usr/bin/env node
/**
 * AI 项目榜采集脚本（在工作站运行，不入服务器）
 *
 * 流程：GitHub Search API 抓候选仓库 → 合并去重 → 本地 llama.cpp 生成中文一句话
 *      → 输出 JSON（由 import-ai-daily.js 导入线上库并计算日增、排榜）
 *
 * 用法：
 *   node Server/scripts/collect-ai-daily.mjs                 # 输出到 /tmp/ai-daily-<date>.json
 *   node Server/scripts/collect-ai-daily.mjs --out /path.json
 *   node Server/scripts/collect-ai-daily.mjs --no-llm         # 跳过中文生成（调试用）
 *
 * 环境变量：
 *   GITHUB_TOKEN   可选，提升 API 限额（未认证 10 次/分钟）
 *   LLM_ENDPOINT   默认 http://127.0.0.1:8092/v1/chat/completions
 *   LLM_MODEL      默认 qwen3-4b（8092 上实际加载的模型）
 */
import fs from 'node:fs';
import path from 'node:path';
import { zhSummary, tightenZh, LLM_ENDPOINT } from './lib/zh.mjs';

const GH_TOKEN = process.env.GITHUB_TOKEN || '';
const UA = 'woodwhite-blog-ai-daily/1.0';

const args = process.argv.slice(2);
const outArgIdx = args.indexOf('--out');
const noLlm = args.includes('--no-llm');
// 本地日期（Asia/Shanghai），不要用 UTC：08:00 以外触发时 UTC 日期会跨天，写错快照
const stamp = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
const OUT = outArgIdx >= 0 && args[outArgIdx + 1]
  ? args[outArgIdx + 1]
  : `/tmp/ai-daily-${stamp}.json`;

const MIN_STARS = 300;
const PER_QUERY = 30;
const MAX_CANDIDATES = 120;

// 近 N 天日期（GitHub 查询语法）
function daysAgo(n) {
  const d = new Date(Date.now() - n * 86400000);
  return d.toISOString().slice(0, 10);
}

const QUERIES = [
  `topic:llm stars:>${MIN_STARS} pushed:>${daysAgo(60)}`,
  `topic:ai-agents stars:>${MIN_STARS} pushed:>${daysAgo(60)}`,
  `topic:rag stars:>${MIN_STARS} pushed:>${daysAgo(90)}`,
  `topic:generative-ai stars:>${MIN_STARS * 2} pushed:>${daysAgo(60)}`,
  `topic:llm created:>${daysAgo(120)} stars:>${MIN_STARS}`,
  `topic:agent created:>${daysAgo(120)} stars:>${MIN_STARS}`,
  // 工具库方向也扫两把：让「工具池」和「日榜池」有交集，收录的工具才能进榜
  `topic:ai-tools stars:>${MIN_STARS} pushed:>${daysAgo(60)}`,
  `topic:mcp stars:>${MIN_STARS} pushed:>${daysAgo(60)}`,
];

// ====== 极客向：门槛更低、主题更硬核，单独标记，供「极客榜」使用 ======
const GEEK_MIN_STARS = 120;
const GEEK_MAX_STARS = 8000;   // 上界：把巨无霸排除在极客池之外
const GEEK_MAX = 80;
const GEEK_TOPIC_LIST = [
  'homelab', 'selfhosted', 'tui', 'neovim', 'embedded',
  'fpga', 'reverse-engineering', 'emulator', 'zig', 'nixos',
];
// 分两档取：小体量冷门（120–1,500）与中体量（1,500–8,000），避免整池都是同一星段
const GEEK_BANDS = [[GEEK_MIN_STARS, 1500], [1500, GEEK_MAX_STARS]];
const GEEK_QUERIES = [
  ...GEEK_TOPIC_LIST.flatMap((t) =>
    GEEK_BANDS.map(([lo, hi]) => `topic:${t} stars:${lo}..${hi} pushed:>${daysAgo(90)}`)
  ),
  `language:zig stars:${GEEK_MIN_STARS}..${1000} pushed:>${daysAgo(120)}`,
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ghSearch(q, attempt = 0) {
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=${PER_QUERY}`;
  const headers = { 'User-Agent': UA, Accept: 'application/vnd.github+json' };
  if (GH_TOKEN) headers.Authorization = `Bearer ${GH_TOKEN}`;
  const res = await fetch(url, { headers });
  if (res.status === 403 || res.status === 429) {
    if (attempt < 2) {
      const wait = 8000 * (attempt + 1);
      console.warn(`[gh] rate limited (${res.status})，${wait / 1000}s 后重试：${q}`);
      await sleep(wait);
      return ghSearch(q, attempt + 1);
    }
    throw new Error(`GitHub API 限流，查询失败：${q}`);
  }
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${q}`);
  const json = await res.json();
  return json.items || [];
}

async function withConcurrency(items, limit, worker) {
  const out = new Array(items.length);
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      out[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return out;
}

async function main() {
  console.log(`[collect] 目标日期 ${stamp}，${QUERIES.length} 个查询`);
  const map = new Map();

  const jobs = [
    ...QUERIES.map((q) => ({ q, min: MIN_STARS, geek: false })),
    ...GEEK_QUERIES.map((q) => ({ q, min: GEEK_MIN_STARS, geek: true })),
  ];
  for (const job of jobs) {
    const q = job.q;
    try {
      const items = await ghSearch(q);
      let added = 0;
      for (const r of items) {
        if (!r || r.fork || r.archived) continue;
        if ((r.stargazers_count || 0) < job.min) continue;
        if (r.owner?.login === 'renovate') continue;
        if (map.has(r.full_name)) continue;
        map.set(r.full_name, {
          repo: r.full_name,
          name: r.name,
          url: r.html_url,
          desc_en: (r.description || '').trim().slice(0, 480),
          language: r.language || '',
          stars: r.stargazers_count || 0,
          forks: r.forks_count || 0,
          repo_created: r.created_at || null,
          topics: (r.topics || []).slice(0, 6).join(','),
          pushed_at: r.pushed_at || null,
          is_geek: job.geek ? 1 : 0,
        });
        added += 1;
      }
      console.log(`[gh] ${q.slice(0, 48)}… → ${items.length} 条，新增 ${added}`);
    } catch (err) {
      console.warn(`[gh] 跳过查询（${err.message}）：${q}`);
    }
    await sleep(GH_TOKEN ? 1500 : 6500);
  }

  const all = [...map.values()];
  const geekAll = all.filter((r) => r.is_geek);
  const mainAll = all.filter((r) => !r.is_geek).sort((a, b) => b.stars - a.stars);
  // 极客池按星段分层取样，避免低星冷门被高星项目挤掉
  const geekLow = geekAll
    .filter((r) => r.stars <= 1500)
    .sort((a, b) => b.stars - a.stars)
    .slice(0, Math.floor(GEEK_MAX / 2));
  const geekMid = geekAll
    .filter((r) => r.stars > 1500)
    .sort((a, b) => b.stars - a.stars)
    .slice(0, GEEK_MAX - Math.floor(GEEK_MAX / 2));
  let repos = [
    ...mainAll.slice(0, MAX_CANDIDATES),
    ...geekLow,
    ...geekMid,
  ];
  console.log(`[collect] 候选 ${repos.length} 个`);

  let llmOk = 0;
  if (!noLlm) {
    const need = repos.filter((r) => r.desc_en);
    console.log(`[llm] 生成中文介绍 ${need.length} 条（并发 2：本地单模型，4 并发只是排队）…`);
    const t0 = Date.now();
    let done = 0;
    await withConcurrency(need, 2, async (r) => {
      try {
        r.desc_zh = tightenZh(await zhSummary(r.repo, r.desc_en));
        if (r.desc_zh) llmOk += 1;
      } catch (err) {
        r.desc_zh = '';
        console.warn(`[llm] ${r.repo} 失败：${err.message}`);
      }
      done += 1;
      if (done % 20 === 0) console.log(`[llm] ${done}/${need.length}`);
    });
    console.log(`[llm] 完成，${llmOk}/${need.length} 条有中文，用时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    // 本地模型整条链路挂掉时（服务没起、端口变了、模型加载失败）一条都拿不到中文。
    // 这种 payload 一旦导入就会把库里已有的中文洗成空，所以直接失败、不产出文件。
    if (need.length > 0 && llmOk === 0) {
      throw new Error(`本地模型 ${LLM_ENDPOINT} 全失败：${need.length} 条一条中文都没生成，已中止（不写库，避免覆盖历史中文）`);
    }
  } else {
    repos.forEach((r) => { r.desc_zh = ''; });
    console.log('[llm] --no-llm：不生成中文（导入侧会保留库里已有中文）');
  }

  const payload = {
    generated_at: new Date().toISOString(),
    snapshot_date: stamp,
    source: 'github-search',
    min_stars: MIN_STARS,
    // 导入侧据此决定是否允许把 desc_zh 写成空：只有 llm 真跑过且有产出才信这份中文
    llm: noLlm ? 'off' : 'ok',
    repos,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(payload, null, 2), 'utf8');

  const withZh = repos.filter((r) => r.desc_zh).length;
  console.log(`[collect] 写出 ${OUT}（${repos.length} 个仓库，中文 ${withZh} 条）`);
}

main().catch((err) => {
  console.error('[collect] 失败：', err.message);
  process.exit(1);
});
