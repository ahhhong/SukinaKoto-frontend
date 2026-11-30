import { shallowRef } from 'vue'
import { isSafeUrl, sanitizeHtml } from '@/utils/sanitize'

let rendererPromise = null

function configureMarkdown(md) {
  const defaultLink =
    md.renderer.rules.link_open ??
    ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options))

  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = tokens[idx].attrGet('href') ?? ''
    if (!isSafeUrl(href)) {
      tokens[idx].attrSet('href', '')
    } else if (/^https?:\/\//i.test(href) && typeof window !== 'undefined' && !href.startsWith(window.location.origin)) {
      tokens[idx].attrSet('target', '_blank')
      tokens[idx].attrSet('rel', 'noopener noreferrer')
    }
    return defaultLink(tokens, idx, options, env, self)
  }

  const defaultImage = md.renderer.rules.image
  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    tokens[idx].attrSet('loading', 'lazy')
    tokens[idx].attrSet('decoding', 'async')
    return defaultImage(tokens, idx, options, env, self)
  }
  return md
}

async function loadMarkdownRenderer() {
  if (!rendererPromise) {
    rendererPromise = Promise.all([import('markdown-it'), import('@/utils/highlight')])
      .then(([{ default: MarkdownIt }, { default: hljs }]) =>
        configureMarkdown(
          new MarkdownIt({
            html: false,
            linkify: true,
            highlight(code, lang) {
              const language = lang?.trim().toLowerCase()
              return language && hljs.getLanguage(language)
                ? hljs.highlight(code, { language, ignoreIllegals: true }).value
                : ''
            }
          })
        )
      )
      .catch((error) => {
        // 清理失败的动态导入 Promise，避免后续点击重试时被永久锁定在 rejected 状态
        rendererPromise = null
        throw error
      })
  }
  return rendererPromise
}

/**
 * Markdown 按需渲染与安全消毒组合式函数（内置 DOMPurify 过滤与协议白名单校验）。
 */
export function useBlogMarkdown() {
  const renderer = shallowRef(null)

  async function ensureRenderer() {
    if (!renderer.value) {
      renderer.value = await loadMarkdownRenderer()
    }
    return renderer.value
  }

  /**
   * 将 Markdown 文本渲染为安全的 HTML 字符串。
   * @param {string} source Markdown 原文
   * @param {{ allowBlobImages?: boolean }} [options] 选项
   * @returns {string}
   */
  function renderSafeMarkdown(source, options = {}) {
    if (!source || !renderer.value) {
      return ''
    }
    return sanitizeHtml(renderer.value.render(source), options)
  }

  return {
    renderer,
    ensureRenderer,
    renderSafeMarkdown
  }
}
