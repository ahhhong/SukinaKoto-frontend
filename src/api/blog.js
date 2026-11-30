import request from '@/utils/request'

/**
 * @typedef {Object} CategoryVO 文章分类信息
 * @property {string} id 分类 ID（字符串）
 * @property {string} name 分类名称
 * @property {number} sort 排序权重
 */

/**
 * @typedef {Object} AttachmentVO 文章附件信息
 * @property {string} id 附件 ID（字符串）
 * @property {string} fileName 原始文件名
 * @property {string} url 站内附件访问路径 /api/media/{id}
 * @property {string} fileSize 文件大小（字节，字符串）
 */

/**
 * @typedef {Object} NeighborPostVO 相邻文章导航
 * @property {string} id 文章 ID（字符串）
 * @property {string} title 文章标题
 */

/**
 * @typedef {Object} PublicPostSummaryVO 公开文章摘要
 * @property {string} id 文章 ID（字符串）
 * @property {string} title 文章标题
 * @property {string} summary 文章摘要
 * @property {string | null} coverUrl 封面路径
 * @property {string} categoryId 分类 ID（字符串）
 * @property {string} categoryName 分类名称
 * @property {string} viewCount 阅读次数（字符串）
 * @property {boolean} isTop 是否置顶
 * @property {string} publishedAt 发布时间 yyyy-MM-dd HH:mm:ss
 */

/**
 * @typedef {PublicPostSummaryVO & {
 *   contentMarkdown: string,
 *   attachments: AttachmentVO[],
 *   prev: NeighborPostVO | null,
 *   next: NeighborPostVO | null
 * }} PublicPostDetailVO 公开文章详情
 */

/**
 * @typedef {Object} AdminPostSummaryVO 后台文章摘要
 * @property {string} id 文章 ID（字符串）
 * @property {string} title 文章标题
 * @property {string} summary 文章摘要
 * @property {string | null} coverUrl 封面路径
 * @property {string} categoryId 分类 ID（字符串）
 * @property {string} categoryName 分类名称
 * @property {string} viewCount 阅读次数（字符串）
 * @property {boolean} isTop 是否置顶
 * @property {string} status 发布状态 draft / published / archived
 * @property {string} createTime 创建时间 yyyy-MM-dd HH:mm:ss
 * @property {string} updateTime 更新时间 yyyy-MM-dd HH:mm:ss
 * @property {string | null} publishedAt 发布时间
 */

/**
 * @typedef {AdminPostSummaryVO & {
 *   contentMarkdown: string,
 *   attachments: AttachmentVO[]
 * }} AdminPostDetailVO 后台文章详情
 */

/**
 * @typedef {Object} PostQuery 文章分页筛选参数
 * @property {number} pageNum 页码，从 1 开始
 * @property {number} pageSize 每页条数，最大 100
 * @property {string} [categoryId] 分类 ID（字符串）
 * @property {string} [status] 发布状态（后台列表可用）
 */

/**
 * @typedef {Object} ArticleCreateDTO 新增文章草稿入参
 * @property {string} title 文章标题
 * @property {string} [summary] 文章摘要
 * @property {string} [contentMarkdown] Markdown 正文
 * @property {string} [categoryId] 分类 ID
 * @property {boolean} [isTop] 是否置顶
 */

/**
 * @typedef {Object} ArticleUpdateDTO 全量更新文章入参
 * @property {string} title 文章标题
 * @property {string} [summary] 文章摘要
 * @property {string} [contentMarkdown] Markdown 正文
 * @property {string | null} [coverUrl] 封面路径
 * @property {string} categoryId 分类 ID
 * @property {boolean} isTop 是否置顶
 * @property {string} status 发布状态 draft / published / archived
 */

/**
 * 查询公开文章分类列表
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<CategoryVO[]>}
 */
export function listCategories(config = {}) {
  return request.get('/categories', config)
}

/**
 * 分页查询公开文章摘要列表
 * @param {PostQuery} query 分页与分类筛选参数
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<{ total: string | number, records: PublicPostSummaryVO[] }>}
 */
export function pagePublicPosts(query, config = {}) {
  return request.get('/posts', { params: query, ...config })
}

/**
 * 查询公开文章详情
 * @param {string} id 文章 ID
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<PublicPostDetailVO>}
 */
export function getPublicPost(id, config = {}) {
  return request.get(`/posts/${encodeURIComponent(id)}`, config)
}

/**
 * 后台分页查询全部状态文章列表
 * @param {PostQuery} query 分页、分类与状态筛选参数
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<{ total: string | number, records: AdminPostSummaryVO[] }>}
 */
export function pageAdminPosts(query, config = {}) {
  return request.get('/admin/posts', { params: query, ...config })
}

/**
 * 后台按 ID 查询文章完整详情
 * @param {string} id 文章 ID
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<AdminPostDetailVO>}
 */
export function getAdminPost(id, config = {}) {
  return request.get(`/admin/posts/${encodeURIComponent(id)}`, config)
}

/**
 * 后台新增文章草稿
 * @param {ArticleCreateDTO} data 新增文章请求体
 * @returns {Promise<AdminPostDetailVO>}
 */
export function savePost(data) {
  return request.post('/admin/posts', data)
}

/**
 * 后台全量更新指定文章（PUT）
 * @param {string} id 文章 ID
 * @param {ArticleUpdateDTO} data 修改文章请求体
 * @returns {Promise<AdminPostDetailVO>}
 */
export function updatePost(id, data) {
  return request.put(`/admin/posts/${encodeURIComponent(id)}`, data)
}

/**
 * 后台逻辑删除指定文章
 * @param {string} id 文章 ID
 * @returns {Promise<null>}
 */
export function removePost(id) {
  return request.delete(`/admin/posts/${encodeURIComponent(id)}`)
}

/** 附件上传与大文件下载的默认超时时间（20 MB 文件在弱网下需长于常规 10s 接口超时） */
const ATTACHMENT_REQUEST_TIMEOUT = 120000

/**
 * 后台上传文章附件
 * @param {string} id 文章 ID
 * @param {FormData} formData 包含 file 字段的表单数据
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<AttachmentVO>}
 */
export function saveAttachment(id, formData, config = {}) {
  return request.post(`/admin/posts/${encodeURIComponent(id)}/attachments`, formData, {
    timeout: ATTACHMENT_REQUEST_TIMEOUT,
    ...config
  })
}

/**
 * 获取附件二进制流（用于管理员鉴权预览草稿附件或触发受控下载）
 * @param {string} id 附件 ID
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<import('axios').AxiosResponse<Blob>>}
 */
export function getAttachmentBlob(id, config = {}) {
  return request.get(`/media/${encodeURIComponent(id)}`, {
    responseType: 'blob',
    timeout: ATTACHMENT_REQUEST_TIMEOUT,
    ...config
  })
}
