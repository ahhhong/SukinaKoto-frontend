/**
 * 前台全屏整页平滑切换引擎，支持淡出交叉与白光曝光揭示两种转场。
 */
export function createSlidePager({
  sections,
  visuals,
  mask,
  beforeEnter,
  onIndex,
  onBusy,
  initialIndex = 0,
  focusTarget = (index) => sections[index],
  reducedMotion = false
}) {
  let index = initialIndex
  let busy = false
  let disposed = false
  let alignPending = false
  let outgoingSection = null
  let outgoingOffset = 0
  const animations = new Set()
  const frames = new Map()

  function paint() {
    return new Promise((resolve) => {
      const id = requestAnimationFrame(() => {
        frames.delete(id)
        resolve()
      })
      frames.set(id, resolve)
    })
  }

  async function animate(element, keyframes, duration) {
    const last = keyframes[keyframes.length - 1]
    if (reducedMotion) {
      Object.assign(element.style, last)
      return
    }
    const animation = element.animate(keyframes, {
      duration,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards'
    })
    animations.add(animation)
    try {
      await animation.finished
      if (!disposed) {
        Object.assign(element.style, last)
      }
    } catch (error) {
      if (!disposed) {
        throw error
      }
    } finally {
      animations.delete(animation)
      animation.cancel()
    }
  }

  function scrollToSection(target) {
    const top = sections[target].getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top, left: 0, behavior: 'instant' })
  }

  function switchTo(target) {
    scrollToSection(target)
    index = target
    onIndex(index)
  }

  function pinOutgoing() {
    outgoingOffset -= outgoingSection.getBoundingClientRect().top
    outgoingSection.style.transform = `translate3d(0, ${outgoingOffset}px, 0)`
  }

  function clearOutgoing() {
    if (!outgoingSection) {
      return
    }
    outgoingSection.style.opacity = ''
    outgoingSection.style.transform = ''
    outgoingSection.style.zIndex = ''
    outgoingSection = null
    outgoingOffset = 0
  }

  function align() {
    if (disposed) {
      return
    }
    if (busy) {
      alignPending = true
      if (outgoingSection) {
        scrollToSection(index)
        pinOutgoing()
      }
      return
    }
    alignPending = false
    scrollToSection(index)
  }

  async function crossfade(target, directional) {
    const source = sections[index]
    const destination = visuals[target]
    const direction = Math.sign(target - index)
    await beforeEnter(target)
    if (disposed) {
      return false
    }
    if (reducedMotion) {
      switchTo(target)
      return true
    }

    const offset = directional ? direction * 10 : 0
    const startTransform = offset ? `translate3d(0, ${offset}px, 0)` : 'none'
    destination.style.transform = startTransform
    switchTo(target)

    outgoingSection = source
    outgoingSection.style.zIndex = '10'
    pinOutgoing()
    await paint()
    if (disposed) {
      return false
    }
    await Promise.all([
      animate(source, [{ opacity: 1 }, { opacity: 0 }], 280),
      offset && animate(destination, [{ transform: startTransform }, { transform: 'none' }], 280)
    ])
    return !disposed
  }

  async function revealFromWhite(target) {
    const source = visuals[index]
    const destination = visuals[target]
    const direction = Math.sign(target - index)
    mask.style.backgroundColor = '#fff'
    await Promise.all([
      animate(source, [{ opacity: 1 }, { opacity: 0 }], 200),
      animate(mask, [{ opacity: 0 }, { opacity: 1 }], 260)
    ])
    if (disposed) {
      return false
    }

    await beforeEnter(target)
    if (disposed) {
      return false
    }
    const offset = reducedMotion ? 0 : direction * 32
    const startTransform = offset ? `translate3d(0, ${offset}px, 0)` : 'none'
    destination.style.opacity = '0'
    destination.style.transform = startTransform
    await paint()
    if (disposed) {
      return false
    }

    switchTo(target)
    await paint()
    if (disposed) {
      return false
    }
    await Promise.all([
      animate(
        destination,
        [
          { opacity: 0, transform: startTransform },
          { opacity: 1, transform: 'none' }
        ],
        440
      ),
      animate(mask, [{ opacity: 1 }, { opacity: 0 }], 380)
    ])
    if (disposed) {
      return false
    }
    source.style.opacity = '1'
    source.style.transform = 'none'
    return true
  }

  async function goTo(target, { directional = false, whiteMask = false } = {}) {
    if (disposed || busy || target === index || target < 0 || target >= sections.length) {
      return false
    }
    busy = true
    onBusy(true)
    mask.style.pointerEvents = 'auto'

    try {
      return whiteMask ? await revealFromWhite(target) : await crossfade(target, directional)
    } finally {
      if (!disposed) {
        busy = false
        if (alignPending) {
          align()
        }
        clearOutgoing()
        onBusy(false)
        mask.style.opacity = '0'
        mask.style.backgroundColor = ''
        mask.style.pointerEvents = 'none'
        await Promise.resolve()
        if (!disposed) {
          focusTarget(index)?.focus({ preventScroll: true })
        }
      }
    }
  }

  return {
    get index() {
      return index
    },
    get busy() {
      return busy
    },
    goTo,
    align,
    setReducedMotion(value) {
      reducedMotion = value
      if (value) {
        for (const animation of animations) {
          animation.finish()
        }
      }
    },
    destroy() {
      disposed = true
      for (const animation of animations) {
        animation.cancel()
      }
      animations.clear()
      for (const [id, resolve] of frames) {
        cancelAnimationFrame(id)
        resolve()
      }
      frames.clear()
      clearOutgoing()
      mask.style.opacity = '0'
      mask.style.backgroundColor = ''
      mask.style.pointerEvents = 'none'
    }
  }
}
