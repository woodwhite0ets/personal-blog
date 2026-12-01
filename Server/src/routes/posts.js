const express = require('express');
const fs = require('fs');
const path = require('path');
const pool = require('../config/db');
const { authRequired, authOptional, authNoGuest } = require('../middleware/auth');
const { postCreateLimiter, commentLimiter } = require('../config/rateLimit');

const router = express.Router();

// ====== 输入清理（防 XSS & 长度限制） ======
// 净化函数已抽到 utils/sanitize.js（便于单元测试）
const { sanitizeText, sanitizeContent, sanitizeTag, validateCoverImage } = require('../utils/sanitize');
const { OWNER_BLOG_CONDITION, OWNER_BLOG_PARAMS } = require('../utils/postScope');
const ALLOWED_STATUS = ['draft', 'published', 'archived'];
const ALLOWED_POST_TYPES = ['blog', 'forum'];
const MAX_TAGS = 10;

// ====== GET /api/posts — 文章列表（分页 + 作者筛选） ======
router.get('/', authOptional, async (req, res) => {
  try {
    const page     = Math.max(1, parseInt(req.query.page) || 1);
    // perPage：显式传值时校验为正整数并封顶 50；非法值回落默认 10（保持宽松，不报 400）
    const parsedPerPage = parseInt(req.query.perPage, 10);
    const perPage  = Number.isInteger(parsedPerPage) && parsedPerPage > 0
      ? Math.min(parsedPerPage, 50)
      : 10;
    const offset   = (page - 1) * perPage;
    let status     = req.query.status || 'published';
    const author   = req.query.author || '';
    const tag      = req.query.tag || '';
    const search   = req.query.search || '';
    const sort     = req.query.sort || 'latest';
    const postType = req.query.type || '';  // 'blog' | 'forum' | '' (all)
    const series   = req.query.series || '';

    // status 校验
    if (status !== 'published' && status !== 'draft' && status !== 'archived' && status !== 'all') {
      status = 'published';
    }
    // type=owner_blog：首页/归档/热门/已发布计数的统一口径，强制 published（忽略 status 参数）
    if (postType === 'owner_blog') {
      status = 'published';
    }

    // 权限控制：
    // - admin 可看所有状态
    // - 普通登录用户可看自己的 draft/archived
    // - 未登录只能看 published
    const isAdmin = req.user && req.user.role === 'admin';
    const isLoggedIn = !!req.user && req.user.id > 0 && !req.user.isGuest;
    // 未登录非 admin 只能看 published；已登录用户可看自己的 draft/archived（后面追加 author_id）
    if (!isAdmin && !isLoggedIn && status !== 'published') {
      status = 'published';
    }
    if (status === 'all' && !isAdmin) {
      status = 'published';
    }

    // 构建查询
    let countSql = 'SELECT COUNT(DISTINCT p.id) AS total FROM posts p JOIN users u ON p.author_id = u.id';
    let dataSql   = `
      SELECT DISTINCT
        p.id, p.title, p.slug, p.excerpt, p.cover_image,
        p.is_pinned, p.status, p.post_type, p.series, p.read_time, p.published_at AS date, p.views,
        u.username, u.nickname, u.avatar
      FROM posts p
      JOIN users u ON p.author_id = u.id
    `;
    const params = [];
    const conditions = [];

    if (status !== 'all' && postType !== 'owner_blog') {
      conditions.push('p.status = ?');
      params.push(status);
    }
    // 非 admin 用户请求 draft/archived 时，限定只能看自己的
    // （owner_blog 是公开口径，不受 req.query.status 影响）
    if (postType !== 'owner_blog' && !isAdmin && req.user && req.user.id > 0 && !req.user.isGuest &&
        (req.query.status === 'draft' || req.query.status === 'archived')) {
      conditions.push('p.author_id = ?');
      params.push(req.user.id);
    }

    // post_type 过滤：
    // - blog / forum：按类型过滤
    // - owner：首页模式 — 仅站长（admin）的文章，无论 blog 还是 forum 都显示
    if (postType === 'blog' || postType === 'forum') {
      conditions.push('p.post_type = ?');
      params.push(postType);
    } else if (postType === 'owner') {
      // 首页旧口径：仅站长的文章，blog + forum 都算
      conditions.push("u.role = 'admin'");
    } else if (postType === 'owner_blog') {
      // 统一口径：复用 utils/postScope 的共享谓词（与 /api/series、/api/stats 同源）
      conditions.push(OWNER_BLOG_CONDITION);
      params.push(...OWNER_BLOG_PARAMS);
    }

    if (author) {
      conditions.push('u.username = ?');
      params.push(author);
    }

    // tag filter: join post_tags + tags
    if (tag) {
      countSql += ' JOIN post_tags pt_filter ON p.id = pt_filter.post_id';
      countSql += ' JOIN tags t_filter ON pt_filter.tag_id = t_filter.id';
      dataSql += ' JOIN post_tags pt_filter ON p.id = pt_filter.post_id';
      dataSql += ' JOIN tags t_filter ON pt_filter.tag_id = t_filter.id';
      conditions.push('(t_filter.slug = ? OR t_filter.name = ?)');
      params.push(tag, tag);
    }

    if (series) {
      conditions.push('p.series = ?');
      params.push(series);
    }

    // search: 标题 / 摘要 / 标签三处命中（正文是 LONGTEXT，不做全表 LIKE）
    let orderParams = [];
    let searchRank = '';
    if (search) {
      const escaped = search.replace(/[\\%_]/g, '\\$&').slice(0, 100);
      const like = `%${escaped}%`;
      conditions.push(`(p.title LIKE ? OR p.excerpt LIKE ?
        OR EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.id = pt.tag_id
                   WHERE pt.post_id = p.id AND t.name LIKE ?))`);
      params.push(like, like, like);
      // 命中位置决定排序：标题 > 标签 > 摘要，同分再按时间
      searchRank = 'CASE WHEN p.title LIKE ? THEN 0 WHEN EXISTS (SELECT 1 FROM post_tags pt2 JOIN tags t2 ON t2.id = pt2.tag_id WHERE pt2.post_id = p.id AND t2.name LIKE ?) THEN 1 ELSE 2 END ASC, ';
      orderParams = [like, like];
    }

    if (conditions.length > 0) {
      const where = ' WHERE ' + conditions.join(' AND ');
      countSql += where;
      dataSql += where;
    }

    // 排序：latest（默认）按发布时间，popular 按浏览量
    if (sort === 'popular') {
      // 热门只看浏览量，置顶不再前置（置顶仍通过返回的 is_pinned 字段表达）
      dataSql += ` ORDER BY ${searchRank}p.views DESC, p.published_at DESC LIMIT ? OFFSET ?`;
    } else {
      dataSql += ` ORDER BY p.is_pinned DESC, ${searchRank}p.published_at DESC LIMIT ? OFFSET ?`;
    }

    // 并行查询
    const [countResult, [rows]] = await Promise.all([
      pool.query(countSql, params),
      pool.query(dataSql, [...params, ...orderParams, perPage, offset]),
    ]);
    const total = countResult[0][0]?.total || 0;

    // 为每篇文章附加标签
    const postIds = rows.map(r => r.id);
    let tagMap = {};
    let likeMap = {};
    let commentMap = {};
    let userLikedSet = new Set();
    if (postIds.length > 0) {
      const [tagRows] = await pool.query(
        `SELECT pt.post_id, t.name, t.slug
         FROM post_tags pt
         JOIN tags t ON pt.tag_id = t.id
         WHERE pt.post_id IN (${postIds.map(() => '?').join(',')})`,
        postIds
      );
      tagRows.forEach(t => {
        if (!tagMap[t.post_id]) tagMap[t.post_id] = [];
        tagMap[t.post_id].push({ name: t.name, slug: t.slug });
      });

      // 点赞计数
      const [likeRows] = await pool.query(
        `SELECT post_id, COUNT(*) AS count FROM post_likes WHERE post_id IN (${postIds.map(() => '?').join(',')}) GROUP BY post_id`,
        postIds
      );
      likeRows.forEach(l => { likeMap[l.post_id] = l.count; });

      // 评论计数
      const [commentRows] = await pool.query(
        `SELECT post_id, COUNT(*) AS count FROM comments WHERE post_id IN (${postIds.map(() => '?').join(',')}) GROUP BY post_id`,
        postIds
      );
      commentRows.forEach(c => { commentMap[c.post_id] = c.count; });

      // 当前用户是否已点赞
      if (req.user) {
        const [likedRows] = await pool.query(
          `SELECT post_id FROM post_likes WHERE user_id = ? AND post_id IN (${postIds.map(() => '?').join(',')})`,
          [req.user.id, ...postIds]
        );
        likedRows.forEach(l => userLikedSet.add(l.post_id));
      }
    }

    const posts = rows.map(r => ({
      ...r,
      author: { username: r.username, nickname: r.nickname, avatar: r.avatar },
      tags: tagMap[r.id] || [],
      tag: tagMap[r.id]?.[0]?.name || 'uncategorized',
      like_count: likeMap[r.id] || 0,
      comment_count: commentMap[r.id] || 0,
      user_liked: userLikedSet.has(r.id),
      date: r.date ? r.date.toISOString().split('T')[0] : '',
    }));

    res.json({
      posts,
      page,
      perPage,
      totalPages: Math.ceil(total / perPage),
      total,
    });
  } catch (err) {
    console.error('get posts error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

// ====== GET /api/posts/:slug — 文章详情 ======
router.get('/:slug', authOptional, async (req, res) => {
  try {
    const { slug } = req.params;

    const [rows] = await pool.query(
      `SELECT p.*, u.username, u.nickname, u.bio, u.avatar
       FROM posts p
       JOIN users u ON p.author_id = u.id
       WHERE p.slug = ?`,
      [slug]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'post not found' });
    }

    const p = rows[0];

    // 非公开文章仅允许作者或 admin 查看
    const isAdmin = req.user && req.user.role === 'admin';
    const isAuthor = req.user && req.user.username === p.username;
    if (p.status !== 'published' && !isAdmin && !isAuthor) {
      return res.status(404).json({ message: 'post not found' });
    }

    // 获取标签
    const [tagRows] = await pool.query(
      `SELECT t.name, t.slug
       FROM post_tags pt
       JOIN tags t ON pt.tag_id = t.id
       WHERE pt.post_id = ?`,
      [p.id]
    );

    // 点赞数
    const [likeRows] = await pool.query(
      'SELECT COUNT(*) AS count FROM post_likes WHERE post_id = ?',
      [p.id]
    );
    const likeCount = likeRows[0]?.count || 0;

    // 当前用户是否已点赞
    let userLiked = false;
    if (req.user) {
      const [liked] = await pool.query(
        'SELECT 1 FROM post_likes WHERE user_id = ? AND post_id = ?',
        [req.user.id, p.id]
      );
      userLiked = liked.length > 0;
    }

    // 评论数
    const [commentRows] = await pool.query(
      'SELECT COUNT(*) AS count FROM comments WHERE post_id = ?',
      [p.id]
    );
    const commentCount = commentRows[0]?.count || 0;

    const post = {
      ...p,
      author: { username: p.username, nickname: p.nickname, bio: p.bio, avatar: p.avatar },
      tags: tagRows,
      tag: tagRows[0]?.name || 'uncategorized',
      like_count: likeCount,
      user_liked: userLiked,
      comment_count: commentCount,
      date: p.published_at ? p.published_at.toISOString().split('T')[0] : '',
    };

    // 浏览量自增（仅对 published 文章计数，防作者反复看自己草稿刷量）
    if (p.status === 'published') {
      await pool.query('UPDATE posts SET views = views + 1 WHERE id = ?', [p.id]);
      post.views = (post.views || 0) + 1;
    }

    res.json({ post });
  } catch (err) {
    console.error('get post error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

// ====== GET /api/posts/:slug/neighbors — 上一篇 / 下一篇 ======
router.get('/:slug/neighbors', authOptional, async (req, res) => {
  try {
    const { slug } = req.params;
    const [cur] = await pool.query(
      "SELECT id, published_at FROM posts WHERE slug = ? AND status = 'published'",
      [slug]
    );
    if (cur.length === 0) return res.status(404).json({ message: 'post not found' });
    const { id, published_at } = cur[0];
    const one = async (op, order) => {
      const [r] = await pool.query(
        `SELECT slug, title FROM posts
         WHERE status = 'published' AND (published_at, id) ${op} (?, ?)
         ORDER BY published_at ${order}, id ${order} LIMIT 1`,
        [published_at, id]
      );
      return r[0] || null;
    };
    res.json({ prev: await one('<', 'DESC'), next: await one('>', 'ASC') });
  } catch (err) {
    console.error('neighbors error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

// ====== GET /api/posts/:slug/related — 同标签相关文章 ======
router.get('/:slug/related', authOptional, async (req, res) => {
  try {
    const { slug } = req.params;

    // 优先用语义相关（工作站每天算好写入 post_related），没有则回落共享标签
    const [semantic] = await pool.query(
      `SELECT p.slug, p.title, p.excerpt, p.published_at, r.score
         FROM post_related r JOIN posts p ON p.slug = r.related_slug
        WHERE r.post_slug = ? AND p.status = 'published'
        ORDER BY r.rank_no ASC LIMIT 4`,
      [slug]
    );
    if (semantic.length) {
      return res.json({
        source: 'semantic',
        related: semantic.map((r) => ({
          slug: r.slug,
          title: r.title,
          excerpt: r.excerpt,
          date: r.published_at ? r.published_at.toISOString().split('T')[0] : '',
          score: Number(r.score || 0),
        })),
      });
    }

    const [cur] = await pool.query('SELECT id FROM posts WHERE slug = ?', [slug]);
    if (cur.length === 0) return res.status(404).json({ message: 'post not found' });
    const id = cur[0].id;
    const [rows] = await pool.query(
      `SELECT p.slug, p.title, p.excerpt, p.published_at, COUNT(*) AS shared
       FROM post_tags pt1
       JOIN post_tags pt2 ON pt1.tag_id = pt2.tag_id AND pt2.post_id = ?
       JOIN posts p ON p.id = pt1.post_id AND p.status = 'published' AND p.id <> ?
       WHERE pt1.post_id <> ?
       GROUP BY p.id
       ORDER BY shared DESC, p.published_at DESC
       LIMIT 4`,
      [id, id, id]
    );
    res.json({
      related: rows.map((r) => ({
        slug: r.slug,
        title: r.title,
        excerpt: r.excerpt,
        date: r.published_at ? r.published_at.toISOString().split('T')[0] : '',
      })),
    });
  } catch (err) {
    console.error('related error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

// ====== POST /api/posts — 创建文章 ======
router.post('/', authRequired, authNoGuest, postCreateLimiter, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const title = sanitizeText(req.body.title, 200);
    const content = sanitizeContent(req.body.content);
    const excerpt = sanitizeText(req.body.excerpt || '', 500);

    if (!title || !content) {
      return res.status(400).json({ message: 'title and content are required' });
    }

    // 校验 status（先检查类型，防止非字符串 .toLowerCase() 抛 TypeError）
    if (req.body.status !== undefined && typeof req.body.status !== 'string') {
      return res.status(400).json({ message: 'invalid status' });
    }
    let status = (req.body.status || 'draft').toLowerCase();
    if (!ALLOWED_STATUS.includes(status)) {
      return res.status(400).json({ message: `invalid status: ${status}` });
    }

    // post_type：非管理员只能创建论坛帖子
    let post_type = 'forum';
    if (req.body.post_type && typeof req.body.post_type === 'string') {
      const pt = req.body.post_type.toLowerCase();
      if (ALLOWED_POST_TYPES.includes(pt)) {
        post_type = pt;
      }
    }
    // 管理员未指定时默认 blog，普通用户强制 forum
    if (req.user.role === 'admin') {
      if (!req.body.post_type || !ALLOWED_POST_TYPES.includes(req.body.post_type.toLowerCase())) {
        post_type = 'blog';
      }
    } else {
      post_type = 'forum';
    }

    // 仅管理员可置顶
    const is_pinned = req.body.is_pinned && req.user.role === 'admin' ? 1 : 0;

    // 标签长度限制
    const tagList = req.body.tags;
    if (tagList && (!Array.isArray(tagList) || tagList.length > MAX_TAGS)) {
      return res.status(400).json({ message: `max ${MAX_TAGS} tags allowed` });
    }

    // 优先使用前端提供的 slug（已上传内联图片的临时 slug），否则自动生成
    let slug;
    if (req.body.slug && typeof req.body.slug === 'string') {
      slug = req.body.slug
        .toLowerCase()
        .replace(/[^a-z0-9一-鿿-]+/g, '-')
        .replace(/^-|-$/g, '')
        .replace(/\.\./g, '')
        .slice(0, 120);
      if (!slug || slug.length < 3) {
        return res.status(400).json({ message: 'invalid slug' });
      }
    } else {
      const baseSlug = title
        .toLowerCase()
        .replace(/[^a-z0-9一-鿿]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 100) || 'post';
      slug = baseSlug + '-' + Date.now().toString(36);
    }

    // 计算字数和阅读时间
    const wordCount = content.replace(/\s/g, '').length;
    const readTime = Math.max(1, Math.ceil(wordCount / 400)) + ' min read';

    const published_at = status === 'published' ? new Date() : null;

    await conn.beginTransaction();

    const image_dir = `/uploads/posts/${slug}`;

    const [result] = await conn.query(
      `INSERT INTO posts (title, slug, excerpt, content, image_dir, status, is_pinned, post_type, read_time, word_count, author_id, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, slug, excerpt || '', content, image_dir, status, is_pinned, post_type, readTime, wordCount, req.user.id, published_at]
    );

    const postId = result.insertId;

    // 处理标签
    if (tagList && Array.isArray(tagList) && tagList.length > 0) {
      await syncTags(conn, postId, tagList);
    }

    await conn.commit();

    const post = {
      id: postId, title, slug, excerpt: excerpt || '', image_dir,
      status, is_pinned: !!is_pinned,
      read_time: readTime, word_count: wordCount,
      author: { username: req.user.username },
      post_type,
      tags: tagList || [],
      date: published_at ? published_at.toISOString().split('T')[0] : '',
    };

    res.status(201).json({ message: 'post created', post });
  } catch (err) {
    // 仅在事务进行中才 rollback（beginTransaction 之前抛错时不 rollback）
    if (conn._protocolStarted !== false) {
      try { await conn.rollback(); } catch {}
    }
    console.error('create post error:', err);
    res.status(500).json({ message: 'internal server error' });
  } finally {
    conn.release();
  }
});

// ====== PUT /api/posts/:slug — 更新文章（单事务） ======
router.put('/:slug', authRequired, authNoGuest, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { slug } = req.params;

    // 确认文章存在且是作者本人
    const [rows] = await conn.query('SELECT id, author_id, slug, published_at, status FROM posts WHERE slug = ?', [slug]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'post not found' });
    }
    if (rows[0].author_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'you are not the author' });
    }

    // 校验 status（先检查类型）
    let status = undefined;
    if (req.body.status !== undefined) {
      if (typeof req.body.status !== 'string') {
        return res.status(400).json({ message: 'invalid status' });
      }
      status = req.body.status.toLowerCase();
      if (!ALLOWED_STATUS.includes(status)) {
        return res.status(400).json({ message: `invalid status: ${status}` });
      }
    }

    // 仅管理员可置顶/取消置顶；非管理员未显式提交时不触碰 is_pinned
    let is_pinned = undefined;
    if (req.body.is_pinned !== undefined) {
      is_pinned = req.user.role === 'admin' ? (req.body.is_pinned ? 1 : 0) : undefined;
    }

	// 校验 cover_image
	let cover_image = req.body.cover_image !== undefined ? req.body.cover_image : undefined;
	if (cover_image !== undefined) {
	  if (!validateCoverImage(cover_image)) {
	    return res.status(400).json({ message: 'invalid cover_image — must be /uploads/ path' });
	  }
	  // 标准化路径
	  cover_image = cover_image.replace(/\.\./g, '').replace(/\\/g, '/');
	}

    // post_type：仅管理员可修改
    let post_type_put = undefined;
    if (req.body.post_type !== undefined && req.user.role === 'admin') {
      if (typeof req.body.post_type === 'string' && ALLOWED_POST_TYPES.includes(req.body.post_type.toLowerCase())) {
        post_type_put = req.body.post_type.toLowerCase();
      } else {
        return res.status(400).json({ message: 'invalid post_type' });
      }
    }

    // 标签限制
    const tagList = req.body.tags;
    if (tagList && (!Array.isArray(tagList) || tagList.length > MAX_TAGS)) {
      return res.status(400).json({ message: `max ${MAX_TAGS} tags allowed` });
    }

    const title = req.body.title !== undefined ? sanitizeText(req.body.title, 200) : undefined;
    const excerpt = req.body.excerpt !== undefined ? sanitizeText(req.body.excerpt, 500) : undefined;
    const content = req.body.content !== undefined ? sanitizeContent(req.body.content) : undefined;

    // 禁止通过 PUT 将 title 或 content 清空
    if (title === '') return res.status(400).json({ message: 'title cannot be empty' });
    if (content === '') return res.status(400).json({ message: 'content cannot be empty' });

    const wordCount = content ? content.replace(/\s/g, '').length : undefined;
    const readTime = wordCount ? Math.max(1, Math.ceil(wordCount / 400)) + ' min read' : undefined;

    const published_at = status === 'published' ? new Date() : null;

    // ====== 单事务：正文 UPDATE + 标签同步 ======
    await conn.beginTransaction();

    // 构建动态 UPDATE
    const fields = {};
    if (title !== undefined)       fields.title = title;
    if (excerpt !== undefined)     fields.excerpt = excerpt;
    if (content !== undefined)     fields.content = content;
    if (status !== undefined)      fields.status = status;
    if (is_pinned !== undefined)   fields.is_pinned = is_pinned;  // 已预处理
    if (post_type_put !== undefined) fields.post_type = post_type_put;
    if (readTime !== undefined)    fields.read_time = readTime;
    if (wordCount !== undefined)   fields.word_count = wordCount;
    if (cover_image !== undefined) fields.cover_image = cover_image;
    if (status === 'published' && !rows[0].published_at) {
      fields.published_at = published_at;
    } else if (status && status !== 'published' && rows[0].published_at) {
      // 从 published 改到 draft/archived 时清除发布时间
      fields.published_at = null;
    }

    if (Object.keys(fields).length > 0) {
      const setClauses = Object.keys(fields).map(k => `${k} = ?`).join(', ');
      await conn.query(
        `UPDATE posts SET ${setClauses} WHERE id = ?`,
        [...Object.values(fields), rows[0].id]
      );
    }

    // 标签更新（同一事务）
    if (tagList && Array.isArray(tagList)) {
      await conn.query('DELETE FROM post_tags WHERE post_id = ?', [rows[0].id]);
      await syncTags(conn, rows[0].id, tagList);
    }

    await conn.commit();

    res.json({ message: 'post updated', slug });
  } catch (err) {
    // 仅在事务进行中才 rollback
    if (conn._protocolStarted !== false) {
      try { await conn.rollback(); } catch {}
    }
    console.error('update post error:', err);
    res.status(500).json({ message: 'internal server error' });
  } finally {
    conn.release();
  }
});

// ====== DELETE /api/posts/:slug — 删除文章（作者本人或管理员） ======
router.delete('/:slug', authRequired, authNoGuest, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    const { slug } = req.params;

    const [rows] = await conn.query('SELECT id, author_id, slug, image_dir FROM posts WHERE slug = ?', [slug]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'post not found' });
    }

    // 允许作者本人或 admin 删除
    if (rows[0].author_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'you are not the author' });
    }

    await conn.beginTransaction();

    // 删除文章关联的标签
    await conn.query('DELETE FROM post_tags WHERE post_id = ?', [rows[0].id]);
    // 删除文章
    await conn.query('DELETE FROM posts WHERE id = ?', [rows[0].id]);

    await conn.commit();

    // 尝试删除上传目录（不阻塞数据库操作）
    try {
      const dir = rows[0].image_dir
        ? path.join(__dirname, '../../', rows[0].image_dir)
        : path.join(__dirname, '../../uploads/posts', slug);
      if (fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    } catch (fsErr) {
      console.warn('Failed to clean up upload directory:', fsErr.message);
    }

    res.json({ message: 'post deleted', slug });
  } catch (err) {
    // 与 438/560 行保持一致：rollback 自身抛错不应变成 unhandledRejection
    try { await conn.rollback(); } catch {}
    console.error('delete post error:', err);
    res.status(500).json({ message: 'internal server error' });
  } finally {
    conn.release();
  }
});

// ====== POST /api/posts/:slug/like — 点赞/取消赞 ======
router.post('/:slug/like', authRequired, authNoGuest, async (req, res) => {
  try {
    const { slug } = req.params;

    const [rows] = await pool.query('SELECT id FROM posts WHERE slug = ?', [slug]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'post not found' });
    }

    const postId = rows[0].id;
    const userId = req.user.id;

    // 原子切换点赞：先尝试删除（若存在则取消），影响行数=0 则插入（点赞）
    // 避免并发请求同时读到"未点赞"导致重复 INSERT 主键冲突
    const [delResult] = await pool.query(
      'DELETE FROM post_likes WHERE user_id = ? AND post_id = ?',
      [userId, postId]
    );

    let liked;
    if (delResult.affectedRows > 0) {
      liked = false; // 取消点赞
    } else {
      // 点赞（INSERT IGNORE 防并发重复插入主键冲突）
      await pool.query(
        'INSERT IGNORE INTO post_likes (user_id, post_id) VALUES (?, ?)',
        [userId, postId]
      );
      liked = true;
    }

    const [count] = await pool.query('SELECT COUNT(*) AS count FROM post_likes WHERE post_id = ?', [postId]);
    return res.json({ liked, like_count: count[0]?.count || 0 });
  } catch (err) {
    console.error('like toggle error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

// ====== GET /api/posts/:slug/comments — 获取评论 ======
router.get('/:slug/comments', authOptional, async (req, res) => {
  try {
    const { slug } = req.params;

    // 校验文章存在
    const [rows] = await pool.query('SELECT id, status, author_id FROM posts WHERE slug = ?', [slug]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'post not found' });
    }
    // 非公开文章仅作者/admin 可看评论
    if (rows[0].status !== 'published') {
      const isAdmin = req.user && req.user.role === 'admin';
      const isAuthor = req.user && req.user.id === rows[0].author_id;
      if (!isAdmin && !isAuthor) {
        return res.status(404).json({ message: 'post not found' });
      }
    }

    const [comments] = await pool.query(
      `SELECT c.id, c.content, c.parent_id, c.created_at, c.updated_at,
              u.username, u.nickname, u.avatar
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC`,
      [rows[0].id]
    );

    // 结构化回复（嵌套一层）
    const topLevel = [];
    const replies = {};
    comments.forEach(c => {
      const item = {
        id: c.id,
        content: c.content,
        parent_id: c.parent_id,
        created_at: c.created_at,
        updated_at: c.updated_at,
        author: { username: c.username, nickname: c.nickname, avatar: c.avatar },
      };
      if (c.parent_id) {
        if (!replies[c.parent_id]) replies[c.parent_id] = [];
        replies[c.parent_id].push(item);
      } else {
        topLevel.push({ ...item, replies: [] });
      }
    });

    // 填充回复
    topLevel.forEach(c => {
      c.replies = replies[c.id] || [];
    });

    res.json({ comments: topLevel, total: comments.length });
  } catch (err) {
    console.error('get comments error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

// ====== POST /api/posts/:slug/comments — 发表评论 ======
router.post('/:slug/comments', authRequired, authNoGuest, commentLimiter, async (req, res) => {
  try {
    const { slug } = req.params;
    const content = req.body.content || '';
    const parentId = req.body.parent_id ? parseInt(req.body.parent_id) : null;

    if (!content.trim() || content.trim().length < 1) {
      return res.status(400).json({ message: 'comment content is required' });
    }

    // 内容清洗
    const cleaned = sanitizeText(content, 2000);

    if (!cleaned) {
      return res.status(400).json({ message: 'comment content is empty after sanitization' });
    }

    // 校验文章存在且公开（草稿/归档不允许评论）
    const [rows] = await pool.query('SELECT id, status FROM posts WHERE slug = ?', [slug]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'post not found' });
    }
    if (rows[0].status !== 'published') {
      return res.status(404).json({ message: 'post not found' });
    }

    const postId = rows[0].id;

    // 如果是回复，确认父评论存在且属于同一篇文章
    if (parentId) {
      const [parent] = await pool.query('SELECT id, post_id FROM comments WHERE id = ?', [parentId]);
      if (parent.length === 0 || parent[0].post_id !== postId) {
        return res.status(400).json({ message: 'invalid parent comment' });
      }
    }

    const [result] = await pool.query(
      'INSERT INTO comments (content, user_id, post_id, parent_id) VALUES (?, ?, ?, ?)',
      [cleaned, req.user.id, postId, parentId]
    );

    const [comment] = await pool.query(
      `SELECT c.id, c.content, c.parent_id, c.created_at, c.updated_at,
              u.username, u.nickname, u.avatar
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.id = ?`,
      [result.insertId]
    );

    res.status(201).json({
      message: 'comment posted',
      comment: {
        ...comment[0],
        author: { username: comment[0].username, nickname: comment[0].nickname, avatar: comment[0].avatar },
        replies: [],
      },
    });
  } catch (err) {
    console.error('post comment error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

// ====== DELETE /api/posts/:slug/comments/:id — 删除评论 ======
router.delete('/:slug/comments/:id', authRequired, authNoGuest, async (req, res) => {
  try {
    const commentId = parseInt(req.params.id);

    const [rows] = await pool.query('SELECT id, user_id FROM comments WHERE id = ?', [commentId]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'comment not found' });
    }

    // 只能删除自己的评论或管理员
    if (rows[0].user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'you cannot delete this comment' });
    }

    // CASCADE 会删除子回复
    await pool.query('DELETE FROM comments WHERE id = ?', [commentId]);

    res.json({ message: 'comment deleted' });
  } catch (err) {
    console.error('delete comment error:', err);
    res.status(500).json({ message: 'internal server error' });
  }
});

// ====== 辅助：同步标签（单事务内调用） ======
async function syncTags(conn, postId, tagList) {
  for (const item of tagList) {
    const name = sanitizeTag(typeof item === 'string' ? item : item.name || item);
    if (!name) continue;
    // 生成 slug：英文用原名，中文等非英文字符生成短 hash
    let tagSlug = name.toLowerCase().replace(/[^a-z0-9一-鿿]+/g, '-').replace(/^-|-$/g, '');
    if (!tagSlug || tagSlug === '-') {
      // 纯中文或无 ASCII 字符的标签，使用时间戳 hash + 随机后缀防冲突
      tagSlug = 'tag-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    }

    // upsert tag（原子处理并发：存在则复用 id，不存在则插入）
    // 先查
    const [existing] = await conn.query('SELECT id FROM tags WHERE name = ?', [name]);
    let tagId;
    if (existing.length > 0) {
      tagId = existing[0].id;
    } else {
      // 并发场景：另一个请求可能已插入同名 tag，用 INSERT IGNORE 防冲突后重新查询
      await conn.query(
        'INSERT IGNORE INTO tags (name, slug) VALUES (?, ?)',
        [name, tagSlug]
      );
      const [recheck] = await conn.query('SELECT id FROM tags WHERE name = ?', [name]);
      tagId = recheck[0]?.id;
      if (!tagId) {
        // 兜底：极端情况下仍拿不到，跳过该标签
        continue;
      }
    }

    // 关联
    await conn.query(
      'INSERT IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)',
      [postId, tagId]
    );
  }
}


module.exports = router;
