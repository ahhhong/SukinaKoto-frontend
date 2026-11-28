<template>
  <AdminWorkspace
    v-if="session"
    ref="workspace"
    :username="session.user.username"
    :csrf-token="session.csrfToken"
    :active="active && !checking"
    :logging-out="submitting"
    :error="error"
    @back="$emit('back')"
    @logout="logout"
    @expired="expireSession"
  />
  <div v-else class="backend-login">
    <div class="backend-login__form" :aria-busy="checking || submitting">
      <h2 id="backend-login-heading">后台登录</h2>
      <p v-if="checking" role="status">正在检查登录状态…</p>

      <form class="backend-login__controls" @submit.prevent="submit">
        <div class="backend-login__field">
          <label for="backend-username">账号</label>
          <input
            id="backend-username"
            ref="usernameInput"
            v-model.trim="username"
            name="username"
            type="text"
            autocomplete="username"
            autocapitalize="none"
            :spellcheck="false"
            required
            @input="error = ''"
          >
        </div>
        <div class="backend-login__field">
          <label for="backend-password">密码</label>
          <input
            id="backend-password"
            v-model="password"
            name="password"
            type="password"
            autocomplete="current-password"
            required
            @input="error = ''"
          >
        </div>
        <p v-if="error" class="backend-login__error" role="alert">{{ error }}</p>
        <button class="backend-login__submit" type="submit" :disabled="checking || submitting">
          {{ submitting ? '登录中…' : '登录' }}
        </button>
      </form>

      <button class="backend-login__back" type="button" @click="$emit('back')">返回前台</button>
    </div>
  </div>
</template>

<script>
import { defineAsyncComponent, nextTick, ref, watch } from 'vue'
import { AdminApiError, getAdminSession, loginAdmin, logoutAdmin } from '../admin/api.mjs'

const AdminWorkspace = defineAsyncComponent(() => import('./admin/AdminWorkspace.vue'))

export default {
  name: 'BackendLogin',
  components: { AdminWorkspace },
  props: {
    active: { type: Boolean, default: false }
  },
  emits: ['back', 'session'],
  setup(props, { emit }) {
    const usernameInput = ref(null)
    const workspace = ref(null)
    const username = ref('')
    const password = ref('')
    const error = ref('')
    const session = ref(null)
    const checking = ref(false)
    const submitting = ref(false)
    watch(session, value => emit('session', Boolean(value)))

    async function focusCurrentAction() {
      await nextTick()
      if (!props.active) return
      if (session.value) workspace.value?.focus()
      else usernameInput.value?.focus({ preventScroll: true })
    }

    function expireSession() {
      session.value = null
      error.value = '登录已过期，请重新登录'
      void focusCurrentAction()
    }

    function showError(failure) {
      error.value = failure instanceof AdminApiError ? failure.message : '暂时无法连接登录服务'
    }

    // 每次进入后台时按 Cookie 恢复最新会话，离开页面时取消这次读取。
    watch(() => props.active, async (active, previous, onCleanup) => {
      password.value = ''
      error.value = ''
      if (!active || submitting.value) return

      const controller = new AbortController()
      onCleanup(() => {
        controller.abort()
        checking.value = false
      })

      checking.value = true
      try {
        const current = await getAdminSession(controller.signal)
        if (!controller.signal.aborted) session.value = current
      } catch (failure) {
        if (!controller.signal.aborted) {
          session.value = null
          showError(failure)
        }
      } finally {
        if (!controller.signal.aborted) checking.value = false
      }

      if (!controller.signal.aborted) await focusCurrentAction()
    }, { immediate: true })

    // 认证成功后记录会话响应。密码在请求结束时清空。
    async function submit() {
      if (checking.value || submitting.value) return
      submitting.value = true
      error.value = ''
      try {
        session.value = await loginAdmin(username.value, password.value)
      } catch (failure) {
        showError(failure)
      } finally {
        password.value = ''
        submitting.value = false
      }
      if (session.value) await focusCurrentAction()
    }

    // 退出时携带当前令牌。服务端已过期也可以返回登录表单。
    async function logout() {
      if (checking.value || submitting.value) return
      submitting.value = true
      error.value = ''
      try {
        await logoutAdmin(session.value.csrfToken)
        session.value = null
      } catch (failure) {
        if (failure instanceof AdminApiError && failure.status === 401) {
          session.value = null
        } else {
          showError(failure)
        }
      } finally {
        submitting.value = false
      }
      if (!session.value) await focusCurrentAction()
    }

    return { usernameInput, workspace, username, password, error, session, checking, submitting, submit, logout, expireSession }
  }
}
</script>

<style scoped>
.backend-login {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  overflow: auto;
  overscroll-behavior: contain;
  padding: max(80px, calc(env(safe-area-inset-top) + 64px)) max(24px, env(safe-area-inset-right)) max(32px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left));
  background: #fff;
  color: #1c1c1c;
}

.backend-login__form {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 24px;
  width: min(100%, 380px);
  margin: auto;
}

.backend-login h2 {
  margin: 0 0 16px;
  font-size: clamp(1.8rem, 4vw, 2.4rem);
  font-weight: 700;
}

.backend-login__controls {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.backend-login button:disabled { opacity: 0.55; }

.backend-login__field { display: grid; gap: 10px; }
.backend-login label { font-size: 1rem; font-weight: 500; }

.backend-login input {
  width: 100%;
  min-height: 48px;
  padding: 10px 12px;
  border: 1px solid #8a8a8a;
  border-radius: 0;
  background: #fff;
  color: #1c1c1c;
  font: inherit;
  font-size: 1rem;
}

.backend-login input:focus-visible,
.backend-login button:focus-visible {
  outline: 2px solid #bd2944;
  outline-offset: 3px;
}

.backend-login__error {
  margin: 0;
  color: #a91e37;
  font-size: 0.95rem;
}

.backend-login button {
  min-height: 48px;
  border-radius: 0;
  font-size: 1rem;
}

.backend-login__submit { border: 1px solid #bd2944; background: #bd2944; color: #fff; }
.backend-login__submit:hover { border-color: #a91e37; background: #a91e37; }
.backend-login__back { border: 1px solid #1c1c1c; background: #fff; color: #1c1c1c; }
.backend-login__back:hover { border-color: #bd2944; color: #bd2944; }
</style>
