<template>
  <div class="blog-page bk-page">
    <SiteNav />

    <LogHeader
      kicker="关于 · ABOUT"
      title="木白智能"
      sub="一个人负责的 AI 应用交付。做系统、训模型、把 AI 接进具体业务，交付代码、部署脚本和运行手册。"
    />

    <main class="bk-wrap ab-main">
      <section class="bk-sec" aria-labelledby="ab-site">
        <p id="ab-site" class="bk-kicker">关于本站</p>
        <div class="ab-cols">
          <div class="ab-text">
            <p>
              这里是 <strong>木白智能 · 技术日志</strong>：记录做系统、训模型、把 AI 落到具体业务时的工程判断，
              以及踩过的坑。不写产品软文，也不把没上线的东西说成已经交付。
            </p>
            <p>
              文章按时间归档，主题按用途索引；短结论放在笔记里，能独立成篇的才写成文章。
              站点由自己维护：Vue 3 前端、Express 5 后端、MySQL，本机构建后部署。
            </p>
          </div>
          <dl class="ab-facts">
            <div><dt>在跑的项目</dt><dd>{{ projectCount }}</dd></div>
            <div><dt>连续运行</dt><dd>{{ runDays }} 天</dd></div>
            <div><dt>在线数据</dt><dd>{{ onlineData }}</dd></div>
            <div><dt>技术栈</dt><dd>Vue 3 · Express 5 · MySQL</dd></div>
          </dl>
        </div>
      </section>

      <section class="bk-sec" aria-labelledby="ab-work">
        <div class="bk-sec-head">
          <p id="ab-work" class="bk-kicker">在做的事</p>
          <a class="bk-more" :href="COMPANY + '/work'">案例库 →</a>
        </div>
        <ul class="bk-index ab-index">
          <li v-for="(p, i) in projects" :key="p.name" class="bk-index-item">
            <component
              :is="p.href ? 'a' : 'div'"
              class="bk-row ab-row"
              :href="p.href ? COMPANY + p.href : undefined"
            >
              <span class="bk-row-no">{{ String(i + 1).padStart(2, '0') }}</span>
              <span class="bk-row-title">
                {{ p.name }}<span class="ab-row-tags">{{ p.tags.join(' · ') }}</span>
              </span>
              <span class="bk-row-topic"></span>
              <span class="bk-row-meta">{{ p.status }}</span>
              <span class="bk-row-sub">{{ p.desc }}</span>
            </component>
          </li>
        </ul>
      </section>

      <section class="bk-sec" aria-labelledby="ab-contact">
        <p id="ab-contact" class="bk-kicker">联系方式</p>
        <div class="ab-contact">
          <div class="ab-contact-line">
            <span class="ab-contact-k">邮箱</span>
            <a class="bk-link" href="mailto:1903784785@qq.com">1903784785@qq.com</a>
          </div>
          <div class="ab-contact-line">
            <span class="ab-contact-k">GitHub</span>
            <a class="bk-link" href="https://github.com/woodwhite0ets" target="_blank" rel="noopener">github.com/woodwhite0ets</a>
          </div>
          <div class="ab-contact-line">
            <span class="ab-contact-k">微信</span>
            <span class="ab-contact-v">Woodwhite-0827</span>
          </div>
        </div>
      </section>
    </main>

    <SiteFooter />
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import SiteNav from '../common/SiteNav.vue'
import SiteFooter from '../common/SiteFooter.vue'
import LogHeader from '../common/LogHeader.vue'
import { SITE } from '../../data/routeMeta.js'
import { projects as companyProjects } from '../../data/projects.js'
import { systemStatus } from '../../data/systemStatus.js'

// 案例详情只在公司域维护一份
const COMPANY = SITE.company

// 数字与公司首页同源，不在页面里另写一份
const projectCount = companyProjects.length
const runDays = ref(systemStatus.metrics.find((m) => m.key === '连续运行')?.value ?? 95)
const onlineData = companyProjects.find((p) => p.slug === 'charging-map')?.result.match(/10\s*万\+/)?.[0] ?? '10 万+'

