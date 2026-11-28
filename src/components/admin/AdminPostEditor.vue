<template>
  <form ref="form" class="post-editor" :aria-busy="Boolean(operation)" @submit.prevent="save()">
    <div class="post-editor__heading">
      <div class="post-editor__title">
        <h3>{{ article ? '编辑文章' : '新建文章' }}</h3>
        <span v-if="article" class="admin-post-status" :class="`admin-post-status--${article.status}`">{{ postStatuses[article.status] }}</span>
      </div>
      <div class="admin-actions">
        <button v-if="archiveAction" type="button" class="admin-button" :disabled="Boolean(operation)" @click="save('archived')">下架</button>
        <button type="submit" class="admin-button" :class="{ 'admin-button--primary': !publishAction }" :disabled="Boolean(operation)">
          {{ operation === 'save' ? '保存中…' : !article || article.status === 'draft' ? '保存草稿' : '保存修改' }}
        </button>
        <button v-if="publishAction" type="button" class="admin-button admin-button--primary" :disabled="Boolean(operation)" @click="save('published')">
          {{ article.status === 'archived' ? '重新发布' : '发布文章' }}
        </button>
      </div>
    </div>
    <div v-if="error || notice" class="post-editor__message">
      <p v-if="error" class="admin-error" role="alert">{{ error }}</p>
      <p v-else class="admin-notice" role="status">{{ notice }}</p>
    </div>

    <fieldset class="post-editor__grid" :disabled="Boolean(operation)">
      <legend class="post-editor__sr">文章内容与设置</legend>
      <div class="admin-card post-editor__content">
        <div class="admin-field">
          <label for="admin-post-title">标题</label>
          <input id="admin-post-title" ref="title" v-model.trim="fields.title" class="admin-input post-editor__title-input" required maxlength="255">
        </div>
        <div class="admin-field">
          <label for="admin-post-summary">摘要</label>
          <textarea id="admin-post-summary" v-model.trim="fields.summary" class="admin-input" rows="2" maxlength="500"></textarea>
        </div>
        <div class="admin-field">
          <div class="post-editor__body-heading">
            <label for="admin-post-body" class="admin-label">正文 <span>Markdown</span></label>
            <button type="button" class="admin-button" :aria-pressed="preview" aria-controls="admin-post-preview" @click="preview = !preview">{{ preview ? '继续编辑' : '预览' }}</button>
          </div>
          <textarea v-show="!preview" id="admin-post-body" ref="body" v-model="fields.contentMarkdown" class="admin-input post-editor__markdown" rows="13" maxlength="50000" spellcheck="false"></textarea>
          <div v-show="preview" id="admin-post-preview" class="post-editor__preview" tabindex="0" role="region" aria-label="正文预览">
            <div v-if="rendered" v-html="rendered"></div>
            <p v-else class="admin-empty">暂无正文</p>
          </div>
        </div>
      </div>

      <div class="post-editor__settings">
        <section class="admin-card post-editor__options" aria-label="文章设置">
          <div class="admin-field">
            <label for="admin-post-category">分类</label>
            <select id="admin-post-category" v-model="fields.categoryId" class="admin-input" required>
              <option v-if="!categories.length" value="" disabled>暂无分类</option>
              <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
            </select>
          </div>
          <label class="post-editor__check"><input v-model="fields.isTop" type="checkbox">置顶文章</label>
          <div v-if="article && (coverOptions.length || fields.coverUrl)" class="admin-field">
            <label for="admin-post-cover">封面</label>
            <select id="admin-post-cover" v-model="fields.coverUrl" class="admin-input">
              <option :value="null">无封面</option>
              <option v-for="attachment in coverOptions" :key="attachment.id" :value="attachment.url">{{ attachment.fileName }}</option>
            </select>
            <img v-if="fields.coverUrl" :src="fields.coverUrl" alt="封面预览" class="post-editor__cover">
          </div>
        </section>

        <section v-if="article" class="admin-card post-editor__options" aria-labelledby="admin-editor-attachments">
          <div class="post-editor__body-heading">
            <h3 id="admin-editor-attachments">附件</h3>
            <button type="button" class="admin-button" @click="fileInput.click()">{{ operation === 'upload' ? '上传中…' : '上传附件' }}</button>
            <input ref="fileInput" type="file" hidden aria-label="选择附件" @change="uploadAttachment">
          </div>
          <ul v-if="article.attachments.length" class="post-editor__attachments">
            <li v-for="attachment in article.attachments" :key="attachment.id">
              <a :href="attachment.url" download>{{ attachment.fileName }}</a>
              <button type="button" class="admin-button admin-button--plain" :aria-label="`插入附件 ${attachment.fileName} 到正文`" @click="insertAttachment(attachment)">插入正文</button>
            </li>
          </ul>
        </section>

        <button v-if="article" type="button" class="admin-button admin-button--delete post-editor__delete" @click="confirmDelete">删除文章</button>
      </div>
    </fieldset>
  </form>

  <dialog ref="deleteDialog" class="admin-card post-editor__dialog" aria-labelledby="admin-delete-heading" aria-describedby="admin-delete-detail" @cancel="cancelDelete">
    <form @submit.prevent="remove">
      <h3 id="admin-delete-heading">永久删除文章？</h3>
      <p id="admin-delete-detail">《{{ article?.title }}》及其附件将被永久删除，无法恢复。</p>
      <p v-if="deleteError" class="admin-error" role="alert">{{ deleteError }}</p>
      <div class="admin-actions">
        <button type="button" class="admin-button" :disabled="Boolean(operation)" autofocus @click="deleteDialog.close()">取消</button>
        <button type="submit" class="admin-button admin-button--danger" :disabled="Boolean(operation)">{{ operation === 'delete' ? '删除中…' : '永久删除' }}</button>
      </div>
    </form>
  </dialog>
