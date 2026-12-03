<template>
  <section
    id="content-one"
    ref="sectionRef"
    class="slide slide--one"
    tabindex="-1"
    aria-label="内容分类"
    :inert="!active || transitioning ? '' : null"
    :aria-hidden="!active ? 'true' : null"
  >
    <div ref="visualRef" class="slide__visual slide__body--archive">
      <PageSurface
        :items="items"
        :current="current"
        :busy="transitioning"
        :surface="false"
        light
        @navigate="$emit('navigate', $event)"
      />
      <div class="archive">
        <div class="archive__spread" role="group" aria-label="内容分类">
          <button
            v-for="card in items"
            :id="`category-${card.id}`"
            :key="card.id"
            type="button"
            class="archive__card"
            :class="[`archive__card--${card.id}`, { 'archive__card--entering': enteringCard === card.id }]"
            :aria-label="card.label"
            @click="handleCardClick(card.id, $event)"
            @pointerenter="handleCardPointerEnter(card.id, $event)"
            @pointermove="handleCardPointerMove(card.id, $event)"
            @pointerleave="handleCardPointerLeave(card.id, $event)"
            @focus="handleFocus(card.id, $event)"
            @blur="handleCardBlur(card.id)"
          >
            <span class="archive__figure" aria-hidden="true">
              <InkReveal
                :ref="(instance) => setInkRef(card.id, instance)"
                :line-src="card.lineSrc"
                :color-src="card.colorSrc"
                :fit="card.fit"
                :position-x="card.positionX"
                :position-y="card.positionY"
                transparent
              />
            </span>
            <span class="archive__card-label" aria-hidden="true">
              <span class="archive__card-kicker">
                <span class="archive__card-number">CH.{{ card.number }}</span>
                <span class="archive__card-rule"></span>
                <span class="archive__card-sub">{{ card.subtitle }}</span>
              </span>
              <span class="archive__card-main">
                <span class="archive__card-name">{{ card.label }}</span>
                <span class="archive__card-arrow">↗</span>
              </span>
            </span>
          </button>

          <!-- 桌面端整块长方形的精准斜切分镜线（黑框夹白缝，等宽不随屏幕拉伸变形） -->
          <svg
            class="archive__cuts archive__cuts--desktop"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <g class="archive__cut-borders">
              <line x1="33" y1="0" x2="27" y2="100" vector-effect="non-scaling-stroke" />
              <line x1="29.88" y1="52" x2="100" y2="46" vector-effect="non-scaling-stroke" />
              <line x1="66" y1="0" x2="62" y2="49.25" vector-effect="non-scaling-stroke" />
              <line x1="68" y1="48.74" x2="74" y2="100" vector-effect="non-scaling-stroke" />
            </g>
            <rect
              class="archive__outer-frame"
              x="0"
              y="0"
              width="100"
              height="100"
              fill="none"
              vector-effect="non-scaling-stroke"
            />
            <g class="archive__cut-gutters">
              <line x1="33" y1="0" x2="27" y2="100" vector-effect="non-scaling-stroke" />
              <line x1="29.88" y1="52" x2="100" y2="46" vector-effect="non-scaling-stroke" />
              <line x1="66" y1="0" x2="62" y2="49.25" vector-effect="non-scaling-stroke" />
              <line x1="68" y1="48.74" x2="74" y2="100" vector-effect="non-scaling-stroke" />
            </g>
          </svg>

          <!-- 移动端竖屏整块长方形斜切分镜线 -->
          <svg
            class="archive__cuts archive__cuts--mobile"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <g class="archive__cut-borders">
              <line x1="0" y1="68" x2="100" y2="65" vector-effect="non-scaling-stroke" />
              <line x1="48" y1="0" x2="44" y2="66.68" vector-effect="non-scaling-stroke" />
              <line x1="46.08" y1="32" x2="100" y2="35" vector-effect="non-scaling-stroke" />
              <line x1="52" y1="66.44" x2="56" y2="100" vector-effect="non-scaling-stroke" />
            </g>
            <rect
              class="archive__outer-frame"
              x="0"
              y="0"
              width="100"
              height="100"
              fill="none"
              vector-effect="non-scaling-stroke"
            />
            <g class="archive__cut-gutters">
              <line x1="0" y1="68" x2="100" y2="65" vector-effect="non-scaling-stroke" />
              <line x1="48" y1="0" x2="44" y2="66.68" vector-effect="non-scaling-stroke" />
              <line x1="46.08" y1="32" x2="100" y2="35" vector-effect="non-scaling-stroke" />
              <line x1="52" y1="66.44" x2="56" y2="100" vector-effect="non-scaling-stroke" />
            </g>
          </svg>
        </div>
      </div>
      <IcpFooter light />
    </div>
  </section>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'
import PageSurface from '@/components/PageSurface.vue'
import InkReveal from '@/components/InkReveal.vue'
import IcpFooter from '@/components/IcpFooter.vue'
import { useInkCards } from '@/composables/useInkCards'

const props = defineProps({
  items: { type: Array, required: true },
  current: { type: String, default: 'home' },
  active: { type: Boolean, default: false },
  transitioning: { type: Boolean, default: false }
})

const emit = defineEmits(['navigate', 'focus-card'])

const sectionRef = ref(null)
const visualRef = ref(null)

const {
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
} = useInkCards({
  cards: props.items,
  isArchiveActive: () => props.active,
  isBusy: () => props.transitioning,
  onNavigate: async (id) => {
    emit('navigate', id)
  }
})

function handleFocus(id, event) {
  emit('focus-card', id)
  handleCardFocus(id, event)
}

onBeforeUnmount(dispose)

defineExpose({
  getElements: () => ({ section: sectionRef.value, visual: visualRef.value }),
  resetInks,
  clearInteractionState
})
</script>

<style lang="scss" scoped>
@use '@/styles/archive-section.scss';
</style>
