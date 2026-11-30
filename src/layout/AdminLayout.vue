<template>
  <el-container class="admin-layout">
    <el-header class="admin-layout__header">
      <div class="admin-layout__brand">
        <span class="admin-layout__dot" aria-hidden="true"></span>
        <span>SukinaKoto 后台管理</span>
      </div>

      <div class="admin-layout__actions">
        <el-button text @click="handleBackPortal">
          返回前台
          <el-icon class="el-icon--right"><TopRight /></el-icon>
        </el-button>
        <el-tag type="info" effect="plain">{{ userStore.userInfo?.username || '管理员' }}</el-tag>
        <el-button :loading="isLoggingOut" @click="handleLogout">退出登录</el-button>
      </div>
    </el-header>

    <el-container class="admin-layout__body">
      <el-aside width="216px" class="admin-layout__aside">
        <el-menu :default-active="activeMenu" router class="admin-layout__menu">
          <el-menu-item index="/admin/dashboard">
            <el-icon><DataAnalysis /></el-icon>
            <span>访问仪表盘</span>
          </el-menu-item>
          <el-menu-item index="/admin/posts">
            <el-icon><Document /></el-icon>
            <span>博客管理</span>
          </el-menu-item>
        </el-menu>
      </el-aside>

      <el-main class="admin-layout__main">
        <div class="admin-layout__content">
          <router-view />
        </div>
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus/es/components/message/index'
import { DataAnalysis, Document, TopRight } from '@element-plus/icons-vue'
import { useUserStore } from '@/store/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const isLoggingOut = ref(false)

const activeMenu = computed(() => {
  if (route.path.startsWith('/admin/posts')) {
    return '/admin/posts'
  }
  return '/admin/dashboard'
})

function handleBackPortal() {
  void router.push('/archive')
}

async function handleLogout() {
  if (isLoggingOut.value) {
    return
  }
  isLoggingOut.value = true
  try {
    await userStore.logout()
    ElMessage.success('已退出登录')
    await router.replace('/login')
  } finally {
    isLoggingOut.value = false
  }
}
</script>

<style lang="scss" scoped>
.admin-layout {
  min-height: 100vh;
  background: var(--hong-admin-bg);
  color: var(--hong-ink-dark);
}

.admin-layout__header {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 60px;
  padding: 0 24px;
  border-bottom: 1px solid var(--hong-admin-line);
  background: var(--hong-admin-surface);
}

.admin-layout__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.02em;
}

.admin-layout__dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--hong-brand);
}

.admin-layout__actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.admin-layout__body {
  min-height: calc(100vh - 60px);
}

.admin-layout__aside {
  border-right: 1px solid var(--hong-admin-line);
  background: var(--hong-admin-surface);
}

.admin-layout__menu {
  border-right: 0;
  padding: 12px 8px;
}

.admin-layout__main {
  padding: 24px;
}

.admin-layout__content {
  max-width: 1180px;
  margin: 0 auto;
}

@media (max-width: 780px) {
  .admin-layout__header {
    padding: 0 12px;
  }

  .admin-layout__body {
    flex-direction: column;
  }

  .admin-layout__aside {
    width: 100% !important; // 窄屏下覆盖 el-aside 内联宽度以横向排布导航
    border-right: 0;
    border-bottom: 1px solid var(--hong-admin-line);
  }

  .admin-layout__menu {
    display: flex;
    padding: 4px 8px;
  }

  .admin-layout__main {
    padding: 16px 12px;
  }
}
</style>
