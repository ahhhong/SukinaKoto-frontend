/**
 * 博客、留言与前台板块共用常量，与后端枚举和校验上限保持一致。
 */
export const POST_STATUS = Object.freeze({
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived'
})

export const POST_STATUS_LABEL = Object.freeze({
  [POST_STATUS.DRAFT]: '草稿',
  [POST_STATUS.PUBLISHED]: '已发布',
  [POST_STATUS.ARCHIVED]: '已下架'
})

export const POST_STATUS_TAG_TYPE = Object.freeze({
  [POST_STATUS.DRAFT]: 'info',
  [POST_STATUS.PUBLISHED]: 'success',
  [POST_STATUS.ARCHIVED]: 'warning'
})

export const POST_STATUS_OPTIONS = Object.freeze([
  { value: POST_STATUS.DRAFT, label: POST_STATUS_LABEL[POST_STATUS.DRAFT] },
  { value: POST_STATUS.PUBLISHED, label: POST_STATUS_LABEL[POST_STATUS.PUBLISHED] },
  { value: POST_STATUS.ARCHIVED, label: POST_STATUS_LABEL[POST_STATUS.ARCHIVED] }
])

export const DEFAULT_PAGE_NUM = 1
export const DEFAULT_PAGE_SIZE = 10
export const PUBLIC_BLOG_PAGE_SIZE = 12
export const MAX_PAGE_SIZE = 100

export const MAX_TITLE_LENGTH = 255
export const MAX_SUMMARY_LENGTH = 500
export const MAX_CONTENT_LENGTH = 50000
export const MAX_COVER_URL_LENGTH = 500
export const MESSAGE_MAX_LENGTH = 120
export const MAX_ATTACHMENT_SIZE = 20 * 1024 * 1024

export const MEDIA_PATH_PREFIX = '/api/media/'
export const IMAGE_EXTENSION_PATTERN = /\.(png|jpe?g|gif|webp)$/i

export const SITE_NAME = 'SukinaKoto'

/**
 * 构建前台五大入口卡片与导航配置。
 * @param {string} [baseUrl] 静态资源根路径
 */
export function buildArchiveCards(baseUrl = '/') {
  const root = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  return Object.freeze([
    {
      id: 'home',
      number: '01',
      label: 'HOME',
      subtitle: '开场序幕',
      targetPage: 0,
      path: '/',
      fit: 'cover',
      positionX: 0.56,
      positionY: 0.5,
      lineSrc: `${root}home/line.png`,
      colorSrc: `${root}home/color.webp`
    },
    {
      id: 'blog',
      number: '02',
      label: 'BLOG',
      subtitle: '文章归档',
      targetPage: 2,
      path: '/blog',
      fit: 'cover',
      positionX: 0.68,
      positionY: 0.45,
      lineSrc: `${root}archive/2-1.png`,
      colorSrc: `${root}archive/2-2.webp`
    },
    {
      id: 'works',
      number: '03',
      label: 'WORKS',
      subtitle: '作品陈列',
      targetPage: 3,
      path: '/works',
      fit: 'cover',
      positionX: 0.5,
      positionY: 0.45,
      lineSrc: `${root}archive/3-1.png`,
      colorSrc: `${root}archive/3-2.webp`
    },
    {
      id: 'me',
      number: '04',
      label: 'ME',
      subtitle: '关于与留言',
      targetPage: 4,
      path: '/me',
      fit: 'cover',
      positionX: 0.46,
      positionY: 0.28,
      lineSrc: `${root}archive/4-1.png`,
      colorSrc: `${root}archive/4-2.webp`
    },
    {
      id: 'backend',
      number: '05',
      label: 'BACKEND',
      subtitle: '后台管理',
      targetPage: -1,
      path: '/admin/dashboard',
      fit: 'cover',
      positionX: 0.72,
      positionY: 0.48,
      lineSrc: `${root}archive/5-1.png`,
      colorSrc: `${root}archive/5-2.webp`
    }
  ])
}
