import { onBeforeUnmount, ref } from 'vue'
import { listMessages, saveMessage } from '@/api/message'
import { MESSAGE_MAX_LENGTH } from '@/constants/blog'
import { computeActiveTarget, createMessagePicker, cryptoRandom, pickFreeLane } from '@/utils/messageShuffle'

const LANE_COUNT = 5
const MIN_FLIGHT_SECONDS = 18
const FLIGHT_SPAN_SECONDS = 6
const MAX_ENTRY_DELAY_SECONDS = 1.6
const INITIAL_SPREAD_RATIO = 0.82
const INITIAL_SLOT_PADDING = 0.12
const INITIAL_SLOT_JITTER = 0.76

const DEMO_MESSAGES = [
  '来小窝坐坐，留下一个脚印。',
  '今天也要开心呀！',
  '这个开场好帅 ⚡',
  '路过，打个招呼～',
  '喜欢这里的氛围。',
  '善逸！雷之呼吸！',
  '愿你今天遇见好事。',
  '下次还来玩。',
  '你好呀，屏幕前的朋友。',
  '收藏了这个小角落。'
].map((content, index) => ({ id: `demo-${index}`, content }))

/**
 * 首页弹幕留言板的数据加载、轨道调度与提交逻辑。
 */
export function useMessageBoard() {
  const isPreview = import.meta.env.VITE_APP_MESSAGE_PREVIEW === 'true'
  const picker = createMessagePicker()
  const messageList = ref([])
  const lanes = ref(Array(LANE_COUNT).fill(null))
  const isLoading = ref(false)
  const isSending = ref(false)
  const loadError = ref('')
  const sendError = ref('')
  const statusText = ref('')

  const demoStore = [...DEMO_MESSAGES]
  const controller = new AbortController()
  let previewSerial = 0
  let flightSerial = 0
  let disposed = false

  function createFlight(message, { initial = false, isNew = false, slot = 0, count = 1 } = {}) {
    const duration = Number((MIN_FLIGHT_SECONDS + cryptoRandom() * FLIGHT_SPAN_SECONDS).toFixed(2))
    let delay = 0
    if (initial) {
      const progress =
        ((slot + INITIAL_SLOT_PADDING + cryptoRandom() * INITIAL_SLOT_JITTER) / count) * INITIAL_SPREAD_RATIO
      delay = Number((-(progress * duration)).toFixed(2))
    } else if (!isNew) {
      delay = Number((cryptoRandom() * MAX_ENTRY_DELAY_SECONDS).toFixed(2))
    }
    return { ...message, isNew, key: ++flightSerial, duration, delay }
  }

  function refillLanes(initial = false) {
    const total = messageList.value.length
    if (!total) {
      return
    }
    const target = computeActiveTarget(total, lanes.value.length)
    let activeCount = lanes.value.filter(Boolean).length
    const pending = []
    while (activeCount < target) {
      const laneIndex = pickFreeLane(lanes.value)
      if (laneIndex < 0) {
        break
      }
      const message = picker(messageList.value, lanes.value)
      if (!message) {
        break
      }
      lanes.value[laneIndex] = { id: message.id, content: message.content }
      pending.push({ laneIndex, message })
      activeCount++
    }
    for (let slot = 0; slot < pending.length; slot++) {
      const { laneIndex, message } = pending[slot]
      lanes.value[laneIndex] = createFlight(message, { initial, slot, count: pending.length })
    }
  }

  function advanceLane(index) {
    lanes.value[index] = null
    refillLanes(false)
  }

  async function loadMessageList() {
    if (isLoading.value) {
      return
    }
    isLoading.value = true
    loadError.value = ''
    try {
      const result = isPreview
        ? [...demoStore]
        : (await listMessages({ signal: controller.signal, silent: true })) ?? []
      if (disposed) {
        return
      }
      const normalized = result.map((item) => ({
        id: String(item.id),
        content: item.content,
        createTime: item.createTime
      }))
      const isInitial = lanes.value.every((lane) => !lane)
      messageList.value = [...new Map([...normalized, ...messageList.value].map((item) => [item.id, item])).values()]
      refillLanes(isInitial)
    } catch (error) {
      if (!disposed) {
        loadError.value = error?.response?.data?.msg || error?.msg || '留言加载失败，请重试'
      }
    } finally {
      if (!disposed) {
        isLoading.value = false
      }
    }
  }

  async function submitMessage(rawContent) {
    const trimmed = rawContent.trim()
    if (isSending.value || !trimmed) {
      return false
    }
    if (trimmed.length > MESSAGE_MAX_LENGTH) {
      sendError.value = `请输入 1–${MESSAGE_MAX_LENGTH} 字的留言`
      return false
    }
    isSending.value = true
    sendError.value = ''
    statusText.value = ''
    try {
      let created
      if (isPreview) {
        created = { id: `preview-${++previewSerial}`, content: trimmed }
        demoStore.push(created)
      } else {
        const res = await saveMessage({ content: trimmed }, { signal: controller.signal, silent: true })
        created = { id: String(res.id), content: res.content, createTime: res.createTime }
      }
      if (disposed) {
        return false
      }
      messageList.value = [...messageList.value.filter((item) => item.id !== created.id), created]
      picker.mark(created.id, messageList.value)
      let laneIndex = pickFreeLane(lanes.value)
      if (laneIndex < 0) {
        laneIndex = Math.floor(cryptoRandom() * lanes.value.length)
      }
      lanes.value[laneIndex] = createFlight(created, { isNew: true })
      statusText.value = isPreview ? '已加入预览' : '留言已发送'
      return true
    } catch (error) {
      if (!disposed) {
        sendError.value = error?.response?.data?.msg || error?.msg || '留言未能保存，请重试'
      }
      return false
    } finally {
      if (!disposed) {
        isSending.value = false
      }
    }
  }

  onBeforeUnmount(() => {
    disposed = true
    controller.abort()
  })

  return {
    isPreview,
    messageList,
    lanes,
    isLoading,
    isSending,
    loadError,
    sendError,
    statusText,
    advanceLane,
    loadMessageList,
    submitMessage
  }
}
