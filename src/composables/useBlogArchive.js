import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { getPublicPost, listCategories, pagePublicPosts } from '@/api/blog'
import { ANALYTICS_PAGE } from '@/constants/analytics'
import { PUBLIC_BLOG_PAGE_SIZE } from '@/constants/blog'
import { ERROR_CODE } from '@/constants/code'
import { getDemoPost, listDemoCategories, pageDemoPosts } from '@/utils/blogDemo'
import { recordSiteVisit } from '@/utils/visitTracker'

/**
 * 公开博客归档列表与详情的数据加载、取消控制及滚动恢复逻辑。
 */
export function useBlogArchive({ props, emit, scrollerRef, detailRef, markdown, reading }) {
  const categories = ref([])
  const postList = ref([])
  const total = ref(0)
  const pageNum = ref(1)
  const post = ref(null)
  const selectedId = ref(null)
  const isLoading = ref(false)
  const errorMessage = ref('')

  const renderedHtml = computed(() => (post.value ? markdown.renderSafeMarkdown(post.value.contentMarkdown) : ''))
  const adjacentPosts = computed(() => ({
    prev: post.value?.prev ?? null,
    next: post.value?.next ?? null
  }))

  let pendingController = null
  let categoryController = null
  let categoriesLoaded = false
  let loadedListKey = ''
  let requestedPage = 1
  let requestedCategoryId = null
  let listScrollTop = 0
  let returnFocusPostId = null
  let shouldFocusFirstPost = false

  const listKeyOf = (page, catId) => `${catId ?? ''}:${page}`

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
      if (!controller.signal.aborted && props.active) {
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

  async function loadPostList(targetPage = 1, targetCategoryId = props.categoryId) {
    requestedPage = targetPage
    requestedCategoryId = targetCategoryId
    const focusFirst = shouldFocusFirstPost
    shouldFocusFirstPost = false

    const pageData = await executeRequest(async (signal) => {
      const query = { pageNum: targetPage, pageSize: PUBLIC_BLOG_PAGE_SIZE }
      if (targetCategoryId) {
        query.categoryId = targetCategoryId
      }
      return props.demo ? pageDemoPosts(query) : pagePublicPosts(query, { signal, silent: true })
    })

    if (pageData && !selectedId.value && props.active) {
      postList.value = pageData.records ?? []
      total.value = Number(pageData.total ?? 0)
      pageNum.value = targetPage
      loadedListKey = listKeyOf(targetPage, targetCategoryId)
      await nextTick()
      if (scrollerRef.value) {
        scrollerRef.value.scrollTop = 0
      }
      if (focusFirst) {
        scrollerRef.value?.querySelector('.blog__post-title button')?.focus({ preventScroll: true })
      }
    }
  }

  async function openPostDetail(id) {
    selectedId.value = id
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

  async function closePostDetail(targetKey, targetPage, targetCategoryId) {
    const focusId = returnFocusPostId || selectedId.value
    returnFocusPostId = null
    pendingController?.abort()
    pendingController = null
    isLoading.value = false
    errorMessage.value = ''
    post.value = null
    selectedId.value = null
    reading.resetReadingState()
    if (!props.demo) {
      recordSiteVisit(ANALYTICS_PAGE.BLOG_CONTENT)
    }

    if (loadedListKey === targetKey && postList.value.length) {
      await nextTick()
      if (scrollerRef.value) {
        scrollerRef.value.scrollTop = listScrollTop
      }
      const targetButton = focusId ? scrollerRef.value?.querySelector(`[data-post-id="${CSS.escape(focusId)}"]`) : null
      targetButton?.focus({ preventScroll: true })
      return
    }
    listScrollTop = 0
    await loadPostList(targetPage, targetCategoryId)
  }

  function resetAll() {
    pendingController?.abort()
    pendingController = null
    categoryController?.abort()
    categoryController = null
    categoriesLoaded = false
    loadedListKey = ''
    postList.value = []
    isLoading.value = false
    errorMessage.value = ''
    selectedId.value = null
    post.value = null
    listScrollTop = 0
    returnFocusPostId = null
    shouldFocusFirstPost = false
    reading.resetReadingState()
  }

  function handleRequestPost(id) {
    listScrollTop = scrollerRef.value?.scrollTop ?? 0
    returnFocusPostId = id
    emit('post', id)
  }

  function handleOpenNeighbor(id) {
    returnFocusPostId = id
    emit('post', id)
  }

  function handleSelectCategory(id) {
    if (id === props.categoryId && props.listPage === 1 && !selectedId.value) {
      if (errorMessage.value) {
        void loadPostList(1, id)
      }
      return
    }
    listScrollTop = 0
    emit('list', { categoryId: id, pageNum: 1 })
  }

  function handleSelectPage(nextPage) {
    shouldFocusFirstPost = true
    listScrollTop = 0
    emit('list', { categoryId: props.categoryId, pageNum: nextPage })
  }

  function handleRetry() {
    if (selectedId.value) {
      void openPostDetail(selectedId.value)
    } else {
      void loadPostList(requestedPage, requestedCategoryId)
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
    () => [props.active, props.demo, props.postId, props.categoryId, props.listPage],
    ([active, demo, id, catId, nextPage], prev) => {
      if (!active) {
        resetAll()
        return
      }
      if (prev && prev[1] !== demo) {
        categoriesLoaded = false
        loadedListKey = ''
      }
      void ensureCategories()
      if (id) {
        if (id !== selectedId.value || (!post.value && !isLoading.value) || (prev && prev[1] !== demo)) {
          void openPostDetail(id)
        }
        return
      }
      const targetKey = listKeyOf(nextPage, catId)
      if (selectedId.value) {
        void closePostDetail(targetKey, nextPage, catId)
      } else if (loadedListKey !== targetKey) {
        void loadPostList(nextPage, catId)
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
    pageNum,
    post,
    selectedId,
    isLoading,
    errorMessage,
    renderedHtml,
    adjacentPosts,
    handleRequestPost,
    handleOpenNeighbor,
    handleSelectCategory,
    handleSelectPage,
    handleRetry,
    handleGoBack
  }
}
