const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value))

/**
 * 根据 0~1 进度计算相邻两帧索引及混合透明度。
 * @param {number} progress 归一化进度
 * @param {number} [count=10] 帧总数
 * @param {boolean} [reducedMotion=false] 是否启用减少动效
 */
export function getFrame(progress, count = 10, reducedMotion = false) {
  const position = clamp(progress) * (count - 1)
  if (reducedMotion) {
    const index = Math.round(position)
    return { lower: index, upper: index, lowerOpacity: 1, upperOpacity: 0 }
  }
  const snapped = Math.abs(position - Math.round(position)) < 1e-8 ? Math.round(position) : position
  const lower = Math.min(Math.floor(snapped), count - 2)
  const mix = snapped - lower
  return { lower, upper: lower + 1, lowerOpacity: 1 - mix, upperOpacity: mix }
}

/**
 * 归一化鼠标滚轮输入并限幅，防止单次异常大步长跳过过多画面。
 * @param {{ deltaY: number, deltaMode: number }} event 滚轮事件
 * @param {number} viewportHeight 视口高度
 */
export function normalizeWheel(event, viewportHeight) {
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewportHeight : 1
  return clamp(event.deltaY * unit, -160, 160)
}

/**
 * 创建开场帧序列驱动器，通过 RAF 平滑逼近目标进度。
 */
export function createSequence({
  count = 10,
  distance = 1400,
  canRender,
  render,
  reducedMotion = false,
  requestFrame = (callback) => requestAnimationFrame(callback),
  cancelFrame = (handle) => cancelAnimationFrame(handle)
}) {
  let progress = 0
  let target = 0
  let direction = 0
  let active = true
  let frameId = 0
  let endFrameId = 0
  let endPresented = false
  let previousTime = 0
  const intervals = count - 1

  function wake() {
    if (active && !frameId) {
      frameId = requestFrame(tick)
    }
  }

  function clearEnd() {
    endPresented = false
    if (endFrameId) {
      cancelFrame(endFrameId)
    }
    endFrameId = 0
  }

  function tick(time) {
    frameId = 0
    if (!active) {
      return
    }
    const dt = previousTime ? Math.min(64, time - previousTime) : 16
    previousTime = time
    const difference = target - progress
    let next =
      reducedMotion || Math.abs(difference) < 0.00001
        ? target
        : progress + difference * (1 - Math.exp(-dt / 21))

    if (!reducedMotion && difference !== 0) {
      const boundary =
        difference > 0
          ? (Math.floor(progress * intervals + 1e-8) + 1) / intervals
          : (Math.ceil(progress * intervals - 1e-8) - 1) / intervals
      next = difference > 0 ? Math.min(next, boundary) : Math.max(next, boundary)
    }

    next = clamp(next)
    const frame = getFrame(next, count, reducedMotion)
    if (!canRender(frame)) {
      return
    }
    progress = next
    render(frame, progress)

    if (progress === 1 && !endPresented && !endFrameId) {
      endFrameId = requestFrame(() => {
        endFrameId = 0
        if (active && progress === 1 && target === 1) {
          endPresented = true
        }
      })
    }
    if (progress !== target) {
      wake()
    } else {
      previousTime = 0
    }
  }

  function destroy() {
    active = false
    if (frameId) {
      cancelFrame(frameId)
    }
    frameId = 0
    clearEnd()
  }

  return {
    get progress() {
      return progress
    },
    get targetProgress() {
      return target
    },
    get frameDistance() {
      return distance / intervals
    },
    input(delta) {
      if (!active || !Number.isFinite(delta) || delta === 0) {
        return 'native'
      }
      if (delta < 0 && progress === 0 && target === 0) {
        return 'native'
      }
      if (delta > 0 && endPresented) {
        destroy()
        return 'exit'
      }
      if (delta < 0) {
        clearEnd()
      }
      const nextDirection = Math.sign(delta)
      if (direction && direction !== nextDirection) {
        target = progress
      }
      direction = nextDirection
      target = clamp(target + delta / distance)
      if (target < 1e-12) {
        target = 0
      } else if (1 - target < 1e-12) {
        target = 1
      }
      wake()
      return 'consume'
    },
    setReducedMotion(value) {
      reducedMotion = value
      wake()
    },
    wake,
    destroy
  }
}
