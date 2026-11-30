// 笔刷实心半径占印章半宽的比例，拟合整张卡片对角线时可确保羽化边缘以外也完全覆盖
const SOLID_RADIUS = 0.76
const STAMP_SIZE = 192
const FILL_DURATION_MS = 680
const UNFILL_DURATION_MS = 420
const RECEDE_DURATION_MS = 420
const TRAIL_FADE_MS = 950
const STAMP_GROW_MS = 180
const STAMP_GROW_FLOOR = 0.55
const MIN_BRUSH_RADIUS = 42
const MAX_BRUSH_RADIUS = 108
const BRUSH_SCALE_RATIO = 0.24
const TRAIL_STEP_RATIO = 0.42
const MIN_STEP_PX = 10
const JITTER_BASE = 0.92
const JITTER_SPAN = 0.16
const RECEDE_RADIUS_FLOOR = 0.55
const MAX_STAMPS = 72
const START_RAMP = 0.08
const SATELLITE_COUNT = 4
const SATELLITE_OFFSET = 0.42
const SATELLITE_SCALE = 0.62
const SATELLITE_SCALE_SPAN = 0.4
const SPREAD_TWIST = 0.5

let stampCanvas

/**
 * 懒生成带不规则有机边缘的水墨圆形离屏印章画布。
 * @returns {HTMLCanvasElement | null | undefined}
 */
export function getInkStamp() {
  if (stampCanvas || typeof document === 'undefined') {
    return stampCanvas
  }
  const canvas = document.createElement('canvas')
  canvas.width = STAMP_SIZE
  canvas.height = STAMP_SIZE
  const context = canvas.getContext('2d')
  if (!context) {
    return null
  }
  const pixels = context.createImageData(STAMP_SIZE, STAMP_SIZE)
  for (let y = 0; y < STAMP_SIZE; y++) {
    for (let x = 0; x < STAMP_SIZE; x++) {
      const dx = (2 * x + 1) / STAMP_SIZE - 1
      const dy = (2 * y + 1) / STAMP_SIZE - 1
      const angle = Math.atan2(dy, dx)
      const edge =
        0.89 +
        0.045 * Math.sin(5 * angle + 0.8) +
        0.027 * Math.sin(9 * angle - 1.3) +
        0.018 * Math.sin(17 * angle + 2.1)
      const alpha = Math.max(0, Math.min(1, (edge - Math.hypot(dx, dy)) / 0.04))
      pixels.data[(y * STAMP_SIZE + x) * 4 + 3] = Math.round(255 * alpha * alpha * (3 - 2 * alpha))
    }
  }
  context.putImageData(pixels, 0, 0)
  stampCanvas = canvas
  return stampCanvas
}

function smoothStep(value) {
  return value * value * (3 - 2 * value)
}

function easeOutCubic(value) {
  return 1 - Math.pow(1 - value, 3)
}

function computeBrushRadius(width, height) {
  const shortest = Math.min(width, height)
  if (!shortest) {
    return MIN_BRUSH_RADIUS
  }
  return Math.max(MIN_BRUSH_RADIUS, Math.min(MAX_BRUSH_RADIUS, shortest * BRUSH_SCALE_RATIO))
}

/**
 * 创建单张分类卡片的水墨笔迹与扩散场状态机。
 */
