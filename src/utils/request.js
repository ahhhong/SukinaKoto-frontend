import axios from 'axios'
import { ElMessage } from 'element-plus/es/components/message/index'
import router from '@/router'
import { getToken } from '@/utils/auth'
import { useUserStore } from '@/store/user'
import { INVALID_CREDENTIALS_CODE, RELOGIN_CODES, SUCCESS_CODE } from '@/constants/code'

const service = axios.create({
  baseURL: import.meta.env.VITE_APP_BASE_API || '/api',
  timeout: 10000
})

// 防止多个并发请求同时 401 时重复跳转登录页
let isRelogin = false

/**
 * 登录过期或未授权时清理登录状态并跳转登录页。
 */
function handleUnauthorized() {
  if (isRelogin) {
    return
  }
  isRelogin = true
  useUserStore().clearSession()
  const currentRoute = router.currentRoute.value
  if (currentRoute.path === '/login') {
    isRelogin = false
    return
  }
  ElMessage.warning('登录已过期，请重新登录')
  router
    .replace({ path: '/login', query: { redirect: currentRoute.fullPath } })
    .finally(() => {
      isRelogin = false
    })
}

/**
 * 解析 Blob 形态的后端 JSON 错误体（文件下载失败场景）。
 * @param {Blob} blob 响应体
 * @returns {Promise<{ code?: number, msg?: string } | null>}
 */
async function parseBlobError(blob) {
  if (!(blob instanceof Blob) || !blob.type?.includes('application/json')) {
    return null
  }
  try {
    const text = await blob.text()
    return JSON.parse(text)
  } catch {
    return null
  }
}

/**
 * 根据后端响应或网络异常推导中文提示信息，优先展示后端 msg。
 * @param {import('axios').AxiosError} error
 * @param {{ msg?: string } | null} [blobPayload]
 * @returns {string}
 */
function resolveErrorMessage(error, blobPayload = null) {
  if (blobPayload?.msg) {
    return blobPayload.msg
  }
  const { response } = error
  if (response?.data?.msg) {
    return response.data.msg
  }
  if (error.code === 'ECONNABORTED') {
    return '请求超时，请稍后重试'
  }
  if (!response) {
    return '网络异常，请检查网络连接'
  }
  const statusMessageMap = {
    403: '没有访问权限',
    404: '请求的资源不存在',
    413: '上传文件超出大小限制',
    429: '请求过于频繁，请稍后再试',
    500: '系统繁忙，请稍后重试'
  }
  return statusMessageMap[response.status] || '请求失败'
}

// 请求拦截：自动注入 Bearer Token
service.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// 响应拦截：统一解包 Result<T>、处理文件流异常与 401
service.interceptors.response.use(
  async (response) => {
    if (response.config.responseType === 'blob') {
      const blobError = await parseBlobError(response.data)
      if (blobError) {
        if (RELOGIN_CODES.includes(blobError.code)) {
          handleUnauthorized()
        } else if (!response.config.silent) {
          ElMessage.error(blobError.msg || '文件获取失败')
        }
        return Promise.reject(blobError)
      }
      return response
    }

    const res = response.data
    if (res && res.code === SUCCESS_CODE) {
      return res.data
    }
    if (res && RELOGIN_CODES.includes(res.code)) {
      handleUnauthorized()
    } else if (!response.config.silent) {
      ElMessage.error(res?.msg || '请求失败')
    }
    return Promise.reject(res || new Error('请求失败'))
  },
  async (error) => {
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      return Promise.reject(error)
    }

    const blobPayload = await parseBlobError(error.response?.data)
    const businessCode = blobPayload?.code ?? error.response?.data?.code
    const isAuthFailure =
      error.response?.status === 401 &&
      businessCode !== INVALID_CREDENTIALS_CODE &&
      !error.config?.skipAuthRedirect

    if (isAuthFailure || RELOGIN_CODES.includes(businessCode)) {
      handleUnauthorized()
    } else if (!error.config?.silent) {
      ElMessage.error(resolveErrorMessage(error, blobPayload))
    }
    return Promise.reject(error)
  }
)

export default service
