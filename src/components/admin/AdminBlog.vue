<template>
  <section aria-labelledby="admin-blog-heading">
    <div class="admin-heading">
      <h2 id="admin-blog-heading" tabindex="-1">博客管理</h2>
      <button v-if="selection === null" type="button" class="admin-button admin-button--primary" @click="openPost('new')">＋ 新建文章</button>
      <button v-else type="button" class="admin-button" :disabled="editor?.busy" @click="backToList">返回列表</button>
    </div>

    <template v-if="selection !== null">
      <p v-if="detailLoading" class="admin-card admin-empty" role="status">正在加载文章…</p>
      <div v-else-if="detailError" class="admin-card admin-empty">
        <p class="admin-error" role="alert">{{ detailError }}</p>
        <button type="button" class="admin-button" @click="openPost(selection)">重试</button>
      </div>
      <AdminPostEditor v-else ref="editor" :key="selection" :post="post" :categories="categories"
                       :csrf-token="csrfToken" @deleted="afterDelete" @expired="$emit('expired')" />
    </template>

    <div v-else class="admin-card blog-list" :aria-busy="listLoading">
      <div class="blog-list__toolbar">
        <div class="admin-actions">
          <select v-model="status" class="admin-input" aria-label="按文章状态筛选" @change="page = 1">
            <option value="">全部状态</option>
            <option v-for="(label, value) in postStatuses" :key="value" :value="value">{{ label }}</option>
          </select>
          <select v-model="categoryId" class="admin-input" aria-label="按文章分类筛选" @change="page = 1">
            <option value="">全部分类</option>
            <option v-for="category in categories" :key="category.id" :value="category.id">{{ category.name }}</option>
          </select>
        </div>
        <p v-if="notice" class="admin-notice" role="status">{{ notice }}</p>
        <span v-else-if="!listLoading && !listError" class="blog-list__count">{{ pagination.total }} 篇文章</span>
      </div>
      <p v-if="listLoading" class="admin-empty" role="status">正在加载文章…</p>
      <div v-else-if="listError" class="admin-empty">
        <p class="admin-error" role="alert">{{ listError }}</p>
        <button type="button" class="admin-button" @click="refresh++">重试</button>
      </div>
      <p v-else-if="!posts.length" class="admin-empty">{{ status || categoryId ? '没有符合筛选条件的文章' : '暂无文章' }}</p>
      <div v-else class="blog-list__scroll" tabindex="0" role="region" aria-label="文章列表">
        <table class="blog-list__table">
          <thead><tr>
            <th scope="col">文章</th><th scope="col">分类</th><th scope="col">状态</th>
            <th scope="col" class="blog-list__number">阅读量</th><th scope="col">更新时间</th>
          </tr></thead>
          <tbody>
            <tr v-for="item in posts" :key="item.id">
              <th scope="row">
                <button type="button" class="blog-list__title" :data-post-id="item.id" @click="openPost(item.id)">{{ item.title }}</button>
                <span v-if="item.isTop" class="blog-list__pinned">置顶</span>
              </th>
              <td>{{ item.categoryName }}</td>
              <td><span class="admin-post-status" :class="`admin-post-status--${item.status}`">{{ postStatuses[item.status] }}</span></td>
              <td class="blog-list__number">{{ item.viewCount.toLocaleString('zh-CN') }}</td>
              <td><time :datetime="item.updatedAt">{{ formatDate(item.updatedAt) }}</time></td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="!listLoading && !listError && lastPage > 1" class="blog-list__pagination" aria-label="后台文章分页">
        <button type="button" class="admin-button" :disabled="page <= 1" @click="page--">上一页</button>
        <span>{{ page }} / {{ lastPage }}</span>
        <button type="button" class="admin-button" :disabled="page >= lastPage" @click="page++">下一页</button>
      </nav>
    </div>
  </section>
</template>

<script setup>
/* eslint-env vue/setup-compiler-macros */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { AdminApiError, getAdminPost, listAdminPosts, listCategories } from '../../admin/api.mjs'
import { postStatuses } from '../../admin/posts.mjs'
import AdminPostEditor from './AdminPostEditor.vue'

const props = defineProps({ active: Boolean, csrfToken: { type: String, required: true } })
const emit = defineEmits(['expired'])
const posts = ref([])
const categories = ref([])
const pagination = ref({ total: 0, pageSize: 10 })
const page = ref(1)
const status = ref('')
const categoryId = ref('')
const listLoading = ref(false)
const listError = ref('')
const notice = ref('')
const refresh = ref(0)
const selection = ref(null)
const post = ref(null)
const editor = ref(null)
const detailLoading = ref(false)
const detailError = ref('')
let detailRequest

