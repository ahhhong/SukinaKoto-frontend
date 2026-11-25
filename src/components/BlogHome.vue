<template>
  <div class="blog-flow">
    <div ref="frame" class="blog-frame">
      <div class="blog-navigation" :class="{ 'blog-navigation--light': archiveNav }">
        <PageSurface :items="items" current="blog" :busy="busy" :surface="false" :light="archiveNav" @navigate="$emit('navigate', $event)" />
      </div>
      <section
        ref="hero"
        class="blog-poster"
        :class="{ 'blog-poster--ready': posterReady }"
        tabindex="-1"
        aria-labelledby="blog-poster-heading"
        :inert="archiveActive || !posterReady ? '' : null"
      >
        <div class="blog-poster__visual" aria-hidden="true">
          <picture>
            <source
              media="(max-width: 760px) and (orientation: portrait)"
              :srcset="visited ? asset('backdrop-mobile') : undefined"
              width="720"
              height="1280"
            >
            <img
              ref="background"
              class="blog-poster__background"
              :src="visited ? asset('backdrop') : undefined"
              width="1440"
              height="975"
              alt=""
              fetchpriority="high"
              draggable="false"
            >
          </picture>
          <div class="blog-poster__art">
            <img
              v-for="layer in visited ? layers : []"
              :key="layer.name"
              :data-layer="layer.name"
              :style="{ zIndex: layer.order }"
              :src="asset(layer.name)"
              :fetchpriority="layer.name === 'd' ? 'high' : 'low'"
              class="blog-poster__character"
              width="1440"
              height="975"
              alt=""
              draggable="false"
            >
          </div>
          <div class="blog-poster__shade"></div>
        </div>

        <div class="blog-poster__copy">
          <h1 id="blog-poster-heading">Blog</h1>
          <a ref="archiveLink" class="blog-poster__link" href="#blog-content" @click.prevent="openArchive">进入文章归档</a>
        </div>
      </section>

      <section
        id="blog-content"
        ref="archive"
        class="blog-archive slide__body slide__body--archive"
        tabindex="-1"
        aria-labelledby="blog-heading"
        :inert="!archiveActive ? '' : null"
      >
        <BlogContent :busy="busy" @back="$emit('back')" />
      </section>
    </div>
  </div>
</template>

<script setup>
/* eslint-env vue/setup-compiler-macros */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import PageSurface from './PageSurface.vue'
import BlogContent from './BlogContent.vue'

const props = defineProps({
  items: { type: Array, required: true },
  active: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  startInArchive: { type: Boolean, default: false },
  reduced: { type: Boolean, default: false }
})
const emit = defineEmits(['navigate', 'back', 'location'])

const asset = name => `${process.env.BASE_URL}blog/${name}.webp`
const ease = 'cubic-bezier(0.23, 1, 0.32, 1)'
const length = 1680
const exitEnd = 0.64
const exitDuration = 280
const archiveDuration = 160
const turnThreshold = 48
const layers = [
  { name: 'a', start: 30, end: 850, x: -6.8, y: -8.5, scale: 0.90, rotate: -2, order: 1 },
  { name: 'c', start: 170, end: 1070, x: 8.2, y: -5.6, scale: 0.925, rotate: 1.6, order: 2 },
  { name: 'b', start: 390, end: 1370, x: -11.5, y: 6.8, scale: 1.075, rotate: -2.2, order: 3 },
  { name: 'd', start: 640, end: 1680, x: 13.5, y: 11.8, scale: 1.18, rotate: 2.4, order: 4 }
]

const frame = ref(null)
const hero = ref(null)
const archive = ref(null)
const background = ref(null)
const archiveLink = ref(null)
const archiveActive = ref(false)
const archiveNav = ref(false)
const visited = ref(false)
const posterReady = ref(false)
let animations = []
let entranceFrame = 0
let entranceStart = 0
let timelineTime = length
let exitStartTime = length
let scrollFrame = 0
let requestId = 0
let scroller
let viewportObserver
let focusArchive = false
let scrollPosition = 0
let scrollTarget = 0
let previousScrollTime = 0

