<template>
  <!-- 长滚动区提供海报退出和归档进入所需的滚动距离，内层画面保持在视口中。 -->
  <div class="blog-flow">
    <div ref="frame" class="blog-frame">
      <div class="blog-navigation">
        <PageSurface :items="items" current="blog" :busy="busy" :surface="false" @navigate="$emit('navigate', $event)" />
      </div>
      <!-- 海报在资源就绪后可交互，归档接管时通过 inert 移出焦点顺序。 -->
      <section
        ref="hero"
        class="blog-poster"
        :class="{ 'blog-poster--ready': posterReady }"
        tabindex="-1"
        aria-labelledby="blog-poster-heading"
        :inert="archiveActive || !posterReady ? '' : null"
      >
        <div class="blog-poster__visual" aria-hidden="true">
          <!-- 首次访问时设置图片资源。竖屏手机使用对应的背景图。 -->
          <picture>
            <source
              media="(max-width: 760px) and (orientation: portrait)"
              :srcset="visited ? asset('backdrop-mobile') : undefined"
              width="720"
              height="1280"
            >
            <img
              ref="background"
              class="blog-poster__background"
              :src="visited ? asset('backdrop') : undefined"
              width="1440"
              height="975"
              alt=""
              fetchpriority="high"
              draggable="false"
            >
          </picture>
          <!-- 人物由多个透明图层叠加。各层独立移动并按明确顺序堆叠。 -->
          <div class="blog-poster__art">
            <img
              v-for="layer in visited ? layers : []"
              :key="layer.name"
              :data-layer="layer.name"
              :style="{ zIndex: layer.order }"
              :src="asset(layer.name)"
              :fetchpriority="layer.name === 'd' ? 'high' : 'low'"
              class="blog-poster__character"
              width="1440"
              height="975"
              alt=""
              draggable="false"
            >
          </div>
          <div class="blog-poster__shade"></div>
        </div>

        <!-- 标题和进入归档入口独立于人物层，通过同一时间线控制显示。 -->
        <div class="blog-poster__copy">
          <h1 id="blog-poster-heading">Blog</h1>
          <a ref="archiveLink" class="blog-poster__link" href="#blog-content" @click.prevent="openArchive">进入文章归档</a>
        </div>
      </section>

      <!-- 归档区在切换达到激活阈值后接收焦点，子组件随后请求文章。 -->
      <section
        id="blog-content"
        ref="archive"
        class="blog-archive"
        tabindex="-1"
        aria-labelledby="blog-heading"
        :inert="!archiveActive ? '' : null"
      >
        <BlogContent
          :active="archiveActive"
          :busy="busy"
          :demo="demo"
          :reduced="reduced"
          :post-id="postId"
          :category-id="categoryId"
          :list-page="listPage"
          @back="$emit('back')"
          @post="$emit('post', $event)"
          @list="$emit('list', $event)"
          @post-title="$emit('post-title', $event)"
        />
      </section>
    </div>
  </div>
</template>

<script setup>
/* eslint-env vue/setup-compiler-macros */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import PageSurface from './PageSurface.vue'
import BlogContent from './BlogContent.vue'

// 父级传入导航项、页面激活状态、切换状态、归档直达标记及减少动效偏好。
const props = defineProps({
  items: { type: Array, required: true },
  active: { type: Boolean, default: false },
  busy: { type: Boolean, default: false },
  startInArchive: { type: Boolean, default: false },
  demo: { type: Boolean, default: false },
  reduced: { type: Boolean, default: false },
  postId: { type: String, default: null },
  categoryId: { type: String, default: null },
  listPage: { type: Number, default: 1 }
})
// 将导航、返回、归档子路由及当前文章标题通知父级。
const emit = defineEmits(['navigate', 'back', 'location', 'post', 'list', 'post-title'])

// 使用部署的 BASE_URL 拼出海报资源路径，兼容部署在子目录下。
const asset = name => `${process.env.BASE_URL}blog/${name}.webp`
// 时间线总长度、人物退出与归档升起的分界及两段时长，统一控制动画节奏。
const ease = 'cubic-bezier(0.23, 1, 0.32, 1)'
const length = 1680
const exitEnd = 0.64
const exitDuration = 280
const archiveDuration = 160
// 归档已就位时，外层向上移动超过该像素阈值才返回海报。
const turnThreshold = 48
// 每个图层指定入场开始与结束时间、位移百分比、起始比例、角度和叠放顺序。
const layers = [
  { name: 'a', start: 30, end: 850, x: -6.8, y: -8.5, scale: 0.90, rotate: -2, order: 1 },
  { name: 'c', start: 170, end: 1070, x: 8.2, y: -5.6, scale: 0.925, rotate: 1.6, order: 2 },
  { name: 'b', start: 390, end: 1370, x: -11.5, y: 6.8, scale: 1.075, rotate: -2.2, order: 3 },
  { name: 'd', start: 640, end: 1680, x: 13.5, y: 11.8, scale: 1.18, rotate: 2.4, order: 4 }
]

