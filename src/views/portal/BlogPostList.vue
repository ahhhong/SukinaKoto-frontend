<template>
  <div
    ref="stageRef"
    class="blog-list-stage"
    :class="{ 'blog-list-stage--grid': viewMode === 'grid', 'blog-list-stage--switching': viewTransitioning }"
  >
    <BlogPostToolbar
      :categories="categories"
      :category-id="categoryId"
      :search-query="searchQuery"
      :view-mode="viewMode"
      :disabled="viewTransitioning"
      @select-category="$emit('select-category', $event)"
      @update:search-query="$emit('update:searchQuery', $event)"
      @update:view-mode="$emit('update:viewMode', $event)"
    />

    <div class="blog-stage-body" :class="{ 'blog-stage-body--rail': viewMode === 'rail' }">
      <div v-if="loading" class="blog-rail__viewport" role="status">
        <span class="sr-only">正在加载…</span>
        <ul class="blog-rail__track" aria-hidden="true">
          <li
            v-for="sk in skeletonSlots"
            :key="sk.id"
            class="blog-rail__item blog-rail__item--skeleton"
            :class="getSlotClasses(sk.offset)"
            :style="{ '--card-offset': sk.offset }"
          >
            <div class="blog-card__header">
              <span class="blog__skeleton-line blog__skeleton-line--title"></span>
            </div>
            <div class="blog-card__media blog__skeleton-block"></div>
          </li>
        </ul>
      </div>

      <div v-else-if="error" class="blog__empty">
        <p role="alert">{{ error }}</p>
        <button type="button" class="blog__action-btn" @click="$emit('retry')">重试</button>
      </div>

      <div v-else-if="!filteredPosts.length" class="blog__empty">
        <template v-if="normalizedQuery">
          <p>未找到与“{{ searchQuery.trim() }}”相关的文章</p>
          <button type="button" class="blog__action-btn" @click="$emit('update:searchQuery', '')">清空搜索</button>
        </template>
        <el-empty v-else description="暂无文章" :image-size="72" />
      </div>

      <BlogPostGrid
        v-else-if="viewMode === 'grid'"
        :post-list="filteredPosts"
        :failed-covers="failedCovers"
        :has-more="hasMore && !normalizedQuery"
        :loading-more="loadingMore"
        @open-post="handleOpenPostSafe"
        @cover-error="handleCoverError"
        @load-more="$emit('load-more')"
      />

      <div v-else class="blog-rail">
        <div
          class="blog-rail__viewport"
          @touchstart.passive="handleTouchStart"
          @touchmove="handleTouchMove"
          @touchend="handleTouchEnd"
          @touchcancel="handleTouchEnd"
        >
          <ul
            :key="trackKey"
            class="blog-rail__track"
            :class="{ 'blog-rail__track--dragging': isDragging }"
            :style="{ '--drag-offset': `${dragOffset}px` }"
            role="list"
          >
            <li
              v-for="entry in visibleSlots"
              :key="`${entry.slot}-${entry.item.id}`"
              class="blog-rail__item"
              :class="[getSlotClasses(entry.offset), `blog-card--tone-${entry.realIndex % 3}`]"
              :style="{ '--card-offset': entry.offset }"
              :aria-current="entry.offset === 0 ? 'true' : undefined"
              @click="handleSafeSlotClick(entry)"
            >
              <div class="blog-card__header">
                <h3 class="blog__post-title">
                  <button
                    type="button"
                    :data-post-id="entry.offset === 0 ? entry.item.id : undefined"
                    :tabindex="entry.offset === 0 ? 0 : -1"
                    :disabled="viewTransitioning"
                    :aria-label="entry.offset === 0 ? `阅读文章：${entry.item.title}` : `居中查看：${entry.item.title}`"
                    @click.stop="handleSafeSlotClick(entry)"
                  >
                    <span class="blog__post-title-text">{{ entry.item.title }}</span>
                  </button>
                </h3>
              </div>

              <div
                class="blog-card__media"
                :class="{ 'blog-card__media--blank': !hasValidCover(entry.item) }"
                aria-hidden="true"
              >
                <template v-if="hasValidCover(entry.item)">
                  <img
                    class="blog-card__backdrop"
                    :src="entry.item.coverUrl"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable="false"
                  />
                  <img
                    class="blog-card__img"
                    :src="entry.item.coverUrl"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    draggable="false"
                    @error="handleCoverError(entry.item.coverUrl)"
                  />
                </template>
              </div>

              <Transition name="blog-details-fade">
                <div v-if="entry.offset === 0" class="blog-card__details">
                  <p class="blog__meta">
                    <span v-if="entry.item.isTop" class="blog__badge">置顶</span>
                    <span>{{ entry.item.categoryName }}</span>
                    <time :datetime="entry.item.publishedAt">{{ formatDisplayDate(entry.item.publishedAt) }}</time>
                    <span v-if="entry.item.viewCount != null">{{ formatCount(entry.item.viewCount) }} 次阅读</span>
                  </p>
                  <p v-if="entry.item.summary" class="blog__summary">{{ entry.item.summary }}</p>
                  <span class="blog__read" aria-hidden="true">点击阅读文章 <span>↗</span></span>
                </div>
              </Transition>
            </li>
          </ul>
        </div>

        <nav class="blog-rail__controls" aria-label="文章循环浏览控制">
          <button
            type="button"
            class="blog-rail__arrow"
            aria-label="上一篇文章"
            :disabled="!canLoop || viewTransitioning"
            @click="goPrev"
          >
            ←
          </button>

          <div class="blog-rail__status">
            <div v-if="filteredPosts.length <= 14" class="blog-rail__dots" role="tablist" aria-label="文章位置指示">
              <button
                v-for="(item, index) in filteredPosts"
                :key="item.id"
                type="button"
                class="blog-rail__dot"
                :class="{ 'blog-rail__dot--active': index === activeIndex }"
                :disabled="viewTransitioning"
                :aria-label="`切换到第 ${index + 1} 篇：${item.title}`"
                :aria-selected="index === activeIndex ? 'true' : 'false'"
                @click="goToRealIndex(index)"
              ></button>
            </div>
            <div v-else class="blog-rail__meter" aria-hidden="true">
              <span class="blog-rail__meter-fill" :style="{ width: `${progressPercent}%` }"></span>
            </div>

            <p class="blog-rail__hint">
              <span class="blog-rail__counter">{{ formattedCurrent }} / {{ formattedTotal }}</span>
              <span class="blog-rail__hint-sep" aria-hidden="true">·</span>
              <span>{{ loadingMore ? '正在加载更多文章…' : '循环滚轮或点击滚动，点击居中文章阅读' }}</span>
            </p>
          </div>

          <button
            type="button"
            class="blog-rail__arrow"
            aria-label="下一篇文章"
            :disabled="!canLoop || viewTransitioning"
            @click="goNext"
          >
            →
          </button>
        </nav>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useLinearBlogRail } from '@/composables/useLinearBlogRail'
