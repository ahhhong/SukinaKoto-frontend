/**
 * 滚轮翻页手势判定器：用输入空闲间隔切分连续惯性滚动，确保单次手势只翻一页。
 * @param {{ threshold?: number, idleMs?: number }} [options]
 */
export function createWheelGesture({ threshold = 90, idleMs = 220 } = {}) {
  let total = 0
  let consumed = false
  let lastTime = -Infinity

  return {
    push(delta, time) {
      if (!Number.isFinite(delta) || delta === 0) {
        return 0
      }
      if (time - lastTime > idleMs) {
        total = 0
        consumed = false
      }
      lastTime = time
      if (consumed) {
        return 0
      }
      if (Math.sign(delta) !== Math.sign(total)) {
        total = 0
      }
      total += delta

      if (Math.abs(total) < threshold) {
        return 0
      }
      consumed = true
      return Math.sign(delta)
    },
    block(time) {
      lastTime = time
      consumed = true
    },
    reset() {
      lastTime = -Infinity
      consumed = false
      total = 0
    }
  }
}
