import { saveVisit } from '@/api/analytics'

const VISITOR_STORAGE_KEY = 'hong.analytics.visitor'
const UUID_V4_PATTERN = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i

let cachedVisitorId = ''
let lastVisitKey = ''

/**
 * 获取或生成当前浏览器的匿名访客 UUID v4。
 * @returns {string}
 */
export function getVisitorId() {
  if (cachedVisitorId) {
    return cachedVisitorId
  }
  try {
    const stored = localStorage.getItem(VISITOR_STORAGE_KEY)
    if (stored && UUID_V4_PATTERN.test(stored)) {
      cachedVisitorId = stored
      return cachedVisitorId
    }
  } catch {
    // 禁用 localStorage 时降级为本次页面会话内内存去重
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  cachedVisitorId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`

  try {
    localStorage.setItem(VISITOR_STORAGE_KEY, cachedVisitorId)
  } catch {
    // 忽略存储写入异常
  }
  return cachedVisitorId
}

/**
 * 上报一次前台页面匿名访问（静默失败，不打断用户浏览）。
 * @param {string | null} page 页面标识（AnalyticsPageEnum）
 * @param {string} [detail] 可选去重后缀（如文章 ID）
 */
export function recordSiteVisit(page, detail = '') {
  const visitKey = `${page || ''}:${detail}`
  if (visitKey === lastVisitKey) {
    return
  }
  lastVisitKey = visitKey
  if (!page || typeof window === 'undefined' || !window.crypto?.getRandomValues) {
    return
  }
  void saveVisit({ page, visitorId: getVisitorId() }).catch(() => {})
}
