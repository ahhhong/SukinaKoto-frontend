<template>
  <div class="blog-grid-wrap">
    <ul class="blog-grid" role="list">
      <li
        v-for="(item, index) in postList"
        :key="item.id"
        class="blog-grid__card"
        :class="`blog-card--tone-${index % 3}`"
        @click="$emit('open-post', item.id)"
      >
        <div class="blog-card__header">
          <h3 class="blog__post-title">
            <button
              type="button"
              :data-post-id="item.id"
              :aria-label="`阅读文章：${item.title}`"
              @click.stop="$emit('open-post', item.id)"
            >
              <span class="blog__post-title-text">{{ item.title }}</span>
            </button>
          </h3>
        </div>

        <div
          class="blog-card__media"
          :class="{ 'blog-card__media--blank': !hasValidCover(item) }"
          aria-hidden="true"
        >
          <template v-if="hasValidCover(item)">
            <img class="blog-card__backdrop" :src="item.coverUrl" alt="" loading="lazy" decoding="async" draggable="false" />
            <img
              class="blog-card__img"
              :src="item.coverUrl"
              alt=""
              loading="lazy"
              decoding="async"
              draggable="false"
              @error="$emit('cover-error', item.coverUrl)"
            />
          </template>
        </div>

        <div class="blog-card__details">
          <p class="blog__meta">
            <span v-if="item.isTop" class="blog__badge">置顶</span>
            <span>{{ item.categoryName }}</span>
            <time :datetime="item.publishedAt">{{ formatDisplayDate(item.publishedAt) }}</time>
            <span v-if="item.viewCount != null">{{ formatCount(item.viewCount) }} 次阅读</span>
          </p>
          <p v-if="item.summary" class="blog__summary">{{ item.summary }}</p>
          <span class="blog__read" aria-hidden="true">点击阅读文章 <span>↗</span></span>
        </div>
      </li>
    </ul>

    <div v-if="hasMore" class="blog-grid__more">
      <button type="button" class="blog__action-btn" :disabled="loadingMore" @click="$emit('load-more')">
        {{ loadingMore ? '正在加载更多…' : '加载更多文章' }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { formatDisplayDate } from '@/utils/date'

const props = defineProps({
  postList: { type: Array, default: () => [] },
  failedCovers: { type: Object, required: true },
  hasMore: { type: Boolean, default: false },
  loadingMore: { type: Boolean, default: false }
})

defineEmits(['open-post', 'cover-error', 'load-more'])

function hasValidCover(item) {
  return Boolean(item.coverUrl && !props.failedCovers.has(item.coverUrl))
}

function formatCount(value) {
  const num = Number(value)
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : value
}
</script>

<style lang="scss" scoped>
@use '@/styles/blog-archive.scss';
</style>
