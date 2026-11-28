<template>
  <div class="admin-workspace">
    <header class="admin-header">
      <div class="admin-brand"><span aria-hidden="true"></span>SukinaKoto</div>
      <div class="admin-header__actions">
        <button type="button" class="admin-button admin-button--plain" @click="$emit('back')">返回前台 <span aria-hidden="true">↗</span></button>
        <span class="admin-header__account">{{ username }}</span>
        <button type="button" class="admin-button" :disabled="loggingOut" @click="$emit('logout')">
          {{ loggingOut ? '退出中…' : '退出登录' }}
        </button>
      </div>
    </header>

    <div class="admin-layout">
      <aside class="admin-sidebar">
        <nav aria-label="后台功能">
          <button type="button" :aria-current="section === 'analytics' ? 'page' : null" @click="open('analytics')">访问仪表盘</button>
          <button type="button" :aria-current="section === 'blog' ? 'page' : null" @click="open('blog')">博客管理</button>
        </nav>
      </aside>

      <div class="admin-main">
        <p v-if="error" class="admin-error admin-session-error" role="alert">{{ error }}</p>
        <AdminDashboard v-show="section === 'analytics'" :active="active && section === 'analytics'" @expired="$emit('expired')" />
        <AdminBlog v-show="section === 'blog'" :active="active && section === 'blog'" :csrf-token="csrfToken" @expired="$emit('expired')" />
      </div>
    </div>
  </div>
</template>

<script setup>
/* eslint-env vue/setup-compiler-macros */
import { nextTick, onMounted, ref } from 'vue'
import AdminDashboard from './AdminDashboard.vue'
import AdminBlog from './AdminBlog.vue'

const props = defineProps({
  username: { type: String, required: true },
  csrfToken: { type: String, required: true },
  active: Boolean,
  loggingOut: Boolean,
  error: { type: String, default: '' }
})
defineEmits(['back', 'logout', 'expired'])

const section = ref('analytics')

function focus() {
  const id = section.value === 'analytics' ? 'admin-dashboard-heading' : 'admin-blog-heading'
  document.getElementById(id)?.focus({ preventScroll: true })
}

async function open(target) {
  if (section.value === target) return
  section.value = target
  await nextTick()
  focus()
}

onMounted(() => { if (props.active) focus() })
defineExpose({ focus })
</script>

<style src="../../admin/workspace.css"></style>
