import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { getPublicPost, listCategories, pagePublicPosts } from '@/api/blog'
import { ANALYTICS_PAGE } from '@/constants/analytics'
import { MAX_PAGE_SIZE } from '@/constants/blog'
import { ERROR_CODE } from '@/constants/code'
import { getDemoPost, listDemoCategories, pageDemoPosts } from '@/utils/blogDemo'
import { recordSiteVisit } from '@/utils/visitTracker'

/**
 * 公开博客归档线性列表与详情的数据加载、预加载、按需追加及焦点恢复逻辑。
 */
export function useBlogArchive({ props, emit, scrollerRef, detailRef, markdown, reading }) {
  const categories = ref([])
  const postList = ref([])
  const total = ref(0)
  const pageNum = ref(1)
  const post = ref(null)
  const selectedId = ref(null)
  const focusedPostId = ref(null)
  const isLoading = ref(false)
  const isLoadingMore = ref(false)
  const errorMessage = ref('')

  const hasMore = computed(() => postList.value.length < total.value)
  const renderedHtml = computed(() => (post.value ? markdown.renderSafeMarkdown(post.value.contentMarkdown) : ''))
  const adjacentPosts = computed(() => ({
    prev: post.value?.prev ?? null,
    next: post.value?.next ?? null
  }))

  let pendingController = null
  let moreController = null
  let categoryController = null
  let categoriesLoaded = false
  let loadedListKey = ''
  let requestedCategoryId = null
  let returnFocusPostId = null

  const listKeyOf = (catId) => `${catId ?? ''}`
  const isBlogAlive = () => Boolean(props.active || props.preload)

  async function ensureCategories() {
    if (categoriesLoaded || categoryController) {
      return
    }
    const controller = new AbortController()
    categoryController = controller
    try {
      const list = props.demo
        ? listDemoCategories()
        : (await listCategories({ signal: controller.signal, silent: true })) ?? []
      if (!controller.signal.aborted && isBlogAlive()) {
        categories.value = list
        categoriesLoaded = true
      }
    } catch {
      // 分类加载失败不阻塞文章列表展示
    } finally {
      if (categoryController === controller) {
        categoryController = null
      }
    }
  }

  async function executeRequest(action) {
    pendingController?.abort()
    moreController?.abort()
    moreController = null
    isLoadingMore.value = false
    const controller = new AbortController()
    pendingController = controller
    isLoading.value = true
    errorMessage.value = ''
    try {
      const result = await action(controller.signal)
      return controller.signal.aborted ? null : result
    } catch (error) {
      if (!controller.signal.aborted) {
        const code = error?.code ?? error?.response?.data?.code
        const isNotFound = error?.response?.status === 404 || code === ERROR_CODE.POST_NOT_FOUND
        errorMessage.value = isNotFound
          ? '文章不存在或已下架'
          : error?.response?.data?.msg || error?.msg || '暂时无法加载，请重试'
      }
      return null
    } finally {
      if (pendingController === controller) {
        isLoading.value = false
        pendingController = null
      }
    }
  }

  async function loadPostList(targetCategoryId = props.categoryId) {
    requestedCategoryId = targetCategoryId

    const pageData = await executeRequest(async (signal) => {
      const query = { pageNum: 1, pageSize: MAX_PAGE_SIZE }
      if (targetCategoryId) {
        query.categoryId = targetCategoryId
      }
      return props.demo ? pageDemoPosts(query) : pagePublicPosts(query, { signal, silent: true })
    })

    if (pageData && !selectedId.value && isBlogAlive()) {
      postList.value = pageData.records ?? []
      total.value = Number(pageData.total ?? 0)
      pageNum.value = 1
      loadedListKey = listKeyOf(targetCategoryId)
      if (!focusedPostId.value || !postList.value.some((item) => item.id === focusedPostId.value)) {
        focusedPostId.value = postList.value[0]?.id ?? null
      }
    }
  }

  /** 当总文章数超过单批上限（100 篇）且用户滚近轨道末尾时，按需追加下一批文章。 */
  async function loadMorePosts() {
    if (isLoading.value || isLoadingMore.value || !hasMore.value || selectedId.value || !props.active) {
      return
    }
    const nextPage = pageNum.value + 1
    const targetCategoryId = requestedCategoryId
    const controller = new AbortController()
    moreController = controller
    isLoadingMore.value = true
    try {
      const query = { pageNum: nextPage, pageSize: MAX_PAGE_SIZE }
      if (targetCategoryId) {
        query.categoryId = targetCategoryId
      }
      const pageData = props.demo ? pageDemoPosts(query) : await pagePublicPosts(query, { signal: controller.signal, silent: true })
      if (controller.signal.aborted || selectedId.value || !isBlogAlive() || loadedListKey !== listKeyOf(targetCategoryId)) {
        return
      }
      const incoming = pageData?.records ?? []
      const existingIds = new Set(postList.value.map((item) => item.id))
      const appended = incoming.filter((item) => !existingIds.has(item.id))
      if (appended.length) {
        postList.value = [...postList.value, ...appended]
      }
      total.value = Number(pageData?.total ?? total.value)
      pageNum.value = nextPage
    } catch {
      // 追加批次失败时保留已展示文章，不打断当前浏览
    } finally {
      if (moreController === controller) {
        isLoadingMore.value = false
        moreController = null
      }
    }
  }

  async function openPostDetail(id) {
    selectedId.value = id
    focusedPostId.value = id
    post.value = null
    reading.resetReadingState()

    const detail = await executeRequest(async (signal) => {
      const [article] = await Promise.all([
        props.demo ? Promise.resolve(getDemoPost(id)) : getPublicPost(id, { signal, silent: true }),
        markdown.ensureRenderer()
      ])
      return article
    })

    if (!detail || selectedId.value !== id || !props.active) {
      return
    }
    post.value = detail
    const cached = postList.value.find((item) => item.id === detail.id)
    if (cached && detail.viewCount != null) {
      cached.viewCount = detail.viewCount
    }
    if (!props.demo) {
      recordSiteVisit(ANALYTICS_PAGE.BLOG_POST, id)
    }

    await nextTick()
    reading.enhanceArticleDom()
    if (scrollerRef.value) {
      scrollerRef.value.scrollTop = 0
    }
    reading.syncReadingState(true)
    detailRef.value?.focusTitle()
  }

  async function closePostDetail(targetKey, targetCategoryId) {
    const focusId = returnFocusPostId || selectedId.value
    returnFocusPostId = null
    pendingController?.abort()
    pendingController = null
    isLoading.value = false
    errorMessage.value = ''
    post.value = null
    selectedId.value = null
    if (focusId) {
      focusedPostId.value = focusId
    }
    reading.resetReadingState()
    if (!props.demo) {
      recordSiteVisit(ANALYTICS_PAGE.BLOG_CONTENT)
    }

    if (loadedListKey === targetKey && postList.value.length) {
      await nextTick()
      const targetButton = focusId ? scrollerRef.value?.querySelector(`[data-post-id="${CSS.escape(focusId)}"]`) : null
      targetButton?.focus({ preventScroll: true })
      return
    }
    await loadPostList(targetCategoryId)
  }

  function resetAll() {
    pendingController?.abort()
    pendingController = null
    moreController?.abort()
    moreController = null
    categoryController?.abort()
    categoryController = null
    categoriesLoaded = false
    loadedListKey = ''
    postList.value = []
    total.value = 0
    pageNum.value = 1
    isLoading.value = false
    isLoadingMore.value = false
    errorMessage.value = ''
    selectedId.value = null
    focusedPostId.value = null
    post.value = null
    returnFocusPostId = null
    reading.resetReadingState()
  }

  function handleRequestPost(id) {
    returnFocusPostId = id
    focusedPostId.value = id
    emit('post', id)
  }

  function handleOpenNeighbor(id) {
    returnFocusPostId = id
    focusedPostId.value = id
    emit('post', id)
  }

  function handleSelectCategory(id) {
    if (id === props.categoryId && !selectedId.value) {
      if (errorMessage.value) {
        void loadPostList(id)
      }
      return
    }
    focusedPostId.value = null
    emit('list', { categoryId: id, pageNum: 1 })
  }

  function handleRetry() {
    if (selectedId.value) {
      void openPostDetail(selectedId.value)
    } else {
      void loadPostList(requestedCategoryId)
    }
  }

  function handleGoBack() {
    if (selectedId.value) {
      emit('post', null)
    } else {
      emit('back')
    }
  }

  watch(post, (value) => emit('post-title', value ? value.title : ''))

  watch(
    () => [props.active, props.preload, props.demo, props.postId, props.categoryId],
    ([active, preload, demo, id, catId], prev) => {
      if (!active && !preload) {
        resetAll()
        return
      }
      const demoChanged = Boolean(prev && prev[2] !== demo)
      if (demoChanged) {
        categoriesLoaded = false
        loadedListKey = ''
        focusedPostId.value = null
      }
      void ensureCategories()
      if (active && id) {
        if (id !== selectedId.value || (!post.value && !isLoading.value) || demoChanged) {
          void openPostDetail(id)
        }
        return
      }
      const targetKey = listKeyOf(catId)
      if (selectedId.value && active) {
        void closePostDetail(targetKey, catId)
      } else if (loadedListKey !== targetKey && !id) {
        void loadPostList(catId)
      }
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    resetAll()
    emit('post-title', '')
  })

  return {
    categories,
    postList,
    total,
    hasMore,
    isLoadingMore,
    post,
    selectedId,
    focusedPostId,
    isLoading,
    errorMessage,
    renderedHtml,
    adjacentPosts,
    loadMorePosts,
    handleRequestPost,
    handleOpenNeighbor,
    handleSelectCategory,
    handleRetry,
    handleGoBack
  }
}