</template>

<script setup>
/* eslint-env vue/setup-compiler-macros */
import { computed, nextTick, reactive, ref } from 'vue'
import MarkdownIt from 'markdown-it'
import { AdminApiError, deleteAdminPost, saveAdminPost, uploadAdminAttachment } from '../../admin/api.mjs'
import { postStatuses } from '../../admin/posts.mjs'

const props = defineProps({
  post: { type: Object, default: null },
  categories: { type: Array, required: true },
  csrfToken: { type: String, required: true }
})
const emit = defineEmits(['deleted', 'expired'])
const article = ref(props.post)
const form = ref(null)
const title = ref(null)
const body = ref(null)
const fileInput = ref(null)
const deleteDialog = ref(null)
const preview = ref(false)
const error = ref('')
const deleteError = ref('')
const notice = ref('')
const operation = ref('')
const markdown = new MarkdownIt({ html: false })

function editableFields(post) {
  return {
    title: post?.title ?? '', summary: post?.summary ?? '', contentMarkdown: post?.contentMarkdown ?? '',
    categoryId: post?.categoryId ?? props.categories[0]?.id ?? '',
    isTop: post?.isTop ?? false, coverUrl: post?.coverUrl ?? null
  }
}

const fields = reactive(editableFields(props.post))
const changes = computed(() => {
  const saved = editableFields(article.value)
  return Object.fromEntries(Object.entries(fields).filter(([key, value]) => saved[key] !== value))
})
const rendered = computed(() => preview.value ? markdown.render(fields.contentMarkdown) : '')
const publishAction = computed(() => article.value && article.value.status !== 'published')
const archiveAction = computed(() => article.value?.status === 'published')
const isImage = attachment => /\.(png|jpe?g|gif|webp)$/i.test(attachment.fileName)
const coverOptions = computed(() => article.value?.attachments.filter(file => isImage(file) || file.url === article.value.coverUrl) ?? [])

function showFailure(failure, target, fallback) {
  if (failure.status === 401) emit('expired')
  else target.value = failure instanceof AdminApiError ? failure.message : fallback
}

async function save(status) {
  if (operation.value || !form.value.reportValidity()) return
  error.value = ''
  notice.value = ''

  const current = article.value
  const payload = current ? { ...changes.value } : { ...fields }
  if (!current) delete payload.coverUrl
  if (status) payload.status = status
  if (current && !Object.keys(payload).length) {
    notice.value = '修改已保存'
    return
  }

  operation.value = 'save'
  try {
    article.value = await saveAdminPost(current?.id, payload, props.csrfToken)
    Object.assign(fields, editableFields(article.value))
    notice.value = status === 'published' ? '文章已发布' : status === 'archived' ? '文章已下架'
      : article.value.status === 'draft' ? '草稿已保存' : '修改已保存'
  } catch (failure) {
    showFailure(failure, error, '保存失败，请重试')
  } finally {
    operation.value = ''
  }
}

async function uploadAttachment(event) {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file || operation.value) return
  error.value = ''
  notice.value = ''
  if (file.size > 20 * 1024 * 1024) {
    error.value = '单个附件最大 20 MB'
    return
  }
  operation.value = 'upload'
  try {
    const attachment = await uploadAdminAttachment(article.value.id, file, props.csrfToken)
    article.value.attachments.push(attachment)
    notice.value = '附件已上传'
  } catch (failure) {
    showFailure(failure, error, '上传失败，请重试')
  } finally {
    operation.value = ''
  }
}

