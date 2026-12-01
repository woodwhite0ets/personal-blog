// Markdown 源码 → 纯文本（SSR 摘要 / noscript 回退正文用）
//
// 只做「去标记」，不做完整解析：文章正文是 Markdown，但 SEO description 和
// 无 JS 回退只需要可读的文字，不需要保留样式。代码块整体丢弃（对摘要无意义）。

function stripInline(src) {
  return String(src || '')
    // 图片：alt 与地址都不要
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/!\[[^\]]*\]?/g, '')
    // 链接：保留文字，丢掉地址
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // HTML 注释 / 标签
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    // 强调 / 行内代码
    .replace(/(\*{1,3})([^*]+)\1/g, '$2')
    .replace(/(_{1,3})([^_]+)\1/g, '$2')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    // 表格竖线
    .replace(/\|/g, ' ');
}

// 把 Markdown 压成单行纯文本，用于 meta description
function stripMd(src) {
  return stripInline(
    String(src || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/~~~[\s\S]*?~~~/g, ' ')
      .replace(/`[^`]*`/g, ' ')
      .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
      .replace(/^[ \t]{0,3}>[ \t]?/gm, '')
      .replace(/^[ \t]{0,3}[-*+][ \t]+/gm, '')
      .replace(/^[ \t]{0,3}\d+[.)][ \t]+/gm, '')
      .replace(/[ \t]*\|[ \t]*/g, ' ')
  )
    .replace(/(^|\s)[#*_~`]+(?=\s|$)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripMdDeep(src) {
  return stripInline(
    String(src || '')
      .replace(/```[\s\S]*?```/g, '\n\n')
      .replace(/~~~[\s\S]*?~~~/g, '\n\n')
      .replace(/^[ \t]{0,3}#{1,6}[ \t]+/gm, '')
      .replace(/^[ \t]{0,3}>[ \t]?/gm, '')
      .replace(/^[ \t]{0,3}[-*+][ \t]+/gm, '')
      .replace(/^[ \t]{0,3}\d+[.)][ \t]+/gm, '')
  );
}

// Markdown → 纯文本段落数组（保留自然段），总长度不超过 maxChars
function mdToParagraphs(src, maxChars = 2000) {
  const blocks = stripMdDeep(src)
    .split(/\n\s*\n/)
    .map((b) => b.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const out = [];
  let total = 0;
  for (const block of blocks) {
    if (total >= maxChars) break;
    const room = maxChars - total;
    const text = block.length > room ? block.slice(0, room) : block;
    out.push(text);
    total += text.length;
  }
  return out;
}

module.exports = { stripMd, mdToParagraphs };
