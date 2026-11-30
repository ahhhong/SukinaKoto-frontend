import { nextTick, onBeforeUnmount, ref } from 'vue'

/**
 * 博客详情页阅读辅助逻辑：阅读进度、目录提取与激活追踪、代码块复制、图片灯箱。
 * @param {{ scrollerRef: import('vue').Ref, markdownRef: import('vue').Ref, reduced: () => boolean }} options
 */
export function useBlogReading({ scrollerRef, markdownRef, reduced }) {
  const toc = ref([])
  const activeHeadingId = ref('')
  const readProgress = ref(0)
  const showBackTop = ref(false)
  const lightboxRef = ref(null)
  const lightboxSrc = ref('')
  const lightboxAlt = ref('')
  const copyTimers = new Map()

  function clearCopyTimers() {
    for (const timer of copyTimers.values()) {
      clearTimeout(timer)
    }
    copyTimers.clear()
  }

  async function copyCodeText(text) {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text)
        return true
      } catch {
        // 权限受限时降级为只读文本域复制
      }
    }
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.append(area)
    area.select()
    let copied = false
    try {
      copied = document.execCommand('copy')
    } finally {
      area.remove()
    }
    return copied
  }

  function enhanceArticleDom() {
    const root = markdownRef.value
    if (!root) {
      toc.value = []
      activeHeadingId.value = ''
      return
    }
    for (const pre of root.querySelectorAll('pre')) {
      if (pre.querySelector('.blog__copy')) {
        continue
      }
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'blog__copy'
      button.setAttribute('aria-label', '复制代码')
      button.textContent = '复制'
      pre.append(button)
    }

    const headings = Array.from(root.querySelectorAll('h2, h3'))
    headings.forEach((heading, index) => {
      heading.id = `blog-h-${index + 1}`
    })
    if (headings.length >= 3) {
      toc.value = headings.map((heading) => ({
        id: heading.id,
        text: heading.textContent?.trim() ?? '',
        level: heading.tagName === 'H3' ? 3 : 2
      }))
      activeHeadingId.value = toc.value[0].id
    } else {
      toc.value = []
      activeHeadingId.value = ''
    }
  }

  function syncReadingState(isDetailActive) {
    const container = scrollerRef.value
    if (!container || !isDetailActive) {
      readProgress.value = 0
      showBackTop.value = false
      return
    }
    const range = container.scrollHeight - container.clientHeight
    const progress = range > 0 ? Math.min(1, Math.max(0, container.scrollTop / range)) : 0
    readProgress.value = progress
    showBackTop.value = progress > 0.3

    if (toc.value.length >= 3 && markdownRef.value) {
      const containerTop = container.getBoundingClientRect().top
      let currentId = toc.value[0].id
      for (const item of toc.value) {
        const heading = markdownRef.value.querySelector(`#${item.id}`)
        if (heading && heading.getBoundingClientRect().top - containerTop <= 72) {
          currentId = item.id
        }
      }
      activeHeadingId.value = currentId
    }
  }

  function scrollToHeading(id) {
    const heading = markdownRef.value?.querySelector(`#${id}`)
    if (!heading) {
      return
    }
    activeHeadingId.value = id
    heading.scrollIntoView({ behavior: reduced() ? 'instant' : 'smooth', block: 'start' })
  }

  function scrollToTop() {
    scrollerRef.value?.scrollTo({ top: 0, behavior: reduced() ? 'instant' : 'smooth' })
  }

  function closeLightbox() {
    if (lightboxRef.value?.open) {
      lightboxRef.value.close()
    }
    lightboxSrc.value = ''
  }

  async function handleMarkdownClick(event) {
    const anchor = event.target.closest('a')
    if (anchor) {
      const rawHref = anchor.getAttribute('href') ?? ''
      if (rawHref.startsWith('#')) {
        event.preventDefault()
      }
      return
    }

    const copyButton = event.target.closest('.blog__copy')
    if (copyButton) {
      const code = copyButton.parentElement?.querySelector('code')?.innerText ?? ''
      const ok = await copyCodeText(code)
      copyButton.textContent = ok ? '已复制' : '复制失败'
      const previous = copyTimers.get(copyButton)
      if (previous) {
        clearTimeout(previous)
      }
      copyTimers.set(
        copyButton,
        setTimeout(() => {
          copyTimers.delete(copyButton)
          copyButton.textContent = '复制'
        }, 1500)
      )
      return
    }

    if (event.target.tagName === 'IMG') {
      const img = event.target
      lightboxSrc.value = img.currentSrc || img.src
      lightboxAlt.value = img.alt || ''
      await nextTick()
      if (lightboxRef.value && !lightboxRef.value.open) {
        lightboxRef.value.showModal()
      }
    }
  }

  function resetReadingState() {
    toc.value = []
    activeHeadingId.value = ''
    readProgress.value = 0
    showBackTop.value = false
    closeLightbox()
    clearCopyTimers()
  }

  onBeforeUnmount(resetReadingState)

  return {
    toc,
    activeHeadingId,
    readProgress,
    showBackTop,
    lightboxRef,
    lightboxSrc,
    lightboxAlt,
    enhanceArticleDom,
    syncReadingState,
    scrollToHeading,
    scrollToTop,
    closeLightbox,
    handleMarkdownClick,
    resetReadingState
  }
}
