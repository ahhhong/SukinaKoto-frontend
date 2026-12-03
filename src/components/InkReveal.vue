<template>
  <span
    ref="rootRef"
    class="ink-reveal"
    :class="{ 'ink-reveal--transparent': transparent }"
    :style="{ '--ink-fit': fit, '--ink-position': `${positionX * 100}% ${positionY * 100}%` }"
    aria-hidden="true"
  >
    <img class="ink-reveal__line" :src="lineSrc" alt="" draggable="false" />
    <canvas ref="canvasRef" class="ink-reveal__canvas" data-state="hidden" />
    <img
      ref="colorRef"
      class="ink-reveal__color"
      data-state="empty"
      :src="colorSrc"
      alt=""
      draggable="false"
      fetchpriority="low"
      @load="handleColorLoad"
    />
    <span ref="sheenRef" class="ink-reveal__sheen" />
    <span ref="rippleRef" class="ink-reveal__ripple" />
  </span>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { createInkField } from '@/utils/inkBrush'
import { drawInkCanvas, startInkFinale } from '@/utils/inkRenderer'

const props = defineProps({
  lineSrc: { type: String, required: true },
  colorSrc: { type: String, required: true },
  fit: { type: String, default: 'contain' },
  positionX: { type: Number, default: 0.5 },
  positionY: { type: Number, default: 0.5 },
  transparent: { type: Boolean, default: false }
})

const rootRef = ref(null)
const canvasRef = ref(null)
const colorRef = ref(null)
const sheenRef = ref(null)
const rippleRef = ref(null)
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

function resolvePendingFull() {
  const resolve = pendingFull
  pendingFull = null
  resolve?.()
}

function cancelFinale() {
  for (const animation of finale) {
    animation.cancel()
  }
  finale = []
}

function paint() {
  const layer = colorRef.value
  const surface = canvasRef.value
  if (!layer || !surface) {
    return
  }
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
  drawInkCanvas({
    surface,
    image: layer,
    field,
    width,
    height,
    fit: props.fit,
    positionX: props.positionX,
    positionY: props.positionY,
    transparent: props.transparent
  })
  surface.dataset.state = 'visible'
  layer.dataset.state = 'empty'
}

function tick(time) {
  frame = 0
  const elapsed = lastTime ? Math.min(64, Math.max(0, time - lastTime)) : 0
  lastTime = time
  if (elapsed > 0) {
    field.step(elapsed)
  }
  paint()
  if (field.animating) {
    frame = requestAnimationFrame(tick)
  } else {
    lastTime = 0
  }
}

function schedule() {
  if (!ready || !motionPreference) {
    return
  }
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
  if (!Number.isFinite(event?.clientX) || !Number.isFinite(event?.clientY)) {
    return null
  }
  const bounds = rootRef.value?.getBoundingClientRect()
  if (!bounds?.width || !bounds.height) {
    return null
  }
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
  if (bursting) {
    return
  }
  desiredFilled = Boolean(nextFilled)
  field.setFilled(desiredFilled)
  schedule()
}

function movePointer(event) {
  if (!tracing) {
    return
  }
  const point = readPoint(event)
  if (!point) {
    return
  }
  field.movePointer(point)
  schedule()
}

async function burst(event) {
  if (bursting) {
    return
  }
  bursting = true
  desiredFilled = true
  const point = event?.detail ? readPoint(event) : null
  field.setFilled(true, point)
  if (!ready || motionPreference?.matches) {
    field.finishInstant(true)
    paint()
    return
  }
  await new Promise((resolve) => {
    pendingFull = resolve
    schedule()
  })
  if (bursting) {
    cancelFinale()
    finale = startInkFinale({
      layer: colorRef.value,
      ring: rippleRef.value,
      light: sheenRef.value,
      origin: field.origin,
      width,
      height
    })
    await Promise.all(finale.map((animation) => animation.finished)).catch(() => {})
  }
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

function handleColorLoad() {
  if (!colorRef.value?.naturalWidth) {
    return
  }
  ready = true
  schedule()
}

onMounted(() => {
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  motionPreference.addEventListener('change', schedule)
  const bounds = rootRef.value.getBoundingClientRect()
  width = bounds.width
  height = bounds.height
  field.resize(width, height)
  resizeObserver = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width
    height = entry.contentRect.height
    field.resize(width, height)
    if (ready && field.state === 'spreading') {
      paint()
    }
  })
  resizeObserver.observe(rootRef.value)
  if (colorRef.value.complete && colorRef.value.naturalWidth) {
    handleColorLoad()
  }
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

<style lang="scss" scoped>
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

  img {
    object-fit: var(--ink-fit);
    object-position: var(--ink-position);
    user-select: none;
  }
}

.ink-reveal__line {
  background: #fff;
}

.ink-reveal__canvas,
.ink-reveal__color {
  visibility: hidden;
}

.ink-reveal__color {
  background: #000;
}

.ink-reveal--transparent {
  .ink-reveal__line,
  .ink-reveal__canvas,
  .ink-reveal__color {
    transform: scale(var(--ink-scale, 1));
    transform-origin: var(--ink-position);
    transition: transform 360ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .ink-reveal__line {
    background: transparent;
    mix-blend-mode: multiply;
  }

  .ink-reveal__color {
    background: transparent;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ink-reveal--transparent {
    .ink-reveal__line,
    .ink-reveal__canvas,
    .ink-reveal__color {
      transition: none;
    }
  }
}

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
  box-shadow: 0 0 24px rgb(255 255 255 / 60%), inset 0 0 18px rgb(123 63 228 / 45%);
  transform: translate(-50%, -50%) scale(0);
}
</style>
