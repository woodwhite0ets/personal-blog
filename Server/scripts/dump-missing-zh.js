#!/usr/bin/env node
/**
 * 导出「缺中文」的记录（在服务器上运行，供本地模型回填）
 *
 * 输出 JSON 结构：
 *   { generated_at, items: [{id, repo, desc_en}], seen: [{repo, desc_en}] }
 *
 * 用法：
 *   node scripts/dump-missing-zh.js > /tmp/missing-zh.json
 *   node scripts/dump-missing-zh.js --days 30 --out /tmp/missing-zh.json
 */
const fs = require('fs');
const pool = require('../src/config/db');

const args = process.argv.slice(2);
const num = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i >= 0 ? Number(args[i + 1]) || dflt : dflt;
};
const str = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};

const DAYS = num('--days', 30);   // 观察池只看最近 N 天活跃的仓库
const OUT = str('--out', '');

(async () => {
  // 1) 每日榜单：页面直接显示，desc_zh 为空就退回英文
  const [items] = await pool.query(
    `SELECT id, repo, desc_en
       FROM ai_daily_items
      WHERE desc_en <> '' AND (desc_zh IS NULL OR desc_zh = '')
      ORDER BY snapshot_date DESC, rank_no ASC`
  );

  // 2) 观察池：最近 N 天出现过的，补上以后每天榜单兜底就有中文可用
  const [seen] = await pool.query(
    `SELECT repo, desc_en
       FROM ai_repo_seen
      WHERE desc_en <> '' AND (desc_zh IS NULL OR desc_zh = '')
        AND last_seen >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
      ORDER BY stars DESC`,
    [DAYS]
  );

  const payload = {
    generated_at: new Date().toISOString(),
    days: DAYS,
    items: items.map((r) => ({ id: r.id, repo: r.repo, desc_en: r.desc_en })),
    seen: seen.map((r) => ({ repo: r.repo, desc_en: r.desc_en })),
  };

  const json = JSON.stringify(payload, null, 2);
  if (OUT) fs.writeFileSync(OUT, json, 'utf8');
  else process.stdout.write(json);
  console.error(`[dump] 榜单缺中文 ${payload.items.length} 条，观察池缺中文 ${payload.seen.length} 条（近 ${DAYS} 天）`);
  await pool.end();
})().catch(async (err) => {
  console.error('[dump] 失败：', err.message);
  try { await pool.end(); } catch {}
  process.exit(1);
});
