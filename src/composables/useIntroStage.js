import { ref } from 'vue'
import { createImageCache } from '@/utils/imageCache'
import { createSequence } from '@/utils/introSequence'

const INTRO_FRAME_COUNT = 10

/**
 * 开场帧序列播放与白光曝光过场逻辑。
 * @param {{ onExitToArchive: () => void, isIntroActive: () => boolean, isReducedMotion: () => boolean }} options
 */
export function useIntroStage({ onExitToArchive, isIntroActive, isReducedMotion }) {
  const isFailed = ref(false)
  const hasIntroStarted = ref(false)

  let stageEl = null
  let visualEl = null
  let titleEl = null
  let images = null
  let sequence = null
  let exposure = null
  let disposed = false

  const baseUrl = import.meta.env.BASE_URL || '/'
  const frameUrls = Array.from(
    { length: INTRO_FRAME_COUNT },
    (_, index) => `${baseUrl}intro/${String(index + 1).padStart(2, '0')}.webp`
  )

  function canRender(frame) {
    if (!images) {
      return false
    }
    const lowerReady = frame.lowerOpacity === 0 || images.ensure(frame.lower)
    const upperReady = frame.upperOpacity === 0 || images.ensure(frame.upper)
    return lowerReady && upperReady
  }

  function renderFrame(frame, progress) {
    if (!stageEl || !titleEl || !images) {
      return
    }
    if (progress > 0) {
      hasIntroStarted.value = true
    }
    const layers = []
    if (frame.lowerOpacity > 0) {
      const image = images.get(frame.lower)
      if (image) {
        image.style.opacity = String(frame.lowerOpacity)
        layers.push(image)
      }
    }
    if (frame.upperOpacity > 0) {
      const image = images.get(frame.upper)
      if (image) {
        image.style.opacity = String(frame.upperOpacity)
        layers.push(image)
      }
    }
    if (
      layers.length !== stageEl.children.length ||
      layers.some((image, index) => stageEl.children[index] !== image)
    ) {
      stageEl.replaceChildren(...layers)
    }
    titleEl.style.setProperty('--title-gold', `${progress * 100}%`)
    images.ensure(frame.lower - 1)
    images.ensure(frame.upper)
    images.ensure(frame.upper + 1)
  }

  function renderExposure(progress) {
    if (!visualEl) {
      return
    }
    visualEl.style.setProperty('--exposure', String(progress))
    visualEl.style.setProperty('--exposure-wash', String(Math.pow(progress, 2.4)))
  }

  function resetIntro() {
    sequence?.destroy()
    exposure?.destroy()
    renderExposure(0)
    titleEl?.style.removeProperty('--title-gold')
    sequence = createSequence({
      count: frameUrls.length,
      reducedMotion: isReducedMotion(),
      canRender,
      render: renderFrame
    })
    exposure = createSequence({
      count: 2,
      distance: 600,
      reducedMotion: isReducedMotion(),
      canRender: () => true,
      render: (_frame, progress) => renderExposure(progress)
    })
    const first = { lower: 0, upper: 1, lowerOpacity: 1, upperOpacity: 0 }
    if (canRender(first)) {
      renderFrame(first, 0)
    }
    sequence.wake()
  }

  function mountStage(elements) {
    stageEl = elements.stage
    visualEl = elements.visual
    titleEl = elements.title
    images = createImageCache(frameUrls, {
      onReady: () => {
        if (!disposed && isIntroActive()) {
          sequence?.wake()
        }
      },
      onError: () => {
        if (!disposed) {
          isFailed.value = true
        }
      }
    })
    resetIntro()
    images.ensure(1)
  }

  function playIntro(delta) {
    if (!sequence || !exposure) {
      return
    }
    const lastFrame = sequence.progress === 1 && sequence.targetProgress === 1
    const exposing = exposure.progress > 0 || exposure.targetProgress > 0
    if (exposing || (lastFrame && delta > 0)) {
      if (exposure.input(delta) === 'exit') {
        onExitToArchive()
      }
      return
    }
    sequence.input(delta)
  }

  function stopPlayback() {
    sequence?.destroy()
    exposure?.destroy()
  }

  function getFrameDistance() {
    return sequence ? sequence.frameDistance : 0
  }

  function setReducedMotion(value) {
    sequence?.setReducedMotion(value)
    exposure?.setReducedMotion(value)
  }

  function retryLoad() {
    isFailed.value = false
    images?.retry()
    sequence?.wake()
  }

  function markStarted() {
    hasIntroStarted.value = true
  }

  function destroy() {
    disposed = true
    stopPlayback()
    images?.destroy()
  }

  return {
    isFailed,
    hasIntroStarted,
    mountStage,
    resetIntro,
    playIntro,
    stopPlayback,
    getFrameDistance,
    setReducedMotion,
    retryLoad,
    markStarted,
    destroy
  }
}
