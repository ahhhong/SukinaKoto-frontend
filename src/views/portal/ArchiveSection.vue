<template>
  <section
    id="content-one"
    ref="sectionRef"
    class="slide slide--one"
    tabindex="-1"
    :inert="!active || transitioning ? '' : null"
    :aria-hidden="!active ? 'true' : null"
  >
    <div ref="visualRef" class="slide__visual slide__body--archive">
      <PageSurface
        :items="items"
        :current="current"
        :busy="transitioning"
        light
        @navigate="$emit('navigate', $event)"
      />
      <div class="archive">
        <header class="archive__header">
          <span class="archive__index"></span>
          <h2 class="archive__title">SukinaKoto</h2>
        </header>
        <div class="archive__grid" role="group" aria-label="内容分类">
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
            <InkReveal
              :ref="(instance) => setInkRef(card.id, instance)"
              :line-src="card.lineSrc"
              :color-src="card.colorSrc"
              :fit="card.fit"
              :position-x="card.positionX"
            />
            <span class="archive__card-label" aria-hidden="true">
              <span class="archive__card-number">{{ card.number }}</span>
              <span class="archive__card-name">{{ card.label }}</span>
              <span class="archive__card-arrow">↗</span>
            </span>
          </button>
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
