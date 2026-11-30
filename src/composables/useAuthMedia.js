import { onBeforeUnmount, reactive } from 'vue'
import { getAttachmentBlob } from '@/api/blog'
import { MEDIA_PATH_PREFIX } from '@/constants/blog'

const MEDIA_ID_PATTERN = /^\/api\/media\/(\d+)$/

/**
 * 解析 HTML 片段中所有 <img src="/api/media/..."> 的站内媒体路径（忽略正文文本与代码块）。
 * @param {string} html 已清洗的 HTML
 * @returns {string[]}
 */
export function extractPreviewImageMediaUrls(html) {
  if (!html || !html.includes(MEDIA_PATH_PREFIX) || typeof DOMParser === 'undefined') {
    return []
  }
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const urls = new Set()
  for (const img of doc.querySelectorAll('img[src]')) {
    const src = (img.getAttribute('src') || '').trim()
    if (MEDIA_ID_PATTERN.test(src)) {
      urls.add(src)
    }
  }
  return Array.from(urls)
}

/**
 * 仅替换 HTML 片段内 <img src="/api/media/..."> 属性，避免误改技术文章正文或代码块中的路径文本。
 * @param {string} html 已清洗的 HTML
 * @param {Record<string, string>} previewMap 已加载的媒体路径 -> ObjectURL 映射
 * @returns {string}
 */
export function rewriteImgMediaSources(html, previewMap) {
  if (!html || !html.includes(MEDIA_PATH_PREFIX) || typeof DOMParser === 'undefined') {
    return html
  }
  const doc = new DOMParser().parseFromString(html, 'text/html')
  let mutated = false
  for (const img of doc.querySelectorAll('img[src]')) {
    const src = (img.getAttribute('src') || '').trim()
    if (!MEDIA_ID_PATTERN.test(src)) {
      continue
    }
    const objectUrl = previewMap[src]
    if (objectUrl) {
      img.setAttribute('src', objectUrl)
    } else {
      // 鉴权 Blob 尚未就绪时先移除 src，避免浏览器发出无 Bearer 头的 404/401 请求
      img.removeAttribute('src')
      img.setAttribute('data-media-pending', src)
    }
    mutated = true
  }
  return mutated ? doc.body.innerHTML : html
}

/**
 * 后台草稿附件鉴权预览与下载组合式函数。
 * 切换 JWT Bearer 后 <img> / <a> 无法自动携带 Authorization 头，因此通过 Axios 请求 Blob 并管理 ObjectURL 生命周期。
 */
export function useAuthMedia() {
  const previewMap = reactive({})
  const pendingMap = new Map()
  const failedUrls = new Set()
  const downloadingIds = new Set()
  let abortController = new AbortController()
  let disposed = false

  /**
   * 解析 /api/media/{id} 中的附件 ID。
   * @param {string | null | undefined} url
   * @returns {string}
   */
  function extractMediaId(url) {
    if (typeof url !== 'string') {
      return ''
    }
    const match = MEDIA_ID_PATTERN.exec(url.trim())
    return match ? match[1] : ''
  }

  /**
   * 确保指定 /api/media/{id} 路径已通过鉴权加载为本地 ObjectURL。
   * @param {string | null | undefined} url 站内媒体路径
   * @returns {Promise<string>}
   */
  async function ensureMediaPreview(url) {
    if (disposed || !url || !url.startsWith(MEDIA_PATH_PREFIX)) {
      return url || ''
    }
    if (previewMap[url]) {
      return previewMap[url]
    }
    if (failedUrls.has(url)) {
      return ''
    }
    if (pendingMap.has(url)) {
      return pendingMap.get(url)
    }
    const mediaId = extractMediaId(url)
    if (!mediaId) {
      return ''
    }
    const currentController = abortController
    const task = getAttachmentBlob(mediaId, { silent: true, signal: currentController.signal })
      .then((response) => {
        if (disposed || currentController.signal.aborted) {
          return ''
        }
        const objectUrl = URL.createObjectURL(response.data)
        previewMap[url] = objectUrl
        return objectUrl
      })
      .catch(() => {
        if (!disposed && !currentController.signal.aborted) {
          failedUrls.add(url)
        }
        return ''
      })
      .finally(() => {
        if (pendingMap.get(url) === task) {
          pendingMap.delete(url)
        }
      })
    pendingMap.set(url, task)
    return task
  }

  /**
   * 预取预览 HTML 中引用的所有站内图片附件（应在 watch 中调用，而非 computed）。
   * @param {string} html 已清洗的预览 HTML
   */
  function prefetchPreviewHtmlMedia(html) {
    for (const url of extractPreviewImageMediaUrls(html)) {
      void ensureMediaPreview(url)
    }
  }

  /**
   * 纯函数地将 HTML 片段内 img[src="/api/media/..."] 替换为已加载的 ObjectURL。
   * @param {string} html 已清洗的预览 HTML
   * @returns {string}
   */
  function rewritePreviewHtmlMedia(html) {
    return rewriteImgMediaSources(html, previewMap)
  }

  /**
   * 带鉴权请求下载指定附件文件（按附件 ID 去重，防止并发重复下载）。
   * @param {{ id: string, fileName: string }} attachment 附件信息
   */
  async function downloadAttachment(attachment) {
    if (!attachment?.id || downloadingIds.has(attachment.id)) {
      return
    }
    downloadingIds.add(attachment.id)
    try {
      const response = await getAttachmentBlob(attachment.id)
      const objectUrl = URL.createObjectURL(response.data)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = attachment.fileName || `attachment-${attachment.id}`
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
    } catch {
      // 错误提示由 utils/request.js 统一处理，此处避免未捕获 Promise 拒绝
    } finally {
      downloadingIds.delete(attachment.id)
    }
  }

  /**
   * 释放当前缓存的 ObjectURL 并中止在途预览请求（切换文章或卸载时调用）。
   */
  function revokeAll() {
    abortController.abort()
    abortController = new AbortController()
    for (const objectUrl of Object.values(previewMap)) {
      URL.revokeObjectURL(objectUrl)
    }
    for (const key of Object.keys(previewMap)) {
      delete previewMap[key]
    }
    pendingMap.clear()
    failedUrls.clear()
  }

  onBeforeUnmount(() => {
    disposed = true
    revokeAll()
  })

  return {
    previewMap,
    ensureMediaPreview,
    prefetchPreviewHtmlMedia,
    rewritePreviewHtmlMedia,
    downloadAttachment,
    revokeAll
  }
}
