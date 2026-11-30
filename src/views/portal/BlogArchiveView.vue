<template>
  <div class="blog">
    <header class="blog__header">
      <h2 id="blog-heading">{{ demo ? '博客演示' : '文章归档' }}</h2>
      <div class="blog__actions">
        <a v-if="!demo && !selectedId" class="blog__demo-link" href="/blog/posts?blog=demo">查看演示</a>
        <button type="button" class="blog__back" :disabled="busy" @click="handleGoBack">
          {{ selectedId ? '返回文章列表' : '返回分类' }}
        </button>
      </div>
      <div v-if="selectedId && post" class="blog__progress" :style="{ '--progress': readProgress }" aria-hidden="true"></div>
    </header>

    <div
      ref="scrollerRef"
      class="blog__scroll"
      :class="{ 'blog__scroll--detail': Boolean(selectedId) }"
      tabindex="0"
      role="region"
      aria-labelledby="blog-heading"
      :aria-busy="isLoading"
      @scroll.passive="handleScroll"
    >
      <BlogPostDetail
        v-if="selectedId"
        ref="detailRef"
        :post="post"
        :rendered-html="renderedHtml"
        :loading="isLoading"
        :error="errorMessage"
        :toc="toc"
        :active-heading-id="activeHeadingId"
        :adjacent-posts="adjacentPosts"
        @retry="handleRetry"
        @select-heading="scrollToHeading"
        @open-neighbor="handleOpenNeighbor"
        @markdown-click="handleMarkdownClick"
      />
      <BlogPostList
        v-else
        :categories="categories"
        :category-id="categoryId"
        :post-list="postList"
        :loading="isLoading"
        :error="errorMessage"
        :page-num="pageNum"
        :page-size="PUBLIC_BLOG_PAGE_SIZE"
        :total="total"
        @select-category="handleSelectCategory"
        @open-post="handleRequestPost"
        @change-page="handleSelectPage"
        @retry="handleRetry"
      />

      <IcpFooter v-if="!isLoading" inline />
    </div>

    <button
      v-if="selectedId && showBackTop"
      type="button"
      class="blog__top"
      aria-label="回到顶部"
      @click="scrollToTop"
    >
      ↑ 顶部
    </button>

    <dialog
      ref="lightboxRef"
      class="blog__lightbox"
      aria-label="图片放大预览"
      @click="handleLightboxBackdropClick"
      @close="lightboxSrc = ''"
    >
      <img v-if="lightboxSrc" :src="lightboxSrc" :alt="lightboxAlt" class="blog__lightbox-img" />
      <button type="button" class="blog__lightbox-close" aria-label="关闭大图预览" @click="closeLightbox">关闭</button>
    </dialog>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useBlogArchive } from '@/composables/useBlogArchive'
import { useBlogMarkdown } from '@/composables/useBlogMarkdown'
import { useBlogReading } from '@/composables/useBlogReading'
import { PUBLIC_BLOG_PAGE_SIZE } from '@/constants/blog'
import IcpFooter from '@/components/IcpFooter.vue'
import BlogPostList from '@/views/portal/BlogPostList.vue'
import BlogPostDetail from '@/views/portal/BlogPostDetail.vue'

const props = defineProps({
  active: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  demo: { type: Boolean, default: false },
  reduced: { type: Boolean, default: false },
  postId: { type: String, default: null },
  categoryId: { type: String, default: null },
  listPage: { type: Number, default: 1 }
})

const emit = defineEmits(['back', 'post', 'list', 'post-title'])

const scrollerRef = ref(null)
const detailRef = ref(null)
const markdownElementRef = computed(() => detailRef.value?.getMarkdownElement() ?? null)

const markdown = useBlogMarkdown()
const reading = useBlogReading({ scrollerRef, markdownRef: markdownElementRef, reduced: () => props.reduced })
const {
  toc,
  activeHeadingId,
  readProgress,
  showBackTop,
  lightboxRef,
  lightboxSrc,
  lightboxAlt,
  syncReadingState,
  scrollToHeading,
  scrollToTop,
  closeLightbox,
  handleMarkdownClick
} = reading

