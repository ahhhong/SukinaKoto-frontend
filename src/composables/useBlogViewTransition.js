import { nextTick, onBeforeUnmount, ref } from 'vue'

const MAX_ANIMATED_GRID_CARDS = 18
const GATHER_TO_CENTER_DURATION = 290
const DEAL_TO_GRID_DURATION = 390
const DEAL_TO_GRID_STAGGER = 34
const DEAL_TO_GRID_MAX_DELAY = 340
const GATHER_TO_RIGHT_DURATION = 300
const GATHER_TO_RIGHT_STAGGER = 14
const GATHER_TO_RIGHT_MAX_DELAY = 110
const LAUNCH_TO_RAIL_DURATION = 400
const LAUNCH_TO_RAIL_STAGGER = 42

const EASE_GATHER = 'cubic-bezier(0.38, 0, 0.2, 1)'
const EASE_DEAL = 'cubic-bezier(0.22, 1, 0.36, 1)'
const EASE_LAUNCH = 'cubic-bezier(0.16, 0.94, 0.26, 1)'

function parseElementVisual(el) {
  const style = getComputedStyle(el)
  const raw = style.transform
  let tx = 0
  let ty = 0
  let scale = 1
  if (raw && raw !== 'none') {
    const matrix = new DOMMatrixReadOnly(raw)
    tx = matrix.m41
    ty = matrix.m42
    scale = Math.hypot(matrix.a, matrix.b) || 1
  }
  const opacity = Number.parseFloat(style.opacity)
  return {
    tx,
    ty,
    scale,
    opacity: Number.isFinite(opacity) ? opacity : 1
  }
}

function collectVisibleCards(container, selector, maxCount = Infinity) {
  if (!container) {
    return []
  }
  const vh = window.innerHeight
  const vw = window.innerWidth
  const items = []
  for (const el of container.querySelectorAll(selector)) {
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) {
      continue
    }
    const inView = rect.bottom > -40 && rect.top < vh + 60 && rect.right > -40 && rect.left < vw + 40
    if (!inView) {
      continue
    }
    items.push({
      el,
      rect,
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2
    })
    if (items.length >= maxCount) {
      break
    }
  }
  return items
}

function computeDeckTilt(index, total, spread = 12) {
  if (total <= 1) {
    return 0
  }
  const ratio = index / (total - 1) - 0.5
  return Number((ratio * spread).toFixed(2))
}

function waitAnimations(animations) {
  if (!animations.length) {
    return Promise.resolve()
  }
  return Promise.allSettled(animations.map((anim) => anim.finished))
}

/**
 * 博客「线性 ↔ 平铺」两段式扑克牌切换动效编排器（收牌叠起 -> 发牌平铺；右侧聚拢 -> 右侧发射入轨）。
 * @param {Object} options
 * @param {import('vue').Ref<string>} options.viewMode 当前视图模式 ref（rail / grid）
 * @param {import('vue').Ref<HTMLElement | null>} options.scrollerRef 滚动容器 ref
 * @param {() => HTMLElement | null} options.getStageElement 获取列表舞台 DOM 元素
 * @param {() => boolean} options.isReduced 是否处于减少动效偏好
 */
