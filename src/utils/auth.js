/** Token 在 localStorage 中存储的统一键名 */
export const TOKEN_KEY = 'hong_admin_token'

let memoryToken = ''

/**
 * 读取当前管理员 JWT 令牌。
 * @returns {string}
 */
export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || memoryToken
  } catch {
    return memoryToken
  }
}

/**
 * 写入管理员 JWT 令牌。
 * @param {string} token JWT 令牌
 */
export function setToken(token) {
  memoryToken = token || ''
  try {
    if (memoryToken) {
      localStorage.setItem(TOKEN_KEY, memoryToken)
    } else {
      localStorage.removeItem(TOKEN_KEY)
    }
  } catch {
    // 浏览器禁用本地存储时降级为当前页面内存持有
  }
}

/** 后台登录成功后的默认落点路径 */
export const DEFAULT_ADMIN_REDIRECT = '/admin/dashboard'

/**
 * 校验并规范化后台回跳地址，仅允许站内 /admin 路径且完整保留 query 与 hash。
 * @param {unknown} rawRedirect 原始 redirect 参数
 * @param {string} [fallback] 非法时的兜底路径
 * @returns {string}
 */
export function resolveSafeAdminRedirect(rawRedirect, fallback = DEFAULT_ADMIN_REDIRECT) {
  if (typeof rawRedirect !== 'string') {
    return fallback
  }
  const trimmed = rawRedirect.trim()
  if (!trimmed || !/^\/admin(?:\/|\?|#|$)/.test(trimmed) || trimmed.startsWith('//')) {
    return fallback
  }
  try {
    const parsed = new URL(trimmed, 'http://localhost')
    if (parsed.origin !== 'http://localhost') {
      return fallback
    }
    if (parsed.pathname !== '/admin' && !parsed.pathname.startsWith('/admin/')) {
      return fallback
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}

/** 清除本地保存的 JWT 令牌 */
export function removeToken() {
  memoryToken = ''
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // 忽略存储访问异常
  }
}
