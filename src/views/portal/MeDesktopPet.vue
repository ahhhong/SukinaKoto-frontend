<template>
  <Teleport to="body">
    <div v-show="isReady" class="me-pet-layer" aria-live="polite">
      <div class="me-pet__shadow" :style="shadowStyle" aria-hidden="true"></div>

      <div
        class="me-pet"
        :class="{
          'me-pet--dragging': isDragging,
          'me-pet--grounded': isGrounded && !isDragging
        }"
        :style="petStyle"
        role="button"
        tabindex="0"
        aria-label="桌面小宠：点击跳跃或拖动抛掷"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerUp"
        @pointercancel="handlePointerUp"
        @keydown.enter.prevent="handleKeyJump"
        @keydown.space.prevent="handleKeyJump"
      >
        <Transition name="me-pet-bubble">
          <span v-if="bubbleText" class="me-pet__bubble" :class="{ 'me-pet__bubble--left': isNearRightEdge }">
            {{ bubbleText }}
          </span>
        </Transition>

        <img :src="avatarSrc" alt="" class="me-pet__sprite" draggable="false" />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useGravityPet } from '@/composables/useGravityPet'

defineProps({
  avatarSrc: { type: String, required: true }
})

const POKE_LINES = [
  '别戳我啦，CPU 要过热了~',
  '正在加载灵感中…',
  '哔哔—系统一切正常！',
  '抓起我甩出去试试？',
  '点击页面里的邮箱可以复制哦'
]
const THROW_LINES = ['起飞咯——!', '呜哇——失重啦！', '加速起跳！']
const LAND_LINES = ['咚！安全着陆~', '好有弹性！', '哎呀，差点撞到屏幕边~']

const bubbleText = ref('')
let bubbleTimer = 0
let pokeCursor = 0
let hasGreeted = false

function getPetSize() {
  return window.innerWidth <= 640 ? 72 : 86
}

function showBubble(text, duration = 2600) {
  bubbleText.value = text
  if (bubbleTimer) {
    window.clearTimeout(bubbleTimer)
  }
  bubbleTimer = window.setTimeout(() => {
    bubbleText.value = ''
    bubbleTimer = 0
  }, duration)
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)]
}

const {
  x,
  isDragging,
  isGrounded,
  isReady,
  petStyle,
  shadowStyle,
  jump,
  handlePointerDown,
  handlePointerMove,
  handlePointerUp
} = useGravityPet({
  getSize: getPetSize,
  onPoke() {
    const line = POKE_LINES[pokeCursor % POKE_LINES.length]
    pokeCursor++
    showBubble(line)
  },
  onThrow() {
    showBubble(pickRandom(THROW_LINES), 1800)
  },
  onLanding() {
    if (!hasGreeted) {
      hasGreeted = true
      showBubble('Hi~ 拖动我或戳我试试！', 3200)
      return
    }
    showBubble(pickRandom(LAND_LINES), 1800)
  }
})

const isNearRightEdge = computed(() => {
  if (typeof window === 'undefined') {
    return false
  }
  return x.value > window.innerWidth - 220
})

function handleKeyJump() {
  jump(-640, (Math.random() - 0.5) * 200)
  const line = POKE_LINES[pokeCursor % POKE_LINES.length]
  pokeCursor++
  showBubble(line)
}

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    hasGreeted = true
    showBubble('Hi~ 欢迎来到我的空间', 2800)
  }
})

onBeforeUnmount(() => {
  if (bubbleTimer) {
    window.clearTimeout(bubbleTimer)
    bubbleTimer = 0
  }
})
</script>

<style lang="scss" scoped>
.me-pet-layer {
  position: fixed;
  inset: 0;
  z-index: 20;
  pointer-events: none;
  overflow: hidden;
}

.me-pet__shadow {
  position: fixed;
  top: 0;
  left: 0;
  width: 86px;
  height: 12px;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgb(0 0 0 / 72%), transparent 100%);
  transform-origin: center center;
  will-change: transform, opacity;
  pointer-events: none;
}

.me-pet {
  position: fixed;
  top: 0;
  left: 0;
  width: 86px;
  height: 86px;
  display: grid;
  place-items: center;
  touch-action: none;
  user-select: none;
  cursor: grab;
  pointer-events: auto;
  transform-origin: center bottom;
  will-change: transform;

  &:focus-visible {
    outline: 2px dashed var(--hong-blog-accent);
    outline-offset: 6px;
    border-radius: 10px;
  }
}

.me-pet--dragging {
  cursor: grabbing;

  .me-pet__sprite {
    filter: drop-shadow(0 12px 18px rgb(0 0 0 / 48%)) drop-shadow(0 0 10px rgb(196 155 255 / 36%));
  }
}

.me-pet--grounded .me-pet__sprite {
  animation: me-pet-idle 2.8s ease-in-out infinite;
}

.me-pet__sprite {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
  filter: drop-shadow(0 6px 12px rgb(0 0 0 / 42%)) drop-shadow(0 0 6px rgb(196 155 255 / 18%));
  transition: filter 200ms ease;
}

.me-pet__bubble {
  position: absolute;
  bottom: calc(100% + 10px);
  left: 50%;
  transform: translateX(-50%);
  max-width: 210px;
  padding: 6px 11px;
  border: 1px solid rgb(196 155 255 / 48%);
  border-radius: 6px;
  background: rgb(18 22 44 / 92%);
  color: #f5f1ff;
  font: 500 0.75rem/1.45 system-ui, 'Noto Sans SC', sans-serif;
  white-space: nowrap;
  box-shadow: 0 8px 20px rgb(0 0 0 / 38%);
  pointer-events: none;

  &::after {
    content: '';
    position: absolute;
    top: 100%;
    left: 50%;
    width: 8px;
    height: 8px;
    border-right: 1px solid rgb(196 155 255 / 48%);
    border-bottom: 1px solid rgb(196 155 255 / 48%);
    background: rgb(18 22 44 / 92%);
    transform: translate(-50%, -50%) rotate(45deg);
  }
}

.me-pet__bubble--left {
  left: auto;
  right: 0;
  transform: none;

  &::after {
    left: auto;
    right: 26px;
    transform: translateY(-50%) rotate(45deg);
  }
}

.me-pet-bubble-enter-active,
.me-pet-bubble-leave-active {
  transition: opacity 200ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.me-pet-bubble-enter-from,
.me-pet-bubble-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(6px);
}

.me-pet__bubble--left.me-pet-bubble-enter-from,
.me-pet__bubble--left.me-pet-bubble-leave-to {
  transform: translateY(6px);
}

@keyframes me-pet-idle {
  0%,
  100% {
    transform: translateY(0) scale(1, 1);
  }
  50% {
    transform: translateY(-3px) scale(0.99, 1.02);
  }
}

@media (max-width: 640px) {
  .me-pet,
  .me-pet__shadow {
    width: 72px;
  }

  .me-pet {
    height: 72px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .me-pet--grounded .me-pet__sprite {
    animation: none;
  }

  .me-pet-bubble-enter-active,
  .me-pet-bubble-leave-active {
    transition: none;
  }
}
</style>