export function useBlogViewTransition({ viewMode, scrollerRef, getStageElement, isReduced }) {
  const isViewTransitioning = ref(false)
  const transitionPhase = ref('idle')

  let transitionToken = 0
  let activeAnimations = []
  let styledElements = []

  function cleanupVisuals() {
    for (const anim of activeAnimations) {
      anim.cancel()
    }
    activeAnimations = []
    for (const { el, zIndex } of styledElements) {
      el.style.zIndex = zIndex
    }
    styledElements = []
  }

  function setTempZIndex(el, value) {
    styledElements.push({ el, zIndex: el.style.zIndex })
    el.style.zIndex = String(value)
  }

  function shouldSkipMotion() {
    if (isReduced()) {
      return true
    }
    if (typeof Element === 'undefined' || typeof Element.prototype.animate !== 'function') {
      return true
    }
    return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  }

  function runAnimation(el, keyframes, options) {
    const anim = el.animate(keyframes, options)
    activeAnimations.push(anim)
    return anim
  }

  function cancelTransition() {
    transitionToken++
    cleanupVisuals()
    isViewTransitioning.value = false
    transitionPhase.value = 'idle'
  }

  async function animateRailToGrid(token) {
    const stage = getStageElement()
    const railCards = collectVisibleCards(stage, '.blog-rail__item:not(.blog-rail__item--skeleton)')
    if (!railCards.length) {
      viewMode.value = 'grid'
      return
    }

    const viewport = stage.querySelector('.blog-rail__viewport') || stage
    const vpRect = viewport.getBoundingClientRect()
    const deckX = vpRect.left + vpRect.width / 2
    const deckY = Math.min(window.innerHeight * 0.56, Math.max(window.innerHeight * 0.42, vpRect.top + vpRect.height / 2))

    // 阶段一：线性轨道可见卡片向中心收拢，带递进倾角叠成一摞扑克牌
    transitionPhase.value = 'gather-center'
    const sortedRail = [...railCards].sort((a, b) => Math.abs(b.cx - deckX) - Math.abs(a.cx - deckX))
    const gatherAnims = sortedRail.map((card, idx) => {
      const { tx, ty, scale, opacity } = parseElementVisual(card.el)
      const dx = deckX - card.cx
      const dy = deckY - card.cy - idx * 1.5
      const tilt = computeDeckTilt(idx, sortedRail.length, 13)
      setTempZIndex(card.el, 10 + idx)
      return runAnimation(
        card.el,
        [
          { transform: `translate3d(${tx}px, ${ty}px, 0) scale(${scale}) rotate(0deg)`, opacity },
          { transform: `translate3d(${tx + dx}px, ${ty + dy}px, 0) scale(0.84) rotate(${tilt}deg)`, opacity: 0.96 }
        ],
        {
          duration: GATHER_TO_CENTER_DURATION,
          delay: Math.min(idx * 18, 90),
          easing: EASE_GATHER,
          fill: 'forwards'
        }
      )
    })

    await waitAnimations(gatherAnims)
    if (token !== transitionToken) {
      return
    }

    cleanupVisuals()
    viewMode.value = 'grid'
    if (scrollerRef.value) {
      scrollerRef.value.scrollTop = 0
    }
    await nextTick()
    if (token !== transitionToken) {
      return
    }

    // 阶段二：平铺网格视口内可见卡片从中心牌堆按错峰延迟发牌飞出并摆正落位
    transitionPhase.value = 'deal-grid'
    const gridCards = collectVisibleCards(getStageElement(), '.blog-grid__card', MAX_ANIMATED_GRID_CARDS)
    const dealAnims = gridCards.map((card, idx) => {
      const fromX = deckX - card.cx
      const fromY = deckY - card.cy - (gridCards.length - idx) * 1.2
      const fromTilt = ((idx % 5) - 2) * 3.4
      setTempZIndex(card.el, gridCards.length + 10 - idx)
      return runAnimation(
        card.el,
        [
          {
            transform: `translate3d(${fromX}px, ${fromY}px, 0) scale(0.78) rotate(${fromTilt}deg)`,
            opacity: 0.9
          },
          {
            transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
            opacity: 1
          }
        ],
        {
          duration: DEAL_TO_GRID_DURATION,
          delay: Math.min(idx * DEAL_TO_GRID_STAGGER, DEAL_TO_GRID_MAX_DELAY),
          easing: EASE_DEAL,
          fill: 'both'
        }
      )
    })

    await waitAnimations(dealAnims)
  }

  async function animateGridToRail(token) {
    const stage = getStageElement()
    const gridCards = collectVisibleCards(stage, '.blog-grid__card', MAX_ANIMATED_GRID_CARDS)
    if (!gridCards.length) {
      viewMode.value = 'rail'
      return
    }

    const stageRect = stage.getBoundingClientRect()
    const launchX = Math.min(window.innerWidth - 72, Math.max(window.innerWidth * 0.84, stageRect.right - 36))
    const launchY = Math.min(window.innerHeight * 0.56, Math.max(window.innerHeight * 0.44, window.innerHeight * 0.5))

    // 阶段一：平铺视口内可见卡片向右侧发射锚点收拢堆叠成一摞扑克牌
    transitionPhase.value = 'gather-right'
    const sortedGrid = [...gridCards].sort((a, b) => b.cx - a.cx)
    const gatherAnims = sortedGrid.map((card, idx) => {
      const dx = launchX - card.cx + idx * 1.2
      const dy = launchY - card.cy - idx * 1.4
      const tilt = computeDeckTilt(idx, sortedGrid.length, 14) - 4
      setTempZIndex(card.el, 10 + idx)
      return runAnimation(
        card.el,
        [
          { transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)', opacity: 1 },
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.76) rotate(${tilt}deg)`, opacity: 0.94 }
        ],
        {
          duration: GATHER_TO_RIGHT_DURATION,
          delay: Math.min(idx * GATHER_TO_RIGHT_STAGGER, GATHER_TO_RIGHT_MAX_DELAY),
          easing: EASE_GATHER,
          fill: 'forwards'
        }
      )
    })

    await waitAnimations(gatherAnims)
    if (token !== transitionToken) {
      return
    }

    cleanupVisuals()
    viewMode.value = 'rail'
    if (scrollerRef.value) {
      scrollerRef.value.scrollTop = 0
    }
    await nextTick()
    if (token !== transitionToken) {
      return
    }

    // 阶段二：从右侧牌堆依次快速“发射”滑出并落位到各自循环轨道槽位
    transitionPhase.value = 'launch-rail'
    const railCards = collectVisibleCards(getStageElement(), '.blog-rail__item:not(.blog-rail__item--skeleton)')
    const orderedRail = [...railCards].sort((a, b) => a.cx - b.cx)
    const centerX = window.innerWidth / 2
    const launchAnims = orderedRail.map((card, idx) => {
      const { tx, ty, scale, opacity } = parseElementVisual(card.el)
      const fromDx = launchX - card.cx + 36
      const fromDy = launchY - card.cy - idx * 1.2
      const launchTilt = -7 + (idx % 4) * 2.2
      const distRank = Math.round(Math.abs(card.cx - centerX) / 100)
      setTempZIndex(card.el, Math.max(4, 20 - distRank))
      return runAnimation(
        card.el,
        [
          {
            transform: `translate3d(${tx + fromDx}px, ${ty + fromDy}px, 0) scale(0.76) rotate(${launchTilt}deg)`,
            opacity: 0.15
          },
          {
            offset: 0.18,
            opacity: Math.max(0.85, opacity)
          },
          {
            transform: `translate3d(${tx}px, ${ty}px, 0) scale(${scale}) rotate(0deg)`,
            opacity
          }
        ],
        {
          duration: LAUNCH_TO_RAIL_DURATION,
          delay: idx * LAUNCH_TO_RAIL_STAGGER,
          easing: EASE_LAUNCH,
          fill: 'both'
        }
      )
    })

    await waitAnimations(launchAnims)
  }

  /**
   * 触发「线性 ↔ 平铺」视图切换（自动编排两段式动效并锁定期间交互）。
   * @param {'rail' | 'grid'} nextMode 目标视图模式
   */
  async function switchViewMode(nextMode) {
    if (nextMode === viewMode.value || isViewTransitioning.value) {
      return
    }
    if (shouldSkipMotion()) {
      viewMode.value = nextMode
      if (scrollerRef.value) {
        scrollerRef.value.scrollTop = 0
      }
      return
    }

    const token = ++transitionToken
    isViewTransitioning.value = true
    try {
      if (nextMode === 'grid') {
        await animateRailToGrid(token)
      } else {
        await animateGridToRail(token)
      }
    } finally {
      if (token === transitionToken) {
        cleanupVisuals()
        isViewTransitioning.value = false
        transitionPhase.value = 'idle'
      }
    }
  }

  onBeforeUnmount(cancelTransition)

  return {
    isViewTransitioning,
    transitionPhase,
    switchViewMode,
    cancelTransition
  }
}
