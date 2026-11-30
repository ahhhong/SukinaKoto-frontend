import request from '@/utils/request'

/**
 * @typedef {Object} LoginDTO 管理员登录入参
 * @property {string} username 管理员账号
 * @property {string} password 管理员密码
 */

/**
 * @typedef {Object} AdminUserVO 管理员基本信息
 * @property {string} id 管理员 ID（字符串）
 * @property {string} username 管理员用户名
 */

/**
 * @typedef {Object} LoginVO 管理员登录返回凭证
 * @property {string} token JWT 访问令牌
 * @property {string} tokenType 令牌类型（Bearer）
 * @property {string} expiresIn 令牌有效期（秒，后端 Long 序列化为字符串）
 * @property {AdminUserVO} user 当前管理员信息
 */

/**
 * 管理员登录并获取 JWT 令牌
 * @param {LoginDTO} data 登录凭据
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<LoginVO>}
 */
export function loginAdmin(data, config = {}) {
  return request.post('/admin/login', data, config)
}

/**
 * 获取当前已登录管理员信息
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<AdminUserVO>}
 */
export function getCurrentAdmin(config = {}) {
  return request.get('/admin/session', config)
}

/**
 * 退出登录并注销当前 JWT 令牌
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<null>}
 */
export function logoutAdmin(config = {}) {
  return request.delete('/admin/session', config)
}
