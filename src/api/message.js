import request from '@/utils/request'

/**
 * @typedef {Object} MessageVO 公开留言信息
 * @property {string} id 留言 ID（字符串）
 * @property {string} content 留言正文
 * @property {string} createTime 创建时间 yyyy-MM-dd HH:mm:ss
 */

/**
 * @typedef {Object} MessageCreateDTO 新增留言入参
 * @property {string} content 留言正文（1-120 字符）
 */

/**
 * 查询最新公开留言列表
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<MessageVO[]>}
 */
export function listMessages(config = {}) {
  return request.get('/messages', config)
}

/**
 * 提交一条公开留言
 * @param {MessageCreateDTO} data 留言内容
 * @param {import('axios').AxiosRequestConfig} [config] 附加请求配置
 * @returns {Promise<MessageVO>}
 */
export function saveMessage(data, config = {}) {
  return request.post('/messages', data, config)
}