function addTrack(element, frames, start, end) {
  if (!element) return
  const animation = element.animate(frames, { delay: start, duration: end - start, easing: ease, fill: 'both' })
  animation.pause()
  animations.push(animation)
}

function clearTracks() {
  stopEntrance()
  for (const animation of animations) animation.cancel()
  animations = []
}

function setTimeline(time) {
  timelineTime = time
  for (const animation of animations) animation.currentTime = time
}

function stopEntrance() {
  cancelAnimationFrame(entranceFrame)
  entranceFrame = 0
}

function playEntrance(now) {
  setTimeline(Math.max(0, Math.min(length, now - entranceStart)))
  entranceFrame = timelineTime < length ? requestAnimationFrame(playEntrance) : 0
}

function resumeEntrance() {
  if (!posterReady.value || !animations.length || entranceFrame || scrollFrame) return
  if (scrollPosition !== 0 || scrollTarget !== 0 || timelineTime >= length) return
  entranceStart = performance.now() - timelineTime
  entranceFrame = requestAnimationFrame(playEntrance)
}

function renderTurn() {
  const exit = Math.min(1, scrollPosition / exitEnd)
  const rise = Math.max(0, (scrollPosition - exitEnd) / (1 - exitEnd))
  const panel = props.reduced ? rise : rise * rise * (3 - 2 * rise)
  const styles = frame.value.style
  styles.setProperty('--archive-offset', `${(1 - panel) * 100}%`)
  styles.setProperty('--archive-visibility', rise > 0 ? 'visible' : 'hidden')
  styles.setProperty('--art-visibility', exit < 1 ? 'visible' : 'hidden')
  styles.setProperty('--art-opacity', props.reduced ? 1 : 1 - exit * 0.8)
  styles.setProperty('--poster-copy-opacity', props.reduced ? 1 : Math.max(0, 1 - exit * 1.6))
  setTimeline(exitStartTime * (1 - exit))
  archiveNav.value = panel >= 0.97

  const next = panel >= 0.56
  if (next !== archiveActive.value) {
    const previous = archiveActive.value ? archive.value : hero.value
    const moveFocus = previous.contains(document.activeElement)
    archiveActive.value = next
    if (moveFocus) nextTick(() => {
      const section = archiveActive.value ? archive.value : hero.value
      section?.focus({ preventScroll: true })
    })
  }
  if (scrollPosition === 1 && focusArchive) {
    focusArchive = false
    nextTick(() => archive.value?.focus({ preventScroll: true }))
  }
  if (scrollPosition === scrollTarget && (scrollPosition === 0 || scrollPosition === 1)) {
    emit('location', scrollPosition === 1 ? 'blog-content' : 'blog')
  }
}

function advanceTurn(now) {
  scrollFrame = 0
  const elapsed = previousScrollTime ? Math.min(40, now - previousScrollTime) : 16
  previousScrollTime = now
  if (scrollPosition < exitEnd) {
    // Follow wheel or touch input up to the frame where every character has left.
    const target = Math.min(scrollTarget, exitEnd)
    const remaining = target - scrollPosition
    const step = elapsed * exitEnd / exitDuration
    scrollPosition = Math.abs(remaining) <= step ? target : scrollPosition + Math.sign(remaining) * step
  } else {
    const archiveStep = elapsed * (1 - exitEnd) / archiveDuration
    if (scrollTarget === 1) {
      scrollPosition = Math.min(1, scrollPosition + archiveStep)
    } else {
      scrollPosition = scrollPosition > exitEnd ? Math.max(exitEnd, scrollPosition - archiveStep) : scrollTarget
    }
  }
  renderTurn()
  if (scrollPosition !== scrollTarget) scrollFrame = requestAnimationFrame(advanceTurn)
  else resumeEntrance()
}

function alignScroll() {
  scroller.scrollTo({ top: scrollTarget * (scroller.scrollHeight - scroller.clientHeight), behavior: 'instant' })
}

