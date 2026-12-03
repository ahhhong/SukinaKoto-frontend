import { onBeforeUnmount, ref } from 'vue'
import { buildMeProfile } from '@/constants/me'

const COPY_FEEDBACK_DURATION = 1800

/**
 * Me 页面数据适配与剪贴板交互组合式函数。
 * 当前读取前端结构化配置，后续接入后端接口或聊天分身上下文时可直接在此层扩展。
 *
 * @param {string} [baseUrl] 静态资源根路径
 */
export function useMeProfile(baseUrl = import.meta.env.BASE_URL) {
  const profile = ref(buildMeProfile(baseUrl))
  const copiedId = ref('')
  let copyTimer = 0

  function clearCopyTimer() {
    if (copyTimer) {
      window.clearTimeout(copyTimer)
      copyTimer = 0
    }
  }

  /**
   * 复制联系方式文本并触发轻提示状态
   * @param {string} id 联系方式唯一 ID
   * @param {string} text 待复制内容
   */
  async function copyContactValue(id, text) {
    if (!text) {
      return false
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        const input = document.createElement('textarea')
        input.value = text
        input.setAttribute('readonly', '')
        input.style.position = 'fixed'
        input.style.opacity = '0'
        document.body.appendChild(input)
        input.select()
        document.execCommand('copy')
        document.body.removeChild(input)
      }
      copiedId.value = id
      clearCopyTimer()
      copyTimer = window.setTimeout(() => {
        copiedId.value = ''
        copyTimer = 0
      }, COPY_FEEDBACK_DURATION)
      return true
    } catch {
      return false
    }
  }

  onBeforeUnmount(clearCopyTimer)

  return {
    profile,
    copiedId,
    copyContactValue
  }
}
