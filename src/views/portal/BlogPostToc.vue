<template>
  <details v-if="mode === 'mobile' && items.length >= 3" ref="mobileRef" class="blog__toc-mobile">
    <summary>文章目录</summary>
    <ol class="blog__toc-list">
      <li v-for="item in items" :key="item.id" :class="{ 'blog__toc-item--sub': item.level === 3 }">
        <button
          type="button"
          class="blog__toc-btn"
          :class="{ 'blog__toc-btn--active': activeId === item.id }"
          @click="handleSelect(item.id)"
        >
          {{ item.text }}
        </button>
      </li>
    </ol>
  </details>

  <aside v-else-if="mode === 'rail' && items.length >= 3" class="blog__toc-rail" aria-label="文章目录">
    <p class="blog__toc-heading">目录</p>
    <ol class="blog__toc-list">
      <li v-for="item in items" :key="item.id" :class="{ 'blog__toc-item--sub': item.level === 3 }">
        <button
          type="button"
          class="blog__toc-btn"
          :class="{ 'blog__toc-btn--active': activeId === item.id }"
          @click="handleSelect(item.id)"
        >
          {{ item.text }}
        </button>
      </li>
    </ol>
  </aside>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  items: { type: Array, default: () => [] },
  activeId: { type: String, default: '' },
  mode: { type: String, default: 'rail' }
})

const emit = defineEmits(['select'])

const mobileRef = ref(null)

function handleSelect(id) {
  if (props.mode === 'mobile' && mobileRef.value) {
    mobileRef.value.open = false
  }
  emit('select', id)
}
</script>

<style lang="scss" scoped>
.blog__toc-rail {
  display: none;
}

.blog__toc-mobile {
  margin: 0 0 22px;
  padding: 10px 14px;
  border: 1px solid var(--hong-blog-line);
  background: #14182e;

  summary {
    color: #ccd5f5;
    font: 600 0.875rem/1.5 system-ui, sans-serif;
    cursor: pointer;
  }
}

.blog__toc-heading {
  margin: 0 0 10px;
  color: #ccd5f5;
  font: 600 0.8125rem/1.4 system-ui, sans-serif;
  letter-spacing: 0.04em;
}

.blog__toc-list {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 4px;
}

.blog__toc-rail .blog__toc-list {
  margin-top: 0;
}

.blog__toc-item--sub {
  padding-left: 12px;
}

.blog__toc-btn {
  width: 100%;
  padding: 4px 8px;
  border: 0;
  border-left: 2px solid transparent;
  background: transparent;
  color: var(--hong-blog-muted);
  font: 450 0.8125rem/1.45 system-ui, sans-serif;
  text-align: left;
  cursor: pointer;
  transition: color 160ms ease, border-color 160ms ease;

  &:hover {
    color: var(--hong-blog-ink);
  }

  &:focus-visible {
    outline: 2px solid var(--hong-blog-accent);
    outline-offset: -2px;
  }
}

.blog__toc-btn--active {
  border-left-color: var(--hong-blog-accent);
  color: var(--hong-blog-accent);
}

@media (min-width: 1180px) {
  .blog__toc-mobile {
    display: none;
  }

  .blog__toc-rail {
    display: block;
    position: sticky;
    top: 22px;
    max-height: calc(100dvh - 120px);
    overflow-y: auto;
    padding: 22px 0 12px;
  }
}
</style>