onMounted(async () => {
  try {
    const res = await fetch('/api/stats')
    if (!res.ok) return
    const data = await res.json()
    if (Number(data.uptimeDays) > 0) runDays.value = Number(data.uptimeDays)
  } catch { /* 接口不可用时沿用静态值 */ }
})

const projects = [
  {
    name: 'woodwhite@blog',
    href: '/work/blog',
    status: '进行中',
    desc: '本站：Vue 3 + Express + MySQL 的全栈技术日志，含认证、文章、评论、点赞与管理后台。',
    tags: ['Vue 3', 'Express', 'MySQL', 'Docker'],
  },
  {
    name: '个人 AI 工作站',
    href: '/work/workstation',
    status: '长期运行',
    desc: '一台自建 Ubuntu 服务器，systemd 托管本地模型、知识库检索、MCP 网关、Git 与 CI；对外只经出站隧道暴露。',
    tags: ['Ubuntu', 'systemd', 'llama.cpp', 'pgvector', 'MCP'],
  },
  {
    name: '智能电力监控平台',
    status: '已交付',
    desc: '面向工业场景的电力监控系统，支持多种协议的数据采集与整合。',
    tags: ['数据采集', '多协议', '工业物联网'],
  },
  {
    name: '乐清市充电桩分布图',
    href: '/work/charging-map',
    status: '已交付',
    desc: '充电桩分布与检定监管系统，经历过从单体 SQLite 到 Docker + PostGIS 的架构升级。',
    tags: ['PostGIS', 'Docker', 'GIS 可视化'],
  },
  {
    name: 'AI 工具链实践',
    href: '/work/notes',
    status: '持续',
    desc: '围绕 Claude Code / CC Switch / Router / DeepSeek 的使用与排障，把配置方法和结论写成文章。',
    tags: ['Claude Code', 'AI 工具', '效率'],
  },
]
</script>

<style scoped>
.ab-main { padding-top: 34px; padding-bottom: 76px; }

.ab-cols {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 300px);
  gap: 48px;
  padding-top: 20px;
}
.ab-text p {
  margin: 0 0 16px;
  max-width: 62ch;
  font-family: var(--bk-serif);
  font-size: 16px;
  line-height: 1.95;
  color: var(--text-secondary);
}
.ab-text p:last-child { margin-bottom: 0; }
.ab-text strong { font-weight: 500; color: var(--ink); }

.ab-facts {
  margin: 0;
  border-top: 1px solid var(--line);
}
.ab-facts > div {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--line);
}
.ab-facts dt {
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--faint);
}
.ab-facts dd {
  margin: 0;
  font-family: var(--bk-mono);
  font-size: 12px;
  color: var(--text);
  text-align: right;
}

.ab-row { align-items: start; }
.ab-row .bk-row-title { display: block; }
.ab-row-tags {
  display: block;
  margin-top: 4px;
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.06em;
  color: var(--faint);
}
.ab-row .bk-row-no,
.ab-row .bk-row-topic,
.ab-row .bk-row-meta { padding-top: 6px; }
.ab-row .bk-row-topic { white-space: normal; }
a.ab-row:hover .bk-row-title { color: var(--signal-hover); }

.ab-contact { margin-top: 20px; border-top: 1px solid var(--line); }
.ab-contact-line {
  display: flex;
  align-items: baseline;
  gap: 24px;
  padding: 14px 0;
  border-bottom: 1px solid var(--line);
}
.ab-contact-k {
  width: 64px;
  flex: none;
  font-family: var(--bk-mono);
  font-size: 10px;
  letter-spacing: 0.1em;
  color: var(--faint);
}
.ab-contact-v { font-size: 13px; color: var(--text); }

@media (max-width: 720px) {
  .ab-main { padding-top: 22px; }
  .ab-cols { grid-template-columns: minmax(0, 1fr); gap: 26px; }
  .ab-row .bk-row-topic,
  .ab-row .bk-row-meta { display: none; }
  .ab-row .bk-row-sub { display: block; }
}
</style>
