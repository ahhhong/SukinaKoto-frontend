<template>
  <!-- 归档与详情共用容器。返回按钮根据是否选中文章决定回到列表还是上一级分类。 -->
  <div class="blog">
    <header class="blog__header">
      <h2 id="blog-heading">{{ demo ? '博客演示' : '文章归档' }}</h2>
      <div class="blog__actions">
        <a v-if="!demo && !selectedId" class="blog__demo-link" href="?blog=demo#blog-content">查看演示</a>
        <button type="button" class="blog__back" :disabled="busy" @click="goBack">
          {{ selectedId ? '返回文章列表' : '返回分类' }}
        </button>
      </div>
      <div
        v-if="selectedId && post"
        class="blog__progress"
        :style="{ '--progress': readProgress }"
        aria-hidden="true"
      ></div>
    </header>

    <!-- 列表和详情使用独立的可聚焦滚动区。aria-busy 向辅助技术同步加载状态。 -->
    <div
      ref="scroller"
      class="blog__scroll"
      :class="{ 'blog__scroll--detail': selectedId }"
      tabindex="0"
      role="region"
      aria-labelledby="blog-heading"
      :aria-busy="loading"
      @scroll.passive="onScroll"
    >
      <!-- 分类筛选在归档列表态常驻，切换分类时不随骨架屏闪烁或丢失焦点。 -->
      <div
        v-if="!selectedId && categories.length"
        class="blog__categories"
        role="group"
        aria-label="按分类筛选"
      >
        <button
          type="button"
          class="blog__category"
          :class="{ 'blog__category--active': !categoryId }"
          :aria-pressed="!categoryId ? 'true' : 'false'"
          @click="selectCategory(null)"
        >全部</button>
        <button
          v-for="cat in categories"
          :key="cat.id"
          type="button"
          class="blog__category"
          :class="{ 'blog__category--active': categoryId === cat.id }"
          :aria-pressed="categoryId === cat.id ? 'true' : 'false'"
          @click="selectCategory(cat.id)"
        >{{ cat.name }}</button>
      </div>

      <!-- 列表骨架屏与详情骨架屏保留无障碍加载状态提示。 -->
      <div v-if="loading && !selectedId" class="blog__skeleton-wrap" role="status">
        <span class="blog__sr-only">正在加载…</span>
        <ul class="blog__posts" aria-hidden="true">
          <li v-for="n in 6" :key="n" class="blog__post blog__post--skeleton">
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

      <div v-else-if="loading && selectedId" class="blog__article blog__article--skeleton" role="status">
        <span class="blog__sr-only">正在加载…</span>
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
        <button type="button" class="blog__back" @click="retry">重试</button>
      </div>

      <div
        v-else-if="post"
        class="blog__detail-layout"
        :class="{ 'blog__detail-layout--toc': toc.length >= 3 }"
      >
        <article class="blog__article">
          <!-- 详情标题可以被程序聚焦。时间标签保留后端提供的 ISO 时间。 -->
          <header>
            <p class="blog__meta">
              <span v-if="post.isTop" class="blog__badge">置顶</span>
              <span>{{ post.categoryName }}</span>
              <time :datetime="post.publishedAt">{{ formatDate(post.publishedAt) }}</time>
              <span>约 {{ readingMinutes }} 分钟</span>
              <span v-if="post.viewCount != null">{{ post.viewCount }} 次阅读</span>
            </p>
            <h3 ref="articleTitle" class="blog__article-title" tabindex="-1">{{ post.title }}</h3>
          </header>

          <!-- 窄屏折叠目录：用 button + scrollIntoView 跳转，避免触发整页 hash 路由。 -->
          <details v-if="toc.length >= 3" ref="mobileToc" class="blog__toc-mobile">
            <summary>文章目录</summary>
            <ol class="blog__toc-list">
              <li
                v-for="item in toc"
                :key="item.id"
                :class="{ 'blog__toc-item--sub': item.level === 3 }"
              >
                <button
                  type="button"
                  class="blog__toc-btn"
                  :class="{ 'blog__toc-btn--active': activeHeadingId === item.id }"
                  @click="scrollToHeading(item.id, true)"
                >{{ item.text }}</button>
              </li>
            </ol>
          </details>

          <!-- 正文使用禁用原始 HTML 的 Markdown 渲染结果，统一委托复制和看图点击。 -->
          <div
            ref="markdownRoot"
            class="blog__markdown"
            v-html="renderedPost"
            @click="onMarkdownClick"
          ></div>

          <!-- 有附件时展示下载列表及格式化后的文件大小。 -->
          <section v-if="post.attachments?.length" class="blog__attachments" aria-labelledby="blog-attachments">
            <h4 id="blog-attachments">附件</h4>
            <ul>
              <li v-for="attachment in post.attachments" :key="attachment.id">
                <a :href="attachment.url" download>{{ attachment.fileName }}</a>
                <span v-if="attachment.fileSize != null" class="blog__attachment-size">
                  {{ formatSize(attachment.fileSize) }}
                </span>
              </li>
            </ul>
          </section>

          <!-- 上一篇 / 下一篇导航。 -->
          <nav
            v-if="adjacentPosts.prev || adjacentPosts.next"
            class="blog__neighbors"
            aria-label="文章导航"
          >
            <button
              v-if="adjacentPosts.prev"
              type="button"
              class="blog__neighbor"
              @click="navigateNeighbor(adjacentPosts.prev.id)"
            >
              <span class="blog__neighbor-label">← 上一篇</span>
              <span class="blog__neighbor-title">{{ adjacentPosts.prev.title }}</span>
            </button>
            <div v-else class="blog__neighbor-placeholder" aria-hidden="true"></div>

            <button
              v-if="adjacentPosts.next"
              type="button"
              class="blog__neighbor blog__neighbor--next"
              @click="navigateNeighbor(adjacentPosts.next.id)"
            >
              <span class="blog__neighbor-label">下一篇 →</span>
              <span class="blog__neighbor-title">{{ adjacentPosts.next.title }}</span>
            </button>
          </nav>
        </article>

        <!-- 宽屏右侧常驻目录，保持正文舒适行宽。 -->
        <aside v-if="toc.length >= 3" class="blog__toc-rail" aria-label="文章目录">
          <p class="blog__toc-heading">目录</p>
          <ol class="blog__toc-list">
            <li
              v-for="item in toc"
              :key="item.id"
              :class="{ 'blog__toc-item--sub': item.level === 3 }"
            >
              <button
                type="button"
                class="blog__toc-btn"
                :class="{ 'blog__toc-btn--active': activeHeadingId === item.id }"
                @click="scrollToHeading(item.id, false)"
              >{{ item.text }}</button>
            </li>
          </ol>
        </aside>
      </div>

      <p v-else-if="!posts.length" class="blog__empty">暂无文章</p>

      <template v-else>
        <ul class="blog__posts" role="list">
          <li v-for="item in posts" :key="item.id" class="blog__post">
            <div class="blog__cover" :class="{ 'blog__cover--blank': !item.coverUrl || failedCovers.has(item.coverUrl) }" aria-hidden="true">
              <img
                v-if="item.coverUrl && !failedCovers.has(item.coverUrl)"
                :src="item.coverUrl"
                alt=""
                loading="lazy"
                decoding="async"
                @error="failedCovers.add(item.coverUrl)"
              >
              <span v-else>{{ item.title }}</span>
            </div>
            <div class="blog__post-copy">
              <p class="blog__meta">
                <span v-if="item.isTop" class="blog__badge">置顶</span>
                <span>{{ item.categoryName }}</span>
                <time :datetime="item.publishedAt">{{ formatDate(item.publishedAt) }}</time>
                <span v-if="item.viewCount != null">{{ item.viewCount }} 次阅读</span>
              </p>
              <h3 class="blog__post-title">
                <button type="button" :data-post-id="item.id" @click="requestPost(item.id)">
                  <span class="blog__post-title-text">{{ item.title }}</span>
                </button>
              </h3>
              <p v-if="item.summary" class="blog__summary">{{ item.summary }}</p>
              <span class="blog__read" aria-hidden="true">阅读文章 <span>↗</span></span>
            </div>
          </li>
        </ul>
        <!-- 总条数超出一页时显示分页，并按页码和总数禁用越界操作。 -->
        <nav v-if="pagination.total > pagination.pageSize" class="blog__pagination" aria-label="文章分页">
          <button
            type="button"
            class="blog__back"
            :disabled="pagination.page <= 1"
            @click="selectPage(pagination.page - 1)"
          >上一页</button>
          <span>{{ pagination.page }} / {{ Math.ceil(pagination.total / pagination.pageSize) }}</span>
          <button
            type="button"
            class="blog__back"
            :disabled="pagination.page * pagination.pageSize >= pagination.total"
            @click="selectPage(pagination.page + 1)"
          >下一页</button>
        </nav>
      </template>
    </div>

    <!-- 阅读进度超过 30% 时显示回到顶部按钮。 -->
    <button
      v-if="selectedId && showBackTop"
      type="button"
      class="blog__top"
      aria-label="回到顶部"
      @click="scrollToTop"
    >↑ 顶部</button>

    <!-- 原生 dialog 大图预览，支持遮罩点击与 Esc 关闭。 -->
    <dialog
      ref="lightbox"
      class="blog__lightbox"
      aria-label="图片放大预览"
      @click="onLightboxClick"
      @close="lightboxSrc = ''"
    >
      <img v-if="lightboxSrc" :src="lightboxSrc" :alt="lightboxAlt" class="blog__lightbox-img">
      <button type="button" class="blog__lightbox-close" aria-label="关闭大图预览" @click="closeLightbox">关闭</button>
    </dialog>
  </div>
