const express = require('express');
const pool = require('../config/db');
const { OWNER_BLOG_CONDITION, OWNER_BLOG_PARAMS } = require('../utils/postScope');

const router = express.Router();

// ====== GET /api/series — 系列聚合（只读，无分页、无副作用） ======
// 无参：全部已发布文章（blog + forum 都算）中，series 非空的系列；
// type=owner_blog：站长已发布博客口径（与 /api/posts?type=owner_blog 完全一致）。
// 响应：{ series: [{ name, post_count }], total, series_count, truncated }
//   total        = 该口径下的文章总数（与 /api/posts?type=owner_blog 的 total 一致）
//   series_count = 截断前（LIMIT 200 之前）的系列个数
//   truncated    = series_count > 实际返回条数
router.get('/', async (req, res) => {
  try {
    const ownerBlog = req.query.type === 'owner_blog';
    const where = ownerBlog ? OWNER_BLOG_CONDITION : "p.status = 'published'";
    const params = ownerBlog ? [...OWNER_BLOG_PARAMS] : [];

    const [rows] = await pool.query(
      `SELECT p.series AS name, COUNT(*) AS post_count
       FROM posts p
       JOIN users u ON p.author_id = u.id
       WHERE ${where} AND p.series IS NOT NULL AND p.series <> ''
       GROUP BY p.series
       ORDER BY post_count DESC, name ASC
       LIMIT 200`,
      params
    );

    const [[totalRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM posts p
       JOIN users u ON p.author_id = u.id
       WHERE ${where}`,
      params
    );

    const [[seriesCountRow]] = await pool.query(
      `SELECT COUNT(DISTINCT p.series) AS c
       FROM posts p
       JOIN users u ON p.author_id = u.id
       WHERE ${where} AND p.series IS NOT NULL AND p.series <> ''`,
      params
    );

    const series = rows.map(r => ({ name: r.name, post_count: Number(r.post_count) }));
    const seriesCount = Number(seriesCountRow.c) || 0;

    res.json({
      series,
      total: Number(totalRow.total) || 0,
      series_count: seriesCount,
      truncated: seriesCount > series.length,
    });
  } catch (err) {
    console.error('get series error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

module.exports = router;
