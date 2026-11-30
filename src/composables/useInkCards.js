import { ref } from 'vue'

/**
 * 分类页五张水墨卡片的指针追踪、键盘聚焦填充与点击扩散管理。
 * @param {{ cards: ReadonlyArray<{ id: string }>, isArchiveActive: () => boolean, isBusy: () => boolean, onNavigate: (id: string) => Promise<void> }} options
 */
export function useInkCards({ cards, isArchiveActive, isBusy, onNavigate }) {
  const enteringCard = ref(null)
  const inkComponents = new Map()
  const pointerCards = new Set()
  const keyboardCards = new Set()
  let disposed = false

  function syncInk(id, event) {
    const ink = inkComponents.get(id)
    if (!ink) {
      return
    }
    ink.setTracing(pointerCards.has(id), event)
    ink.setFilled(keyboardCards.has(id))
  }

  function setInkRef(id, instance) {
    if (instance) {
      inkComponents.set(id, instance)
      syncInk(id)
    } else {
      inkComponents.delete(id)
    }
  }

  function resetInks() {
    for (const ink of inkComponents.values()) {
      ink.reset()
    }
  }

  function clearInteractionState() {
    pointerCards.clear()
    keyboardCards.clear()
    for (const card of cards) {
      syncInk(card.id)
    }
  }

  function handleCardPointerEnter(id, event) {
    if (event.pointerType === 'touch') {
      return
    }
    pointerCards.add(id)
    syncInk(id, event)
  }

  function handleCardPointerMove(id, event) {
    if (event.pointerType === 'touch') {
      return
    }
    if (!pointerCards.has(id)) {
      pointerCards.add(id)
      syncInk(id, event)
      return
    }
    inkComponents.get(id)?.movePointer(event)
  }

  function handleCardPointerLeave(id, event) {
    if (event.pointerType === 'touch') {
      return
    }
    pointerCards.delete(id)
    syncInk(id, event)
  }

  function handleCardFocus(id, event) {
    if (event.currentTarget.matches(':focus-visible')) {
      keyboardCards.add(id)
    } else {
      keyboardCards.delete(id)
    }
    syncInk(id)
  }

  function handleCardBlur(id) {
    keyboardCards.delete(id)
    syncInk(id)
  }

  async function handleCardClick(id, event) {
    if (enteringCard.value || isBusy() || !isArchiveActive()) {
      return
    }
    enteringCard.value = id
    try {
      await inkComponents.get(id)?.burst(event)
      if (!disposed) {
        await onNavigate(id)
      }
    } finally {
      enteringCard.value = null
      if (!disposed && isArchiveActive()) {
        inkComponents.get(id)?.reset()
      }
    }
  }

  function dispose() {
    disposed = true
  }

  return {
    enteringCard,
    setInkRef,
    resetInks,
    clearInteractionState,
    handleCardPointerEnter,
    handleCardPointerMove,
    handleCardPointerLeave,
    handleCardFocus,
    handleCardBlur,
    handleCardClick,
    dispose
  }
}
