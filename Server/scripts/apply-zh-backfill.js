#!/usr/bin/env node
/**
 * 回填中文简介（在服务器上运行，读 backfill-zh.mjs 产出的翻译结果）
 *
 * 只写「当前仍为空」的字段：COALESCE + NULLIF 保证不覆盖人工或既有中文。
 *
 * 用法：
 *   node scripts/apply-zh-backfill.js /tmp/zh-backfill-2026-11-29.json [--dry-run]
 */
const fs = require('fs');
const pool = require('../src/config/db');

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
if (!file) {
  console.error('用法: node scripts/apply-zh-backfill.js <payload.json> [--dry-run]');
  process.exit(1);
}

const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
const items = (payload.items || []).filter((r) => r.desc_zh);
const seen = (payload.seen || []).filter((r) => r.desc_zh);

(async () => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    let itemHits = 0;
    for (const r of items) {
      const [res] = await conn.query(
        `UPDATE ai_daily_items
            SET desc_zh = ?
          WHERE id = ? AND (desc_zh IS NULL OR desc_zh = '')`,
        [r.desc_zh, r.id]
      );
      itemHits += res.affectedRows;
    }

    let seenHits = 0;
    for (const r of seen) {
      const [res] = await conn.query(
        `UPDATE ai_repo_seen
            SET desc_zh = ?
          WHERE repo = ? AND (desc_zh IS NULL OR desc_zh = '')`,
        [r.desc_zh, r.repo]
      );
      seenHits += res.affectedRows;
    }

    if (dryRun) {
      await conn.rollback();
      console.log(`[apply] --dry-run：榜单可写 ${itemHits}/${items.length}，观察池可写 ${seenHits}/${seen.length}，已回滚`);
    } else {
      await conn.commit();
      console.log(`[apply] 写入榜单 ${itemHits}/${items.length} 条，观察池 ${seenHits}/${seen.length} 条`);
    }
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
    await pool.end();
  }
})().catch(async (err) => {
  console.error('[apply] 失败：', err.message);
  try { await pool.end(); } catch {}
  process.exit(1);
});
