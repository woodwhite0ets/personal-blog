// 博客列表/文章页共用的格式化小工具。
// 编号、日期、阅读时长在深色档案体系里都是等宽数字，口径写死在这里，避免各页各写一套。

/** 千分位：21300 → 21,300 */
export function fmtNum(n) {
  return Number(n || 0).toLocaleString('en-US')
}

/** 后端给的是 "9 min read"，页面统一成「9 min read」 */
export function readMinutes(readTime) {
  const m = String(readTime || '').match(/\d+/)
  return m ? `${m[0]} min read` : ''
}

/** 列表里的日期·时长：2026-12-01 · 6 min read */
export function metaLine(post) {
  const date = String(post?.date || '').slice(0, 10)
  const read = readMinutes(post?.read_time)
  return [date, read].filter(Boolean).join(' · ')
}

/** 档案编号：按发布时间从新到旧倒序编号（最新一篇编号最大） */
export function archiveNo(indexFromNewest) {
  return String(Math.max(0, indexFromNewest)).padStart(3, '0')
}

/** 取第一篇主题名 */
export function topicOf(post) {
  const tag = post?.tags?.[0]
  const name = (typeof tag === 'string' ? tag : tag?.name) || post?.tag || ''
  // 历史数据里的兜底标签不是主题，列表里留空，避免占一列
  return name === 'uncategorized' ? '' : name
}
