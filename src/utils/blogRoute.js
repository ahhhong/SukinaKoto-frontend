import { SITE_NAME } from '../constants/blog.js'

const CATEGORY_PAGE_PATH = /^\/blog\/posts\/category\/([^/]+)(?:\/page\/([1-9]\d*))?\/?$/
const PAGE_PATH = /^\/blog\/posts\/page\/([1-9]\d*)\/?$/
const POST_PATH = /^\/blog\/posts\/([^/]+)\/?$/

const LEGACY_CATEGORY_HASH = /^blog-content\/category\/([^/]+)(?:\/page\/([1-9]\d*))?$/
const LEGACY_PAGE_HASH = /^blog-content\/page\/([1-9]\d*)$/
const LEGACY_POST_HASH = /^blog-content\/post\/([^/]+)$/

function safeDecode(value) {
  try {
    const decoded = decodeURIComponent(value)
    return decoded || null
  } catch {
    return null
  }
}

/**
 * 解析 history 模式下的博客路径，非博客路径或非法子路径返回 null。
 * @param {string} pathname 路由 pathname（如 /blog/posts/page/2）
 */
export function parseBlogPath(pathname) {
  const normalized = typeof pathname === 'string' ? pathname.trim() : ''
  if (normalized === '/blog' || normalized === '/blog/') {
    return {
      section: 'blog',
      archive: false,
      categoryId: null,
      pageNum: 1,
      postId: null,
      trackPage: 'blog'
    }
  }
  if (normalized === '/blog/posts' || normalized === '/blog/posts/') {
    return {
      section: 'blog',
      archive: true,
      categoryId: null,
      pageNum: 1,
      postId: null,
      trackPage: 'blog-content'
    }
  }

  const pageMatch = PAGE_PATH.exec(normalized)
  if (pageMatch) {
    const pageNum = Number(pageMatch[1])
    if (!Number.isSafeInteger(pageNum) || pageNum < 1) {
      return null
    }
    return {
      section: 'blog',
      archive: true,
      categoryId: null,
      pageNum,
      postId: null,
      trackPage: 'blog-content'
    }
  }

  const categoryMatch = CATEGORY_PAGE_PATH.exec(normalized)
  if (categoryMatch) {
    const categoryId = safeDecode(categoryMatch[1])
    const pageNum = categoryMatch[2] ? Number(categoryMatch[2]) : 1
    if (!categoryId || !Number.isSafeInteger(pageNum) || pageNum < 1) {
      return null
    }
    return {
      section: 'blog',
      archive: true,
      categoryId,
      pageNum,
      postId: null,
      trackPage: 'blog-content'
    }
  }

  const postMatch = POST_PATH.exec(normalized)
  if (postMatch) {
    const segment = postMatch[1]
    if (segment === 'page' || segment === 'category') {
      return null
    }
    const postId = safeDecode(segment)
    if (!postId) {
      return null
    }
    return {
      section: 'blog',
      archive: true,
      categoryId: null,
      pageNum: 1,
      postId,
      trackPage: 'blog-content'
    }
  }

  return null
}

/**
 * 根据分类和页码构造规范化的归档列表 history 路径（第 1 页省略 /page/1）。
 * @param {{ categoryId?: string | null, pageNum?: number }} [options]
 * @returns {string}
 */
export function buildBlogListPath({ categoryId = null, pageNum = 1 } = {}) {
  const normalizedPage = Number.isInteger(pageNum) && pageNum > 1 ? pageNum : 1
  if (categoryId) {
    const base = `/blog/posts/category/${encodeURIComponent(categoryId)}`
    return normalizedPage > 1 ? `${base}/page/${normalizedPage}` : base
  }
  return normalizedPage > 1 ? `/blog/posts/page/${normalizedPage}` : '/blog/posts'
}

/**
 * 根据文章 ID 构造详情 history 路径，置空时退回默认归档。
 * @param {string | null | undefined} postId 文章 ID（字符串）
 * @returns {string}
 */
export function buildBlogPostPath(postId) {
  return postId ? `/blog/posts/${encodeURIComponent(postId)}` : '/blog/posts'
}

/**
 * 将历史版本的 #hash 路由映射为新的 history 路径，便于旧书签平滑迁移。
 * @param {string} hash 包含或不含 # 的 hash 字符串
 * @returns {string | null}
 */
export function resolveLegacyHashToPath(hash) {
  const cleaned = typeof hash === 'string' ? hash.replace(/^#/, '').trim() : ''
  if (!cleaned) {
    return null
  }
  const directMap = {
    intro: '/',
    'content-one': '/archive',
    blog: '/blog',
    'blog-content': '/blog/posts',
    works: '/works',
    me: '/me',
    'backend-login': '/admin/dashboard'
  }
  if (directMap[cleaned]) {
    return directMap[cleaned]
  }
  const pageMatch = LEGACY_PAGE_HASH.exec(cleaned)
  if (pageMatch) {
    return buildBlogListPath({ pageNum: Number(pageMatch[1]) })
  }
  const categoryMatch = LEGACY_CATEGORY_HASH.exec(cleaned)
  if (categoryMatch) {
    const categoryId = safeDecode(categoryMatch[1])
    if (!categoryId) {
      return null
    }
    return buildBlogListPath({
      categoryId,
      pageNum: categoryMatch[2] ? Number(categoryMatch[2]) : 1
    })
  }
  const postMatch = LEGACY_POST_HASH.exec(cleaned)
  if (postMatch) {
    const postId = safeDecode(postMatch[1])
    return postId ? buildBlogPostPath(postId) : null
  }
  return null
}

/**
 * 按路由标题与已加载文章标题格式化浏览器标签页标题。
 * @param {{ routeTitle?: string, postTitle?: string }} [options]
 * @returns {string}
 */
export function formatDocumentTitle({ routeTitle = '', postTitle = '' } = {}) {
  if (postTitle) {
    return `${postTitle} - ${SITE_NAME}`
  }
  if (routeTitle && routeTitle !== SITE_NAME) {
    return `${routeTitle} - ${SITE_NAME}`
  }
  return SITE_NAME
}
