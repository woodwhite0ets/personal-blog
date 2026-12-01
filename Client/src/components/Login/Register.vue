
<template>
  <div class="register-page">
    <span class="edge-label" aria-hidden="true">Register · woodwhite's blog</span>
 
    <div class="register-card">
      <div class="card-body">
        <router-link class="auth-brand" to="/blog" aria-label="woodwhite's blog">
          <span class="brand-mark-wrap" aria-hidden="true"><img class="brand-mark" src="/brand/opc-mark-color.svg" alt="" width="955" height="672" /></span>
          <span class="auth-brand-text">woodwhite's blog</span>
        </router-link>
        <!-- 步骤指示器 -->
        <div class="steps">
          <div class="step" :class="{ active: step === 1, done: step > 1 }">
            <span class="step-num">{{ step > 1 ? '✓' : '1' }}</span>
            <span class="step-label">Register</span>
          </div>
          <div class="step-line" :class="{ done: step > 1 }"></div>
          <div class="step" :class="{ active: step === 2 }">
            <span class="step-num">2</span>
            <span class="step-label">Verify</span>
          </div>
        </div>
 
        <!-- ====== 步骤 1：注册表单 ====== -->
        <template v-if="step === 1">
          <div class="deco-hero deco-hero-sm">
            <h1 class="auth-title">Create account</h1>
            <!-- 实时头像预览 -->
            <div class="avatar-preview">
              <div class="avatar-circle">{{ previewChar }}</div>
              <span class="avatar-hint">Avatar</span>
            </div>

            <div class="header">
              <p class="subtitle">
                Create your account
              </p>
            </div>
          </div>
 
          <form @submit.prevent="handleRegister" class="register-form">
            <div class="field">
              <label for="username">
                Username
              </label>
              <input
                id="username"
                v-model.trim="form.username" name="username" spellcheck="false"
                type="text"
                placeholder="3–20 letters, digits, or underscores"
                autocomplete="username"
                :class="{ error: errors.username }"
              />
              <span v-if="errors.username" class="field-error">
                {{ errors.username }}
              </span>
            </div>
 
            <div class="field">
              <label for="nickname">
                Nickname
              </label>
              <input
                id="nickname"
                v-model.trim="form.nickname" name="nickname"
                type="text"
                placeholder="Display name"
                :class="{ error: errors.nickname }"
              />
              <span v-if="errors.nickname" class="field-error">
                {{ errors.nickname }}
              </span>
            </div>
 
            <div class="field">
              <label for="email">
                Email
              </label>
              <input
                id="email"
                v-model.trim="form.email" name="email"
                type="email"
                placeholder="you@example.com"
                autocomplete="email"
                :class="{ error: errors.email }"
              />
              <span v-if="errors.email" class="field-error">
                {{ errors.email }}
              </span>
            </div>
 
            <div class="field">
              <label for="password">
                Password
              </label>
              <div class="password-wrap">
                <input
                  id="password"
                  v-model="form.password" name="password"
                  :type="showPassword ? 'text' : 'password'"
                  placeholder="At least 8 characters, letters and digits"
                  autocomplete="new-password"
                  :class="{ error: errors.password }"
                />
                <button
                  type="button"
                  class="toggle-pw"
                  @click="showPassword = !showPassword"
                  tabindex="-1"
                >
                  {{ showPassword ? 'Hide' : 'Show' }}
                </button>
              </div>
              <span v-if="errors.password" class="field-error">
                {{ errors.password }}
              </span>
              <div v-if="form.password" class="password-strength">
                <span
                  v-for="i in 4"
                  :key="i"
                  class="strength-bar"
                  :class="strengthClass(i)"
                ></span>
                <span class="strength-text">{{ strengthLabel }}</span>
              </div>
            </div>
 
            <div class="field">
              <label for="confirm">
                Confirm password
              </label>
              <input
                id="confirm"
                v-model="form.confirm" name="password-confirm"
                type="password"
                placeholder="Enter the password again"
                autocomplete="new-password"
                :class="{ error: errors.confirm }"
              />
              <span v-if="errors.confirm" class="field-error">
                {{ errors.confirm }}
              </span>
            </div>
 
            <!-- 图形验证码 -->
            <div class="field">
              <label for="captcha">
                CAPTCHA
              </label>
              <div class="captcha-wrap">
                <input
                  id="captcha"
                  v-model.trim="form.captcha"
                  type="text"
                  placeholder="Enter the characters shown (case-insensitive)"
                  autocomplete="off"
                  :class="{ error: errors.captcha }"
                  maxlength="6"
                />
                <button
                  type="button"
                  class="captcha-img"
                  :class="{ loading: captchaLoading }"
                  @click="loadCaptcha"
                  title="Click to refresh the CAPTCHA"
                >
                  <span v-if="captchaSvg" v-html="captchaSvg"></span>
                  <span v-else class="captcha-loading">Loading...</span>
                </button>
              </div>
              <span v-if="errors.captcha" class="field-error">
                {{ errors.captcha }}
              </span>
            </div>
 
            <p v-if="serverError" class="server-error">
              {{ serverError }}
            </p>
 
            <button type="submit" class="btn btn-primary" :disabled="loading">
              <span v-if="loading" class="spinner" role="status" aria-label="Submitting"></span>
              
              {{ loading ? 'Registering…' : 'Register' }}
            </button>
          </form>
        </template>
 
        <!-- ====== 步骤 2：验证提示 ====== -->
        <template v-else>
          <div class="verify-prompt deco-hero deco-hero-sm">
            <h1 class="auth-title">Verify email</h1>
            <p class="verify-text">
              A verification email was sent to<br/>
              <strong>{{ form.email }}</strong>
            </p>
            <p class="verify-hint">
              Click the link in the email to finish registration.<br/>
              Didn't get it? Check spam or
              <button class="link-btn" @click="handleResend" :disabled="resending">
                {{ resending ? 'Sending…' : 'Resend' }}
              </button>
            </p>
          </div>
        </template>
 
        <p class="back-link">
          <router-link to="/login" class="deco-link">Already have an account? Sign in</router-link>
        </p>
        <span class="deco-end" aria-hidden="true"></span>
      </div>
    </div>
  </div>
