<template>
  <section v-if="items.length" class="ai-snip">
    <p class="ai-snip-sub bk-mono">
      按 24 小时 Star 增量排榜，中文介绍由本机模型生成{{ date ? ` · 最新一期 ${date}` : '' }}
    </p>

    <ol class="ai-snip-list">
      <li v-for="(item, i) in items" :key="item.repo" class="ai-snip-item" :class="{ lead: i === 0 }">
        <span class="ai-snip-rank" aria-hidden="true">{{ String(item.rank).padStart(2, '0') }}</span>
        <div class="ai-snip-body">
          <a class="ai-snip-name" :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.repo }}</a>
          <p class="ai-snip-desc">{{ item.desc_zh || item.desc_en || '' }}</p>
        </div>
        <span class="ai-snip-stat">
          <template v-if="item.star_gain > 0">+{{ formatNumber(item.star_gain) }}</template>
          <template v-else>★ {{ formatNumber(item.stars) }}</template>
        </span>
      </li>
    </ol>
  </section>
</template>

<script setup>
// 数据由首页（/api/ai-daily/latest?limit=3）或 AI 榜页传入；空数据由调用方整块隐藏
defineProps({
  items: { type: Array, default: () => [] },
  date: { type: String, default: '' },
})

function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US')
}
</script>

<style scoped>
.ai-snip { padding: 0; }
.ai-snip-sub {
  margin: 0 0 6px;
  font-size: 10.5px;
  letter-spacing: 0.06em;
  color: var(--faint);
  text-transform: none;
}
.ai-snip-list { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
.ai-snip-item {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) auto;
  gap: 0 16px;
  align-items: baseline;
  padding: 13px 0;
  border-bottom: 1px solid var(--line);
}
.ai-snip-rank {
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 10.5px;
  letter-spacing: 0.06em;
  color: var(--faint);
}
.ai-snip-body { min-width: 0; }
.ai-snip-name {
  display: block;
  font-family: var(--bk-mono);
  font-size: 13px;
  font-weight: 400;
  color: var(--text-bright);
  text-decoration: none;
  word-break: break-word;
  transition: color var(--dur-hover) var(--ease-out);
}
.ai-snip-name:hover { color: var(--signal-hover); }
.ai-snip-name:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.ai-snip-desc {
  margin: 4px 0 0;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--text-secondary);
  display: -webkit-box;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ai-snip-stat {
  font-family: var(--bk-mono);
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: var(--ok);
  white-space: nowrap;
  letter-spacing: 0.02em;
}

/* 第一名：整段唯一的峰值，字号拉开，其余四行保持安静 */
.ai-snip-item.lead {
  grid-template-columns: minmax(0, 1fr) auto;
  padding: 16px 0 20px;
  margin: 0;
  border-radius: 0;
  background: none;
}
.ai-snip-item.lead .ai-snip-rank { display: none; }
.ai-snip-item.lead .ai-snip-name { font-size: 20px; letter-spacing: 0.01em; }
.ai-snip-item.lead .ai-snip-desc {
  margin-top: 6px;
  font-size: 13.5px;
  -webkit-line-clamp: 2;
  line-clamp: 2;
}
.ai-snip-item.lead .ai-snip-stat { font-size: 13.5px; }

@media (max-width: 720px) {
  .ai-snip-item { grid-template-columns: 28px minmax(0, 1fr); }
  .ai-snip-stat { grid-column: 2; margin-top: 4px; }
  .ai-snip-item.lead .ai-snip-stat { grid-column: 2; }
}
</style>