import { formatDisplayDate } from '@/utils/date'
import BlogPostGrid from '@/views/portal/BlogPostGrid.vue'
import BlogPostToolbar from '@/views/portal/BlogPostToolbar.vue'

const props = defineProps({
  active: { type: Boolean, default: false },
  categories: { type: Array, default: () => [] },
  categoryId: { type: String, default: null },
  postList: { type: Array, default: () => [] },
  focusedPostId: { type: String, default: null },
  viewMode: { type: String, default: 'rail' },
  viewTransitioning: { type: Boolean, default: false },
  searchQuery: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false },
  hasMore: { type: Boolean, default: false },
  error: { type: String, default: '' },
  total: { type: Number, default: 0 }
})

const emit = defineEmits([
  'select-category',
  'open-post',
  'focus-change',
  'load-more',
  'update:viewMode',
  'update:searchQuery',
  'retry'
])

const stageRef = ref(null)
const skeletonSlots = [
  { id: 'sk-left', offset: -1 },
  { id: 'sk-center', offset: 0 },
  { id: 'sk-right', offset: 1 }
]
const failedCovers = reactive(new Set())

const normalizedQuery = computed(() => props.searchQuery.trim().toLowerCase())

const filteredPosts = computed(() => {
  const keyword = normalizedQuery.value
  if (!keyword) {
    return props.postList
  }
  return props.postList.filter((item) => {
    const title = String(item.title || '').toLowerCase()
    const summary = String(item.summary || '').toLowerCase()
    const category = String(item.categoryName || '').toLowerCase()
    return title.includes(keyword) || summary.includes(keyword) || category.includes(keyword)
  })
})

const {
  activeIndex,
  canLoop,
  visibleSlots,
  trackKey,
  dragOffset,
  isDragging,
  goToRealIndex,
  goPrev,
  goNext,
  handleSlotClick,
  handleWheel,
  handleTouchStart,
  handleTouchMove,
  handleTouchEnd,
  handleKeydown
} = useLinearBlogRail({
  getPostList: () => filteredPosts.value,
  getFocusedPostId: () => props.focusedPostId,
  isActive: () => props.active && props.viewMode === 'rail' && !props.viewTransitioning && !props.loading && !props.error,
  isArchiveVisible: () => props.active,
  hasMore: () => props.hasMore && !normalizedQuery.value,
  onOpenPost: (id) => emit('open-post', id),
  onFocusChange: (id) => emit('focus-change', id),
  onReachEnd: () => emit('load-more')
})

function handleSafeSlotClick(entry) {
  if (props.viewTransitioning) {
    return
  }
  handleSlotClick(entry)
}

function handleOpenPostSafe(id) {
  if (props.viewTransitioning) {
    return
  }
  emit('open-post', id)
}

const displayTotal = computed(() =>
  normalizedQuery.value ? filteredPosts.value.length : Math.max(props.total, filteredPosts.value.length)
)
const formattedCurrent = computed(() => String(activeIndex.value + 1).padStart(2, '0'))
const formattedTotal = computed(() => String(displayTotal.value).padStart(2, '0'))
const progressPercent = computed(() => {
  if (filteredPosts.value.length <= 1) {
    return 100
  }
  return ((activeIndex.value + 1) / filteredPosts.value.length) * 100
})

function hasValidCover(item) {
  return Boolean(item.coverUrl && !failedCovers.has(item.coverUrl))
}

function getSlotClasses(offset) {
  const distance = Math.abs(offset)
  return {
    'blog-rail__item--active': distance === 0,
    'blog-rail__item--adjacent': distance === 1,
    'blog-rail__item--far': distance === 2,
    'blog-rail__item--outer': distance === 3,
    'blog-rail__item--edge': distance >= 4
  }
}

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

defineExpose({ handleWheel, handleKeydown, getStageElement: () => stageRef.value })
</script>

<style lang="scss" scoped>
@use '@/styles/blog-archive.scss';
</style>