// 保存外层画面、海报、归档及关键图片节点，用于滚动切换和焦点恢复。
const frame = ref(null)
const hero = ref(null)
const archive = ref(null)
const background = ref(null)
const archiveLink = ref(null)
const archiveActive = ref(false)
const visited = ref(false)
const posterReady = ref(false)
// 入场动画和滚动切换分别保存帧 ID，共享人物动画的当前时间。
let animations = []
let entranceFrame = 0
let entranceStart = 0
let timelineTime = length
let exitStartTime = length
let scrollFrame = 0
// 每次激活用新的请求编号，离开后可忽略尚未结束的图片解码任务。
let requestId = 0
let scroller
let viewportObserver
// 记录是否需要在归档到达终点后聚焦，以及滚动动画的当前位置和目标。
let focusArchive = false
let scrollPosition = 0
let scrollTarget = 0
let previousScrollTime = 0

// 建立元素的动画轨道并暂停，由组件手动控制全部轨道的进度。
function addTrack(element, frames, start, end) {
  if (!element) return
  const animation = element.animate(frames, { delay: start, duration: end - start, easing: ease, fill: 'both' })
  animation.pause()
  animations.push(animation)
}

// 停止入场帧，取消元素动画并释放轨道引用。
function clearTracks() {
  stopEntrance()
  for (const animation of animations) animation.cancel()
  animations = []
}

// 把共享时间同步到每个图层，确保滚动逆播时它们仍然一致。
function setTimeline(time) {
  timelineTime = time
  for (const animation of animations) animation.currentTime = time
}

// 取消排队中的入场帧，清空帧 ID，避免后续把它当成仍在播放。
function stopEntrance() {
  cancelAnimationFrame(entranceFrame)
  entranceFrame = 0
}

// 按实际经过时间更新入场进度。到终点后停止请求下一帧。
function playEntrance(now) {
  setTimeline(Math.max(0, Math.min(length, now - entranceStart)))
  entranceFrame = timelineTime < length ? requestAnimationFrame(playEntrance) : 0
}

// 仅在素材已就绪、海报处于起始滚动位置且没有其它帧在运行时恢复入场。
function resumeEntrance() {
  if (!posterReady.value || !animations.length || entranceFrame || scrollFrame) return
  if (scrollPosition !== 0 || scrollTarget !== 0 || timelineTime >= length) return
  // 由当前进度倒推出起始时间，让恢复的动画继续当前帧。
  entranceStart = performance.now() - timelineTime
  entranceFrame = requestAnimationFrame(playEntrance)
}

// 把一个滚动进度拆成人物退出和归档升起两个阶段，再同步样式、焦点和路由。
function renderTurn() {
  // 归档升起前先计算人物退出。普通模式给面板进度加平滑曲线，减少动效时直接使用原进度。
  const exit = Math.min(1, scrollPosition / exitEnd)
  const rise = Math.max(0, (scrollPosition - exitEnd) / (1 - exitEnd))
  const panel = props.reduced ? rise : rise * rise * (3 - 2 * rise)
  // 通过 CSS 变量输出面板偏移、人物可见性和文字透明度，无需重建 DOM。
  const styles = frame.value.style
  styles.setProperty('--archive-offset', `${(1 - panel) * 100}%`)
  styles.setProperty('--archive-visibility', rise > 0 ? 'visible' : 'hidden')
  styles.setProperty('--art-visibility', exit < 1 ? 'visible' : 'hidden')
  styles.setProperty('--art-opacity', props.reduced ? 1 : 1 - exit * 0.8)
  styles.setProperty('--poster-copy-opacity', props.reduced ? 1 : Math.max(0, 1 - exit * 1.6))
  // 人物轨道从开始滚动时的画面逆向播放。
  setTimeline(exitStartTime * (1 - exit))

  // 归档跨过交互阈值后切换 inert。如果焦点留在旧区块，等 DOM 更新再移到新区块。
  const next = panel >= 0.56
  if (next !== archiveActive.value) {
    const previous = archiveActive.value ? archive.value : hero.value
    const moveFocus = previous.contains(document.activeElement)
    archiveActive.value = next
    if (moveFocus) nextTick(() => {
      const section = archiveActive.value ? archive.value : hero.value
      section?.focus({ preventScroll: true })
    })
  }
  // 通过入口主动进入时，归档到达终点后再聚焦。
  if (scrollPosition === 1 && focusArchive) {
    focusArchive = false
    nextTick(() => archive.value?.focus({ preventScroll: true }))
  }
  // 动画到达海报或归档的终点时通知父级更新位置标记。
  if (scrollPosition === scrollTarget && (scrollPosition === 0 || scrollPosition === 1)) {
    emit('location', scrollPosition === 1 ? 'blog-content' : 'blog')
  }
}