</template>
 
<script setup>
import { reactive, ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../../stores/auth.js'

const router = useRouter()
const { login: authLogin } = useAuth()

onMounted(loadCaptcha)

const API_BASE = '/api'

const step = ref(1)
const loading = ref(false)
const resending = ref(false)
const serverError = ref('')
const showPassword = ref(false)
const captchaSvg = ref('')
const captchaId = ref('')
const captchaLoading = ref(false)
 
const form = reactive({
  username: '',
  nickname: '',
  email: '',
  password: '',
  confirm: '',
  captcha: '',
})
 
const errors = reactive({
  username: '',
  nickname: '',
  email: '',
  password: '',
  confirm: '',
  captcha: '',
})
 
// ====== 密码强度 ======
function getPasswordStrength(pw) {
  let score = 0
  if (pw.length >= 8) score++
  if (/(?=.*[a-zA-Z])(?=.*\d)/.test(pw)) score += 2
  if (pw.length >= 10) score++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++
  if (/[0-9]/.test(pw)) score++
  if (/[^a-zA-Z0-9]/.test(pw)) score++
  return Math.min(score, 4)
}
 
const strengthLevel = computed(() => getPasswordStrength(form.password))

// ====== 头像预览字符 ======
const previewChar = computed(() => {
  if (form.nickname) return form.nickname.charAt(0).toUpperCase()
  if (form.username) return form.username.charAt(0).toUpperCase()
  return '?'
})
 
const strengthLabels = ['', 'Weak', 'Fair', 'Good', 'Strong']
 
const strengthLabel = computed(() => {
  return form.password ? strengthLabels[strengthLevel.value] : ''
})
 
function strengthClass(i) {
  if (!form.password) return ''
  if (i <= strengthLevel.value) {
    const colors = ['', 'bar-weak', 'bar-fair', 'bar-good', 'bar-strong']
    return colors[strengthLevel.value]
  }
  return ''
}
 
// ====== 表单校验 ======
function validate() {
  let valid = true
  errors.username = ''
  errors.nickname = ''
  errors.email = ''
  errors.password = ''
  errors.confirm = ''
  errors.captcha = ''
  serverError.value = ''
 
  if (!form.username) {
    errors.username = 'Enter a username'
    valid = false
  } else if (!/^[a-zA-Z0-9_]{3,20}$/.test(form.username)) {
    errors.username = '3–20 letters, digits, or underscores'
    valid = false
  }
 
  if (!form.nickname) {
    errors.nickname = 'Enter a display name'
    valid = false
  } else if (form.nickname.length > 50) {
    errors.nickname = 'Display name is too long'
    valid = false
  }
 
  if (!form.email) {
    errors.email = 'Enter an email address'
    valid = false
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
    errors.email = 'Invalid email address'
    valid = false
  }
 
  if (!form.password) {
    errors.password = 'Enter a password'
    valid = false
  } else if (form.password.length < 8) {
    errors.password = 'Password must be at least 8 characters'
    valid = false
  } else if (!/(?=.*[a-zA-Z])(?=.*\d)/.test(form.password)) {
    errors.password = 'Password must contain letters and digits'
    valid = false
  }
 
  if (form.password !== form.confirm) {
    errors.confirm = 'Passwords do not match'
    valid = false
  }
 
  if (!form.captcha) {
    errors.captcha = 'Enter the CAPTCHA'
    valid = false
  }
 
  return valid
}
 
// ====== 加载验证码 ======
async function loadCaptcha() {
  if (captchaLoading.value) return
  captchaLoading.value = true
  try {
    const res = await fetch(`${API_BASE}/auth/captcha`)
    const data = await res.json()
    if (res.ok && data.captcha_id) {
      captchaId.value = data.captcha_id
      captchaSvg.value = data.svg
      form.captcha = ''
      errors.captcha = ''
    }
  } catch { /* 忽略网络错误，不阻塞 */ } finally {
    captchaLoading.value = false
  }
}

// ====== 提交注册 ======
async function handleRegister() {
  if (!validate()) return
 
  loading.value = true
  try {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: form.username,
        nickname: form.nickname,
        email: form.email,
        password: form.password,
        captcha_id: captchaId.value,
        captcha_text: form.captcha,
      }),
    })
 
    const data = await res.json()
 
    if (!res.ok) {
      serverError.value = data.message || 'Registration failed'
      loadCaptcha()  // 失败即刷新验证码（验证码一次性）
      return
    }
 
    // 注册成功 → 进入验证步骤
    step.value = 2
  } catch {
    serverError.value = 'Network error. Try again shortly — check the backend.'
  } finally {
    loading.value = false
  }
}

