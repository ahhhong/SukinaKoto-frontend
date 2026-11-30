<template>
  <div>
    <div v-if="categories.length" class="blog__categories" role="group" aria-label="按分类筛选">
      <button
        type="button"
        class="blog__category"
        :class="{ 'blog__category--active': !categoryId }"
        :aria-pressed="!categoryId ? 'true' : 'false'"
        @click="$emit('select-category', null)"
      >
        全部
      </button>
      <button
        v-for="cat in categories"
        :key="cat.id"
        type="button"
        class="blog__category"
        :class="{ 'blog__category--active': categoryId === cat.id }"
        :aria-pressed="categoryId === cat.id ? 'true' : 'false'"
        @click="$emit('select-category', cat.id)"
      >
        {{ cat.name }}
      </button>
    </div>

    <div v-if="loading" class="blog__skeleton-wrap" role="status">
      <span class="sr-only">正在加载…</span>
      <ul class="blog__posts" aria-hidden="true">
        <li v-for="placeholder in skeletonItems" :key="placeholder" class="blog__post blog__post--skeleton">
          <div class="blog__cover blog__skeleton-block"></div>
          <div class="blog__post-copy">
            <span class="blog__skeleton-line blog__skeleton-line--meta"></span>
            <span class="blog__skeleton-line blog__skeleton-line--title"></span>
            <span class="blog__skeleton-line blog__skeleton-line--full"></span>
            <span class="blog__skeleton-line blog__skeleton-line--short"></span>
          </div>
        </li>
      </ul>
    </div>

    <div v-else-if="error" class="blog__empty">
      <p role="alert">{{ error }}</p>
      <button type="button" class="blog__action-btn" @click="$emit('retry')">重试</button>
    </div>

    <div v-else-if="!postList.length" class="blog__empty">
      <el-empty description="暂无文章" :image-size="72" />
    </div>

    <template v-else>
      <ul class="blog__posts" role="list">
        <li v-for="item in postList" :key="item.id" class="blog__post">
          <div
            class="blog__cover"
            :class="{ 'blog__cover--blank': !item.coverUrl || failedCovers.has(item.coverUrl) }"
            aria-hidden="true"
          >
            <img
              v-if="item.coverUrl && !failedCovers.has(item.coverUrl)"
              :src="item.coverUrl"
              alt=""
              loading="lazy"
              decoding="async"
              @error="handleCoverError(item.coverUrl)"
            />
            <span v-else>{{ item.title }}</span>
          </div>
          <div class="blog__post-copy">
            <p class="blog__meta">
              <span v-if="item.isTop" class="blog__badge">置顶</span>
              <span>{{ item.categoryName }}</span>
              <time :datetime="item.publishedAt">{{ formatDisplayDate(item.publishedAt) }}</time>
              <span v-if="item.viewCount != null">{{ formatCount(item.viewCount) }} 次阅读</span>
            </p>
            <h3 class="blog__post-title">
              <button type="button" :data-post-id="item.id" @click="$emit('open-post', item.id)">
                <span class="blog__post-title-text">{{ item.title }}</span>
              </button>
            </h3>
            <p v-if="item.summary" class="blog__summary">{{ item.summary }}</p>
            <span class="blog__read" aria-hidden="true">阅读文章 <span>↗</span></span>
          </div>
        </li>
      </ul>

      <nav v-if="total > pageSize" class="blog__pagination" aria-label="文章分页">
        <button
          type="button"
          class="blog__action-btn"
          :disabled="pageNum <= 1"
          @click="$emit('change-page', pageNum - 1)"
        >
          上一页
        </button>
        <span>{{ pageNum }} / {{ totalPages }}</span>
        <button
          type="button"
          class="blog__action-btn"
          :disabled="pageNum >= totalPages"
          @click="$emit('change-page', pageNum + 1)"
        >
          下一页
        </button>
      </nav>
    </template>
  </div>
</template>

<script setup>
import { computed, reactive, watch } from 'vue'
import { formatDisplayDate } from '@/utils/date'

const props = defineProps({
  categories: { type: Array, default: () => [] },
  categoryId: { type: String, default: null },
  postList: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  pageNum: { type: Number, default: 1 },
  pageSize: { type: Number, default: 12 },
  total: { type: Number, default: 0 }
})

defineEmits(['select-category', 'open-post', 'change-page', 'retry'])

const skeletonItems = ['sk-1', 'sk-2', 'sk-3', 'sk-4', 'sk-5', 'sk-6']
const failedCovers = reactive(new Set())
const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))

function formatCount(value) {
  const num = Number(value)
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : value
}

function handleCoverError(url) {
  failedCovers.add(url)
}

watch(
  () => props.postList,
  () => {
    failedCovers.clear()
  }
)
</script>

<style lang="scss" scoped>
@use '@/styles/blog-archive.scss';

.blog__empty {
  display: grid;
  align-content: center;
  justify-items: center;
  min-height: 48vh;
  gap: 12px;
  color: var(--hong-blog-muted);
}

.blog__action-btn {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0 14px;
  border: 1px solid var(--hong-blog-line);
  background: transparent;
  color: var(--hong-blog-muted);
  font: 500 0.8125rem/1.4 system-ui, sans-serif;
  cursor: pointer;

  &:not(:disabled):hover {
    border-color: var(--hong-blog-accent);
    color: var(--hong-blog-accent);
  }

  &:disabled {
    opacity: 0.45;
    cursor: default;
  }
}
</style>
