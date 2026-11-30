/**
 * 站点访问统计页面标识与周期常量，与后端 AnalyticsPageEnum / AnalyticsPeriodEnum 保持一致。
 */
export const ANALYTICS_PAGE = Object.freeze({
  INTRO: 'intro',
  CONTENT_ONE: 'content-one',
  BLOG: 'blog',
  BLOG_CONTENT: 'blog-content',
  BLOG_POST: 'blog-post',
  WORKS: 'works',
  ME: 'me'
})

export const ANALYTICS_PAGE_LABEL = Object.freeze({
  [ANALYTICS_PAGE.INTRO]: '首页',
  [ANALYTICS_PAGE.CONTENT_ONE]: '内容分类',
  [ANALYTICS_PAGE.BLOG]: '博客首页',
  [ANALYTICS_PAGE.BLOG_CONTENT]: '文章归档',
  [ANALYTICS_PAGE.BLOG_POST]: '博客文章',
  [ANALYTICS_PAGE.WORKS]: '作品',
  [ANALYTICS_PAGE.ME]: '关于'
})

export const DEFAULT_ANALYTICS_DAYS = 7

export const ANALYTICS_PERIOD_OPTIONS = Object.freeze([
  { value: 7, label: '最近 7 天' },
  { value: 30, label: '最近 30 天' },
  { value: 90, label: '最近 90 天' }
])
