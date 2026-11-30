<template>
  <section
    id="intro"
    ref="sectionRef"
    class="slide intro-section"
    tabindex="-1"
    aria-label="开场画面"
    :inert="!active || transitioning ? '' : null"
    :aria-hidden="!active ? 'true' : null"
  >
    <div ref="visualRef" class="slide__visual intro-section__visual">
      <div ref="stageRef" class="intro__stage" aria-hidden="true"></div>
      <PageSurface :items="items" :current="current" :busy="transitioning" @navigate="$emit('navigate', $event)" />
      <h1 ref="titleRef" class="intro__title" lang="ja-Latn" aria-label="SukinaKoto">
        Sukina<span class="intro__signature">Koto</span>
      </h1>
      <div class="intro__exposure" aria-hidden="true"></div>
      <IntroScrollHint :visible="active && !transitioning && !failed && !started" />
      <MessageDanmaku :active="active && !transitioning">
        <IntroAction v-if="active" skip :disabled="transitioning" @click="$emit('skip')" />
      </MessageDanmaku>
      <div v-if="active && failed" class="intro__error" role="status">
        <span>画面加载失败</span>
        <button type="button" class="intro__retry" @click="$emit('retry')">重试</button>
      </div>
      <IcpFooter />
    </div>
  </section>
</template>

<script setup>
import { ref } from 'vue'
import PageSurface from '@/components/PageSurface.vue'
import IntroScrollHint from '@/components/IntroScrollHint.vue'
import IntroAction from '@/components/IntroAction.vue'
import IcpFooter from '@/components/IcpFooter.vue'
import MessageDanmaku from '@/views/portal/MessageDanmaku.vue'

defineProps({
  items: { type: Array, required: true },
  current: { type: String, default: 'home' },
  active: { type: Boolean, default: false },
  transitioning: { type: Boolean, default: false },
  failed: { type: Boolean, default: false },
  started: { type: Boolean, default: false }
})

defineEmits(['navigate', 'skip', 'retry'])

const sectionRef = ref(null)
const visualRef = ref(null)
const stageRef = ref(null)
const titleRef = ref(null)

defineExpose({
  getElements: () => ({
    section: sectionRef.value,
    visual: visualRef.value,
    stage: stageRef.value,
    title: titleRef.value
  })
})
</script>

<style lang="scss" scoped>
.intro-section {
  --action-left: max(clamp(20px, 3vw, 48px), env(safe-area-inset-left));
  --action-right: max(clamp(20px, 3vw, 48px), env(safe-area-inset-right));
  --action-bottom: max(clamp(20px, 3vw, 40px), env(safe-area-inset-bottom));
}

.intro-section__visual {
  position: absolute;
  inset: 0;

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
    background: radial-gradient(ellipse 90% 65% at 0% 100%, rgb(7 12 16 / 86%), rgb(7 12 16 / 54%) 46%, transparent);
  }
}

.intro__stage {
  position: absolute;
  inset: 0;
  isolation: isolate;
  background: #000;
  filter: brightness(calc(1 + var(--exposure, 0) * 5)) saturate(calc(1 - var(--exposure, 0) * 0.65));

  :deep(.intro__frame) {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center;
    mix-blend-mode: plus-lighter;
    pointer-events: none;
    user-select: none;
  }
}

.intro__title {
  position: absolute;
  z-index: 2;
  left: var(--action-left);
  bottom: max(clamp(88px, 13vh, 148px), calc(env(safe-area-inset-bottom) + 72px));
  margin: 0;
  color: #faf4e7;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: clamp(3rem, min(16vw, 18vh), 11.5rem);
  font-weight: 400;
  line-height: 1;
  letter-spacing: -0.065em;
  white-space: nowrap;
  text-shadow: 0 2px 9px rgb(8 12 15 / 45%);
  pointer-events: none;
}

.intro__signature {
  margin-left: 0.015em;
  font-family: 'Kaushan Script', cursive;
  font-size: 0.92em;
  letter-spacing: -0.055em;
  color: #edca90;
  color: color-mix(in srgb, #f5af49 var(--title-gold, 0%), #edca90);
}

.intro__exposure {
  position: absolute;
  inset: 0;
  z-index: 7;
  overflow: hidden;
  mix-blend-mode: screen;
  pointer-events: none;

  &::before {
    content: '';
    position: absolute;
    top: 35%;
    left: 65%;
    width: 120vmax;
    height: 120vmax;
    background: radial-gradient(
      circle,
      #fff 0%,
      #fff9e8 12%,
      rgb(255 232 175 / 85%) 30%,
      rgb(255 197 104 / 25%) 48%,
      transparent 68%
    );
    opacity: var(--exposure, 0);
    transform: translate(-50%, -50%) scale(calc(0.08 + var(--exposure, 0) * 1.8));
  }

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: #fff;
    opacity: var(--exposure-wash, 0);
  }
}

.intro__error {
  position: absolute;
  z-index: 4;
  inset: 50% auto auto 50%;
  transform: translate(-50%, -50%);
  display: flex;
  align-items: center;
  gap: 1rem;
  white-space: nowrap;
}

.intro__retry {
  padding: 0.65rem 1rem;
  border: 1px solid #888;
  border-radius: 999px;
  background: rgb(0 0 0 / 70%);
  color: inherit;
  font: inherit;
  cursor: pointer;

  &:hover {
    border-color: #fff;
  }
}

@media (max-width: 680px) {
  .intro-section:has(:deep(.message-composer--open)) .intro__title {
    bottom: max(13vh, calc(var(--action-bottom) + 124px));
  }

  .intro-section:has(:deep(.message-feedback)) .intro__title {
    bottom: max(13vh, calc(var(--action-bottom) + 160px));
  }
}

@media (prefers-reduced-motion: reduce) {
  .intro__stage {
    filter: none;
  }

  .intro__signature {
    color: #edca90;
  }

  .intro__exposure::before {
    display: none;
  }
}
</style>