// 使用动画帧时间平滑逼近目标。限制单帧耗时，降低切后台后恢复时的跳跃。
function advanceTurn(now) {
  scrollFrame = 0
  const elapsed = previousScrollTime ? Math.min(40, now - previousScrollTime) : 16
  previousScrollTime = now
  if (scrollPosition < exitEnd) {
    // Follow wheel or touch input up to the frame where every character has left.
    // 按每帧耗时计算步长。一步能到目标时直接对齐，避免越过当前目标。
    const target = Math.min(scrollTarget, exitEnd)
    const remaining = target - scrollPosition
    const step = elapsed * exitEnd / exitDuration
    scrollPosition = Math.abs(remaining) <= step ? target : scrollPosition + Math.sign(remaining) * step
  } else {
    // 第二阶段单独按归档动画时长推进，可正向打开也可向下退回。
    const archiveStep = elapsed * (1 - exitEnd) / archiveDuration
    if (scrollTarget === 1) {
      scrollPosition = Math.min(1, scrollPosition + archiveStep)
    } else {
      scrollPosition = scrollPosition > exitEnd ? Math.max(exitEnd, scrollPosition - archiveStep) : scrollTarget
    }
  }
  renderTurn()
  // 仍未到目标时继续下一帧。回到海报并满足条件时可恢复入场。
  if (scrollPosition !== scrollTarget) scrollFrame = requestAnimationFrame(advanceTurn)
  else resumeEntrance()
}

// 按目标进度换算真实滚动位置。窗口变化后用新视口尺寸重新对齐。
function alignScroll() {
  scroller.scrollTo({ top: scrollTarget * (scroller.scrollHeight - scroller.clientHeight), behavior: 'instant' })
}

// 记录新的动画目标，按需同步容器滚动，再根据动效偏好决定直接展示还是逐帧切换。
function turnTo(target, align = true) {
  if (target > 0 && scrollTarget === 0 && scrollPosition === 0) {
    stopEntrance()
    // 开始离开海报时记住当前入场帧，让人物从这一帧退出。
    exitStartTime = timelineTime
  }
  scrollTarget = target
  if (align) alignScroll()
  // 减少动效模式直接渲染目标；普通模式只调度一条滚动动画帧链。
  if (props.reduced) {
    scrollPosition = target
    renderTurn()
  } else if (!scrollFrame && scrollPosition !== target) {
    previousScrollTime = 0
    scrollFrame = requestAnimationFrame(advanceTurn)
  }
}

// 将用户的外层滚动换算成 0 到 1 的切换进度。父级切换期间忽略滚动事件。
function onScroll() {
  if (!props.active || props.busy) return
  const distance = scroller.scrollHeight - scroller.clientHeight
  // 归档已就位时，只有向上滚动超过阈值才切回海报。
  if (scrollTarget === 1) {
    if (distance - scroller.scrollTop >= turnThreshold) backToPoster()
    return
  }

  // 进度达到退出分界后打开整个归档，较早的滚动仍可随时回退。
  const progress = Math.max(0, scroller.scrollTop / (distance || 1))
  if (progress >= exitEnd) turnTo(1)
  else turnTo(progress, false)
}

// 让按钮和父级直达入口共用进入归档的流程。到位时直接聚焦，切换中则登记聚焦请求。
function openArchive() {
  if (!scroller) return
  if (scrollPosition === 1) {
    turnTo(1)
    if (!archive.value?.contains(document.activeElement)) {
      archive.value?.focus({ preventScroll: true })
    }
    return
  }
  focusArchive = true
  turnTo(1)
}

