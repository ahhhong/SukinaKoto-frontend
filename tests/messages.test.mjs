import assert from 'node:assert/strict'
import test from 'node:test'
import { computeActiveTarget, createMessagePicker, cryptoRandom, pickFreeLane } from '../src/messages/shuffle.mjs'
import { createMessageApi } from '../src/messages/api.mjs'

test('shuffle visits every message before repeating and avoids cycle boundary repetition', () => {
  const messages = ['a', 'b', 'c', 'd'].map(id => ({ id, content: id }))
  const pick = createMessagePicker(() => 0.25)
  let previous
  for (let cycle = 0; cycle < 10; cycle++) {
    const round = Array.from({ length: messages.length }, () => pick(messages).id)
    assert.equal(new Set(round).size, messages.length)
    assert.notEqual(round[0], previous)
    previous = round.at(-1)
  }
  assert.equal(pick([]), null)
  assert.equal(pick([{ id: 'new' }]).id, 'new')
})

test('picker never duplicates active on-screen messages by id or content while completing every round', () => {
  const messages = [
    { id: '1', content: '你好' },
    { id: '2', content: '早安' },
    { id: '3', content: '晚安' },
    { id: '4', content: '你好' }
  ]
  const pick = createMessagePicker()

  // 同屏同时激活时不会出现相同 id 或相同文本的弹幕
  const lanes = [null, null, null, null, null]
  for (let step = 0; step < 5; step++) {
    const chosen = pick(messages, lanes)
    if (!chosen) break
    const activeIds = lanes.filter(Boolean).map(item => item.id)
    const activeContents = lanes.filter(Boolean).map(item => item.content)
    assert.ok(!activeIds.includes(chosen.id))
    assert.ok(!activeContents.includes(chosen.content))
    lanes[step] = chosen
  }
  // 只有 3 种不同文本内容，因此最多同时上屏 3 条，第 4 条相同文本需等待前一条离屏
  assert.equal(lanes.filter(Boolean).length, 3)
  assert.equal(pick(messages, lanes), null)

  // 当那条相同文本离屏后，第 4 条即可正常补播，完成整轮覆盖
  const duplicateIndex = lanes.findIndex(item => item?.content === '你好')
  const firstHelloId = lanes[duplicateIndex].id
  lanes[duplicateIndex] = null
  const remaining = pick(messages, lanes)
  assert.ok(remaining)
  assert.equal(remaining.content, '你好')
  assert.notEqual(remaining.id, firstHelloId)
})

test('picker.mark records newly submitted message in current round without resetting unshown items', () => {
  const initial = ['a', 'b', 'c'].map(id => ({ id, content: id }))
  const pick = createMessagePicker(() => 0.4)
  const first = pick(initial)
  const submitted = { id: 'd', content: 'd' }
  const updated = [...initial, submitted]

  pick.mark(submitted.id, updated)
  // 新留言在屏上滚动时不会被重复抽中，本轮剩余两条仍会完整播完
  const second = pick(updated, [submitted])
  const third = pick(updated, [submitted])
  assert.deepEqual(new Set([first.id, second.id, third.id, submitted.id]), new Set(['a', 'b', 'c', 'd']))
})

test('random lane selection and active target leave room for random lane switching', () => {
  for (let i = 0; i < 20; i++) {
    const value = cryptoRandom()
    assert.ok(value >= 0 && value < 1)
  }

  const lanes = [{ id: 'a' }, null, { id: 'b' }, null, null]
  const chosenLanes = new Set()
  for (const r of [0, 0.5, 0.99]) {
    const index = pickFreeLane(lanes, () => r)
    assert.equal(lanes[index], null)
    chosenLanes.add(index)
  }
  assert.deepEqual(chosenLanes, new Set([1, 3, 4]))
  assert.equal(pickFreeLane([{ id: 'a' }], () => 0), -1)

  assert.equal(computeActiveTarget(0, 5), 0)
  assert.equal(computeActiveTarget(1, 5), 1)
  assert.equal(computeActiveTarget(2, 5), 2)
  assert.equal(computeActiveTarget(3, 5), 2)
  assert.equal(computeActiveTarget(4, 5), 3)
  assert.equal(computeActiveTarget(10, 5, () => 0), 3)
  assert.equal(computeActiveTarget(10, 5, () => 0.99), 4)
})

test('configured API reads messages and submits trimmed text using agreed payload', async () => {
  const calls = []
  const message = { id: 42, content: '<b>你好</b>', createdAt: '2026-11-17T09:00:00Z' }
  const api = createMessageApi({ baseUrl: 'https://example.test/api/', fetcher: async (url, options) => {
    calls.push({ url, ...options })
    return { ok: true, json: async () => options.method === 'GET' ? { messages: [message] } : { message } }
  } })
  assert.equal(api.preview, false)
  assert.equal((await api.list())[0].id, '42')
  assert.equal((await api.submit('  <b>你好</b>  ')).content, message.content)
  assert.equal(calls[1].url, 'https://example.test/api/messages')
  assert.equal(calls[1].method, 'POST')
  assert.deepEqual(JSON.parse(calls[1].body), { content: '<b>你好</b>' })
  await assert.rejects(api.submit('   '))
  await assert.rejects(api.submit('x'.repeat(121)))
  assert.equal(calls.length, 2)
})

test('API errors and malformed responses never become successful saves', async () => {
  const api = createMessageApi({ baseUrl: '/api', fetcher: async () => ({ ok: false, status: 429 }) })
  await assert.rejects(api.submit('hello'), /频繁/)
  const malformed = createMessageApi({ baseUrl: '/api', fetcher: async () => ({ ok: true, json: async () => ({}) }) })
  await assert.rejects(malformed.submit('hello'), /格式/)
  await assert.rejects(malformed.list(), /格式/)
})

test('preview uses no backend and resets when a new client is created', async () => {
  const api = createMessageApi({ baseUrl: '', fetcher: () => { throw new Error('unexpected fetch') } })
  assert.equal(api.preview, true)
  const result = await api.submit('仅预览')
  assert.ok((await api.list()).some(message => message.id === result.id))
  assert.ok(!(await createMessageApi({ baseUrl: '' }).list()).some(message => message.id === result.id))
})