function turnTo(target, align = true) {
  if (target > 0 && scrollTarget === 0 && scrollPosition === 0) {
    stopEntrance()
    exitStartTime = timelineTime
  }
  scrollTarget = target
  if (align) alignScroll()
  if (props.reduced) {
    scrollPosition = target
    renderTurn()
  } else if (!scrollFrame && scrollPosition !== target) {
    previousScrollTime = 0
    scrollFrame = requestAnimationFrame(advanceTurn)
  }
}

function onScroll() {
  if (!props.active || props.busy) return
  const distance = scroller.scrollHeight - scroller.clientHeight
  if (scrollTarget === 1) {
    if (distance - scroller.scrollTop >= turnThreshold) backToPoster()
    return
  }

  const progress = Math.max(0, scroller.scrollTop / (distance || 1))
  if (progress >= exitEnd) turnTo(1)
  else turnTo(progress, false)
}

function openArchive() {
  if (!scroller) return
  if (scrollPosition === 1) {
    turnTo(1)
    archive.value?.focus({ preventScroll: true })
    return
  }
  focusArchive = true
  turnTo(1)
}

function backToPoster() {
  focusArchive = false
  if (scroller) turnTo(0)
}

function prepareTracks() {
  for (const layer of layers) {
    const element = hero.value.querySelector(`[data-layer="${layer.name}"]`)
    addTrack(element, [
      { opacity: 0, transform: `translate3d(${layer.x}%, ${layer.y}%, 0) scale(${layer.scale}) rotate(${layer.rotate}deg)` },
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' }
    ], layer.start, layer.end)
  }
  addTrack(archiveLink.value, [
    { opacity: 0, transform: 'translateY(8px)' },
    { opacity: 1, transform: 'translateY(0)' }
  ], 1400, length)
}

async function enter(id) {
  visited.value = true
  await nextTick()
  if (id !== requestId || !props.active) return

  scroller = hero.value.closest('#blog')
  if (props.startInArchive) scrollPosition = scrollTarget = 1
  alignScroll()
  scroller.addEventListener('scroll', onScroll, { passive: true })
  viewportObserver = new ResizeObserver(alignScroll)
  viewportObserver.observe(scroller)
  if (!props.reduced && typeof hero.value.animate === 'function') {
    prepareTracks()
    setTimeline(0)
  }
  if (props.startInArchive) renderTurn()
  if (!posterReady.value) {
    let deadline
    const criticalImages = [background.value, hero.value.querySelector('[data-layer="d"]')]
    await Promise.race([
      Promise.allSettled(criticalImages.map(image => image.decode())),
      new Promise(resolve => { deadline = setTimeout(resolve, 420) })
    ])
    clearTimeout(deadline)
    if (id !== requestId) return
    posterReady.value = true
  }
  resumeEntrance()
}

function leave() {
  requestId++
  clearTracks()
  cancelAnimationFrame(scrollFrame)
  scrollFrame = 0
  scroller?.removeEventListener('scroll', onScroll)
  scroller = null
  viewportObserver?.disconnect()
  archiveActive.value = false
  archiveNav.value = false
  focusArchive = false
  scrollPosition = scrollTarget = 0
  timelineTime = exitStartTime = length
  frame.value?.removeAttribute('style')
}

watch(() => props.active, active => {
  if (active) void enter(++requestId)
  else leave()
})
watch(() => props.reduced, reduced => {
  if (!props.active || !scroller) return
  cancelAnimationFrame(scrollFrame)
  scrollFrame = 0
  if (reduced) {
    clearTracks()
  } else if (typeof hero.value.animate === 'function') {
    prepareTracks()
  }
  exitStartTime = length
  scrollPosition = scrollTarget
  renderTurn()
})
onBeforeUnmount(leave)
defineExpose({ backToPoster, openArchive })
</script>

<style scoped>
.blog-flow {
  height: 200vh;
  height: 200dvh;
}

.blog-frame {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  overflow: clip;
}

.blog-navigation {
  position: absolute;
  inset: 0 0 auto;
  z-index: 4;
  height: 0;
}

