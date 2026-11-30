import request from '@/utils/request'

/**
 * @typedef {Object} VisitDTO 前台页面访问上报入参
 * @property {string} page 页面标识（AnalyticsPageEnum）
 * @property {string} visitorId 匿名访客 UUID
 */

/**
 * @typedef {Object} DailyVisitVO 单日访问统计
 * @property {string} date 统计日期 YYYY-MM-DD
 * @property {string} views 当日浏览量（字符串）
 * @property {string} visitors 当日独立访客数（字符串）
 */

/**
 * @typedef {Object} PageVisitVO 单页面访问排行
 * @property {string} page 页面标识
 * @property {string} views 页面浏览量（字符串）
 * @property {string} visitors 页面独立访客数（字符串）
 */

/**
 * @typedef {Object} DashboardVO 后台访问统计仪表盘
 * @property {string} views 总浏览量（字符串）
 * @property {string} visitors 去重访客数（字符串）
 * @property {DailyVisitVO[]} daily 每日访问趋势
 * @property {PageVisitVO[]} pages 页面访问排行
 */

/**
 * 上报一次前台页面匿名访问
 * @param {VisitDTO} data 访问信息
 * @returns {Promise<null>}
 */
export function saveVisit(data) {
  return request.post('/visits', data, { silent: true })
}

/**
 * 查询后台访问统计仪表盘
 * @param {number} days 统计天数（7 / 30 / 90）
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<DashboardVO>}
 */
export function getDashboard(days, config = {}) {
  return request.get('/admin/analytics', { params: { days }, ...config })
}