// ====== 重新发送验证邮件 ======
async function handleResend() {
  resending.value = true
  serverError.value = ''
  try {
    const res = await fetch(`${API_BASE}/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: form.email }),
    })
    const data = await res.json()
    if (!res.ok) {
      serverError.value = data.message || 'Failed to send'
    }
  } catch {
    serverError.value = 'Network error. Try again shortly.'
  } finally {
    resending.value = false
  }
}
</script>
 
<style scoped>
.register-page {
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
 
/* ====== 头像预览 ====== */
.avatar-preview {
  display: flex; flex-direction: column; align-items: center;
  margin-bottom: 24px; gap: 8px;
}

.avatar-circle {
  width: 64px; height: 64px;
  display: flex; align-items: center; justify-content: center;
  background: linear-gradient(135deg, var(--accent-a20) 0%, var(--accent-a5) 100%);
  border: 2px solid var(--accent-a25);
  border-radius: 12px;
  font-size: 1.75rem; font-weight: 800; color: var(--accent);
  text-transform: uppercase;
  transition: color 0.3s, background-color 0.3s, border-color 0.3s, opacity 0.3s, transform 0.3s, box-shadow 0.3s;
}

.avatar-hint {
  font-size: 0.6875rem; color: var(--text-muted);
  letter-spacing: 1px; text-transform: lowercase;
}

/* ====== 卡片 ====== */
.register-card {
  position: relative;
  width: 440px;
  max-width: 92vw;
  background-color: var(--bg-float);
  border: 1px solid var(--border-strong);
  border-radius: 12px;
  box-shadow: 0 0 60px var(--shadow), 0 0 0 1px var(--overlay-a3) inset;
  overflow: hidden;
}
 
.card-body {
  padding: 32px 32px 24px;
}
 
/* ====== 步骤指示器 ====== */
.steps {
  display: flex; align-items: center; justify-content: center;
  margin-bottom: 32px;
}
 
.step {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
}
 
.step-num {
  width: 32px; height: 32px;
  display: flex; align-items: center; justify-content: center;
  border-radius: 50%;
  font-size: 0.8125rem; font-weight: 700;
  background-color: var(--bg-deeper); color: var(--text-dim);
  border: 2px solid var(--border-strong);
  transition: color 0.3s, background-color 0.3s, border-color 0.3s, opacity 0.3s, transform 0.3s, box-shadow 0.3s;
}
 
.step.active .step-num {
  border-color: var(--accent); color: var(--accent);
  box-shadow: 0 0 12px var(--accent-a20);
}
 
.step.done .step-num {
  background: var(--accent); color: var(--bg-deeper); border-color: var(--accent);
}
 
.step-label {
  font-size: 0.6875rem; color: var(--text-muted); letter-spacing: 1.5px; text-transform: uppercase;
}
 
.step.active .step-label { color: var(--accent); }
.step.done .step-label { color: var(--text-dim); }
 
.step-line {
  width: 60px; height: 1px; background: var(--border-strong); margin: 0 12px 22px; transition: background 0.3s;
}
 
.step-line.done { background: var(--accent); }
 
/* ====== 头部 ====== */
.header { margin-bottom: 28px; }
 
.subtitle { margin: 0; font-size: 0.75rem; color: var(--text-muted); }
 
/* ====== 表单 ====== */
.register-form {
  display: flex; flex-direction: column; gap: 16px;
}
 
.field {
  display: flex; flex-direction: column; gap: 6px;
}
 
.field label {
  font-size: 0.6875rem; font-weight: 600; color: var(--text-dim);
  text-transform: uppercase; letter-spacing: 1.5px;
  display: flex; align-items: center; gap: 6px;
}
 
.field input[type='text'],
.field input[type='email'],
.field input[type='password'] {
  width: 100%;
  padding: 10px 12px;
  font-family: inherit; font-size: 0.8125rem;
  color: var(--text-bright);
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
  caret-color: var(--accent);
}
 
.field input:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 3px var(--accent-a8), 0 0 20px var(--accent-a4);
}
 
.field input.error {
  border-color: var(--err);
  box-shadow: 0 0 0 3px var(--err-a8);
}
 
.field input::placeholder { color: var(--text-faint); font-size: 0.75rem; }
 
/* 密码可见切换 */
.password-wrap {
  position: relative; display: flex;
}
 
.password-wrap input { padding-right: 50px; }
 
.toggle-pw {
  position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
  font-family: inherit; font-size: 0.6875rem; font-weight: 600;
  color: var(--text-muted); background: none; border: none;
  cursor: pointer; text-transform: uppercase; letter-spacing: 1px;
  transition: color 0.2s;
}
 
.toggle-pw:hover { color: var(--accent); }
 
/* 密码强度 */
.password-strength {
  display: flex; align-items: center; gap: 4px; margin-top: 2px;
}
 
.strength-bar {
  width: 100%; height: 3px; background: var(--border); border-radius: 4px;
  transition: background 0.3s;
}
 
.strength-bar.bar-weak   { background: var(--err); }
.strength-bar.bar-fair   { background: var(--warn); }
.strength-bar.bar-good   { background: var(--ok); }
.strength-bar.bar-strong { background: var(--accent); }
 
.strength-text {
  font-size: 0.6875rem; margin-left: 6px; color: var(--text-muted); min-width: 24px;
}
 
.field-error {
  font-size: 0.6875rem; color: var(--err);
  display: flex; align-items: center; gap: 6px;
}
 
.server-error {
  display: flex; align-items: center; gap: 6px;
  font-size: 0.75rem; color: var(--err);
  background: var(--err-a6);
  border: 1px solid var(--err-a15);
  padding: 10px 14px; border-radius: 8px; margin: 0;
}
 
/* ====== 验证步骤 ====== */
.verify-prompt {
  text-align: center; padding: 20px 0 10px;
}
 
@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-6px); }
}
 
.verify-text {
  font-size: 0.875rem; color: var(--text-secondary); line-height: 1.7; margin: 20px 0 16px;
}
 
.verify-text strong {
  color: var(--accent); font-weight: 600;
}
 
.verify-hint {
  font-size: 0.75rem; color: var(--text-muted); line-height: 1.8;
}
 
.link-btn {
  font-family: inherit; font-size: 0.75rem; font-weight: 600;
  color: var(--accent); background: none; border: none;
  cursor: pointer; text-decoration: underline;
  transition: color 0.2s;
}
 
.link-btn:hover { color: var(--accent-hover); }
.link-btn:disabled { opacity: 0.5; cursor: not-allowed; }
 
/* ====== 验证码 ====== */
.captcha-wrap {
  display: flex; gap: 8px;
}

.captcha-wrap input { flex: 1; }

.captcha-img {
  width: 110px; height: 40px;
  display: flex; align-items: center; justify-content: center;
  background-color: var(--bg-elevated);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  cursor: pointer;
  overflow: hidden;
  padding: 0;
  transition: color 0.2s, background-color 0.2s, border-color 0.2s, opacity 0.2s, transform 0.2s, box-shadow 0.2s;
  flex-shrink: 0;
}

.captcha-img:hover { border-color: var(--accent); box-shadow: 0 0 12px var(--accent-a15); }
.captcha-img:active { transform: scale(0.98); }
.captcha-img.loading { cursor: wait; opacity: 0.7; }
.captcha-img svg { width: 100%; height: 100%; display: block; }
.captcha-loading { font-size: 0.6875rem; color: var(--text-muted); }

/* ====== 底部 ====== */
.back-link {
  text-align: center; margin: 22px 0 0;
}
 
.back-link a {
  font-size: 0.75rem; color: var(--text-muted); text-decoration: none; transition: color 0.2s;
}
 
.back-link a:hover { color: var(--accent); }
 
/* ====== 加载 ====== */
.spinner {
  width: 18px; height: 18px;
  border: 2px solid var(--bg-deeper);
  border-top-color: var(--bg-deeper);
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
 
@keyframes spin { to { transform: rotate(360deg); } }
 
/* ====== 响应式 ====== */
@media (max-width: 480px) {
  .card-body { padding: 24px 20px 18px; }
}

/* 统一：auth 卡片宽度 420 */
.login-card, .register-card, .verify-card, .card { max-width: 420px; margin: 0 auto; }
</style>
 

<style scoped>
.register-page { min-height:100dvh; display:block; padding:72px 24px; background-color: var(--bg); }
.register-card { width:100%; max-width:1000px; margin:0 auto; background:transparent; border:0; border-radius:0; box-shadow:none; }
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
