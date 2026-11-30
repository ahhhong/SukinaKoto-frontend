<template>
  <section class="post-list">
    <div class="post-list__header">
      <h2 class="post-list__heading">博客管理</h2>
      <el-button type="primary" @click="handleCreate">＋ 新建文章</el-button>
    </div>

    <el-card v-loading="isLoading" shadow="never" class="post-list__card">
      <div class="post-list__toolbar">
        <div class="post-list__filters">
          <el-select
            v-model="query.status"
            placeholder="全部状态"
            clearable
            class="post-list__select"
            @change="handleFilterChange"
          >
            <el-option
              v-for="option in POST_STATUS_OPTIONS"
              :key="option.value"
              :label="option.label"
              :value="option.value"
            />
          </el-select>

          <el-select
            v-model="query.categoryId"
            placeholder="全部分类"
            clearable
            class="post-list__select"
            @change="handleFilterChange"
          >
            <el-option v-for="category in categoryList" :key="category.id" :label="category.name" :value="category.id" />
          </el-select>
        </div>

        <span class="post-list__total">共 {{ total }} 篇文章</span>
      </div>

      <el-table v-if="postList.length" :data="postList" stripe>
        <el-table-column label="文章标题" min-width="260">
          <template #default="{ row }">
            <div class="post-list__title-cell">
              <el-button link type="primary" class="post-list__title-btn" @click="handleEdit(row.id)">
                {{ row.title }}
              </el-button>
              <el-tag v-if="row.isTop" size="small" type="danger" effect="plain">置顶</el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="categoryName" label="分类" width="130" />

        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="POST_STATUS_TAG_TYPE[row.status] || 'info'" size="small">
              {{ POST_STATUS_LABEL[row.status] || row.status }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="阅读量" width="100" align="right">
          <template #default="{ row }">{{ formatCount(row.viewCount) }}</template>
        </el-table-column>

        <el-table-column label="更新时间" width="180">
          <template #default="{ row }">{{ formatDateTime(row.updateTime) }}</template>
        </el-table-column>

        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :disabled="deletingId === row.id" @click="handleEdit(row.id)">
              编辑
            </el-button>
            <el-button link type="danger" :loading="deletingId === row.id" @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty
        v-else-if="!isLoading"
        :description="query.status || query.categoryId ? '没有符合筛选条件的文章' : '暂无文章'"
      />

      <div v-if="total > 0" class="post-list__pagination">
        <el-pagination
          v-model:current-page="query.pageNum"
          v-model:page-size="query.pageSize"
          :page-sizes="[10, 20, 50]"
          :total="total"
          layout="total, sizes, prev, pager, next"
          background
          @current-change="loadPostList"
          @size-change="handleSizeChange"
        />
      </div>
    </el-card>
  </section>
</template>

<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus/es/components/message/index'
import { ElMessageBox } from 'element-plus/es/components/message-box/index'
import { listCategories, pageAdminPosts, removePost } from '@/api/blog'
import {
  DEFAULT_PAGE_NUM,
  DEFAULT_PAGE_SIZE,
  POST_STATUS_LABEL,
  POST_STATUS_OPTIONS,
  POST_STATUS_TAG_TYPE
} from '@/constants/blog'
import { formatDateTime } from '@/utils/date'

const router = useRouter()

const isLoading = ref(false)
const deletingId = ref('')
const postList = ref([])
const categoryList = ref([])
const total = ref(0)
const query = reactive({
  pageNum: DEFAULT_PAGE_NUM,
  pageSize: DEFAULT_PAGE_SIZE,
  status: '',
  categoryId: ''
})

let controller = null
let categoryController = null

function formatCount(value) {
  const num = Number(value)
  return Number.isFinite(num) ? num.toLocaleString('zh-CN') : value
}

async function loadCategories() {
  categoryController?.abort()
  const current = new AbortController()
  categoryController = current
  try {
    const list = (await listCategories({ signal: current.signal, silent: true })) ?? []
    if (!current.signal.aborted) {
      categoryList.value = list
    }
  } catch {
    // 分类下拉加载失败不阻塞文章列表
  } finally {
    if (categoryController === current) {
      categoryController = null
    }
  }
}

async function loadPostList() {
  controller?.abort()
  const current = new AbortController()
  controller = current
  isLoading.value = true
  try {
    const params = { pageNum: query.pageNum, pageSize: query.pageSize }
    if (query.status) {
      params.status = query.status
    }
    if (query.categoryId) {
      params.categoryId = query.categoryId
    }
    const page = await pageAdminPosts(params, { signal: current.signal })
    if (!current.signal.aborted) {
      postList.value = page.records ?? []
      total.value = Number(page.total ?? 0)
    }
  } catch {
    // 取消请求静默忽略；业务与网络错误提示由 utils/request.js 统一处理
  } finally {
    if (controller === current) {
      isLoading.value = false
      controller = null
    }
  }
}

function handleFilterChange() {
  query.pageNum = 1
  void loadPostList()
}

function handleSizeChange() {
  query.pageNum = 1
  void loadPostList()
}

function handleCreate() {
  void router.push('/admin/posts/new')
}

function handleEdit(id) {
  void router.push(`/admin/posts/${encodeURIComponent(id)}/edit`)
}

async function handleDelete(row) {
  if (deletingId.value) {
    return
  }
  try {
    await ElMessageBox.confirm(`《${row.title}》删除后将从公开列表和后台隐藏，确认删除？`, '删除文章', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消'
    })
  } catch {
    return
  }

  deletingId.value = row.id
  try {
    await removePost(row.id)
    ElMessage.success('文章已删除')
    if (postList.value.length === 1 && query.pageNum > 1) {
      query.pageNum -= 1
    }
    await loadPostList()
  } catch {
    // 错误提示由 utils/request.js 统一处理
  } finally {
    deletingId.value = ''
  }
}

onMounted(() => {
  void loadCategories()
  void loadPostList()
})

onBeforeUnmount(() => {
  controller?.abort()
  categoryController?.abort()
})
</script>

<style lang="scss" scoped>
.post-list__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.post-list__heading {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
}

.post-list__card {
  border-radius: 10px;
}

.post-list__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.post-list__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.post-list__select {
  width: 150px;
}

.post-list__total {
  color: var(--hong-ink-muted);
  font-size: 13px;
}

.post-list__title-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.post-list__title-btn {
  padding: 0;
  font-weight: 600;
  white-space: normal;
  text-align: left;
}

.post-list__pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 18px;
}
</style>
