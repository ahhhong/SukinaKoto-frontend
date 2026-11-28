// Blog 的公共 GET 请求共用此方法，取消信号由调用组件提供。
async function getJson(path, signal) {
  // 使用同源 URL 请求 JSON。组件切换页面时可以终止这次网络请求。
  const response = await fetch(path, { signal, headers: { Accept: 'application/json' } })
  // 404 表示文章不存在或已下架。其他非成功状态交给界面显示通用错误。
  if (response.status === 404) throw new Error('文章不存在或已下架')
  if (!response.ok) throw new Error('暂时无法加载，请重试')
  // 只有成功响应才尝试解析 JSON，并将解析结果交回组件。
  return response.json()
}

// 获取公开文章分类列表，用于归档顶部的分类筛选。
export async function listCategories(signal) {
  const { categories } = await getJson('/api/categories', signal)
  return categories
}

// 用 URLSearchParams 构造页码和可选分类参数，返回文章摘要和服务端分页信息。
export function listPosts(page, signal, categoryId = null) {
  const params = new URLSearchParams({ page })
  if (categoryId) params.set('categoryId', categoryId)
  return getJson('/api/posts?' + params, signal)
}

// 编码路径中的文章 ID，从详情响应的 post 字段提取正文、元数据、附件和上下篇。
export async function getPost(id, signal) {
  const { post } = await getJson('/api/posts/' + encodeURIComponent(id), signal)
  return post
}
