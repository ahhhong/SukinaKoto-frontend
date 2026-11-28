const CATEGORY_PAGE_ROUTE = /^blog-content\/category\/([^/]+)(?:\/page\/([1-9]\d*))?$/
const PAGE_ROUTE = /^blog-content\/page\/([1-9]\d*)$/
const POST_ROUTE = /^blog-content\/post\/([^/]+)$/

function safeDecode(value) {
  try {
    const decoded = decodeURIComponent(value)
    return decoded || null
  } catch {
    return null
  }
}

/**
 * 解析与 Blog 相关的 hash 路由（不含前导 #）。
 * 非 Blog 路由或非法子路由返回 null，交由外层按普通整页 section 处理。
 */
export function parseBlogRoute(route) {
  if (route === 'blog') {
    return {
      section: 'blog',
      archive: false,
      categoryId: null,
      page: 1,
      postId: null,
      trackPage: 'blog'
    }
  }
  if (route === 'blog-content') {
    return {
      section: 'blog',
      archive: true,
      categoryId: null,
      page: 1,
      postId: null,
      trackPage: 'blog-content'
    }
  }

  const pageMatch = PAGE_ROUTE.exec(route)
  if (pageMatch) {
    const page = Number(pageMatch[1])
    if (!Number.isSafeInteger(page) || page < 1) return null
    return {
      section: 'blog',
      archive: true,
      categoryId: null,
      page,
      postId: null,
      trackPage: 'blog-content'
    }
  }

  const categoryMatch = CATEGORY_PAGE_ROUTE.exec(route)
  if (categoryMatch) {
    const categoryId = safeDecode(categoryMatch[1])
    const page = categoryMatch[2] ? Number(categoryMatch[2]) : 1
    if (!categoryId || !Number.isSafeInteger(page) || page < 1) return null
    return {
      section: 'blog',
      archive: true,
      categoryId,
      page,
      postId: null,
      trackPage: 'blog-content'
    }
  }

  const postMatch = POST_ROUTE.exec(route)
  if (postMatch) {
    const postId = safeDecode(postMatch[1])
    if (!postId) return null
    return {
      section: 'blog',
      archive: true,
      categoryId: null,
      page: 1,
      postId,
      trackPage: 'blog-content'
    }
  }

  return null
}

/** 根据分类和页码构造规范化的归档列表路由（第 1 页省略 /page/1）。 */
export function buildBlogListRoute({ categoryId = null, page = 1 } = {}) {
  const normalizedPage = Number.isInteger(page) && page > 1 ? page : 1
  if (categoryId) {
    const base = `blog-content/category/${encodeURIComponent(categoryId)}`
    return normalizedPage > 1 ? `${base}/page/${normalizedPage}` : base
  }
  return normalizedPage > 1 ? `blog-content/page/${normalizedPage}` : 'blog-content'
}

/** 根据文章 ID 构造详情路由，置空时退回默认归档。 */
export function buildBlogPostRoute(postId) {
  return postId ? `blog-content/post/${encodeURIComponent(postId)}` : 'blog-content'
}

/** 按整页索引、Blog 子状态和文章标题计算浏览器标签页标题。 */
export function formatDocumentTitle({ pageIndex, postTitle = '' } = {}) {
  const site = 'SukinaKoto'
  if (pageIndex === 2) {
    return postTitle ? `${postTitle} - ${site}` : `Blog - ${site}`
  }
  const sectionTitles = {
    3: '后台管理',
    4: 'Works',
    5: 'Me'
  }
  const prefix = sectionTitles[pageIndex]
  return prefix ? `${prefix} - ${site}` : site
}
