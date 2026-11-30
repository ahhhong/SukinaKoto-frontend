<template>
  <section v-loading="isLoading" class="post-editor">
    <div class="post-editor__header">
      <div class="post-editor__title-group">
        <el-button @click="handleBack">返回列表</el-button>
        <h2 class="post-editor__heading">{{ isEditMode ? '编辑文章' : '新建文章' }}</h2>
        <el-tag v-if="article" :type="POST_STATUS_TAG_TYPE[article.status] || 'info'">
          {{ POST_STATUS_LABEL[article.status] || article.status }}
        </el-tag>
      </div>

      <div v-if="canSubmit" class="post-editor__actions">
        <el-button
          v-if="article?.status === POST_STATUS.PUBLISHED"
          :loading="isSaving"
          @click="handleSave(POST_STATUS.ARCHIVED)"
        >
          下架
        </el-button>
        <el-button :type="canPublish ? 'default' : 'primary'" :loading="isSaving" @click="handleSave()">
          {{ !isEditMode || article?.status === POST_STATUS.DRAFT ? '保存草稿' : '保存修改' }}
        </el-button>
        <el-button v-if="canPublish" type="primary" :loading="isSaving" @click="handleSave(POST_STATUS.PUBLISHED)">
          {{ article?.status === POST_STATUS.ARCHIVED ? '重新发布' : '发布文章' }}
        </el-button>
      </div>
    </div>

    <el-card v-if="loadError && !isLoading" shadow="never" class="post-editor__card">
      <el-result icon="error" title="文章加载失败" :sub-title="loadError">
        <template #extra>
          <el-button type="primary" @click="loadInitialData">重试</el-button>
          <el-button @click="handleBack">返回列表</el-button>
        </template>
      </el-result>
    </el-card>

    <el-form v-else-if="canSubmit || !isEditMode" ref="formRef" :model="form" :rules="rules" label-position="top">
      <el-row :gutter="20">
        <el-col :xs="24" :lg="16">
          <el-card shadow="never" class="post-editor__card">
            <el-form-item label="文章标题" prop="title">
              <el-input
                v-model.trim="form.title"
                :maxlength="MAX_TITLE_LENGTH"
                show-word-limit
                placeholder="请输入文章标题"
              />
            </el-form-item>

            <el-form-item label="文章摘要" prop="summary">
              <el-input
                v-model.trim="form.summary"
                type="textarea"
                :rows="2"
                :maxlength="MAX_SUMMARY_LENGTH"
                show-word-limit
                placeholder="选填，用于归档列表摘要展示"
              />
            </el-form-item>

            <el-form-item prop="contentMarkdown">
              <template #label>
                <div class="post-editor__md-header">
                  <span>正文（Markdown）</span>
                  <el-button size="small" @click="togglePreview">
                    {{ showPreview ? '返回编辑' : '预览正文' }}
                  </el-button>
                </div>
              </template>

              <el-input
                v-show="!showPreview"
                ref="markdownInputRef"
                v-model="form.contentMarkdown"
                type="textarea"
                :rows="16"
                :maxlength="MAX_CONTENT_LENGTH"
                placeholder="支持标准 Markdown 语法与代码块高亮…"
              />

              <div v-show="showPreview" class="post-editor__preview">
                <div v-if="renderedPreviewHtml" class="post-editor__preview-body" v-html="renderedPreviewHtml"></div>
                <el-empty v-else description="暂无正文内容" :image-size="60" />
              </div>
            </el-form-item>
          </el-card>
        </el-col>

        <el-col :xs="24" :lg="8">
          <div class="post-editor__sidebar">
            <el-card shadow="never" class="post-editor__card">
              <template #header><span>文章设置</span></template>

              <el-form-item label="所属分类" prop="categoryId">
                <el-select v-model="form.categoryId" placeholder="请选择分类" class="post-editor__full">
                  <el-option
                    v-for="category in categoryList"
                    :key="category.id"
                    :label="category.name"
                    :value="category.id"
                  />
                </el-select>
              </el-form-item>

              <el-form-item label="置顶状态">
                <el-switch v-model="form.isTop" active-text="置顶文章" />
              </el-form-item>

              <el-form-item v-if="isEditMode && (coverOptions.length || form.coverUrl)" label="文章封面">
                <el-select v-model="form.coverUrl" clearable placeholder="无封面" class="post-editor__full">
                  <el-option v-for="item in coverOptions" :key="item.id" :label="item.fileName" :value="item.url" />
                </el-select>
                <img v-if="coverPreviewSrc" :src="coverPreviewSrc" alt="封面预览" class="post-editor__cover" />
              </el-form-item>
            </el-card>

            <AdminPostAttachments
              v-if="isEditMode && article"
              :attachments="article.attachments || []"
              :uploading="isUploading"
              :disabled="isSaving || isDeleting"
              @upload="handleUploadAttachment"
              @insert="handleInsertAttachment"
              @download="downloadAttachment"
            />

            <el-button
              v-if="isEditMode && article"
              type="danger"
              plain
              :loading="isDeleting"
              class="post-editor__delete"
              @click="handleDelete"
            >
              删除文章
            </el-button>
          </div>
        </el-col>
      </el-row>
    </el-form>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import { useAdminPostEditor } from '@/composables/useAdminPostEditor'
import {
  MAX_CONTENT_LENGTH,
  MAX_SUMMARY_LENGTH,
  MAX_TITLE_LENGTH,
  POST_STATUS,
  POST_STATUS_LABEL,
  POST_STATUS_TAG_TYPE
} from '@/constants/blog'
import AdminPostAttachments from '@/views/admin/AdminPostAttachments.vue'

const formRef = ref(null)
const markdownInputRef = ref(null)

const {
  isLoading,
  isSaving,
  isUploading,
  isDeleting,
  loadError,
  showPreview,
  categoryList,
  article,
  form,
  rules,
  isEditMode,
  canSubmit,
  canPublish,
  coverOptions,
  coverPreviewSrc,
  renderedPreviewHtml,
  loadInitialData,
  togglePreview,
  handleSave,
  handleUploadAttachment,
  handleInsertAttachment,
  handleDelete,
  downloadAttachment,
  handleBack
} = useAdminPostEditor({ formRef, markdownInputRef })
</script>

<style lang="scss" scoped>
.post-editor__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.post-editor__title-group,
.post-editor__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.post-editor__heading {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
}

.post-editor__card {
  border-radius: 10px;
  margin-bottom: 16px;
}

.post-editor__sidebar {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.post-editor__full {
  width: 100%;
}

.post-editor__md-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.post-editor__preview {
  width: 100%;
  min-height: 360px;
  max-height: 540px;
  overflow: auto;
  padding: 16px;
  border: 1px solid var(--hong-admin-line);
  border-radius: 6px;
  background: #fafafa;
}

.post-editor__preview-body {
  line-height: 1.75;
  color: var(--hong-ink-dark);

  :deep(img) {
    max-width: 100%;
    height: auto;
    border-radius: 6px;
  }

  :deep(pre) {
    padding: 12px;
    border-radius: 6px;
    background: #1d2033;
    color: #f3f4fa;
    overflow-x: auto;
  }
}

.post-editor__cover {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 10;
  margin-top: 10px;
  border: 1px solid var(--hong-admin-line);
  border-radius: 6px;
  object-fit: cover;
}

.post-editor__delete {
  width: 100%;
}
</style>
