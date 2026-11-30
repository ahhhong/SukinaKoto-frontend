import assert from 'node:assert/strict'
import test from 'node:test'
import { computeActiveTarget, createMessagePicker, cryptoRandom, pickFreeLane } from '../src/utils/messageShuffle.js'
import { getToken, removeToken, resolveSafeAdminRedirect, setToken } from '../src/utils/auth.js'

test('shuffle visits every message before repeating and avoids cycle boundary repetition', () => {
  const messages = ['a', 'b', 'c', 'd'].map((id) => ({ id, content: id }))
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

  const lanes = [null, null, null, null, null]
  for (let step = 0; step < 5; step++) {
    const chosen = pick(messages, lanes)
    if (!chosen) {
      break
    }
    const activeIds = lanes.filter(Boolean).map((item) => item.id)
    const activeContents = lanes.filter(Boolean).map((item) => item.content)
    assert.ok(!activeIds.includes(chosen.id))
    assert.ok(!activeContents.includes(chosen.content))
    lanes[step] = chosen
  }
  assert.equal(lanes.filter(Boolean).length, 3)
  assert.equal(pick(messages, lanes), null)

  const duplicateIndex = lanes.findIndex((item) => item?.content === '你好')
  const firstHelloId = lanes[duplicateIndex].id
  lanes[duplicateIndex] = null
  const remaining = pick(messages, lanes)
  assert.ok(remaining)
  assert.equal(remaining.content, '你好')
  assert.notEqual(remaining.id, firstHelloId)
})

test('picker.mark records newly submitted message in current round without resetting unshown items', () => {
  const initial = ['a', 'b', 'c'].map((id) => ({ id, content: id }))
  const pick = createMessagePicker(() => 0.4)
  const first = pick(initial)
  const submitted = { id: 'd', content: 'd' }
  const updated = [...initial, submitted]

  pick.mark(submitted.id, updated)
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

test('auth token helper stores, reads, and clears token cleanly without browser storage', () => {
  removeToken()
  assert.equal(getToken(), '')
  setToken('demo.jwt.token')
  assert.equal(getToken(), 'demo.jwt.token')
  removeToken()
  assert.equal(getToken(), '')
})

test('resolveSafeAdminRedirect preserves admin query/hash and blocks invalid or cross-origin targets', () => {
  assert.equal(resolveSafeAdminRedirect('/admin/posts?status=draft#top'), '/admin/posts?status=draft#top')
  assert.equal(resolveSafeAdminRedirect('/admin'), '/admin')
  assert.equal(resolveSafeAdminRedirect('/admin/posts/123/edit'), '/admin/posts/123/edit')

  assert.equal(resolveSafeAdminRedirect('/admin-evil'), '/admin/dashboard')
  assert.equal(resolveSafeAdminRedirect('/admin/../login'), '/admin/dashboard')
  assert.equal(resolveSafeAdminRedirect('//evil.com/admin'), '/admin/dashboard')
  assert.equal(resolveSafeAdminRedirect('https://evil.com/admin'), '/admin/dashboard')
  assert.equal(resolveSafeAdminRedirect('/blog/posts'), '/admin/dashboard')
  assert.equal(resolveSafeAdminRedirect(null), '/admin/dashboard')
  assert.equal(resolveSafeAdminRedirect(''), '/admin/dashboard')
})
