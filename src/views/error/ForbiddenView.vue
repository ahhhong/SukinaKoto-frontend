<template>
  <div class="forbidden-page">
    <el-result icon="warning" title="403 无访问权限" sub-title="当前账号没有权限访问该页面。">
      <template #extra>
        <el-button type="primary" @click="handleBackHome">返回首页</el-button>
      </template>
    </el-result>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()

function handleBackHome() {
  void router.push('/')
}
</script>

<style lang="scss" scoped>
.forbidden-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: var(--hong-admin-bg);
  color: var(--hong-ink-dark);
}
</style>
