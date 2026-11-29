#!/usr/bin/env node
/**
 * 回填「AI 项目榜」缺失的中文简介（在工作站运行）
 *
 * 为什么要它：2026-11-19 起 llama@llm（:8092，Qwen3-4B）是 disabled，
 * 机器重启后没起来，每天 ai-daily 采集拿不到中文，导入又把 desc_zh 写成空串，
 * 把历史上已经翻好的中文一起洗掉了。这个脚本用本地模型把缺的补回来。
 *
 * 流程：scp 两个服务器脚本 → 服务器导出缺中文的记录 → 本地模型翻译 → 服务器写库
 *
 * 用法：
 *   node Server/scripts/backfill-zh.mjs --dry-run       # 只算不写
 *   node Server/scripts/backfill-zh.mjs                 # 真写
 *   node Server/scripts/backfill-zh.mjs --days 90       # 观察池回溯更久
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { zhSummary, tightenZh, LLM_ENDPOINT } from './lib/zh.mjs';

const REMOTE_HOST = process.env.REMOTE_HOST || 'blog';
const REMOTE_DIR = process.env.REMOTE_DIR || '/home/ubuntu/personal-blog/Server';
const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] || dflt : dflt;
};
const dryRun = args.includes('--dry-run');
const days = Number(flag('--days', 30));
const stamp = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

const LOCAL_MISSING = `/tmp/missing-zh-${stamp}.json`;
const REMOTE_MISSING = `/tmp/missing-zh-${stamp}.json`;
const LOCAL_FILLED = `/tmp/zh-backfill-${stamp}.json`;
const REMOTE_FILLED = `/tmp/zh-backfill-${stamp}.json`;

const ssh = (cmd) => execFileSync('ssh', [REMOTE_HOST, cmd], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const scp = (from, to) => execFileSync('scp', ['-q', from, to], { stdio: 'inherit' });
const log = (...a) => console.log('[backfill]', ...a);

async function withConcurrency(items, limit, worker) {
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const i = idx++;
      await worker(items[i], i);
    }
  });
  await Promise.all(runners);
}

async function main() {
  // 0) 服务器脚本就位（新脚本可能还没推上去）
  for (const name of ['dump-missing-zh.js', 'apply-zh-backfill.js']) {
    scp(path.join(REPO, 'Server/scripts', name), `${REMOTE_HOST}:${REMOTE_DIR}/scripts/${name}`);
  }

  // 1) 服务器导出缺口
  log(`导出 ${REMOTE_HOST} 上缺中文的记录（观察池近 ${days} 天）`);
  ssh(`cd '${REMOTE_DIR}' && node scripts/dump-missing-zh.js --days ${days} --out ${REMOTE_MISSING}`);

  // 2) 取回本地
  scp(`${REMOTE_HOST}:${REMOTE_MISSING}`, LOCAL_MISSING);
  const payload = JSON.parse(fs.readFileSync(LOCAL_MISSING, 'utf8'));
  const items = payload.items || [];
  const seen = payload.seen || [];
  log(`榜单缺中文 ${items.length} 条，观察池缺中文 ${seen.length} 条`);
  if (!items.length && !seen.length) {
    log('没有缺口，结束');
    return;
  }

  // 同一个仓库可能同时出现在榜单和观察池，按 repo 只翻一次
  const byRepo = new Map();
  for (const r of [...items, ...seen]) {
    if (r.repo && r.desc_en && !byRepo.has(r.repo)) byRepo.set(r.repo, r.desc_en);
  }
  const repos = [...byRepo.keys()];
  log(`去重后需翻译 ${repos.length} 个仓库，端点 ${LLM_ENDPOINT}`);

  // 3) 本地模型翻译
  const zhByRepo = new Map();
  const t0 = Date.now();
  let done = 0;
  await withConcurrency(repos, 4, async (repo) => {
    try {
      const zh = tightenZh(await zhSummary(repo, byRepo.get(repo)));
      if (zh) zhByRepo.set(repo, zh);
    } catch (err) {
      console.warn(`[backfill] ${repo} 失败：${err.message}`);
    }
    done += 1;
    if (done % 25 === 0) log(`翻译 ${done}/${repos.length}`);
  });
  log(`翻译完成：${zhByRepo.size}/${repos.length} 条，用时 ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (!zhByRepo.size) throw new Error(`${LLM_ENDPOINT} 一条都没翻出来，中止（不写库）`);

  // 4) 产出回填 payload
  const out = {
    generated_at: new Date().toISOString(),
    items: items.filter((r) => zhByRepo.has(r.repo)).map((r) => ({ id: r.id, repo: r.repo, desc_zh: zhByRepo.get(r.repo) })),
    seen: seen.filter((r) => zhByRepo.has(r.repo)).map((r) => ({ repo: r.repo, desc_zh: zhByRepo.get(r.repo) })),
  };
  fs.writeFileSync(LOCAL_FILLED, JSON.stringify(out, null, 2), 'utf8');
  log(`写出 ${LOCAL_FILLED}（榜单 ${out.items.length}，观察池 ${out.seen.length}）`);

  // 5) 上传并按「只填空值」写库
  scp(LOCAL_FILLED, `${REMOTE_HOST}:${REMOTE_FILLED}`);
  const tail = dryRun ? ' --dry-run' : '';
  const result = ssh(`cd '${REMOTE_DIR}' && node scripts/apply-zh-backfill.js ${REMOTE_FILLED}${tail} && rm -f ${REMOTE_MISSING} ${REMOTE_FILLED}`);
  process.stdout.write(result);

  fs.rmSync(LOCAL_MISSING, { force: true });
  if (!dryRun) fs.rmSync(LOCAL_FILLED, { force: true });
  log(dryRun ? '--- dry-run 结束（未写库）' : '完成');
}

main().catch((err) => {
  console.error('[backfill] 失败：', err.message);
  process.exit(1);
});
