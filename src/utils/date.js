import dayjs from 'dayjs'

export const STANDARD_DATE_TIME_FORMAT = 'YYYY-MM-DD HH:mm:ss'

/**
 * 格式化日期时间为标准格式 YYYY-MM-DD HH:mm:ss。
 * @param {string | number | Date | null | undefined} value 原始时间值
 * @returns {string}
 */
export function formatDateTime(value) {
  if (!value) {
    return ''
  }
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format(STANDARD_DATE_TIME_FORMAT) : ''
}

/**
 * 格式化日期为 YYYY/MM/DD（前台文章列表与详情展示）。
 * @param {string | number | Date | null | undefined} value 原始时间值
 * @returns {string}
 */
export function formatDisplayDate(value) {
  if (!value) {
    return ''
  }
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('YYYY/MM/DD') : ''
}

/**
 * 格式化日期为 MM/DD（仪表盘趋势图横轴展示）。
 * @param {string | number | Date | null | undefined} value 日期字符串
 * @returns {string}
 */
export function formatShortDay(value) {
  if (!value) {
    return ''
  }
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format('MM/DD') : ''
}
