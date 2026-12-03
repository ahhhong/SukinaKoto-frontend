import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const GRAVITY = 1950
const BOUNCE_FLOOR = 0.54
const BOUNCE_WALL = 0.62
const AIR_DRAG = 0.996
const GROUND_FRICTION = 0.86
const MAX_THROW_SPEED = 1650
const REST_SPEED = 20
const CLICK_DRAG_TOLERANCE = 6
const EDGE_MARGIN = 14
const TOP_MARGIN = 64
const FLOOR_MARGIN = 22

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/**
 * 受重力、边界碰撞反弹与鼠标/触控拖拽抛掷驱动的 2D 桌宠物理引擎。
 * 静止贴地后自动暂停 RAF 循环以节省性能，唤醒条件为拖拽、点击跳跃或窗口尺寸变化。
 *
 * @param {Object} options
 * @param {() => number} options.getSize 获取当前桌宠宽高（像素）
 * @param {() => void} [options.onPoke] 轻戳（未拖拽）时触发
 * @param {() => void} [options.onThrow] 拖拽抛掷脱手时触发
 * @param {() => void} [options.onLanding] 首次或大力落地时触发
 */
export function useGravityPet({ getSize, onPoke, onThrow, onLanding }) {
  const x = ref(0)
  const y = ref(0)
  const scaleX = ref(1)
  const scaleY = ref(1)
  const rotation = ref(0)
  const isDragging = ref(false)
  const isGrounded = ref(false)
  const isReady = ref(false)

  let vx = 0
  let vy = 0
  let frameId = 0
  let lastTime = 0
  let grabOffsetX = 0
  let grabOffsetY = 0
  let downClientX = 0
  let downClientY = 0
  let maxMoveDist = 0
  let activePointerId = null
  let dragSamples = []
  let motionPreference = null

  function getBounds() {
    const size = getSize()
    const minX = EDGE_MARGIN
    const maxX = Math.max(minX, window.innerWidth - size - EDGE_MARGIN)
    const minY = TOP_MARGIN
    const maxY = Math.max(minY, window.innerHeight - size - FLOOR_MARGIN)
    return { minX, maxX, minY, maxY, size }
  }

  function isReducedMotion() {
    return Boolean(motionPreference?.matches)
  }

  function applySquash(sx, sy) {
    scaleX.value = sx
    scaleY.value = sy
  }

  function wakePhysics() {
    if (frameId || isDragging.value) {
      return
    }
    lastTime = performance.now()
    frameId = requestAnimationFrame(stepPhysics)
  }

  function stopPhysics() {
    if (frameId) {
      cancelAnimationFrame(frameId)
      frameId = 0
    }
  }

  function resolveCollisions(bounds) {
    if (x.value < bounds.minX) {
      x.value = bounds.minX
      if (Math.abs(vx) > 90) {
        const impact = Math.min(0.22, Math.abs(vx) / 2400)
        applySquash(1 - impact * 0.75, 1 + impact * 0.65)
      }
      vx = -vx * BOUNCE_WALL
    } else if (x.value > bounds.maxX) {
      x.value = bounds.maxX
      if (Math.abs(vx) > 90) {
        const impact = Math.min(0.22, Math.abs(vx) / 2400)
        applySquash(1 - impact * 0.75, 1 + impact * 0.65)
      }
      vx = -vx * BOUNCE_WALL
    }

    if (y.value < bounds.minY) {
      y.value = bounds.minY
      vy = -vy * BOUNCE_FLOOR
    }

    if (y.value >= bounds.maxY) {
      y.value = bounds.maxY
      if (vy > 140) {
        const impact = Math.min(0.26, vy / 2100)
        applySquash(1 + impact, 1 - impact * 0.85)
        if (vy > 480) {
          onLanding?.()
        }
        vy = -vy * BOUNCE_FLOOR
        vx *= 0.84
        isGrounded.value = false
      } else {
        vy = 0
        isGrounded.value = true
      }
    } else {
      isGrounded.value = false
    }
  }

  function stepPhysics(now) {
    frameId = 0
    if (isDragging.value) {
      return
    }
    const dt = Math.min(0.036, Math.max(0.001, (now - lastTime) / 1000))
    lastTime = now
    const bounds = getBounds()

    vy += GRAVITY * dt
    const dragStep = Math.pow(AIR_DRAG, dt * 60)
    vx *= dragStep
    x.value += vx * dt
    y.value += vy * dt

    resolveCollisions(bounds)

    if (isGrounded.value) {
      vx *= Math.pow(GROUND_FRICTION, dt * 60)
      if (Math.abs(vx) < REST_SPEED) {
        vx = 0
      }
    }

    const spring = Math.min(1, dt * 15)
    scaleX.value += (1 - scaleX.value) * spring
    scaleY.value += (1 - scaleY.value) * spring
    const targetRot = isGrounded.value ? 0 : clamp(vx * 0.016, -20, 20)
    rotation.value += (targetRot - rotation.value) * Math.min(1, dt * 12)

    const settled =
      isGrounded.value &&
      Math.abs(vx) < 1 &&
      Math.abs(vy) < 1 &&
      Math.abs(scaleX.value - 1) < 0.004 &&
      Math.abs(scaleY.value - 1) < 0.004 &&
      Math.abs(rotation.value) < 0.25

    if (settled) {
      scaleX.value = 1
      scaleY.value = 1
      rotation.value = 0
      return
    }
    frameId = requestAnimationFrame(stepPhysics)
  }

  /** 给桌宠一个向上的欢快跳跃冲量 */
  function jump(boostY = -640, boostX = (Math.random() - 0.5) * 260) {
    if (isReducedMotion()) {
      return
    }
    vy = boostY
    vx = boostX
    isGrounded.value = false
    applySquash(0.84, 1.18)
    wakePhysics()
  }

  function handlePointerDown(event) {
    if (event.button != null && event.button !== 0) {
      return
    }
    event.preventDefault()
    stopPhysics()
    activePointerId = event.pointerId
    event.currentTarget?.setPointerCapture?.(event.pointerId)
    isDragging.value = true
    isGrounded.value = false
    vx = 0
    vy = 0
    downClientX = event.clientX
    downClientY = event.clientY
    maxMoveDist = 0
    grabOffsetX = event.clientX - x.value
    grabOffsetY = event.clientY - y.value
    dragSamples = [{ x: event.clientX, y: event.clientY, t: performance.now() }]
    applySquash(0.92, 1.1)
  }

  function handlePointerMove(event) {
    if (!isDragging.value || event.pointerId !== activePointerId) {
      return
    }
    const bounds = getBounds()
    const nextX = clamp(event.clientX - grabOffsetX, bounds.minX, bounds.maxX)
    const nextY = clamp(event.clientY - grabOffsetY, bounds.minY, bounds.maxY)
    const dx = nextX - x.value
    x.value = nextX
    y.value = nextY

    const dist = Math.hypot(event.clientX - downClientX, event.clientY - downClientY)
    if (dist > maxMoveDist) {
      maxMoveDist = dist
    }

    const now = performance.now()
    dragSamples.push({ x: event.clientX, y: event.clientY, t: now })
    while (dragSamples.length > 2 && now - dragSamples[0].t > 90) {
      dragSamples.shift()
    }
    rotation.value = clamp(dx * 0.9, -24, 24)
  }

  function handlePointerUp(event) {
    if (!isDragging.value || event.pointerId !== activePointerId) {
      return
    }
    event.currentTarget?.releasePointerCapture?.(event.pointerId)
    isDragging.value = false
    activePointerId = null

    if (maxMoveDist < CLICK_DRAG_TOLERANCE) {
      rotation.value = 0
      jump()
      onPoke?.()
      return
    }

    if (isReducedMotion()) {
      const bounds = getBounds()
      y.value = bounds.maxY
      rotation.value = 0
      scaleX.value = 1
      scaleY.value = 1
      isGrounded.value = true
      return
    }

    const first = dragSamples[0]
    const last = dragSamples[dragSamples.length - 1]
    const dt = last && first ? (last.t - first.t) / 1000 : 0
    if (dt > 0.008) {
      vx = clamp((last.x - first.x) / dt, -MAX_THROW_SPEED, MAX_THROW_SPEED)
      vy = clamp((last.y - first.y) / dt, -MAX_THROW_SPEED, MAX_THROW_SPEED)
    } else {
      vx = 0
      vy = 0
    }
    if (Math.hypot(vx, vy) > 360) {
      onThrow?.()
    }
    wakePhysics()
  }

  function handleResize() {
    const bounds = getBounds()
    x.value = clamp(x.value, bounds.minX, bounds.maxX)
    if (isReducedMotion()) {
      y.value = bounds.maxY
      isGrounded.value = true
      return
    }
    if (y.value > bounds.maxY) {
      y.value = bounds.maxY
      isGrounded.value = true
    } else if (y.value < bounds.maxY - 2) {
      isGrounded.value = false
      wakePhysics()
    }
  }

  const floorY = computed(() => {
    if (typeof window === 'undefined') {
      return 0
    }
    return Math.max(TOP_MARGIN, window.innerHeight - getSize() - FLOOR_MARGIN)
  })

  const shadowStyle = computed(() => {
    const altitude = Math.max(0, floorY.value - y.value)
    const ratio = clamp(1 - altitude / 420, 0.2, 1)
    return {
      transform: `translate3d(${x.value}px, ${floorY.value + getSize() - 6}px, 0) scaleX(${(0.55 + ratio * 0.45).toFixed(3)})`,
      opacity: (0.12 + ratio * 0.34).toFixed(3)
    }
  })

  const petStyle = computed(() => ({
    transform: `translate3d(${x.value}px, ${y.value}px, 0) rotate(${rotation.value.toFixed(2)}deg) scale(${scaleX.value.toFixed(3)}, ${scaleY.value.toFixed(3)})`
  }))

  onMounted(() => {
    motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const bounds = getBounds()
    x.value = Math.max(bounds.minX, bounds.maxX - 36)
    if (isReducedMotion()) {
      y.value = bounds.maxY
      isGrounded.value = true
      isReady.value = true
    } else {
      // 从右上方受重力自由落体入场并弹性落地
      y.value = Math.max(bounds.minY, TOP_MARGIN + 24)
      vx = -65
      vy = 0
      isGrounded.value = false
      isReady.value = true
      wakePhysics()
    }
    window.addEventListener('resize', handleResize, { passive: true })
  })

  onBeforeUnmount(() => {
    stopPhysics()
    window.removeEventListener('resize', handleResize)
  })

  return {
    x,
    y,
    isDragging,
    isGrounded,
    isReady,
    petStyle,
    shadowStyle,
    jump,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp
  }
}
