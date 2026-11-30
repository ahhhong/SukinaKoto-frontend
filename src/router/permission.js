import { DEFAULT_ADMIN_REDIRECT, getToken, resolveSafeAdminRedirect } from '@/utils/auth'
import { formatDocumentTitle, resolveLegacyHashToPath } from '@/utils/blogRoute'
import { useUserStore } from '@/store/user'

/** 无需鉴权的公开路由白名单前缀或路径 */
const PUBLIC_PATHS = Object.freeze(['/', '/archive', '/blog', '/works', '/me', '/login', '/403'])

function isPublicPath(path) {
  return PUBLIC_PATHS.includes(path) || path.startsWith('/blog/')
}

function resolveAdminTargetLocation(router, rawRedirect) {
  const safeTarget = resolveSafeAdminRedirect(rawRedirect, DEFAULT_ADMIN_REDIRECT)
  const resolved = router.resolve(safeTarget)
  if (!resolved.matched.some((record) => record.meta?.requiresAuth)) {
    return { path: DEFAULT_ADMIN_REDIRECT, replace: true }
  }
  return {
    path: resolved.path,
    query: resolved.query,
    hash: resolved.hash,
    replace: true
  }
}

/**
 * 安装全局路由权限与标题守卫。
 * @param {import('vue-router').Router} router Vue Router 实例
 */
export function setupRouterPermission(router) {
  router.beforeEach(async (to) => {
    // 兼容历史版本 /#blog-content/... 等 hash 书签链接，自动重定向到 history 路径
    if (to.path === '/' && to.hash) {
      const migratedPath = resolveLegacyHashToPath(to.hash)
      if (migratedPath) {
        return { path: migratedPath, query: to.query, replace: true }
      }
    }

    const token = getToken()
    const userStore = useUserStore()
    const requiresAuth = to.matched.some((record) => record.meta?.requiresAuth)

    if (!requiresAuth && isPublicPath(to.path)) {
      if (to.path === '/login' && token) {
        try {
          if (!userStore.userInfo) {
            await userStore.fetchUserInfo({ silent: true })
          }
          return resolveAdminTargetLocation(router, to.query.redirect)
        } catch {
          userStore.clearSession()
        }
      }
      return true
    }

    if (!token) {
      return { path: '/login', query: { redirect: to.fullPath } }
    }

    if (!userStore.userInfo) {
      try {
        await userStore.fetchUserInfo({ silent: true })
      } catch {
        userStore.clearSession()
        return { path: '/login', query: { redirect: to.fullPath } }
      }
    }

    const requiredRoles = to.matched.flatMap((record) => record.meta?.roles || [])
    if (requiredRoles.length > 0 && !requiredRoles.some((role) => userStore.roles.includes(role))) {
      return { path: '/403', replace: true }
    }

    return true
  })

  router.afterEach((to) => {
    document.title = formatDocumentTitle({ routeTitle: String(to.meta?.title || '') })
  })
}
