<template>
  <el-card shadow="never" class="editor-attachments">
    <template #header>
      <div class="editor-attachments__header">
        <span>文章附件</span>
        <el-button size="small" :loading="uploading" :disabled="disabled" @click="triggerSelect">上传附件</el-button>
        <input ref="fileInputRef" type="file" hidden aria-label="选择附件" @change="handleFileChange" />
      </div>
    </template>

    <el-empty v-if="!attachments.length" description="暂无附件（单文件最大 20 MB）" :image-size="48" />
    <ul v-else class="editor-attachments__list">
      <li v-for="item in attachments" :key="item.id" class="editor-attachments__item">
        <el-button link type="primary" class="editor-attachments__name" @click="$emit('download', item)">
          {{ item.fileName }}
        </el-button>
        <el-button link size="small" :disabled="disabled" @click="$emit('insert', item)">插入正文</el-button>
      </li>
    </ul>
  </el-card>
</template>

<script setup>
import { ref } from 'vue'
import { ElMessage } from 'element-plus/es/components/message/index'
import { MAX_ATTACHMENT_SIZE } from '@/constants/blog'

defineProps({
  attachments: { type: Array, default: () => [] },
  uploading: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false }
})

const emit = defineEmits(['upload', 'insert', 'download'])

const fileInputRef = ref(null)

function triggerSelect() {
  fileInputRef.value?.click()
}

function handleFileChange(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) {
    return
  }
  if (file.size <= 0) {
    ElMessage.warning('不支持上传空文件')
    return
  }
  if (file.size > MAX_ATTACHMENT_SIZE) {
    ElMessage.warning('单个附件大小不能超过 20 MB')
    return
  }
  emit('upload', file)
}
</script>

<style lang="scss" scoped>
.editor-attachments {
  border-radius: 10px;
}

.editor-attachments__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.editor-attachments__list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 8px;
}

.editor-attachments__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--hong-admin-line);

  &:first-child {
    padding-top: 0;
    border-top: 0;
  }
}

.editor-attachments__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