// 撤销归档的待聚焦请求，把滚动目标重设为海报起点。
function backToPoster() {
  focusArchive = false
  if (scroller) turnTo(0)
}

// 将人物初始姿态到正常姿态的变化登记为轨道，最后加入归档入口的淡入。
function prepareTracks() {
  for (const layer of layers) {
    const element = hero.value.querySelector(`[data-layer="${layer.name}"]`)
    addTrack(element, [
      { opacity: 0, transform: `translate3d(${layer.x}%, ${layer.y}%, 0) scale(${layer.scale}) rotate(${layer.rotate}deg)` },
      { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)' }
    ], layer.start, layer.end)
  }
  addTrack(archiveLink.value, [
    { opacity: 0, transform: 'translateY(8px)' },
    { opacity: 1, transform: 'translateY(0)' }
  ], 1400, length)
}

// 先挂载资源、绑定滚动与尺寸监听，再等待关键图解码并恢复入场。
async function enter(id) {
  visited.value = true
  // 首次访问设置图片路径后，等待节点挂载。离开期间的旧激活任务随后停止。
  await nextTick()
  if (id !== requestId || !props.active) return

  // 找到页面共同的滚动容器。若从归档链接直达，将位置对齐到归档终点。
  scroller = hero.value.closest('#blog')
  if (props.startInArchive) scrollPosition = scrollTarget = 1
  alignScroll()
  // 监听滚动和容器尺寸，视口高度变化后重新计算目标像素。
  scroller.addEventListener('scroll', onScroll, { passive: true })
  viewportObserver = new ResizeObserver(alignScroll)
  viewportObserver.observe(scroller)
  // 浏览器支持 Web Animations 且未启用减少动效时，才创建逐层入场轨道。
  if (!props.reduced && typeof hero.value.animate === 'function') {
    prepareTracks()
    setTimeline(0)
  }
  if (props.startInArchive) renderTurn()
  if (!posterReady.value) {
    let deadline
    // 关键背景和最前人物优先解码。解码失败或等待超过上限也允许显示海报。
    const criticalImages = [background.value, hero.value.querySelector('[data-layer="d"]')]
    await Promise.race([
      Promise.allSettled(criticalImages.map(image => image.decode())),
      new Promise(resolve => { deadline = setTimeout(resolve, 420) })
    ])
    // 清理超时任务，并再次核对当前激活编号后再更新就绪状态。
    clearTimeout(deadline)
    if (id !== requestId) return
    posterReady.value = true
  }
  resumeEntrance()
}

// 作废未结束的激活任务，取消动画和监听，重置滚动、焦点标记与临时样式。
function leave() {
  requestId++
  clearTracks()
  cancelAnimationFrame(scrollFrame)
  scrollFrame = 0
  scroller?.removeEventListener('scroll', onScroll)
  scroller = null
  viewportObserver?.disconnect()
  archiveActive.value = false
  focusArchive = false
  scrollPosition = scrollTarget = 0
  timelineTime = exitStartTime = length
  frame.value?.removeAttribute('style')
}

// 父级进入 Blog 时重新激活，离开时清理当前一轮动画和滚动。
watch(() => props.active, active => {
  if (active) void enter(++requestId)
  else leave()
})
// 运行中修改动效偏好时先停下旧帧，再创建或清理轨道，并直接显示当前目标。
watch(() => props.reduced, reduced => {
  if (!props.active || !scroller) return
  cancelAnimationFrame(scrollFrame)
  scrollFrame = 0
  if (reduced) {
    clearTracks()
  } else if (typeof hero.value.animate === 'function') {
    prepareTracks()
  }
  exitStartTime = length
  scrollPosition = scrollTarget
  renderTurn()
})
// 组件销毁复用同一清理流程。父级可以通过暴露的方法打开归档或返回海报。
onBeforeUnmount(leave)
defineExpose({ backToPoster, openArchive })
</script>

<style scoped>
/* 两屏的外层高度提供滚动进度，一屏高的 sticky 画面用于合成海报和归档。 */
.blog-flow {
  height: 200vh;
  height: 200dvh;
}

.blog-frame {
  position: sticky;
  top: 0;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  overflow: clip;
}

/* 共享导航覆盖在画面上方。 */
.blog-navigation {
  position: absolute;
  inset: 0 0 auto;
  z-index: 4;
  height: 0;
}

/* 海报与归档叠在同一个视口，进度由脚本写入 CSS 变量驱动。 */
.blog-poster,
.blog-archive {
  position: absolute;
  inset: 0;
  outline: none;
}

