import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getCurrentAdmin, loginAdmin, logoutAdmin } from '@/api/auth'
import { getToken, removeToken, setToken } from '@/utils/auth'

/** 后台管理员唯一角色标识 */
export const ADMIN_ROLE = 'ADMIN'

export const useUserStore = defineStore('user', () => {
  const token = ref(getToken())
  const userInfo = ref(null)

  const isLoggedIn = computed(() => Boolean(token.value))
  const roles = computed(() => (userInfo.value ? [ADMIN_ROLE] : []))

  /**
   * 仅清理前端本地登录态（不发登出请求，供 401 失效场景使用）。
   */
  function clearSession() {
    token.value = ''
    userInfo.value = null
    removeToken()
  }

  /**
   * 执行管理员登录并持久化 JWT 令牌。
   * @param {{ username: string, password: string }} credentials 登录凭据
   */
  async function login(credentials) {
    const result = await loginAdmin(credentials, { skipAuthRedirect: true })
    token.value = result.token
    userInfo.value = result.user
    setToken(result.token)
    return result
  }

  /**
   * 校验当前 JWT 令牌并拉取管理员身份信息。
   * @param {{ silent?: boolean }} [options] 选项
   */
  async function fetchUserInfo(options = {}) {
    const user = await getCurrentAdmin({
      silent: Boolean(options.silent),
      skipAuthRedirect: true
    })
    userInfo.value = user
    return user
  }

  /**
   * 主动退出登录：通知后端拉黑 JWT 并清空本地会话。
   */
  async function logout() {
    const hasToken = Boolean(token.value)
    try {
      if (hasToken) {
        await logoutAdmin({ silent: true, skipAuthRedirect: true })
      }
    } finally {
      clearSession()
    }
  }

  return {
    token,
    userInfo,
    isLoggedIn,
    roles,
    clearSession,
    login,
    fetchUserInfo,
    logout
  }
})
