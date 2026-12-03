<template>
  <div class="message-board" :class="{ 'message-board--paused': !active }">
    <div class="danmaku" aria-hidden="true">
      <div v-for="(lane, laneIndex) in lanes" :key="`lane-${laneIndex}`" class="danmaku__lane">
        <span
          v-if="lane"
          :key="lane.key"
          class="danmaku__message"
          :class="{ 'danmaku__message--new': lane.isNew }"
          :style="{ '--duration': `${lane.duration}s`, '--delay': `${lane.delay}s` }"
          @animationend="advanceLane(laneIndex)"
        >
          {{ lane.content }}
        </span>
      </div>
    </div>

    <ul class="sr-only" aria-label="留言列表">
      <li v-for="message in messageList" :key="message.id">{{ message.content }}</li>
    </ul>

    <div class="intro-actions">
      <Transition name="intro-tip">
        <p
          v-if="showActionHint"
          class="intro-actions__tip"
          role="note"
          @click="isHintDismissed = true"
        >
          <span>可写弹幕留言，或直接跳过开场</span>
          <span class="intro-actions__tip-arrow" aria-hidden="true">↓</span>
        </p>
      </Transition>
      <div
        ref="composerRef"
        :class="{ 'message-composer--open': isOpen }"
        @pointerenter="handlePointerEnter"
        @pointerleave="isHovered = false"
        @focusin="handleFocusIn"
        @focusout="handleFocusOut"
        @keydown.esc.stop.prevent="closeDialog()"
        @wheel.stop
        @touchstart.stop
        @touchmove.stop
        @touchend.stop
      >
        <IntroAction
          ref="triggerRef"
          class="message-composer__trigger"
          :aria-expanded="isOpen"
          aria-controls="message-dialog"
          aria-haspopup="dialog"
          @click="handleTogglePin"
        />
        <section
          id="message-dialog"
          class="message-dialog"
          role="dialog"
          aria-labelledby="message-dialog-title"
          :inert="!isOpen ? '' : null"
          :aria-hidden="!isOpen ? 'true' : null"
          @click="isPinned = true"
        >
          <header class="message-dialog__header">
            <h2 id="message-dialog-title">写留言</h2>
            <span
              v-if="isPreview"
              class="message-dialog__preview"
              role="img"
              aria-label="预览模式，刷新后清除留言"
              title="预览留言刷新后清除"
            >
              ⓘ
            </span>
          </header>
          <form @submit.prevent="handleSubmit">
            <label class="sr-only" for="message-content">留言内容</label>
            <input
              id="message-content"
              ref="inputRef"
              v-model="draft"
              type="text"
              :maxlength="MESSAGE_MAX_LENGTH"
              :disabled="isSending"
              :aria-invalid="sendError ? 'true' : null"
              :aria-describedby="sendError ? 'message-error' : null"
              @input="handleDraftInput"
            />
            <button
              type="submit"
              class="message-dialog__send"
              :disabled="isSending || !draft.trim()"
              :aria-label="isSending ? '发送中' : '发送留言'"
              title="发送留言"
            >
              <span v-if="isSending" aria-hidden="true">…</span>
              <svg
                v-else
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m4 11 16-7-6 16-3-6-7-3Zm7 3 9-10" />
              </svg>
            </button>
          </form>
          <button
            type="button"
            class="message-dialog__close"
            aria-label="清空并关闭留言框"
            title="清空并关闭"
            @click.stop="handleClearAndClose"
          >
            <span v-if="draft">清空</span>
            <svg
              v-else
              width="16"
              height="16"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="m5 5 10 10M15 5 5 15" />
            </svg>
          </button>
        </section>
      </div>
      <slot />
      <div
        v-if="isOpen && (sendError || statusText || loadError)"
        ref="feedbackRef"
        class="message-feedback"
        @wheel.stop
        @touchstart.stop
        @touchmove.stop
      >
        <p v-if="sendError" id="message-error" class="message-dialog__error" role="alert">{{ sendError }}</p>
        <p v-else-if="statusText" class="message-dialog__status" role="status">{{ statusText }}</p>
        <div v-else-if="loadError" class="message-dialog__load-error" role="status">
          <span>{{ loadError }}</span>
          <button type="button" :disabled="isLoading" @click="loadMessageList">
            {{ isLoading ? '加载中…' : '重试' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import IntroAction from '@/components/IntroAction.vue'
import { useMessageBoard } from '@/composables/useMessageBoard'
import { MESSAGE_MAX_LENGTH } from '@/constants/blog'

const props = defineProps({
  active: { type: Boolean, default: true }
})

const {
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
} = useMessageBoard()

const composerRef = ref(null)
const feedbackRef = ref(null)
const triggerRef = ref(null)
const inputRef = ref(null)
const draft = ref('')
const isHovered = ref(false)
const isPinned = ref(false)
const isFocused = ref(false)
const isHintDismissed = ref(false)

const isOpen = computed(() => isHovered.value || isPinned.value || isFocused.value)
const showActionHint = computed(() => props.active && !isOpen.value && !isHintDismissed.value)

function handleDraftInput() {
  sendError.value = ''
  statusText.value = ''
}

function closeDialog(restoreFocus = true) {
  isHovered.value = false
  isPinned.value = false
  isFocused.value = false
  if (restoreFocus) {
    nextTick(() => triggerRef.value?.focus({ preventScroll: true }))
  }
}

function handleClearAndClose() {
  draft.value = ''
  handleDraftInput()
  closeDialog()
}

function handleOutsideClick(event) {
  if (!isOpen.value || composerRef.value?.contains(event.target) || feedbackRef.value?.contains(event.target)) {
    return
  }
  closeDialog(false)
}

function handlePointerEnter(event) {
  if (event.pointerType === 'mouse') {
    isHovered.value = true
  }
}

function handleFocusIn(event) {
  isFocused.value = Boolean(event.target.closest('.message-dialog'))
}

function handleFocusOut(event) {
  if (!composerRef.value?.contains(event.relatedTarget)) {
    isFocused.value = false
  }
}

function handleTogglePin() {
  if (isPinned.value) {
    closeDialog()
  } else {
    isPinned.value = true
    nextTick(() => inputRef.value?.focus())
  }
}

async function handleSubmit() {
  isPinned.value = true
  const ok = await submitMessage(draft.value)
  if (ok) {
    draft.value = ''
  }
  if (isOpen.value && props.active) {
    nextTick(() => inputRef.value?.focus())
  }
}

watch(
  () => props.active,
  (active) => {
    if (!active) {
      isHovered.value = false
      isPinned.value = false
      isFocused.value = false
    }
  }
)

onMounted(() => {
  document.addEventListener('pointerdown', handleOutsideClick, true)
  document.addEventListener('click', handleOutsideClick, true)
  void loadMessageList()
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleOutsideClick, true)
  document.removeEventListener('click', handleOutsideClick, true)
})
</script>

<style lang="scss" scoped>
@use '@/styles/message-danmaku.scss';
</style>