const lastPage = computed(() => Math.max(1, Math.ceil(pagination.value.total / pagination.value.pageSize)))
const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeZone: 'Asia/Shanghai' })
const formatDate = value => dateFormat.format(new Date(value))

function showFailure(failure, target, message) {
  if (failure.status === 401) emit('expired')
  else target.value = failure instanceof AdminApiError ? failure.message : message
}

watch([() => props.active, selection, page, status, categoryId, refresh], async ([active, selected], _, onCleanup) => {
  if (!active || selected !== null) return
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  listError.value = ''
  listLoading.value = true
  try {
    const results = await Promise.all([
      listAdminPosts({ page: page.value, status: status.value, categoryId: categoryId.value }, controller.signal),
      categories.value.length ? null : listCategories(controller.signal)
    ])
    if (controller.signal.aborted) return
    posts.value = results[0].posts
    pagination.value = results[0].pagination
    if (results[1]) categories.value = results[1].categories
    if (page.value > lastPage.value) page.value = lastPage.value
  } catch (failure) {
    if (!controller.signal.aborted) showFailure(failure, listError, '文章加载失败')
  } finally {
    if (!controller.signal.aborted) listLoading.value = false
  }
}, { immediate: true })

async function openPost(id) {
  detailRequest?.abort()
  selection.value = id
  post.value = null
  detailError.value = ''
  notice.value = ''
  detailLoading.value = id !== 'new' || !categories.value.length
  const controller = new AbortController()
  detailRequest = controller
  try {
    const [article, options] = await Promise.all([
      id === 'new' ? null : getAdminPost(id, controller.signal),
      categories.value.length ? null : listCategories(controller.signal)
    ])
    if (controller.signal.aborted) return
    post.value = article
    if (options) categories.value = options.categories
  } catch (failure) {
    if (!controller.signal.aborted) showFailure(failure, detailError, '文章加载失败')
  } finally {
    if (!controller.signal.aborted) detailLoading.value = false
  }
  await nextTick()
  if (props.active && !controller.signal.aborted) editor.value?.focus()
}

function backToList() {
  if (editor.value && !editor.value.canClose()) return
  closeEditor()
}

function closeEditor() {
  detailRequest?.abort()
  selection.value = null
  post.value = null
  document.getElementById('admin-blog-heading')?.focus()
}

function afterDelete() {
  notice.value = '文章已删除'
  closeEditor()
}

onBeforeUnmount(() => detailRequest?.abort())
</script>

<style scoped>
.blog-list__toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 15px 18px; border-bottom: 1px solid var(--admin-line); }
.blog-list__count { color: var(--admin-muted); font-size: 13px; }
.blog-list__scroll { overflow-x: auto; }
.blog-list__table { width: 100%; min-width: 590px; border-collapse: collapse; text-align: start; }
.blog-list__table thead { background: #fcfafb; color: var(--admin-muted); }
.blog-list__table th, .blog-list__table td { padding: 11px 14px; border-bottom: 1px solid var(--admin-line); text-align: start; white-space: nowrap; }
.blog-list__table th:first-child { width: 46%; padding-inline-start: 18px; white-space: normal; }
.blog-list__table tbody tr:last-child > * { border-bottom: 0; }
.blog-list__table tbody tr:hover { background: #fcfafb; }
.blog-list__table .blog-list__number { text-align: end; font-variant-numeric: tabular-nums; }
.blog-list__title { min-height: 38px; padding: 5px 0; border: 0; background: transparent; color: var(--admin-ink); font-weight: 670; text-align: start; overflow-wrap: anywhere; }
.blog-list__title:hover { color: var(--admin-accent-dark); text-decoration: underline; text-underline-offset: 3px; }
.blog-list__pinned { display: inline-block; margin-inline-start: 8px; color: var(--admin-accent-dark); font-size: 12px; font-weight: 550; }
.blog-list time { color: var(--admin-muted); font-variant-numeric: tabular-nums; }
.blog-list__pagination { display: flex; justify-content: end; align-items: center; gap: 10px; padding: 14px 18px; border-top: 1px solid var(--admin-line); }
@media (max-width: 570px) { .blog-list__toolbar, .blog-list__pagination { padding-inline: 12px; } }
</style>
