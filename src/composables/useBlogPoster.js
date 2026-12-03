import { nextTick, onBeforeUnmount, ref } from 'vue'

const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)'
const TIMELINE_LENGTH = 1680
const EXIT_END = 0.64
const EXIT_DURATION = 280
const ARCHIVE_DURATION = 420
const TURN_THRESHOLD = 48

export const BLOG_POSTER_LAYERS = Object.freeze([
  { name: 'a', start: 30, end: 850, x: -6.8, y: -8.5, scale: 0.9, rotate: -2, order: 1 },
  { name: 'c', start: 170, end: 1070, x: 8.2, y: -5.6, scale: 0.925, rotate: 1.6, order: 2 },
  { name: 'b', start: 390, end: 1370, x: -11.5, y: 6.8, scale: 1.075, rotate: -2.2, order: 3 },
  { name: 'd', start: 640, end: 1680, x: 13.5, y: 11.8, scale: 1.18, rotate: 2.4, order: 4 }
])

/**
 * 博客海报分层入场动画与滚动升起归档的协调逻辑。
 */
export function useBlogPoster({ frameRef, heroRef, archiveRef, backgroundRef, archiveLinkRef, props, emit }) {
  const isArchiveActive = ref(false)
  const hasVisited = ref(false)
  const isPosterReady = ref(false)

  let animations = []
  let entranceFrame = 0
  let entranceStart = 0
  let timelineTime = TIMELINE_LENGTH
  let exitStartTime = TIMELINE_LENGTH
  let scrollFrame = 0
  let requestId = 0
  let scroller = null
  let viewportObserver = null
  let focusArchive = false
  let scrollPosition = 0
  let scrollTarget = 0
  let previousScrollTime = 0

  function addTrack(element, frames, start, end) {
    if (!element) {
      return
    }
    const animation = element.animate(frames, { delay: start, duration: end - start, easing: EASE, fill: 'both' })
    animation.pause()
    animations.push(animation)
  }

  function stopEntrance() {
    cancelAnimationFrame(entranceFrame)
    entranceFrame = 0
  }

  function clearTracks() {
    stopEntrance()
    for (const animation of animations) {
      animation.cancel()
    }
    animations = []
  }

  function setTimeline(time) {
    timelineTime = time
    for (const animation of animations) {
      animation.currentTime = time
    }
  }

  function playEntrance(now) {
    setTimeline(Math.max(0, Math.min(TIMELINE_LENGTH, now - entranceStart)))
    entranceFrame = timelineTime < TIMELINE_LENGTH ? requestAnimationFrame(playEntrance) : 0
  }

  function resumeEntrance() {
    if (!isPosterReady.value || !animations.length || entranceFrame || scrollFrame) {
      return
    }
    if (scrollPosition !== 0 || scrollTarget !== 0 || timelineTime >= TIMELINE_LENGTH) {
      return
    }
    entranceStart = performance.now() - timelineTime
    entranceFrame = requestAnimationFrame(playEntrance)
  }

  function renderTurn() {
    const exit = Math.min(1, scrollPosition / EXIT_END)
    const rise = Math.max(0, (scrollPosition - EXIT_END) / (1 - EXIT_END))
    const panel = props.reduced ? rise : 1 - (1 - rise) ** 3
    const styles = frameRef.value.style
    styles.setProperty('--archive-progress', String(panel))
    styles.setProperty('--archive-offset-x', `${(1 - panel) * 100}%`)
    styles.setProperty('--archive-visibility', rise > 0 ? 'visible' : 'hidden')
    styles.setProperty('--art-visibility', exit < 1 ? 'visible' : 'hidden')
    styles.setProperty('--art-opacity', String(props.reduced ? 1 : 1 - exit * 0.8))
    styles.setProperty('--poster-copy-opacity', String(props.reduced ? 1 : Math.max(0, 1 - exit * 1.6)))
    setTimeline(exitStartTime * (1 - exit))

    const next = panel >= 0.56
    if (next !== isArchiveActive.value) {
      const previous = isArchiveActive.value ? archiveRef.value : heroRef.value
      const moveFocus = previous?.contains(document.activeElement)
      isArchiveActive.value = next
      if (moveFocus) {
        nextTick(() => {
          const section = isArchiveActive.value ? archiveRef.value : heroRef.value
          section?.focus({ preventScroll: true })
        })
      }
    }
    if (scrollPosition === 1 && focusArchive) {
      focusArchive = false
      nextTick(() => archiveRef.value?.focus({ preventScroll: true }))
    }
    if (scrollPosition === scrollTarget && (scrollPosition === 0 || scrollPosition === 1)) {
      emit('location', scrollPosition === 1 ? 'blog-content' : 'blog')
    }
  }

  function advanceTurn(now) {
    scrollFrame = 0
    const elapsed = previousScrollTime ? Math.min(40, now - previousScrollTime) : 16
    previousScrollTime = now
    if (scrollPosition < EXIT_END) {
      const target = Math.min(scrollTarget, EXIT_END)
      const remaining = target - scrollPosition
      const step = (elapsed * EXIT_END) / EXIT_DURATION
      scrollPosition = Math.abs(remaining) <= step ? target : scrollPosition + Math.sign(remaining) * step
    } else {
      const archiveStep = (elapsed * (1 - EXIT_END)) / ARCHIVE_DURATION
      if (scrollTarget === 1) {
        scrollPosition = Math.min(1, scrollPosition + archiveStep)
      } else {
        scrollPosition = scrollPosition > EXIT_END ? Math.max(EXIT_END, scrollPosition - archiveStep) : scrollTarget
      }
    }
    renderTurn()
    if (scrollPosition !== scrollTarget) {
      scrollFrame = requestAnimationFrame(advanceTurn)
    } else {
      resumeEntrance()
    }
  }

  function alignScroll() {
    if (!scroller) {
      return
    }
    scroller.scrollTo({ top: scrollTarget * (scroller.scrollHeight - scroller.clientHeight), behavior: 'instant' })
  }

  function turnTo(target, align = true) {
    if (target > 0 && scrollTarget === 0 && scrollPosition === 0) {
      stopEntrance()
      exitStartTime = timelineTime
    }
    scrollTarget = target
    if (align) {
      alignScroll()
    }
    if (props.reduced) {
      scrollPosition = target
      renderTurn()
    } else if (!scrollFrame && scrollPosition !== target) {
      previousScrollTime = 0
      scrollFrame = requestAnimationFrame(advanceTurn)
    }
  }

  function openArchive() {
    if (!scroller) {
      return
    }
    if (scrollPosition === 1) {
      turnTo(1)
      if (!archiveRef.value?.contains(document.activeElement)) {
        archiveRef.value?.focus({ preventScroll: true })
      }
      return
    }
    focusArchive = true
    turnTo(1)
  }

  function backToPoster() {
    focusArchive = false
    if (scroller) {
      turnTo(0)
    }
  }

  function handleOuterScroll() {
    if (!props.active || props.busy || !scroller) {
      return
    }
    const distance = scroller.scrollHeight - scroller.clientHeight
    if (scrollTarget === 1) {
      if (distance - scroller.scrollTop >= TURN_THRESHOLD) {
        backToPoster()
      }
      return
    }
    const progress = Math.max(0, scroller.scrollTop / (distance || 1))
    if (progress >= EXIT_END) {
      turnTo(1)
    } else {
      turnTo(progress, false)
    }
  }

  function prepareTracks() {
    for (const layer of BLOG_POSTER_LAYERS) {
      const element = heroRef.value?.querySelector(`[data-layer="${layer.name}"]`)
      addTrack(
        element,
        [
          {
            opacity: 0,
            transform: `translate3d(${layer.x}%, ${layer.y}%, 0) scale(${layer.scale}) rotate(${layer.rotate}deg)`
          },
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' }
        ],
        layer.start,
        layer.end
      )
    }
    addTrack(
      archiveLinkRef.value,
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ],
      1400,
      TIMELINE_LENGTH
    )
  }

  async function enter() {
    const id = ++requestId
    hasVisited.value = true
    await nextTick()
    if (id !== requestId || !props.active || !heroRef.value) {
      return
    }

    scroller = heroRef.value.closest('#blog')
    if (!scroller) {
      return
    }
    if (props.startInArchive) {
      scrollPosition = 1
      scrollTarget = 1
    }
    alignScroll()
    scroller.addEventListener('scroll', handleOuterScroll, { passive: true })
    viewportObserver = new ResizeObserver(alignScroll)
    viewportObserver.observe(scroller)

    if (!props.reduced && typeof heroRef.value.animate === 'function') {
      prepareTracks()
      setTimeline(0)
    }
    if (props.startInArchive) {
      renderTurn()
    }
    if (!isPosterReady.value) {
      let deadline
      const criticalImages = [backgroundRef.value, heroRef.value.querySelector('[data-layer="d"]')].filter(Boolean)
      await Promise.race([
        Promise.allSettled(criticalImages.map((image) => image.decode())),
        new Promise((resolve) => {
          deadline = setTimeout(resolve, 420)
        })
      ])
      clearTimeout(deadline)
      if (id !== requestId) {
        return
      }
      isPosterReady.value = true
    }
    resumeEntrance()
  }

  function leave() {
    requestId++
    clearTracks()
    cancelAnimationFrame(scrollFrame)
    scrollFrame = 0
    scroller?.removeEventListener('scroll', handleOuterScroll)
    scroller = null
    viewportObserver?.disconnect()
    viewportObserver = null
    isArchiveActive.value = false
    focusArchive = false
    scrollPosition = 0
    scrollTarget = 0
    timelineTime = TIMELINE_LENGTH
    exitStartTime = TIMELINE_LENGTH
    frameRef.value?.removeAttribute('style')
  }

  function handleReducedMotionChange(reduced) {
    if (!props.active || !scroller) {
      return
    }
    cancelAnimationFrame(scrollFrame)
    scrollFrame = 0
    if (reduced) {
      clearTracks()
    } else if (typeof heroRef.value?.animate === 'function') {
      prepareTracks()
    }
    exitStartTime = TIMELINE_LENGTH
    scrollPosition = scrollTarget
    renderTurn()
  }

  onBeforeUnmount(leave)

  return {
    isArchiveActive,
    hasVisited,
    isPosterReady,
    enter,
    leave,
    openArchive,
    backToPoster,
    handleReducedMotionChange
  }
}
