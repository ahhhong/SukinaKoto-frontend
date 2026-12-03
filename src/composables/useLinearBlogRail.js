import { computed, ref, watch } from 'vue'

const RAIL_RADIUS = 5
const WHEEL_STEP_THRESHOLD = 42
const WHEEL_COOLDOWN_MS = 150
const WHEEL_IDLE_MS = 180
const ACTIVATE_GUARD_MS = 320
const TOUCH_SWIPE_THRESHOLD = 48
const LOAD_MORE_REMAINING = 4

function normalizeAxisDelta(rawDelta, deltaMode, pageUnit) {
  const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? pageUnit : 1
  return Math.max(-160, Math.min(160, rawDelta * unit))
}

function positiveMod(value, modulus) {
  return ((value % modulus) + modulus) % modulus
}

function isEditableTarget(target) {
  return Boolean(target?.closest?.('input, textarea, select, [contenteditable]'))
}

/**
 * 无缝循环线性博客轨道控制器：支持无限循环滚轮、点击居中/正中打开、触摸滑动与键盘切换。
 * @param {Object} options
 * @param {() => Object[]} options.getPostList 获取当前展示的文章列表（已含分类与搜索过滤）
 * @param {() => string | null} options.getFocusedPostId 获取期望居中的文章 ID
 * @param {() => boolean} options.isActive 当前线性轨道是否处于可交互态
 * @param {() => boolean} [options.isArchiveVisible] 归档视图整体是否激活（用于仅在海报拉出时做惯性保护）
 * @param {() => boolean} options.hasMore 是否还有更多文章待追加
 * @param {(id: string) => void} options.onOpenPost 点击正中间文章时触发阅读
 * @param {(id: string | null) => void} [options.onFocusChange] 当前居中文章变更回调
 * @param {() => void} [options.onReachEnd] 滚近末尾时触发按需加载更多
 */
