<template>
  <div class="reset-page">
    <span class="edge-label" aria-hidden="true">Reset password · woodwhite's blog</span>

    <div class="card">
      <div class="card-body">
        <router-link class="auth-brand" to="/blog" aria-label="woodwhite's blog">
          <span class="brand-mark-wrap" aria-hidden="true"><img class="brand-mark" src="/brand/opc-mark-color.svg" alt="" width="955" height="672" /></span>
          <span class="auth-brand-text">woodwhite's blog</span>
        </router-link>
        <div class="header deco-hero deco-hero-sm">
          <h1 class="auth-title">Reset password</h1>
          <p class="subtitle">
             Set a new password (at least 8 characters, letters and digits)
          </p>
        </div>

        <!-- 成功状态 -->
        <div v-if="done" class="success-box">
          <div class="success-icon">✓</div>
          <p class="success-text">Password reset successfully</p>
          <router-link to="/login" class="btn-back">Back to sign in</router-link>
        </div>

        <!-- 表单 -->
        <form v-else @submit.prevent="handleReset" class="form">
          <div class="field">
            <label for="password">New password</label>
            <div class="input-wrap">
              <input
                id="password"
                v-model="form.password" name="password"
                type="password"
                placeholder="••••••••"
                autocomplete="new-password"
                :class="{ error: errors.password }"
              />
            </div>
            <span v-if="errors.password" class="field-error">
              {{ errors.password }}
            </span>
          </div>

          <div class="field">
            <label for="confirm">Confirm password</label>
            <div class="input-wrap">
              <input
                id="confirm"
                v-model="form.confirm" name="password-confirm"
                type="password"
                placeholder="••••••••"
                autocomplete="new-password"
                :class="{ error: errors.confirm }"
              />
            </div>
            <span v-if="errors.confirm" class="field-error">
              {{ errors.confirm }}
            </span>
          </div>

          <button type="submit" class="btn btn-primary btn-block" :disabled="loading">
            <span v-if="loading" class="spinner" role="status" aria-label="Submitting"></span>
            
            {{ loading ? 'Resetting…' : 'Reset password' }}
          </button>
        </form>

        <p class="back-link">
          <router-link to="/login" class="deco-link">Back to sign in</router-link>
        </p>
        <span class="deco-end" aria-hidden="true"></span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { applyPageMeta } from '../../utils/seo.js'
import { SITE } from '../../data/routeMeta.js'

const route = useRoute()

onMounted(() => {
  applyPageMeta({
    title: "Reset password — woodwhite's blog",
    description: "Reset the password for your woodwhite's blog account.",
    canonical: `${SITE.blog}/login`,
  })
})

const form = reactive({ password: '', confirm: '' })
const errors = reactive({ password: '', confirm: '' })
const loading = ref(false)
const done = ref(false)

async function handleReset() {
  errors.password = ''
  errors.confirm = ''

  if (form.password.length < 8 || !/(?=.*[a-zA-Z])(?=.*\d)/.test(form.password)) {
    errors.password = 'Password must be at least 8 characters and contain letters and digits'
    return
  }
  if (form.password !== form.confirm) {
    errors.confirm = 'Passwords do not match'
    return
  }

  loading.value = true
  try {
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: route.params.token, newPassword: form.password }),
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok) {
      done.value = true
    } else {
      errors.confirm = data.message || 'Password reset failed. Try again.'
    }
  } catch {
    errors.confirm = 'Network error. Try again shortly.'
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.reset-page {
  min-height: 100dvh;
  display: flex; align-items: center; justify-content: center;
  padding: 24px;
  position: relative;
  background-color: var(--bg);
}

.card {
  width: 100%; max-width: 420px;
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: var(--shadow-deep);
}

.card-body { padding: 28px; }
.header { margin-bottom: 24px; }
.subtitle { margin: 0; }

.field { margin-bottom: 20px; }
.field label { display: flex; align-items: center; gap: 6px; font-size: 0.75rem; color: var(--text-muted); margin-bottom: 8px; text-transform: uppercase; letter-spacing: 1px; }
.input-wrap input {
  width: 100%; padding: 12px 14px;
  background-color: var(--bg-deeper); color: var(--text);
  border: 1px solid var(--border-strong); border-radius: 8px;
  font-family: inherit; font-size: 0.875rem; outline: none;
  transition: border-color 0.2s;
}
.input-wrap input:focus { border-color: var(--accent); }
.input-wrap input.error { border-color: var(--err); }
.field-error { display: block; margin-top: 6px; font-size: 0.75rem; color: var(--err); }

.spinner { width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top-color: var(--white); border-radius: 50%; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.success-box { text-align: center; padding: 12px 0; }
.success-icon {
  width: 56px; height: 56px; margin: 0 auto 16px;
  display: flex; align-items: center; justify-content: center;
  font-size: 1.625rem; font-weight: 700; color: var(--ok);
  border: 2px solid var(--ok); border-radius: 50%;
}
.success-text { color: var(--text); font-size: 0.875rem; margin-bottom: 8px; }
.btn-back { display: inline-block; margin-top: 16px; color: var(--accent); text-decoration: none; font-size: 0.875rem; }

.back-link { margin-top: 20px; text-align: center; }
.back-link a { color: var(--text-muted); text-decoration: none; font-size: 0.8125rem; }
.back-link a:hover { color: var(--accent); }

/* 统一：auth 卡片宽度 420 */
.login-card, .register-card, .verify-card, .card { max-width: 420px; margin: 0 auto; }
</style>

<style scoped>
.forgot-page, .reset-page { min-height:100dvh; display:block; padding:72px 24px; background-color: var(--bg); }
.card { width:100%; max-width:1000px; margin:0 auto; background:transparent; border:0; border-radius:0; box-shadow:none; }
.card-body { max-width:560px; margin:0 auto; padding:0; }
.auth-title { font-family:var(--font-hand); font-size: clamp(2.5rem,5vw,4rem); text-align:left; border-bottom:1px solid var(--border); padding-bottom:16px; }

/* ===== 父级收口：清掉终端风残留（渐变/光晕/卡片阴影/装饰符号）===== */
.err-prefix, .terminal-status, .terminal-bar, .terminal-dot, .terminal-title,
.prompt-line, .prompt-arrow, .prompt-cmd, .status-dot, .status-sep,
.bg-glow, .verify-icon, .label-icon { display: none !important; }
.btn-glow { background: var(--accent) !important; box-shadow: none !important; }
.btn-glow::before { display: none !important; }
.login-card, .register-card, .verify-card, .card-body { box-shadow: none !important; animation: none !important; }
.login-page, .register-page, .verify-page { background-image: none !important; }
</style>
