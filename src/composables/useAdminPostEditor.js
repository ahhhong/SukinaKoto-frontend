import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus/es/components/message/index'
import { ElMessageBox } from 'element-plus/es/components/message-box/index'
import { getAdminPost, listCategories, removePost, saveAttachment, savePost, updatePost } from '@/api/blog'
import { useAuthMedia } from '@/composables/useAuthMedia'
import { useBlogMarkdown } from '@/composables/useBlogMarkdown'
import {
  IMAGE_EXTENSION_PATTERN,
  MAX_CONTENT_LENGTH,
  MAX_SUMMARY_LENGTH,
  MAX_TITLE_LENGTH,
  POST_STATUS
} from '@/constants/blog'

/**
 * 后台文章编辑器的加载、表单校验、全量 PUT 保存/发布/下架、鉴权预览与附件管理逻辑。
 */
export function useAdminPostEditor({ formRef, markdownInputRef }) {
  const route = useRoute()
  const router = useRouter()
  const {
    previewMap,
    ensureMediaPreview,
    prefetchPreviewHtmlMedia,
    rewritePreviewHtmlMedia,
    downloadAttachment,
    revokeAll
  } = useAuthMedia()
  const { ensureRenderer, renderSafeMarkdown } = useBlogMarkdown()

  const isLoading = ref(false)
  const isSaving = ref(false)
  const isUploading = ref(false)
  const isDeleting = ref(false)
  const loadError = ref('')
  const showPreview = ref(false)
  const skipLeaveGuard = ref(false)
  const categoryList = ref([])
  const article = ref(null)
  const snapshot = ref('')
  let loadController = null

  const form = reactive({
    title: '',
    summary: '',
    contentMarkdown: '',
    categoryId: '',
    isTop: false,
    coverUrl: null
  })

  const rules = {
    title: [
      { required: true, message: '标题不能为空', trigger: 'blur' },
      { max: MAX_TITLE_LENGTH, message: `标题长度不能超过 ${MAX_TITLE_LENGTH} 个字符`, trigger: 'blur' }
    ],
    summary: [{ max: MAX_SUMMARY_LENGTH, message: `摘要长度不能超过 ${MAX_SUMMARY_LENGTH} 个字符`, trigger: 'blur' }],
    contentMarkdown: [
      { max: MAX_CONTENT_LENGTH, message: `正文长度不能超过 ${MAX_CONTENT_LENGTH} 个字符`, trigger: 'blur' }
    ],
    categoryId: [{ required: true, message: '请选择文章分类', trigger: 'change' }]
  }

  const routePostId = computed(() => (route.params.id ? String(route.params.id) : ''))
  const isEditMode = computed(() => Boolean(routePostId.value))
  const canSubmit = computed(() => !loadError.value && (!isEditMode.value || Boolean(article.value)))
  const canPublish = computed(() => Boolean(article.value && article.value.status !== POST_STATUS.PUBLISHED))
  const isImageFile = (item) => IMAGE_EXTENSION_PATTERN.test(item.fileName || '')
  const coverOptions = computed(() =>
    (article.value?.attachments ?? []).filter((item) => isImageFile(item) || item.url === article.value?.coverUrl)
  )
  const coverPreviewSrc = computed(() => (form.coverUrl ? previewMap[form.coverUrl] || '' : ''))
  const rawPreviewHtml = computed(() => {
    if (!showPreview.value) {
      return ''
    }
    return renderSafeMarkdown(form.contentMarkdown, { allowBlobImages: true })
  })
  const renderedPreviewHtml = computed(() => {
    if (!showPreview.value) {
      return ''
    }
    return rewritePreviewHtmlMedia(rawPreviewHtml.value)
  })
  const hasUnsavedChanges = computed(() => !loadError.value && serializeForm() !== snapshot.value)

  function serializeForm() {
    return JSON.stringify({
      title: form.title,
      summary: form.summary,
      contentMarkdown: form.contentMarkdown,
      categoryId: form.categoryId,
      isTop: form.isTop,
      coverUrl: form.coverUrl || null
    })
  }

  function applyArticleToForm(data) {
    form.title = data?.title ?? ''
    form.summary = data?.summary ?? ''
    form.contentMarkdown = data?.contentMarkdown ?? ''
    form.categoryId = data?.categoryId ?? categoryList.value[0]?.id ?? ''
    form.isTop = Boolean(data?.isTop)
    form.coverUrl = data?.coverUrl ?? null
    snapshot.value = serializeForm()
    formRef.value?.clearValidate?.()
  }

  async function loadInitialData() {
    loadController?.abort()
    const current = new AbortController()
    loadController = current
    isLoading.value = true
    loadError.value = ''

    const targetId = routePostId.value
    try {
      const categoriesPromise = listCategories({ signal: current.signal, silent: true }).catch(() => null)
      const detailPromise = targetId ? getAdminPost(targetId, { signal: current.signal }) : Promise.resolve(null)
      const [categories, detail] = await Promise.all([categoriesPromise, detailPromise])
      if (current.signal.aborted) {
        return
      }
      if (Array.isArray(categories)) {
        categoryList.value = categories
      }
      article.value = detail
      applyArticleToForm(detail)
    } catch (error) {
      if (current.signal.aborted) {
        return
      }
      article.value = null
      loadError.value = error?.response?.data?.msg || error?.msg || '文章加载失败，请重试'
    } finally {
      if (loadController === current) {
        isLoading.value = false
        loadController = null
      }
    }
  }

  async function togglePreview() {
    if (!showPreview.value) {
      try {
        await ensureRenderer()
      } catch {
        ElMessage.error('预览渲染器加载失败，请重试')
        return
      }
    }
    showPreview.value = !showPreview.value
  }

  async function handleSave(targetStatus) {
    if (isSaving.value || !formRef.value || !canSubmit.value) {
      return
    }
    isSaving.value = true
    try {
      const valid = await formRef.value.validate().catch(() => false)
      if (!valid) {
        return
      }
      const nextStatus = targetStatus || article.value?.status || POST_STATUS.DRAFT
      if (nextStatus === POST_STATUS.PUBLISHED && !form.contentMarkdown.trim()) {
        ElMessage.warning('发布文章时正文不能为空')
        return
      }

      if (!article.value) {
        const created = await savePost({
          title: form.title,
          summary: form.summary,
          contentMarkdown: form.contentMarkdown,
          categoryId: form.categoryId,
          isTop: form.isTop
        })
        article.value = created
        applyArticleToForm(created)
        ElMessage.success('草稿已保存')
        skipLeaveGuard.value = true
        try {
          await router.replace(`/admin/posts/${encodeURIComponent(created.id)}/edit`)
        } finally {
          skipLeaveGuard.value = false
        }
        return
      }

      const updated = await updatePost(article.value.id, {
        title: form.title,
        summary: form.summary,
        contentMarkdown: form.contentMarkdown,
        coverUrl: form.coverUrl || null,
        categoryId: form.categoryId,
        isTop: form.isTop,
        status: nextStatus
      })
      article.value = updated
      applyArticleToForm(updated)
      const noticeMap = {
        [POST_STATUS.PUBLISHED]: '文章已发布',
        [POST_STATUS.ARCHIVED]: '文章已下架'
      }
      ElMessage.success(noticeMap[targetStatus] || (updated.status === POST_STATUS.DRAFT ? '草稿已保存' : '修改已保存'))
    } catch {
      // 业务与网络错误提示由 utils/request.js 统一处理，此处防止未捕获 Promise 拒绝
    } finally {
      isSaving.value = false
    }
  }

  async function handleUploadAttachment(file) {
    if (!article.value || isUploading.value) {
      return
    }
    isUploading.value = true
    try {
      const formData = new FormData()
      formData.append('file', file)
      const uploaded = await saveAttachment(article.value.id, formData)
      article.value.attachments = [...(article.value.attachments ?? []), uploaded]
      ElMessage.success('附件已上传')
    } catch {
      // 错误提示由 utils/request.js 统一处理
    } finally {
      isUploading.value = false
    }
  }

  async function handleInsertAttachment(item) {
    showPreview.value = false
    await nextTick()
    const textarea = markdownInputRef.value?.textarea
    const safeName = item.fileName.replace(/[\\[\]]/g, (ch) => `\\${ch}`)
    const snippet = `${isImageFile(item) ? '!' : ''}[${safeName}](${item.url})`
    const start = textarea?.selectionStart ?? form.contentMarkdown.length
    const end = textarea?.selectionEnd ?? start
    const updated = form.contentMarkdown.slice(0, start) + snippet + form.contentMarkdown.slice(end)
    if (updated.length > MAX_CONTENT_LENGTH) {
      ElMessage.warning(`正文长度不能超过 ${MAX_CONTENT_LENGTH} 个字符`)
      return
    }
    form.contentMarkdown = updated
    await nextTick()
    textarea?.focus()
    textarea?.setSelectionRange(start + snippet.length, start + snippet.length)
  }

  async function handleDelete() {
    if (!article.value || isDeleting.value) {
      return
    }
    try {
      await ElMessageBox.confirm(`《${article.value.title}》删除后将无法恢复，确认继续？`, '删除文章', {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消'
      })
    } catch {
      return
    }
    isDeleting.value = true
    try {
      await removePost(article.value.id)
      ElMessage.success('文章已删除')
      skipLeaveGuard.value = true
      try {
        await router.replace('/admin/posts')
      } finally {
        skipLeaveGuard.value = false
      }
    } catch {
      // 错误提示由 utils/request.js 统一处理
    } finally {
      isDeleting.value = false
    }
  }

  async function confirmDiscardUnsavedChanges() {
    if (skipLeaveGuard.value || !hasUnsavedChanges.value) {
      return true
    }
    try {
      await ElMessageBox.confirm('当前页面有尚未保存的修改，确认离开？', '提示', {
        type: 'warning',
        confirmButtonText: '放弃修改',
        cancelButtonText: '继续编辑'
      })
      return true
    } catch {
      return false
    }
  }

  watch(
    () => form.coverUrl,
    (nextCover) => {
      if (nextCover) {
        void ensureMediaPreview(nextCover)
      }
    }
  )

  watch([showPreview, rawPreviewHtml], ([previewVisible, html]) => {
    if (previewVisible && html) {
      prefetchPreviewHtmlMedia(html)
    }
  })

  watch(routePostId, (nextId) => {
    // 新建保存成功后由 /admin/posts/new 替换为当前已创建的编辑页时无需重复拉取
    if (nextId && nextId === article.value?.id) {
      return
    }
    showPreview.value = false
    article.value = null
    revokeAll()
    void loadInitialData()
  })

  onBeforeRouteLeave(confirmDiscardUnsavedChanges)
  onBeforeRouteUpdate(async (to) => {
    const nextId = to.params.id ? String(to.params.id) : ''
    if (nextId && nextId === article.value?.id) {
      return true
    }
    return confirmDiscardUnsavedChanges()
  })

  onMounted(loadInitialData)
  onBeforeUnmount(() => loadController?.abort())

  return {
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
    handleBack: () => void router.push('/admin/posts')
  }
}