</template>

<script setup>
/* eslint-env vue/setup-compiler-macros */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import * as blogApi from '../blog/api.mjs'
import { recordSiteVisit } from '../admin/visits.mjs'

const props = defineProps({
  active: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  demo: { type: Boolean, default: false },
  reduced: { type: Boolean, default: false },
  postId: { type: String, default: null },
  categoryId: { type: String, default: null },
  listPage: { type: Number, default: 1 }
})
// 需要离开归档或同步 URL / 标题时通知父级。
const emit = defineEmits(['back', 'post', 'list', 'post-title'])

// Markdown 解析器与代码高亮按需加载。日期格式化器负责把后端时间显示成中文日期。
let markdown
const dateFormat = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
const categories = ref([])
const posts = ref([])
const failedCovers = ref(new Set())
const pagination = ref({ page: 1, pageSize: 20, total: 0 })
// selectedId 表示当前打开目标，post 只在该文章请求成功后填充。
const post = ref(null)
const selectedId = ref(null)
const error = ref('')
const loading = ref(false)
const scroller = ref(null)
const articleTitle = ref(null)
const markdownRoot = ref(null)
const mobileToc = ref(null)
const lightbox = ref(null)
const lightboxSrc = ref('')
const lightboxAlt = ref('')
const toc = ref([])
const activeHeadingId = ref('')
const readProgress = ref(0)
const showBackTop = ref(false)

const renderedPost = computed(() => (post.value && markdown ? markdown.render(post.value.contentMarkdown) : ''))

