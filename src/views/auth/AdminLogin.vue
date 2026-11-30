<template>
  <div class="login-page">
    <el-card class="login-card" shadow="never">
      <template #header>
        <div class="login-card__header">
          <span class="login-card__brand">SukinaKoto</span>
          <h1 class="login-card__title">后台登录</h1>
        </div>
      </template>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        size="large"
        @submit.prevent="handleSubmit"
      >
        <el-form-item label="账号" prop="username">
          <el-input
            v-model.trim="form.username"
            placeholder="请输入管理员账号"
            autocomplete="username"
            clearable
            :disabled="isSubmitting"
          />
        </el-form-item>

        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            placeholder="请输入密码"
            autocomplete="current-password"
            show-password
            :disabled="isSubmitting"
          />
        </el-form-item>

        <el-form-item class="login-card__actions">
          <el-button type="primary" native-type="submit" :loading="isSubmitting" class="login-card__btn">
            {{ isSubmitting ? '登录中…' : '登录' }}
          </el-button>
          <el-button :disabled="isSubmitting" class="login-card__btn" @click="handleBackPortal">返回前台</el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus/es/components/message/index'
import { useUserStore } from '@/store/user'
import { DEFAULT_ADMIN_REDIRECT, resolveSafeAdminRedirect } from '@/utils/auth'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const formRef = ref(null)
const isSubmitting = ref(false)
const form = reactive({
  username: '',
  password: ''
})

const rules = {
  username: [{ required: true, message: '请输入管理员账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入管理员密码', trigger: 'blur' }]
}

async function handleSubmit() {
  if (isSubmitting.value || !formRef.value) {
    return
  }
  isSubmitting.value = true
  let shouldClearPassword = false
  try {
    const valid = await formRef.value.validate().catch(() => false)
    if (!valid) {
      return
    }
    shouldClearPassword = true
    await userStore.login({ username: form.username, password: form.password })
    ElMessage.success('登录成功')
    const safeTarget = resolveSafeAdminRedirect(route.query.redirect, DEFAULT_ADMIN_REDIRECT)
    const resolved = router.resolve(safeTarget)
    const finalTarget = resolved.matched.some((record) => record.meta?.requiresAuth)
      ? safeTarget
      : DEFAULT_ADMIN_REDIRECT
    await router.replace(finalTarget)
  } catch {
    // 业务与网络错误提示由 utils/request.js 统一处理，此处防止未捕获 Promise 拒绝
  } finally {
    if (shouldClearPassword) {
      // 无论登录请求成功或失败均清空密码输入框，不滞留明文密码
      form.password = ''
    }
    isSubmitting.value = false
  }
}

function handleBackPortal() {
  void router.push('/archive')
}
</script>

<style lang="scss" scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: var(--hong-admin-bg);
  color: var(--hong-ink-dark);
}

.login-card {
  width: min(100%, 420px);
  border: 1px solid var(--hong-admin-line);
  border-radius: 12px;
}

.login-card__header {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.login-card__brand {
  color: var(--hong-brand);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.login-card__title {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: var(--hong-ink-dark);
}

.login-card__actions {
  margin-top: 24px;
  margin-bottom: 0;

  :deep(.el-form-item__content) {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
}

.login-card__btn {
  width: 100%;
  margin-left: 0;
}
</style>