export function useLinearBlogRail({
  getPostList,
  getFocusedPostId,
  isActive,
  isArchiveVisible = isActive,
  hasMore,
  onOpenPost,
  onFocusChange,
  onReachEnd
}) {
  const virtualIndex = ref(0)
  const trackKey = ref(0)
  const dragOffset = ref(0)
  const isDragging = ref(false)

  let wheelAccum = 0
  let lastWheelTime = 0
  let lastStepTime = 0
  let activateGuardUntil = 0
  let touchStartX = 0
  let touchStartY = 0
  let touchLockedAxis = null
  let suppressClickUntil = 0
  let lastListSignature = ''

  const canLoop = computed(() => getPostList().length >= 2)

  const activeIndex = computed(() => {
    const length = getPostList().length
    if (!length) {
      return 0
    }
    return positiveMod(virtualIndex.value, length)
  })

  /** 围绕当前虚拟索引生成视口窗口槽位，保证循环滚动时 DOM key 连续、零跳闪。 */
  const visibleSlots = computed(() => {
    const list = getPostList()
    const length = list.length
    if (!length) {
      return []
    }
    if (length === 1) {
      return [{ slot: 0, realIndex: 0, offset: 0, item: list[0] }]
    }
    const slots = []
    for (let offset = -RAIL_RADIUS; offset <= RAIL_RADIUS; offset++) {
      const slot = virtualIndex.value + offset
      const realIndex = positiveMod(slot, length)
      slots.push({ slot, realIndex, offset, item: list[realIndex] })
    }
    return slots
  })

  function maybeLoadMore(realIndex) {
    const length = getPostList().length
    if (length && hasMore() && realIndex >= length - LOAD_MORE_REMAINING) {
      onReachEnd?.()
    }
  }

  function goToVirtualIndex(nextVirtual, { notify = true } = {}) {
    const list = getPostList()
    if (!list.length) {
      virtualIndex.value = 0
      return
    }
    const target = list.length === 1 ? 0 : nextVirtual
    const changed = target !== virtualIndex.value
    virtualIndex.value = target
    lastStepTime = performance.now()
    const nextReal = positiveMod(target, list.length)
    maybeLoadMore(nextReal)
    if (changed && notify) {
      onFocusChange?.(list[nextReal]?.id ?? null)
    }
  }

  /** 按最短环形路径跳转到指定真实索引（用于点击底部圆点定位）。 */
  function goToRealIndex(targetRealIndex) {
    const list = getPostList()
    const length = list.length
    if (length <= 1) {
      return
    }
    const normalizedTarget = positiveMod(targetRealIndex, length)
    const currentReal = positiveMod(virtualIndex.value, length)
    let diff = normalizedTarget - currentReal
    if (diff > length / 2) {
      diff -= length
    } else if (diff < -length / 2) {
      diff += length
    }
    goToVirtualIndex(virtualIndex.value + diff)
  }

  function goPrev() {
    if (!canLoop.value) {
      return
    }
    goToVirtualIndex(virtualIndex.value - 1)
  }

  function goNext() {
    if (!canLoop.value) {
      return
    }
    goToVirtualIndex(virtualIndex.value + 1)
  }

  /**
   * 卡片点击规则：点击非居中卡片仅将其滚动到正中间，点击正中间卡片才进入文章阅读。
   * @param {{ slot: number, offset: number, item: Object }} entry 槽位信息
   */
  function handleSlotClick(entry) {
    if (performance.now() < suppressClickUntil) {
      return
    }
    if (entry.offset !== 0) {
      goToVirtualIndex(entry.slot)
      return
    }
    onOpenPost?.(entry.item.id)
  }

  function handleWheel(event) {
    if (!isActive() || event.ctrlKey || event.defaultPrevented || isEditableTarget(event.target)) {
      return
    }
    const list = getPostList()
    if (!list.length) {
      return
    }
    const isHorizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY)
    const rawDelta = isHorizontal ? event.deltaX : event.deltaY
    if (rawDelta === 0) {
      return
    }
    if (event.cancelable) {
      event.preventDefault()
    }
    if (!canLoop.value) {
      return
    }

    const pageUnit = isHorizontal ? window.innerWidth : window.innerHeight
    const delta = normalizeAxisDelta(rawDelta, event.deltaMode, pageUnit)
    const now = performance.now()

    if (now < activateGuardUntil) {
      wheelAccum = 0
      return
    }

    if (now - lastWheelTime > WHEEL_IDLE_MS || Math.sign(delta) !== Math.sign(wheelAccum)) {
      wheelAccum = 0
    }
    lastWheelTime = now

    if (now - lastStepTime < WHEEL_COOLDOWN_MS) {
      return
    }

    wheelAccum += delta
    if (Math.abs(wheelAccum) < WHEEL_STEP_THRESHOLD) {
      return
    }

    const step = Math.sign(wheelAccum)
    wheelAccum = 0
    goToVirtualIndex(virtualIndex.value + step)
  }

  function handleTouchStart(event) {
    if (!isActive() || event.touches.length !== 1 || !canLoop.value) {
      return
    }
    touchStartX = event.touches[0].clientX
    touchStartY = event.touches[0].clientY
    touchLockedAxis = null
    dragOffset.value = 0
    isDragging.value = false
  }

  function handleTouchMove(event) {
    if (!isActive() || event.touches.length !== 1 || !canLoop.value) {
      return
    }
    const dx = event.touches[0].clientX - touchStartX
    const dy = event.touches[0].clientY - touchStartY
    if (!touchLockedAxis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      touchLockedAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
    }
    if (touchLockedAxis !== 'x') {
      return
    }
    if (event.cancelable) {
      event.preventDefault()
    }
    isDragging.value = true
    dragOffset.value = dx
  }

  function handleTouchEnd() {
    if (!isDragging.value) {
      touchLockedAxis = null
      return
    }
    const moved = dragOffset.value
    dragOffset.value = 0
    isDragging.value = false
    touchLockedAxis = null
    if (Math.abs(moved) >= TOUCH_SWIPE_THRESHOLD) {
      suppressClickUntil = performance.now() + 260
      if (moved < 0) {
        goNext()
      } else {
        goPrev()
      }
    }
  }

  function handleKeydown(event) {
    if (
      !isActive() ||
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      isEditableTarget(event.target)
    ) {
      return
    }
    if (!canLoop.value) {
      return
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      goPrev()
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      goNext()
    }
  }

  function syncToListAndFocus() {
    const list = getPostList()
    const signature = list.map((item) => item.id).join('|')
    const listChanged = signature !== lastListSignature
    lastListSignature = signature

    if (!list.length) {
      virtualIndex.value = 0
      if (listChanged) {
        trackKey.value++
      }
      return
    }

    const targetId = getFocusedPostId()
    const foundIndex = targetId ? list.findIndex((item) => item.id === targetId) : -1
    if (listChanged) {
      virtualIndex.value = foundIndex >= 0 ? foundIndex : 0
      trackKey.value++
      return
    }
    if (foundIndex >= 0 && positiveMod(virtualIndex.value, list.length) !== foundIndex) {
      goToRealIndex(foundIndex)
    }
  }

  watch([getPostList, getFocusedPostId], syncToListAndFocus, { immediate: true })

  watch(isArchiveVisible, (active, prev) => {
    if (active && !prev) {
      // 人物退场拉出线性列表瞬间屏蔽海报阶段的惯性滚轮余波，保证首篇稳稳停在正中
      activateGuardUntil = performance.now() + ACTIVATE_GUARD_MS
      wheelAccum = 0
    }
  })

  return {
    activeIndex,
    canLoop,
    visibleSlots,
    trackKey,
    dragOffset,
    isDragging,
    goToRealIndex,
    goPrev,
    goNext,
    handleSlotClick,
    handleWheel,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleKeydown
  }
}