const readingMinutes = computed(() => {
  const text = post.value?.contentMarkdown ?? ''
  if (!text) return 1
  const cjk = (text.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length
  const words = (text.replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length
  return Math.max(1, Math.round(cjk / 400 + words / 200))
})

const adjacentPosts = computed(() => {
  const current = post.value
  if (!current) return { prev: null, next: null }
  if ('prev' in current || 'next' in current) {
    return { prev: current.prev ?? null, next: current.next ?? null }
  }
  const index = posts.value.findIndex(item => item.id === current.id)
  if (index < 0) return { prev: null, next: null }
  return {
    prev: index > 0 ? { id: posts.value[index - 1].id, title: posts.value[index - 1].title } : null,
    next: index < posts.value.length - 1 ? { id: posts.value[index + 1].id, title: posts.value[index + 1].title } : null
  }
})

let pending
let categoryController
let categoriesLoaded = false
let loadedListKey = ''
let requestedPage = 1
let requestedCategoryId = null
let listScroll = 0
let returnFocusPostId = null
let focusFirstPostAfterLoad = false
const copyTimers = new Map()

function loadPostSource() {
  return props.demo ? import('../blog/demo.mjs') : Promise.resolve(blogApi)
}

function listKeyOf(page, categoryId) {
  return `${categoryId ?? ''}:${page}`
}

function formatDate(value) {
  return dateFormat.format(new Date(value))
}

function formatSize(bytes) {
  if (bytes == null || Number.isNaN(Number(bytes))) return ''
  let size = Number(bytes)
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  while (size >= 1024 && i < units.length - 1) {
    size /= 1024
    i++
  }
  return `${size.toFixed(i ? 1 : 0)} ${units[i]}`
}

function setupRenderer(md) {
  const defaultLink = md.renderer.rules.link_open ?? ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options))
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = tokens[idx].attrGet('href') ?? ''
    if (/^https?:\/\//i.test(href) && !href.startsWith(window.location.origin)) {
      tokens[idx].attrSet('target', '_blank')
      tokens[idx].attrSet('rel', 'noopener noreferrer')
    }
    return defaultLink(tokens, idx, options, env, self)
  }
  const defaultImage = md.renderer.rules.image
  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    tokens[idx].attrSet('loading', 'lazy')
    tokens[idx].attrSet('decoding', 'async')
    return defaultImage(tokens, idx, options, env, self)
  }
  return md
}

function clearCopyTimers() {
  for (const timer of copyTimers.values()) clearTimeout(timer)
  copyTimers.clear()
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // 非安全上下文或权限受限时降级使用临时文本域复制。
    }
  }
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.append(area)
  area.select()
  let copied = false
  try {
    copied = document.execCommand('copy')
  } finally {
    area.remove()
  }
  return copied
}

function enhanceArticleDom() {
  const root = markdownRoot.value
  if (!root) {
    toc.value = []
    activeHeadingId.value = ''
    return
  }

  for (const pre of root.querySelectorAll('pre')) {
    if (pre.querySelector('.blog__copy')) continue
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'blog__copy'
    button.setAttribute('aria-label', '复制代码')
    button.textContent = '复制'
    pre.append(button)
  }

  const headings = Array.from(root.querySelectorAll('h2, h3'))
  headings.forEach((heading, index) => {
    heading.id = `blog-h-${index + 1}`
  })
  if (headings.length >= 3) {
    toc.value = headings.map(heading => ({
      id: heading.id,
      text: heading.textContent?.trim() ?? '',
      level: heading.tagName === 'H3' ? 3 : 2
    }))
    activeHeadingId.value = toc.value[0].id
  } else {
    toc.value = []
    activeHeadingId.value = ''
  }
}

function syncReadingState() {
  const container = scroller.value
  if (!container || !selectedId.value || !post.value) {
    readProgress.value = 0
    showBackTop.value = false
    return
  }
  const range = container.scrollHeight - container.clientHeight
  const progress = range > 0 ? Math.min(1, Math.max(0, container.scrollTop / range)) : 0
  readProgress.value = progress
  showBackTop.value = progress > 0.3

  if (toc.value.length >= 3 && markdownRoot.value) {
    const containerTop = container.getBoundingClientRect().top
    let currentId = toc.value[0].id
    for (const item of toc.value) {
      const heading = markdownRoot.value.querySelector(`#${item.id}`)
      if (heading && heading.getBoundingClientRect().top - containerTop <= 72) {
        currentId = item.id
      }
    }
    activeHeadingId.value = currentId
  }
}

function onScroll() {
  if (selectedId.value) syncReadingState()
}

function scrollToTop() {
  scroller.value?.scrollTo({ top: 0, behavior: props.reduced ? 'instant' : 'smooth' })
}

function scrollToHeading(id, fromMobile) {
  const heading = markdownRoot.value?.querySelector(`#${id}`)
  if (!heading) return
  activeHeadingId.value = id
  if (fromMobile && mobileToc.value) mobileToc.value.open = false
  heading.scrollIntoView({ behavior: props.reduced ? 'instant' : 'smooth', block: 'start' })
}

async function onMarkdownClick(event) {
  const anchor = event.target.closest('a')
  if (anchor) {
    const rawHref = anchor.getAttribute('href') ?? ''
    // 禁止正文页内 #xxx 锚点修改地址栏 hash，避免触发整页路由跳回首页。
    if (rawHref.startsWith('#')) event.preventDefault()
    return
  }

  const copyButton = event.target.closest('.blog__copy')
  if (copyButton) {
    const code = copyButton.parentElement?.querySelector('code')?.innerText ?? ''
    const ok = await copyText(code)
    copyButton.textContent = ok ? '已复制' : '复制失败'
    const previous = copyTimers.get(copyButton)
    if (previous) clearTimeout(previous)
    copyTimers.set(copyButton, setTimeout(() => {
      copyTimers.delete(copyButton)
      copyButton.textContent = '复制'
    }, 1500))
    return
  }

  if (event.target.tagName === 'IMG') {
    const img = event.target
    lightboxSrc.value = img.currentSrc || img.src
    lightboxAlt.value = img.alt || ''
    await nextTick()
    if (lightbox.value && !lightbox.value.open) lightbox.value.showModal()
  }
}

