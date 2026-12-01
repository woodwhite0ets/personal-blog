<template>
  <!-- 公司域：走公司站的壳（顶栏 + 页脚 + 按钮语言），不要把人丢到博客 -->
  <CompanyShell v-if="onCompany">
    <div class="co-main">
      <section class="co-sec">
        <p class="co-nf-code" aria-hidden="true">404</p>
        <h1 class="co-page-title">这一页不见了</h1>
        <p class="co-lead">你要找的内容可能已被移动或删除；从下面两个入口都能继续看。</p>
        <div class="co-actions">
          <router-link class="co-btn co-btn-solid" to="/">回公司首页</router-link>
          <router-link class="co-btn" to="/work">看案例</router-link>
        </div>
      </section>
    </div>
  </CompanyShell>

  <!-- 博客域：深色档案壳 + 顶栏 + 星点底 + 像素标识 -->
  <div v-else class="blog-page bk-page nf-page">
    <SiteNav />
    <main class="bk-wrap nf-main">
      <router-link class="nf-brand" to="/blog" aria-label="woodwhite 的博客，博客首页">
        <span class="nf-mark" aria-hidden="true"><PixelMark class="brand-mark-img" /></span>
        <span class="nf-brand-text">woodwhite</span>
        <span class="nf-brand-sub">的博客</span>
      </router-link>
      <p class="bk-kicker">404 · NOT FOUND</p>
      <h1 class="nf-title">这一页不见了</h1>
      <p class="nf-text">你要找的内容可能已被移动或删除。</p>
      <router-link to="/blog" class="nf-link">回到首页</router-link>
    </main>
  </div>
</template>

<script setup>
import { defineAsyncComponent, onMounted } from 'vue'
import SiteNav from './common/SiteNav.vue'
import PixelMark from './common/PixelMark.vue'
import { isCompanyHost } from '../utils/host.js'

// 公司壳只在公司域 404 才加载；博客域不把公司样式带进页面
const CompanyShell = defineAsyncComponent(() => import('./Company/CompanyShell.vue'))

const onCompany = isCompanyHost()

onMounted(() => {
  // 404 不在 meta 表里，标题自己写，别让标签页停在上一个页面的标题
  const title = onCompany ? '页面不存在 — 木白 woodwhite' : '页面不存在 — woodwhite 的博客'
  document.title = title
  if (onCompany) return
  // 博客 404：og / twitter 与 <title> 同值，描述也换成这一页的
  const desc = '你要找的内容可能已被移动或删除。'
  const set = (selector, value) => document.querySelector(selector)?.setAttribute('content', value)
  set('meta[property="og:title"]', title)
  set('meta[name="twitter:title"]', title)
  set('meta[name="description"]', desc)
  set('meta[property="og:description"]', desc)
  set('meta[name="twitter:description"]', desc)
})
</script>

<style scoped>
.nf-main { padding-top: 72px; padding-bottom: 120px; }
.nf-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 44px;
  color: var(--ink);
  text-decoration: none;
}
.nf-mark {
  display: inline-flex;
  width: 28px;
  height: 28px;
  align-items: center;
  justify-content: center;
}
.nf-mark .brand-mark-img { width: 28px; height: 20px; }
.nf-brand-text {
  font-family: var(--font-display);
  font-size: 1.1875rem;
  font-weight: 600;
  letter-spacing: -0.02em;
  color: var(--ink);
}
.nf-brand-sub {
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.18em;
  color: var(--faint);
}
.nf-brand:focus-visible { outline: 2px solid var(--signal); outline-offset: 4px; }
.nf-title {
  margin: 12px 0 0;
  font-family: var(--bk-serif);
  font-weight: 300;
  font-size: clamp(44px, 7vw, 84px);
  line-height: 1.08;
  letter-spacing: 0.02em;
  color: var(--ink);
}
.nf-text {
  margin: 18px 0 30px;
  font-size: 15px;
  line-height: 1.8;
  color: var(--text-secondary);
}
.nf-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-family: var(--bk-mono);
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--text);
  text-decoration: none;
  border-bottom: 1px solid var(--line);
}
.nf-link:hover { color: var(--ink); border-color: var(--ink); }
.nf-link:focus-visible { outline: 2px solid var(--signal); outline-offset: 4px; }
@media (max-width: 860px) {
  .nf-main { padding-top: 52px; padding-bottom: 88px; }
  .nf-brand { margin-bottom: 36px; }
}

.co-nf-code {
  margin: 0 0 10px; font-family: var(--font-mono); font-size: 0.75rem;
  letter-spacing: .18em; color: var(--accent);
}
</style>
