<template>
  <div class="blog-page bk-page">
    <SiteNav />

    <LogHeader
      kicker="ABOUT"
      title="woodwhite"
      sub="A personal engineering log. Systems, models, and AI in production — notes on judgment calls and mistakes."
    />

    <main class="bk-wrap ab-main">
      <section class="bk-sec" aria-labelledby="ab-site">
        <p id="ab-site" class="bk-kicker">About this site</p>
        <div class="ab-cols">
          <div class="ab-text">
            <p>
              This is <strong>woodwhite's blog</strong>: engineering judgment from building systems,
              training models, and putting AI into production, plus the mistakes along the way.
              No product marketing, and nothing unfinished presented as shipped.
            </p>
            <p>
              Posts are archived by date and indexed by topic; short conclusions live in notes,
              and only ideas that stand on their own become posts. The site is self-maintained:
              Vue 3 frontend, Express 5 backend, MySQL, built locally and deployed.
            </p>
          </div>
          <dl class="ab-facts">
            <div><dt>Running projects</dt><dd>{{ projectCount }}</dd></div>
            <div><dt>Uptime</dt><dd>{{ runDays }} days</dd></div>
            <div><dt>Online data</dt><dd>{{ onlineData }}</dd></div>
            <div><dt>Stack</dt><dd>Vue 3 · Express 5 · MySQL</dd></div>
          </dl>
        </div>
      </section>

      <section class="bk-sec" aria-labelledby="ab-work">
        <div class="bk-sec-head">
          <p id="ab-work" class="bk-kicker">Current work</p>
          <a class="bk-more" :href="COMPANY + '/work'">Case studies →</a>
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
        <p id="ab-contact" class="bk-kicker">Contact</p>
        <div class="ab-contact">
          <div class="ab-contact-line">
            <span class="ab-contact-k">Email</span>
            <a class="bk-link" href="mailto:1903784785@qq.com">1903784785@qq.com</a>
          </div>
          <div class="ab-contact-line">
            <span class="ab-contact-k">GitHub</span>
            <a class="bk-link" href="https://github.com/woodwhite0ets" target="_blank" rel="noopener">github.com/woodwhite0ets</a>
          </div>
          <div class="ab-contact-line">
            <span class="ab-contact-k">WeChat</span>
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
const onlineData = '100K+'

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
    status: 'In progress',
    desc: 'This site: a Vue 3 + Express + MySQL full-stack engineering log with auth, posts, comments, likes, and an admin area.',
    tags: ['Vue 3', 'Express', 'MySQL', 'Docker'],
  },
  {
    name: 'Personal AI workstation',
    href: '/work/workstation',
    status: 'Always on',
    desc: 'A self-hosted Ubuntu server running local models, knowledge-base search, an MCP gateway, Git, and CI under systemd; exposed only through outbound tunnels.',
    tags: ['Ubuntu', 'systemd', 'llama.cpp', 'pgvector', 'MCP'],
  },
  {
    name: 'Power monitoring platform',
    status: 'Delivered',
    desc: 'An industrial power-monitoring system with multi-protocol data collection and integration.',
    tags: ['Data collection', 'Multi-protocol', 'Industrial IoT'],
  },
  {
    name: 'Yueqing charging map',
    href: '/work/charging-map',
    status: 'Delivered',
    desc: 'A charging-pile distribution and supervision system, upgraded from a single SQLite instance to Docker + PostGIS.',
    tags: ['PostGIS', 'Docker', 'GIS'],
  },
  {
    name: 'AI toolchain practice',
    href: '/work/notes',
    status: 'Ongoing',
    desc: 'Using and debugging Claude Code, CC Switch, Router, and DeepSeek, with configuration notes and conclusions written up as posts.',
    tags: ['Claude Code', 'AI tools', 'Productivity'],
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
