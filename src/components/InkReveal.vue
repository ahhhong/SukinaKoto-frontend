<template>
  <span
    ref="root"
    class="ink-reveal"
    :style="{ '--ink-fit': fit, '--ink-position': `${positionX * 100}% 50%` }"
    aria-hidden="true"
  >
    <img class="ink-reveal__line" :src="lineSrc" alt="" draggable="false" />
    <canvas ref="canvas" class="ink-reveal__canvas" data-state="hidden" />
    <img
      ref="color"
      class="ink-reveal__color"
      data-state="empty"
      :src="colorSrc"
      alt=""
      draggable="false"
      fetchpriority="low"
      @load="onColorLoad"
    />
    <span ref="sheen" class="ink-reveal__sheen" />
    <span ref="ripple" class="ink-reveal__ripple" />
  </span>
</template>

<script setup>
/* global defineProps, defineExpose */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createInkField, getInkStamp } from '../ink/brush.mjs'

const MAX_DEVICE_PIXEL_RATIO = 2
const COLOR_BACKDROP = '#000'
const FINALE_DURATION_MS = 520

const props = defineProps({
  lineSrc: { type: String, required: true },
  colorSrc: { type: String, required: true },
  fit: { type: String, default: 'contain' },
  positionX: { type: Number, default: 0.5 }
})

const root = ref(null)
const canvas = ref(null)
const color = ref(null)
const sheen = ref(null)
const ripple = ref(null)
const field = createInkField()

let width = 0
let height = 0
let tracing = false
let desiredFilled = false
let bursting = false
let pendingFull = null
let finale = []
let ready = false
let frame = 0
let lastTime = 0
let resizeObserver
let motionPreference

function syncCanvasSize(surface) {
  const ratio = Math.min(window.devicePixelRatio || 1, MAX_DEVICE_PIXEL_RATIO)
  const targetWidth = Math.max(1, Math.round(width * ratio))
  const targetHeight = Math.max(1, Math.round(height * ratio))
  if (surface.width !== targetWidth || surface.height !== targetHeight) {
    surface.width = targetWidth
    surface.height = targetHeight
  }
  return ratio
}

function drawSpreadingFrame() {
  const surface = canvas.value
  const image = color.value
  const stamp = getInkStamp()
  if (!surface || !image || !stamp || !width || !height || !image.naturalWidth) return

  const context = surface.getContext('2d')
  if (!context) return
  const ratio = syncCanvasSize(surface)

  context.setTransform(1, 0, 0, 1, 0, 0)
  context.globalCompositeOperation = 'source-over'
  context.globalAlpha = 1
  context.clearRect(0, 0, surface.width, surface.height)

  for (const item of field.getRenderList()) {
    if (item.outerRadius <= 0.5 || item.alpha <= 0.005) continue
    const cos = Math.cos(item.angle) * ratio
    const sin = Math.sin(item.angle) * ratio
    context.setTransform(cos, sin, -sin, cos, item.x * ratio, item.y * ratio)
    context.globalAlpha = item.alpha
    context.drawImage(stamp, -item.outerRadius, -item.outerRadius, item.outerRadius * 2, item.outerRadius * 2)
  }

  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.globalAlpha = 1
  context.globalCompositeOperation = 'source-in'
  context.fillStyle = COLOR_BACKDROP
  context.fillRect(0, 0, width, height)

  const scale = props.fit === 'cover'
    ? Math.max(width / image.naturalWidth, height / image.naturalHeight)
    : Math.min(width / image.naturalWidth, height / image.naturalHeight)
  const drawWidth = image.naturalWidth * scale
  const drawHeight = image.naturalHeight * scale
  const drawX = (width - drawWidth) * props.positionX
  const drawY = (height - drawHeight) * 0.5

  context.globalCompositeOperation = 'source-atop'
  context.drawImage(image, drawX, drawY, drawWidth, drawHeight)
  context.globalCompositeOperation = 'source-over'
}

function paint() {
  const layer = color.value
  const surface = canvas.value
  if (!layer || !surface) return

  const currentState = field.state
  if (currentState === 'full') {
    layer.dataset.state = 'full'
    surface.dataset.state = 'hidden'
    resolvePendingFull()
    return
  }
  if (currentState === 'empty') {
    layer.dataset.state = 'empty'
    surface.dataset.state = 'hidden'
    return
  }
  drawSpreadingFrame()
  surface.dataset.state = 'visible'
  layer.dataset.state = 'empty'
}

function tick(time) {
  frame = 0
  const elapsed = lastTime ? Math.min(64, Math.max(0, time - lastTime)) : 0
  lastTime = time
  if (elapsed > 0) field.step(elapsed)
  paint()
  if (field.animating) frame = requestAnimationFrame(tick)
  else lastTime = 0
}

function schedule() {
  if (!ready || !motionPreference) return
  if (motionPreference.matches) {
    cancelAnimationFrame(frame)
    frame = 0
    lastTime = 0
    field.finishInstant(desiredFilled)
    paint()
    return
  }
  paint()
  if (field.animating && !frame) {
    lastTime = performance.now()
    frame = requestAnimationFrame(tick)
  }
}

