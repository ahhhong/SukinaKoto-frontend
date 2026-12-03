<template>
  <div class="blog__toolbar">
    <div v-if="categories.length" class="blog__categories" role="group" aria-label="按分类筛选">
      <button
        type="button"
        class="blog__category"
        :class="{ 'blog__category--active': !categoryId }"
        :aria-pressed="!categoryId ? 'true' : 'false'"
        :disabled="disabled"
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
        :disabled="disabled"
        @click="$emit('select-category', cat.id)"
      >
        {{ cat.name }}
      </button>
    </div>

    <div class="blog__tools">
      <label class="blog__search">
        <svg class="blog__search-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="9" cy="9" r="6" stroke="currentColor" stroke-width="1.6" />
          <path d="M13.6 13.6L17.5 17.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        </svg>
        <input
          :value="searchQuery"
          type="search"
          class="blog__search-input"
          placeholder="搜索文章标题或摘要…"
          aria-label="搜索文章"
          :disabled="disabled"
          @input="$emit('update:searchQuery', $event.target.value)"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="blog__search-clear"
          aria-label="清空搜索"
          :disabled="disabled"
          @click="$emit('update:searchQuery', '')"
        >
          ×
        </button>
      </label>

      <div class="blog__view-switch" role="group" aria-label="切换展示方式">
        <button
          type="button"
          class="blog__view-btn"
          :class="{ 'blog__view-btn--active': viewMode === 'rail' }"
          :aria-pressed="viewMode === 'rail' ? 'true' : 'false'"
          :disabled="disabled"
          @click="$emit('update:viewMode', 'rail')"
        >
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="1.5" y="4" width="3" height="8" rx="0.8" stroke="currentColor" stroke-width="1.3" />
            <rect x="6" y="2.5" width="4" height="11" rx="0.8" stroke="currentColor" stroke-width="1.4" />
            <rect x="11.5" y="4" width="3" height="8" rx="0.8" stroke="currentColor" stroke-width="1.3" />
          </svg>
          <span>线性</span>
        </button>
        <button
          type="button"
          class="blog__view-btn"
          :class="{ 'blog__view-btn--active': viewMode === 'grid' }"
          :aria-pressed="viewMode === 'grid' ? 'true' : 'false'"
          :disabled="disabled"
          @click="$emit('update:viewMode', 'grid')"
        >
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="5" height="5" rx="0.8" stroke="currentColor" stroke-width="1.3" />
            <rect x="9" y="2" width="5" height="5" rx="0.8" stroke="currentColor" stroke-width="1.3" />
            <rect x="2" y="9" width="5" height="5" rx="0.8" stroke="currentColor" stroke-width="1.3" />
            <rect x="9" y="9" width="5" height="5" rx="0.8" stroke="currentColor" stroke-width="1.3" />
          </svg>
          <span>平铺</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  categories: { type: Array, default: () => [] },
  categoryId: { type: String, default: null },
  searchQuery: { type: String, default: '' },
  viewMode: { type: String, default: 'rail' },
  disabled: { type: Boolean, default: false }
})

defineEmits(['select-category', 'update:searchQuery', 'update:viewMode'])
</script>

<style lang="scss" scoped>
.blog__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  width: min(88vw, 1140px);
  margin-inline: auto;
  padding: 4px 0 10px;
  opacity: var(--archive-progress, 1);
}

.blog__categories {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.blog__category {
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid var(--hong-blog-line);
  background: transparent;
  color: var(--hong-blog-muted);
  font: 500 0.8125rem/1.4 system-ui, sans-serif;
  cursor: pointer;
  transition: color 180ms ease, border-color 180ms ease, background-color 180ms ease;

  &:hover:not(:disabled) {
    color: var(--hong-blog-accent);
    border-color: rgb(196 155 255 / 60%);
  }

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--hong-blog-accent);
    outline-offset: -2px;
  }
}

.blog__category--active {
  border-color: var(--hong-blog-accent);
  background: rgb(196 155 255 / 12%);
  color: var(--hong-blog-accent);
}

.blog__tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}

.blog__search {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: clamp(190px, 24vw, 276px);
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--hong-blog-line);
  border-radius: 4px;
  background: rgb(18 22 44 / 72%);
  color: var(--hong-blog-muted);
  transition: border-color 180ms ease, box-shadow 180ms ease;

  &:focus-within {
    border-color: var(--hong-blog-accent);
    box-shadow: 0 0 0 2px rgb(196 155 255 / 14%);
    color: var(--hong-blog-ink);
  }
}

.blog__search-icon {
  flex: none;
  width: 15px;
  height: 15px;
  margin-right: 7px;
  opacity: 0.78;
}

.blog__search-input {
  flex: 1;
  min-width: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--hong-blog-ink);
  font: 400 0.8125rem/1.4 system-ui, sans-serif;
  outline: none;

  &::placeholder {
    color: rgb(181 189 215 / 62%);
  }

  &::-webkit-search-cancel-button {
    appearance: none;
  }
}

.blog__search-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 20px;
  height: 20px;
  margin-left: 4px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--hong-blog-muted);
  font: 500 1rem/1 system-ui, sans-serif;
  cursor: pointer;

  &:hover:not(:disabled) {
    color: var(--hong-blog-accent);
  }

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }
}

.blog__view-switch {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--hong-blog-line);
  border-radius: 4px;
  overflow: hidden;
  background: rgb(18 22 44 / 72%);
}

.blog__view-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 11px;
  border: 0;
  background: transparent;
  color: var(--hong-blog-muted);
  font: 500 0.8125rem/1 system-ui, sans-serif;
  cursor: pointer;
  transition: color 180ms ease, background-color 180ms ease;

  svg {
    width: 14px;
    height: 14px;
  }

  & + & {
    border-left: 1px solid var(--hong-blog-line);
  }

  &:hover:not(:disabled) {
    color: var(--hong-blog-accent);
  }

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--hong-blog-accent);
    outline-offset: -2px;
  }
}

.blog__view-btn--active {
  background: rgb(196 155 255 / 15%);
  color: var(--hong-blog-accent);
}

@media (max-width: 900px) {
  .blog__toolbar {
    width: min(90vw, 720px);
  }
}

@media (max-width: 640px) {
  .blog__toolbar {
    width: min(calc(100% - 32px), 440px);
  }

  .blog__tools {
    width: 100%;
    margin-left: 0;
  }

  .blog__search {
    flex: 1;
    width: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .blog__category,
  .blog__search,
  .blog__view-btn {
    transition: none;
  }
}
</style>
