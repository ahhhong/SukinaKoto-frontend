import assert from 'node:assert/strict'
import test from 'node:test'
import { createSlidePager } from '../src/paging/slide-pager.mjs'

function createFixture(t) {
  let viewportHeight = 900
  const scrolls = []
  const animations = []
  const pageWindow = {
    scrollY: 0,
    scrollTo({ top }) {
      this.scrollY = top
      scrolls.push(top)
    }
  }
  const globals = {
    window: pageWindow,
    requestAnimationFrame: setImmediate,
    cancelAnimationFrame: clearImmediate
  }
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { configurable: true, value })
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original)
      else delete globalThis[name]
    })
  }
  const focused = []
  const visual = name => ({
    style: {},
    animate(keyframes, { duration }) {
      animations.push({ name, keyframes, duration, style: { ...this.style } })
      return { finished: Promise.resolve(), cancel() {} }
    }
  })
  const sections = Array.from({ length: 5 }, (_, index) => ({
    ...visual(`section-${index}`),
    getBoundingClientRect() {
      const offset = Number(this.style.transform?.match(/, (-?[\d.]+)px,/)?.[1] ?? 0)
      return { top: index * viewportHeight - pageWindow.scrollY + offset }
    },
    focus: options => { focused.push([index, options.preventScroll]) }
  }))
  const mask = visual('mask')
  const createPager = options => createSlidePager({
    sections,
    visuals: sections.map((_, index) => visual(index)),
    mask,
    beforeEnter() {},
    onIndex() {},
    onBusy() {},
    reducedMotion: true,
    ...options
  })
  return { createPager, sections, scrolls, focused, animations, mask, resize: height => { viewportHeight = height } }
}

test('align starts at the section selected by the initial route', t => {
  const { createPager, scrolls } = createFixture(t)
  const pager = createPager({ initialIndex: 2 })
  pager.align()
  assert.equal(pager.index, 2)
  assert.deepEqual(scrolls, [1800])
})

test('resize during a turn re-aligns the destination before focus is restored', async t => {
  const { createPager, resize, scrolls, focused } = createFixture(t)
  const pager = createPager({
    onIndex() {
      resize(725)
      pager.align()
      assert.deepEqual(scrolls, [3600])
    }
  })
  assert.equal(await pager.goTo(4), true)
  assert.deepEqual(scrolls, [3600, 2900])
  assert.deepEqual(focused, [[4, true]])
})

test('direct navigation fades the pinned source over the target with a transparent mask', async t => {
  const { createPager, sections, animations, mask, scrolls } = createFixture(t)
  const pager = createPager({ reducedMotion: false })
  await pager.goTo(2)
  assert.deepEqual(animations, [{
    name: 'section-0',
    keyframes: [{ opacity: 1 }, { opacity: 0 }],
    duration: 280,
    style: { zIndex: '10', transform: 'translate3d(0, 1800px, 0)' }
  }])
  assert.deepEqual(scrolls, [1800])
  assert.deepEqual(sections[0].style, { zIndex: '', transform: '', opacity: '' })
  assert.equal(mask.style.backgroundColor, '')
  assert.equal(mask.style.opacity, '0')
})

test('directional return moves the destination slightly while the natural intro transition keeps its white mask', async t => {
  const { createPager, animations } = createFixture(t)
  const pager = createPager({ initialIndex: 1, reducedMotion: false })
  await pager.goTo(0, { directional: true })
  const [destination] = animations.filter(({ name }) => name === 0)
  assert.deepEqual(destination.keyframes, [{ transform: 'translate3d(0, -10px, 0)' }, { transform: 'none' }])

  animations.length = 0
  await pager.goTo(1, { whiteMask: true })
  const cover = animations.find(({ name }) => name === 'mask')
  assert.equal(cover.style.backgroundColor, '#fff')
  assert.equal(cover.duration, 260)
  assert.equal(cover.keyframes.at(-1).opacity, 1)
})

test('reduced motion keeps the ordinary navigation mask transparent', async t => {
  const { createPager, animations, mask } = createFixture(t)
  const pager = createPager({
    beforeEnter() { assert.equal(mask.style.opacity, undefined) }
  })
  assert.equal(await pager.goTo(2, { directional: true }), true)
  assert.deepEqual(animations, [])
})
