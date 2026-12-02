<template>
  <header class="navbar navbar--site" :class="isCompany ? 'navbar--company' : 'navbar--blog'">
    <div class="navbar-inner">
      <router-link v-if="isCompany" to="/" class="brand" title="回到 woodwhite · 公司主页" aria-label="woodwhite，公司主页">
        <img class="brand-mark" src="/brand/opc-mark-color.svg" alt="" width="955" height="672" aria-hidden="true" />
        <span class="brand-text">woodwhite</span>
      </router-link>
      <!-- 博客顶栏：公司站同款 SVG 标识 + WOODWHITE'S BLOG 字标 -->
      <router-link v-else to="/blog" class="brand brand--log" title="woodwhite's blog" aria-label="woodwhite's blog">
        <BrandMark class="brand-mark--log" />
        <span class="brand-cn brand-cn-full">woodwhite's blog</span>
        <span class="brand-cn brand-cn-short" aria-hidden="true">woodwhite</span>
      </router-link>
      <nav ref="navLinksRef" class="nav-links" :class="{ open: navOpen }" @click="navOpen = false">
        <template v-for="l in navLinks" :key="l.to || l.href">
          <a
            v-if="l.href"
            :href="l.href"
            :target="l.external ? '_blank' : undefined"
            :rel="l.external ? 'noopener noreferrer' : undefined"
          >{{ l.label }}</a>
          <router-link v-else :to="l.to"> {{ l.label }}
          </router-link>
        </template>
        <template v-if="!isCompany">
          <router-link v-if="!isLoggedIn" to="/login" class="nav-drawer-auth">登录</router-link>
          <router-link v-else :to="`/user/${currentUser?.username}`" class="nav-drawer-auth">我的主页</router-link>
        </template>
      </nav>
      <div class="nav-actions">
        <slot name="search" />
        <!-- 公司站：右端只有一个主行动（跟博客「新文章」同一个按钮配方） -->
        <router-link v-if="isCompany" class="btn-write" to="/contact">项目咨询</router-link>
        <template v-else>
        <router-link v-if="!isLoggedIn" to="/login" class="btn-login">登录</router-link>
        <template v-else>
          <router-link to="/editor" class="btn-write">
            <span class="btn-write-icon">+</span> 写文章
          </router-link>
          <div class="user-menu-wrap" ref="userMenuRef">
            <button class="btn-user" @click="showUserMenu = !showUserMenu">
              <UserAvatar :src="currentUser?.avatar" :alt="currentUser?.nickname || currentUser?.username || '?'" size="sm" />
              <span class="user-name">@{{ currentUser?.username }}</span>
              <span class="user-caret" :class="{ open: showUserMenu }">▾</span>
            </button>
            <Transition name="pop">
            <div v-if="showUserMenu" class="user-dropdown">
              <router-link v-if="isAdmin" to="/admin/dashboard" class="dropdown-item admin-link" @click="showUserMenu = false">
                管理后台
              </router-link>
              <router-link :to="`/user/${currentUser?.username}`" class="dropdown-item" @click="showUserMenu = false">
                我的主页
              </router-link>
              <button class="dropdown-item logout" @click="handleLogout">
                退出登录
              </button>
            </div>
            </Transition>
          </div>
        </template>
        </template>
      </div>
      <button ref="navToggleRef" class="nav-toggle" :class="{ open: navOpen }" @click="navOpen = !navOpen" aria-label="菜单" :aria-expanded="navOpen"><span></span><span></span><span></span></button>
    </div>
  </header>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import UserAvatar from './UserAvatar.vue'
import BrandMark from './BrandMark.vue'
import { useAuth } from '../../stores/auth.js'

const props = defineProps({
  // blog＝博客顶栏；company＝公司站顶栏（同一套尺寸/材质，只换链接与行动区）
  variant: { type: String, default: 'blog' },
})
const isCompany = computed(() => props.variant === 'company')

const route = useRoute()
const { currentUser, isLoggedIn, isAdmin, logout } = useAuth()

