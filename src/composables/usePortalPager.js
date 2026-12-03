import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ANALYTICS_PAGE } from '@/constants/analytics'
import { buildBlogListPath, parseBlogPath } from '@/utils/blogRoute'
import { normalizeWheel } from '@/utils/introSequence'
import { createSlidePager } from '@/utils/slidePager'
import { recordSiteVisit } from '@/utils/visitTracker'
import { createWheelGesture } from '@/utils/wheelGesture'

const SECTION_PATHS = ['/', '/archive', '/blog', '/works', '/me']

/**
 * 前台整屏切页、键盘/滚轮/触摸手势、动效偏好与路由路径双向协调逻辑。
 */
export function usePortalPager({
  route,
  router,
  archiveCards,
  isBlogDemo,
  refs,
  introStage
}) {
  const pageIndex = ref(0)
  const activeCategory = ref('home')
  const isTransitioning = ref(false)
  const isReducedMotion = ref(false)
  const isBlogArchiveAtEntry = ref(false)
  const isBlogLeaving = ref(false)
  const blogPostId = ref(null)
  const blogCategoryId = ref(null)
  const blogListPage = ref(1)
  const blogPostTitle = ref('')

  const gesture = createWheelGesture()
  let lastBlogListPath = '/blog/posts'
  let pager = null
  let sections = []
  let motionPreference = null
  let disposed = false
  let resizeFrame = 0
  let touchState = null
  let previousRestoration = 'auto'
  let lastTrackedPage = ''
  let pendingTransition = null
  let queuedSync = null

  function resolveSectionIndex(pathname) {
    if (parseBlogPath(pathname)) {
      return 2
    }
    const index = SECTION_PATHS.indexOf(pathname)
    return index >= 0 ? index : 0
  }

  function resolveAnalyticsPage(pathname) {
    const blogParsed = parseBlogPath(pathname)
    if (blogParsed) {
      return blogParsed.trackPage
    }
    const map = {
      '/': ANALYTICS_PAGE.INTRO,
      '/archive': ANALYTICS_PAGE.CONTENT_ONE,
      '/works': ANALYTICS_PAGE.WORKS,
      '/me': ANALYTICS_PAGE.ME
    }
    return map[pathname] || ANALYTICS_PAGE.INTRO
  }

  function trackPortalPage(pageKey) {
    if (pageKey === lastTrackedPage) {
      return
    }
    lastTrackedPage = pageKey
    if (!isBlogDemo.value) {
      recordSiteVisit(pageKey)
    }
  }

  function applyBlogState(pathname) {
    const parsed = parseBlogPath(pathname)
    if (!parsed || !parsed.archive) {
      blogPostId.value = null
      blogPostTitle.value = ''
      return parsed
    }
    if (parsed.postId) {
      blogPostId.value = parsed.postId
    } else {
      blogPostId.value = null
      blogPostTitle.value = ''
      blogCategoryId.value = parsed.categoryId
      blogListPage.value = parsed.pageNum
      lastBlogListPath = buildBlogListPath({ categoryId: parsed.categoryId, pageNum: parsed.pageNum })
    }
    return parsed
  }

  function setPageState(index) {
    pageIndex.value = index
    const matched = archiveCards.find((card) => card.targetPage === index)
    if (matched) {
      activeCategory.value = matched.id
    }
    if (index === 1) {
      refs.archiveRef.value?.resetInks()
      return
    }
    refs.archiveRef.value?.clearInteractionState()
  }

  async function syncVisualToPath(pathname, explicitOptions) {
    if (!pager || disposed) {
      return
    }
    let options = explicitOptions
    if (!options && pendingTransition?.pathname === pathname) {
      options = pendingTransition.options
      pendingTransition = null
    }
    const { directional = false, whiteMask = false } = options || {}

    if (pager.busy) {
      // 整屏转场动画进行中暂存最新路由目标，待当前动画完成后自动追平，避免 URL 与画面永久失同步
      queuedSync = { pathname, options: { directional, whiteMask } }
      return
    }

    const targetIndex = resolveSectionIndex(pathname)
    const blogParsed = applyBlogState(pathname)
    trackPortalPage(resolveAnalyticsPage(pathname))

    if (targetIndex === pager.index) {
      if (blogParsed?.archive) {
        refs.blogPosterRef.value?.openArchive()
      }
      if (pathname === '/blog') {
        refs.blogPosterRef.value?.backToPoster()
      }
      return
    }

    isBlogArchiveAtEntry.value = Boolean(blogParsed?.archive)
    touchState = null
    gesture.block(performance.now())
    await pager.goTo(targetIndex, { directional, whiteMask })

    if (!disposed && queuedSync) {
      const next = queuedSync
      queuedSync = null
      await syncVisualToPath(next.pathname, next.options)
    }
  }

  async function navigatePortalPath(pathname, transitionOptions = {}) {
    const query = isBlogDemo.value && pathname.startsWith('/blog') ? { blog: 'demo' } : undefined
    if (route.path !== pathname) {
      pendingTransition = { pathname, options: transitionOptions }
      try {
        await router.push({ path: pathname, query })
      } catch {
        if (pendingTransition?.pathname === pathname) {
          pendingTransition = null
        }
        return
      }
      if (pendingTransition?.pathname === pathname && route.path !== pathname) {
        pendingTransition = null
      }
      return
    }
    await syncVisualToPath(pathname, transitionOptions)
  }

  function isMeAtTop() {
    const meSection = refs.meSectionRef.value
    return !meSection || meSection.scrollTop <= 0
  }

  function feedScrollDelta(delta, time) {
    if (!delta || !pager) {
      return
    }
    if (pager.busy) {
      gesture.block(time)
      return
    }
    if (pager.index === 0) {
      gesture.block(time)
      introStage.playIntro(delta)
      return
    }
    const direction = gesture.push(delta, time)
    if (direction && pager.index === 1 && direction < 0) {
      void navigatePortalPath('/', { directional: true })
    } else if (direction && pager.index === 4 && direction < 0 && isMeAtTop()) {
      void navigatePortalPath('/archive', { directional: true })
    }
  }

  function handleWheel(event) {
    if (!pager || pager.index === 2 || event.defaultPrevented || event.ctrlKey || !event.cancelable) {
      return
    }
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || event.deltaY === 0) {
      return
    }
    if (pager.index === 4 && (event.deltaY > 0 || !isMeAtTop())) {
      return
    }
    event.preventDefault()
    feedScrollDelta(normalizeWheel(event, window.innerHeight), performance.now())
  }

  function handleKeydown(event) {
    if (!pager || pager.index === 2 || pager.index === 4 || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) {
      return
    }
    if (event.target.closest?.('button, a, input, textarea, select, [contenteditable], [role="slider"]')) {
      return
    }
    const direction = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[event.key]
    if (!direction) {
      return
    }
    event.preventDefault()
    if (pager.busy) {
      return
    }
    gesture.block(performance.now())
    if (pager.index === 0) {
      introStage.playIntro(direction * introStage.getFrameDistance())
    } else if (!event.repeat && pager.index === 1 && direction < 0) {
      void navigatePortalPath('/', { directional: true })
    }
  }

  function handleTouchStart(event) {
    if (event.touches.length !== 1) {
      touchState = null
      return
    }
    touchState = { x: event.touches[0].clientX, y: event.touches[0].clientY }
    gesture.reset()
  }

  function handleTouchMove(event) {
    if (!pager || pager.index === 2 || !touchState || event.touches.length !== 1) {
      return
    }
    const next = event.touches[0]
    const delta = touchState.y - next.clientY
    const horizontal = Math.abs(touchState.x - next.clientX)
    touchState = { x: next.clientX, y: next.clientY }
    if (horizontal > Math.abs(delta) || !event.cancelable) {
      return
    }
    if (pager.index === 4 && (delta > 0 || !isMeAtTop())) {
      return
    }
    event.preventDefault()
    feedScrollDelta(delta, performance.now())
  }

  function handleTouchEnd() {
    touchState = null
  }

  function handleResize() {
    if (resizeFrame) {
      cancelAnimationFrame(resizeFrame)
    }
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0
      pager?.align()
    })
  }

  function handleMotionChange(event) {
    isReducedMotion.value = event.matches
    introStage.setReducedMotion(event.matches)
    pager?.setReducedMotion(event.matches)
  }

  onMounted(() => {
    motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    isReducedMotion.value = motionPreference.matches
    previousRestoration = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    document.documentElement.classList.add('slideshow-active')

    const introElements = refs.introRef.value.getElements()
    const archiveElements = refs.archiveRef.value.getElements()
    sections = [
      introElements.section,
      archiveElements.section,
      refs.blogSectionRef.value,
      refs.worksSectionRef.value,
      refs.meSectionRef.value
    ]
    const visuals = [
      introElements.visual,
      archiveElements.visual,
      refs.blogVisualRef.value,
      refs.worksVisualRef.value,
      refs.meVisualRef.value
    ]

    const initialBlog = applyBlogState(route.path)
    const initialIndex = resolveSectionIndex(route.path)
    isBlogArchiveAtEntry.value = Boolean(initialBlog?.archive)
    trackPortalPage(resolveAnalyticsPage(route.path))

    pager = createSlidePager({
      sections,
      visuals,
      mask: refs.maskRef.value,
      initialIndex,
      focusTarget: (index) =>
        index === 2 && isBlogArchiveAtEntry.value ? refs.blogSectionRef.value?.querySelector('#blog-content') : sections[index],
      reducedMotion: motionPreference.matches,
      beforeEnter(target) {
        if (target === 0) {
          introStage.resetIntro()
        } else {
          introStage.stopPlayback()
        }
        if (target === 4 && refs.meSectionRef.value) {
          refs.meSectionRef.value.scrollTop = 0
        }
      },
      onIndex: setPageState,
      onBusy: (value) => {
        isBlogLeaving.value = value && pageIndex.value === 2
        isTransitioning.value = value
      }
    })

    setPageState(initialIndex)
    introStage.mountStage(introElements)
    pager.align()

    window.addEventListener('wheel', handleWheel, { passive: false })
    window.addEventListener('keydown', handleKeydown)
    window.addEventListener('resize', handleResize, { passive: true })
    window.addEventListener('touchstart', handleTouchStart, { passive: true })
    window.addEventListener('touchmove', handleTouchMove, { passive: false })
    window.addEventListener('touchend', handleTouchEnd, { passive: true })
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true })
    motionPreference.addEventListener('change', handleMotionChange)
  })

  onBeforeUnmount(() => {
    disposed = true
    window.removeEventListener('wheel', handleWheel)
    window.removeEventListener('keydown', handleKeydown)
    window.removeEventListener('resize', handleResize)
    window.removeEventListener('touchstart', handleTouchStart)
    window.removeEventListener('touchmove', handleTouchMove)
    window.removeEventListener('touchend', handleTouchEnd)
    window.removeEventListener('touchcancel', handleTouchEnd)
    motionPreference?.removeEventListener('change', handleMotionChange)
    if (resizeFrame) {
      cancelAnimationFrame(resizeFrame)
    }
    introStage.destroy()
    pager?.destroy()
    document.documentElement.classList.remove('slideshow-active')
    window.history.scrollRestoration = previousRestoration
  })

  return {
    pageIndex,
    activeCategory,
    isTransitioning,
    isReducedMotion,
    isBlogArchiveAtEntry,
    isBlogLeaving,
    blogPostId,
    blogCategoryId,
    blogListPage,
    blogPostTitle,
    getLastBlogListPath: () => lastBlogListPath,
    setLastBlogListPath: (value) => {
      lastBlogListPath = value
    },
    isPagerBusy: () => Boolean(pager?.busy),
    getPagerIndex: () => pager?.index ?? 0,
    syncVisualToPath,
    navigatePortalPath,
    trackPortalPage
  }
}
