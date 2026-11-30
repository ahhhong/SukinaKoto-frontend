<template>
  <div v-if="loading" class="blog__article blog__article--skeleton" role="status">
    <span class="sr-only">正在加载…</span>
    <div aria-hidden="true">
      <span class="blog__skeleton-line blog__skeleton-line--meta"></span>
      <span class="blog__skeleton-line blog__skeleton-line--heading"></span>
      <span class="blog__skeleton-line blog__skeleton-line--full"></span>
      <span class="blog__skeleton-line blog__skeleton-line--full"></span>
      <span class="blog__skeleton-line blog__skeleton-line--medium"></span>
      <span class="blog__skeleton-line blog__skeleton-line--full"></span>
      <span class="blog__skeleton-line blog__skeleton-line--short"></span>
    </div>
  </div>

  <div v-else-if="error" class="blog__empty">
    <p role="alert">{{ error }}</p>
    <button type="button" class="blog__retry-btn" @click="$emit('retry')">重试</button>
  </div>

  <div v-else-if="post" class="blog__detail-layout" :class="{ 'blog__detail-layout--toc': toc.length >= 3 }">
    <article class="blog__article">
      <header>
        <p class="blog__meta">
          <span v-if="post.isTop" class="blog__badge">置顶</span>
          <span>{{ post.categoryName }}</span>
          <time :datetime="post.publishedAt">{{ formatDisplayDate(post.publishedAt) }}</time>
          <span>约 {{ readingMinutes }} 分钟</span>
          <span v-if="post.viewCount != null">{{ formatCount(post.viewCount) }} 次阅读</span>
        </p>
        <h3 ref="titleRef" class="blog__article-title" tabindex="-1">{{ post.title }}</h3>
      </header>

      <BlogPostToc :items="toc" :active-id="activeHeadingId" mode="mobile" @select="$emit('select-heading', $event)" />

      <!-- 正文已通过 markdown-it(html:false) + DOMPurify 过滤并校验链接协议 -->
      <div ref="markdownRef" class="blog__markdown" @click="$emit('markdown-click', $event)" v-html="renderedHtml"></div>

      <section v-if="post.attachments?.length" class="blog__attachments" aria-labelledby="blog-attachments">
        <h4 id="blog-attachments">附件</h4>
        <ul>
          <li v-for="attachment in post.attachments" :key="attachment.id">
            <a v-if="isSafeUrl(attachment.url)" :href="attachment.url" download>{{ attachment.fileName }}</a>
            <span v-else>{{ attachment.fileName }}</span>
            <span v-if="attachment.fileSize != null" class="blog__attachment-size">
              {{ formatFileSize(attachment.fileSize) }}
            </span>
          </li>
        </ul>
      </section>

      <nav v-if="adjacentPosts.prev || adjacentPosts.next" class="blog__neighbors" aria-label="文章导航">
        <button
          v-if="adjacentPosts.prev"
          type="button"
          class="blog__neighbor"
          @click="$emit('open-neighbor', adjacentPosts.prev.id)"
        >
          <span class="blog__neighbor-label">← 上一篇</span>
          <span class="blog__neighbor-title">{{ adjacentPosts.prev.title }}</span>
        </button>
        <div v-else class="blog__neighbor-placeholder" aria-hidden="true"></div>

        <button
          v-if="adjacentPosts.next"
          type="button"
          class="blog__neighbor blog__neighbor--next"
          @click="$emit('open-neighbor', adjacentPosts.next.id)"
        >
          <span class="blog__neighbor-label">下一篇 →</span>
          <span class="blog__neighbor-title">{{ adjacentPosts.next.title }}</span>
        </button>
      </nav>
    </article>

    <BlogPostToc :items="toc" :active-id="activeHeadingId" mode="rail" @select="$emit('select-heading', $event)" />
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { formatDisplayDate } from '@/utils/date'
import { isSafeUrl } from '@/utils/sanitize'
import BlogPostToc from '@/views/portal/BlogPostToc.vue'

const props = defineProps({
  post: { type: Object, default: null },
  renderedHtml: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  toc: { type: Array, default: () => [] },
  activeHeadingId: { type: String, default: '' },
  adjacentPosts: { type: Object, default: () => ({ prev: null, next: null }) }
})