function closeLightbox() {
  if (lightbox.value?.open) lightbox.value.close()
  lightboxSrc.value = ''
}

function onLightboxClick(event) {
  if (event.target === lightbox.value) closeLightbox()
}

async function ensureCategories() {
  if (categoriesLoaded || categoryController) return
  const controller = new AbortController()
  categoryController = controller
  try {
    const { listCategories } = await loadPostSource()
    if (!listCategories) return
    const list = await listCategories(controller.signal)
    if (!controller.signal.aborted && props.active) {
      categories.value = Array.isArray(list) ? list : []
      categoriesLoaded = true
    }
  } catch {
    // 分类加载失败不阻塞文章归档主体列表展示。
  } finally {
    if (categoryController === controller) categoryController = null
  }
}

// 列表和详情共用请求执行器，统一管理取消、等待和错误提示。
async function load(action) {
  pending?.abort()
  const controller = new AbortController()
  pending = controller
  loading.value = true
  error.value = ''
  try {
    const result = await action(controller.signal)
    return controller.signal.aborted ? null : result
  } catch (failure) {
    if (!controller.signal.aborted) {
      error.value = failure.message === '文章不存在或已下架' ? failure.message : '暂时无法加载，请重试'
    }
    return null
  } finally {
    if (pending === controller) {
      loading.value = false
      pending = null
    }
  }
}

// 记住目标页与分类用于失败重试，成功后再更新列表与服务端分页数据。
async function loadList(page = 1, categoryId = props.categoryId) {
  requestedPage = page
  requestedCategoryId = categoryId
  const shouldFocusFirst = focusFirstPostAfterLoad
  focusFirstPostAfterLoad = false

  const result = await load(async signal => {
    const { listPosts } = await loadPostSource()
    return listPosts(page, signal, categoryId)
  })

  if (result && !selectedId.value && props.active) {
    failedCovers.value.clear()
    posts.value = result.posts
    pagination.value = result.pagination
    loadedListKey = listKeyOf(result.pagination.page, categoryId)
    await nextTick()
    if (scroller.value) scroller.value.scrollTop = 0
    if (shouldFocusFirst) {
      scroller.value?.querySelector('.blog__post-title button')?.focus({ preventScroll: true })
    }
  }
}

async function openPost(id) {
  selectedId.value = id
  post.value = null
  toc.value = []
  activeHeadingId.value = ''
  readProgress.value = 0
  showBackTop.value = false
  closeLightbox()
  clearCopyTimers()

  const result = await load(async signal => {
    const [article, { default: MarkdownIt }, { default: hljs }] = await Promise.all([
      loadPostSource().then(({ getPost }) => getPost(id, signal)),
      import('markdown-it'),
      import('../blog/highlight.mjs')
    ])
    markdown ??= setupRenderer(new MarkdownIt({
      html: false,
      linkify: true,
      highlight(code, lang) {
        const language = lang?.trim().toLowerCase()
        return language && hljs.getLanguage(language)
          ? hljs.highlight(code, { language, ignoreIllegals: true }).value
          : ''
      }
    }))
    return article
  })

  if (!result || selectedId.value !== id || !props.active) return
  post.value = result
  const cached = posts.value.find(item => item.id === result.id)
  if (cached && result.viewCount != null) cached.viewCount = result.viewCount
  if (!props.demo) recordSiteVisit('blog-post', id)

  await nextTick()
  enhanceArticleDom()
  if (scroller.value) scroller.value.scrollTop = 0
  syncReadingState()
  articleTitle.value?.focus({ preventScroll: true })
}

async function closePost(targetKey, page, categoryId) {
  const focusId = returnFocusPostId || selectedId.value
  returnFocusPostId = null
  pending?.abort()
  pending = null
  loading.value = false
  error.value = ''
  post.value = null
  selectedId.value = null
  toc.value = []
  activeHeadingId.value = ''
  readProgress.value = 0
  showBackTop.value = false
  closeLightbox()
  clearCopyTimers()
  if (!props.demo) recordSiteVisit('blog-content')

  if (loadedListKey === targetKey && posts.value.length) {
    await nextTick()
    if (scroller.value) scroller.value.scrollTop = listScroll
    const targetButton = focusId ? scroller.value?.querySelector(`[data-post-id="${CSS.escape(focusId)}"]`) : null
    targetButton?.focus({ preventScroll: true })
    return
  }

  listScroll = 0
  await loadList(page, categoryId)
}

function requestPost(id) {
  listScroll = scroller.value?.scrollTop ?? 0
  returnFocusPostId = id
  emit('post', id)
}

function navigateNeighbor(id) {
  returnFocusPostId = id
  emit('post', id)
}

function selectCategory(id) {
  if (id === props.categoryId && props.listPage === 1 && !selectedId.value) {
    if (error.value) void loadList(1, id)
    return
  }
  listScroll = 0
  emit('list', { categoryId: id, page: 1 })
}

function selectPage(page) {
  focusFirstPostAfterLoad = true
  listScroll = 0
  emit('list', { categoryId: props.categoryId, page })
}

function retry() {
  return selectedId.value ? openPost(selectedId.value) : loadList(requestedPage, requestedCategoryId)
}

function goBack() {
  if (selectedId.value) emit('post', null)
  else emit('back')
}