.blog-navigation--light::before {
  content: '';
  position: absolute;
  inset: 0 0 auto;
  height: 54px;
  background: linear-gradient(#fff, rgb(255 255 255 / 94%) 72%, transparent);
  pointer-events: none;
}

.blog-poster,
.blog-archive {
  position: absolute;
  inset: 0;
  outline: none;
}

.blog-poster {
  z-index: 0;
  isolation: isolate;
  overflow: hidden;
  background: #12172c;
  opacity: 0;
}

.blog-poster--ready { opacity: 1; }

.blog-poster__visual,
.blog-poster__shade,
.blog-poster__background,
.blog-poster__character {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.blog-poster__background {
  object-fit: cover;
  transform: scale(1.12);
  filter: saturate(0.72) brightness(0.62) contrast(1.1);
}

.blog-poster__visual::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgb(13 17 34 / 68%), transparent 18%, transparent 69%, rgb(14 16 30 / 68%));
}

.blog-poster__shade {
  z-index: 1;
  background: linear-gradient(90deg, #12162d 1%, rgb(18 22 45 / 96%) 17%, rgb(18 22 45 / 63%) 35%, transparent 63%);
}

.blog-poster__art {
  position: absolute;
  z-index: 0;
  right: 0;
  bottom: 0;
  width: min(104vw, 169dvh);
  aspect-ratio: 1440 / 975;
  isolation: isolate;
  visibility: var(--art-visibility, visible);
  opacity: var(--art-opacity, 1);
  user-select: none;
}

.blog-poster__character {
  object-fit: contain;
  filter: drop-shadow(0 8px 18px rgb(15 16 31 / 23%));
}

.blog-poster__character[data-layer='b'] { mask-image: linear-gradient(#000 88%, transparent 97%); }

.blog-poster__copy {
  position: absolute;
  z-index: 2;
  top: 49%;
  left: max(7vw, env(safe-area-inset-left));
  transform: translateY(-50%);
  opacity: var(--poster-copy-opacity, 1);
}

.blog-poster__copy h1 {
  margin: 0 0 clamp(27px, 5vh, 54px);
  color: #faf4e7;
  font: 400 clamp(5rem, min(13.5vw, 23vh), 13rem)/0.84 Georgia, 'Times New Roman', serif;
  letter-spacing: -0.087em;
  text-shadow: 0 6px 32px rgb(13 17 36 / 30%);
}

.blog-poster__link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 0.7rem 1.25rem;
  border: 1px solid #f2c993;
  border-radius: 3px;
  background: #f2c993;
  color: #211b2a;
  font-size: 0.9375rem;
  font-weight: 650;
  text-decoration: none;
  touch-action: manipulation;
  transition: background-color 180ms ease, border-color 180ms ease;
}

.blog-poster__link:hover { border-color: #fff0d6; background: #fff0d6; }
.blog-poster__link:focus-visible {
  opacity: 1 !important;
  outline: 2px solid #fff0d6;
  outline-offset: 5px;
}

.blog-archive {
  z-index: 3;
  background: #fff;
  visibility: var(--archive-visibility, hidden);
  transform: translateY(var(--archive-offset, 100%));
}

@media (max-width: 760px) and (orientation: portrait) {
  .blog-poster__art {
    top: clamp(12px, 5.3dvh, 52px);
    right: -0.6vw;
    bottom: auto;
    width: min(168vw, 130dvh);
  }
  .blog-poster__character[data-layer='d'] { mask-image: linear-gradient(#000 83%, transparent 100%); }
  .blog-poster__visual::after {
    background: linear-gradient(180deg, rgb(10 15 33 / 72%), transparent 17%);
  }
  .blog-poster__shade {
    background: linear-gradient(180deg,
      transparent 39%, rgb(18 22 45 / 15%) 49%, rgb(18 22 45 / 90%) 68%, #12162d 81%);
  }
  .blog-poster__copy {
    top: auto;
    bottom: max(9.5dvh, 32px, calc(env(safe-area-inset-bottom) + 24px));
    transform: none;
  }
  .blog-poster__copy h1 {
    margin-bottom: clamp(22px, 4dvh, 34px);
    font-size: clamp(5rem, 24vw, 9rem);
  }
}

@media (prefers-reduced-motion: reduce) {
  .blog-poster__link { transition: none; }
}
</style>