.blog-poster {
  z-index: 0;
  isolation: isolate;
  overflow: hidden;
  background: #12172c;
  opacity: 0;
}

.blog-poster--ready { opacity: 1; }

/* 背景、人物和遮罩分层绘制。纯装饰层不接管指针操作。 */
.blog-poster__visual,
.blog-poster__shade,
.blog-poster__background,
.blog-poster__character {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.blog-poster__background {
  object-fit: cover;
  transform: scale(1.12);
  filter: saturate(0.72) brightness(0.62) contrast(1.1);
}

.blog-poster__visual::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgb(13 17 34 / 68%), transparent 18%, transparent 69%, rgb(14 16 30 / 68%));
}

.blog-poster__shade {
  z-index: 1;
  background: linear-gradient(90deg, #12162d 1%, rgb(18 22 45 / 96%) 17%, rgb(18 22 45 / 63%) 35%, transparent 63%);
}

/* 人物图层使用原图比例定位，可见性和透明度由滚动进度控制。 */
.blog-poster__art {
  position: absolute;
  z-index: 0;
  right: 0;
  bottom: 0;
  width: min(104vw, 169dvh);
  aspect-ratio: 1440 / 975;
  isolation: isolate;
  visibility: var(--art-visibility, visible);
  opacity: var(--art-opacity, 1);
  user-select: none;
}

.blog-poster__character {
  object-fit: contain;
  filter: drop-shadow(0 8px 18px rgb(15 16 31 / 23%));
}

.blog-poster__character[data-layer='b'] { mask-image: linear-gradient(#000 88%, transparent 97%); }

.blog-poster__copy {
  position: absolute;
  z-index: 2;
  top: 49%;
  left: max(7vw, env(safe-area-inset-left));
  transform: translateY(-50%);
  opacity: var(--poster-copy-opacity, 1);
}

.blog-poster__copy h1 {
  margin: 0 0 clamp(27px, 5vh, 54px);
  color: #faf4e7;
  font: 400 clamp(5rem, min(13.5vw, 23vh), 13rem)/0.84 Georgia, 'Times New Roman', serif;
  letter-spacing: -0.087em;
  text-shadow: 0 6px 32px rgb(13 17 36 / 30%);
}

.blog-poster__link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 0.7rem 1.25rem;
  border: 1px solid #f2c993;
  border-radius: 3px;
  background: #f2c993;
  color: #211b2a;
  font-size: 0.9375rem;
  font-weight: 650;
  text-decoration: none;
  touch-action: manipulation;
  transition: background-color 180ms ease, border-color 180ms ease;
}

.blog-poster__link:hover { border-color: #fff0d6; background: #fff0d6; }
.blog-poster__link:focus-visible {
  opacity: 1 !important;
  outline: 2px solid #fff0d6;
  outline-offset: 5px;
}

/* 归档初始在视口下方，读取 --archive-offset 向上覆盖海报。 */
.blog-archive {
  z-index: 3;
  background: #0c0e20;
  visibility: var(--archive-visibility, hidden);
  transform: translateY(var(--archive-offset, 100%));
}

/* 竖屏时将人物放在上方，并给底部的标题和入口预留安全区域。 */
@media (max-width: 760px) and (orientation: portrait) {
  .blog-poster__art {
    top: clamp(12px, 5.3dvh, 52px);
    right: -0.6vw;
    bottom: auto;
    width: min(168vw, 130dvh);
  }
  .blog-poster__character[data-layer='d'] { mask-image: linear-gradient(#000 83%, transparent 100%); }
  .blog-poster__visual::after {
    background: linear-gradient(180deg, rgb(10 15 33 / 72%), transparent 17%);
  }
  .blog-poster__shade {
    background: linear-gradient(180deg,
      transparent 39%, rgb(18 22 45 / 15%) 49%, rgb(18 22 45 / 90%) 68%, #12162d 81%);
  }
  .blog-poster__copy {
    top: auto;
    bottom: max(9.5dvh, 32px, calc(env(safe-area-inset-bottom) + 24px));
    transform: none;
  }
  .blog-poster__copy h1 {
    margin-bottom: clamp(22px, 4dvh, 34px);
    font-size: clamp(5rem, 24vw, 9rem);
  }
}

/* 减少动效时同步去掉入口的颜色过渡。 */
@media (prefers-reduced-motion: reduce) {
  .blog-poster__link { transition: none; }
}
</style>