defineEmits(['retry', 'select-heading', 'open-neighbor', 'markdown-click'])

const titleRef = ref(null)
const markdownRef = ref(null)

const readingMinutes = computed(() => {
  const text = props.post?.contentMarkdown ?? ''
  if (!text) {
    return 1
  }
  const cjk = (text.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length
  const words = (text.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length
  return Math.max(1, Math.round(cjk / 400 + words / 200))
})

function formatCount(value) {
  const num = Number(value)
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : value
}

function formatFileSize(bytes) {
  let size = Number(bytes)
  if (!Number.isFinite(size)) {
    return ''
  }
  const units = ['B', 'KB', 'MB', 'GB']
  let unitIndex = 0
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex++
  }
  return `${size.toFixed(unitIndex ? 1 : 0)} ${units[unitIndex]}`
}

defineExpose({
  focusTitle: () => titleRef.value?.focus({ preventScroll: true }),
  getMarkdownElement: () => markdownRef.value
})
</script>

<style lang="scss" scoped>
@use '@/styles/blog-archive.scss';

.blog__detail-layout,
.blog__article--skeleton {
  width: min(89vw, 760px);
  margin-inline: auto;
}

.blog__article {
  min-width: 0;
  padding: 22px 0;
  overflow-wrap: anywhere;
}

.blog__article-title {
  margin: 0 0 24px;
  font: 500 clamp(1.65rem, 3.4vw, 2.5rem) / 1.2 Georgia, 'Noto Serif SC', 'Songti SC', SimSun, serif;

  &:focus {
    outline: none;
  }
}

.blog__attachments {
  border-top: 1px solid var(--hong-blog-line);
  margin-top: 32px;
  padding-top: 8px;

  ul {
    padding-left: 18px;
  }

  li + li {
    margin-top: 6px;
  }

  a {
    color: var(--hong-blog-accent);
    text-underline-offset: 0.2em;
  }
}

.blog__attachment-size {
  margin-left: 10px;
  color: var(--hong-blog-muted);
  font: 500 0.75rem/1.4 ui-monospace, monospace;
}

.blog__neighbors {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 36px;
  padding-top: 24px;
  border-top: 1px solid var(--hong-blog-line);
}

.blog__neighbor {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border: 1px solid var(--hong-blog-line);
  background: #14182e;
  color: var(--hong-blog-ink);
  text-align: left;
  cursor: pointer;
  transition: border-color 180ms ease, background-color 180ms ease;

  &:hover {
    border-color: var(--hong-blog-accent);
    background: #191e38;

    .blog__neighbor-title {
      color: var(--hong-blog-accent);
    }
  }
}

.blog__neighbor--next {
  align-items: flex-end;
  text-align: right;
}

.blog__neighbor-label {
  color: var(--hong-blog-muted);
  font: 500 0.75rem/1.4 ui-monospace, system-ui, monospace;
}

.blog__neighbor-title {
  color: #f3e8ff;
  font: 500 0.95rem/1.4 Georgia, 'Noto Serif SC', 'Songti SC', SimSun, serif;
}

.blog__empty {
  display: grid;
  align-content: center;
  justify-items: center;
  min-height: 48vh;
  gap: 12px;
  color: var(--hong-blog-muted);
}

.blog__retry-btn {
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid var(--hong-blog-line);
  background: transparent;
  color: var(--hong-blog-muted);
  cursor: pointer;

  &:hover {
    border-color: var(--hong-blog-accent);
    color: var(--hong-blog-accent);
  }
}

@media (min-width: 1180px) {
  .blog__detail-layout--toc {
    width: min(90vw, 1020px);
    display: grid;
    grid-template-columns: minmax(0, 740px) 220px;
    gap: 48px;
    align-items: start;
  }
}

@media (max-width: 540px) {
  .blog__detail-layout,
  .blog__article--skeleton {
    width: min(calc(100% - 36px), 380px);
  }

  .blog__neighbors {
    grid-template-columns: minmax(0, 1fr);
  }

  .blog__neighbor-placeholder {
    display: none;
  }

  .blog__neighbor--next {
    align-items: flex-start;
    text-align: left;
  }
}
</style>
