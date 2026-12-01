<template>
  <div class="verify-page">
    <span class="edge-label" aria-hidden="true">Verify email · woodwhite's blog</span>

    <div class="verify-card">
      <div class="card-body">
        <router-link class="auth-brand" to="/blog" aria-label="woodwhite's blog">
          <span class="brand-mark-wrap" aria-hidden="true"><img class="brand-mark" src="/brand/opc-mark-color.svg" alt="" width="955" height="672" /></span>
          <span class="auth-brand-text">woodwhite's blog</span>
        </router-link>
        <!-- 加载中 -->
        <div v-if="loading" class="state deco-hero deco-hero-sm">
          <h1 class="auth-title">Verify email</h1>
          <span class="spinner" role="status" aria-label="Loading"></span>
          <span class="state-text">Verifying email…</span>
        </div>

        <!-- 成功 -->
        <div v-else-if="success" class="state success deco-hero deco-hero-sm">
          <h1 class="auth-title">Email verified</h1>
          <p class="verify-text">
            Email verified successfully!<br/>
            Welcome <strong>@{{ username }}</strong>
          </p>
          <router-link to="/blog" class="btn btn-primary">
             Enter the blog
          </router-link>
        </div>

        <!-- 失败 -->
        <div v-else class="state error deco-hero deco-hero-sm">
          <h1 class="auth-title">Verify email</h1>
          <p class="verify-text">{{ errorMessage }}</p>
          <router-link to="/RegisterPage" class="btn-register deco-link">
            Register again
          </router-link>
        </div>
        <span class="deco-end" aria-hidden="true"></span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '../../stores/auth.js'
import { applyPageMeta } from '../../utils/seo.js'
import { SITE } from '../../data/routeMeta.js'

const route = useRoute()
const { fetchMe } = useAuth()

const API_BASE = '/api'

const loading = ref(true)
const success = ref(false)
const errorMessage = ref('')
const username = ref('')

onMounted(async () => {
  applyPageMeta({
    title: "Verify email — woodwhite's blog",
    description: "Verify the email address for woodwhite's blog.",
    canonical: `${SITE.blog}/login`,
  })
  try {
    const token = route.params.token
    const res = await fetch(`${API_BASE}/auth/verify-email/${token}`)
    const data = await res.json()

    if (!res.ok) {
      errorMessage.value = data.message || 'Email verification failed. Try again.'
      return
    }

    success.value = true
    username.value = data.user?.username || ''

    // 验证成功 → 自动保存 JWT（同时清理 localStorage + sessionStorage 的游客态）
    if (data.token) {
      localStorage.setItem('token', data.token)
      localStorage.removeItem('guest_mode')
      localStorage.removeItem('guest_user')
      sessionStorage.removeItem('guest_mode')
      sessionStorage.removeItem('guest_user')
      await fetchMe()
    }
  } catch {
    errorMessage.value = 'Network error. Try again shortly.'
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.verify-page {
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--bg-deeper);
  font-family: var(--font-sans);
  color: var(--text);
  position: relative;
  overflow: hidden;
}

@keyframes glowPulse {
  0%, 100% { opacity: 0.6; transform: translateX(-50%) scale(1); }
  50% { opacity: 1; transform: translateX(-50%) scale(1.1); }
}

.verify-card {
  position: relative;
  width: 420px; max-width: 92vw;
  background-color: var(--bg-float);
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  box-shadow: 0 0 60px var(--shadow), 0 0 0 1px var(--overlay-a3) inset;
  overflow: hidden;
}

.card-body { padding: 40px 32px 32px; }

.state {
  display: flex; flex-direction: column; align-items: center;
  gap: 16px; text-align: center;
}

.state-text { font-size: 0.8125rem; color: var(--text-muted); }

/* Success */
.state.success .verify-icon {
  width: 56px; height: 56px;
  display: flex; align-items: center; justify-content: center;
  background: var(--ok-a10);
  border: 2px solid var(--ok);
  border-radius: 50%;
  font-size: 1.75rem; font-weight: 700; color: var(--ok);
}

.verify-text {
  font-size: 0.875rem; color: var(--text-secondary); line-height: 1.7; margin: 0;
}

.verify-text strong { color: var(--accent); font-weight: 600; }

.btn-register {
  font-family: inherit; font-size: 0.75rem; font-weight: 600;
  color: var(--accent); text-decoration: none; transition: color 0.2s;
}

.btn-register:hover { color: var(--accent-hover); }

/* Spinner */
.spinner {
  width: 24px; height: 24px;
  border: 2px solid var(--border);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 460px) {
  .card-body { padding: 32px 20px 24px; }
}

/* 统一：auth 卡片宽度 420 */
.login-card, .register-card, .verify-card, .card { max-width: 420px; margin: 0 auto; }
</style>

<style scoped>
.verify-page { min-height:100dvh; display:block; padding:72px 24px; background-color: var(--bg); }
.verify-card { width:100%; max-width:1000px; margin:0 auto; background:transparent; border:0; border-radius:0; box-shadow:none; }
.card-body { max-width:560px; margin:0 auto; padding:0; }
.auth-title { font-family:var(--font-hand); font-size: clamp(2.5rem,5vw,4rem); text-align:left; border-bottom:1px solid var(--border); padding-bottom:16px; }
.terminal-status { display:none; }

/* ===== 父级收口：清掉终端风残留（渐变/光晕/卡片阴影/装饰符号）===== */
.err-prefix, .terminal-status, .terminal-bar, .terminal-dot, .terminal-title,
.prompt-line, .prompt-arrow, .prompt-cmd, .status-dot, .status-sep,
.bg-glow, .verify-icon, .label-icon { display: none !important; }
.btn-glow { background: var(--accent) !important; box-shadow: none !important; }
.btn-glow::before { display: none !important; }
.login-card, .register-card, .verify-card, .card-body { box-shadow: none !important; animation: none !important; }
.login-page, .register-page, .verify-page { background-image: none !important; }
</style>