export function createInkField({ defaultOrigin = { x: 0.5, y: 0.45 }, random = Math.random } = {}) {
  let width = 0
  let height = 0
  let tracing = false
  let filling = false
  let progress = 0
  let origin = { ...defaultOrigin }
  let startRadius = 0
  let spreadAngle = 0
  let satellites = []
  let lastPointer = null
  let stamps = []

  function pushStamp(x, y, baseRadius) {
    const jitter = JITTER_BASE + random() * JITTER_SPAN
    stamps.push({ x, y, solidRadius: baseRadius * jitter, angle: random() * Math.PI * 2, life: 1, age: 0 })
    if (stamps.length > MAX_STAMPS) {
      stamps.shift()
    }
  }

  function traceTo(point) {
    if (!point || !width || !height) {
      return
    }
    if (filling) {
      lastPointer = point
      return
    }
    const baseRadius = computeBrushRadius(width, height)
    if (!lastPointer) {
      pushStamp(point.x, point.y, baseRadius)
      lastPointer = point
      return
    }
    const dx = point.x - lastPointer.x
    const dy = point.y - lastPointer.y
    const distance = Math.hypot(dx, dy)
    const step = Math.max(MIN_STEP_PX, baseRadius * TRAIL_STEP_RATIO)
    if (distance < step * 0.5) {
      return
    }
    const count = Math.max(1, Math.ceil(distance / step))
    for (let index = 1; index <= count; index++) {
      const ratio = index / count
      pushStamp(lastPointer.x + dx * ratio, lastPointer.y + dy * ratio, baseRadius)
    }
    lastPointer = point
  }

  function spreadSolidRadius() {
    if (progress <= 0 || !width || !height) {
      return 0
    }
    const centerX = origin.x * width
    const centerY = origin.y * height
    const reach = Math.hypot(Math.max(centerX, width - centerX), Math.max(centerY, height - centerY))
    const start = Math.min(startRadius, reach)
    const ramp = Math.min(1, progress / START_RAMP)
    return (start + (reach - start) * easeOutCubic(progress)) * ramp
  }

  function isHeld(stamp) {
    return (tracing || filling) && stamp === stamps[stamps.length - 1]
  }

  function pruneCoveredStamps() {
    if (!stamps.length) {
      return
    }
    if (filling && progress >= 1) {
      stamps = []
      return
    }
    const solid = spreadSolidRadius()
    if (solid <= 0) {
      return
    }
    const centerX = origin.x * width
    const centerY = origin.y * height
    stamps = stamps.filter((stamp) => Math.hypot(stamp.x - centerX, stamp.y - centerY) + stamp.solidRadius > solid)
  }

  function setTracing(nextTracing, point = null) {
    if (nextTracing === tracing) {
      if (tracing && point) {
        traceTo(point)
      }
      return
    }
    if (nextTracing) {
      tracing = true
      lastPointer = null
      traceTo(point)
      return
    }
    if (point) {
      traceTo(point)
    }
    tracing = false
    lastPointer = null
  }

  function setFilled(nextFilled, point = null) {
    if (nextFilled === filling) {
      return
    }
    filling = nextFilled
    if (!filling || progress > 0) {
      return
    }
    const target = point || lastPointer
    origin = target && width && height ? { x: target.x / width, y: target.y / height } : { ...defaultOrigin }
    startRadius = target ? computeBrushRadius(width, height) : 0
    spreadAngle = random() * Math.PI * 2
    satellites = Array.from({ length: SATELLITE_COUNT }, (_, index) => ({
      angle: spreadAngle + (index / SATELLITE_COUNT) * Math.PI * 2 + random() * 0.8,
      scale: 1 - SATELLITE_SCALE_SPAN / 2 + random() * SATELLITE_SCALE_SPAN,
      stampAngle: random() * Math.PI * 2
    }))
  }

  function step(elapsedMs) {
    const dt = Math.max(0, elapsedMs)
    progress = filling
      ? Math.min(1, progress + dt / FILL_DURATION_MS)
      : Math.max(0, progress - dt / UNFILL_DURATION_MS)

    if (stamps.length) {
      const fadeMs = tracing ? TRAIL_FADE_MS : RECEDE_DURATION_MS
      for (const stamp of stamps) {
        stamp.age += dt
        if (!isHeld(stamp)) {
          stamp.life = Math.max(0, stamp.life - dt / fadeMs)
        }
      }
      stamps = stamps.filter((stamp) => stamp.life > 0)
    }
    pruneCoveredStamps()
  }

  function finishInstant(targetFilled = filling) {
    filling = targetFilled
    progress = targetFilled ? 1 : 0
    stamps = []
    lastPointer = null
  }

  function reset() {
    tracing = false
    finishInstant(false)
  }

  function getRenderList() {
    const list = []
    const solid = spreadSolidRadius()
    if (solid > 0.5) {
      const centerX = origin.x * width
      const centerY = origin.y * height
      const twist = spreadAngle + progress * SPREAD_TWIST
      for (const satellite of satellites) {
        const offset = solid * SATELLITE_OFFSET
        list.push({
          x: centerX + Math.cos(satellite.angle) * offset,
          y: centerY + Math.sin(satellite.angle) * offset,
          outerRadius: (solid * SATELLITE_SCALE * satellite.scale) / SOLID_RADIUS,
          angle: satellite.stampAngle + twist,
          alpha: 1
        })
      }
      list.push({ x: centerX, y: centerY, outerRadius: solid / SOLID_RADIUS, angle: twist, alpha: 1 })
    }
    for (const stamp of stamps) {
      const grow = STAMP_GROW_FLOOR + (1 - STAMP_GROW_FLOOR) * easeOutCubic(Math.min(1, stamp.age / STAMP_GROW_MS))
      const scale = (RECEDE_RADIUS_FLOOR + (1 - RECEDE_RADIUS_FLOOR) * stamp.life) * grow
      list.push({
        x: stamp.x,
        y: stamp.y,
        outerRadius: (stamp.solidRadius * scale) / SOLID_RADIUS,
        angle: stamp.angle,
        alpha: smoothStep(stamp.life)
      })
    }
    return list
  }

  return {
    resize(nextWidth, nextHeight) {
      width = nextWidth
      height = nextHeight
    },
    setTracing,
    setFilled,
    movePointer: traceTo,
    step,
    finishInstant,
    reset,
    getRenderList,
    get origin() {
      return { x: origin.x * width, y: origin.y * height }
    },
    get state() {
      if (filling && progress >= 1) {
        return 'full'
      }
      if (progress <= 0 && !stamps.length) {
        return 'empty'
      }
      return 'spreading'
    },
    get animating() {
      if (filling ? progress < 1 : progress > 0) {
        return true
      }
      return stamps.some((stamp) => stamp.age < STAMP_GROW_MS || !isHeld(stamp))
    }
  }
}
