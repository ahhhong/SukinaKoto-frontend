<template>
  <div class="blog-flow">
    <div ref="frameRef" class="blog-frame">
      <div class="blog-navigation">
        <PageSurface :items="items" current="blog" :busy="busy" :surface="false" @navigate="$emit('navigate', $event)" />
      </div>

      <section
        ref="heroRef"
        class="blog-poster"
        :class="{ 'blog-poster--ready': isPosterReady }"
        tabindex="-1"
        aria-labelledby="blog-poster-heading"
        :inert="isArchiveActive || !isPosterReady ? '' : null"
      >
        <div class="blog-poster__visual" aria-hidden="true">
          <picture>
            <source
              media="(max-width: 760px) and (orientation: portrait)"
              :srcset="hasVisited ? asset('backdrop-mobile') : undefined"
              width="720"
              height="1280"
            />
            <img
              ref="backgroundRef"
              class="blog-poster__background"
              :src="hasVisited ? asset('backdrop') : undefined"
              width="1440"
              height="975"
              alt=""
              fetchpriority="high"
              draggable="false"
            />
          </picture>
          <div class="blog-poster__art">
            <img
              v-for="layer in hasVisited ? BLOG_POSTER_LAYERS : []"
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
            />
          </div>
          <div class="blog-poster__shade"></div>
        </div>

        <div class="blog-poster__copy">
          <h1 id="blog-poster-heading">Blog</h1>
          <a ref="archiveLinkRef" class="blog-poster__link" href="/blog/posts" @click.prevent="openArchive">
            进入文章归档
          </a>
        </div>
        <IcpFooter />
      </section>

      <section
        id="blog-content"
        ref="archiveRef"
        class="blog-archive"
        tabindex="-1"
        aria-labelledby="blog-heading"
        :inert="!isArchiveActive ? '' : null"
      >
        <BlogArchiveView
          :active="isArchiveActive"
          :preload="active"
          :busy="busy"
          :demo="demo"
          :reduced="reduced"
          :post-id="postId"
          :category-id="categoryId"
          :list-page="listPage"
          @back="$emit('back')"
          @back-poster="backToPoster"
          @post="$emit('post', $event)"
          @list="$emit('list', $event)"
          @post-title="$emit('post-title', $event)"
        />
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import PageSurface from '@/components/PageSurface.vue'
import IcpFooter from '@/components/IcpFooter.vue'
import BlogArchiveView from '@/views/portal/BlogArchiveView.vue'
import { BLOG_POSTER_LAYERS, useBlogPoster } from '@/composables/useBlogPoster'

const props = defineProps({
  items: { type: Array, required: true },
  active: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  startInArchive: { type: Boolean, default: false },
  demo: { type: Boolean, default: false },
  reduced: { type: Boolean, default: false },
  postId: { type: String, default: null },
  categoryId: { type: String, default: null },
  listPage: { type: Number, default: 1 }
})

const emit = defineEmits(['navigate', 'back', 'location', 'post', 'list', 'post-title'])

const baseUrl = import.meta.env.BASE_URL || '/'
const asset = (name) => `${baseUrl}blog/${name}.webp`

const frameRef = ref(null)
const heroRef = ref(null)
const archiveRef = ref(null)
const backgroundRef = ref(null)
const archiveLinkRef = ref(null)

const { isArchiveActive, hasVisited, isPosterReady, enter, leave, openArchive, backToPoster, handleReducedMotionChange } =
  useBlogPoster({ frameRef, heroRef, archiveRef, backgroundRef, archiveLinkRef, props, emit })

watch(
  () => props.active,
  (active) => {
    if (active) {
      void enter()
    } else {
      leave()
    }
  },
  { immediate: true }
)

watch(() => props.reduced, handleReducedMotionChange)

defineExpose({ backToPoster, openArchive })
</script>

<style lang="scss" scoped>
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

  :deep(.icp-footer) {
    opacity: var(--poster-copy-opacity, 1);
  }
}

.blog-poster--ready {
  opacity: 1;
}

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

  &[data-layer='b'] {
    mask-image: linear-gradient(#000 88%, transparent 97%);
  }
}

.blog-poster__copy {
  position: absolute;
  z-index: 2;
  top: 49%;
  left: max(7vw, env(safe-area-inset-left));
  transform: translateY(-50%);
  opacity: var(--poster-copy-opacity, 1);

  h1 {
    margin: 0 0 clamp(27px, 5vh, 54px);
    color: #faf4e7;
    font: 400 clamp(5rem, min(13.5vw, 23vh), 13rem) / 0.84 Georgia, 'Times New Roman', serif;
    letter-spacing: -0.087em;
    text-shadow: 0 6px 32px rgb(13 17 36 / 30%);
  }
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

  &:hover {
    border-color: #fff0d6;
    background: #fff0d6;
  }

  &:focus-visible {
    outline: 2px solid #fff0d6;
    outline-offset: 5px;
  }
}

.blog-archive {
  z-index: 3;
  background: rgb(12 14 32 / calc(var(--archive-progress, 0) * 0.94));
  visibility: var(--archive-visibility, hidden);
}

@media (max-width: 760px) and (orientation: portrait) {
  .blog-poster__art {
    top: clamp(12px, 5.3dvh, 52px);
    right: -0.6vw;
    bottom: auto;
    width: min(168vw, 130dvh);
  }

  .blog-poster__character[data-layer='d'] {
    mask-image: linear-gradient(#000 83%, transparent 100%);
  }

  .blog-poster__copy {
    top: auto;
    bottom: max(9.5dvh, 32px, calc(env(safe-area-inset-bottom) + 24px));
    transform: none;

    h1 {
      margin-bottom: clamp(22px, 4dvh, 34px);
      font-size: clamp(5rem, 24vw, 9rem);
    }
  }
}
</style>