const blogLinks = [
  { to: '/blog', label: '首页' },
  { to: '/forum', label: '文章' },
  { to: '/series', label: '系列' },
  { to: '/tags', label: '主题' },
  { to: '/ai', label: 'AI' },
  { to: '/about', label: '关于' },
  { href: 'https://woodwhite.top', label: '公司 ↗' },
]
const companyLinks = [
  { to: '/', label: '首页' },
  { to: '/work', label: '案例' },
  { to: '/stack', label: '能力' },
  { to: '/business', label: '业务' },
  { to: '/contact', label: '联系' },
  { to: '/blog', label: '博客' },
]
const navLinks = computed(() => (isCompany.value ? companyLinks : blogLinks))

const navOpen = ref(false)
const showUserMenu = ref(false)
const userMenuRef = ref(null)
const navLinksRef = ref(null)
const navToggleRef = ref(null)

function handleLogout() {
  showUserMenu.value = false
  logout()
}

function handleClickOutside(e) {
  if (userMenuRef.value && !userMenuRef.value.contains(e.target)) showUserMenu.value = false
  if (!navOpen.value) return
  // 抽屉在手机上铺满右侧，点遮罩就是点到这儿：收起
  if (navLinksRef.value?.contains(e.target)) return
  if (navToggleRef.value?.contains(e.target)) return
  navOpen.value = false
}

function handleKeydown(e) {
  if (e.key === 'Escape' && navOpen.value) {
    navOpen.value = false
    navToggleRef.value?.focus() // 焦点回到触发按钮，别丢在页面顶上
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
  document.addEventListener('keydown', handleKeydown)
})
onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
  document.removeEventListener('keydown', handleKeydown)
})
// 抽屉打开后把焦点送进菜单；否则 Tab 会跳过它（抽屉在 DOM 里排在汉堡按钮之前）
watch(navOpen, async (open) => {
  if (!open) return
  await nextTick()
  // 抽屉靠 visibility 显隐，样式生效后再聚焦，否则 focus() 会被忽略
  requestAnimationFrame(() => { navLinksRef.value?.querySelector('a')?.focus() })
})
watch(() => route.fullPath, () => { navOpen.value = false; showUserMenu.value = false })
</script>

<style scoped>
.navbar {
  position: sticky; top: 0; z-index: 100;
  background: var(--navbar-bg);
  backdrop-filter: blur(16px);
  border-bottom: 1px solid var(--border);
}
.navbar-inner {
  max-width: 1200px; margin: 0 auto; padding: 0 32px;
  height: 64px; display: flex; align-items: center; gap: 40px;
}
.brand { display: flex; align-items: baseline; gap: 4px; flex-shrink: 0; text-decoration: none; font-size: 0.875rem; font-weight: 600; }
.brand-text { font-family: var(--font-display); font-size: 1.1875rem; font-weight: 600; letter-spacing: -0.02em; color: var(--text-bright); white-space: nowrap; }

/* ---------- 博客顶栏：56px，细宋体品牌 + 等宽小字 ---------- */
/* style.css 里 .navbar.navbar.navbar--site 会统一去掉分隔线；博客 variant
   按规格补回 1px 发丝线（含边总高 57px，和公司站同一个算法）。 */
.navbar.navbar--site.navbar--blog {
  background: rgba(13, 15, 17, 0.72);
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}
/* 顶栏与版心同轴：盒子宽度吃 tokens.css §3 的 --page-inner（首页与内容页共用同一条轴），
   品牌字落在「版心左缘 + gutter」（1440 → 137.6），与首页现状逐像素一致。
   要让品牌字正好贴版心左缘（80/320/640）得把这里的横 padding 归零——那会改动首页顶栏，
   属于另一次独立决策，本规则先按现状对齐。 */