const {
  categories,
  postList,
  total,
  pageNum,
  post,
  selectedId,
  isLoading,
  errorMessage,
  renderedHtml,
  adjacentPosts,
  handleRequestPost,
  handleOpenNeighbor,
  handleSelectCategory,
  handleSelectPage,
  handleRetry,
  handleGoBack
} = useBlogArchive({ props, emit, scrollerRef, detailRef, markdown, reading })

function handleScroll() {
  syncReadingState(Boolean(selectedId.value && post.value))
}

function handleLightboxBackdropClick(event) {
  if (event.target === lightboxRef.value) {
    closeLightbox()
  }
}
</script>

<style lang="scss" scoped>
.blog {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  padding-top: max(49px, calc(env(safe-area-inset-top) + 48px));
  color: var(--hong-blog-ink);
}

.blog__header {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  flex: none;
  gap: 2px 18px;
  width: min(82vw, 1040px);
  margin-inline: auto;
  padding-block: 2px 10px;

  h2 {
    margin: 0;
    font: 600 clamp(1.2rem, 2.5vw, 1.8rem) / 1.2 Georgia, 'Noto Serif SC', 'Songti SC', SimSun, serif;
  }
}

.blog__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
}

.blog__demo-link,
.blog__back {
  display: inline-flex;
  align-items: center;
  min-height: 42px;
  color: var(--hong-blog-muted);
  font: 500 0.8125rem/1.4 system-ui, sans-serif;

  &:hover {
    color: var(--hong-blog-accent);
  }
}

.blog__demo-link {
  text-underline-offset: 0.25em;
}

.blog__back {
  padding: 0 13px;
  border: 1px solid var(--hong-blog-line);
  background: transparent;
  cursor: pointer;

  &:not(:disabled):hover {
    border-color: var(--hong-blog-accent);
  }

  &:disabled {
    opacity: 0.45;
    cursor: default;
  }
}

.blog__progress {
  position: absolute;
  inset: auto 0 0;
  height: 2px;
  background: var(--hong-blog-accent);
  transform: scaleX(var(--progress, 0));
  transform-origin: left;
  pointer-events: none;
}

.blog__scroll {
  flex: 1;
  min-height: 0;
  overflow: hidden auto;
  padding-bottom: max(32px, env(safe-area-inset-bottom));
  color-scheme: dark;
  scrollbar-color: #4e5778 transparent;
}

.blog__scroll--detail {
  overscroll-behavior-y: contain;
}

.blog__top {
  position: absolute;
  right: max(20px, 4vw);
  bottom: max(20px, calc(env(safe-area-inset-bottom) + 18px));
  z-index: 2;
  min-height: 38px;
  padding: 0 13px;
  border: 1px solid var(--hong-blog-line);
  background: rgb(18 23 44 / 92%);
  color: #ccd5f5;
  font: 500 0.8125rem/1 system-ui, sans-serif;
  box-shadow: 0 8px 20px rgb(0 0 0 / 35%);
  cursor: pointer;

  &:hover {
    border-color: var(--hong-blog-accent);
    color: var(--hong-blog-accent);
  }
}

.blog__lightbox {
  max-width: min(92vw, 1280px);
  max-height: 90dvh;
  padding: 0;
  border: 1px solid var(--hong-blog-line);
  background: var(--hong-blog-bg);
  color: var(--hong-blog-ink);

  &::backdrop {
    background: rgb(6 8 18 / 84%);
  }
}

.blog__lightbox-img {
  display: block;
  max-width: min(92vw, 1280px);
  max-height: calc(90dvh - 2px);
  width: auto;
  height: auto;
  object-fit: contain;
}

.blog__lightbox-close {
  position: absolute;
  top: 10px;
  right: 10px;
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid var(--hong-blog-line);
  background: rgb(12 14 32 / 88%);
  color: var(--hong-blog-ink);
  font: 500 0.8125rem/1 system-ui, sans-serif;
  cursor: pointer;

  &:hover {
    border-color: var(--hong-blog-accent);
    color: var(--hong-blog-accent);
  }
}
</style>