async function insertAttachment(attachment) {
  preview.value = false
  await nextTick()
  const input = body.value
  if (!input) return
  const name = attachment.fileName.replace(/[\\[\]]/g, character => `\\${character}`)
  const link = `${isImage(attachment) ? '!' : ''}[${name}](${attachment.url})`
  const start = input.selectionStart
  const updated = fields.contentMarkdown.slice(0, start) + link + fields.contentMarkdown.slice(input.selectionEnd)
  if (updated.length > input.maxLength) {
    error.value = '正文最多 50,000 个字符'
    return
  }
  fields.contentMarkdown = updated
  await nextTick()
  input.focus()
  input.setSelectionRange(start + link.length, start + link.length)
}

function confirmDelete() {
  deleteError.value = ''
  deleteDialog.value.showModal()
}

function cancelDelete(event) {
  if (operation.value) event.preventDefault()
}

async function remove() {
  if (operation.value) return
  operation.value = 'delete'
  deleteError.value = ''
  try {
    await deleteAdminPost(article.value.id, props.csrfToken)
    deleteDialog.value.close()
    emit('deleted')
  } catch (failure) {
    showFailure(failure, deleteError, '删除失败，请重试')
  } finally {
    operation.value = ''
  }
}

function canClose() {
  if (operation.value) return false
  return !Object.keys(changes.value).length || window.confirm('放弃尚未保存的修改？')
}

defineExpose({ busy: computed(() => Boolean(operation.value)), canClose, focus: () => title.value?.focus() })
</script>

<style scoped>
.post-editor__heading, .post-editor__title, .post-editor__body-heading { display: flex; flex-wrap: wrap; align-items: center; gap: 9px; }
.post-editor__heading, .post-editor__body-heading { justify-content: space-between; }
.post-editor__heading { margin-bottom: 15px; }
.post-editor__heading h3 { margin: 0; font-size: 20px; }
.post-editor__message { margin-bottom: 14px; }
.post-editor__grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(210px, 280px); gap: 16px; min-width: 0; margin: 0; padding: 0; border: 0; }
.post-editor__sr { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.post-editor__content, .post-editor__options, .post-editor__settings { display: grid; align-self: start; gap: 18px; }
.post-editor__content, .post-editor__options { padding: 17px 18px; }
.post-editor__title-input { font-size: 17px; font-weight: 600; }
.post-editor__body-heading label span { margin-inline-start: 3px; color: var(--admin-muted); font-size: 12px; font-weight: 450; }
.post-editor__markdown { min-height: 230px; font-family: ui-monospace, Consolas, monospace; line-height: 1.65; }
.post-editor__preview { min-height: 230px; padding: 6px 14px; border: 1px solid var(--admin-line); border-radius: 7px; overflow-wrap: anywhere; }
.post-editor__preview :deep(img), .post-editor__cover { max-width: 100%; height: auto; }
.post-editor__cover { max-height: 130px; border-radius: 6px; object-fit: contain; object-position: left; }
.post-editor__preview :deep(pre), .post-editor__preview :deep(table) { display: block; max-width: 100%; overflow: auto; }
.post-editor__preview :deep(pre) { background: var(--admin-bg); padding: 10px; }
.post-editor__check { display: flex; align-items: center; gap: 8px; }
.post-editor__check input { width: 17px; height: 17px; margin: 0; accent-color: var(--admin-accent); }
.post-editor__attachments { display: grid; gap: 5px; margin: 0; padding: 0; list-style: none; }
.post-editor__attachments li { display: flex; justify-content: space-between; align-items: center; gap: 7px; min-width: 0; }
.post-editor__attachments a { text-overflow: ellipsis; overflow: hidden; white-space: nowrap; }
.post-editor__attachments button { padding-inline: 6px; font-size: 12px; }
.post-editor__delete { justify-self: start; }
.post-editor__dialog { width: min(440px, calc(100% - 32px)); padding: 23px; color: var(--admin-ink); overflow-wrap: anywhere; }
.post-editor__dialog::backdrop { background: rgb(36 29 33 / 45%); }
.post-editor__dialog .admin-actions { justify-content: end; margin-top: 20px; }
@media (max-width: 1020px) { .post-editor__grid { grid-template-columns: 1fr; } }
@media (max-width: 570px) { .post-editor__content, .post-editor__options { padding: 13px; } }
</style>