.navbar--blog .navbar-inner { height: 56px; gap: 32px; max-width: none; width: var(--page-inner); margin-inline: auto; padding: 0 var(--page-gutter); }
.brand--log { align-items: center; gap: 4px; }
.brand--log .brand-mark--log {
  flex: 0 0 auto;
  align-self: center;
}
.brand-cn {
  font-family: var(--font-mono);
  font-weight: 500;
  font-size: 0.8125rem;
  line-height: 1;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-bright);
  white-space: nowrap;
}
.brand-cn-short { display: none; }
@media (max-width: 560px) {
  .brand-cn-full { display: none; }
  .brand-cn-short { display: block; letter-spacing: 0.08em; }
}
.navbar--blog .nav-links { gap: 22px; }
.navbar--blog .nav-links a { font-size: 0.8125rem; font-weight: 400; letter-spacing: 0.02em; color: var(--text-secondary); }
.navbar--blog .nav-links a:hover,
.navbar--blog .nav-links a.router-link-active { color: var(--text-bright); }
.navbar--blog .nav-links a::after { background: var(--accent); bottom: -6px; }
.navbar--blog .btn-login { height: 34px; padding: 0 14px; border-radius: 0; font-size: 0.8125rem; border-color: var(--border); }
.navbar--blog .btn-login:hover { background: transparent; color: var(--text-bright); border-color: var(--border-strong); }
.navbar--blog .btn-write { height: 34px; padding: 0 16px; border-radius: 0; font-size: 0.8125rem; background: var(--text-bright); color: var(--bg); }
.navbar--blog .btn-write:hover { background: #fff; color: var(--bg); }
.navbar--blog .nav-toggle { border-radius: 0; }
.nav-links { display: flex; gap: 32px; flex: 1; }
.nav-links a { display: flex; align-items: center; gap: 6px; text-decoration: none; font-size: 0.9375rem; font-weight: 450; color: var(--text-secondary); transition: color var(--dur-hover) var(--ease-out); position: relative; white-space: nowrap; }
.nav-links a:hover, .nav-links a.router-link-active { color: var(--text-bright); }
.nav-links a::after {
  content: ''; position: absolute; left: 0; bottom: -4px;
  width: 100%; height: 1px; background: var(--text-bright);
  transform: scaleX(0); transform-origin: left;
  transition: transform .3s var(--ease-spring);
}
.nav-links a:hover::after, .nav-links a.router-link-active::after { transform: scaleX(1); }
.nav-actions { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
.btn-login { display: inline-flex; align-items: center; height: 38px; padding: 0 16px; font: inherit; font-size: 0.875rem; font-weight: 500; color: var(--text-bright); text-decoration: none; border: 1px solid var(--border-strong); border-radius: 8px; transition: color .2s var(--ease-out), background-color .2s var(--ease-out), border-color .2s var(--ease-out); }
.btn-login:hover { background: var(--text-bright); color: var(--bg); border-color: var(--text-bright); }
.btn-write { display: inline-flex; align-items: center; gap: 6px; height: 38px; padding: 0 18px; font: inherit; font-size: 0.875rem; font-weight: 500; color: var(--bg); background: var(--text-bright); border-radius: 8px; text-decoration: none; transition: color .2s var(--ease-out), background-color .2s var(--ease-out); }
.btn-write:hover { background: var(--accent); color: var(--on-accent); }
.btn-write-icon { font-size: 0.9375rem; font-weight: 700; }
.user-menu-wrap { position: relative; }
.btn-user { display: flex; align-items: center; gap: 8px; padding: 4px 12px 4px 4px; font: inherit; font-size: 0.75rem; color: var(--text); background: var(--overlay-a4); border: 1px solid var(--border-strong); border-radius: 999px; cursor: pointer; transition: color 0.2s, background-color 0.2s, border-color 0.2s, opacity 0.2s, transform 0.2s, box-shadow 0.2s; }
.btn-user:hover { border-color: var(--accent); background: var(--accent-a6); }
.user-name { font-weight: 500; color: var(--text-secondary); }
.user-caret { font-size: 0.6875rem; color: var(--text-muted); transition: transform 0.2s; }
.user-caret.open { transform: rotate(180deg); }
.user-dropdown { position: absolute; top: calc(100% + 8px); right: 0; transform-origin: top right; min-width: 180px; background-color: var(--bg-float); border: 1px solid var(--border-strong); border-radius: 8px; overflow: hidden; box-shadow: 0 12px 40px var(--shadow); z-index: 200; }
.dropdown-item { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 14px; font: inherit; font-size: 0.75rem; font-weight: 500; color: var(--text-secondary); background: none; border: none; text-decoration: none; cursor: pointer; transition: color 0.15s, background-color 0.15s, border-color 0.15s, opacity 0.15s, transform 0.15s, box-shadow 0.15s; }
.dropdown-item.admin-link { color: var(--accent); border-bottom: 1px solid var(--border); }
.dropdown-item.admin-link:hover { background: var(--accent-a6); }
.dropdown-item.logout:hover { color: var(--err); }
.nav-toggle { display: none; position: relative; z-index: 120; flex-direction: column; justify-content: center; align-items: center; gap: 5px; width: 44px; height: 44px; background: none; border: 1px solid var(--border-strong); border-radius: 12px; cursor: pointer; padding: 0; }
.nav-toggle span { display: block; width: 16px; height: 2px; background: var(--text-dim); border-radius: 4px; transition: transform 0.2s, opacity 0.2s; }
.nav-toggle.open span:nth-child(1) { transform: translateY(6px) rotate(45deg); }
.nav-toggle.open span:nth-child(2) { opacity: 0; }
.nav-toggle.open span:nth-child(3) { transform: translateY(-6px) rotate(-45deg); }
@media (max-width: 1000px) {
  .navbar-inner { gap: 18px; }
  .nav-links { gap: 16px; }
}

@media (max-width: 1000px) {
  .navbar-inner { padding: 0 16px; gap: 12px; }
  /* 抽屉改成「从右滑入」：display 常驻 + translateX 位移，
     关闭时 visibility:hidden 一并把链接移出 tab 顺序与无障碍树。 */
  .nav-links {
    position: fixed; top: 0; right: 0; bottom: 0;
    display: flex; flex-direction: column; align-items: stretch; gap: 0;
    width: min(78vw, 300px);
    height: 100svh;
    background-color: var(--bg); border-left: 1px solid var(--border);
    padding: 72px 20px 24px; z-index: 95;
    box-shadow: -8px 0 24px var(--shadow-soft);
    transform: translateX(100%); visibility: hidden;
    overscroll-behavior: contain;
    /* 打开时立刻可见（首帧仍 hidden 时 focus() 会被浏览器拒绝）；关闭时等滑出结束再隐藏 */
    transition: transform .3s cubic-bezier(.32,.72,0,1), visibility 0s linear .3s;
  }
  .nav-links::before {
    content: ''; position: fixed; inset: 0; background: var(--modal-overlay);
    opacity: 0; z-index: -1;
    transition: opacity .3s cubic-bezier(.32,.72,0,1);
  }
  .nav-links.open { transform: none; visibility: visible; transition: transform .3s cubic-bezier(.32,.72,0,1), visibility 0s; }
  .nav-links.open::before { opacity: 1; }
  .nav-links a { min-height: 44px; padding: 14px 6px; border-bottom: 1px solid var(--border); font-size: 0.875rem; }
  .nav-toggle { display: flex; flex: 0 0 34px; }
  /* 只有进入抽屉模式才允许品牌名让位：先收缩、必要时省略，
     宽度下限保证「woodwhite…」至少能看到几个字，而不是只剩一个省略号 */
  .brand { flex-shrink: 1; min-width: 0; }
  .brand-text { overflow: hidden; text-overflow: ellipsis; min-width: 9ch; }
  .brand-cn { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  /* 导航链接隐藏后失去 flex:1 的占位，动作区需要自己靠右 */
  .nav-actions { gap: 8px; margin-left: auto; }
  .user-name, .user-caret { display: none; }
}

@media (max-width: 480px) {
  .brand-text { font-size: 1.125rem; }
  .nav-actions { gap: 6px; }
  .btn-login { padding: 7px 12px; font-size: 0.8125rem; }
}

/* 320–380：超窄屏保住搜索（入口一旦藏掉手机上就搜不了文章），
   改把登录按钮挪进抽屉；同时收紧内边距与品牌字号。 */
@media (max-width: 380px) {
  .navbar-inner { padding: 0 10px; gap: 6px; }
  .brand-text { font-size: 1rem; }
  .btn-login { display: none; }
}
.nav-links .nav-drawer-auth { display: none; }
@media (max-width: 768px) {
  .nav-links .nav-drawer-auth { display: block; font-size: 0.875rem; padding: 14px 6px 0; color: var(--accent); }
  .nav-actions .btn-write, .nav-actions .btn-login { height: 44px; }
}
</style>
