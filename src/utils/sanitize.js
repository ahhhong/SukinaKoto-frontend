import DOMPurify from 'dompurify'

const SAFE_PROTOCOL_PATTERN = /^(https?:|mailto:|\/(?!\/)|#)/i

/**
 * 校验链接地址是否使用安全协议（仅允许 http/https、mailto 与站内相对路径，拦截 javascript: 注入）。
 * @param {string | null | undefined} url 待校验地址
 * @param {{ allowBlob?: boolean }} [options] 选项
 * @returns {boolean}
 */
export function isSafeUrl(url, { allowBlob = false } = {}) {
  if (typeof url !== 'string') {
    return false
  }
  const trimmed = url.trim()
  if (!trimmed) {
    return false
  }
  if (allowBlob && trimmed.startsWith('blob:')) {
    return true
  }
  return SAFE_PROTOCOL_PATTERN.test(trimmed)
}

/**
 * 使用 DOMPurify 过滤富文本/Markdown 渲染产出的 HTML，并二次清洗不安全链接协议。
 * @param {string} dirtyHtml 未过滤 HTML
 * @param {{ allowBlobImages?: boolean }} [options] 选项
 * @returns {string}
 */
export function sanitizeHtml(dirtyHtml, { allowBlobImages = false } = {}) {
  if (!dirtyHtml) {
    return ''
  }
  const clean = DOMPurify.sanitize(dirtyHtml, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['target', 'rel', 'loading', 'decoding'],
    ALLOW_UNKNOWN_PROTOCOLS: false
  })

  if (typeof DOMParser === 'undefined') {
    return clean
  }
  const doc = new DOMParser().parseFromString(clean, 'text/html')
  for (const anchor of doc.querySelectorAll('a[href]')) {
    const href = anchor.getAttribute('href') || ''
    if (!isSafeUrl(href)) {
      anchor.removeAttribute('href')
    }
  }
  for (const img of doc.querySelectorAll('img[src]')) {
    const src = img.getAttribute('src') || ''
    if (!isSafeUrl(src, { allowBlob: allowBlobImages })) {
      img.removeAttribute('src')
    }
  }
  return doc.body.innerHTML
}