function readPoint(event) {
  if (!Number.isFinite(event?.clientX) || !Number.isFinite(event?.clientY)) return null
  const bounds = root.value?.getBoundingClientRect()
  if (!bounds?.width || !bounds.height) return null
  width = bounds.width
  height = bounds.height
  field.resize(width, height)
  return {
    x: Math.min(width, Math.max(0, event.clientX - bounds.left)),
    y: Math.min(height, Math.max(0, event.clientY - bounds.top))
  }
}

function setTracing(nextTracing, event) {
  tracing = Boolean(nextTracing)
  field.setTracing(tracing, readPoint(event))
  schedule()
}

function setFilled(nextFilled) {
  // 点击扩散进行中不受键盘焦点变化影响，直到 reset。
  if (bursting) return
  desiredFilled = Boolean(nextFilled)
  field.setFilled(desiredFilled)
  schedule()
}

function movePointer(event) {
  if (!tracing) return
  const point = readPoint(event)
  if (!point) return
  field.movePointer(point)
  schedule()
}

function resolvePendingFull() {
  const resolve = pendingFull
  pendingFull = null
  resolve?.()
}

function cancelFinale() {
  for (const animation of finale) animation.cancel()
  finale = []
}

function playFinale() {
  const layer = color.value
  const ring = ripple.value
  const light = sheen.value
  if (!layer || !ring || !light || typeof layer.animate !== 'function') return Promise.resolve()
  const { x, y } = field.origin
  const diameter = 2 * Math.hypot(Math.max(x, width - x), Math.max(y, height - y))
  ring.style.left = `${x}px`
  ring.style.top = `${y}px`
  ring.style.width = ring.style.height = `${diameter}px`
  const timing = { duration: FINALE_DURATION_MS, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
  cancelFinale()
  finale = [
    layer.animate([
      { transform: 'scale(1)', filter: 'brightness(1) saturate(1)' },
      { transform: 'scale(1.07)', filter: 'brightness(1.2) saturate(1.3)', offset: 0.4 },
      { transform: 'scale(1.04)', filter: 'brightness(1.05) saturate(1.12)' }
    ], timing),
    ring.animate([
      { transform: 'translate(-50%, -50%) scale(0.05)', opacity: 0.95 },
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }
    ], timing),
    light.animate([
      { transform: 'translateX(-120%) skewX(-18deg)', opacity: 0 },
      { opacity: 0.9, offset: 0.35 },
      { transform: 'translateX(120%) skewX(-18deg)', opacity: 0 }
    ], timing)
  ]
  return Promise.all(finale.map(animation => animation.finished)).catch(() => {})
}

// 从点击处（键盘触发时为当前起点）把墨色扩散满整张卡片，再播放收尾动效。
async function burst(event) {
  if (bursting) return
  bursting = true
  desiredFilled = true
  const point = event?.detail ? readPoint(event) : null
  field.setFilled(true, point)
  if (!ready || motionPreference?.matches) {
    field.finishInstant(true)
    paint()
    return
  }
  await new Promise(resolve => {
    pendingFull = resolve
    schedule()
  })
  if (bursting) await playFinale()
}

function reset() {
  bursting = false
  tracing = false
  desiredFilled = false
  resolvePendingFull()
  cancelFinale()
  cancelAnimationFrame(frame)
  frame = 0
  lastTime = 0
  field.reset()
  paint()
}

function onColorLoad() {
  if (!color.value?.naturalWidth) return
  ready = true
  schedule()
}

onMounted(() => {
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  motionPreference.addEventListener('change', schedule)
  const bounds = root.value.getBoundingClientRect()
  width = bounds.width
  height = bounds.height
  field.resize(width, height)
  resizeObserver = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width
    height = entry.contentRect.height
    field.resize(width, height)
    if (ready && field.state === 'spreading') paint()
  })
  resizeObserver.observe(root.value)
  if (color.value.complete && color.value.naturalWidth) onColorLoad()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  resolvePendingFull()
  cancelFinale()
  resizeObserver?.disconnect()
  motionPreference?.removeEventListener('change', schedule)
})

defineExpose({ setTracing, setFilled, movePointer, burst, reset })
</script>

<style scoped>
.ink-reveal,
.ink-reveal img,
.ink-reveal__canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.ink-reveal {
  display: block;
  overflow: hidden;
  pointer-events: none;
}

.ink-reveal img {
  object-fit: var(--ink-fit);
  object-position: var(--ink-position);
  user-select: none;
}

.ink-reveal__line { background: #fff; }

.ink-reveal__canvas,
.ink-reveal__color {
  visibility: hidden;
}

.ink-reveal__color { background: #000; }

.ink-reveal__canvas[data-state='visible'],
.ink-reveal__color[data-state='full'] {
  visibility: visible;
}

.ink-reveal__sheen,
.ink-reveal__ripple {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.ink-reveal__sheen {
  inset: 0;
  background: linear-gradient(105deg, transparent 30%, rgb(255 255 255 / 55%) 50%, transparent 70%);
  mix-blend-mode: screen;
}

.ink-reveal__ripple {
  left: 50%;
  top: 50%;
  border: 3px solid rgb(255 255 255 / 90%);
  border-radius: 50%;
  box-shadow: 0 0 24px rgb(255 255 255 / 60%), inset 0 0 18px rgb(189 41 68 / 45%);
  transform: translate(-50%, -50%) scale(0);
}
</style>