function reset() {
  pending?.abort()
  pending = null
  categoryController?.abort()
  categoryController = null
  categoriesLoaded = false
  loadedListKey = ''
  posts.value = []
  loading.value = false
  error.value = ''
  selectedId.value = null
  post.value = null
  toc.value = []
  activeHeadingId.value = ''
  readProgress.value = 0
  showBackTop.value = false
  listScroll = 0
  returnFocusPostId = null
  focusFirstPostAfterLoad = false
  closeLightbox()
  clearCopyTimers()
}

watch(post, value => {
  emit('post-title', value ? value.title : '')
})

watch(
  () => [props.active, props.postId, props.categoryId, props.listPage],
  ([active, id, categoryId, page]) => {
    if (!active) {
      reset()
      return
    }
    void ensureCategories()
    if (id) {
      if (id !== selectedId.value || (!post.value && !loading.value)) {
        void openPost(id)
      }
      return
    }
    const targetKey = listKeyOf(page, categoryId)
    if (selectedId.value) {
      void closePost(targetKey, page, categoryId)
    } else if (loadedListKey !== targetKey) {
      void loadList(page, categoryId)
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  reset()
  emit('post-title', '')
})
</script>

<style scoped>
.blog {
  --blog-ink: #f5f1ff;
  --blog-muted: #b5bdd7;
  --blog-accent: #ffa2b8;
  --blog-line: #303650;
  --blog-serif: Georgia, 'Noto Serif SC', 'Songti SC', SimSun, serif;
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  padding-top: max(49px, calc(env(safe-area-inset-top) + 48px));
  color: var(--blog-ink);
}

.blog__sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.blog__header,
.blog__categories,
.blog__posts {
  width: min(82vw, 1040px);
  margin-inline: auto;
}

.blog__header {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  flex: none;
  gap: 2px 18px;
  padding-block: 2px 10px;
}

.blog__header h2 { margin: 0; font: 600 clamp(1.2rem, 2.5vw, 1.8rem)/1.2 var(--blog-serif); }
.blog__actions { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; }
.blog__demo-link, .blog__back {
  display: inline-flex;
  align-items: center;
  min-height: 42px;
  color: var(--blog-muted);
  font: 500 0.8125rem/1.4 system-ui, sans-serif;
}

.blog__demo-link { text-underline-offset: 0.25em; }
.blog__back {
  padding: 0 13px;
  border: 1px solid var(--blog-line);
  background: transparent;
  cursor: pointer;
}
.blog__demo-link:hover, .blog__back:not(:disabled):hover { color: var(--blog-accent); }
.blog__back:not(:disabled):hover { border-color: var(--blog-accent); }
.blog__back:disabled { opacity: 0.45; cursor: default; }
.blog__demo-link:focus-visible,
.blog__back:focus-visible,
.blog__category:focus-visible,
.blog__toc-btn:focus-visible,
.blog__neighbor:focus-visible,
.blog__top:focus-visible,
.blog__lightbox-close:focus-visible,
.blog__scroll:focus-visible {
  outline: 2px solid var(--blog-accent);
  outline-offset: -2px;
}

/* 阅读进度条贴在顶栏底部，通过 scaleX 合成动画避免布局重排。 */
.blog__progress {
  position: absolute;
  inset: auto 0 0;
  height: 2px;
  background: var(--blog-accent);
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

.blog__scroll--detail { overscroll-behavior-y: contain; }

/* 分类筛选按钮组 */
.blog__categories {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 4px 0 14px;
}

.blog__category {
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid var(--blog-line);
  background: transparent;
  color: var(--blog-muted);
  font: 500 0.8125rem/1.4 system-ui, sans-serif;
  cursor: pointer;
  transition: color 180ms ease, border-color 180ms ease, background-color 180ms ease;
}

.blog__category:hover {
  color: var(--blog-accent);
  border-color: rgb(255 162 184 / 60%);
}

.blog__category--active {
  border-color: var(--blog-accent);
  background: rgb(255 162 184 / 12%);
  color: var(--blog-accent);
}

.blog__empty {
  display: grid;
  align-content: center;
  justify-items: center;
  min-height: 64%;
  gap: 12px;
  margin: 0;
  color: var(--blog-muted);
}

.blog__posts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: clamp(24px, 3vw, 42px) clamp(18px, 1.9vw, 26px);
  margin-block: 0;
  padding: 6px 0 0;
  list-style: none;
}
.blog__post {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-wrap: anywhere;
}
.blog__cover {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  align-items: center;
  aspect-ratio: 8 / 11;
  border: 1px solid var(--blog-line);
  background: #171a31;
  box-shadow: 0 8px 18px rgb(0 0 0 / 22%);
  transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1), border-color 220ms ease, box-shadow 260ms ease;
}
.blog__cover img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1);
}
.blog__cover::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(0 0 0 / 23%), transparent 12px),
    linear-gradient(0deg, rgb(12 14 32 / 75%), transparent 15%);
}
.blog__cover--blank {
  --cover-light: #393150;
  --cover-dark: #1d2039;
  padding: 14%;
  background: linear-gradient(135deg, var(--cover-light), var(--cover-dark));
  text-align: center;
}
.blog__post:nth-child(3n + 2) .blog__cover--blank { --cover-light: #30465a; --cover-dark: #152938; }
.blog__post:nth-child(3n) .blog__cover--blank { --cover-light: #513449; --cover-dark: #2d202e; }
.blog__cover--blank::before {
  content: '';
  position: absolute;
  inset: 6% 7% 6% 9%;
  border: 1px solid rgb(243 232 255 / 28%);
  box-shadow: 0 0 0 4px rgb(243 232 255 / 6%);
  transition: border-color 220ms ease, box-shadow 220ms ease;
}
.blog__cover--blank span {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
  color: #f3e8ff;
  font: 500 clamp(1.15rem, 2vw, 1.9rem)/1.24 var(--blog-serif);
  transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1), color 220ms ease;
}
.blog__post-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: flex-start;
  padding-top: clamp(12px, 1.4vw, 18px);
}
.blog__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 14px;
  margin: 0 0 8px;
  color: var(--blog-muted);
  font: 500 0.75rem/1.5 ui-monospace, 'Noto Sans SC', system-ui, monospace;
}
.blog__meta span { color: #ccd5f5; transition: color 200ms ease; }
.blog__meta time { font-variant-numeric: tabular-nums; }
.blog__badge {
  padding: 0 6px;
  border: 1px solid var(--blog-accent);
  color: var(--blog-accent) !important;
  font-size: 0.7rem;
  line-height: 1.45;
}
.blog__post-title {
  margin: 0;
  font: 500 clamp(1.2rem, 1.65vw, 1.65rem)/1.24 var(--blog-serif);
}
.blog__post-title button {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  overflow-wrap: anywhere;
  cursor: pointer;
}
.blog__post-title-text {
  padding-bottom: 2px;
  background-image: linear-gradient(currentColor, currentColor);
  background-position: 0 100%;
  background-repeat: no-repeat;
  background-size: 0% 1.5px;
  transition: color 220ms ease, background-size 260ms cubic-bezier(0.22, 1, 0.36, 1), text-shadow 220ms ease;
}
.blog__post-title button::after {
  content: '';
  position: absolute;
  inset: 0;
}
.blog__post-title button:focus-visible { outline: none; }
.blog__post-title button:focus-visible::after { outline: 2px solid var(--blog-accent); outline-offset: 4px; }
.blog__summary {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 3;
  margin: 8px 0 0;
  color: var(--blog-muted);
  font-size: clamp(0.875rem, 0.98vw, 0.96875rem);
  line-height: 1.6;
  transition: color 220ms ease;
}
.blog__read {
  margin-top: auto;
  padding-top: 12px;
  color: #ccd5f5;
  font-size: 0.8125rem;
  font-weight: 550;
  transition: color 220ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.blog__read span {
  display: inline-block;
  margin-inline-start: 4px;
  color: var(--blog-accent);
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}
.blog__post:not(.blog__post--skeleton):focus-within .blog__cover,
.blog__post:not(.blog__post--skeleton):hover .blog__cover {
  transform: translateY(-4px);
  border-color: rgb(255 162 184 / 52%);
  box-shadow: 0 14px 28px rgb(0 0 0 / 34%), 0 0 0 1px rgb(255 162 184 / 16%);
}
.blog__post:not(.blog__post--skeleton):focus-within .blog__cover img,
.blog__post:not(.blog__post--skeleton):hover .blog__cover img { transform: scale(1.035); }
.blog__post:not(.blog__post--skeleton):focus-within .blog__cover--blank::before,
.blog__post:not(.blog__post--skeleton):hover .blog__cover--blank::before {
  border-color: rgb(255 162 184 / 46%);
  box-shadow: 0 0 0 4px rgb(255 162 184 / 10%);
}
.blog__post:not(.blog__post--skeleton):focus-within .blog__cover--blank span,
.blog__post:not(.blog__post--skeleton):hover .blog__cover--blank span {
  transform: scale(1.03);
  color: #fff;
}
.blog__post:not(.blog__post--skeleton):focus-within .blog__meta span,
.blog__post:not(.blog__post--skeleton):hover .blog__meta span { color: var(--blog-accent); }
.blog__post:not(.blog__post--skeleton):focus-within .blog__post-title-text,
.blog__post:not(.blog__post--skeleton):hover .blog__post-title-text {
  color: var(--blog-accent);
  background-size: 100% 1.5px;
  text-shadow: 0 2px 16px rgb(255 162 184 / 24%);
}
.blog__post:not(.blog__post--skeleton):focus-within .blog__summary,
.blog__post:not(.blog__post--skeleton):hover .blog__summary { color: #d6dcf0; }
.blog__post:not(.blog__post--skeleton):focus-within .blog__read,
.blog__post:not(.blog__post--skeleton):hover .blog__read {
  color: var(--blog-accent);
  transform: translateX(3px);
}
.blog__post:not(.blog__post--skeleton):focus-within .blog__read span,
.blog__post:not(.blog__post--skeleton):hover .blog__read span { transform: translate(3px, -3px); }

/* 骨架屏流光与灰条 */
@keyframes blog-shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
.blog__skeleton-block,
.blog__skeleton-line {
  background: linear-gradient(90deg, #181c34 25%, #262c4d 50%, #181c34 75%);
  background-size: 200% 100%;
  animation: blog-shimmer 1.6s ease-in-out infinite;
}
.blog__skeleton-block::after { display: none; }
.blog__skeleton-line {
  display: block;
  height: 12px;
  border-radius: 3px;
  margin-bottom: 10px;
}
.blog__skeleton-line--meta { width: 42%; height: 10px; }
.blog__skeleton-line--title { width: 78%; height: 20px; margin-bottom: 12px; }
.blog__skeleton-line--heading { width: 68%; height: 32px; margin: 12px 0 24px; }
.blog__skeleton-line--full { width: 100%; }
.blog__skeleton-line--medium { width: 82%; }
.blog__skeleton-line--short { width: 56%; }

.blog__pagination { display: flex; align-items: center; justify-content: center; gap: 16px; margin-top: 32px; }

/* 详情布局：宽屏有目录时展示双栏，保证正文舒适宽度 */
.blog__detail-layout {
  width: min(89vw, 760px);
  margin-inline: auto;
}
.blog__article {
  min-width: 0;
  padding: 22px 0;
  overflow-wrap: anywhere;
}
.blog__article--skeleton {
  width: min(89vw, 760px);
  margin-inline: auto;
}
.blog__article-title { margin: 0 0 24px; font: 500 clamp(1.65rem, 3.4vw, 2.5rem)/1.2 var(--blog-serif); }
.blog__article-title:focus { outline: none; }

/* 目录样式（窄屏折叠 + 宽屏右侧 sticky） */
.blog__toc-rail { display: none; }
.blog__toc-mobile {
  margin: 0 0 22px;
  padding: 10px 14px;
  border: 1px solid var(--blog-line);
  background: #14182e;
}
.blog__toc-mobile summary {
  color: #ccd5f5;
  font: 600 0.875rem/1.5 system-ui, sans-serif;
  cursor: pointer;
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
.blog__toc-rail .blog__toc-list { margin-top: 0; }
.blog__toc-item--sub { padding-left: 12px; }
.blog__toc-btn {
  width: 100%;
  padding: 4px 8px;
  border: 0;
  border-left: 2px solid transparent;
  background: transparent;
  color: var(--blog-muted);
  font: 450 0.8125rem/1.45 system-ui, sans-serif;
  text-align: left;
  cursor: pointer;
  transition: color 160ms ease, border-color 160ms ease;
}
.blog__toc-btn:hover { color: var(--blog-ink); }
.blog__toc-btn--active {
  border-left-color: var(--blog-accent);
  color: var(--blog-accent);
}

@media (min-width: 1180px) {
  .blog__detail-layout--toc {
    width: min(90vw, 1020px);
    display: grid;
    grid-template-columns: minmax(0, 740px) 220px;
    gap: 48px;
    align-items: start;
  }
  .blog__detail-layout--toc .blog__toc-mobile { display: none; }
  .blog__detail-layout--toc .blog__toc-rail {
    display: block;
    position: sticky;
    top: 22px;
    max-height: calc(100dvh - 120px);
    overflow-y: auto;
    padding: 22px 0 12px;
  }
}

/* Markdown 正文排版与代码高亮粉紫暗色调主题 */
.blog__markdown { line-height: 1.8; }
.blog__markdown :deep(h2),
.blog__markdown :deep(h3),
.blog__markdown :deep(h4) { font-family: var(--blog-serif); line-height: 1.35; scroll-margin-top: 16px; }
.blog__markdown :deep(h2) { margin: 2.2em 0 0.8em; font-size: 1.5rem; padding-bottom: 0.3em; border-bottom: 1px solid var(--blog-line); }
.blog__markdown :deep(h3) { margin: 1.8em 0 0.6em; font-size: 1.25rem; }
.blog__markdown :deep(h4) { margin: 1.5em 0 0.5em; font-size: 1.05rem; color: #ccd5f5; }
.blog__markdown :deep(p),
.blog__markdown :deep(ul),
.blog__markdown :deep(ol) { margin: 0 0 1.1em; }
.blog__markdown :deep(li + li) { margin-top: 0.3em; }
.blog__markdown :deep(:not(pre) > code) {
  padding: 0.15em 0.4em;
  border-radius: 4px;
  background: #22273f;
  color: #ffd3dd;
  font-size: 0.9em;
}
.blog__markdown :deep(pre) {
  position: relative;
  overflow-x: auto;
  margin: 1.3em 0;
  padding: 16px;
  border: 1px solid var(--blog-line);
  border-radius: 4px;
  background: #161a2f;
}
.blog__markdown :deep(pre code) {
  font: 0.875rem/1.65 ui-monospace, 'Cascadia Code', Consolas, monospace;
  color: #e9ecff;
}
.blog__markdown :deep(.blog__copy) {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 3px 9px;
  border: 1px solid var(--blog-line);
  border-radius: 3px;
  background: rgb(18 23 44 / 92%);
  color: var(--blog-muted);
  font: 500 0.75rem/1.4 system-ui, sans-serif;
  opacity: 0;
  cursor: pointer;
  transition: opacity 160ms ease, color 160ms ease, border-color 160ms ease;
}
.blog__markdown :deep(pre:hover .blog__copy),
.blog__markdown :deep(pre:focus-within .blog__copy) { opacity: 1; }
.blog__markdown :deep(.blog__copy:hover) {
  border-color: var(--blog-accent);
  color: var(--blog-accent);
}
.blog__markdown :deep(.blog__copy:focus-visible) {
  opacity: 1;
  outline: 2px solid var(--blog-accent);
  outline-offset: -2px;
}
.blog__markdown :deep(.hljs-keyword),
.blog__markdown :deep(.hljs-selector-tag),
.blog__markdown :deep(.hljs-literal),
.blog__markdown :deep(.hljs-type) { color: #ffa2b8; }
.blog__markdown :deep(.hljs-string),
.blog__markdown :deep(.hljs-regexp),
.blog__markdown :deep(.hljs-addition) { color: #ffd9a8; }
.blog__markdown :deep(.hljs-title),
.blog__markdown :deep(.hljs-function),
.blog__markdown :deep(.hljs-attr),
.blog__markdown :deep(.hljs-attribute),
.blog__markdown :deep(.hljs-property) { color: #b9c9ff; }
.blog__markdown :deep(.hljs-number),
.blog__markdown :deep(.hljs-built_in),
.blog__markdown :deep(.hljs-variable),
.blog__markdown :deep(.hljs-selector-class) { color: #e2b8ff; }
.blog__markdown :deep(.hljs-comment),
.blog__markdown :deep(.hljs-quote),
.blog__markdown :deep(.hljs-meta) { color: #7e88ac; font-style: italic; }

.blog__markdown :deep(blockquote) {
  margin: 1.4em 0;
  padding: 0.2em 0 0.2em 1em;
  border-left: 3px solid var(--blog-accent);
  color: var(--blog-muted);
}
.blog__markdown :deep(hr) { margin: 2.4em auto; width: 40%; border: 0; border-top: 1px solid var(--blog-line); }
.blog__markdown :deep(img) {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 1.4em auto;
  border-radius: 4px;
  cursor: zoom-in;
}
.blog__markdown :deep(a img) { cursor: pointer; }
.blog__markdown :deep(a),
.blog__attachments a { color: var(--blog-accent); text-underline-offset: 0.2em; }
.blog__markdown :deep(table) { display: block; overflow-x: auto; margin: 1.2em 0; border-collapse: collapse; }
.blog__markdown :deep(th),
.blog__markdown :deep(td) { padding: 6px 12px; border: 1px solid var(--blog-line); }

/* 附件与文件大小 */
.blog__attachments { border-top: 1px solid var(--blog-line); margin-top: 32px; padding-top: 8px; }
.blog__attachments ul { padding-left: 18px; }
.blog__attachments li + li { margin-top: 6px; }
.blog__attachment-size {
  margin-left: 10px;
  color: var(--blog-muted);
  font: 500 0.75rem/1.4 ui-monospace, monospace;
}

/* 上一篇 / 下一篇 */
.blog__neighbors {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
  margin-top: 36px;
  padding-top: 24px;
  border-top: 1px solid var(--blog-line);
}
.blog__neighbor {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border: 1px solid var(--blog-line);
  background: #14182e;
  color: var(--blog-ink);
  text-align: left;
  cursor: pointer;
  transition: border-color 180ms ease, background-color 180ms ease;
}
.blog__neighbor--next {
  align-items: flex-end;
  text-align: right;
}
.blog__neighbor:hover {
  border-color: var(--blog-accent);
  background: #191e38;
}
.blog__neighbor-label {
  color: var(--blog-muted);
  font: 500 0.75rem/1.4 ui-monospace, system-ui, monospace;
}
.blog__neighbor-title {
  color: #f3e8ff;
  font: 500 0.95rem/1.4 var(--blog-serif);
}
.blog__neighbor:hover .blog__neighbor-title { color: var(--blog-accent); }

/* 回到顶部悬浮按钮 */
.blog__top {
  position: absolute;
  right: max(20px, 4vw);
  bottom: max(20px, calc(env(safe-area-inset-bottom) + 18px));
  z-index: 2;
  min-height: 38px;
  padding: 0 13px;
  border: 1px solid var(--blog-line);
  background: rgb(18 23 44 / 92%);
  color: #ccd5f5;
  font: 500 0.8125rem/1 system-ui, sans-serif;
  box-shadow: 0 8px 20px rgb(0 0 0 / 35%);
  cursor: pointer;
}
.blog__top:hover {
  border-color: var(--blog-accent);
  color: var(--blog-accent);
}

/* 原生 dialog 图片放大预览 */
.blog__lightbox {
  max-width: min(92vw, 1280px);
  max-height: 90dvh;
  padding: 0;
  border: 1px solid var(--blog-line);
  background: #0c0e20;
  color: var(--blog-ink);
}
.blog__lightbox::backdrop {
  background: rgb(6 8 18 / 84%);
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
  border: 1px solid var(--blog-line);
  background: rgb(12 14 32 / 88%);
  color: var(--blog-ink);
  font: 500 0.8125rem/1 system-ui, sans-serif;
  cursor: pointer;
}
.blog__lightbox-close:hover {
  border-color: var(--blog-accent);
  color: var(--blog-accent);
}

@media (hover: none) {
  .blog__markdown :deep(.blog__copy) { opacity: 1; }
}

@media (max-width: 900px) {
  .blog__header,
  .blog__categories,
  .blog__posts { width: min(86vw, 680px); }
  .blog__posts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 540px) {
  .blog__header,
  .blog__categories,
  .blog__posts,
  .blog__detail-layout,
  .blog__article--skeleton { width: min(calc(100% - 36px), 380px); }
  .blog__header { padding-bottom: 10px; }
  .blog__posts,
  .blog__neighbors { grid-template-columns: minmax(0, 1fr); }
  .blog__neighbor-placeholder { display: none; }
  .blog__neighbor--next { align-items: flex-start; text-align: left; }
  .blog__cover--blank span { font-size: clamp(1.35rem, 5.4vw, 1.8rem); }
}

@media (prefers-reduced-motion: reduce) {
  .blog__category,
  .blog__cover,
  .blog__cover img,
  .blog__cover--blank::before,
  .blog__cover--blank span,
  .blog__meta span,
  .blog__post-title-text,
  .blog__summary,
  .blog__read,
  .blog__read span,
  .blog__toc-btn,
  .blog__neighbor,
  .blog__markdown :deep(.blog__copy) { transition: none; }
  .blog__skeleton-block,
  .blog__skeleton-line { animation: none; background: #1d223d; }
  .blog__post:not(.blog__post--skeleton):focus-within .blog__cover,
  .blog__post:not(.blog__post--skeleton):hover .blog__cover,
  .blog__post:not(.blog__post--skeleton):focus-within .blog__cover img,
  .blog__post:not(.blog__post--skeleton):hover .blog__cover img,
  .blog__post:not(.blog__post--skeleton):focus-within .blog__cover--blank span,
  .blog__post:not(.blog__post--skeleton):hover .blog__cover--blank span,
  .blog__post:not(.blog__post--skeleton):focus-within .blog__read,
  .blog__post:not(.blog__post--skeleton):hover .blog__read,
  .blog__post:not(.blog__post--skeleton):focus-within .blog__read span,
  .blog__post:not(.blog__post--skeleton):hover .blog__read span { transform: none; }
}
</style>
